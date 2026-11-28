import { useGame } from '../context';
import { Btn, fmtDur, useNow } from '../common';
import { CardArt, ElixirIcon, GemIcon } from '../../art/Misc';
import { CARD_DEFS, effectiveCost } from '../../content/cards';
import { claimDaily, claimHourly, claimPerMinute, claimPerSecond, dailyState, hourlyRemaining, minuteIndex, secondIndex } from '../../meta/economy';
import { DAILY_REWARDS, HOURLY_GEMS, PER_MINUTE_GEMS, PER_SECOND } from '../../content/monetization';
import { grantPokerCard } from '../../sim/actions';
import type { CardId } from '../../sim/types';
import { audio } from '../../audio/audio';
import { DOUBLE_ELIXIR_AT } from '../../sim/core';

function DeckCard({ id, i, selected, cost, elixir, live, onClick }: { id: CardId; i: number; selected: boolean; cost: number; elixir: number; live: boolean; onClick: () => void }) {
  const d = CARD_DEFS[id];
  const afford = elixir + 1e-9 >= cost;
  return (
    <button type="button" className={`dcard fam-${d.family} ${selected ? 'sel' : ''} ${afford ? '' : 'poor'}`} disabled={!live} onClick={onClick} data-testid={`card-${i}`} data-card={id}>
      <span className="dc-cost num"><ElixirIcon size={28} /><b>{cost}</b></span>
      <span className="dc-key num">{i + 1}</span>
      {d.badge && <span className="pill grey dc-badge">{d.badge}</span>}
      {d.family === 'gacha' && <span className="dc-gacha">GACHA</span>}
      <span className="dc-art"><CardArt id={id} /></span>
      <span className="dc-name">{d.name}</span>
      {!afford && <span className="dc-fill" style={{ height: `${(1 - elixir / cost) * 100}%` }} />}
    </button>
  );
}

export function DeckBar() {
  const { s, ui } = useGame();
  const next = s.queue[0];
  const live = s.phase === 'live';
  const elixir = s.elixir;
  const whole = Math.floor(elixir + 1e-9);
  const hoarding = s.audit.hoardTimer > 0;
  const dbl = s.duration - s.time <= DOUBLE_ELIXIR_AT && live;
  return (
    <div className="deck-wrap" data-testid="deck">
      <div className="deck-row">
        {s.hand.map((id, i) => (
          <DeckCard key={i + id} id={id} i={i} selected={ui.selectedCard === i} cost={effectiveCost(id, s.mods)} elixir={elixir} live={live}
            onClick={() => { audio.play('click'); ui.selectCard(ui.selectedCard === i ? null : i); }} />
        ))}
        <div className="next-card">
          <span className="lbl">NEXT</span>
          {next && <div className="nc-art"><CardArt id={next} /></div>}
          {next && <span className="nc-cost num">{effectiveCost(next, s.mods)}</span>}
        </div>
      </div>
      <div className={`elixir ${dbl ? 'dbl' : ''} ${hoarding ? 'hoard' : ''}`} data-testid="elixir">
        <span className="ex-ico"><ElixirIcon size={26} /></span>
        <span className="ex-num num" data-testid="elixir-num">{whole}</span>
        <div className="ex-bar">
          <div className="ex-fill" style={{ width: `${(elixir / 10) * 100}%` }} />
          {Array.from({ length: 9 }, (_, i) => <i key={i} style={{ left: `${(i + 1) * 10}%` }} />)}
          {hoarding && <span className="ex-audit legal">⚠ Hoarding detected: <span className="num">{s.audit.hoardTimer.toFixed(1)}</span>/<span className="num">{s.mods.auditDelay}</span>s until IRS audit</span>}
          {dbl && !hoarding && <span className="ex-dbl">DOUBLE ELIXIR ×2</span>}
        </div>
        <span className="ex-max num">/10</span>
      </div>
    </div>
  );
}

