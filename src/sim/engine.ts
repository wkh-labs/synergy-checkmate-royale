// The fixed-step (100 ms) simulation tick. Order of operations is fixed and documented:
//  1 countdown/freeze → 2 clocks & elixir → 3 audit → 4 weather → 5 market → 6 frog
//  7 waves/spawns → 8 tetromino → 9 units (id order) → 10 projectiles → 11 tiles
//  12 deaths → 13 towers → 14 poker timers → 15 end check → 16 fx expiry
import { UNIT_DEFS, isOtter, isSunflower, isZombie, isWhale } from '../content/units';
import { LINES, WAVES, WAVE_INTERVAL, WEATHER_ORDER, WEATHER_PERIOD, TETROMINOES, TETRO_PERIOD, RED_TAUNTS, JOKERS } from '../content/world';
import type { MatchState, Team, Unit, UnitKind, Projectile } from './types';
import {
  COLS, ROWS, DT, DOUBLE_ELIXIR_AT, ELIXIR_PER_SEC, TOWER_RANGE, idx, inBounds, rand, randInt, pick, gauss,
  log, fx, floatText, sfx, shake, towerTeamAt, unitAt, chebyshevToTower, unitCenter, clamp, num, passable,
} from './core';
import { legalMoves } from './chess';
import { performChessMove } from './actions';
import {
  addElixir, damageTower, damageUnit, floodTile, isAquatic, oceanCount, onEnterTile, recomputeNumbers,
  relocate, resolveDeaths, spawnUnit,
} from './mechanics';

export function step(s: MatchState) {
  s.tick++;
  if (s.phase === 'ended') {
    // The fiscal clock stops at match end; FX keep expiring on a post-match clock.
    s.postTime += DT;
    if (s.fx.length) s.fx = s.fx.filter((f) => s.time + s.postTime - f.t0 < f.ttl);
    return;
  }
  if (s.phase === 'countdown') {
    s.countdown -= DT;
    if (s.countdown <= 0) {
      s.phase = 'live';
      log(s, 'Match is LIVE. Synergy commencing.', 'good');
      sfx(s, 'start');
    }
    return;
  }
  if (s.freeze > 0) { s.freeze = Math.max(0, s.freeze - DT); expireFx(s); return; }

  s.time = Math.round((s.time + DT) * 1000) / 1000;
  const remaining = s.duration - s.time;
  // ---- elixir
  const dbl = remaining <= DOUBLE_ELIXIR_AT ? 2 : 1;
  addElixir(s, ELIXIR_PER_SEC * DT * dbl * s.mods.elixirRegenMult);
  if (Math.abs(remaining - DOUBLE_ELIXIR_AT) < DT / 2) {
    s.outbox.push({ type: 'stamp', text: 'DOUBLE ELIXIR', color: '#B8296B' });
    log(s, 'DOUBLE ELIXIR enabled. Productivity expectations have doubled accordingly.', 'warn');
    sfx(s, 'alarm');
  }
  s.objectionCd = Math.max(0, s.objectionCd - DT);
  s.fishingCd = Math.max(0, s.fishingCd - DT);
  s.emoteCd = Math.max(0, s.emoteCd - DT);

  tickAudit(s);
  tickWeather(s);
  tickMarket(s);
  tickFrog(s);
  tickWaves(s);
  tickTetro(s);

  const order = [...s.units].sort((a, b) => a.id - b.id);
  for (const u of order) if (u.hp > 0) tickUnit(s, u);
  tickProjectiles(s);
  tickTiles(s);
  resolveDeaths(s);
  tickTower(s, s.towers.blue);
  tickTower(s, s.towers.red);
  tickPoker(s);
  checkEnd(s);
  expireFx(s);
}

function expireFx(s: MatchState) {
  if (s.fx.length) s.fx = s.fx.filter((f) => s.time - f.t0 < f.ttl);
}

// ---------------------------------------------------------------------------
// Audit
// ---------------------------------------------------------------------------
export function triggerAudit(s: MatchState, forced = false) {
  const a = s.audit;
  if (a.active && !forced) return;
  a.active = true;
  a.hoardTimer = 0;
  a.stampAt = s.time;
  s.stats.audits++;
  s.outbox.push({ type: 'stamp', text: 'AUDIT', color: '#C0141E' });
  sfx(s, 'stamp');
  shake(s, 4, 4, 9);
  log(s, pick(s, LINES.audit), 'legal');
  if (a.agentId != null) return;
  const spots: [number, number][] = [[3, 2], [4, 2], [2, 2], [5, 2], [2, 1], [5, 1], [1, 0], [6, 0]];
  const spot = spots.find(([c, r]) => !unitAt(s, c, r) && passable(s, c, r)) ?? spots[0];
  const existing = unitAt(s, spot[0], spot[1]);
  if (existing) existing.hp = 0; // the IRS does not wait in line
  const agent = spawnUnit(s, 'irs', 'red', spot[0], spot[1]);
  a.agentId = agent.id;
  if (s.mods.autoBribe && s.elixir >= 1) {
    s.elixir -= 1;
    agent.leaving = true;
    agent.hp = 0;
    log(s, 'IRS Bribe Automation: 1 Elixir donated to the agent\'s "retirement fund". Agent departed.', 'legal');
    sfx(s, 'cash');
  }
}

