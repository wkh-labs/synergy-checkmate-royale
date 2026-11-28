// Waves, weather, jokers, tetrominoes, openings and the deadpan dialogue pool.
import type { Joker, UnitKind, WeatherKind } from '../sim/types';

export interface WaveDef { name: string; units: UnitKind[] }

export const WAVES: WaveDef[] = [
  { name: 'Onboarding Cohort', units: ['zombie', 'zombie'] },
  { name: 'Pawn Storm (Q1)', units: ['zombie', 'pawn', 'pawn'] },
  { name: 'Safety Inspection', units: ['conehead', 'zombie', 'pawn'] },
  { name: 'Lateral Hires', units: ['knight', 'zombie', 'conehead'] },
  { name: 'Diagonal Restructuring', units: ['bishop', 'pawn', 'pawn', 'zombie'] },
  { name: 'Middle Management', units: ['buckethead', 'conehead', 'zombie'] },
  { name: 'Hostile Takeover', units: ['knight', 'bishop', 'zombie', 'zombie'] },
  { name: 'Mandatory Fun Day', units: ['buckethead', 'pawn', 'pawn', 'pawn', 'conehead'] },
  { name: 'Synergy Summit', units: ['buckethead', 'buckethead', 'knight', 'zombie'] },
  { name: 'Year-End Review', units: ['conehead', 'conehead', 'bishop', 'knight', 'pawn'] },
  { name: 'Layoff Season', units: ['buckethead', 'buckethead', 'conehead', 'zombie', 'zombie', 'knight'] },
  { name: 'Final Board Meeting', units: ['buckethead', 'buckethead', 'buckethead', 'bishop', 'knight', 'pawn', 'pawn'] },
];
export const WAVE_INTERVAL = 19;
export const FIRST_WAVE_AT = 4;

export const WEATHER: Record<WeatherKind, { name: string; desc: string; icon: string }> = {
  clear: { name: 'Clear Skies', desc: 'Nominal conditions. Synergy at baseline.', icon: 'sun' },
  tide: { name: 'High Tide', desc: 'Edge columns flood. Aquatic units +25% dmg.', icon: 'wave' },
  eclipse: { name: 'Solar Eclipse', desc: 'Sunflowers produce nothing. Zombies +25% speed.', icon: 'eclipse' },
  acid: { name: 'Acid Rain', desc: 'All units take 3 HP/s. Blocks erode. PEACOIN volatile.', icon: 'acid' },
};
export const WEATHER_ORDER: WeatherKind[] = ['clear', 'tide', 'eclipse', 'acid'];
export const WEATHER_PERIOD = 30;

export const JOKERS: Record<Joker['id'], { name: string; cost: number; desc: string; fine: string }> = {
  soggyBishop: { name: 'Soggy Bishop', cost: 4, desc: '+1 Mult per 3 Ocean tiles. Bishops become aquatic.', fine: 'Bishop not included. Moisture not guaranteed.' },
  offshoreSunflower: { name: 'Offshore Sunflower', cost: 4, desc: 'Sunflowers immune to strikes. Every 3rd cycle +1 bonus Elixir.', fine: 'Registered in a jurisdiction you have not heard of.' },
  otterUnion: { name: 'Otter Union', cost: 4, desc: '+20 Chips per living otter. Otters +50% attack.', fine: 'Membership dues deducted from your soul.' },
};
export const JOKER_IDS = Object.keys(JOKERS) as Joker['id'][];

export const TETROMINOES: { name: string; color: string; cells: number[][] }[] = [
  { name: 'I', color: '#22B8CF', cells: [[0, 0], [1, 0], [2, 0], [3, 0]] },
  { name: 'O', color: '#E0A800', cells: [[0, 0], [1, 0], [0, 1], [1, 1]] },
  { name: 'T', color: '#9B4DCA', cells: [[0, 0], [1, 0], [2, 0], [1, 1]] },
  { name: 'L', color: '#E8590C', cells: [[0, 0], [0, 1], [0, 2], [1, 2]] },
  { name: 'J', color: '#1C5FD4', cells: [[1, 0], [1, 1], [1, 2], [0, 2]] },
  { name: 'S', color: '#2F9E44', cells: [[1, 0], [2, 0], [0, 1], [1, 1]] },
  { name: 'Z', color: '#C92A2A', cells: [[0, 0], [1, 0], [1, 1], [2, 1]] },
];
export const TETRO_PERIOD = 25;

