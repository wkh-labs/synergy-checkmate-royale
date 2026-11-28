// Balatro-style poker evaluation.
import type { PlayingCard } from './types';

export interface HandEval { name: string; chips: number; mult: number; scoring: PlayingCard[] }

export const HAND_TABLE: { name: string; chips: number; mult: number }[] = [
  { name: 'Royal Flush', chips: 100, mult: 8 },
  { name: 'Straight Flush', chips: 100, mult: 8 },
  { name: 'Four of a Kind', chips: 60, mult: 7 },
  { name: 'Full House', chips: 40, mult: 4 },
  { name: 'Flush', chips: 35, mult: 4 },
  { name: 'Straight', chips: 30, mult: 4 },
  { name: 'Three of a Kind', chips: 30, mult: 3 },
  { name: 'Two Pair', chips: 20, mult: 2 },
  { name: 'Pair', chips: 10, mult: 2 },
  { name: 'High Card', chips: 5, mult: 1 },
];
const T = Object.fromEntries(HAND_TABLE.map((h) => [h.name, h]));

export const cardChips = (rank: number) => (rank === 14 ? 11 : rank >= 11 ? 10 : rank);
export const rankLabel = (rank: number) => (rank === 14 ? 'A' : rank === 13 ? 'K' : rank === 12 ? 'Q' : rank === 11 ? 'J' : String(rank));

export function evaluate(cards: PlayingCard[]): HandEval {
  const make = (name: string, scoring: PlayingCard[]): HandEval => ({ name, chips: T[name].chips, mult: T[name].mult, scoring });
  if (cards.length === 0) return make('High Card', []);
  const byRank = new Map<number, PlayingCard[]>();
  for (const c of cards) byRank.set(c.rank, [...(byRank.get(c.rank) ?? []), c]);
  const groups = [...byRank.values()].sort((a, b) => b.length - a.length || b[0].rank - a[0].rank);
  const five = cards.length === 5;
  const flush = five && cards.every((c) => c.suit === cards[0].suit);
  let straight = false;
  let high = 0;
  if (five && byRank.size === 5) {
    const rs = [...byRank.keys()].sort((a, b) => a - b);
    if (rs[4] - rs[0] === 4) { straight = true; high = rs[4]; }
    else if (rs.join() === '2,3,4,5,14') { straight = true; high = 5; }
  }
  if (straight && flush) return make(high === 14 ? 'Royal Flush' : 'Straight Flush', cards);
  if (groups[0].length === 4) return make('Four of a Kind', groups[0]);
  if (groups[0].length === 3 && groups[1]?.length === 2) return make('Full House', cards);
  if (flush) return make('Flush', cards);
  if (straight) return make('Straight', cards);
  if (groups[0].length === 3) return make('Three of a Kind', groups[0]);
  if (groups[0].length === 2 && groups[1]?.length === 2) return make('Two Pair', [...groups[0], ...groups[1]]);
  if (groups[0].length === 2) return make('Pair', groups[0]);
  const top = [...cards].sort((a, b) => b.rank - a.rank)[0];
  return make('High Card', [top]);
}

export function dmgMultFromScore(score: number): number {
  return Math.round(Math.min(8, 1 + score / 150) * 100) / 100;
}