function tickAudit(s: MatchState) {
  const a = s.audit;
  a.cooldown = Math.max(0, a.cooldown - DT);
  const compliantWall = s.units.some((u) => u.kind === 'taxWallnut' && u.team === 'blue' && u.hp > 0);
  if (s.elixir >= 9 && !a.active && a.cooldown <= 0 && !compliantWall) {
    a.hoardTimer += DT;
    if (a.hoardTimer >= s.mods.auditDelay) triggerAudit(s);
  } else if (s.elixir < 9 || compliantWall) a.hoardTimer = 0;
}

// ---------------------------------------------------------------------------
// Weather
// ---------------------------------------------------------------------------
function tickWeather(s: MatchState) {
  if (s.time < s.weatherNext) return;
  s.weatherNext += WEATHER_PERIOD;
  const i = WEATHER_ORDER.indexOf(s.weather);
  s.weather = WEATHER_ORDER[(i + 1) % WEATHER_ORDER.length];
  const names = { clear: 'Clear Skies', tide: 'High Tide', eclipse: 'Solar Eclipse', acid: 'Acid Rain' };
  log(s, `Weather advisory: ${names[s.weather]}. Please adjust your synergy accordingly.`, 'warn');
  sfx(s, 'weather');
  if (s.weather === 'tide') {
    for (let r = 2; r <= 7; r++) for (const c of [0, COLS - 1]) {
      const t = s.tiles[idx(c, r)];
      if (!t.fog && t.kind !== 'block' && t.kind !== 'ocean') floodTile(s, c, r, WEATHER_PERIOD);
    }
    fx(s, 'splash', 0.5, 5, 1.2);
    fx(s, 'splash', COLS - 0.5, 5, 1.2);
  }
}

// ---------------------------------------------------------------------------
// Stock market
// ---------------------------------------------------------------------------
const VOL = { PEACOIN: 0.06, WHALE: 0.035, BRAINZ: 0.045 };
function tickMarket(s: MatchState) {
  const m = s.market;
  m.tickCd -= DT;
  if (m.tickCd > 0) return;
  m.tickCd += 1;
  for (const st of Object.values(m.stocks)) {
    let vol = VOL[st.symbol];
    if (st.symbol === 'PEACOIN' && s.weather === 'acid') vol *= 2;
    const meanRev = 0.04 * Math.log(st.open / st.price);
    let shock = st.pendingShock;
    st.pendingShock = 0;
    if (st.symbol === 'PEACOIN' && rand(s) < 0.025) {
      shock -= 0.28;
      log(s, 'PEACOIN rug-pull detected. Founder has relocated to an undisclosed yacht.', 'bad');
    }
    st.price = clamp(num(st.price * Math.exp(meanRev + vol * st.preRoll + shock), st.open), 0.1, 40);
    st.price = Math.round(st.price * 1000) / 1000;
    st.history.push(st.price);
    if (st.history.length > 40) st.history.shift();
    st.preRoll = gauss(s);
    const nextMeanRev = 0.04 * Math.log(st.open / st.price);
    st.nextDir = Math.sign(nextMeanRev + vol * st.preRoll);
  }
  const pc = m.stocks.PEACOIN;
  if (pc.price <= pc.open * 0.8 && m.strikeArmed) {
    m.strikeArmed = false;
    let n = 0;
    for (const u of s.units) {
      if (u.team === 'blue' && u.kind === 'sunflower' && !s.jokers.includes('offshoreSunflower')) { u.status.strike = 8; n++; }
    }
    s.stats.strikes++;
    log(s, n ? pick(s, LINES.strike) + ` (${n} on strike, 8s)` : 'PEACOIN crashed below -20%. No sunflowers were available to strike, which HR considers a win.', 'bad');
    s.outbox.push({ type: 'stamp', text: 'STRIKE', color: '#E0A800' });
    sfx(s, 'alarm');
  } else if (pc.price >= pc.open * 0.85) m.strikeArmed = true;
}

// ---------------------------------------------------------------------------
// Frog
// ---------------------------------------------------------------------------
function tickFrog(s: MatchState) {
  const f = s.frog;
  f.feedCd = Math.max(0, f.feedCd - DT);
  f.hunger = clamp(f.hunger - DT * 0.8, 0, 100);
  if (f.pendingTicket && s.time >= f.pendingTicket.resolveAt) {
    log(s, `Ticket ${f.pendingTicket.id} resolved: 1x Frog Pellet allocated. Please rate your experience.`, 'good');
    f.pendingTicket = null;
    f.hunger = clamp(f.hunger + 45, 0, 100);
    sfx(s, 'frog');
  }
  if (s.mods.autoFeed && f.hunger <= 25) {
    f.hunger = 100;
    log(s, 'Frog Auto-Feeder dispensed pellets. No humans were consulted.', 'info');
  }
  const wasCrying = f.crying;
  f.crying = f.hunger <= 0;
  if (f.crying) { f.neglectSeconds += DT; s.stats.frogNeglect += DT; }
  if (f.crying && !wasCrying) { log(s, pick(s, LINES.frog), 'bad'); sfx(s, 'sad'); }
}

// ---------------------------------------------------------------------------
// Waves
// ---------------------------------------------------------------------------
const RED_SPAWNS: [number, number][] = [[0, 0], [1, 0], [2, 0], [5, 0], [6, 0], [7, 0], [0, 1], [1, 1], [2, 1], [5, 1], [6, 1], [7, 1]];

