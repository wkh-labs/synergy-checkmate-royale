// Headless bot-played matches (solo vs AI, and PvP bot vs bot) checking invariants:
// no NaN, no tile overlaps, elixir bounds, and that matches terminate.
import { createMatch, AI_SIDE, type SideConfig } from '../src/sim/init';
import { step } from '../src/sim/engine';
import { ACTIONS } from '../src/sim/actions';
import { computeModifiers, TECH } from '../src/content/tech';
import { legalMoves } from '../src/sim/chess';
import type { GachaId, MatchState, Team } from '../src/sim/types';

const side = (name: string, techs: string[], equipped: GachaId[]): SideConfig => ({ name, controller: 'human', mods: computeModifiers(techs), equipped, ascension: {} });

function bot(s: MatchState, team: Team, i: number) {
  const zone = (r: number) => (team === 'blue' ? 5 + (r % 5) : r % 5);
  if (i % 7 === 0) for (let h = 0; h < 4; h++) for (let k = 0; k < 12; k++) { if (ACTIONS.playCard(s, team, h, Math.floor(Math.random() * 8), zone(Math.floor(Math.random() * 5))).ok) break; }
  if (i % 5 === 0) for (const u of s.units) if (u.team === team && u.moveCd <= 0) {
    const ms = legalMoves(s, u);
    if (ms.length) { const m = ms.find((x) => x.type !== 'move') ?? ms[Math.floor(Math.random() * ms.length)]; ACTIONS.playerChessMove(s, team, u.id, m.c, m.r); }
  }
  if (i % 13 === 0) ACTIONS.clickReveal(s, team, Math.floor(Math.random() * 8), 2 + Math.floor(Math.random() * 6));
  if (i % 17 === 0) ACTIONS.toggleFlag(s, team, Math.floor(Math.random() * 8), 2 + Math.floor(Math.random() * 6));
  if (i % 31 === 0) ACTIONS.scoreHand(s, team);
  if (i % 40 === 0) ACTIONS.buyStock(s, team, 'PEACOIN');
  if (i % 57 === 0) ACTIONS.sellStock(s, team, 'PEACOIN');
  if (i % 450 === 0) ACTIONS.objection(s, team);
  if (i % 300 === 0) ACTIONS.feedFrog(s, team);
  if (i % 3 === 0) ACTIONS.tetroShift(s, team, Math.random() < 0.5 ? -1 : 1);
}

function run(seed: number, mode: 'solo' | 'pvp', techs: string[], equipped: GachaId[]) {
  const s = createMatch({ seed, mode, blue: side('Blue Bot', techs, equipped), red: mode === 'pvp' ? side('Red Bot', [], []) : AI_SIDE });
  let errs = 0;
  for (let i = 0; i < 2700 && s.phase !== 'ended'; i++) {
    step(s);
    bot(s, 'blue', i);
    if (mode === 'pvp') bot(s, 'red', i + 3);
    s.outbox.length = 0;
    for (const t of ['blue', 'red'] as Team[]) { const e = s.players[t].elixir; if (!Number.isFinite(e) || e < 0 || e > 10) { errs++; console.log('bad elixir', t, e); } }
    const occ = new Map<string, number>();
    for (const u of s.units) if (u.hp > 0) for (let dr = 0; dr < u.h; dr++) for (let dc = 0; dc < u.w; dc++) {
      const k = (u.col + dc) + ',' + (u.row + dr); if (occ.has(k)) { errs++; if (errs < 5) console.log('overlap', k, u.kind, occ.get(k)); } occ.set(k, u.id);
    }
    for (const u of s.units) if (!Number.isFinite(u.hp)) { errs++; console.log('nan hp', u.kind); }
  }
  return { seed, mode, winner: s.winner, time: s.time, red: Math.round(s.towers.red.hp), blue: Math.round(s.towers.blue.hp), errs, ended: s.phase === 'ended' };
}
for (let seed = 1; seed <= 4; seed++) console.log(JSON.stringify(run(seed, 'solo', seed % 2 ? [] : TECH.map((t) => t.id), seed > 2 ? ['empress', 'cyberOtter', 'dolphin'] : [])));
for (let seed = 5; seed <= 8; seed++) console.log(JSON.stringify(run(seed, 'pvp', seed % 2 ? [] : TECH.slice(0, 10).map((t) => t.id), [])));
