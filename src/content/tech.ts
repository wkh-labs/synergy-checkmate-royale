// 20-node Tech Tree. Every node mutates a concrete simulation modifier in apply().
import type { Modifiers } from '../sim/types';

export type Branch = 'warfare' | 'marine' | 'finance' | 'forbidden';
export interface TechNode {
  id: string;
  branch: Branch;
  tier: number; // 0..4
  name: string;
  cost: number;
  effect: string;
  lore: string;
  apply: (m: Modifiers) => void;
}

export const TIER_COST = [30, 60, 100, 160, 250];

export const BRANCHES: { id: Branch; name: string; badge: string; color: string }[] = [
  { id: 'warfare', name: 'WARFARE', badge: '(BETA)', color: '#B8296B' },
  { id: 'marine', name: 'MARINE', badge: '(v9.4-legacy)', color: '#007A87' },
  { id: 'finance', name: 'FINANCE', badge: '(Deprecated)', color: '#E0A800' },
  { id: 'forbidden', name: 'FORBIDDEN', badge: '(NDA)', color: '#14284B' },
];

const n = (branch: Branch, tier: number, id: string, name: string, effect: string, lore: string, apply: (m: Modifiers) => void): TechNode => ({
  id, branch, tier, name, effect, lore, apply, cost: TIER_COST[tier],
});