export function spawnEnemy(s: MatchState, kind: UnitKind, jailed = 0): boolean {
  const free = RED_SPAWNS.filter(([c, r]) => !unitAt(s, c, r) && passable(s, c, r));
  if (!free.length) return false;
  const [c, r] = free[randInt(s, free.length)];
  const u = spawnUnit(s, kind, 'red', c, r, { jailed });
  onEnterTile(s, u);
  if (isZombie(kind)) s.market.stocks.BRAINZ.pendingShock += 0.02;
  return true;
}

function tickWaves(s: MatchState) {
  if (s.time >= s.nextWaveAt) {
    if (s.waveIndex < WAVES.length) {
      const w = WAVES[s.waveIndex];
      s.waveIndex++;
      s.nextWaveAt += WAVE_INTERVAL;
      w.units.forEach((k, i) => s.spawnQueue.push({ kind: k, team: 'red', at: s.time + i * 0.7 }));
      log(s, `Wave ${s.waveIndex}/${WAVES.length}: "${w.name}" has joined the meeting.`, 'warn');
      sfx(s, 'wave');
    } else {
      s.nextWaveAt += 9;
      s.spawnQueue.push({ kind: pick(s, ['zombie', 'conehead', 'buckethead', 'pawn', 'knight'] as UnitKind[]), team: 'red', at: s.time });
      if (s.overtimeAt === 0) { s.overtimeAt = s.time; log(s, 'All scheduled waves complete. Unscheduled overtime enemies inbound.', 'warn'); }
    }
  }
  // Red King reinforcements: a steady trickle of disengaged employees, faster in double elixir.
  if (s.time >= s.reinforceAt) {
    s.reinforceAt = s.time + (s.duration - s.time <= DOUBLE_ELIXIR_AT ? 7 : 12);
    s.spawnQueue.push({ kind: rand(s) < 0.25 ? 'conehead' : 'zombie', team: 'red', at: s.time });
  }
  if (s.spawnQueue.length) {
    const ready = s.spawnQueue.filter((q) => q.at <= s.time);
    s.spawnQueue = s.spawnQueue.filter((q) => q.at > s.time);
    for (const q of ready) if (!spawnEnemy(s, q.kind, q.jailed ?? 0)) s.spawnQueue.push({ ...q, at: s.time + 1 });
  }
  if (s.time > 8 && rand(s) < DT / 25) {
    s.redEmote = { text: pick(s, RED_TAUNTS), at: s.time };
  }
}

// ---------------------------------------------------------------------------
// Tetromino
// ---------------------------------------------------------------------------
export function tetroCells(s: MatchState, shape = s.tetro.shape, col = s.tetro.col, row = s.tetro.row): [number, number][] {
  return shape.map(([dc, dr]) => [col + dc, row + dr]);
}
export function tetroFits(s: MatchState, shape: number[][], col: number, row: number): boolean {
  for (const [c, r] of tetroCells(s, shape, col, row)) {
    if (c < 0 || c >= COLS || r >= ROWS) return false;
    if (r < 0) continue;
    // Tetrominoes pass in front of the Red King (they are dropped from the enemy side) but stack on yours.
    if (towerTeamAt(c, r) === 'blue') return false;
    if (s.tiles[idx(c, r)].kind === 'block') return false;
    const u = unitAt(s, c, r);
    if (u && isWhale(u.kind)) return false;
  }
  return true;
}

function tickTetro(s: MatchState) {
  const t = s.tetro;
  if (!t.active) {
    if (s.time >= t.nextAt) {
      const def = pick(s, TETROMINOES);
      t.shape = def.cells.map((c) => [...c]);
      t.name = def.name;
      t.color = def.color;
      const w = Math.max(...t.shape.map((c) => c[0])) + 1;
      const h = Math.max(...t.shape.map((c) => c[1])) + 1;
      t.col = randInt(s, COLS - w + 1);
      t.row = -h;
      t.fallCd = 0.55;
      t.active = true;
      log(s, `Tetromino "${t.name}" inbound. Use ◄ ► and ⟳ (or arrow keys) to steer.`, 'warn');
      sfx(s, 'tetro');
    }
    return;
  }
  t.fallCd -= DT;
  if (t.fallCd > 0) return;
  t.fallCd = 0.55;
  if (tetroFits(s, t.shape, t.col, t.row + 1)) { t.row++; return; }
  landTetro(s);
}

function landTetro(s: MatchState) {
  const t = s.tetro;
  t.active = false;
  t.nextAt = s.time + TETRO_PERIOD;
  const all = tetroCells(s).filter(([c, r]) => inBounds(c, r));
  const onRed = all.filter(([c, r]) => towerTeamAt(c, r) === 'red');
  if (onRed.length) {
    damageTower(s, 'red', 45 * onRed.length, 'neutral', 4, 1);
    log(s, `Tetromino impacted the Red King (${onRed.length} cell(s)). Structural damage invoiced to them.`, 'good');
  }
  const cells = all.filter(([c, r]) => !towerTeamAt(c, r));
  const cellSet = new Set(cells.map(([c, r]) => idx(c, r)));
  for (const [c, r] of cells) {
    const tile = s.tiles[idx(c, r)];
    const u = unitAt(s, c, r);
    if (u) {
      if (u.team === 'red') { damageUnit(s, u, 9999, 'neutral', c + 0.5, r); floatText(s, c + 0.5, r + 0.5, 'COMPACTED', '#B8296B'); }
      else if (!relocate(s, u, (cc, rr) => cellSet.has(idx(cc, rr)))) u.hp = 0;
    }
    if (tile.mine) { tile.mine = false; floatText(s, c + 0.5, r + 0.5, 'MINE COMPACTED', '#6B4E00'); }
    tile.fog = false; tile.flagged = false; tile.tideTtl = 0; tile.preTide = null;
    tile.kind = 'block'; tile.blockHp = 300; tile.blockColor = t.color;
    fx(s, 'fall', c + 0.5, r + 0.5, 0.4, { color: t.color });
  }
  recomputeNumbers(s);
  sfx(s, 'thud');
  shake(s, 3, cells[0]?.[0] ?? 4, cells[0]?.[1] ?? 5);
  checkLineClears(s);
}

