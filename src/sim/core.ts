// Core helpers: constants, deterministic RNG, grid geometry, logging.
import type { MatchState, Team, Tile, Unit, LogEntry, FxKind, Fx } from './types';

export const COLS = 8;
export const ROWS = 10;
export const TICK_MS = 100;
export const DT = TICK_MS / 1000;
export const MATCH_DURATION = 240;
export const DOUBLE_ELIXIR_AT = 60; // seconds remaining
export const ELIXIR_MAX = 10;
export const ELIXIR_PER_SEC = 1 / 2.8;
export const FOG_ROW_MIN = 2;
export const FOG_ROW_MAX = 7;
export const MINE_COUNT = 14;
export const PLAYER_ROW_MIN = 5;
export const TOWER_RANGE = 4;
export const TOWER_HP = 2000;

export const RED_TOWER = { col: 3, row: 0 };
export const BLUE_TOWER = { col: 3, row: 8 };

// ---------------------------------------------------------------------------
// Deterministic RNG (mulberry32) — state stored as a number inside MatchState
// ---------------------------------------------------------------------------
export function rand(s: MatchState): number {
  let t = (s.rng = (s.rng + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export function randInt(s: MatchState, n: number): number {
  return Math.floor(rand(s) * n);
}
export function pick<T>(s: MatchState, arr: readonly T[]): T {
  return arr[randInt(s, arr.length)];
}
export function gauss(s: MatchState): number {
  const u = Math.max(1e-9, rand(s));
  const v = rand(s);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
export function shuffle<T>(s: MatchState, arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = randInt(s, i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// ---------------------------------------------------------------------------
// Grid
// ---------------------------------------------------------------------------
export const idx = (c: number, r: number) => r * COLS + c;
export const inBounds = (c: number, r: number) => c >= 0 && c < COLS && r >= 0 && r < ROWS;
export function tileAt(s: MatchState, c: number, r: number): Tile | null {
  return inBounds(c, r) ? s.tiles[idx(c, r)] : null;
}

export function towerTeamAt(c: number, r: number): Team | null {
  if (c >= RED_TOWER.col && c < RED_TOWER.col + 2 && r >= RED_TOWER.row && r < RED_TOWER.row + 2) return 'red';
  if (c >= BLUE_TOWER.col && c < BLUE_TOWER.col + 2 && r >= BLUE_TOWER.row && r < BLUE_TOWER.row + 2) return 'blue';
  return null;
}

export function unitCovers(u: Unit, c: number, r: number): boolean {
  return c >= u.col && c < u.col + u.w && r >= u.row && r < u.row + u.h;
}

/** Builds an occupancy array of unit ids (or -1). Multi-tile units fill every covered tile. */
export function occupancy(s: MatchState): Int32Array {
  const occ = new Int32Array(COLS * ROWS).fill(-1);
  for (const u of s.units) {
    if (u.hp <= 0) continue;
    for (let dr = 0; dr < u.h; dr++)
      for (let dc = 0; dc < u.w; dc++) {
        const c = u.col + dc, r = u.row + dr;
        if (inBounds(c, r)) occ[idx(c, r)] = u.id;
      }
  }
  return occ;
}

export function unitAt(s: MatchState, c: number, r: number): Unit | null {
  for (const u of s.units) if (u.hp > 0 && unitCovers(u, c, r)) return u;
  return null;
}

export function unitById(s: MatchState, id: number | null): Unit | null {
  if (id == null) return null;
  for (const u of s.units) if (u.id === id) return u;
  return null;
}

/** Tile is physically passable (not tower, not tetris block). Ignores units. */
export function passable(s: MatchState, c: number, r: number): boolean {
  if (!inBounds(c, r)) return false;
  if (towerTeamAt(c, r)) return false;
  return s.tiles[idx(c, r)].kind !== 'block';
}

export function chebyshevToTower(team: Team, c: number, r: number): number {
  const t = team === 'red' ? RED_TOWER : BLUE_TOWER;
  const dx = c < t.col ? t.col - c : c > t.col + 1 ? c - (t.col + 1) : 0;
  const dy = r < t.row ? t.row - r : r > t.row + 1 ? r - (t.row + 1) : 0;
  return Math.max(dx, dy);
}

export function unitCenter(u: Unit): { x: number; y: number } {
  const offX = u.dirC * u.progress;
  const offY = u.dirR * u.progress;
  return { x: u.col + u.w / 2 + offX, y: u.row + u.h / 2 + offY };
}

export function neighbors8(c: number, r: number): [number, number][] {
  const out: [number, number][] = [];
  for (let dr = -1; dr <= 1; dr++)
    for (let dc = -1; dc <= 1; dc++) {
      if (!dc && !dr) continue;
      if (inBounds(c + dc, r + dr)) out.push([c + dc, r + dr]);
    }
  return out;
}

export const fileName = (c: number) => 'abcdefgh'[c] ?? '?';
export const rankName = (r: number) => String(ROWS - r);
export const sq = (c: number, r: number) => fileName(c) + rankName(r);

// ---------------------------------------------------------------------------
// Log / FX / outbox helpers
// ---------------------------------------------------------------------------
let logSeq = 1;
export function log(s: MatchState, text: string, tone: LogEntry['tone'] = 'info') {
  s.log.push({ id: logSeq++, t: s.time, text, tone });
  if (s.log.length > 80) s.log.splice(0, s.log.length - 80);
}
export function fx(s: MatchState, kind: FxKind, x: number, y: number, ttl: number, extra: Partial<Fx> = {}) {
  s.fx.push({ id: s.nextId++, kind, x, y, t0: s.time, ttl, ...extra });
}
export function floatText(s: MatchState, x: number, y: number, text: string, color = '#14284B') {
  fx(s, 'float', x, y, 1.1, { text, color });
}
export function sfx(s: MatchState, name: string, vol = 1) {
  s.outbox.push({ type: 'sfx', name, vol });
}
export function shake(s: MatchState, power: number, x: number, y: number) {
  s.outbox.push({ type: 'shake', power, x, y });
}

/** Safe numeric guard: never allow NaN/Infinity to corrupt economy. */
export function num(v: number, fallback = 0): number {
  return Number.isFinite(v) ? v : fallback;
}
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
