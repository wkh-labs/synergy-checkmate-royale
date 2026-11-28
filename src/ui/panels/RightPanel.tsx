import { useEffect, useRef, useState } from 'react';
import { useGame } from '../context';
import { Btn, Panel } from '../common';
import { SuitGlyph, suitColor, CardArt } from '../../art/Misc';
import { UnitArt } from '../../art/UnitArt';
import { buyJoker, scoreHand, sellJoker, togglePokerSelect } from '../../sim/actions';
import { cardChips, evaluate, rankLabel } from '../../sim/poker';
import { JOKERS, JOKER_IDS } from '../../content/world';
import { UNIT_DEFS } from '../../content/units';
import { CARD_DEFS, effectiveCost } from '../../content/cards';
import type { PokerResult, PlayingCard } from '../../sim/types';
import { audio } from '../../audio/audio';

export function PokerCard({ card, selected, onClick, lit, small }: { card: PlayingCard; selected?: boolean; onClick?: () => void; lit?: boolean; small?: boolean }) {
  const col = suitColor(card.suit);
  return (
    <button type="button" className={`pcard ${selected ? 'sel' : ''} ${lit ? 'lit' : ''} ${small ? 'small' : ''}`} onClick={onClick} style={{ color: col }} data-testid="poker-card">
      <span className="pc-r num">{rankLabel(card.rank)}</span>
      <span className="pc-s"><SuitGlyph suit={card.suit} size={small ? 10 : 12} /></span>
      <span className="pc-c"><SuitGlyph suit={card.suit} size={small ? 18 : 26} /></span>
      <span className="pc-r2 num">{rankLabel(card.rank)}</span>
    </button>
  );
}

function PokerReveal({ result, onDone }: { result: PokerResult; onDone: () => void }) {
  const [phase, setPhase] = useState(0);
  const [chips, setChips] = useState(result.baseChips);
  const [lit, setLit] = useState(-1);
  useEffect(() => {
    const timers: number[] = [];
    const at = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));
    at(250, () => setPhase(1));
    let acc = result.baseChips;
    result.cards.forEach((c, i) => at(380 + i * 160, () => { acc += cardChips(c.rank); setChips(acc); setLit(i); audio.play('chip'); }));
    const t2 = 420 + result.cards.length * 160;
    if (result.jokerChips) at(t2, () => { setChips(result.chips); audio.play('chip'); });
    at(t2 + 180, () => { setPhase(2); audio.play('chip'); });
    at(t2 + 520, () => { setPhase(3); audio.play('mult'); });
    at(t2 + 900, () => setPhase(4));
    at(t2 + 2600, onDone);
    return () => timers.forEach(clearTimeout);
  }, [result.seq]); // eslint-disable-line
  return (
    <div className="poker-reveal" data-testid="poker-reveal">
      <div className="pr-name">{result.name}</div>
      <div className="pr-cards">{result.cards.map((c, i) => <PokerCard key={c.id} card={c} small lit={i <= lit} />)}</div>
      <div className="pr-eq">
        <span className={`pr-chips num ${phase >= 1 ? 'on' : ''}`}>{chips}<small>CHIPS</small></span>
        <span className="pr-x">×</span>
        <span className={`pr-mult num ${phase >= 2 ? 'on' : ''}`}>{phase >= 2 ? result.mult : result.baseMult}<small>MULT</small></span>
      </div>
      {phase >= 3 && <div className="pr-total num">= {result.score.toLocaleString()}</div>}
      {phase >= 4 && <div className="pr-dmg">DAMAGE ×<span className="num">{result.dmgMult.toFixed(2)}</span> FOR <span className="num">10</span>s</div>}
      {result.jokerChips + result.jokerMult > 0 && <div className="pr-joker legal">Joker adjustments: +{result.jokerChips} chips, +{result.jokerMult} mult</div>}
    </div>
  );
}

export function PokerPanel() {
  const { ctl, s, ui } = useGame();
  const p = s.poker;
  const [reveal, setReveal] = useState<PokerResult | null>(null);
  useEffect(() => ctl.onUi((e) => { if (e.type === 'poker') setReveal(e.result); }), [ctl]);
  const sel = p.selected.length ? p.hand.filter((c) => p.selected.includes(c.id)) : p.hand;
  const preview = sel.length ? evaluate(sel) : null;
  return (
    <Panel title="Card-Shark Division" pill="(BETA)" className="poker" testid="poker"
      right={p.multTtl > 0 ? <span className="mult-live num">×{p.multiplier.toFixed(2)} · {p.multTtl.toFixed(1)}s</span> : undefined}>
      <div className="hand">
        {Array.from({ length: 5 }, (_, i) => {
          const c = p.hand[i];
          return c ? <PokerCard key={c.id} card={c} selected={p.selected.includes(c.id)} onClick={() => ctl.act((x) => togglePokerSelect(x, c.id))} />
            : <div key={'e' + i} className="pcard empty"><span className="legal">draw on capture / mine clear</span></div>;
        })}
      </div>
      <div className="poker-foot">
        <div className="preview-hand">
          {preview ? <><b>{preview.name}</b> <span className="num">{preview.chips}</span>×<span className="num">{preview.mult}</span>{p.selected.length ? ' (selected)' : ' (all)'}</> : <span className="legal">No cards. Capture pieces or clear tiles.</span>}
        </div>
        <Btn className="magenta" disabled={!p.hand.length || !!p.pending || s.phase !== 'live'} testid="score-hand"
          onClick={() => { const r = ctl.act((x) => scoreHand(x)); if (!r.ok) ui.toast(r.reason, 'warn'); }}>SCORE HAND</Btn>
      </div>
      {reveal && <PokerReveal result={reveal} onDone={() => setReveal(null)} />}
    </Panel>
  );
}