export function rowIsFull(s: MatchState, r: number): boolean {
  for (let c = 0; c < COLS; c++) {
    if (towerTeamAt(c, r)) continue;
    if (s.tiles[idx(c, r)].kind === 'block') continue;
    const u = unitAt(s, c, r);
    if (u && u.team === 'blue' && (u.kind === 'wallnut' || u.kind === 'taxWallnut')) continue;
    return false;
  }
  return true;
}

export function checkLineClears(s: MatchState) {
  for (let r = 0; r < ROWS; r++) {
    if (!rowIsFull(s, r)) continue;
    let vaporized = 0;
    for (let c = 0; c < COLS; c++) {
      const tile = s.tiles[idx(c, r)];
      if (tile.kind === 'block') { tile.kind = 'grass'; tile.blockHp = 0; }
    }
    for (const u of s.units) {
      if (u.team === 'red' && u.hp > 0 && Math.abs(u.row - r) <= 1) { damageUnit(s, u, 9999, 'neutral', 4, r); vaporized++; }
    }
    for (let rr = r - 1; rr <= r + 1; rr++) for (let c = 0; c < COLS; c++) {
      if (!inBounds(c, rr)) continue;
      const tile = s.tiles[idx(c, rr)];
      if (tile.mine) { tile.mine = false; tile.fog = false; tile.flagged = false; vaporized++; }
    }
    recomputeNumbers(s);
    addElixir(s, 3);
    s.stats.tetrisClears++;
    s.outbox.push({ type: 'gems', amount: 200, reason: 'Tetris line clear' });
    s.outbox.push({ type: 'rp', amount: 10 });
    s.outbox.push({ type: 'stamp', text: 'TETRIS!', color: '#22B8CF' });
    s.outbox.push({ type: 'tetris' });
    fx(s, 'lineclear', 4, r + 0.5, 1.0);
    shake(s, 6, 4, r + 0.5);
    sfx(s, 'tetris');
    log(s, `${pick(s, LINES.tetris)} Row ${ROWS - r}: ${vaporized} liabilities vaporized. +3 Elixir, +200 Gems.`, 'good');
  }
}

// ---------------------------------------------------------------------------
// Units
// ---------------------------------------------------------------------------
function enemiesOf(s: MatchState, team: Team): Unit[] {
  return s.units.filter((u) => u.team !== team && u.hp > 0 && !u.leaving);
}

function nearestEnemyWithin(s: MatchState, u: Unit, range: number): Unit | null {
  let best: Unit | null = null, bd = 99;
  for (const e of enemiesOf(s, u.team)) {
    let d = 99;
    for (let dr = 0; dr < e.h; dr++) for (let dc = 0; dc < e.w; dc++) d = Math.min(d, Math.max(Math.abs(e.col + dc - u.col), Math.abs(e.row + dr - u.row)));
    if (d <= range && (d < bd || (d === bd && best && (e.hp < best.hp || (e.hp === best.hp && e.id < best.id))))) { best = e; bd = d; }
  }
  return best;
}

