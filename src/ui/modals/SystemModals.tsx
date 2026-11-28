import { Fragment, useEffect, useRef, useState } from 'react';
import { Modal } from './Modal';
import { Btn } from '../common';
import { useGame } from '../context';
import { resetProgress, setSetting } from '../../meta/economy';
import { profileStore } from '../../meta/profile';
import { audio } from '../../audio/audio';
import type { MatchState, Team } from '../../sim/types';
import { POPUP_ADS } from '../../content/monetization';

// --------------------------------------------------------------------------- settings
export function SettingsModal({ onClose, onReset }: { onClose: () => void; onReset: () => void }) {
  const { profile } = useGame();
  const st = profile.settings;
  const row = (k: 'sfx' | 'music' | 'shake' | 'reducedMotion' | 'crt', label: string, desc: string) => (
    <div className="set-row">
      <div><b>{label}</b><div className="legal">{desc}</div></div>
      <button type="button" className={`toggle ${st[k] ? 'on' : ''}`} aria-pressed={st[k]} data-testid={`set-${k}`} onClick={() => { setSetting(k, !st[k]); audio.play('click'); }} />
    </div>
  );
  return (
    <Modal title="User Preferences" pill="(v9.4-legacy)" onClose={onClose} testid="settings-modal" width={520}
      footer={<Btn className="magenta" onClick={onReset} testid="open-reset">Reset Progress…</Btn>}>
      <div className="settings">
        {row('sfx', 'Sound Effects', 'Procedurally synthesized. No audio files were harmed.')}
        {row('music', 'Music / Ambience', 'Chiptune theme: "Quarterly Earnings (8-bit Mix)".')}
        {row('shake', 'Screen Shake', 'Localized board shake on whale landings and explosions.')}
        {row('reducedMotion', 'Reduced Motion', 'Minimizes animation. Synergy remains at full intensity.')}
        {row('crt', 'CRT Scanlines', 'Authentic 1981 cathode-ray ambience. Eyesight not included.')}
        <div className="set-row">
          <div><b>Master Volume</b><div className="legal">Approved range: 0–100%.</div></div>
          <input type="range" min={0} max={1} step={0.05} value={st.volume} onChange={(e) => setSetting('volume', Number(e.target.value))} className="range" aria-label="Volume" />
        </div>
        <div className="set-row">
          <div><b>Save Data</b><div className="legal">Versioned localStorage (schema SCR-PROFILE v3). Load status: {profileStore.loadStatus}.</div></div>
          <span className="num">{profile.record.matches} matches · {profile.record.wins}W/{profile.record.losses}L/{profile.record.draws}D</span>
        </div>
      </div>
    </Modal>
  );
}

