import { useEffect, useRef, useState } from 'react';
import { useGame } from '../context';
import { Btn, Panel, Sparkline } from '../common';
import { FrogArt } from '../../art/Misc';
import { buyStock, feedFrog, objection, sellStock, submitFrogTicket } from '../../sim/actions';
import type { Ticker } from '../../sim/types';
import { audio } from '../../audio/audio';

export function StocksPanel() {
  const { ctl, s, ui } = useGame();
  const tickers: Ticker[] = ['PEACOIN', 'WHALE', 'BRAINZ'];
  return (
    <Panel title="Live Stock Exchange" pill="(BETA)" className="stocks" testid="stocks"
      right={<span className="mkt-open"><i />NYSE-ish</span>}>
      {tickers.map((t) => {
        const st = s.market.stocks[t];
        const ch = (st.price / st.open - 1) * 100;
        const crash = t === 'PEACOIN' && ch <= -20;
        const prev = st.history[st.history.length - 2] ?? st.price;
        const up = st.price >= prev;
        return (
          <div key={t} className={`ticker ${crash ? 'crash' : ''}`} data-testid={`ticker-${t}`}>
            <div className="trow">
              <span className="sym">{t}</span>
              <span className={`px num ${up ? 'up' : 'down'}`}>{st.price.toFixed(2)}<small>⚗</small></span>
              <span className={`chg num ${ch >= 0 ? 'up' : 'down'}`}>{ch >= 0 ? '▲' : '▼'}{Math.abs(ch).toFixed(1).padStart(4, ' ')}%</span>
            </div>
            <Sparkline data={st.history} color={ch >= 0 ? '#007A87' : '#B8296B'} open={st.open} h={26} />
            <div className="trow2">
              <span className="hold">Held: <b className="num">{st.holdings}</b>{st.holdings > 0 && <> · avg <b className="num">{(st.costBasis / st.holdings).toFixed(2)}</b></>}</span>
              {s.mods.insiderTrading && <span className={`insider ${st.nextDir > 0 ? 'up' : 'down'}`} title="Insider forecast (totally legal)">INSIDER: {st.nextDir > 0 ? '▲' : '▼'}</span>}
              <Btn className={`xs green ${s.elixir < st.price ? 'unaffordable' : ''}`} disabled={s.phase !== 'live'} onClick={() => { const r = ctl.act((x) => buyStock(x, t)); if (!r.ok) { ui.toast(r.reason, 'warn'); audio.play('deny'); } }} testid={`buy-${t}`}>BUY</Btn>
              <Btn className="xs magenta" disabled={s.phase !== 'live' || st.holdings <= 0} onClick={() => { const r = ctl.act((x) => sellStock(x, t)); if (!r.ok) ui.toast(r.reason, 'warn'); }} testid={`sell-${t}`}>SELL</Btn>
            </div>
            {crash && <div className="crash-tag legal">PEACOIN −20% breach: Sunflower labor action triggered.</div>}
          </div>
        );
      })}
    </Panel>
  );
}

export function FrogPanel() {
  const { ctl, s, ui } = useGame();
  const f = s.frog;
  const [eating, setEating] = useState(false);
  const pendingToast = useRef<number | null>(null);
  useEffect(() => () => { if (pendingToast.current) ui.dismissToast(pendingToast.current); }, []); // eslint-disable-line
  const openConfirm = () => {
    if (pendingToast.current) ui.dismissToast(pendingToast.current);
    const id = ui.toast('Confirm allocation of 1x Frog Pellet?', 'legal', {
      title: 'AMPHIBIAN SERVICES — CONFIRMATION',
      sticky: true,
      actions: [
        { label: 'Approve', tone: 'teal', onClick: () => { const r = ctl.act((x) => feedFrog(x)); if (!r.ok) ui.toast(r.reason, 'warn'); else { setEating(true); window.setTimeout(() => setEating(false), 700); } } },
        { label: 'Submit Ticket', onClick: () => { const r = ctl.act((x) => submitFrogTicket(x)); ui.toast(r.ok ? `Ticket ${r.msg} submitted. ETA: 10 business seconds.` : r.reason, 'legal'); } },
      ],
    });
    pendingToast.current = id;
  };
  return (
    <Panel title="Emotional Support Frog" pill="(Deprecated)" pillTone="grey" className="frog" testid="frog">
      <div className="frog-row">
        <div className={`frog-tama ${f.crying ? 'crying' : ''}`}><FrogArt hunger={f.hunger} crying={f.crying} eating={eating} /></div>
        <div className="frog-info">
          <div className="lbl">HUNGER COMPLIANCE</div>
          <div className="meter"><div className={f.hunger < 25 ? 'low' : ''} style={{ width: `${f.hunger}%` }} /><span className="num">{Math.round(f.hunger)}%</span></div>
          <div className="mood">{f.crying ? 'Status: CRYING (board dimmed)' : f.hunger < 25 ? 'Status: Concerning' : f.hunger < 60 ? 'Status: Coping' : 'Status: Thriving'}</div>
          {f.pendingTicket && <div className="ticket legal">Ticket {f.pendingTicket.id}: <span className="num">{Math.max(0, f.pendingTicket.resolveAt - s.time).toFixed(0)}s</span></div>}
          <Btn className="teal sm feed" onClick={openConfirm} testid="feed-btn" disabled={f.feedCd > 0}><span className="ico">🪱</span>FEED</Btn>
        </div>
      </div>
    </Panel>
  );
}