function tickUnit(s: MatchState, u: Unit) {
  const def = UNIT_DEFS[u.kind];
  if (u.status.strike > 0) u.status.strike = Math.max(0, u.status.strike - DT);
  if (u.status.jailed > 0) { u.status.jailed = Math.max(0, u.status.jailed - DT); return; }
  u.atkCd = Math.max(0, u.atkCd - DT);
  u.moveCd = Math.max(0, u.moveCd - DT);
  u.abilityCd = Math.max(0, u.abilityCd - DT);
  const aquaBoost = s.weather === 'tide' && isAquatic(s, u) ? 1.25 : 1;

  switch (def.role) {
    case 'zombie': return tickWalker(s, u, false);
    case 'agent': return tickWalker(s, u, true);
    case 'chess':
      if (u.team === 'red' && u.moveCd <= 0) redChessAI(s, u);
      if (u.kind === 'lawyerBishop' && u.abilityCd <= 0) {
        u.abilityCd = 5;
        let n = 0;
        for (const e of enemiesOf(s, u.team)) if (Math.abs(e.col - u.col) <= 1 && Math.abs(e.row - u.row) <= 1 && e.kind !== 'irs') { e.status.jailed = Math.max(e.status.jailed, 2); n++; fx(s, 'jail', e.col + 0.5, e.row + 0.5, 2); }
        if (n) floatText(s, u.col + 0.5, u.row, 'CROSS-EXAMINED', '#14284B');
      }
      return;
    case 'producer': {
      if (u.team !== 'blue') return;
      if (u.kind === 'sunflower' && (u.status.strike > 0)) return;
      if (s.weather === 'eclipse') return;
      u.prodCd -= DT;
      if (u.prodCd > 0) return;
      if (u.kind === 'ceoSunflower') {
        u.prodCd = def.prodCd!;
        addElixir(s, 2);
        s.outbox.push({ type: 'gems', amount: 15, reason: 'CEO Sunflower dividend' });
        floatText(s, u.col + 0.5, u.row, '+2 ⚗ +15 💎', '#E0A800');
      } else {
        u.prodCd = s.mods.sunflowerInterval;
        let gain = 1 + s.mods.sunflowerBonus;
        if (s.jokers.includes('offshoreSunflower')) {
          s.offshoreCycles++;
          if (s.offshoreCycles % 3 === 0) gain += 1;
        }
        addElixir(s, gain);
        floatText(s, u.col + 0.5, u.row, `+${gain} ⚗`, '#E0A800');
      }
      fx(s, 'coin', u.col + 0.5, u.row + 0.4, 0.8);
      sfx(s, 'sun', 0.5);
      return;
    }
    case 'shooter': {
      if (u.atkCd > 0) return;
      const fwd = u.team === 'blue' ? -1 : 1;
      const enemyTower = u.team === 'blue' ? 'red' : 'blue';
      let target = false;
      for (const e of enemiesOf(s, u.team)) if (e.col <= u.col && e.col + e.w > u.col && (e.row - u.row) * fwd > 0) { target = true; break; }
      if (!target && (u.col === 3 || u.col === 4)) target = true; // aligned with a King
      void enemyTower;
      if (!target) return;
      u.atkCd = def.atkCd!;
      u.attackAt = s.time; u.attackDx = 0; u.attackDy = fwd;
      const asc = 1 + 0.15 * u.ascension;
      const kind: Projectile['kind'] = u.kind === 'gigaPea' ? 'gold' : u.kind === 'internPea' ? 'intern' : 'pea';
      fireProjectile(s, u.team, kind, u.col + 0.5, u.row + 0.35, 0, fwd * 7.5, (def.atk ?? 20) * asc * aquaBoost, u.kind === 'gigaPea');
      sfx(s, 'pea', 0.35);
      return;
    }
    case 'melee': {
      // auto-flag nearby mines
      if (u.team === 'blue' && u.abilityCd <= 0) {
        u.abilityCd = 4;
        const rad = u.kind === 'annoyedOtter' ? 3 : 2;
        outer: for (let dr = -rad; dr <= rad; dr++) for (let dc = -rad; dc <= rad; dc++) {
          const c = u.col + dc, r = u.row + dr;
          if (!inBounds(c, r)) continue;
          const t = s.tiles[idx(c, r)];
          if (t.fog && t.mine && !t.flagged) {
            t.flagged = true;
            floatText(s, c + 0.5, r + 0.4, 'FLAGGED', '#007A87');
            log(s, `${def.name} flagged a mine at ${'abcdefgh'[c]}${ROWS - r}. Union rules require a 4s break.`, 'info');
            sfx(s, 'flag', 0.5);
            break outer;
          }
        }
      }
      if (u.atkCd > 0) return;
      const e = nearestEnemyWithin(s, u, 1);
      if (!e) return;
      let cd = def.atkCd!;
      if (u.status.bereaved) cd /= s.mods.bereaveMult;
      u.atkCd = cd;
      let dmg = (def.atk ?? 10) * (1 + 0.15 * u.ascension) * aquaBoost;
      if (isOtter(u.kind) && s.jokers.includes('otterUnion')) dmg *= 1.5;
      if (u.kind === 'annoyedOtter' && isZombie(e.kind)) dmg *= 2;
      u.attackAt = s.time; u.attackDx = Math.sign(e.col - u.col); u.attackDy = Math.sign(e.row - u.row);
      damageUnit(s, e, dmg, u.team, u.col + 0.5, u.row + 0.5);
      sfx(s, 'bite', 0.35);
      return;
    }
    case 'whale': {
      const sonar = u.kind === 'orbitalWhale' || s.mods.whaleSonar;
      if (!sonar || u.abilityCd > 0) return;
      u.abilityCd = 4;
      const cx = u.col + u.w / 2, cy = u.row + u.h / 2;
      fx(s, 'sonar', cx, cy, 1.0);
      for (const e of enemiesOf(s, u.team)) {
        const ec = unitCenter(e);
        if (Math.abs(ec.x - cx) <= u.w / 2 + 2 && Math.abs(ec.y - cy) <= u.h / 2 + 2) damageUnit(s, e, 45, u.team, cx, cy);
      }
      for (let r = u.row - 2; r < u.row + u.h + 2; r++) for (let c = u.col - 2; c < u.col + u.w + 2; c++) {
        if (!inBounds(c, r)) continue;
        const t = s.tiles[idx(c, r)];
        if (t.fog) { if (t.mine) t.flagged = true; else { t.fog = false; s.stats.tilesRevealed++; } }
      }
      sfx(s, 'sonar', 0.6);
      return;
    }
    case 'sonar': {
      if (u.atkCd > 0) return;
      let best: Unit | null = null;
      for (const e of enemiesOf(s, u.team)) if (e.row <= u.row && e.row + e.h > u.row && (!best || Math.abs(e.col - u.col) < Math.abs(best.col - u.col))) best = e;
      if (!best) return;
      u.atkCd = def.atkCd!;
      const dir = Math.sign(best.col - u.col) || 1;
      const onOcean = s.tiles[idx(u.col, u.row)].kind === 'ocean';
      fireProjectile(s, u.team, 'sonar', u.col + 0.5, u.row + 0.5, dir * 8, 0, (def.atk ?? 30) * (onOcean ? 2 : 1) * aquaBoost * (1 + 0.15 * u.ascension), false);
      u.attackAt = s.time; u.attackDx = dir; u.attackDy = 0;
      sfx(s, 'sonar', 0.3);
      return;
    }
    case 'laser': {
      if (u.atkCd > 0) return;
      const targets = enemiesOf(s, u.team).filter((e) => e.col <= u.col && e.col + e.w > u.col);
      const tower = u.team === 'blue' ? 'red' : 'blue';
      const aligned = u.col === 3 || u.col === 4;
      if (!targets.length && !aligned) return;
      u.atkCd = def.atkCd!;
      const dmg = (def.atk ?? 60) * (1 + 0.15 * u.ascension) * aquaBoost;
      for (const e of targets) damageUnit(s, e, dmg, u.team, u.col + 0.5, u.row + 0.5);
      if (aligned) damageTower(s, tower, dmg * 0.4, u.team, u.col + 0.5, u.row);
      fx(s, 'laser', u.col + 0.5, u.row + 0.5, 0.45, { color: '#00E5FF', dy: u.team === 'blue' ? -1 : 1 });
      u.attackAt = s.time; u.attackDx = 0; u.attackDy = u.team === 'blue' ? -1 : 1;
      sfx(s, 'laser', 0.5);
      return;
    }
    default:
      return;
  }
}