// --------------------------------------------------------------------------- reset (over-engineered)
const PHRASE = 'I CONSENT TO DE-SYNERGIZE';
export function ResetModal({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState(0);
  const [checks, setChecks] = useState([false, false, false]);
  const [phrase, setPhrase] = useState('');
  const [prog, setProg] = useState(0);
  useEffect(() => {
    if (step !== 3) return;
    let p = 0;
    const id = window.setInterval(() => {
      p += 7 + Math.random() * 9;
      setProg(Math.min(100, p));
      if (p >= 100) { clearInterval(id); resetProgress(); audio.play('stamp'); setStep(4); }
    }, 120);
    return () => clearInterval(id);
  }, [step]);
  const labels = ['I understand Gems have no value, and I am about to lose all of them anyway.', 'I acknowledge the frog will not remember me.', 'I waive my right to a whale.'];
  return (
    <Modal title="Progress Termination Request (Form RP-404)" pill="(LEGAL)" onClose={onClose} testid="reset-modal" width={560}>
      <div className="reset">
        <div className="reset-steps">{['Intent', 'Waivers', 'Attestation', 'Processing', 'Complete'].map((t, i) => <span key={t} className={i <= step ? 'on' : ''}><b className="num">{i + 1}</b>{t}</span>)}</div>
        {step === 0 && (
          <div>
            <p><b>You are requesting permanent deletion of:</b> Gems, RP, Shards, Gacha collection, Tech Tree, Battle Pass, Login streak, Cosmetics and Titles. Settings will be retained for compliance.</p>
            <p className="legal">This action cannot be undone, appealed, or expensed. A copy of your save was archived to /dev/null for auditing.</p>
            <Btn className="magenta" onClick={() => setStep(1)} testid="reset-step1">Begin Termination</Btn>
          </div>
        )}
        {step === 1 && (
          <div>
            {labels.map((l, i) => (
              <label key={i} className="check reset-check"><input type="checkbox" checked={checks[i]} onChange={() => setChecks(checks.map((c, j) => (j === i ? !c : c)))} data-testid={`reset-check-${i}`} /><span className="legal">{l}</span></label>
            ))}
            <Btn className="magenta" disabled={!checks.every(Boolean)} onClick={() => setStep(2)} testid="reset-step2">Continue</Btn>
          </div>
        )}
        {step === 2 && (
          <div>
            <p>Type <b className="phrase">{PHRASE}</b> to attest:</p>
            <input className="input wide" value={phrase} onChange={(e) => setPhrase(e.target.value.toUpperCase())} placeholder="Type phrase exactly" data-testid="reset-phrase" />
            <Btn className="magenta" disabled={phrase.trim() !== PHRASE} onClick={() => setStep(3)} testid="reset-confirm">Submit to Legal</Btn>
          </div>
        )}
        {step === 3 && (
          <div>
            <p>Escalating to Legal… Notifying shareholders… Consoling frog…</p>
            <div className="progress"><div style={{ width: `${prog}%` }} /><span className="num">{Math.floor(prog)}%</span></div>
          </div>
        )}
        {step === 4 && (
          <div>
            <div className="stamp-inline">TERMINATED</div>
            <p>Your progress has been successfully decommissioned. Day 1 login reward is available again, as a gesture of goodwill.</p>
          </div>
        )}
      </div>
    </Modal>
  );
}

// --------------------------------------------------------------------------- performance review
export function ReviewModal({ s, team, result, matchNo, onClose, onRematch, rematchLabel }: { s: MatchState; team: Team; result: 'victory' | 'defeat' | 'draw'; matchNo: number; onClose: () => void; onRematch: (() => void) | null; rematchLabel?: string }) {
  const st = s.players[team].stats;
  const r = result;
  const foe: Team = team === 'blue' ? 'red' : 'blue';
  const opp = s.mode === 'pvp' ? s.players[foe].name : 'Red King';
  const kpi = Math.round(st.kills * 3 + st.captures * 6 + st.damageToTower / 40 + st.tetrisClears * 25 + st.handsScored * 4 - st.minesExploded * 6 - st.unitsLost * 2 - st.frogNeglect * 0.5 - st.audits * 10 + (r === 'victory' ? 60 : 0));
  const grade = kpi >= 220 ? 'EXCEEDS EXPECTATIONS' : kpi >= 120 ? 'MEETS EXPECTATIONS' : kpi >= 40 ? 'NEEDS IMPROVEMENT' : 'PERFORMANCE IMPROVEMENT PLAN';
  const comments = r === 'victory'
    ? ['Demonstrated aggressive synergy. Peer feedback: "terrifying".', `${opp} successfully decommissioned ahead of schedule.`, 'Recommended for promotion to a role with the same pay.']
    : r === 'defeat'
      ? ['This catastrophic operational failure has been recorded as a learning opportunity.', 'Your King Tower has been successfully decommissioned.', 'Please schedule a 1:1 with the frog.']
      : ['Outcome: inconclusive. Mediation scheduled for Q5.', 'Both Kings remain employed. Budget unchanged.'];
  const rows: [string, string | number][] = [
    ['Units deployed', st.deployed], ['Elixir spent', st.elixirSpent.toFixed(1)], ['Chess captures', st.captures], ['Enemies decommissioned', st.kills],
    [`Damage to ${s.mode === 'pvp' ? 'enemy King' : 'Red King'}`, st.damageToTower], ['Tiles revealed', st.tilesRevealed], ['Mines exploded (unplanned)', st.minesExploded], ['Mines defused', st.minesDefused],
    ['Red Flag detonations', st.flagsDetonated], ['Hands scored / best', `${st.handsScored} / ${st.bestHand}`], ['Tetris line clears', st.tetrisClears], ['Fish caught', st.fishCaught],
    ['Whale Falls', st.whaleFalls], ['IRS audits / seized', `${st.audits} / ${st.elixirSeized.toFixed(1)}⚗`], ['Objections raised', st.objections], ['Sunflower strikes', st.strikes],
    ['Stock trades / P&L', `${st.stockTrades} / ${st.stockProfit >= 0 ? '+' : ''}${st.stockProfit.toFixed(2)}⚗`], ['Frog neglect', `${st.frogNeglect.toFixed(0)}s`], ['Employees lost', st.unitsLost], ['Composite KPI', kpi],
  ];
  return (
    <Modal title={`Quarterly Performance Review — Match #${matchNo}`} pill="(CONFIDENTIAL)" onClose={onClose} testid="review-modal" width={720}
      footer={onRematch ? <Btn className="teal lg" onClick={onRematch} testid="rematch-btn">{rematchLabel ?? 'REMATCH (New Fiscal Quarter)'}</Btn> : <span className="legal">Waiting for the host to schedule a rematch…</span>}>
      <div className={`review ${r}`}>
        <div className="rv-head">
          <div className={`rv-stamp ${r}`}>{r === 'victory' ? 'VICTORY' : r === 'defeat' ? 'DEFEAT' : 'DRAW'}</div>
          <div>
            <div className="rv-grade">Rating: <b>{grade}</b></div>
            <div className="rv-sub">{s.mode === 'pvp' ? `${s.players.blue.name} vs ${s.players.red.name} · ` : ''}Red King <b className="num">{Math.ceil(s.towers.red.hp)}</b> HP · Blue King <b className="num">{Math.ceil(s.towers.blue.hp)}</b> HP · Rewards: <b className="num">{r === 'victory' ? '+500' : r === 'defeat' ? '+100' : '+250'}</b> Gems, <b className="num">{r === 'victory' ? '+50' : r === 'defeat' ? '+15' : '+30'}</b> RP</div>
          </div>
        </div>
        <table className="kpi"><tbody>
          {Array.from({ length: Math.ceil(rows.length / 2) }, (_, i) => (
            <tr key={i}>{[rows[i * 2], rows[i * 2 + 1]].map((x, j) => x ? <Fragment key={j}><td>{x[0]}</td><td className="num">{x[1]}</td></Fragment> : null)}</tr>
          ))}
        </tbody></table>
        <div className="rv-comments">
          <b>Manager comments:</b>
          {comments.map((c) => <div key={c} className="legal">• {c}</div>)}
        </div>
      </div>
    </Modal>
  );
}

// --------------------------------------------------------------------------- fishing
export function FishingModal({ onDone }: { onDone: (caught: boolean) => void }) {
  const [state, setState] = useState({ fish: 0.5, bar: 0.3, prog: 0.3, vel: 0, done: '' as '' | 'caught' | 'lost' });
  const hold = useRef(false);
  const st = useRef({ fish: 0.5, fishV: 0, bar: 0.3, vel: 0, prog: 0.3, target: 0.5, t: 0, done: false });
  useEffect(() => {
    let raf = 0, last = performance.now();
    const BAR = 0.24;
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const g = st.current;
      if (!g.done) {
        g.t += dt;
        if (Math.random() < dt * 1.4) g.target = Math.random();
        g.fishV += (g.target - g.fish) * dt * 9 - g.fishV * dt * 3;
        g.fish = Math.max(0, Math.min(1, g.fish + g.fishV * dt));
        g.vel += (hold.current ? 2.4 : -2.0) * dt;
        g.vel *= 0.985;
        g.bar += g.vel * dt;
        if (g.bar < 0) { g.bar = 0; g.vel = Math.max(0, -g.vel * 0.3); }
        if (g.bar > 1 - BAR) { g.bar = 1 - BAR; g.vel = Math.min(0, -g.vel * 0.3); }
        const inside = g.fish >= g.bar && g.fish <= g.bar + BAR;
        g.prog = Math.max(0, Math.min(1, g.prog + (inside ? 0.38 : -0.22) * dt));
        if (g.prog >= 1) { g.done = true; audio.play('cash'); setTimeout(() => onDone(true), 700); setState((s) => ({ ...s, done: 'caught' })); }
        else if (g.prog <= 0) { g.done = true; audio.play('deny'); setTimeout(() => onDone(false), 700); setState((s) => ({ ...s, done: 'lost' })); }
        setState((s) => ({ ...s, fish: g.fish, bar: g.bar, prog: g.prog }));
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const kd = (e: KeyboardEvent) => { if (e.code === 'Space') { hold.current = true; e.preventDefault(); } };
    const ku = (e: KeyboardEvent) => { if (e.code === 'Space') hold.current = false; };
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); };
  }, []); // eslint-disable-line
  return (
    <Modal title="Marine Resources: Fishing Minigame" pill="(Seasonal)" onClose={() => onDone(false)} testid="fishing-modal" width={420}>
      <div className="fishing">
        <div className="fish-col"
          onMouseDown={() => { hold.current = true; }} onMouseUp={() => { hold.current = false; }} onMouseLeave={() => { hold.current = false; }}
          onTouchStart={() => { hold.current = true; }} onTouchEnd={() => { hold.current = false; }} data-testid="fish-bar">
          <div className="fish-water">
            <div className="fish-zone" style={{ bottom: `${state.bar * 100}%`, height: '24%' }} />
            <div className="fish" style={{ bottom: `calc(${state.fish * 100}% - 12px)` }}>
              <svg viewBox="0 0 40 24" width="40" height="24"><path d="M4 12 Q14 0 28 8 L38 2 L36 12 L38 22 L28 16 Q14 24 4 12 Z" fill="#E0A800" stroke="#14284B" strokeWidth="2" /><circle cx="11" cy="10" r="2" fill="#14284B" /></svg>
            </div>
          </div>
          <div className="fish-prog"><div style={{ height: `${state.prog * 100}%` }} /></div>
        </div>
        <div className="fish-info">
          <b>HOLD mouse (or SPACE)</b> on the water column to raise the green catch zone. Keep the fish inside until the meter fills.
          <div className="legal">Reward: +2 Elixir, and one enemy Pawn will be bribed with the fish to defect. Catch-and-release is not supported.</div>
          {state.done === 'caught' && <div className="fish-res ok">CAUGHT! Processing paperwork…</div>}
          {state.done === 'lost' && <div className="fish-res bad">The fish has escaped. HR has been notified.</div>}
        </div>
      </div>
    </Modal>
  );
}

