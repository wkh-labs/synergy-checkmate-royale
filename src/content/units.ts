// Unit stat sheets. Every number here is consumed by the simulation.
import type { ChessKind, Role, UnitKind } from '../sim/types';

export interface UnitDef {
  kind: UnitKind;
  name: string;
  title: string; // corporate job title
  role: Role;
  hp: number;
  chess?: ChessKind;
  moveCd?: number;       // chess move cooldown seconds
  capturePower?: number; // damage vs non-chess targets / towers
  atk?: number;
  atkCd?: number;
  speed?: number;        // tiles per second (zombies/agents)
  prodCd?: number;       // producer interval
  aquatic?: boolean;
  w?: number;
  h?: number;
  value: number;         // material value for Stockfish eval
}

const D: UnitDef[] = [
  // ------------------------------- chess
  { kind: 'pawn', name: 'Pawn', title: 'Junior Associate', role: 'chess', chess: 'P', hp: 120, moveCd: 2.5, capturePower: 150, value: 1 },
  { kind: 'knight', name: 'Knight', title: 'Lateral Mobility Consultant', role: 'chess', chess: 'N', hp: 220, moveCd: 2.5, capturePower: 260, value: 3 },
  { kind: 'bishop', name: 'Bishop', title: 'Diagonal Strategy Lead', role: 'chess', chess: 'B', hp: 200, moveCd: 2.5, capturePower: 250, value: 3 },
  { kind: 'rook', name: 'Rook', title: 'Vertical Integration Officer', role: 'chess', chess: 'R', hp: 380, moveCd: 2.5, capturePower: 400, value: 5 },
  { kind: 'queen', name: 'Queen', title: 'Chief Everything Officer', role: 'chess', chess: 'Q', hp: 420, moveCd: 2.5, capturePower: 520, value: 9 },
  // ------------------------------- plants
  { kind: 'sunflower', name: 'Sunflower', title: 'Legacy Revenue Stream', role: 'producer', hp: 140, prodCd: 6, value: 1 },
  { kind: 'peashooter', name: 'Peashooter', title: 'Vertical Outreach Specialist', role: 'shooter', hp: 160, atk: 22, atkCd: 1.5, value: 2 },
  { kind: 'wallnut', name: 'Wall-nut', title: 'Firewall (Physical)', role: 'blocker', hp: 520, value: 1 },
  // ------------------------------- marine
  { kind: 'whale', name: 'Tactical Blue Whale', title: 'Heavy Asset (Non-Liquid)', role: 'whale', hp: 1500, aquatic: true, w: 4, h: 2, value: 8 },
  { kind: 'otter', name: 'River Otter', title: 'Paired Programming Unit', role: 'melee', hp: 150, atk: 14, atkCd: 0.8, aquatic: true, value: 1 },
  // ------------------------------- enemies
  { kind: 'zombie', name: 'Basic Zombie', title: 'Disengaged Employee', role: 'zombie', hp: 210, atk: 20, atkCd: 0.6, speed: 0.4, value: 1 },
  { kind: 'conehead', name: 'Conehead Zombie', title: 'Safety Compliance Zombie', role: 'zombie', hp: 380, atk: 20, atkCd: 0.6, speed: 0.38, value: 2 },
  { kind: 'buckethead', name: 'Buckethead Zombie', title: 'Middle Management Zombie', role: 'zombie', hp: 660, atk: 22, atkCd: 0.6, speed: 0.33, value: 3 },
  { kind: 'irs', name: 'IRS Agent', title: 'Revenue Recovery Specialist', role: 'agent', hp: 280, speed: 0.55, value: 0 },
  // ------------------------------- gacha
  { kind: 'soggyPawn', name: 'Soggy Pawn', title: 'Damp Junior Associate', role: 'chess', chess: 'P', hp: 150, moveCd: 2.2, capturePower: 170, aquatic: true, value: 1 },
  { kind: 'internPea', name: 'Intern Peashooter', title: 'Unpaid Outreach Intern', role: 'shooter', hp: 120, atk: 20, atkCd: 0.75, value: 2 },
  { kind: 'taxWallnut', name: 'Tax-Compliant Wall-nut', title: 'Certified Public Barrier', role: 'blocker', hp: 600, value: 1 },
  { kind: 'annoyedOtter', name: 'Mildly Annoyed Otter', title: 'Solo Contributor', role: 'melee', hp: 210, atk: 18, atkCd: 0.7, aquatic: true, value: 1 },
  { kind: 'ceoSunflower', name: 'CEO Sunflower', title: 'Chief Photosynthesis Officer', role: 'producer', hp: 220, prodCd: 8, value: 2 },
  { kind: 'dolphin', name: 'Tactical Dolphin', title: 'Horizontal Sonar Analyst', role: 'sonar', hp: 260, atk: 30, atkCd: 1.2, aquatic: true, value: 3 },
  { kind: 'lawyerBishop', name: 'Lawyer Bishop', title: 'Senior Diagonal Counsel', role: 'chess', chess: 'B', hp: 260, moveCd: 2.3, capturePower: 270, value: 4 },
  { kind: 'cryptoKnight', name: 'Crypto-Bro Knight', title: 'Web3 Mobility Evangelist', role: 'chess', chess: 'N', hp: 230, moveCd: 2.0, capturePower: 280, value: 4 },
  { kind: 'cyberOtter', name: 'Cyber-Otter Prime', title: 'Distinguished Engineer (Otter)', role: 'laser', hp: 600, atk: 60, atkCd: 2.0, aquatic: true, value: 6 },
  { kind: 'empress', name: 'Tax-Exempt Empress Queen', title: 'Board of Directors (All of It)', role: 'chess', chess: 'Q', hp: 520, moveCd: 2.0, capturePower: 600, value: 10 },
  { kind: 'orbitalWhale', name: 'Orbital Blue Whale EX', title: 'Space-Based Heavy Asset', role: 'whale', hp: 2100, aquatic: true, w: 4, h: 2, value: 10 },
  { kind: 'gigaPea', name: 'Golden Giga-Peashooter', title: 'Executive Outreach Visionary', role: 'shooter', hp: 300, atk: 34, atkCd: 1.3, value: 6 },
];

export const UNIT_DEFS: Record<UnitKind, UnitDef> = Object.fromEntries(D.map((d) => [d.kind, d])) as Record<UnitKind, UnitDef>;

export const isWallnut = (k: UnitKind) => k === 'wallnut' || k === 'taxWallnut';
export const isOtter = (k: UnitKind) => k === 'otter' || k === 'annoyedOtter' || k === 'cyberOtter';
export const isSunflower = (k: UnitKind) => k === 'sunflower' || k === 'ceoSunflower';
export const isWhale = (k: UnitKind) => k === 'whale' || k === 'orbitalWhale';
export const isZombie = (k: UnitKind) => k === 'zombie' || k === 'conehead' || k === 'buckethead';
export const isBishop = (k: UnitKind) => k === 'bishop' || k === 'lawyerBishop';