export const OPENINGS = [
  'Sicilian Defense: Beached Whale Variation',
  "Queen's Gambit Declined: Chapter 11 Line",
  'Caro-Kann: Otter Bereavement Attack',
  'Ruy López: Offshore Sunflower Gambit',
  'King\'s Indian: IRS Audit Countergambit',
  'French Defense: Wall-nut Advance (Deprecated)',
  'Bongcloud Attack: Fiduciary Duty Variation',
  'London System: Quarterly Earnings Setup',
  'Scandinavian: Minesweeper Accelerated',
];

export const RED_TAUNTS = ['Your KPIs are showing.', 'Per my last email…', 'Let\'s take this offline.', 'Circling back to your defeat.', 'HR has been notified.', 'Synergize THIS.'];
export const BLUE_EMOTES = ['HEE HEE HEE HAW', 'HEE HEE HEE HAW', 'HEE HEE HEE HAW!!', 'HEE HEE HEE HAW (Q4)'];

export const LINES = {
  bereavement: [
    'Your otter has entered an unscheduled bereavement period.',
    'Bereavement leave approved retroactively. Attack speed tripled for morale.',
    'Grief has been reclassified as a performance enhancer.',
  ],
  drowning: [
    'Unauthorized drowning detected. Please contact Marine Resources.',
    'Unauthorized drowning detected. Contact Marine Resources.',
    'A non-aquatic employee has been submerged without a permit.',
    'Moisture levels exceed workplace guidelines.',
  ],
  towerLost: [
    'Your King Tower has been successfully decommissioned.',
    'The King has been transitioned to an external opportunity.',
  ],
  audit: [
    'The IRS has identified suspicious levels of financial competence.',
    'Hoarding detected. A Revenue Recovery Specialist has been dispatched.',
    'Your Elixir reserves have triggered an automated compliance review.',
  ],
  failure: [
    'This catastrophic operational failure has been recorded as a learning opportunity.',
    'Incident filed. Root cause: insufficient synergy.',
    'An explosion occurred. A retrospective has been scheduled for never.',
  ],
  mineBoom: [
    'Unflagged mine detonated. Facilities has been notified.',
    'Ground-level restructuring event completed.',
    'Tile has been converted into a crater per the new open-floor plan.',
  ],
  flagBoom: [
    'Red Flag detonated on an enemy. Compliance working as intended.',
    'Your risk assessment has been validated explosively.',
  ],
  whaleLand: [
    'A Tactical Blue Whale has been deployed. Real estate values adjusted.',
    'Heavy asset delivered. Signature not required.',
  ],
  whaleFall: [
    'WHALE FALL. The ecosystem thanks you for your contribution (+Elixir).',
    'Whale has reached end-of-life. Assets liquidated into Elixir.',
  ],
  strike: [
    'Sunflowers have unionized in response to PEACOIN volatility.',
    'Botanical labor action in progress. Picket signs are biodegradable.',
  ],
  capture: [
    'Capture completed. Headcount reduced.',
    'Hostile asset acquired and dissolved.',
    'Position consolidated per chess compliance.',
  ],
  objection: [
    'OBJECTION! The strongest enemy has been remanded into custody.',
    'Sustained. The defendant will be held without bail for 8 seconds.',
  ],
  frog: [
    'Your Emotional Support Frog is crying. Battlefield morale dimmed by 35%.',
    'The frog has filed a grievance. Visibility reduced pending pellets.',
  ],
  tetris: [
    'TETRIS LINE CLEAR. A full row has been right-sized.',
    'Horizontal restructuring complete. Row vaporized.',
  ],
  deployFail: [
    'Deployment rejected: tile not provisioned for this asset.',
    'Request denied by Facilities.',
  ],
};
