// Player (and AI) actions. Every action validates first, then mutates atomically.
// Returns an ActionResult so the UI can show precise rejection reasons.
import { CARD_DEFS, BASE_DECK, effectiveCost } from '../content/cards';
import { UNIT_DEFS, isOtter, isWhale, isZombie } from '../content/units';
import { JOKERS, LINES } from '../content/world';
import { HAND_TABLE, cardChips, dmgMultFromScore, evaluate } from './poker';
import type { CardId, GachaId, Joker, MatchState, Modifiers, PokerResult, Ticker, Unit } from './types';
import {
  COLS, ROWS, PLAYER_ROW_MIN, idx, inBounds, log, fx, floatText, sfx, shake, pick, randInt, towerTeamAt, unitAt, unitById, sq, clamp, ELIXIR_MAX,
} from './core';
import { legalMoves, moveCooldown, type ChessMove } from './chess';
import {
  addElixir, damageTower, damageUnit, defuseMine, drawCards, floodTile, oceanCount, onEnterTile, recomputeNumbers, relocate,
  reveal, spawnUnit, spendElixir,
} from './mechanics';
import { tetroFits, triggerAudit, checkLineClears } from './engine';

export type ActionResult = { ok: true; msg?: string } | { ok: false; reason: string };
const ok = (msg?: string): ActionResult => ({ ok: true, msg });
const no = (reason: string): ActionResult => ({ ok: false, reason });

const live = (s: MatchState) => s.phase === 'live' && s.freeze <= 0;

// ---------------------------------------------------------------------------
// Deploy validation (shared with UI hover highlighting)
// ---------------------------------------------------------------------------
export function ownTileFree(s: MatchState, c: number, r: number): string | null {
  if (!inBounds(c, r)) return 'Out of bounds.';
  if (r < PLAYER_ROW_MIN) return 'Outside your jurisdiction (rows 1–5 only).';
  if (towerTeamAt(c, r)) return 'Tile reserved for the King.';
  const t = s.tiles[idx(c, r)];
  if (t.fog) return 'Tile not yet cleared by Minesweeper Compliance.';
  if (t.kind === 'block') return 'Tile occupied by a Tetris block.';
  if (unitAt(s, c, r)) return 'Tile already occupied.';
  return null;
}

export function whaleFootprint(c: number, r: number) {
  const c0 = clamp(c - 1, 0, COLS - 4);
  const r0 = clamp(r, 0, ROWS - 2);
  return { c0, r0, w: 4, h: 2 };
}

export function whaleValid(s: MatchState, c: number, r: number): string | null {
  const { c0, r0 } = whaleFootprint(c, r);
  for (let dr = 0; dr < 2; dr++) for (let dc = 0; dc < 4; dc++) {
    if (towerTeamAt(c0 + dc, r0 + dr)) return 'Whale may not land on a King Tower (union rules).';
    const u = unitAt(s, c0 + dc, r0 + dr);
    if (u && isWhale(u.kind)) return 'Whale-on-whale stacking is not supported in this build.';
  }
  return null;
}

export function otterPair(s: MatchState, c: number, r: number): [number, number] | null {
  if (ownTileFree(s, c, r)) return null;
  if (!ownTileFree(s, c + 1, r)) return [c, c + 1];
  if (!ownTileFree(s, c - 1, r)) return [c - 1, c];
  return null;
}

export function validateCard(s: MatchState, id: CardId, c: number, r: number): string | null {
  const def = CARD_DEFS[id];
  switch (def.target) {
    case 'own': return ownTileFree(s, c, r);
    case 'ownPair': return ownTileFree(s, c, r) ?? (otterPair(s, c, r) ? null : 'Otters require two adjacent free tiles. They will not be separated.');
    case 'whale': return whaleValid(s, c, r);
    case 'any': return inBounds(c, r) ? null : 'Out of bounds.';
    case 'none': return null;
  }
}

