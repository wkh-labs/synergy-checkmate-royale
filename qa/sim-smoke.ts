import { createMatch } from '../src/sim/init';
import { step } from '../src/sim/engine';
import * as A from '../src/sim/actions';
import { computeModifiers, TECH } from '../src/content/tech';
import { legalMoves } from '../src/sim/chess';
import { CARD_DEFS } from '../src/content/cards';

function run(seed: number, techs: string[], equipped: any[]) {
  const s = createMatch({ seed, mods: computeModifiers(techs), equipped, ascension: {} });
  let errs = 0;
  for (let i = 0; i < 2600 && s.phase !== 'ended'; i++) {
    step(s);
    // bot: play affordable cards on random own tiles
    if (i % 7 === 0) {
      for (let h = 0; h < 4; h++) {
        const id = s.hand[h];
        for (let tries = 0; tries < 12; tries++) {
          const c = Math.floor(Math.random() * 8), r = 5 + Math.floor(Math.random() * 5);
          const res = A.playCard(s, h, c, r);
          if (res.ok) break;
        }
        void id; void CARD_DEFS;
      }
    }
    if (i % 5 === 0) {
      for (const u of s.units) if (u.team === 'blue' && u.moveCd <= 0) {
        const ms = legalMoves(s, u);
        if (ms.length) { const m = ms.find(m => m.type !== 'move') ?? ms[Math.floor(Math.random() * ms.length)]; A.playerChessMove(s, u.id, m.c, m.r); }
      }
    }
    if (i % 13 === 0) { const c = Math.floor(Math.random()*8), r = 2+Math.floor(Math.random()*6); A.clickReveal(s, c, r); }
    if (i % 31 === 0) A.scoreHand(s);
    if (i % 40 === 0) A.buyStock(s, 'PEACOIN');
    if (i % 57 === 0) A.sellStock(s, 'PEACOIN');
    if (i % 450 === 0) A.objection(s);
    if (i % 300 === 0) A.feedFrog(s);
    if (i % 3 === 0) A.tetroShift(s, Math.random() < 0.5 ? -1 : 1);
    s.outbox.length = 0;
    // invariants
    if (!Number.isFinite(s.elixir) || s.elixir < 0 || s.elixir > 10) { errs++; console.log('bad elixir', s.elixir); }
    const occ = new Map<string, number>();
    for (const u of s.units) if (u.hp > 0) for (let dr = 0; dr < u.h; dr++) for (let dc = 0; dc < u.w; dc++) {
      const k = (u.col+dc)+','+(u.row+dr); if (occ.has(k)) { errs++; if (errs < 5) console.log('overlap', k, u.kind, occ.get(k)); } occ.set(k, u.id);
    }
    for (const u of s.units) if (!Number.isFinite(u.hp)) { errs++; console.log('nan hp', u.kind); }
  }
  return { seed, result: s.result, time: s.time, red: s.towers.red.hp, blue: s.towers.blue.hp, stats: s.stats, errs, units: s.units.length };
}
for (let seed = 1; seed <= 4; seed++) console.log(JSON.stringify(run(seed, seed % 2 ? [] : TECH.map(t => t.id), seed > 2 ? ['empress', 'cyberOtter', 'dolphin'] : [])));