// --------------------------------------------------------------------------- fake ad
export function FakeAdModal({ onDone }: { onDone: (completed: boolean) => void }) {
  const [t, setT] = useState(3);
  const ad = useRef(POPUP_ADS[Math.floor(Math.random() * POPUP_ADS.length)]);
  useEffect(() => {
    const id = window.setInterval(() => setT((x) => Math.max(0, +(x - 0.1).toFixed(1))), 100);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="modal-ov ad-ov" data-testid="fake-ad">
      <div className="fake-ad">
        <div className="fa-tag">ADVERTISEMENT · <span className="num">{t.toFixed(1)}</span>s</div>
        <div className="fa-title">{ad.current.title}</div>
        <div className="fa-art">
          <svg viewBox="0 0 200 90" width="100%" height="100%"><rect width="200" height="90" fill="#FFE9F3" /><circle cx="50" cy="45" r="30" fill="#8A5A35" stroke="#14284B" strokeWidth="3" /><circle cx="150" cy="45" r="30" fill="#8A5A35" stroke="#14284B" strokeWidth="3" /><path d="M80 52 L120 52" stroke="#8A5A35" strokeWidth="8" /><path d="M93 28 a6 6 0 0 1 12 0 q0 6 -6 10 q-6 -4 -6 -10" fill="#B8296B" /></svg>
        </div>
        <div className="fa-body">{ad.current.body}</div>
        <div className="fa-foot">
          <Btn className="close-x" disabled={t > 0} onClick={() => onDone(true)} testid="ad-close">{t > 0 ? `Close [X] in ${Math.ceil(t)}` : 'Close [X] & Claim'}</Btn>
          <span className="spacer" />
          <Btn className="mustard" onClick={() => audio.play('deny')}>{ad.current.cta}</Btn>
        </div>
        <div className="legal fa-fine">This advertisement is fictional. No otters were contacted.</div>
      </div>
    </div>
  );
}

// --------------------------------------------------------------------------- BSOD
export function Bsod() {
  return (
    <div className="bsod" data-testid="bsod">
      <div className="bsod-in">
        <div className="bsod-h">SynergyOS</div>
        <p>A fatal exception <b>FATAL_WHALE_EXCEPTION</b> has occurred at 0028:C0FFEE42 in VXD WHALE(01) + 00008472. The current board will be terminated.</p>
        <p>*  Press any key to terminate the current whale.<br />*  Press CTRL+ALT+DEL to restart your synergy. You will lose any unsaved Elixir in all applications.</p>
        <p className="bsod-c">Press any key to continue <span className="blink">_</span></p>
        <p className="bsod-small">Error code: 0x00000BADF15H · Uptime will be recalculated to 99.99% for reporting purposes.</p>
      </div>
    </div>
  );
}

// --------------------------------------------------------------------------- popup ads (corner, non-blocking)
export function PopupAd({ ad, onClose }: { ad: (typeof POPUP_ADS)[number]; onClose: () => void }) {
  return (
    <div className="popup-ad" data-testid="popup-ad">
      <div className="pa-h">SPONSORED<span className="pill">(Ad)</span></div>
      <div className="pa-t">{ad.title}</div>
      <div className="pa-b">{ad.body}</div>
      <div className="pa-f"><Btn className="xs close-x" onClick={onClose}>Close [X]</Btn><span className="spacer" /><Btn className="xs mustard" onClick={() => audio.play('deny')}>{ad.cta}</Btn></div>
    </div>
  );
}
