// Shared mutation primitives: spawning, damage, deaths, mines, flooding, cards.
// Every primitive is team-generic: either side of the board may be a human.
import { UNIT_DEFS, isOtter, isWhale, isZombie, isBishop } from '../content/units';
import { LINES } from '../content/world';
import { other, type MatchState, type PlayingCard, type PlayerState, type Team, type Unit, type UnitKind } from './types';
import {
  COLS, ROWS, idx, inBounds, log, fx, floatText, sfx, shake, pick, rand, shuffle,
  towerTeamAt, unitAt, neighbors8, unitCenter, num, clamp, ELIXIR_MAX,
} from './core';

export const P = (s: MatchState, t: Team): PlayerState => s.players[t];
export const isHuman = (s: MatchState, t: Team) => s.players[t].controller === 'human';

// ---------------------------------------------------------------------------
// Units
// ---------------------------------------------------------------------------
export function spawnUnit(s: MatchState, kind: UnitKind, team: Team, col: number, row: number, opts: { jailed?: number } = {}): Unit {
  const def = UNIT_DEFS[kind];
  const pl = P(s, team);
  const asc = pl.loadout.ascension[kind as keyof typeof pl.loadout.ascension] ?? 0;
  let hp = def.hp * (1 + 0.15 * asc);
  if (isOtter(kind)) hp *= pl.mods.otterHpMult;
  hp = Math.round(hp);
  const u: Unit = {
    id: s.nextId++, kind, team, col, row, w: def.w ?? 1, h: def.h ?? 1,
    hp, maxHp: hp, progress: 0, dirC: 0, dirR: team === 'red' ? 1 : -1,
    atkCd: def.atkCd ? def.atkCd * 0.5 : 0, moveCd: 0.6, moveCdMax: def.moveCd ?? 0,
    prodCd: kind === 'sunflower' ? pl.mods.sunflowerInterval : (def.prodCd ?? 0),
    abilityCd: 3,
    status: { jailed: opts.jailed ?? 0, strike: 0, bereaved: false, drowning: false, shield: kind === 'lawyerBishop' ? 1 : 0 },
    partnerId: null, ascension: asc,
    hitAt: -99, hitDx: 0, hitDy: 0, attackAt: -99, attackDx: 0, attackDy: 0,
    spawnedAt: s.time, promoted: kind === 'queen', leaving: false,
  };
  s.units.push(u);
  fx(s, 'deploy', col + u.w / 2, row + u.h / 2, 0.5, { w: u.w, h: u.h, color: team === 'blue' ? '#007A87' : '#B8296B' });
  return u;
}

export function isAquatic(s: MatchState, u: Unit): boolean {
  if (UNIT_DEFS[u.kind].aquatic) return true;
  const pl = P(s, u.team);
  if (pl.mods.drownImmuneAll) return true;
  if (isBishop(u.kind) && pl.jokers.includes('soggyBishop')) return true;
  return false;
}

export function dmgMultiplier(s: MatchState, team: Team | 'neutral'): number {
  if (team === 'neutral') return 1;
  const pk = P(s, team).poker;
  return pk.multTtl > 0 ? pk.multiplier : 1;
}

export function damageUnit(s: MatchState, u: Unit, amount: number, src: Team | 'neutral', fromX?: number, fromY?: number, quiet = false): number {
  if (u.hp <= 0) return 0;
  const dmg = Math.max(0, Math.round(num(amount * dmgMultiplier(s, src))));
  if (dmg <= 0) return 0;
  u.hp = Math.max(0, u.hp - dmg);
  u.hitAt = s.time;
  const c = unitCenter(u);
  if (fromX !== undefined && fromY !== undefined) {
    const dx = c.x - fromX, dy = c.y - fromY;
    const l = Math.hypot(dx, dy) || 1;
    u.hitDx = dx / l; u.hitDy = dy / l;
  } else { u.hitDx = 0; u.hitDy = 0; }
  if (!quiet) floatText(s, c.x + (rand(s) - 0.5) * 0.3, c.y - 0.2, '-' + dmg, src === 'blue' ? '#007A87' : src === 'red' ? '#B8296B' : '#6B4E00');
  return dmg;
}

export function addElixir(s: MatchState, team: Team, amount: number) {
  const pl = P(s, team);
  pl.elixir = clamp(num(pl.elixir + amount, pl.elixir), 0, ELIXIR_MAX);
}