// ---------------------------------------------------------------------------
// Cards
// ---------------------------------------------------------------------------
export function playCard(s: MatchState, handIndex: number, c: number, r: number): ActionResult {
  if (!live(s)) return no('Match is not live.');
  const id = s.hand[handIndex];
  if (!id) return no('No card in that slot.');
  const cost = effectiveCost(id, s.mods);
  if (s.elixir + 1e-9 < cost) return no(`Insufficient Elixir (${cost} required).`);
  const err = validateCard(s, id, c, r);
  if (err) return no(err);
  if (!spendElixir(s, cost)) return no('Transaction declined.');
  const def = CARD_DEFS[id];
  switch (id) {
    case 'cherry': castCherry(s, c, r); break;
    case 'whale': case 'orbitalWhale': landWhale(s, id === 'orbitalWhale' ? 'orbitalWhale' : 'whale', c, r, false); break;
    case 'otters': {
      const [a, b] = otterPair(s, c, r)!;
      const o1 = spawnUnit(s, 'otter', 'blue', a, r);
      const o2 = spawnUnit(s, 'otter', 'blue', b, r);
      o1.partnerId = o2.id; o2.partnerId = o1.id;
      log(s, 'River Otters deployed. Hand-holding protocol engaged.', 'info');
      break;
    }
    case 'unoReverse': if (!castUnoReverse(s)) { addElixir(s, cost); s.stats.elixirSpent -= cost; return no('No eligible units to reverse. Card returned to sender.'); } break;
    case 'unoPlus4': castUnoPlus4(s); break;
    default: {
      const u = spawnUnit(s, def.unit!, 'blue', c, r);
      if (id === 'dolphin') floodTile(s, c, r);
      onEnterTile(s, u);
      if (id === 'wallnut' || id === 'taxWallnut') checkLineClears(s);
      if (id === 'cryptoKnight') log(s, 'Crypto-Bro Knight has entered the board. It would like to talk to you about an opportunity.', 'info');
    }
  }
  s.stats.deployed++;
  const next = s.queue.shift();
  if (next) { s.hand[handIndex] = next; s.queue.push(id); }
  sfx(s, 'deploy');
  return ok();
}

function castCherry(s: MatchState, c: number, r: number) {
  let defused = 0;
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    const cc = c + dc, rr = r + dr;
    if (!inBounds(cc, rr)) continue;
    const t = s.tiles[idx(cc, rr)];
    if (t.mine) { if (defuseMine(s, cc, rr)) defused++; }
    else if (t.fog) { t.fog = false; t.flagged = false; s.stats.tilesRevealed++; }
  }
  for (const u of s.units) {
    if (u.team !== 'red' || u.hp <= 0) continue;
    let hit = false;
    for (let dr = 0; dr < u.h && !hit; dr++) for (let dc = 0; dc < u.w && !hit; dc++)
      if (Math.abs(u.col + dc - c) <= 1 && Math.abs(u.row + dr - r) <= 1) hit = true;
    if (hit) damageUnit(s, u, 320, 'blue', c + 0.5, r + 0.5);
  }
  if (towerTeamAt(c, r) === 'red' || [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([a, b]) => towerTeamAt(c + a, r + b) === 'red')) damageTower(s, 'red', 160, 'blue', c + 0.5, r + 0.5);
  recomputeNumbers(s);
  fx(s, 'cherry', c + 0.5, r + 0.5, 0.9);
  shake(s, 6, c + 0.5, r + 0.5);
  sfx(s, 'boom');
  if (defused) { drawCards(s, defused, 'mines defused'); log(s, `Cherry Bomb defused ${defused} mine(s). Merger complete.`, 'good'); s.outbox.push({ type: 'rp', amount: 2 * defused }); }
}

