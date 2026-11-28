import { useLayoutEffect, useRef, useState } from 'react';
import { useGame } from '../context';
import { Board, type Cosmetics } from './Board';
import { Btn } from '../common';
import { useStockfishSuggestion, bestChessMove } from './StockfishArrows';
import { tetroDrop, tetroRotate, tetroShift } from '../../sim/actions';
import { COLS, ROWS, sq } from '../../sim/core';
import { UNIT_DEFS } from '../../content/units';
import type { MatchState, Unit } from '../../sim/types';

function evalOf(s: MatchState): { v: number; text: string } {
  if (s.audit.active) return { v: -3, text: 'TAX AUDIT' };
  if (s.frog.crying) return { v: -10, text: '-87.2' };
  let mat = 0;
  for (const u of s.units) mat += (u.team === 'blue' ? 1 : -1) * UNIT_DEFS[u.kind].value;
  const towers = (s.towers.blue.hp - s.towers.red.hp) / 250;
  const v = Math.max(-9.9, Math.min(9.9, mat * 0.3 + towers + (s.poker.multTtl > 0 ? s.poker.multiplier * 0.3 : 0)));
  if (s.towers.red.hp < 300) return { v: 10, text: 'M3' };
  return { v, text: (v >= 0 ? '+' : '') + v.toFixed(1) };
}

function EvalBar({ s }: { s: MatchState }) {
  const e = evalOf(s);
  const whitePct = 50 + (Math.max(-10, Math.min(10, e.v)) / 10) * 48;
  return (
    <div className="evalbar" data-testid="evalbar" title="Stockfish Enterprise evaluation (blue perspective)">
      <div className="ev-black" style={{ height: `${100 - whitePct}%` }} />
      <div className="ev-white" style={{ height: `${whitePct}%` }} />
      <span className={`ev-txt num ${e.v >= 0 ? 'w' : 'b'} ${e.text === 'TAX AUDIT' ? 'audit' : ''}`}>{e.text}</span>
    </div>
  );
}

function StockfishPanel({ s }: { s: MatchState }) {
  const sug = useStockfishSuggestion(s);
  const b = bestChessMove(s);
  const depth = 20 + (s.tick % 17);
  const nodes = (s.tick * 133337) % 99999999;
  const blues = s.units.filter((u) => u.team === 'blue').slice(0, 3);
  const pv = [
    b ? `${b.name === 'P' ? '' : b.name}${sq(b.c, b.r)}` : 'Kh1',
    'Whale!?', 'O-O-O (Quantum)', sug?.kind === 'mine' ? `${sug.san}` : 'Nxf7', 'BRAINZ↓', 'Sunflower strike', 'Bxh7+!!', 'Frog=Q',
    ...blues.map((u) => `${UNIT_DEFS[u.kind].chess ?? 'Z'}${sq(u.col, u.row)}`),
  ];
  return (
    <div className="sf-panel panel" data-testid="stockfish-panel">
      <header className="panel-h"><span>Stockfish Enterprise v17.4</span><span className="pill">(BETA)</span><span className="spacer" /></header>
      <div className="panel-b sf-b">
        <div className="sf-line"><span>Depth</span><b className="num">{depth}/∞</b></div>
        <div className="sf-line"><span>Nodes</span><b className="num">{nodes.toLocaleString()}</b></div>
        <div className="sf-line"><span>Licence</span><b>Per-Seat (1 seat, 7 users)</b></div>
        <div className="sf-book">
          <div className="lbl">GRANDMASTER OPENING BOOK</div>
          <div className="sf-open">{s.openingName}</div>
        </div>
        <div className="sf-best">
          <div className="lbl">BEST MOVE</div>
          <div className={`sf-sug ${sug?.verdict ?? ''}`}>{sug ? <>{sug.label} <span className="num">{sug.san}</span></> : '…thinking (billable)'}</div>
        </div>
        <div className="lbl">PRINCIPAL VARIATION</div>
        <div className="sf-pv"><div className="sf-pv-in num">{pv.map((m, i) => <span key={i}>{Math.floor(s.time / 4) + 1 + Math.floor(i / 2)}.{i % 2 ? '..' : ''} {m} </span>)}{pv.map((m, i) => <span key={'b' + i}>{m} </span>)}</div></div>
        <div className="legal sf-fine">Engine evaluations are not financial, legal, or amphibian advice.</div>
      </div>
    </div>
  );
}

