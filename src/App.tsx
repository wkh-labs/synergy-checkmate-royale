import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { GameController } from './ui/controller';
import { GameCtx, type ModalId, type Toast, type UiApi } from './ui/context';
import { profileStore } from './meta/profile';
import { claimHourly, dailyState, setUptime } from './meta/economy';
import { audio } from './audio/audio';
import { TopBar } from './ui/panels/TopBar';
import { LeftPanel } from './ui/panels/LeftPanel';
import { RightPanel } from './ui/panels/RightPanel';
import { BottomBar, Footer } from './ui/panels/BottomBar';
import { CenterStage } from './ui/board/CenterStage';
import { Btn } from './ui/common';
import { Bsod, FakeAdModal, FishingModal, PopupAd, ResetModal, ReviewModal, SettingsModal } from './ui/modals/SystemModals';
import { ManualModal } from './ui/modals/ManualModal';
import { TechTreeModal } from './ui/modals/TechTreeModal';
import { GachaModal } from './ui/modals/GachaModal';
import { BattlePassModal, StoreModal } from './ui/modals/StoreModal';
import { POPUP_ADS } from './content/monetization';
import { UNIT_DEFS } from './content/units';
import { CARD_DEFS } from './content/cards';
import { idx, unitAt } from './sim/core';
import { legalMoves } from './sim/chess';
import {
  bribeAgent, cheatEnPassant, cheatTaxFraud, cheatWhale, clickReveal, fishResult, grantElixir, playCard, playerChessMove,
  tetroDrop, tetroRotate, tetroShift, toggleFlag,
} from './sim/actions';
import type { Unit } from './sim/types';

const CHEATS = ['STOCKFISH', 'BONGCLOUD', 'TAXFRAUD', 'WHALE', 'ENPASSANT'];