export function landWhale(s: MatchState, kind: 'whale' | 'orbitalWhale', c: number, r: number, free: boolean) {
  const { c0, r0, w, h } = whaleFootprint(c, r);
  const inFoot = (cc: number, rr: number) => cc >= c0 && cc < c0 + w && rr >= r0 && rr < r0 + h;
  let crushed = 0, relocated = 0;
  for (const u of s.units) {
    if (u.hp <= 0) continue;
    let overlap = false;
    for (let dr = 0; dr < u.h && !overlap; dr++) for (let dc = 0; dc < u.w && !overlap; dc++) if (inFoot(u.col + dc, u.row + dr)) overlap = true;
    if (!overlap) continue;
    if (u.team === 'red') { u.hp = 0; crushed++; floatText(s, u.col + 0.5, u.row + 0.5, 'CRUSHED', '#B8296B'); }
    else if (relocate(s, u, inFoot)) relocated++;
    else u.hp = 0;
  }
  for (let dr = 0; dr < h; dr++) for (let dc = 0; dc < w; dc++) {
    const t = s.tiles[idx(c0 + dc, r0 + dr)];
    if (t.mine) { t.mine = false; s.stats.minesDefused++; }
    t.fog = false; t.flagged = false; t.kind = 'ocean'; t.blockHp = 0; t.tideTtl = 0; t.preTide = null;
  }
  const rad = kind === 'orbitalWhale' ? 2 : 1;
  for (let rr = r0 - rad; rr < r0 + h + rad; rr++) for (let cc = c0 - rad; cc < c0 + w + rad; cc++) {
    if (inBounds(cc, rr) && !inFoot(cc, rr)) floodTile(s, cc, rr);
  }
  recomputeNumbers(s);
  const landing = kind === 'orbitalWhale' ? 400 : s.mods.whaleLandingDmg;
  if (landing > 0) {
    for (const u of s.units) {
      if (u.team !== 'red' || u.hp <= 0) continue;
      if (u.col >= c0 - rad && u.col < c0 + w + rad && u.row >= r0 - rad && u.row < r0 + h + rad) damageUnit(s, u, landing, 'blue', c0 + 2, r0 + 1);
    }
  }
  const whale = spawnUnit(s, kind, 'blue', c0, r0);
  whale.abilityCd = 1.5;
  s.market.stocks.WHALE.pendingShock += 0.08;
  fx(s, 'shockwave', c0 + 2, r0 + 1, 1.1, { w: 4 + rad * 2, h: 2 + rad * 2 });
  fx(s, 'splash', c0 + 2, r0 + 1, 1.0);
  shake(s, 12, c0 + 2, r0 + 1);
  sfx(s, 'whale');
  s.outbox.push({ type: 'stamp', text: kind === 'orbitalWhale' ? 'ORBITAL WHALE' : 'WHALE', color: '#007A87' });
  log(s, `${pick(s, LINES.whaleLand)}${crushed ? ` ${crushed} enemy unit(s) crushed.` : ''}${relocated ? ` ${relocated} employee(s) relocated.` : ''}${free ? ' (Complimentary whale.)' : ''}`, 'info');
}

function castUnoReverse(s: MatchState): boolean {
  const mine = s.units.filter((u) => u.team === 'blue' && u.hp > 0 && u.w === 1);
  const theirs = s.units.filter((u) => u.team === 'red' && u.hp > 0 && u.kind !== 'irs' && !u.leaving);
  const picks: Unit[] = [];
  if (s.mods.diplomaticImmunity) {
    if (!theirs.length) return false;
    const a = theirs.splice(randInt(s, theirs.length), 1)[0];
    picks.push(a);
    if (theirs.length) picks.push(theirs[randInt(s, theirs.length)]);
  } else {
    if (!mine.length || !theirs.length) return false;
    picks.push(mine[randInt(s, mine.length)], theirs[randInt(s, theirs.length)]);
  }
  for (const u of picks) {
    u.team = u.team === 'blue' ? 'red' : 'blue';
    u.progress = 0; u.dirR = u.team === 'red' ? 1 : -1; u.dirC = 0;
    u.moveCd = 1; u.partnerId = isOtter(u.kind) ? u.partnerId : null;
    fx(s, 'promote', u.col + 0.5, u.row + 0.5, 0.9, { text: '⟲', color: u.team === 'blue' ? '#007A87' : '#B8296B' });
  }
  const names = picks.map((u) => `${UNIT_DEFS[u.kind].name} → ${u.team === 'blue' ? 'YOU' : 'THEM'}`).join(', ');
  log(s, `UNO REVERSE: ownership reassigned (${names}). Legal is reviewing.`, 'warn');
  sfx(s, 'uno');
  return true;
}

function castUnoPlus4(s: MatchState) {
  let placed = 0;
  for (let r = ROWS - 1; r >= PLAYER_ROW_MIN && placed < 4; r--) {
    const cols = [0, 1, 2, 5, 6, 7, 3, 4];
    for (const c of cols) {
      if (placed >= 4) break;
      if (!ownTileFree(s, c, r)) { spawnUnit(s, 'pawn', 'blue', c, r); placed++; }
    }
  }
  const jail = s.mods.diplomaticImmunity ? 6 : 0;
  const kinds = ['zombie', 'zombie', 'conehead', 'zombie'] as const;
  kinds.forEach((k, i) => s.spawnQueue.push({ kind: k, team: 'red', at: s.time + i * 0.4, jailed: jail }));
  log(s, `UNO +4: ${placed} Pawn(s) hired. 4 Zombies also hired (HR could not distinguish them).${jail ? ' Zombies detained at customs (6s).' : ''}`, 'warn');
  sfx(s, 'uno');
}

