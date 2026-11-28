import { useRef } from 'react';
import type { MatchState } from '../../sim/types';
import { COLS, ROWS, idx, chebyshevToTower, sq } from '../../sim/core';
import { legalMoves } from '../../sim/chess';
import { UNIT_DEFS } from '../../content/units';

export interface Suggestion {
  kind: 'move' | 'mine' | 'frog' | 'sell';
  from: { x: number; y: number };
  to: { x: number; y: number };
  label: string;
  verdict: 'best' | 'brilliant' | 'blunder' | 'inaccuracy' | 'offboard';
  san: string;
}

export function bestChessMove(s: MatchState) {
  let best: { u: number; c: number; r: number; score: number; fc: number; fr: number; name: string; type: string } | null = null;
  for (const u of s.units) {
    if (u.team !== 'blue' || u.hp <= 0) continue;
    const def = UNIT_DEFS[u.kind];
    if (!def.chess && !u.promoted) continue;
    for (const m of legalMoves(s, u)) {
      let sc = m.type === 'tower' ? 100 : m.type === 'capture' ? 60 : m.type === 'swap' ? -5 : 10 + (chebyshevToTower('red', u.col, u.row) - chebyshevToTower('red', m.c, m.r)) * 8;
      if (s.tiles[idx(m.c, m.r)].fog) sc -= 6;
      sc += ((u.id * 7 + m.c * 3 + m.r) % 5) * 0.1;
      if (!best || sc > best.score) best = { u: u.id, c: m.c, r: m.r, score: sc, fc: u.col, fr: u.row, name: def.chess ?? 'Q', type: m.type };
    }
  }
  return best;
}

/** Cycles every 4 sim-seconds between a real move, a mine, and off-board corporate advice. */
export function useStockfishSuggestion(s: MatchState): Suggestion | null {
  const mineMemo = useRef(new Map<number, number>());
  const cycle = Math.floor(s.time / 4);
  const mode = cycle % 4;
  const anchor = (() => {
    const pcs = s.units.filter((u) => u.team === 'blue' && u.hp > 0);
    const u = pcs[cycle % Math.max(1, pcs.length)];
    return u ? { x: u.col + 0.5, y: u.row + 0.5 } : { x: 4, y: 8.6 };
  })();
  const chess = () => {
    const b = bestChessMove(s);
    if (!b) return null;
    const san = `${b.name === 'P' ? '' : b.name}${b.type === 'capture' || b.type === 'tower' ? 'x' : ''}${b.type === 'tower' ? 'K' : sq(b.c, b.r)}`;
    return { kind: 'move' as const, from: { x: b.fc + 0.5, y: b.fr + 0.5 }, to: { x: b.c + 0.5, y: b.r + 0.5 }, label: b.type === 'tower' ? 'BEST (!)' : 'BEST MOVE', verdict: 'best' as const, san };
  };
  if (mode === 0) return chess();
  if (mode === 1) {
    let tIdx = mineMemo.current.get(cycle);
    if (tIdx === undefined) {
      const mines = s.tiles.map((t, i) => (t.mine && t.fog && !t.flagged ? i : -1)).filter((i) => i >= 0);
      if (!mines.length) return chess();
      tIdx = mines[cycle % mines.length];
      mineMemo.current.set(cycle, tIdx);
      if (mineMemo.current.size > 30) mineMemo.current.delete([...mineMemo.current.keys()][0]);
    }
    const t = s.tiles[tIdx];
    const c = tIdx % COLS, r = Math.floor(tIdx / COLS);
    const verdict = t.mine ? 'brilliant' : t.kind === 'crater' ? 'blunder' : 'inaccuracy';
    return {
      kind: 'mine', from: anchor, to: { x: c + 0.5, y: r + 0.5 },
      label: verdict === 'brilliant' ? 'BRILLIANT (!!)' : verdict === 'blunder' ? 'BLUNDER (??)' : 'INACCURACY (?!)', verdict, san: `${sq(c, r)}!!`,
    };
  }
  if (mode === 2) return { kind: 'frog', from: { x: 1, y: 5 }, to: { x: -2.6, y: 3.2 }, label: 'FEED FROG', verdict: 'offboard', san: 'Frog+' };
  return { kind: 'sell', from: { x: 1, y: 3 }, to: { x: -2.6, y: 0.8 }, label: 'SELL PEACOIN', verdict: 'offboard', san: 'PEA→$' };
}

export function StockfishArrows({ s, tile }: { s: MatchState; tile: number }) {
  const sug = useStockfishSuggestion(s);
  if (!sug) return null;
  const color = sug.verdict === 'blunder' ? '#C0141E' : sug.verdict === 'inaccuracy' ? '#E0A800' : '#36C24A';
  const fx = sug.from.x * tile, fy = sug.from.y * tile, tx = sug.to.x * tile, ty = sug.to.y * tile;
  const ang = Math.atan2(ty - fy, tx - fx);
  const len = Math.hypot(tx - fx, ty - fy);
  const head = tile * 0.42;
  const w = tile * 0.2;
  const ex = tx - Math.cos(ang) * head, ey = ty - Math.sin(ang) * head;
  return (
    <svg className="sf-arrows" width={COLS * tile} height={ROWS * tile} overflow="visible" data-testid="sf-arrow" data-verdict={sug.verdict}>
      {len > 2 && (
        <g opacity="0.82">
          <line x1={fx} y1={fy} x2={ex} y2={ey} stroke={color} strokeWidth={w} strokeLinecap="round" />
          <polygon points={`${tx},${ty} ${ex + Math.sin(ang) * head * 0.8},${ey - Math.cos(ang) * head * 0.8} ${ex - Math.sin(ang) * head * 0.8},${ey + Math.cos(ang) * head * 0.8}`} fill={color} />
        </g>
      )}
      <g transform={`translate(${tx + (sug.verdict === 'offboard' ? -10 : 8)}, ${ty - tile * 0.55})`}>
        <rect x={sug.verdict === 'offboard' ? -110 : 0} y="0" width="118" height="20" fill={color} stroke="#14284B" strokeWidth="2" rx="3" />
        <text x={sug.verdict === 'offboard' ? -51 : 59} y="14" textAnchor="middle" fontFamily="Arial" fontWeight="900" fontSize="11" fill="#fff" stroke="#14284B" strokeWidth=".6">{sug.label}</text>
      </g>
    </svg>
  );
}