export function spendElixir(s: MatchState, team: Team, amount: number): boolean {
  const pl = P(s, team);
  if (!Number.isFinite(amount) || amount < 0) return false;
  if (pl.elixir + 1e-9 < amount) return false;
  pl.elixir = clamp(pl.elixir - amount, 0, ELIXIR_MAX);
  pl.stats.elixirSpent += amount;
  return true;
}

export function damageTower(s: MatchState, team: Team, amount: number, src: Team | 'neutral', fromX: number, fromY: number) {
  const t = s.towers[team];
  if (t.hp <= 0 || s.phase !== 'live') return;
  const dmg = Math.max(0, Math.round(num(amount * dmgMultiplier(s, src))));
  t.hp -= dmg;
  t.hitAt = s.time;
  floatText(s, t.col + 1 + (rand(s) - 0.5), t.row + 0.6, '-' + dmg, team === 'red' ? '#B8296B' : '#14284B');
  P(s, other(team)).stats.damageToTower += dmg;
  const owner = P(s, team);
  if (t.hp <= 0 && owner.mods.tooBigToFail && !t.survivedLethal) {
    t.hp = 1;
    t.survivedLethal = true;
    s.outbox.push({ type: 'stamp', text: 'TOO BIG TO FAIL', color: '#E0A800', team });
    log(s, `${team === 'blue' ? 'Blue' : 'Red'} King absorbed lethal damage. It has been deemed systemically important.`, 'legal');
    sfx(s, 'stamp');
  }
  if (owner.mods.bailout && !owner.bailoutUsed && t.hp > 0 && t.hp < t.maxHp * 0.4) {
    owner.bailoutUsed = true;
    t.hp = Math.min(t.maxHp, t.hp + 500);
    addElixir(s, team, 10);
    s.outbox.push({ type: 'stamp', text: 'BAILOUT APPROVED', color: '#007A87', team });
    log(s, `Corporate Bailout disbursed to the ${team === 'blue' ? 'Blue' : 'Red'} King: +10 Elixir, +500 HP. Taxpayers notified (they were not).`, 'good');
    sfx(s, 'cash');
  }
  t.hp = Math.max(0, t.hp);
  void fromX; void fromY;
}

// ---------------------------------------------------------------------------
// Card draws
// ---------------------------------------------------------------------------
export function buildDeck(s: MatchState, team: Team): PlayingCard[] {
  const pk = P(s, team).poker;
  const deck: PlayingCard[] = [];
  for (const suit of ['S', 'H', 'D', 'C'] as const)
    for (let rank = 2; rank <= 14; rank++) deck.push({ id: pk.nextCardId++, rank, suit });
  return shuffle(s, deck);
}

export function drawCards(s: MatchState, team: Team, n: number, reason = '') {
  const pl = P(s, team);
  if (pl.controller !== 'human') return;
  const p = pl.poker;
  let drawn = 0;
  for (let i = 0; i < n; i++) {
    if (p.hand.length >= 5) break;
    if (p.deck.length === 0) {
      const inHand = new Set(p.hand.map((c) => c.rank + c.suit));
      p.deck = buildDeck(s, team).filter((c) => !inHand.has(c.rank + c.suit));
    }
    let k = p.deck.length - 1;
    if (pl.mods.riggedDeck && p.hand.length > 0 && rand(s) < 0.45) {
      const ranks = new Set(p.hand.map((c) => c.rank));
      const m = p.deck.findIndex((c) => ranks.has(c.rank));
      if (m >= 0) k = m;
    }
    const [card] = p.deck.splice(k, 1);
    p.hand.push(card);
    drawn++;
  }
  if (drawn > 0) {
    sfx(s, 'card');
    if (reason && s.mode === 'solo') log(s, `Poker card drawn (${reason}). Hand: ${p.hand.length}/5.`, 'info');
  }
}

// ---------------------------------------------------------------------------
// Minesweeper
// ---------------------------------------------------------------------------
export function recomputeNumbers(s: MatchState) {
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) {
      let n = 0;
      for (const [nc, nr] of neighbors8(c, r)) if (s.tiles[idx(nc, nr)].mine) n++;
      s.tiles[idx(c, r)].number = n;
    }
}