function useViewport() {
  const get = () => ({ w: window.innerWidth, h: window.innerHeight });
  const [vp, setVp] = useState(get);
  useEffect(() => {
    const on = () => setVp(get());
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return { ...vp, compact: vp.w < 1600 || vp.h < 960, tiny: vp.w < 1366 || vp.h < 800 };
}

export default function App() {
  const ctlRef = useRef<GameController | null>(null);
  if (!ctlRef.current) ctlRef.current = new GameController();
  const ctl = ctlRef.current;
  useSyncExternalStore(ctl.subscribe, ctl.getVersion);
  const profile = useSyncExternalStore(profileStore.subscribe, profileStore.get);
  const s = ctl.s;
  const vp = useViewport();

  const [selectedCard, setSelectedCard] = useState<number | null>(null);
  const [selectedUnit, setSelectedUnit] = useState<number | null>(null);
  const [modal, setModal] = useState<ModalId>(null);
  const [fishing, setFishing] = useState(false);
  const [fakeAd, setFakeAd] = useState<null | 'elixir' | 'hourly'>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [stamps, setStamps] = useState<{ id: number; text: string; color: string }[]>([]);
  const [courtroom, setCourtroom] = useState(0);
  const [bsod, setBsod] = useState(false);
  const [fbi, setFbi] = useState(false);
  const [ceoMode, setCeoMode] = useState(false);
  const [stockfish, setStockfish] = useState(false);
  const [ads, setAds] = useState<{ id: number; ad: (typeof POPUP_ADS)[number] }[]>([]);
  const [hovered, setHovered] = useState<{ kind: string; id: number } | null>(null);
  const [shake, setShake] = useState({ key: 0, power: 0, x: 4, y: 5 });
  const timers = useRef(new Set<number>());
  const seq = useRef(1);
  const later = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => { timers.current.delete(id); fn(); }, ms);
    timers.current.add(id);
    return id;
  }, []);

  // lifecycle ---------------------------------------------------------------
  useEffect(() => {
    ctl.start();
    const vis = () => ctl.setPaused('hidden', document.hidden);
    document.addEventListener('visibilitychange', vis);
    const unlock = () => { audio.unlocked = true; audio.ensure(); };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    const flush = () => profileStore.flush();
    window.addEventListener('beforeunload', flush);
    const tset = timers.current;
    return () => {
      ctl.dispose();
      document.removeEventListener('visibilitychange', vis);
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      window.removeEventListener('beforeunload', flush);
      tset.forEach(clearTimeout);
      tset.clear();
      audio.dispose();
    };
  }, [ctl]);

  useEffect(() => { audio.configure({ sfx: profile.settings.sfx, music: profile.settings.music, volume: profile.settings.volume }); }, [profile.settings.sfx, profile.settings.music, profile.settings.volume]);

  // dev-only QA hook (stripped from production builds)
  useEffect(() => {
    if (import.meta.env.DEV) {
      void Promise.all([import('./sim/actions'), import('./sim/mechanics'), import('./sim/engine'), import('./sim/core')]).then(([A, M, E, C]) => {
        (window as unknown as Record<string, unknown>).__SCR = { ctl, profileStore, A, M, E, C };
      });
    }
  }, [ctl]);

  // pause bookkeeping --------------------------------------------------------
  useEffect(() => { ctl.setPaused('modal', modal !== null && modal !== 'review'); }, [modal, ctl]);
  useEffect(() => { ctl.setPaused('fishing', fishing); }, [fishing, ctl]);
  useEffect(() => { ctl.setPaused('ad', fakeAd !== null); }, [fakeAd, ctl]);
  useEffect(() => { ctl.setPaused('bsod', bsod); }, [bsod, ctl]);

  // toasts -------------------------------------------------------------------
  const dismissToast = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const toast = useCallback<UiApi['toast']>((text, tone = 'info', extra = {}) => {
    const id = seq.current++;
    setToasts((t) => [...t.slice(-4), { id, text, tone, ...extra }]);
    if (!extra.sticky) later(() => dismissToast(id), tone === 'legal' ? 4200 : 2800);
    return id;
  }, [later, dismissToast]);

  // sim → UI events ----------------------------------------------------------
  useEffect(() => ctl.onUi((e) => {
    switch (e.type) {
      case 'stamp': {
        const id = seq.current++;
        setStamps((st) => [...st.slice(-2), { id, text: e.text, color: e.color }]);
        later(() => setStamps((st) => st.filter((x) => x.id !== id)), 1700);
        break;
      }
      case 'courtroom': setCourtroom((c) => c + 1); later(() => setCourtroom(0), 1100); break;
      case 'shake': if (profileStore.get().settings.shake && !profileStore.get().settings.reducedMotion) setShake((sh) => ({ key: sh.key + 1, power: e.power, x: e.x, y: e.y })); break;
      case 'end': setSelectedCard(null); setSelectedUnit(null); later(() => setModal((m) => (m === null ? 'review' : m)), 1900); break;
      case 'gems': if (e.amount >= 100) toast(`+${e.amount.toLocaleString()} Gems (${e.reason})`, 'good'); break;
      default: break;
    }
  }), [ctl, later, toast]);

  // first-load notices ----------------------------------------------------------
  useEffect(() => {
    if (profileStore.loadStatus === 'corrupt') toast('Save data failed integrity review and was archived. A fresh profile has been provisioned.', 'legal', { title: 'DATA GOVERNANCE' });
    if (dailyState(profileStore.get()).claimable) later(() => toast('Your Daily Login Reward is ready. Day 1 = 1,600 Gems = one 10-pull. Coincidence? Legally, yes.', 'legal'), 1200);
  }, []); // eslint-disable-line

  // satirical popup ads ---------------------------------------------------------
  useEffect(() => {
    const period = profile.adsRemoved ? 22000 : 70000;
    const id = window.setInterval(() => {
      if (ctl.paused) return;
      setAds((a) => (a.length >= (profile.adsRemoved ? 3 : 1) ? a : [...a, { id: seq.current++, ad: POPUP_ADS[Math.floor(Math.random() * POPUP_ADS.length)] }]));
    }, period);
    return () => clearInterval(id);
  }, [profile.adsRemoved, ctl]);

  // selection helpers -------------------------------------------------------------
  const selectCard = useCallback((i: number | null) => { setSelectedCard(i); if (i !== null) setSelectedUnit(null); }, []);
  const selectedCardId = selectedCard !== null ? s.hand[selectedCard] ?? null : null;
  useEffect(() => { if (selectedUnit !== null && !s.units.some((u) => u.id === selectedUnit && u.hp > 0 && u.team === 'blue')) setSelectedUnit(null); });

  const openFishing = useCallback(() => setFishing(true), []);
  const lastAd = useRef(0);
  const openFakeAd = useCallback((reason: 'elixir' | 'hourly') => {
    if (reason === 'elixir' && Date.now() - lastAd.current < 20000) { toast(`Ad inventory depleted. Next fake ad in ${Math.ceil((20000 - (Date.now() - lastAd.current)) / 1000)}s.`, 'warn'); return; }
    if (reason === 'elixir' && ctl.s.phase !== 'live') { toast('Fake ads only pay out during a live match.', 'warn'); return; }
    setFakeAd(reason);
  }, [ctl, toast]);

  // easter-egg counters ------------------------------------------------------------
  const upClicks = useRef<number[]>([]);
  const onUptimeClick = useCallback(() => {
    const now = Date.now();
    upClicks.current = [...upClicks.current.filter((t) => now - t < 3000), now];
    if (upClicks.current.length >= 5) {
      upClicks.current = [];
      setBsod(true);
      audio.play('bsod');
      later(() => { setBsod(false); setUptime('99.99'); toast('System recovered. Uptime recalculated to 99.99% for reporting purposes.', 'legal'); }, 2000);
    }
  }, [later, toast]);
  const cpClicks = useRef<number[]>([]);
  const onCopyrightClick = useCallback(() => {
    const now = Date.now();
    cpClicks.current = [...cpClicks.current.filter((t) => now - t < 2500), now];
    if (cpClicks.current.length >= 3) {
      cpClicks.current = [];
      setCeoMode((m) => { toast(m ? 'CEO MODE disabled. Sunglasses returned to the vault.' : 'CEO MODE ENABLED. SYNERGY +1000%.', 'good'); return !m; });
      audio.play('promote');
    }
  }, [toast]);

  // board interaction ------------------------------------------------------------
  const onTile = useCallback((c: number, r: number, button: 'left' | 'right') => {
    const st = ctl.s;
    if (st.phase !== 'live' || ctl.paused) return;
    const t = st.tiles[idx(c, r)];
    if (button === 'right') {
      if (selectedCard !== null) { setSelectedCard(null); return; }
      if (t.fog) { const res = ctl.act((x) => toggleFlag(x, c, r)); if (!res.ok) { toast(res.reason, 'warn'); audio.play('deny'); } return; }
      setSelectedUnit(null);
      return;
    }
    if (selectedCard !== null) {
      const res = ctl.act((x) => playCard(x, selectedCard, c, r));
      if (res.ok) setSelectedCard(null); else { toast(res.reason, 'warn'); audio.play('deny'); }
      return;
    }
    const u = unitAt(st, c, r);
    if (selectedUnit !== null) {
      const su = st.units.find((x) => x.id === selectedUnit);
      if (su && legalMoves(st, su).some((m) => m.c === c && m.r === r)) {
        const res = ctl.act((x) => playerChessMove(x, su.id, c, r));
        if (!res.ok) { toast(res.reason, 'warn'); audio.play('deny'); }
        return;
      }
    }
    if (u && u.team === 'blue' && (UNIT_DEFS[u.kind].chess || u.promoted)) {
      setSelectedUnit((cur) => (cur === u.id ? null : u.id));
      audio.play('click');
      return;
    }
    setSelectedUnit(null);
    if (u && u.kind === 'irs') { const res = ctl.act((x) => bribeAgent(x, u.id)); if (!res.ok) toast(res.reason, 'warn'); else toast('Bribe accepted. This never happened.', 'legal'); return; }
    if (t.fog && !t.flagged) { const res = ctl.act((x) => clickReveal(x, c, r)); if (!res.ok) { toast(res.reason, 'warn'); audio.play('deny'); } return; }
    if (t.kind === 'ocean' && !u) {
      if (st.fishingCd > 0) { toast(`Fishing license cooling down (${Math.ceil(st.fishingCd)}s).`, 'warn'); return; }
      openFishing();
    }
  }, [ctl, selectedCard, selectedUnit, toast, openFishing]);

  const onHoverUnit = useCallback((u: Unit | null) => {
    setHovered((h) => (u ? (h?.id === u.id ? h : { kind: 'unit', id: u.id }) : h === null ? h : null));
  }, []);

  // keyboard: cheats, hotkeys, tetromino, escape --------------------------------------------------------
  const buf = useRef('');
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tgt = e.target as HTMLElement;
      if (tgt && (tgt.tagName === 'INPUT' || tgt.tagName === 'TEXTAREA' || tgt.tagName === 'SELECT')) return;
      if (fishing || bsod) return;
      if (e.key === 'Escape') {
        if (modal) return; // modal handles its own Escape
        if (selectedCard !== null) { setSelectedCard(null); return; }
        if (selectedUnit !== null) { setSelectedUnit(null); return; }
        ctl.setPaused('manual', !ctl.pauses.has('manual'));
        return;
      }
      if (modal) return;
      if (e.key === 'ArrowLeft') { ctl.act((x) => tetroShift(x, -1)); e.preventDefault(); return; }
      if (e.key === 'ArrowRight') { ctl.act((x) => tetroShift(x, 1)); e.preventDefault(); return; }
      if (e.key === 'ArrowUp') { ctl.act((x) => tetroRotate(x)); e.preventDefault(); return; }
      if (e.key === 'ArrowDown') { ctl.act((x) => tetroDrop(x)); e.preventDefault(); return; }
      if (/^[1-4]$/.test(e.key)) { const i = Number(e.key) - 1; selectCard(selectedCard === i ? null : i); audio.play('click'); return; }
      if (/^[a-zA-Z]$/.test(e.key)) {
        buf.current = (buf.current + e.key.toUpperCase()).slice(-12);
        const code = CHEATS.find((c) => buf.current.endsWith(c));
        if (!code) return;
        buf.current = '';
        audio.play('promote');
        if (code === 'STOCKFISH' || code === 'BONGCLOUD') {
          setStockfish((v) => { toast(v ? 'Stockfish Enterprise uninstalled. Licence refund: 0.' : `Stockfish Enterprise v17.4 (BETA) activated via ${code}. Per-seat licence assigned.`, 'good'); return !v; });
        } else if (code === 'TAXFRAUD') {
          ctl.act((x) => cheatTaxFraud(x));
          setFbi(true);
          later(() => setFbi(false), 3400);
        } else if (code === 'WHALE') {
          const res = ctl.act((x) => cheatWhale(x));
          if (!res.ok) toast(res.reason, 'warn'); else toast('A complimentary Blue Whale has been air-dropped. Deep sonar engaged.', 'good');
        } else if (code === 'ENPASSANT') {
          ctl.act((x) => cheatEnPassant(x));
          toast('Google En Passant — Holy Hell! (+2 Elixir)', 'good', { title: 'NEW RESPONSE JUST DROPPED' });
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ctl, modal, fishing, bsod, selectedCard, selectedUnit, selectCard, toast, later]);

  const ui: UiApi = useMemo(() => ({
    openModal: (m) => { audio.play('click'); setModal(m); },
    toast, dismissToast, selectCard, selectedCard, selectedCardId, selectedUnit,
    openFishing, openFakeAd, compact: vp.compact, stockfish, ceoMode, onUptimeClick, onCopyrightClick, hovered,
  }), [toast, dismissToast, selectCard, selectedCard, selectedCardId, selectedUnit, openFishing, openFakeAd, vp.compact, stockfish, ceoMode, onUptimeClick, onCopyrightClick, hovered]);

  const cosmetics = { sunglasses: ceoMode, hat: profile.cosmetics.ceoHat, tie: profile.cosmetics.goldenTie, lanyard: profile.cosmetics.lanyard, monocle: profile.cosmetics.monocle };
  const rootCls = ['app', vp.compact ? 'compact' : '', vp.tiny ? 'tiny' : '', profile.settings.reducedMotion ? 'reduced' : '', ceoMode ? 'ceo' : ''].join(' ');
  const closeModal = () => setModal(null);

  return (
    <GameCtx.Provider value={{ ctl, s, profile, ui }}>
      <div className={rootCls} onContextMenu={(e) => e.preventDefault()}>
        <TopBar />
        <main className="main">
          <LeftPanel />
          <CenterStage onTile={onTile} onHoverUnit={onHoverUnit} cosmetics={cosmetics} shake={shake} />
          <RightPanel />
        </main>
        <BottomBar />
        <Footer />

        {selectedCardId && CARD_DEFS[selectedCardId].target === 'none' && (
          <div className="cast-hint">Click anywhere on the board to cast <b>{CARD_DEFS[selectedCardId].name}</b> · Right-click to cancel</div>
        )}

        {/* major event overlays */}
        <div className="stamp-layer">{stamps.map((st) => <div key={st.id} className="big-stamp" style={{ color: st.color, borderColor: st.color }}>{st.text}</div>)}</div>
        {courtroom > 0 && <div className="courtroom" data-testid="courtroom"><div className="obj-bubble">OBJECTION!</div><div className="obj-lines" /></div>}
        {fbi && (
          <div className="fbi" data-testid="fbi">
            <div className="fbi-in legal">
              <div className="fbi-h">⚠ FBI WARNING ⚠</div>
              <p>Unauthorized declaration of 5,000 Gems of undeclared income is a violation of the Synergy Revenue Code, §8472(b)(whale). An IRS Agent has been dispatched to your King Tower.</p>
              <p>+5,000 Gems have been credited anyway. We are as confused as you are.</p>
            </div>
          </div>
        )}
        {ceoMode && <div className="ceo-watermark" aria-hidden><span>SYNERGY +1000%</span><span>SYNERGY +1000%</span><span>SYNERGY +1000%</span></div>}

        <div className="toasts" data-testid="toasts">
          {toasts.map((t) => (
            <div key={t.id} className={`toast ${t.tone}`}>
              {t.title && <div className="toast-h">{t.title}</div>}
              <div className={`toast-b ${t.tone === 'legal' ? 'legal' : ''}`}>{t.text}</div>
              {(t.actions || t.sticky) && (
                <div className="toast-a">
                  <Btn className="xs close-x" onClick={() => dismissToast(t.id)}>Close [X]</Btn>
                  <span className="spacer" />
                  {t.actions?.map((a) => <Btn key={a.label} className={`xs ${a.tone ?? ''}`} onClick={() => { a.onClick(); dismissToast(t.id); }} testid={`toast-${a.label.replace(/\s/g, '-').toLowerCase()}`}>{a.label}</Btn>)}
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="ads-layer">{ads.map((a) => <PopupAd key={a.id} ad={a.ad} onClose={() => setAds((x) => x.filter((y) => y.id !== a.id))} />)}</div>

        {modal === 'manual' && <ManualModal onClose={closeModal} />}
        {modal === 'tech' && <TechTreeModal onClose={closeModal} />}
        {modal === 'gacha' && <GachaModal onClose={closeModal} />}
        {modal === 'store' && <StoreModal onClose={closeModal} />}
        {modal === 'bp' && <BattlePassModal onClose={closeModal} />}
        {modal === 'settings' && <SettingsModal onClose={closeModal} onReset={() => setModal('reset')} />}
        {modal === 'reset' && <ResetModal onClose={closeModal} />}
        {modal === 'review' && s.result && <ReviewModal s={s} matchNo={ctl.matchNo} onClose={closeModal} onRematch={() => { ctl.rematch(); setModal(null); setSelectedCard(null); setSelectedUnit(null); toast('New fiscal quarter provisioned. Previous match archived.', 'info'); }} />}
        {modal === null && s.phase === 'ended' && (
          <div className="ended-bar"><span>Match archived: <b>{s.result?.toUpperCase()}</b></span><Btn className="teal" onClick={() => setModal('review')}>View Performance Review</Btn><Btn className="magenta" onClick={() => { ctl.rematch(); setSelectedCard(null); }} testid="quick-rematch">REMATCH</Btn></div>
        )}
        {fishing && <FishingModal onDone={(caught) => { setFishing(false); ctl.act((x) => fishResult(x, caught)); }} />}
        {fakeAd && <FakeAdModal onDone={(done) => {
          const reason = fakeAd;
          setFakeAd(null);
          if (!done) return;
          if (reason === 'elixir') { lastAd.current = Date.now(); ctl.act((x) => grantElixir(x, 3, 'Fake ad watched')); toast('+3 Elixir. Thank you for watching. Your attention has been monetized.', 'good'); }
          else { const r = claimHourly(true); toast(r.ok ? r.msg : r.reason, r.ok ? 'good' : 'warn'); if (r.ok) audio.play('cash'); }
        }} />}
        {bsod && <Bsod />}
      </div>
    </GameCtx.Provider>
  );
}
