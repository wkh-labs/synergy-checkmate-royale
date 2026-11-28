// Chess legality. Pieces are blocked by units, towers and Tetris blocks; fog does
// NOT block (that is the whole point — moving into fog is a minesweeper gamble).
// Flagged fog tiles are off-limits to the blue team (marked hazards).
import { UNIT_DEFS } from '../content/units';
import type { MatchState, Unit } from './types';
import { inBounds, tileAt, towerTeamAt, unitAt } from './core';

export interface ChessMove {
  c: number;
  r: number;
  type: 'move' | 'capture' | 'tower' | 'swap';
  targetId?: number;
}

type Cls = ChessMove | 'blocked' | null;

function classify(s: MatchState, u: Unit, c: number, r: number): Cls {
  if (!inBounds(c, r)) return null;
  const tt = towerTeamAt(c, r);
  if (tt) return tt !== u.team ? { c, r, type: 'tower' } : 'blocked';
  const tile = tileAt(s, c, r)!;
  if (tile.kind === 'block') return 'blocked';
  const other = unitAt(s, c, r);
  if (other) {
    if (other.team !== u.team) return { c, r, type: 'capture', targetId: other.id };
    return 'blocked';
  }
  if (tile.fog && tile.flag === u.team) return 'blocked'; // your own Red Flags are marked hazards
  return { c, r, type: 'move' };
}

const ORTHO = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const KNIGHT = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];

function slide(s: MatchState, u: Unit, dirs: number[][], out: ChessMove[]) {
  for (const [dc, dr] of dirs) {
    let c = u.col + dc, r = u.row + dr;
    for (;;) {
      const k = classify(s, u, c, r);
      if (k === null || k === 'blocked') break;
      out.push(k);
      if (k.type !== 'move') break;
      c += dc; r += dr;
    }
  }
}

export function legalMoves(s: MatchState, u: Unit): ChessMove[] {
  const def = UNIT_DEFS[u.kind];
  const ck = u.promoted ? 'Q' : def.chess;
  if (!ck || u.hp <= 0) return [];
  const out: ChessMove[] = [];
  const fwd = u.team === 'blue' ? -1 : 1;
  switch (ck) {
    case 'P': {
      const one = classify(s, u, u.col, u.row + fwd);
      if (one && one !== 'blocked') {
        if (one.type === 'move') {
          out.push(one);
          const home = u.team === 'blue' ? u.row >= 8 : u.row <= 1;
          if (home) {
            const two = classify(s, u, u.col, u.row + fwd * 2);
            if (two && two !== 'blocked' && two.type === 'move') out.push(two);
          }
        } else if (one.type === 'tower') out.push(one);
      }
      for (const dc of [-1, 1]) {
        const d = classify(s, u, u.col + dc, u.row + fwd);
        if (d && d !== 'blocked' && (d.type === 'capture' || d.type === 'tower')) out.push(d);
      }
      if (s.players[u.team].mods.pawnSideCapture) {
        for (const dc of [-1, 1]) {
          const d = classify(s, u, u.col + dc, u.row);
          if (d && d !== 'blocked' && d.type === 'capture') out.push(d);
        }
      }
      break;
    }
    case 'N':
      for (const [dc, dr] of KNIGHT) {
        const k = classify(s, u, u.col + dc, u.row + dr);
        if (k && k !== 'blocked') out.push(k);
      }
      break;
    case 'B': slide(s, u, DIAG, out); break;
    case 'R': slide(s, u, ORTHO, out); break;
    case 'Q': slide(s, u, [...ORTHO, ...DIAG], out); break;
  }
  if (ck === 'R' && s.players[u.team].mods.quantumCastling) {
    for (const o of s.units) {
      if (o.id !== u.id && o.team === u.team && o.hp > 0 && o.w === 1 && o.h === 1) out.push({ c: o.col, r: o.row, type: 'swap', targetId: o.id });
    }
  }
  // dedupe (tower tiles can appear twice from diagonal + forward)
  const seen = new Set<string>();
  return out.filter((m) => {
    const k = m.c + ',' + m.r + m.type;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

export function moveCooldown(s: MatchState, u: Unit): number {
  const def = UNIT_DEFS[u.kind];
  const pl = s.players[u.team];
  if (pl.controller === 'ai') return 3.0;
  let cd = def.moveCd ?? 2.5;
  if ((def.chess === 'R') && !u.promoted) cd = Math.min(cd, pl.mods.rookCd);
  return cd * pl.mods.chessCdMult;
}