// ---------------------------------------------------------------------------
// Chess
// ---------------------------------------------------------------------------
export function playerChessMove(s: MatchState, unitId: number, c: number, r: number): ActionResult {
  if (!live(s)) return no('Match is not live.');
  const u = unitById(s, unitId);
  if (!u || u.hp <= 0 || u.team !== 'blue') return no('Piece unavailable.');
  if (!UNIT_DEFS[u.kind].chess && !u.promoted) return no('Not a chess piece.');
  if (u.status.jailed > 0) return no('Piece is currently incarcerated.');
  if (u.moveCd > 0) return no(`Move cooldown: ${u.moveCd.toFixed(1)}s remaining.`);
  const m = legalMoves(s, u).find((mv) => mv.c === c && mv.r === r);
  if (!m) return no('Illegal move under FIDE-SYNERGY bylaws.');
  performChessMove(s, u, m);
  return ok();
}

export function performChessMove(s: MatchState, u: Unit, m: ChessMove) {
  const def = UNIT_DEFS[u.kind];
  const from = sq(u.col, u.row);
  u.moveCd = u.moveCdMax = moveCooldown(s, u);
  u.progress = 0;
  const power = (def.capturePower ?? 150) * (1 + 0.15 * u.ascension);
  const effPower = u.promoted && def.chess === 'P' ? 520 : power;
  u.attackAt = s.time; u.attackDx = Math.sign(m.c - u.col); u.attackDy = Math.sign(m.r - u.row);
  if (m.type === 'tower') {
    const tt = towerTeamAt(m.c, m.r)!;
    // Checking the King is symbolic: towers take 30% of Capture Power, and the piece
    // suffers a recoil (double move cooldown) — Kings file grievances.
    damageTower(s, tt, effPower * 0.3, u.team, u.col + 0.5, u.row + 0.5);
    u.moveCd = u.moveCdMax = moveCooldown(s, u) * 2;
    fx(s, 'capture', m.c + 0.5, m.r + 0.5, 0.6);
    sfx(s, 'capture');
    shake(s, 4, m.c + 0.5, m.r + 0.5);
    if (u.team === 'blue') log(s, `${def.name} ${from}x♚ — direct hit on the Red King.`, 'good');
    return;
  }
  if (m.type === 'swap') {
    const o = unitById(s, m.targetId ?? null);
    if (!o) return;
    const [oc, or] = [o.col, o.row];
    o.col = u.col; o.row = u.row; u.col = oc; u.row = or;
    fx(s, 'promote', u.col + 0.5, u.row + 0.5, 0.6, { text: '⇄', color: '#007A87' });
    log(s, `Quantum Castling: ${def.name} and ${UNIT_DEFS[o.kind].name} swapped desks.`, 'info');
    sfx(s, 'move');
    return;
  }
  if (m.type === 'capture') {
    const t = unitById(s, m.targetId ?? null);
    if (!t) return;
    if (t.status.shield > 0) {
      t.status.shield--;
      floatText(s, t.col + 0.5, t.row, 'OBJECTION! OVERRULED', '#B8296B');
      log(s, 'Capture attempt overruled by the Lawyer Bishop\'s legal shield.', 'legal');
      sfx(s, 'objection');
      return;
    }
    const tdef = UNIT_DEFS[t.kind];
    const instant = (!!tdef.chess || t.promoted) && t.w === 1;
    if (instant) t.hp = 0;
    else damageUnit(s, t, effPower, u.team, u.col + 0.5, u.row + 0.5);
    fx(s, 'capture', m.c + 0.5, m.r + 0.5, 0.6);
    sfx(s, 'capture');
    if (t.hp <= 0 && t.w === 1 && t.h === 1) {
      u.col = m.c; u.row = m.r;
      onEnterTile(s, u);
    }
    if (u.team === 'blue') {
      s.stats.captures++;
      s.outbox.push({ type: 'bpxp', amount: 12 });
      drawCards(s, 1, 'capture');
      log(s, `${def.name} ${from}x${sq(m.c, m.r)} ${tdef.name}. ${pick(s, LINES.capture)}`, 'good');
      if (s.mods.singularity) damageTower(s, 'red', 150, 'blue', m.c, m.r);
      if (u.kind === 'cryptoKnight') { s.market.stocks.PEACOIN.pendingShock += 0.1; addElixir(s, 1); floatText(s, u.col + 0.5, u.row, '+1 ⚗ PUMP', '#E0A800'); }
      if (u.kind === 'empress') { addElixir(s, 2); floatText(s, u.col + 0.5, u.row, '+2 ⚗ TAX-FREE', '#E0A800'); }
      if (u.kind === 'soggyPawn' && t.hp <= 0) floodTile(s, u.col, u.row);
    } else {
      log(s, `Enemy ${def.name} captured your ${tdef.name} on ${sq(m.c, m.r)}. Headcount adjusted.`, 'bad');
    }
  } else {
    u.col = m.c; u.row = m.r;
    sfx(s, 'move', 0.6);
    onEnterTile(s, u);
  }
  if (u.hp > 0) afterLanding(s, u);
}