function BoardHud() {
  const { ctl, s } = useGame();
  const t = s.tetro;
  const incoming = !t.active && t.nextAt - s.time <= 5 && s.phase === 'live';
  return (
    <div className="board-hud" data-testid="board-hud">
      <div className={`hud-chip ${s.poker.multTtl > 0 ? 'on mag' : ''}`}>
        DMG MULT <b className="num">×{(s.poker.multTtl > 0 ? s.poker.multiplier : 1).toFixed(2)}</b>
        {s.poker.multTtl > 0 && <span className="num"> {s.poker.multTtl.toFixed(1)}s</span>}
        {s.poker.pending && <span className="legal"> (audit pending)</span>}
      </div>
      <div className={`hud-chip ${s.audit.active ? 'on red' : ''}`}>{s.audit.active ? 'IRS AUDIT IN PROGRESS' : 'IRS: no open audits'}</div>
      <div className={`hud-chip tetro ${t.active ? 'on teal' : incoming ? 'on mustard' : ''}`} data-testid="tetro-hud">
        {t.active ? <>TETROMINO "{t.name}"</> : incoming ? <>TETROMINO IN <b className="num">{Math.ceil(t.nextAt - s.time)}</b>s</> : <>Next block <b className="num">{Math.max(0, Math.ceil(t.nextAt - s.time))}</b>s</>}
        <Btn className="xs" disabled={!t.active} onClick={() => ctl.act((x) => tetroShift(x, -1))} testid="tetro-left" sound={null}>◄</Btn>
        <Btn className="xs" disabled={!t.active} onClick={() => ctl.act((x) => tetroRotate(x))} testid="tetro-rot" sound={null}>⟳</Btn>
        <Btn className="xs" disabled={!t.active} onClick={() => ctl.act((x) => tetroShift(x, 1))} testid="tetro-right" sound={null}>►</Btn>
        <Btn className="xs" disabled={!t.active} onClick={() => ctl.act((x) => tetroDrop(x))} testid="tetro-drop" sound={null}>▼</Btn>
      </div>
    </div>
  );
}

export function CenterStage({ onTile, onHoverUnit, cosmetics, shake }: { onTile: (c: number, r: number, b: 'left' | 'right') => void; onHoverUnit: (u: Unit | null) => void; cosmetics: Cosmetics; shake: { key: number; power: number; x: number; y: number } }) {
  const { s, ui, ctl } = useGame();
  const ref = useRef<HTMLDivElement>(null);
  const [tile, setTile] = useState(60);
  useLayoutEffect(() => {
    const el = ref.current!;
    const measure = () => {
      const r = el.getBoundingClientRect();
      const sideW = (ui.stockfish ? (ui.compact ? 190 : 236) + 34 : 0) + 16;
      const t = Math.floor(Math.min((r.height - 58) / ROWS, (r.width - sideW - 20) / COLS));
      setTile(Math.max(28, t));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ui.stockfish, ui.compact]);
  const selected = ui.selectedCardId;
  return (
    <section className="center" ref={ref} data-testid="center">
      <BoardHud />
      <div className="stage-row">
        {ui.stockfish && <EvalBar s={s} />}
        <Board s={s} tile={tile} selectedCard={selected} selectedUnit={ui.selectedUnit}
          onTile={onTile} onHoverUnit={onHoverUnit} cosmetics={cosmetics} stockfish={ui.stockfish}
          shakeKey={shake.key} shakePower={shake.power} shakeOrigin={{ x: shake.x, y: shake.y }} />
        {ui.stockfish && <StockfishPanel s={s} />}
      </div>
      {ctl.pauses.has('manual') && (
        <div className="pause-ov" data-testid="pause-overlay">
          <div className="pause-card">
            <div className="ph">SESSION PAUSED</div>
            <div className="legal">Your synergy has been placed on hold. Please do not hang up.</div>
            <Btn className="teal lg" onClick={() => ctl.setPaused('manual', false)}>▶ RESUME SYNERGY</Btn>
          </div>
        </div>
      )}
    </section>
  );
}