/** Zombies (attack while walking) and IRS agents (seize on arrival). Team-generic. */
function tickWalker(s: MatchState, u: Unit, agent: boolean) {
  const def = UNIT_DEFS[u.kind];
  const targetTeam: Team = u.team === 'red' ? 'blue' : 'red';
  const tower = s.towers[targetTeam];
  if (chebyshevToTower(targetTeam, u.col, u.row) <= 1) {
    u.progress = 0;
    if (agent) return irsSeize(s, u);
    if (u.atkCd <= 0) {
      u.atkCd = def.atkCd!;
      u.attackAt = s.time; u.attackDx = Math.sign(tower.col + 0.5 - u.col); u.attackDy = Math.sign(tower.row + 0.5 - u.row);
      damageTower(s, targetTeam, def.atk ?? 15, u.team, u.col + 0.5, u.row + 0.5);
      sfx(s, 'chomp', 0.4);
    }
    return;
  }
  const fwd = u.team === 'red' ? 1 : -1;
  const approachRow = u.team === 'red' ? u.row >= 7 : u.row <= 2;
  let dc = 0, dr = fwd;
  if (approachRow && (u.col < 3 || u.col > 4)) { dc = u.col < 3 ? 1 : -1; dr = 0; }
  let nc = u.col + dc, nr = u.row + dr;
  if (!inBounds(nc, nr)) { dc = u.col < 3 ? 1 : -1; dr = 0; nc = u.col + dc; nr = u.row; }
  if (dc !== u.dirC || dr !== u.dirR) { u.dirC = dc; u.dirR = dr; u.progress = 0; }
  const blocker = unitAt(s, nc, nr);
  const tile = inBounds(nc, nr) ? s.tiles[idx(nc, nr)] : null;
  if (blocker && blocker.id !== u.id) {
    if (blocker.team !== u.team && !agent) {
      if (u.atkCd <= 0) {
        u.atkCd = def.atkCd!;
        u.attackAt = s.time; u.attackDx = dc; u.attackDy = dr;
        damageUnit(s, blocker, def.atk ?? 15, u.team, u.col + 0.5, u.row + 0.5, true);
        sfx(s, 'chomp', 0.3);
      }
    } else if (agent) {
      // agents side-step politely, but firmly
      for (const sc of [1, -1]) {
        const c2 = u.col + sc;
        if (inBounds(c2, u.row) && passable(s, c2, u.row) && !unitAt(s, c2, u.row)) { u.col = c2; u.progress = 0; onEnterTile(s, u); break; }
      }
    }
    return;
  }
  if (!tile || tile.kind === 'block') {
    if (tile && tile.kind === 'block' && !agent && u.atkCd <= 0) {
      u.atkCd = def.atkCd!;
      tile.blockHp -= def.atk ?? 15;
      u.attackAt = s.time; u.attackDx = dc; u.attackDy = dr;
      if (tile.blockHp <= 0) { tile.kind = 'grass'; tile.blockHp = 0; fx(s, 'smoke', nc + 0.5, nr + 0.5, 0.6); log(s, 'A Tetris block has been eaten. Facilities is aware.', 'warn'); }
    }
    return;
  }
  if (towerTeamAt(nc, nr)) return;
  let speed = def.speed ?? 0.3;
  if (s.weather === 'eclipse') speed *= 1.25;
  if (s.tiles[idx(u.col, u.row)].kind === 'crater') speed *= 0.6;
  u.progress += speed * DT;
  if (u.progress >= 1) {
    u.col = nc; u.row = nr; u.progress = 0;
    onEnterTile(s, u);
  }
}