/** Reveals a fog tile with 0-flood-fill. Returns tiles revealed, or -1 if a mine blew up. */
export function reveal(s: MatchState, c: number, r: number, by: Team): number {
  if (!inBounds(c, r)) return 0;
  const t = s.tiles[idx(c, r)];
  if (!t.fog || t.flag) return 0;
  if (t.mine) { explodeMine(s, c, r, 'neutral', by); return -1; }
  let count = 0;
  const stack: [number, number][] = [[c, r]];
  while (stack.length) {
    const [cc, rr] = stack.pop()!;
    const tt = s.tiles[idx(cc, rr)];
    if (!tt.fog || tt.mine || tt.flag) continue;
    tt.fog = false;
    count++;
    fx(s, 'reveal', cc + 0.5, rr + 0.5, 0.4);
    if (tt.number === 0) for (const [nc, nr] of neighbors8(cc, rr)) if (s.tiles[idx(nc, nr)].fog) stack.push([nc, nr]);
  }
  P(s, by).stats.tilesRevealed += count;
  return count;
}

/** owner: whose trap it was ('neutral' = unflagged). by: who set it off (for stats). */
export function explodeMine(s: MatchState, c: number, r: number, owner: Team | 'neutral', by: Team) {
  const t = s.tiles[idx(c, r)];
  if (!t.mine) return;
  t.mine = false; t.fog = false; t.flag = null;
  if (t.kind === 'grass') t.kind = 'crater';
  t.scorchedAt = s.time;
  const hits: Unit[] = [];
  for (const u of s.units) {
    if (u.hp <= 0) continue;
    if (owner !== 'neutral' && u.team === owner) continue;
    let near = false;
    for (let dr = 0; dr < u.h && !near; dr++)
      for (let dc = 0; dc < u.w && !near; dc++)
        if (Math.abs(u.col + dc - c) <= 1 && Math.abs(u.row + dr - r) <= 1) near = true;
    if (near) hits.push(u);
  }
  for (const u of hits) damageUnit(s, u, owner !== 'neutral' ? 240 : 260, owner, c + 0.5, r + 0.5);
  fx(s, 'explosion', c + 0.5, r + 0.5, 0.9);
  shake(s, 7, c + 0.5, r + 0.5);
  sfx(s, 'boom');
  if (owner !== 'neutral') {
    P(s, owner).stats.flagsDetonated++;
    log(s, pick(s, LINES.flagBoom), 'good');
    drawCards(s, owner, 1, 'flag detonation');
    s.outbox.push({ type: 'rp', amount: 2, team: owner });
  } else {
    P(s, by).stats.minesExploded++;
    log(s, pick(s, LINES.mineBoom), 'bad');
  }
  recomputeNumbers(s);
}

export function defuseMine(s: MatchState, c: number, r: number, by: Team, quiet = false) {
  const t = s.tiles[idx(c, r)];
  if (!t.mine) return false;
  t.mine = false; t.fog = false; t.flag = null;
  P(s, by).stats.minesDefused++;
  if (!quiet) floatText(s, c + 0.5, r + 0.3, 'DEFUSED', '#007A87');
  recomputeNumbers(s);
  return true;
}

/** Called whenever a unit occupies a new tile. Handles mines and fog reveal. */
export function onEnterTile(s: MatchState, u: Unit) {
  for (let dr = 0; dr < u.h; dr++)
    for (let dc = 0; dc < u.w; dc++) {
      const c = u.col + dc, r = u.row + dr;
      if (!inBounds(c, r)) continue;
      const t = s.tiles[idx(c, r)];
      if (!t.fog) continue;
      if (t.mine) {
        if (t.flag) {
          if (u.team !== t.flag) explodeMine(s, c, r, t.flag, u.team);
        } else explodeMine(s, c, r, 'neutral', u.team);
      } else if (isHuman(s, u.team) && !t.flag) {
        const n = reveal(s, c, r, u.team);
        if (n > 0) drawCards(s, u.team, 1, 'tile cleared');
      }
    }
}

// ---------------------------------------------------------------------------
// Flooding & relocation
// ---------------------------------------------------------------------------
export function floodTile(s: MatchState, c: number, r: number, by: Team, temporary = 0) {
  if (!inBounds(c, r) || towerTeamAt(c, r)) return;
  const t = s.tiles[idx(c, r)];
  if (t.kind === 'block') return;
  if (t.mine) defuseMine(s, c, r, by, true);
  t.fog = false; t.flag = null;
  if (temporary > 0) {
    if (t.kind === 'ocean') return;
    t.preTide = t.kind;
    t.tideTtl = temporary;
  } else { t.tideTtl = 0; t.preTide = null; }
  t.kind = 'ocean';
}