function afterLanding(s: MatchState, u: Unit) {
  const def = UNIT_DEFS[u.kind];
  if (u.team === 'blue' && def.chess === 'N' && s.mods.knightSplash > 0) {
    let n = 0;
    for (const e of s.units) if (e.team === 'red' && e.hp > 0 && Math.abs(e.col - u.col) <= 1 && Math.abs(e.row - u.row) <= 1) { damageUnit(s, e, s.mods.knightSplash, 'blue', u.col + 0.5, u.row + 0.5); n++; }
    fx(s, 'shockwave', u.col + 0.5, u.row + 0.5, 0.5, { w: 3, h: 3 });
    if (n) sfx(s, 'boom', 0.4);
  }
  const promoRow = u.team === 'blue' ? 0 : ROWS - 1;
  if (def.chess === 'P' && !u.promoted && u.row === promoRow) {
    u.promoted = true;
    u.maxHp += 200; u.hp += 200;
    fx(s, 'promote', u.col + 0.5, u.row + 0.5, 1.2, { text: '♛', color: '#E0A800' });
    sfx(s, 'promote');
    if (u.team === 'blue') {
      log(s, `${def.name} promoted to Queen. Compensation unchanged.`, 'good');
      if (s.mods.nuclearPromotion) {
        for (const e of s.units) if (e.team === 'red' && e.hp > 0 && Math.abs(e.col - u.col) <= 1 && Math.abs(e.row - u.row) <= 1) damageUnit(s, e, 450, 'blue', u.col + 0.5, u.row + 0.5);
        for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (towerTeamAt(u.col + dc, u.row + dr) === 'red') { damageTower(s, 'red', 300, 'blue', u.col, u.row); dr = 2; break; }
        fx(s, 'nuke', u.col + 0.5, u.row + 0.5, 1.4);
        shake(s, 12, u.col + 0.5, u.row + 0.5);
        sfx(s, 'boom');
        log(s, 'NUCLEAR PAWN PROMOTION. Career growth has been measured in kilotons.', 'warn');
      }
    } else log(s, 'An enemy Pawn was promoted to Queen. Nepotism suspected.', 'bad');
  }
}

// ---------------------------------------------------------------------------
// Minesweeper clicks
// ---------------------------------------------------------------------------
export function clickReveal(s: MatchState, c: number, r: number): ActionResult {
  if (!live(s)) return no('Match is not live.');
  const t = s.tiles[idx(c, r)];
  if (!t.fog) return no('Already revealed.');
  if (t.flagged) return no('Tile is flagged. Right-click to unflag.');
  if (unitAt(s, c, r)) return no('Tile is occupied.');
  const n = reveal(s, c, r);
  if (n < 0) { log(s, pick(s, LINES.failure), 'bad'); return ok('BOOM'); }
  sfx(s, 'reveal', 0.6);
  drawCards(s, 1, 'tile cleared');
  return ok();
}

export function toggleFlag(s: MatchState, c: number, r: number): ActionResult {
  if (!live(s)) return no('Match is not live.');
  const t = s.tiles[idx(c, r)];
  if (!t.fog) return no('Only fogged tiles can be flagged.');
  const flags = s.tiles.filter((x) => x.flagged).length;
  if (!t.flagged && flags >= 16) return no('Flag budget exhausted (16). Submit a requisition form.');
  t.flagged = !t.flagged;
  sfx(s, 'flag', 0.6);
  return ok();
}

