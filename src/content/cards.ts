// Card definitions — the Clash-style deck. Base cards + gacha unit cards.
import type { CardId, GachaId, Modifiers, UnitKind } from '../sim/types';

export type TargetRule = 'own' | 'ownPair' | 'any' | 'whale' | 'none';

export interface CardDef {
  id: CardId;
  name: string;
  cost: number;
  unit?: UnitKind;
  target: TargetRule;
  desc: string;
  flavor: string;
  badge?: string;
  family: 'chess' | 'pvz' | 'marine' | 'uno' | 'gacha';
}

export const BASE_DECK: CardId[] = [
  'pawn', 'knight', 'bishop', 'rook', 'sunflower', 'peashooter',
  'wallnut', 'cherry', 'whale', 'otters', 'unoReverse', 'unoPlus4',
];

const C: CardDef[] = [
  { id: 'pawn', name: 'Pawn', cost: 1, unit: 'pawn', target: 'own', family: 'chess', desc: 'Moves 1 forward, captures diagonally. Promotes on rank 10.', flavor: 'Entry level. Unpaid overtime implied.' },
  { id: 'knight', name: 'Knight', cost: 3, unit: 'knight', target: 'own', family: 'chess', desc: 'L-shaped leaps. Jumps over mines, walls and whales.', flavor: 'Thinks outside the box. Literally.' },
  { id: 'bishop', name: 'Bishop', cost: 3, unit: 'bishop', target: 'own', family: 'chess', desc: 'Slides diagonally. Blocked by units & blocks.', flavor: 'Never once moved in a straight line.' },
  { id: 'rook', name: 'Rook', cost: 5, unit: 'rook', target: 'own', family: 'chess', desc: 'Slides orthogonally. Heavy tower damage on capture.', flavor: 'A castle that wants to talk about your KPIs.' },
  { id: 'sunflower', name: 'Sunflower', cost: 2, unit: 'sunflower', target: 'own', family: 'pvz', badge: 'Deprecated', desc: '+1 Elixir every 6s. Unionized. Strikes if PEACOIN < -20%.', flavor: 'Scheduled for sunset in Q3 2019.' },
  { id: 'peashooter', name: 'Peashooter', cost: 3, unit: 'peashooter', target: 'own', family: 'pvz', desc: 'Fires peas up its column. Hits the Red King if aligned.', flavor: 'One direction. Zero pivots.' },
  { id: 'wallnut', name: 'Wall-nut', cost: 2, unit: 'wallnut', target: 'own', family: 'pvz', desc: 'High-HP lane blocker. Counts toward Tetris line clears.', flavor: 'Has never approved a meeting.' },
  { id: 'cherry', name: 'Cherry Bomb', cost: 4, target: 'any', family: 'pvz', desc: '3x3 blast (320 dmg). Safely defuses mines in radius.', flavor: 'Mergers & Acquisitions.' },
  { id: 'whale', name: 'Tactical Blue Whale', cost: 8, unit: 'whale', target: 'whale', family: 'marine', desc: 'Lands on a 4x2 area. Crushes enemies & mines, floods adjacent tiles. WHALE FALL on death: +4 Elixir.', flavor: 'Air-dropped. Do not ask from where.' },
  { id: 'otters', name: 'River Otters', cost: 2, unit: 'otter', target: 'ownPair', family: 'marine', desc: 'Hand-holding pair on 2 adjacent tiles. Drown-immune, auto-flag mines. Bereavement: 3x attack speed.', flavor: 'They hold hands so they don\'t drift apart.' },
  { id: 'unoReverse', name: 'UNO Reverse', cost: 3, target: 'none', family: 'uno', desc: 'Swaps ownership of 2 random units (1 yours, 1 theirs).', flavor: 'No u.' },
  { id: 'unoPlus4', name: 'UNO +4', cost: 4, target: 'none', family: 'uno', desc: 'Spawns 4 friendly Pawns… and 4 enemy Zombies.', flavor: 'Every action has an equal and opposite invoice.' },
  // ------------------------------------------------------------- gacha cards
  { id: 'soggyPawn', name: 'Soggy Pawn', cost: 2, unit: 'soggyPawn', target: 'own', family: 'gacha', desc: 'Aquatic pawn. Captures flood the destination tile.', flavor: 'Fell in the river. Twice.' },
  { id: 'internPea', name: 'Intern Peashooter', cost: 2, unit: 'internPea', target: 'own', family: 'gacha', desc: '2x fire rate, 35% miss chance. Learning on the job.', flavor: 'Paid in exposure.' },
  { id: 'taxWallnut', name: 'Tax-Compliant Wall-nut', cost: 3, unit: 'taxWallnut', target: 'own', family: 'gacha', desc: 'While alive, IRS Audits cannot trigger.', flavor: 'Files on April 1st. Every year.' },
  { id: 'annoyedOtter', name: 'Mildly Annoyed Otter', cost: 2, unit: 'annoyedOtter', target: 'own', family: 'gacha', desc: 'Solo otter. +100% damage vs Zombies. Flags mines in radius 3.', flavor: 'Did not ask to be here.' },
  { id: 'ceoSunflower', name: 'CEO Sunflower', cost: 4, unit: 'ceoSunflower', target: 'own', family: 'gacha', desc: '+2 Elixir & +15 Gems every 8s. Never strikes.', flavor: 'Took a 400% bonus during the strike.' },
  { id: 'dolphin', name: 'Tactical Dolphin', cost: 4, unit: 'dolphin', target: 'own', family: 'gacha', desc: 'Floods its tile. Sonar hits first enemy in its row. 2x on Ocean.', flavor: 'Smarter than the board of directors.' },
  { id: 'lawyerBishop', name: 'Lawyer Bishop', cost: 4, unit: 'lawyerBishop', target: 'own', family: 'gacha', desc: 'Bishop with 1 Objection shield. Jails adjacent enemies 2s every 5s.', flavor: 'Billable at 0.1 hour increments.' },
  { id: 'cryptoKnight', name: 'Crypto-Bro Knight', cost: 4, unit: 'cryptoKnight', target: 'own', family: 'gacha', desc: 'Captures pump PEACOIN +10% & +1 Elixir. Death: PEACOIN -15%.', flavor: 'Has a podcast.' },
  { id: 'cyberOtter', name: 'Cyber-Otter Prime', cost: 5, unit: 'cyberOtter', target: 'own', family: 'gacha', desc: 'Laser hits ALL enemies in its column every 2s.', flavor: 'Version 2.0 of the hand-holding program.' },
  { id: 'empress', name: 'Tax-Exempt Empress Queen', cost: 7, unit: 'empress', target: 'own', family: 'gacha', desc: 'Queen movement. Each capture +2 Elixir. Immune to IRS seizure.', flavor: 'Has never seen a receipt.' },
  { id: 'orbitalWhale', name: 'Orbital Blue Whale EX', cost: 7, unit: 'orbitalWhale', target: 'whale', family: 'gacha', desc: 'Orbital landing (400 dmg shockwave). Floods radius 2.', flavor: 'Launched from a decommissioned SeaWorld satellite.' },
  { id: 'gigaPea', name: 'Golden Giga-Peashooter', cost: 5, unit: 'gigaPea', target: 'own', family: 'gacha', desc: 'Piercing golden peas hit every enemy in column. Kills grant Gems.', flavor: 'Solid gold. Structurally unsound.' },
];

