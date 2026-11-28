import { BASE_DECK } from '../content/cards';
import { OPENINGS, FIRST_WAVE_AT, TETRO_PERIOD, WEATHER_PERIOD } from '../content/world';
import { baseModifiers } from '../content/tech';
import type { CardId, GachaId, MatchMode, MatchState, MatchStats, Modifiers, PlayerState, StockState, Team, Ticker, Tile } from './types';
import { COLS, ROWS, FOG_ROW_MIN, FOG_ROW_MAX, MINE_COUNT, MATCH_DURATION, TOWER_HP, RED_TOWER, BLUE_TOWER, idx, shuffle, pick, gauss, log } from './core';
import { buildDeck, drawCards, recomputeNumbers } from './mechanics';

export interface SideConfig {
  name: string;
  controller: 'human' | 'ai';
  mods: Modifiers;
  equipped: GachaId[];
  ascension: Partial<Record<GachaId, number>>;
}

export interface MatchConfig {
  seed: number;
  mode: MatchMode;
  blue: SideConfig;
  red: SideConfig;
}

export const AI_SIDE: SideConfig = { name: 'Red King (Hostile Org)', controller: 'ai', mods: baseModifiers(), equipped: [], ascension: {} };

function stock(symbol: Ticker, price: number): StockState {
  return { symbol, price, open: price, history: Array(40).fill(price), nextDir: 0, preRoll: 0, pendingShock: 0 };
}

const emptyStats = (): MatchStats => ({
  deployed: 0, elixirSpent: 0, tilesRevealed: 0, minesExploded: 0, minesDefused: 0, flagsDetonated: 0, captures: 0, kills: 0,
  unitsLost: 0, audits: 0, elixirSeized: 0, objections: 0, tetrisClears: 0, handsScored: 0, bestHand: '—', bestScore: 0,
  fishCaught: 0, whaleFalls: 0, frogNeglect: 0, stockTrades: 0, stockProfit: 0, damageToTower: 0, strikes: 0,
});

function makePlayer(team: Team, cfg: SideConfig): PlayerState {
  return {
    team, controller: cfg.controller, name: cfg.name,
    elixir: cfg.controller === 'human' ? 5 : 0, hand: [], queue: [],
    poker: { hand: [], deck: [], selected: [], multiplier: 1, multTtl: 0, pending: null, lastResult: null, nextCardId: team === 'blue' ? 1 : 1001 },
    jokers: [null, null, null],
    frog: { hunger: 82, crying: false, pendingTicket: null, feedCd: 0, neglectSeconds: 0 },
    audit: { hoardTimer: 0, active: false, stampAt: -99, cooldown: 0, agentId: null },
    objectionCd: 0, fishingCd: 0, emoteCd: 0, emote: null,
    mods: cfg.mods, loadout: { equipped: [...cfg.equipped], ascension: { ...cfg.ascension } },
    stats: emptyStats(),
    holdings: { PEACOIN: { shares: 0, costBasis: 0 }, WHALE: { shares: 0, costBasis: 0 }, BRAINZ: { shares: 0, costBasis: 0 } },
    bailoutUsed: false, offshoreCycles: 0,
  };
}

export function createMatch(cfg: MatchConfig): MatchState {
  const tiles: Tile[] = [];
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++)
      tiles.push({ kind: 'grass', fog: r >= FOG_ROW_MIN && r <= FOG_ROW_MAX, mine: false, flag: null, number: 0, blockHp: 0, blockColor: '', tideTtl: 0, preTide: null, scorchedAt: -99 });

  const s: MatchState = {
    mode: cfg.mode, seed: cfg.seed, rng: cfg.seed | 0, tick: 0, time: 0, phase: 'countdown', countdown: 3, duration: MATCH_DURATION,
    winner: null, freeze: 0, tiles, units: [], projectiles: [], fx: [],
    towers: {
      red: { team: 'red', col: RED_TOWER.col, row: RED_TOWER.row, hp: TOWER_HP, maxHp: TOWER_HP, atkCd: 1, angle: 90, targetId: null, hitAt: -99, firedAt: -99, survivedLethal: false },
      blue: { team: 'blue', col: BLUE_TOWER.col, row: BLUE_TOWER.row, hp: TOWER_HP, maxHp: TOWER_HP, atkCd: 1, angle: -90, targetId: null, hitAt: -99, firedAt: -99, survivedLethal: false },
    },
    players: { blue: makePlayer('blue', cfg.blue), red: makePlayer('red', cfg.red) },
    market: { stocks: { PEACOIN: stock('PEACOIN', 2), WHALE: stock('WHALE', 4), BRAINZ: stock('BRAINZ', 1.5) }, strikeArmed: true, tickCd: 1 },
    tetro: { shape: [], name: '', color: '', col: 0, row: 0, fallCd: 0, active: false, nextAt: TETRO_PERIOD, warnAt: TETRO_PERIOD - 3, owner: 'blue' },
    weather: 'clear', weatherNext: WEATHER_PERIOD,
    waveIndex: 0, nextWaveAt: FIRST_WAVE_AT, spawnQueue: [],
    log: [], outbox: [], nextId: 1, openingName: '', overtimeAt: 0, postTime: 0, reinforceAt: 45, lastDrownLog: -99,
  };

  const fogIdx: number[] = [];
  for (let r = FOG_ROW_MIN; r <= FOG_ROW_MAX; r++) for (let c = 0; c < COLS; c++) fogIdx.push(idx(c, r));
  shuffle(s, fogIdx);
  for (let i = 0; i < MINE_COUNT; i++) tiles[fogIdx[i]].mine = true;
  recomputeNumbers(s);

  for (const team of ['blue', 'red'] as Team[]) {
    const pl = s.players[team];
    if (pl.controller !== 'human') continue;
    const deck: CardId[] = shuffle(s, [...BASE_DECK, ...pl.loadout.equipped]);
    pl.hand = deck.slice(0, 4);
    pl.queue = deck.slice(4);
    pl.poker.deck = buildDeck(s, team);
    drawCards(s, team, 3);
  }
  s.outbox.length = 0;

  for (const st of Object.values(s.market.stocks)) { st.preRoll = gauss(s); st.nextDir = Math.sign(st.preRoll); }

  s.openingName = pick(s, OPENINGS);
  if (cfg.mode === 'pvp') {
    log(s, `Online match provisioned: ${cfg.blue.name} (Blue) vs ${cfg.red.name} (Red). Opening book: ${s.openingName}.`, 'info');
    log(s, 'Both Kings receive identical disengaged-employee waves. HR remains neutral.', 'legal');
  } else {
    log(s, `Match provisioned. Opening book: ${s.openingName}.`, 'info');
  }
  log(s, 'Reminder: Elixir hoarding above 9.0 is a reportable event.', 'legal');
  return s;
}