// ---------------------------------------------------------------------------
// Poker
// ---------------------------------------------------------------------------
let pokerSeq = 1;
export function togglePokerSelect(s: MatchState, cardId: number) {
  const p = s.poker;
  if (!p.hand.some((c) => c.id === cardId)) return;
  p.selected = p.selected.includes(cardId) ? p.selected.filter((x) => x !== cardId) : p.selected.length < 5 ? [...p.selected, cardId] : p.selected;
  sfx(s, 'card', 0.4);
}

export function scoreHand(s: MatchState): ActionResult {
  if (!live(s)) return no('Match is not live.');
  const p = s.poker;
  if (p.pending) return no('A hand is already being audited.');
  const sel = p.selected.length ? p.hand.filter((c) => p.selected.includes(c.id)) : [...p.hand];
  if (!sel.length) return no('No cards in hand. Capture something or clear mines.');
  const ev = evaluate(sel);
  const cardCh = ev.scoring.reduce((a, c) => a + cardChips(c.rank), 0);
  const otters = s.units.filter((u) => u.team === 'blue' && isOtter(u.kind) && u.hp > 0).length;
  const jokerChips = s.jokers.includes('otterUnion') ? otters * 20 : 0;
  let jokerMult = 0;
  if (s.jokers.includes('soggyBishop')) jokerMult += Math.floor(oceanCount(s) / 3);
  if (s.mods.riggedDeck) jokerMult += 3;
  const chips = ev.chips + cardCh + jokerChips;
  const mult = ev.mult + jokerMult;
  const score = chips * mult;
  const dmgMult = dmgMultFromScore(score);
  const result: PokerResult = {
    name: ev.name, baseChips: ev.chips, cardChips: cardCh, jokerChips, chips, baseMult: ev.mult, jokerMult, mult, score, dmgMult,
    cards: ev.scoring, scoredAt: s.time, seq: pokerSeq++,
  };
  const used = new Set(sel.map((c) => c.id));
  p.hand = p.hand.filter((c) => !used.has(c.id));
  p.selected = [];
  p.lastResult = result;
  p.pending = { applyAt: s.time + 1.9, mult: dmgMult, name: ev.name };
  s.stats.handsScored++;
  if (score > s.stats.bestScore) { s.stats.bestScore = score; s.stats.bestHand = ev.name; }
  s.outbox.push({ type: 'poker', result });
  s.outbox.push({ type: 'bpxp', amount: 10 });
  log(s, `Hand scored: ${ev.name} — ${chips} CHIPS × ${mult} MULT = ${score}.`, 'info');
  return ok();
}
export const HANDS = HAND_TABLE;

// ---------------------------------------------------------------------------
// Market
// ---------------------------------------------------------------------------
export function buyStock(s: MatchState, sym: Ticker): ActionResult {
  if (!live(s)) return no('Market closed.');
  const st = s.market.stocks[sym];
  if (!spendElixir(s, st.price)) return no(`Insufficient Elixir (${st.price.toFixed(2)} required).`);
  st.holdings++;
  st.costBasis += st.price;
  s.stats.stockTrades++;
  sfx(s, 'cash', 0.6);
  return ok();
}

export function sellStock(s: MatchState, sym: Ticker): ActionResult {
  if (!live(s)) return no('Market closed.');
  const st = s.market.stocks[sym];
  if (st.holdings <= 0) return no('No shares held. Shorting requires Executive clearance.');
  const avg = st.costBasis / st.holdings;
  const proceeds = st.price * (1 + s.mods.sellBonus);
  st.holdings--;
  st.costBasis = Math.max(0, st.costBasis - avg);
  if (st.holdings === 0) st.costBasis = 0;
  const room = ELIXIR_MAX - s.elixir;
  const toElixir = Math.min(room, proceeds);
  s.elixir = clamp(s.elixir + toElixir, 0, ELIXIR_MAX);
  const overflow = proceeds - toElixir;
  if (overflow > 0.01) {
    const gems = Math.round(overflow * 100);
    s.outbox.push({ type: 'gems', amount: gems, reason: 'Offshore overflow account' });
    log(s, `Elixir cap reached. ${overflow.toFixed(2)} Elixir wired offshore as ${gems} Gems.`, 'legal');
  }
  s.stats.stockTrades++;
  s.stats.stockProfit += proceeds - avg;
  sfx(s, 'cash', 0.6);
  return ok();
}