function irsSeize(s: MatchState, u: Unit) {
  if (u.leaving) return;
  const empress = s.units.some((e) => e.kind === 'empress' && e.team === 'blue' && e.hp > 0);
  if (empress) {
    log(s, 'IRS Agent arrived but the Tax-Exempt Empress invoked her status. Zero Elixir seized.', 'legal');
  } else {
    const amt = Math.round(s.elixir * 0.3 * 100) / 100;
    s.elixir = Math.max(0, s.elixir - amt);
    s.stats.elixirSeized += amt;
    floatText(s, 4, 7.5, `-${amt.toFixed(1)} ⚗ SEIZED`, '#C0141E');
    log(s, `IRS seized ${amt.toFixed(2)} Elixir (30%). A receipt will be mailed in 6–8 business years.`, 'bad');
    sfx(s, 'cash');
  }
  u.leaving = true;
  u.hp = 0;
}

function redChessAI(s: MatchState, u: Unit) {
  const moves = legalMoves(s, u);
  if (!moves.length) { u.moveCd = 1; return; }
  let best = moves[0], bs = -1e9;
  for (const m of moves) {
    let sc = rand(s) * 4;
    if (m.type === 'tower') sc += 1000;
    else if (m.type === 'capture') {
      const t = s.units.find((x) => x.id === m.targetId);
      sc += 200 + (t ? UNIT_DEFS[t.kind].value * 30 : 0);
    } else if (m.type === 'move') {
      sc += (chebyshevToTower('blue', u.col, u.row) - chebyshevToTower('blue', m.c, m.r)) * 25;
      // the AI cannot see mines; it is merely afraid of the edge of the board
      if (m.c === 0 || m.c === COLS - 1) sc -= 3;
    } else sc -= 1000;
    if (sc > bs) { bs = sc; best = m; }
  }
  performChessMove(s, u, best);
}

// ---------------------------------------------------------------------------
// Projectiles
// ---------------------------------------------------------------------------
export function fireProjectile(s: MatchState, team: Team, kind: Projectile['kind'], x: number, y: number, vx: number, vy: number, dmg: number, pierce: boolean, targetId: number | null = null) {
  s.projectiles.push({ id: s.nextId++, team, kind, x, y, vx, vy, dmg, pierce, hit: [], ttl: 3, targetId });
}

function tickProjectiles(s: MatchState) {
  const keep: Projectile[] = [];
  for (const p of s.projectiles) {
    p.ttl -= DT;
    if (p.kind === 'cannon') {
      const t = s.units.find((u) => u.id === p.targetId && u.hp > 0);
      if (!t) continue;
      const c = unitCenter(t);
      const dx = c.x - p.x, dy = c.y - p.y, d = Math.hypot(dx, dy);
      const spd = 10 * DT;
      if (d <= spd + 0.2) {
        damageUnit(s, t, p.dmg, p.team, p.x, p.y);
        fx(s, 'hit', c.x, c.y, 0.3, { color: '#14284B' });
        sfx(s, 'hit', 0.3);
        continue;
      }
      p.x += (dx / d) * spd; p.y += (dy / d) * spd;
      p.vx = dx / d; p.vy = dy / d;
      keep.push(p);
      continue;
    }
    // straight-line projectiles, sub-stepped for reliable collision
    let alive = true;
    const steps = 3;
    for (let i = 0; i < steps && alive; i++) {
      p.x += (p.vx * DT) / steps; p.y += (p.vy * DT) / steps;
      const c = Math.floor(p.x), r = Math.floor(p.y);
      if (!inBounds(c, r) || p.ttl <= 0) { alive = false; break; }
      const tt = towerTeamAt(c, r);
      if (tt && tt !== p.team) {
        damageTower(s, tt, p.dmg, p.team, p.x, p.y);
        fx(s, 'hit', p.x, p.y, 0.3, { color: p.kind === 'gold' ? '#E0A800' : '#5FB236' });
        alive = false; break;
      }
      const u = unitAt(s, c, r);
      if (u && u.team !== p.team && !u.leaving && !p.hit.includes(u.id)) {
        if (p.kind === 'intern' && rand(s) < 0.35) { p.hit.push(u.id); floatText(s, p.x, p.y, 'MISS', '#888'); continue; }
        const killedBefore = u.hp;
        damageUnit(s, u, p.dmg, p.team, p.x, p.y - Math.sign(p.vy));
        if (p.kind === 'gold' && killedBefore > 0 && u.hp <= 0) s.outbox.push({ type: 'gems', amount: 10, reason: 'Golden Giga-Peashooter kill' });
        fx(s, 'hit', p.x, p.y, 0.3, { color: p.kind === 'gold' ? '#E0A800' : p.kind === 'sonar' ? '#00B4D8' : '#5FB236' });
        p.hit.push(u.id);
        if (!p.pierce) { alive = false; break; }
      }
    }
    if (alive) keep.push(p);
  }
  s.projectiles = keep;
}

