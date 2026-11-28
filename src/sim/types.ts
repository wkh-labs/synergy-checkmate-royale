// ============================================================================
// SYNERGY CHECKMATE ROYALE — Authoritative simulation types
// The simulation is deterministic: all randomness flows through state.rng.
// ============================================================================

export type Team = 'blue' | 'red';
export type ChessKind = 'P' | 'N' | 'B' | 'R' | 'Q';

export type UnitKind =
  | 'pawn' | 'knight' | 'bishop' | 'rook' | 'queen'
  | 'sunflower' | 'peashooter' | 'wallnut'
  | 'whale' | 'otter'
  | 'zombie' | 'conehead' | 'buckethead' | 'irs'
  // gacha
  | 'soggyPawn' | 'internPea' | 'taxWallnut' | 'annoyedOtter'
  | 'ceoSunflower' | 'dolphin' | 'lawyerBishop' | 'cryptoKnight'
  | 'cyberOtter' | 'empress' | 'orbitalWhale' | 'gigaPea';

export type Role =
  | 'chess' | 'zombie' | 'producer' | 'shooter' | 'blocker'
  | 'whale' | 'melee' | 'agent' | 'sonar' | 'laser';

export type CardId =
  | 'pawn' | 'knight' | 'bishop' | 'rook'
  | 'sunflower' | 'peashooter' | 'wallnut' | 'cherry'
  | 'whale' | 'otters' | 'unoReverse' | 'unoPlus4'
  | GachaId;

export type GachaId =
  | 'soggyPawn' | 'internPea' | 'taxWallnut' | 'annoyedOtter'
  | 'ceoSunflower' | 'dolphin' | 'lawyerBishop' | 'cryptoKnight'
  | 'cyberOtter' | 'empress' | 'orbitalWhale' | 'gigaPea';

export type TileKind = 'grass' | 'crater' | 'ocean' | 'block';

export interface Tile {
  kind: TileKind;
  fog: boolean;
  mine: boolean;
  /** Red Flag owner (flags are team-owned traps) */
  flag: Team | null;
  number: number;
  blockHp: number;
  blockColor: string;
  /** seconds remaining of temporary flooding (High Tide). 0 = permanent or n/a */
  tideTtl: number;
  /** kind to restore when temporary tide recedes */
  preTide: TileKind | null;
  /** last sim time this tile was hit by explosion (for FX) */
  scorchedAt: number;
}

export interface UnitStatus {
  jailed: number;      // seconds
  strike: number;      // seconds (sunflower picket)
  bereaved: boolean;
  drowning: boolean;
  shield: number;      // lawyer bishop objection shield charges
}

export interface Unit {
  id: number;
  kind: UnitKind;
  team: Team;
  col: number;
  row: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  /** movement progress toward next tile 0..1 (zombies/agents) */
  progress: number;
  dirC: number;
  dirR: number;
  atkCd: number;
  moveCd: number;
  moveCdMax: number;
  prodCd: number;
  abilityCd: number;
  status: UnitStatus;
  partnerId: number | null;
  ascension: number;
  /** sim time of last hit + direction (for directional flashes) */
  hitAt: number;
  hitDx: number;
  hitDy: number;
  attackAt: number;
  attackDx: number;
  attackDy: number;
  spawnedAt: number;
  promoted: boolean;
  /** if true, the unit is in the process of leaving (IRS bribed) */
  leaving: boolean;
}

export interface Projectile {
  id: number;
  team: Team;
  kind: 'pea' | 'gold' | 'cannon' | 'sonar' | 'intern';
  x: number; // tile coords, float (center)
  y: number;
  vx: number;
  vy: number;
  dmg: number;
  pierce: boolean;
  hit: number[];
  ttl: number;
  targetId: number | null;
}

export type FxKind =
  | 'explosion' | 'float' | 'shockwave' | 'splash' | 'sonar' | 'laser'
  | 'nuke' | 'lineclear' | 'capture' | 'hit' | 'deploy' | 'smoke'
  | 'cherry' | 'promote' | 'reveal' | 'coin' | 'jail' | 'fall';

export interface Fx {
  id: number;
  kind: FxKind;
  x: number;
  y: number;
  t0: number;
  ttl: number;
  text?: string;
  color?: string;
  w?: number;
  h?: number;
  dx?: number;
  dy?: number;
}

export interface TowerState {
  team: Team;
  col: number;
  row: number;
  hp: number;
  maxHp: number;
  atkCd: number;
  angle: number;
  targetId: number | null;
  hitAt: number;
  firedAt: number;
  survivedLethal: boolean;
}

export interface Suit { s: 'S' | 'H' | 'D' | 'C' }
export interface PlayingCard { id: number; rank: number; suit: 'S' | 'H' | 'D' | 'C' }

export interface PokerState {
  hand: PlayingCard[];
  deck: PlayingCard[];
  selected: number[];
  multiplier: number;
  multTtl: number;
  pending: { applyAt: number; mult: number; name: string } | null;
  lastResult: PokerResult | null;
  nextCardId: number;
}

export interface PokerResult {
  name: string;
  baseChips: number;
  cardChips: number;
  jokerChips: number;
  chips: number;
  baseMult: number;
  jokerMult: number;
  mult: number;
  score: number;
  dmgMult: number;
  cards: PlayingCard[];
  scoredAt: number;
  seq: number;
}

export type Ticker = 'PEACOIN' | 'WHALE' | 'BRAINZ';

