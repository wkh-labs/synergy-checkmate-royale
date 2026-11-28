import { BASE_DECK } from '../content/cards';
import { OPENINGS, FIRST_WAVE_AT, TETRO_PERIOD, WEATHER_PERIOD } from '../content/world';
import type { CardId, GachaId, MatchState, Modifiers, StockState, Ticker, Tile } from './types';
import { COLS, ROWS, FOG_ROW_MIN, FOG_ROW_MAX, MINE_COUNT, MATCH_DURATION, TOWER_HP, RED_TOWER, BLUE_TOWER, idx, shuffle, pick, gauss, log } from './core';
import { buildDeck, drawCards, recomputeNumbers } from './mechanics';

export interface MatchConfig {
  seed: number;
  mods: Modifiers;
  equipped: GachaId[];
  ascension: Partial<Record<GachaId, number>>;
}

function stock(symbol: Ticker, price: number): StockState {
  return { symbol, price, open: price, history: Array(40).fill(price), holdings: 0, costBasis: 0, nextDir: 0, preRoll: 0, pendingShock: 0 };
}

export function createMatch(cfg: MatchConfig): MatchState {
  const tiles: Tile[] = [];
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++)
      tiles.push({ kind: 'grass', fog: r >= FOG_ROW_MIN && r <= FOG_ROW_MAX, mine: false, flagged: false, number: 0, blockHp: 0, blockColor: '', tideTtl: 0, preTide: null, scorchedAt: -99 });

  const s: MatchState = {
    seed: cfg.seed, rng: cfg.seed | 0, tick: 0, time: 0, phase: 'countdown', countdown: 3, duration: MATCH_DURATION,
    result: null, freeze: 0, tiles, units: [], projectiles: [], fx: [],
    towers: {
      red: { team: 'red', col: RED_TOWER.col, row: RED_TOWER.row, hp: TOWER_HP, maxHp: TOWER_HP, atkCd: 1, angle: 90, targetId: null, hitAt: -99, firedAt: -99, survivedLethal: false },
      blue: { team: 'blue', col: BLUE_TOWER.col, row: BLUE_TOWER.row, hp: TOWER_HP, maxHp: TOWER_HP, atkCd: 1, angle: -90, targetId: null, hitAt: -99, firedAt: -99, survivedLethal: false },
    },
    elixir: 5, elixirRegenAcc: 0, hand: [], queue: [],
    poker: { hand: [], deck: [], selected: [], multiplier: 1, multTtl: 0, pending: null, lastResult: null, nextCardId: 1 },
    jokers: [null, null, null],
    market: { stocks: { PEACOIN: stock('PEACOIN', 2), WHALE: stock('WHALE', 4), BRAINZ: stock('BRAINZ', 1.5) }, strikeArmed: true, tickCd: 1 },
    tetro: { shape: [], name: '', color: '', col: 0, row: 0, fallCd: 0, active: false, nextAt: TETRO_PERIOD, warnAt: TETRO_PERIOD - 3 },
    frog: { hunger: 82, crying: false, pendingTicket: null, feedCd: 0, neglectSeconds: 0 },
    weather: 'clear', weatherNext: WEATHER_PERIOD,
    audit: { hoardTimer: 0, active: false, stampAt: -99, cooldown: 0, agentId: null },
    objectionCd: 0, fishingCd: 0, waveIndex: 0, nextWaveAt: FIRST_WAVE_AT, spawnQueue: [],
    redEmote: null, blueEmote: null, emoteCd: 0, bailoutUsed: false,
    mods: cfg.mods, loadout: { equipped: [...cfg.equipped], ascension: { ...cfg.ascension } },
    stats: {
      deployed: 0, elixirSpent: 0, tilesRevealed: 0, minesExploded: 0, minesDefused: 0, flagsDetonated: 0, captures: 0, kills: 0,
      unitsLost: 0, audits: 0, elixirSeized: 0, objections: 0, tetrisClears: 0, handsScored: 0, bestHand: '—', bestScore: 0,
      fishCaught: 0, whaleFalls: 0, frogNeglect: 0, stockTrades: 0, stockProfit: 0, damageToTower: 0, strikes: 0,
    },
    log: [], outbox: [], nextId: 1, openingName: '', offshoreCycles: 0, overtimeAt: 0, postTime: 0, reinforceAt: 45, lastDrownLog: -99,
  };

  // Mines: uniformly in fog rows.
  const fogIdx: number[] = [];
  for (let r = FOG_ROW_MIN; r <= FOG_ROW_MAX; r++) for (let c = 0; c < COLS; c++) fogIdx.push(idx(c, r));
  shuffle(s, fogIdx);
  for (let i = 0; i < MINE_COUNT; i++) tiles[fogIdx[i]].mine = true;
  recomputeNumbers(s);

  // Clash deck
  const deck: CardId[] = shuffle(s, [...BASE_DECK, ...cfg.equipped]);
  s.hand = deck.slice(0, 4);
  s.queue = deck.slice(4);

  // Poker deck
  s.poker.deck = buildDeck(s);
  drawCards(s, 3);
  s.outbox.length = 0;

  for (const st of Object.values(s.market.stocks)) { st.preRoll = gauss(s); st.nextDir = Math.sign(st.preRoll); }

  s.openingName = pick(s, OPENINGS);
  log(s, `Match provisioned. Opening book: ${s.openingName}.`, 'info');
  log(s, 'Reminder: Elixir hoarding above 9.0 is a reportable event.', 'legal');
  return s;
}