// ---------------------------------------------------------------------------
// Tiles: drowning, acid, tide recession, poseidon healing
// ---------------------------------------------------------------------------
function tickTiles(s: MatchState) {
  for (const t of s.tiles) {
    if (t.tideTtl > 0) {
      t.tideTtl -= DT;
      if (t.tideTtl <= 0) { t.tideTtl = 0; t.kind = t.preTide ?? 'grass'; t.preTide = null; }
    }
    if (s.weather === 'acid' && t.kind === 'block') {
      t.blockHp -= 5 * DT;
      if (t.blockHp <= 0) { t.kind = 'grass'; t.blockHp = 0; }
    }
  }
  for (const u of s.units) {
    if (u.hp <= 0) continue;
    let onOcean = false;
    for (let dr = 0; dr < u.h && !onOcean; dr++) for (let dc = 0; dc < u.w && !onOcean; dc++) {
      const c = u.col + dc, r = u.row + dr;
      if (inBounds(c, r) && s.tiles[idx(c, r)].kind === 'ocean') onOcean = true;
    }
    const aquatic = isAquatic(s, u);
    u.status.drowning = onOcean && !aquatic;
    if (u.status.drowning) {
      const dps = 10 * (u.team === 'red' && s.mods.poseidon ? 2 : 1);
      u.hp = Math.max(0, u.hp - dps * DT);
      u.hitAt = s.time;
      if (s.time - s.lastDrownLog > 6) { s.lastDrownLog = s.time; log(s, pick(s, LINES.drowning), 'warn'); sfx(s, 'bubble', 0.5); }
    } else if (onOcean && aquatic && s.mods.poseidon && u.team === 'blue') {
      u.hp = Math.min(u.maxHp, u.hp + 12 * DT);
    }
    if (s.weather === 'acid') u.hp = Math.max(0, u.hp - 3 * DT);
  }
}

// ---------------------------------------------------------------------------
// Towers
// ---------------------------------------------------------------------------
function tickTower(s: MatchState, t: MatchState['towers']['blue']) {
  if (t.hp <= 0) return;
  t.atkCd = Math.max(0, t.atkCd - DT);
  let best: Unit | null = null, bd = 99;
  for (const u of s.units) {
    if (u.team === t.team || u.hp <= 0 || u.leaving) continue;
    let d = 99;
    for (let dr = 0; dr < u.h; dr++) for (let dc = 0; dc < u.w; dc++) d = Math.min(d, chebyshevToTower(t.team, u.col + dc, u.row + dr));
    if (d > TOWER_RANGE) continue;
    if (d < bd || (d === bd && best && (u.hp < best.hp || (u.hp === best.hp && u.id < best.id)))) { best = u; bd = d; }
  }
  t.targetId = best ? best.id : null;
  if (!best) return;
  const c = unitCenter(best);
  const cx = t.col + 1, cy = t.row + 1;
  t.angle = (Math.atan2(c.y - cy, c.x - cx) * 180) / Math.PI;
  if (t.atkCd > 0) return;
  t.atkCd = 1.0;
  t.firedAt = s.time;
  const ax = cx + Math.cos((t.angle * Math.PI) / 180) * 0.7, ay = cy + Math.sin((t.angle * Math.PI) / 180) * 0.7;
  fireProjectile(s, t.team, 'cannon', ax, ay, 0, 0, t.team === 'blue' ? 58 : 62, false, best.id);
  sfx(s, 'cannon', 0.35);
}

// ---------------------------------------------------------------------------
// Poker timers
// ---------------------------------------------------------------------------
function tickPoker(s: MatchState) {
  const p = s.poker;
  if (p.multTtl > 0) { p.multTtl = Math.max(0, p.multTtl - DT); if (p.multTtl === 0) p.multiplier = 1; }
  if (p.pending && s.time >= p.pending.applyAt) {
    const m = p.pending.mult;
    p.multiplier = p.multTtl > 0 ? Math.max(p.multiplier, m) : m;
    p.multTtl = 10;
    log(s, `${p.pending.name} certified: all friendly damage x${m.toFixed(2)} for 10s.`, 'good');
    p.pending = null;
    sfx(s, 'mult');
  }
}

// ---------------------------------------------------------------------------
// End conditions
// ---------------------------------------------------------------------------
function checkEnd(s: MatchState) {
  const red = s.towers.red.hp, blue = s.towers.blue.hp;
  let result: MatchState['result'] = null;
  if (red <= 0 && blue <= 0) result = 'draw';
  else if (red <= 0) result = 'victory';
  else if (blue <= 0) result = 'defeat';
  else if (s.time >= s.duration) {
    const rp = red / s.towers.red.maxHp, bp = blue / s.towers.blue.maxHp;
    result = Math.abs(rp - bp) < 0.005 ? 'draw' : bp > rp ? 'victory' : 'defeat';
  }
  if (!result) return;
  s.phase = 'ended';
  s.result = result;
  s.projectiles = [];
  if (result === 'victory') {
    log(s, 'The Red King Tower has been successfully decommissioned. Congratulations on your promotion to Senior Associate.', 'good');
    fx(s, 'nuke', s.towers.red.col + 1, s.towers.red.row + 1, 2.5);
    shake(s, 10, 4, 1);
  } else if (result === 'defeat') {
    log(s, pick(s, LINES.towerLost), 'bad');
    log(s, pick(s, LINES.failure), 'bad');
    fx(s, 'nuke', s.towers.blue.col + 1, s.towers.blue.row + 1, 2.5);
    shake(s, 10, 4, 9);
  } else log(s, 'Match ended in a draw. Mediation has been scheduled.', 'info');
  s.outbox.push({ type: 'end', result });
  sfx(s, result === 'victory' ? 'victory' : result === 'defeat' ? 'defeat' : 'stamp');
}

// helpers for UI
export const jokerName = (id: keyof typeof JOKERS) => JOKERS[id].name;
export const isProducer = (k: UnitKind) => isSunflower(k);
export const oceanTiles = oceanCount;