export function RewardStrip() {
  const { ctl, profile, ui } = useGame();
  const now = useNow(200);
  const sec = secondIndex(now), min = minuteIndex(now);
  const secReady = profile.perSecondLast < sec;
  const minReady = profile.perMinuteLast < min;
  const minLeft = 60000 - (now % 60000);
  const hourLeft = hourlyRemaining(profile, now);
  const daily = dailyState(profile, now);
  const claim = (fn: () => { ok: boolean; msg?: string; reason?: string }, after?: () => void) => {
    const r = fn();
    if (r.ok) { audio.play('cash'); after?.(); ui.toast(r.msg!, 'good'); } else audio.play('deny');
  };
  return (
    <div className="rewards" data-testid="rewards">
      <div className="rw-h">REWARDS <span className="pill mag">(Mandatory)</span><span className="badge99 static">99+</span></div>
      <div className="rw-grid">
        <div className={`rw ${secReady ? 'ready' : ''}`}>
          <div className="rw-t">PER-SECOND</div>
          <div className="rw-v"><GemIcon size={14} /><span className="num">+{PER_SECOND.gems}</span> · <span className="num">+{PER_SECOND.rp}</span> RP</div>
          <div className="rw-ring"><i style={{ width: `${(now % 1000) / 10}%` }} /></div>
          <Btn className="xs teal" disabled={!secReady} onClick={() => claim(() => claimPerSecond())} testid="claim-second" sound={null}>{secReady ? 'CLAIM' : 'CLAIMED'}</Btn>
        </div>
        <div className={`rw ${minReady ? 'ready' : ''}`}>
          <div className="rw-t">PER-MINUTE</div>
          <div className="rw-v"><GemIcon size={14} /><span className="num">+{PER_MINUTE_GEMS}</span> + 🂡</div>
          <div className="rw-sub num">{minReady ? 'READY' : fmtDur(minLeft)}</div>
          <Btn className="xs teal" disabled={!minReady} onClick={() => claim(() => claimPerMinute(), () => ctl.act((s) => grantPokerCard(s)))} testid="claim-minute" sound={null}>CLAIM</Btn>
        </div>
        <div className={`rw ${hourLeft === 0 ? 'ready' : ''}`}>
          <div className="rw-t">HOURLY</div>
          <div className="rw-v"><GemIcon size={14} /><span className="num">+{HOURLY_GEMS}</span></div>
          <div className="rw-sub num">{hourLeft === 0 ? 'READY' : fmtDur(hourLeft)}</div>
          {hourLeft === 0
            ? <Btn className="xs teal" onClick={() => claim(() => claimHourly(false))} testid="claim-hourly" sound={null}>CLAIM</Btn>
            : <Btn className="xs mustard" onClick={() => ui.openFakeAd('hourly')} testid="skip-hourly">Skip via 3s Fake Ad</Btn>}
        </div>
        <div className={`rw daily ${daily.claimable ? 'ready' : ''}`}>
          <div className="rw-t">DAILY LOGIN · DAY <span className="num">{daily.claimable ? daily.nextDay : daily.streak}</span>/7</div>
          <div className="days">
            {DAILY_REWARDS.map((g, i) => (
              <span key={i} className={`day ${i < daily.streak ? 'got' : ''} ${daily.claimable && i === daily.nextDay - 1 ? 'now' : ''}`} title={`Day ${i + 1}: ${g} Gems`}>
                <b className="num">{i + 1}</b>
              </span>
            ))}
          </div>
          <Btn className="xs magenta" disabled={!daily.claimable} onClick={() => claim(() => claimDaily())} testid="claim-daily" sound={null}>
            {daily.claimable ? <>CLAIM <span className="num">{DAILY_REWARDS[daily.nextDay - 1].toLocaleString()}</span></> : 'COME BACK TOMORROW'}
          </Btn>
        </div>
      </div>
    </div>
  );
}

export function BottomBar() {
  return (
    <div className="bottombar">
      <DeckBar />
      <RewardStrip />
    </div>
  );
}

export function Footer() {
  const { ui } = useGame();
  return (
    <footer className="footer" data-testid="footer">
      <button type="button" className="copy" onClick={ui.onCopyrightClick} data-testid="copyright">© 2026 SynergyCheckers Corp.</button>
      <span>|</span><a>Whale Privacy Policy</a><span>|</span><a>Cookie Preferences</a><span>|</span><a>Accessibility (Pending Review)</a>
      <span className="flex1" />
      <span className="legal">All purchases are fictional. No real money can be spent. Gems have no cash value, emotional value, or value.</span>
      <span>|</span><span className="num">Build 9.4.0-rc2+whale.{new Date().getFullYear()}</span>
    </footer>
  );
}