export function ObjectionButton() {
  const { ctl, s, ui } = useGame();
  const cd = s.objectionCd;
  return (
    <button type="button" className={`objection-btn ${cd > 0 ? 'cooling' : ''}`} data-testid="objection-btn" disabled={cd > 0 || s.phase !== 'live'}
      onClick={() => { const r = ctl.act((x) => objection(x)); if (!r.ok) ui.toast(r.reason, 'warn'); }}>
      <span className="obj-t">OBJECTION!</span>
      <span className="obj-s">{cd > 0 ? <>Court recess: <b className="num">{Math.ceil(cd)}s</b></> : 'Freeze 1s · Jail strongest enemy 8s'}</span>
      {cd > 0 && <span className="obj-cd" style={{ width: `${(cd / 45) * 100}%` }} />}
    </button>
  );
}

export function UtilitiesPanel() {
  const { ui } = useGame();
  return (
    <Panel title="Corporate Utilities" pill="(v9.4-legacy)" pillTone="teal" className="utils" testid="utils">
      <label className="field">
        <span>Gravity Direction</span>
        <select className="select" defaultValue="down" aria-label="Gravity Direction"><option value="down">Down (Recommended)</option></select>
      </label>
      <div className="util-row">
        <button type="button" className="btn sm" disabled title="Requires Microsoft Office 97 license">
          <span className="ico">▦</span>Export Match to Excel (.xlsx)
        </button>
      </div>
      <div className="util-row">
        <Btn className="sm" onClick={() => ui.openModal('settings')}><span className="ico">⚙</span>Preferences</Btn>
        <Btn className="sm" onClick={() => ui.openModal('manual')}><span className="ico">📖</span>Manual</Btn>
      </div>
      <div className="legal tiny-print">Gravity settings are managed by Facilities. Changes require 6–8 weeks.</div>
    </Panel>
  );
}

export function EventLog() {
  const { s } = useGame();
  const ref = useRef<HTMLDivElement>(null);
  const last = s.log[s.log.length - 1]?.id;
  useEffect(() => { if (ref.current) ref.current.scrollTop = ref.current.scrollHeight; }, [last]);
  return (
    <Panel title="Corporate Event Log" pill="(Audited)" pillTone="mag" className="eventlog" bodyClass="scroll" testid="eventlog">
      <div className="log-list" ref={ref}>
        {s.log.slice(-40).map((l) => (
          <div key={l.id} className={`log ${l.tone}`}>
            <span className="lt num">{String(Math.floor(l.t / 60)).padStart(2, '0')}:{String(Math.floor(l.t % 60)).padStart(2, '0')}</span>
            <span className={l.tone === 'legal' ? 'legal' : ''}>{l.text}</span>
          </div>
        ))}
      </div>
    </Panel>
  );
}

export function LeftPanel() {
  const { ui, s } = useGame();
  const [tab, setTab] = useState<'market' | 'frog' | 'log' | 'util'>('market');
  if (ui.compact) {
    return (
      <aside className="side left compact-side" data-testid="left-panel">
        <div className="tabbed panel">
          <div className="tabs">
            {(['market', 'frog', 'log', 'util'] as const).map((t) => (
              <button key={t} type="button" className={`tab ${tab === t ? 'on' : ''} ${t === 'frog' && tab !== 'frog' && s.frog.hunger < 25 ? 'alert' : ''} ${t === 'market' && tab !== 'market' && s.market.stocks.PEACOIN.price < s.market.stocks.PEACOIN.open * 0.8 ? 'alert' : ''}`} onClick={() => { audio.play('click'); setTab(t); }} data-testid={`ltab-${t}`}>{{ market: 'MARKET', frog: 'FROG', log: 'LOG', util: 'UTIL' }[t]}</button>
            ))}
          </div>
          <div className="tab-body">
            {tab === 'market' && <StocksPanel />}
            {tab === 'frog' && <FrogPanel />}
            {tab === 'log' && <EventLog />}
            {tab === 'util' && <UtilitiesPanel />}
          </div>
        </div>
        <ObjectionButton />
      </aside>
    );
  }
  return (
    <aside className="side left" data-testid="left-panel">
      <StocksPanel />
      <FrogPanel />
      <ObjectionButton />
      <UtilitiesPanel />
      <EventLog />
    </aside>
  );
}