function JokerArt({ id }: { id: keyof typeof JOKERS }) {
  return (
    <svg viewBox="0 0 60 80" width="100%" height="100%" aria-hidden>
      <rect x="2" y="2" width="56" height="76" rx="5" fill="#F5F2EA" stroke="#14284B" strokeWidth="2.5" />
      <path d="M12 28 L20 12 L30 24 L40 12 L48 28 Z" fill={id === 'soggyBishop' ? '#007A87' : id === 'offshoreSunflower' ? '#E0A800' : '#8A5A35'} stroke="#14284B" strokeWidth="2" />
      <circle cx="20" cy="12" r="3" fill="#B8296B" stroke="#14284B" strokeWidth="1.2" /><circle cx="40" cy="12" r="3" fill="#B8296B" stroke="#14284B" strokeWidth="1.2" />
      <circle cx="30" cy="42" r="13" fill="#F1CFA8" stroke="#14284B" strokeWidth="2" />
      <circle cx="25" cy="40" r="2" fill="#14284B" /><circle cx="35" cy="40" r="2" fill="#14284B" />
      <path d="M23 47 Q30 53 37 47" stroke="#14284B" strokeWidth="2" fill="none" />
      {id === 'soggyBishop' && <path d="M14 56 q3 6 0 8 q-3 -2 0 -8 M46 52 q3 6 0 8 q-3 -2 0 -8" fill="#00B4D8" stroke="#14284B" strokeWidth="1" />}
      {id === 'offshoreSunflower' && <text x="30" y="70" textAnchor="middle" fontSize="9" fontFamily="Arial" fontWeight="900" fill="#14284B">$$$</text>}
      {id === 'otterUnion' && <rect x="16" y="60" width="28" height="10" fill="#B8296B" stroke="#14284B" strokeWidth="1.5" />}
      {id === 'otterUnion' && <text x="30" y="68" textAnchor="middle" fontSize="6" fontFamily="Arial" fontWeight="900" fill="#fff">UNION</text>}
    </svg>
  );
}