// ---------------------------------------------------------------------------
// Legal & facilities
// ---------------------------------------------------------------------------
export function objection(s: MatchState): ActionResult {
  if (!live(s)) return no('Court is not in session.');
  if (s.objectionCd > 0) return no(`Objection on cooldown (${Math.ceil(s.objectionCd)}s).`);
  const enemies = s.units.filter((u) => u.team === 'red' && u.hp > 0 && !u.leaving).sort((a, b) => b.hp - a.hp || a.id - b.id);
  s.objectionCd = 45;
  s.freeze = 1;
  s.stats.objections++;
  s.outbox.push({ type: 'courtroom' });
  sfx(s, 'objection');
  const t = enemies[0];
  if (t) {
    t.status.jailed = 8;
    fx(s, 'jail', t.col + 0.5, t.row + 0.5, 8);
    log(s, `${pick(s, LINES.objection)} (${UNIT_DEFS[t.kind].name}, ${Math.round(t.hp)} HP)`, 'legal');
  } else log(s, 'OBJECTION! …to nothing in particular. The court is confused but impressed.', 'legal');
  return ok();
}

export function bribeAgent(s: MatchState, unitId: number): ActionResult {
  if (!live(s)) return no('Match is not live.');
  const u = unitById(s, unitId);
  if (!u || u.kind !== 'irs' || u.hp <= 0 || u.leaving) return no('No agent to bribe.');
  if (!spendElixir(s, 2)) return no('Bribe requires 2 Elixir. The IRS does not accept IOUs.');
  u.leaving = true;
  u.hp = 0;
  floatText(s, u.col + 0.5, u.row, 'BRIBED', '#E0A800');
  log(s, 'IRS Agent accepted a 2 Elixir "consulting fee" and left. This never happened.', 'legal');
  sfx(s, 'cash');
  return ok();
}

export function feedFrog(s: MatchState): ActionResult {
  const f = s.frog;
  if (f.feedCd > 0) return no('Frog is still digesting the previous allocation.');
  f.hunger = clamp(f.hunger + 45, 0, 100);
  f.feedCd = 2;
  sfx(s, 'frog');
  log(s, '1x Frog Pellet allocated. The frog is (temporarily) emotionally supported.', 'good');
  return ok();
}

export function submitFrogTicket(s: MatchState): ActionResult {
  if (s.frog.pendingTicket) return no(`Ticket ${s.frog.pendingTicket.id} is already open.`);
  const id = 'INC-' + (100000 + randInt(s, 899999));
  s.frog.pendingTicket = { id, resolveAt: s.time + 10 };
  log(s, `Ticket ${id} submitted to Amphibian Services. Estimated resolution: 10 business seconds.`, 'legal');
  return ok(id);
}

export function fishResult(s: MatchState, caught: boolean): ActionResult {
  s.fishingCd = 8;
  if (!caught) { log(s, 'The fish has declined your offer. Fishing license remains valid.', 'info'); return ok(); }
  addElixir(s, 2);
  s.stats.fishCaught++;
  const pawns = s.units.filter((u) => u.team === 'red' && u.hp > 0 && (u.kind === 'pawn' || u.kind === 'soggyPawn') && !u.promoted).sort((a, b) => b.row - a.row || a.id - b.id);
  const p = pawns[0];
  if (p) {
    p.team = 'blue'; p.moveCd = 1; p.dirR = -1;
    fx(s, 'promote', p.col + 0.5, p.row + 0.5, 1, { text: '🐟', color: '#007A87' });
    log(s, `Fish caught (+2 Elixir). An enemy Pawn on ${sq(p.col, p.row)} accepted the fish and defected.`, 'good');
  } else log(s, 'Fish caught (+2 Elixir). No enemy Pawns available for bribery; fish retained as an asset.', 'good');
  sfx(s, 'cash');
  return ok();
}

export function buyJoker(s: MatchState, id: Joker['id']): ActionResult {
  if (s.jokers.includes(id)) return no('Joker already employed.');
  const slot = s.jokers.indexOf(null);
  if (slot < 0) return no('All 3 Joker slots occupied.');
  if (!spendElixir(s, JOKERS[id].cost)) return no(`Joker costs ${JOKERS[id].cost} Elixir.`);
  s.jokers[slot] = id;
  log(s, `Joker "${JOKERS[id].name}" hired. ${JOKERS[id].fine}`, 'info');
  sfx(s, 'card');
  return ok();
}