export const TECH: TechNode[] = [
  n('warfare', 0, 'enPassant', 'En Passant Licensing', 'Pawns may capture sideways (left/right) — licensed en passant.', 'Holy hell. Royalty: 0.02 Elixir per use, waived.', (m) => { m.pawnSideCapture = true; }),
  n('warfare', 1, 'rookWheels', 'Tactical Rook Wheels', 'Rook move cooldown 2.5s → 1.2s.', 'Castles were always meant to roll.', (m) => { m.rookCd = 1.2; }),
  n('warfare', 2, 'knightJetpacks', 'Knight Jetpacks', 'Knight landings deal 70 splash to adjacent enemies.', 'The horse is not consulted.', (m) => { m.knightSplash = 70; }),
  n('warfare', 3, 'quantumCastling', 'Quantum Castling', 'Rooks may swap places with any friendly unit. All chess cooldowns -20%.', 'Simultaneously castled and not castled.', (m) => { m.quantumCastling = true; m.chessCdMult *= 0.8; }),
  n('warfare', 4, 'nuclearPromotion', 'Nuclear Pawn Promotion', 'Promotion detonates a 3x3 nuke (450 dmg) and yields a Queen.', 'Career growth, measured in kilotons.', (m) => { m.nuclearPromotion = true; }),

  n('marine', 0, 'otterFloaties', 'Otter Floaties', 'All friendly units immune to drowning. Otters +50% HP.', 'Inflatable. Mandatory. Adorable.', (m) => { m.drownImmuneAll = true; m.otterHpMult = 1.5; }),
  n('marine', 1, 'otterUnionization', 'Otter Unionization', 'Otter pairs cost -1 Elixir. Bereavement attack speed 3x → 5x.', 'Collective bargaining, collective grieving.', (m) => { m.otterCostDelta -= 1; m.bereaveMult = 5; }),
  n('marine', 2, 'whaleSonar', 'Whale Sonar Buff', 'Whales pulse sonar every 4s: 45 dmg radius 2 + reveal fog.', 'BWAAAOOOOMMM (quarterly).', (m) => { m.whaleSonar = true; }),
  n('marine', 3, 'whaleOrbital', 'Whale Orbital Drop', 'Whale cost -2. Landing shockwave deals 260 dmg around footprint.', 'Re-entry is a state of mind.', (m) => { m.whaleCostDelta -= 2; m.whaleLandingDmg = 260; }),
  n('marine', 4, 'poseidonLease', "Poseidon's Lease", 'Ocean heals aquatic allies 12/s, enemy drowning x2, WHALE FALL +7 Elixir.', 'Month-to-month. Trident deposit required.', (m) => { m.poseidon = true; }),

  n('finance', 0, 'insiderTrading', 'PeaCoin Insider Trading', 'Stock tickers display next-tick forecasts. Sells +15%.', 'Totally legal. Ask our lawyer bishop.', (m) => { m.insiderTrading = true; m.sellBonus = 0.15; }),
  n('finance', 1, 'caymanSunflower', 'Cayman Islands Sunflower', 'Sunflower interval 6s → 4.5s, +0.5 bonus Elixir per cycle.', 'Photosynthesis, but offshore.', (m) => { m.sunflowerInterval = 4.5; m.sunflowerBonus = 0.5; }),
  n('finance', 2, 'irsBribeAuto', 'IRS Bribe Automation', 'Agents auto-bribed for 1 Elixir on spawn. Audit hoard timer 7s → 12s.', 'A recurring donation to the public good.', (m) => { m.autoBribe = true; m.auditDelay = 12; }),
  n('finance', 3, 'corporateBailout', 'Corporate Bailout', 'Once per match at <40% King HP: +10 Elixir & +500 King HP.', 'Privatize the gains. You know the rest.', (m) => { m.bailout = true; }),
  n('finance', 4, 'tooBigToFail', 'Too Big To Fail', 'Blue King Tower survives one lethal hit at 1 HP.', 'Systemically important. Legally unkillable.', (m) => { m.tooBigToFail = true; }),

  n('forbidden', 0, 'xray', 'Minesweeper X-Ray', 'Unrevealed mines faintly visible through the fog.', 'Ctrl+Shift+Cheat.', (m) => { m.xray = true; }),
  n('forbidden', 1, 'frogFeeder', 'Frog Auto-Feeder', 'Frog auto-feeds at 25% hunger. No ticket required.', 'Automation finally came for the frog intern.', (m) => { m.autoFeed = true; }),
  n('forbidden', 2, 'riggedDeck', 'Balatro Rigged Deck', '+3 Mult on every hand. Draws favour matching ranks.', 'The house always wins. You are now the house.', (m) => { m.riggedDeck = true; }),
  n('forbidden', 3, 'unoImmunity', 'Uno Diplomatic Immunity', 'UNO Reverse flips 2 enemies (none of yours). UNO +4 zombies arrive jailed 6s.', 'Card games are now covered by the Vienna Convention.', (m) => { m.diplomaticImmunity = true; }),
  n('forbidden', 4, 'singularity', 'Singularity Checkmate', 'Elixir regen +25%. Every capture deals 150 dmg to the Red King.', 'The board has become self-aware and it wants a raise.', (m) => { m.singularity = true; m.elixirRegenMult *= 1.25; }),
];

export const TECH_BY_ID = Object.fromEntries(TECH.map((t) => [t.id, t])) as Record<string, TechNode>;

export function prereqOf(node: TechNode): TechNode | null {
  if (node.tier === 0) return null;
  return TECH.find((t) => t.branch === node.branch && t.tier === node.tier - 1) ?? null;
}

export function baseModifiers(): Modifiers {
  return {
    pawnSideCapture: false, rookCd: 2.5, chessCdMult: 1, knightSplash: 0, quantumCastling: false, nuclearPromotion: false,
    otterHpMult: 1, drownImmuneAll: false, otterCostDelta: 0, bereaveMult: 3, whaleSonar: false, whaleCostDelta: 0, whaleLandingDmg: 0, poseidon: false,
    insiderTrading: false, sellBonus: 0, sunflowerInterval: 6, sunflowerBonus: 0, autoBribe: false, auditDelay: 7, bailout: false, tooBigToFail: false,
    xray: false, autoFeed: false, riggedDeck: false, diplomaticImmunity: false, singularity: false, elixirRegenMult: 1,
  };
}

export function computeModifiers(unlocked: readonly string[]): Modifiers {
  const m = baseModifiers();
  for (const t of TECH) if (unlocked.includes(t.id)) t.apply(m);
  return m;
}