export function JokersPanel() {
  const { ctl, s, ui } = useGame();
  return (
    <Panel title="Joker Slots" pill="(v9.4-legacy)" pillTone="teal" className="jokers" testid="jokers">
      <div className="joker-slots">
        {s.jokers.map((j, i) => (
          <div key={i} className={`jslot ${j ? 'full' : ''}`}>
            {j ? (
              <>
                <div className="jart"><JokerArt id={j} /></div>
                <div className="jname">{JOKERS[j].name}</div>
                <Btn className="xs" onClick={() => ctl.act((x) => sellJoker(x, i))}>LAY OFF +2</Btn>
              </>
            ) : <span className="legal">Slot {i + 1}: vacant (hiring freeze)</span>}
          </div>
        ))}
      </div>
      <div className="joker-shop">
        {JOKER_IDS.map((id) => {
          const owned = s.jokers.includes(id);
          const d = JOKERS[id];
          return (
            <div key={id} className={`jshop ${owned ? 'owned' : ''}`} title={d.fine}>
              <div className="jsn"><b>{d.name}</b><span className="legal">{d.desc}</span></div>
              <Btn className={`xs mustard ${s.elixir < d.cost ? 'unaffordable' : ''}`} disabled={owned || !s.jokers.includes(null) || s.phase !== 'live'} testid={`joker-${id}`}
                onClick={() => { const r = ctl.act((x) => buyJoker(x, id)); if (!r.ok) ui.toast(r.reason, 'warn'); }}>
                {owned ? 'HIRED' : <>HIRE <span className="num">{d.cost}</span>⚗</>}
              </Btn>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

export function TelemetryPanel() {
  const { s, ui } = useGame();
  const h = ui.hovered;
  const u = h?.kind === 'unit' ? s.units.find((x) => x.id === h.id) : null;
  const cardId = ui.selectedCardId;
  let body: JSX.Element;
  if (u) {
    const d = UNIT_DEFS[u.kind];
    body = (
      <div className="tele">
        <div className="tele-art"><UnitArt kind={u.kind} team={u.team} promoted={u.promoted} /></div>
        <div className="tele-info">
          <div className={`tele-name ${u.team}`}>{u.promoted && d.chess === 'P' ? 'Queen (promoted)' : d.name}</div>
          <div className="tele-title legal">{d.title}</div>
          <table className="kv"><tbody>
            <tr><td>Team</td><td className={u.team}>{u.team === 'blue' ? 'SynergyCheckers (You)' : 'Hostile Org'}</td></tr>
            <tr><td>HP</td><td className="num">{Math.ceil(u.hp)} / {u.maxHp}</td></tr>
            {d.capturePower && <tr><td>Capture Power</td><td className="num">{d.capturePower}</td></tr>}
            {d.atk && <tr><td>Attack</td><td className="num">{d.atk} / {d.atkCd}s</td></tr>}
            {(d.chess || u.promoted) && u.team === 'blue' && <tr><td>Move CD</td><td className="num">{u.moveCd.toFixed(1)}s</td></tr>}
            <tr><td>Status</td><td>{[u.status.jailed > 0 && 'JAILED', u.status.strike > 0 && 'ON STRIKE', u.status.drowning && 'DROWNING', u.status.bereaved && 'BEREAVED', u.status.shield > 0 && 'SHIELDED'].filter(Boolean).join(', ') || 'Nominal'}</td></tr>
          </tbody></table>
        </div>
      </div>
    );
  } else if (cardId) {
    const d = CARD_DEFS[cardId];
    body = (
      <div className="tele">
        <div className="tele-art"><CardArt id={cardId} /></div>
        <div className="tele-info">
          <div className="tele-name blue">{d.name} <span className="num">({effectiveCost(cardId, s.mods)}⚗)</span></div>
          <div className="tele-desc">{d.desc}</div>
          <div className="tele-title legal">"{d.flavor}"</div>
          <div className="tele-hint">Click a highlighted tile to deploy. Right-click / Esc to cancel.</div>
        </div>
      </div>
    );
  } else {
    body = (
      <div className="tele-empty">
        <div className="legal">Hover a unit for telemetry. Select a card to see its deployment brief.</div>
        <ul className="hint-list">
          <li><b>L-click fog</b>: reveal (Minesweeper)</li>
          <li><b>R-click fog</b>: plant Red Flag (enemy trap)</li>
          <li><b>Click your chess piece</b>: show legal moves</li>
          <li><b>Click Ocean</b>: fishing · <b>Click IRS</b>: bribe</li>
          <li><b>← → ↑ ↓</b>: steer falling Tetromino · <b>1–4</b>: cards</li>
        </ul>
      </div>
    );
  }
  return <Panel title="Unit Telemetry" pill="(Deprecated)" pillTone="grey" className="telemetry" testid="telemetry">{body}</Panel>;
}

export function TriggersPanel() {
  const { ui } = useGame();
  return (
    <Panel title="Executive Functions" pill="(NDA)" pillTone="mag" className="triggers" testid="triggers">
      <div className="trig-grid">
        <Btn className="navy manual-btn" onClick={() => ui.openModal('manual')} testid="open-manual"><span className="ico">📖</span>READ THE 400-PAGE MANUAL</Btn>
        <Btn className="teal" onClick={() => ui.openModal('tech')} badge testid="open-tech"><span className="ico">⚛</span>Tech Tree</Btn>
        <Btn className="magenta" onClick={() => ui.openModal('gacha')} badge testid="open-gacha"><span className="ico">✦</span>Gacha</Btn>
        <Btn className="mustard" onClick={() => ui.openModal('store')} badge testid="open-store"><span className="ico">💳</span>SYNERGY STORE (800% VALUE!!)</Btn>
        <Btn onClick={() => ui.openModal('bp')} testid="open-bp"><span className="ico">🎖</span>Battle Pass</Btn>
      </div>
    </Panel>
  );
}

export function RightPanel() {
  const { ui, s } = useGame();
  const [tab, setTab] = useState<'poker' | 'jokers' | 'intel'>('poker');
  const prevHand = useRef(s.poker.hand.length);
  useEffect(() => { prevHand.current = s.poker.hand.length; }, [s.poker.hand.length]);
  if (ui.compact) {
    return (
      <aside className="side right compact-side" data-testid="right-panel">
        <div className="tabbed panel">
          <div className="tabs">
            {(['poker', 'jokers', 'intel'] as const).map((t) => (
              <button key={t} type="button" className={`tab ${tab === t ? 'on' : ''}`} onClick={() => { audio.play('click'); setTab(t); }} data-testid={`rtab-${t}`}>
                {{ poker: `POKER (${s.poker.hand.length})`, jokers: 'JOKERS', intel: 'INTEL' }[t]}
              </button>
            ))}
          </div>
          <div className="tab-body">
            {tab === 'poker' && <PokerPanel />}
            {tab === 'jokers' && <JokersPanel />}
            {tab === 'intel' && <TelemetryPanel />}
          </div>
        </div>
        <TriggersPanel />
      </aside>
    );
  }
  return (
    <aside className="side right" data-testid="right-panel">
      <PokerPanel />
      <JokersPanel />
      <TelemetryPanel />
      <TriggersPanel />
    </aside>
  );
}