export function oceanCount(s: MatchState): number {
  let n = 0;
  for (const t of s.tiles) if (t.kind === 'ocean') n++;
  return n;
}

/** Moves a 1x1 unit to the nearest free passable revealed tile not in `forbidden`. */
export function relocate(s: MatchState, u: Unit, forbidden: (c: number, r: number) => boolean): boolean {
  const seen = new Set<number>();
  const q: [number, number][] = [[u.col, u.row]];
  while (q.length) {
    const [c, r] = q.shift()!;
    const k = idx(c, r);
    if (seen.has(k)) continue;
    seen.add(k);
    const t = s.tiles[k];
    const occ = unitAt(s, c, r);
    if (!forbidden(c, r) && !towerTeamAt(c, r) && t.kind !== 'block' && !t.fog && (!occ || occ.id === u.id)) {
      u.col = c; u.row = r; u.progress = 0;
      return true;
    }
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (inBounds(c + dc, r + dr)) q.push([c + dc, r + dr]);
  }
  return false;
}

// ---------------------------------------------------------------------------
// Deaths — resolved once per tick, in id order (simultaneous-death safe)
// ---------------------------------------------------------------------------
export function resolveDeaths(s: MatchState) {
  const dead = s.units.filter((u) => u.hp <= 0).sort((a, b) => a.id - b.id);
  if (!dead.length) return;
  const deadIds = new Set(dead.map((u) => u.id));
  for (const u of dead) {
    const c = unitCenter(u);
    const killer = other(u.team);
    fx(s, 'smoke', c.x, c.y, 0.8, { w: u.w, h: u.h });
    if (!u.leaving) {
      P(s, killer).stats.kills++;
      P(s, u.team).stats.unitsLost++;
      if (isHuman(s, killer)) {
        s.outbox.push({ type: 'bpxp', amount: 8, team: killer });
        s.outbox.push({ type: 'rp', amount: 1, team: killer });
      }
      if (isZombie(u.kind)) s.market.stocks.BRAINZ.pendingShock -= 0.012;
    }
    if (isWhale(u.kind)) {
      const gain = P(s, u.team).mods.poseidon ? 7 : 4;
      addElixir(s, u.team, gain);
      P(s, u.team).stats.whaleFalls++;
      s.market.stocks.WHALE.pendingShock -= 0.12;
      floatText(s, c.x, c.y, `WHALE FALL +${gain}`, '#007A87');
      s.outbox.push({ type: 'stamp', text: 'WHALE FALL', color: '#007A87', team: u.team });
      s.outbox.push({ type: 'whalefall' });
      log(s, pick(s, LINES.whaleFall), 'good');
      sfx(s, 'whale');
      shake(s, 5, c.x, c.y);
    }
    if (u.kind === 'cryptoKnight') {
      s.market.stocks.PEACOIN.pendingShock -= 0.15;
      log(s, 'Crypto-Bro Knight has been liquidated. PEACOIN -15%. "Have fun staying poor," it whispered.', 'warn');
    }
    if (u.kind === 'irs') {
      for (const pl of Object.values(s.players)) {
        if (pl.audit.agentId === u.id) {
          pl.audit.agentId = null;
          pl.audit.active = false;
          pl.audit.cooldown = 20;
          if (!u.leaving) log(s, 'IRS Agent defeated. The audit has been dismissed on a technicality.', 'good');
        }
      }
    }
  }
  s.units = s.units.filter((u) => !deadIds.has(u.id));
  for (const u of s.units) {
    if (u.partnerId != null && deadIds.has(u.partnerId)) {
      u.partnerId = null;
      if (isOtter(u.kind)) {
        u.status.bereaved = true;
        log(s, pick(s, LINES.bereavement), 'warn');
        floatText(s, u.col + 0.5, u.row, 'BEREAVED', '#B8296B');
        sfx(s, 'sad');
      }
    }
  }
  for (const u of dead) {
    if (u.partnerId != null && deadIds.has(u.partnerId) && u.id < u.partnerId) {
      log(s, 'Both otters retired simultaneously. A joint memorial has been scheduled.', 'info');
    }
  }
}