export const CARD_DEFS: Record<CardId, CardDef> = Object.fromEntries(C.map((c) => [c.id, c])) as Record<CardId, CardDef>;

export function effectiveCost(id: CardId, mods: Modifiers): number {
  const base = CARD_DEFS[id].cost;
  if (id === 'whale') return Math.max(1, base + mods.whaleCostDelta);
  if (id === 'otters') return Math.max(1, base + mods.otterCostDelta);
  return base;
}

// ---------------------------------------------------------------------------
// Gacha catalogue
// ---------------------------------------------------------------------------
export type Rarity = 3 | 4 | 5;
export interface GachaDef { id: GachaId; rarity: Rarity; blurb: string }

export const GACHA_POOL: GachaDef[] = [
  { id: 'soggyPawn', rarity: 3, blurb: 'Aquatic. Floods on capture.' },
  { id: 'internPea', rarity: 3, blurb: 'Fast, inaccurate, enthusiastic.' },
  { id: 'taxWallnut', rarity: 3, blurb: 'Blocks lanes AND audits.' },
  { id: 'annoyedOtter', rarity: 3, blurb: 'Zombie specialist. Mine flagger.' },
  { id: 'ceoSunflower', rarity: 4, blurb: 'Elixir + Gems. Strike-proof.' },
  { id: 'dolphin', rarity: 4, blurb: 'Horizontal sonar artillery.' },
  { id: 'lawyerBishop', rarity: 4, blurb: 'Jails nearby enemies. Shielded.' },
  { id: 'cryptoKnight', rarity: 4, blurb: 'Pumps PEACOIN on capture.' },
  { id: 'cyberOtter', rarity: 5, blurb: 'Column-wide laser. 600 HP.' },
  { id: 'empress', rarity: 5, blurb: 'Queen moves. Elixir on capture.' },
  { id: 'orbitalWhale', rarity: 5, blurb: 'Orbital strike + mega flood.' },
  { id: 'gigaPea', rarity: 5, blurb: 'Piercing gold. Gems on kill.' },
];
export const GACHA_BY_ID = Object.fromEntries(GACHA_POOL.map((g) => [g.id, g])) as Record<GachaId, GachaDef>;
export const RATES: Record<Rarity, number> = { 3: 0.79, 4: 0.18, 5: 0.03 };
export const PITY_LIMIT = 10;
export const PULL_COST = 160;
export const DUP_SHARDS: Record<Rarity, number> = { 3: 5, 4: 20, 5: 100 };
export const ASCEND_COST = 30;
export const MAX_ASCENSION = 5;
export const MAX_EQUIPPED = 3;