export function sellJoker(s: MatchState, slot: number): ActionResult {
  const id = s.jokers[slot];
  if (!id) return no('Empty slot.');
  s.jokers[slot] = null;
  addElixir(s, 2);
  log(s, `Joker "${JOKERS[id].name}" laid off. Severance: +2 Elixir (to you, somehow).`, 'info');
  return ok();
}

export function kingEmote(s: MatchState, text: string): ActionResult {
  if (s.emoteCd > 0) return no('Emote cooldown.');
  s.blueEmote = { text, at: s.time };
  s.emoteCd = 3;
  sfx(s, 'emote');
  return ok();
}

export function tetroShift(s: MatchState, dx: number): ActionResult {
  const t = s.tetro;
  if (!t.active || !live(s)) return no('No active tetromino.');
  if (!tetroFits(s, t.shape, t.col + dx, t.row)) return no('Blocked.');
  t.col += dx;
  sfx(s, 'tick', 0.4);
  return ok();
}

export function tetroRotate(s: MatchState): ActionResult {
  const t = s.tetro;
  if (!t.active || !live(s)) return no('No active tetromino.');
  const maxR = Math.max(...t.shape.map((c) => c[1]));
  let rot = t.shape.map(([dc, dr]) => [maxR - dr, dc]);
  const minC = Math.min(...rot.map((c) => c[0])), minR = Math.min(...rot.map((c) => c[1]));
  rot = rot.map(([a, b]) => [a - minC, b - minR]);
  for (const kick of [0, -1, 1, -2, 2]) {
    if (tetroFits(s, rot, t.col + kick, t.row)) { t.shape = rot; t.col += kick; sfx(s, 'tick', 0.4); return ok(); }
  }
  return no('Rotation blocked.');
}

export function tetroDrop(s: MatchState): ActionResult {
  const t = s.tetro;
  if (!t.active || !live(s)) return no('No active tetromino.');
  while (tetroFits(s, t.shape, t.col, t.row + 1)) t.row++;
  t.fallCd = 0;
  return ok();
}

// ---------------------------------------------------------------------------
// Cheats & external rewards
// ---------------------------------------------------------------------------
export function cheatWhale(s: MatchState): ActionResult {
  if (s.phase !== 'live') return no('Match not live.');
  landWhale(s, 'whale', 3, 4, true);
  fx(s, 'sonar', 4, 5, 1.4);
  for (const e of s.units) if (e.team === 'red' && e.hp > 0 && Math.abs(e.col + 0.5 - 4) <= 3 && Math.abs(e.row + 0.5 - 5) <= 3) damageUnit(s, e, 60, 'blue', 4, 5);
  return ok();
}
export function cheatEnPassant(s: MatchState) { addElixir(s, 2); log(s, 'Google En Passant. Holy hell. (+2 Elixir)', 'good'); }
export function cheatTaxFraud(s: MatchState) {
  if (s.phase === 'live') triggerAudit(s, true);
  s.outbox.push({ type: 'gems', amount: 5000, reason: 'TAXFRAUD' });
  log(s, 'FEDERAL NOTICE: 5000 Gems of undeclared income detected. An agent has been dispatched.', 'legal');
}
export function grantElixir(s: MatchState, n: number, why: string) { addElixir(s, n); log(s, `${why}: +${n} Elixir.`, 'good'); }
export function grantPokerCard(s: MatchState) { drawCards(s, 1, 'Per-Minute Reward'); }

export function setModifiers(s: MatchState, mods: Modifiers) { s.mods = mods; }

export function setLoadout(s: MatchState, equipped: GachaId[], ascension: Partial<Record<GachaId, number>>) {
  s.loadout = { equipped: [...equipped], ascension: { ...ascension } };
  const deck = new Set<CardId>([...BASE_DECK, ...equipped]);
  s.queue = s.queue.filter((c) => deck.has(c));
  for (let i = 0; i < s.hand.length; i++) {
    if (!deck.has(s.hand[i])) {
      const nxt = s.queue.shift();
      if (nxt) s.hand[i] = nxt;
    }
  }
  for (const c of deck) if (!s.hand.includes(c) && !s.queue.includes(c)) s.queue.push(c);
}

// misc re-exports for UI
export { isZombie };