export interface StockState {
  symbol: Ticker;
  price: number;
  open: number;
  history: number[];
  nextDir: number; // insider trading forecast (-1, 0, 1)
  preRoll: number; // pre-rolled gaussian for next tick (enables honest insider forecasts)
  pendingShock: number;
}

export interface MarketState {
  stocks: Record<Ticker, StockState>;
  strikeArmed: boolean;
  tickCd: number;
}

export interface TetroState {
  shape: number[][]; // list of [dc, dr]
  name: string;
  color: string;
  col: number;
  row: number; // integer top row (can be negative)
  fallCd: number;
  active: boolean;
  nextAt: number;
  warnAt: number;
  /** player allowed to steer this piece (alternates in PvP) */
  owner: Team;
}

export interface FrogState {
  hunger: number; // 0..100
  crying: boolean;
  pendingTicket: { resolveAt: number; id: string } | null;
  feedCd: number;
  neglectSeconds: number;
}

export type WeatherKind = 'clear' | 'tide' | 'eclipse' | 'acid';

export interface AuditState {
  hoardTimer: number;
  active: boolean;
  stampAt: number;
  cooldown: number;
  agentId: number | null;
}

export interface MatchStats {
  deployed: number;
  elixirSpent: number;
  tilesRevealed: number;
  minesExploded: number;
  minesDefused: number;
  flagsDetonated: number;
  captures: number;
  kills: number;
  unitsLost: number;
  audits: number;
  elixirSeized: number;
  objections: number;
  tetrisClears: number;
  handsScored: number;
  bestHand: string;
  bestScore: number;
  fishCaught: number;
  whaleFalls: number;
  frogNeglect: number;
  stockTrades: number;
  stockProfit: number;
  damageToTower: number;
  strikes: number;
}

export interface Joker {
  id: 'soggyBishop' | 'offshoreSunflower' | 'otterUnion';
}

export interface LogEntry { id: number; t: number; text: string; tone: 'info' | 'warn' | 'bad' | 'good' | 'legal' }

export type OutEvent =
  | { type: 'sfx'; name: string; vol?: number }
  | { type: 'shake'; power: number; x: number; y: number }
  | { type: 'stamp'; text: string; color: string; team?: Team }
  | { type: 'courtroom' }
  | { type: 'poker'; result: PokerResult; team: Team }
  | { type: 'gems'; amount: number; reason: string; team: Team }
  | { type: 'rp'; amount: number; team: Team }
  | { type: 'bpxp'; amount: number; team: Team }
  | { type: 'toast'; text: string; tone: LogEntry['tone']; team?: Team }
  | { type: 'end'; winner: Team | null }
  | { type: 'tetris' }
  | { type: 'whalefall' };

export interface Modifiers {
  pawnSideCapture: boolean;
  rookCd: number;
  chessCdMult: number;
  knightSplash: number;
  quantumCastling: boolean;
  nuclearPromotion: boolean;
  otterHpMult: number;
  drownImmuneAll: boolean;
  otterCostDelta: number;
  bereaveMult: number;
  whaleSonar: boolean;
  whaleCostDelta: number;
  whaleLandingDmg: number;
  poseidon: boolean;
  insiderTrading: boolean;
  sellBonus: number;
  sunflowerInterval: number;
  sunflowerBonus: number;
  autoBribe: boolean;
  auditDelay: number;
  bailout: boolean;
  tooBigToFail: boolean;
  xray: boolean;
  autoFeed: boolean;
  riggedDeck: boolean;
  diplomaticImmunity: boolean;
  singularity: boolean;
  elixirRegenMult: number;
}

export type Phase = 'countdown' | 'live' | 'ended';

export interface Holding { shares: number; costBasis: number }

/** Everything that belongs to one side of the table. */
export interface PlayerState {
  team: Team;
  controller: 'human' | 'ai';
  name: string;
  elixir: number;
  hand: CardId[]; // 4
  queue: CardId[]; // queue[0] is "next"
  poker: PokerState;
  jokers: (Joker['id'] | null)[];
  frog: FrogState;
  audit: AuditState;
  objectionCd: number;
  fishingCd: number;
  emoteCd: number;
  emote: { text: string; at: number } | null;
  mods: Modifiers;
  loadout: { equipped: GachaId[]; ascension: Partial<Record<GachaId, number>> };
  stats: MatchStats;
  holdings: Record<Ticker, Holding>;
  bailoutUsed: boolean;
  offshoreCycles: number;
}

export type MatchMode = 'solo' | 'pvp';

export interface MatchState {
  mode: MatchMode;
  seed: number;
  rng: number;
  tick: number;
  time: number; // seconds of sim time
  phase: Phase;
  countdown: number;
  duration: number;
  /** winner team; null while running; 'draw' on ties */
  winner: Team | 'draw' | null;
  freeze: number; // objection freeze seconds
  tiles: Tile[];
  units: Unit[];
  projectiles: Projectile[];
  fx: Fx[];
  towers: { blue: TowerState; red: TowerState };
  players: Record<Team, PlayerState>;
  market: MarketState;
  tetro: TetroState;
  weather: WeatherKind;
  weatherNext: number;
  waveIndex: number;
  nextWaveAt: number;
  spawnQueue: { kind: UnitKind; team: Team; at: number; jailed?: number }[];
  log: LogEntry[];
  outbox: OutEvent[];
  nextId: number;
  openingName: string;
  overtimeAt: number;
  postTime: number;
  reinforceAt: number;
  lastDrownLog: number;
}

export const other = (t: Team): Team => (t === 'blue' ? 'red' : 'blue');
