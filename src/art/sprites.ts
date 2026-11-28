// Hand-authored 16×16 pixel sprites ('.' = transparent). Team colours are palette swaps.
import { C, layer, mirror, procedural, sheet, type Grid, type Palette } from './pixel';
import type { Team, UnitKind } from '../sim/types';

// ---------------------------------------------------------------- chess pieces
const PAWN: Grid = [
  '................',
  '................',
  '......hAAa......',
  '.....hAAAAa.....',
  '.....AAAAAa.....',
  '.....AAAAAa.....',
  '......AAAa......',
  '.....AAAAAa.....',
  '......AAAa......',
  '......hAAa......',
  '.....hAAAAa.....',
  '....hAAAAAAa....',
  '...hAAAAAAAAa...',
  '...aaaaaaaaaa...',
  '................',
  '................',
];
const ROOK: Grid = [
  '................',
  '................',
  '...hA..hA..hA...',
  '...AAAAAAAAAa...',
  '....hAAAAAAa....',
  '....AAAAAAAa....',
  '....AAAaaAAa....',
  '....AAAaaAAa....',
  '....AAAAAAAa....',
  '....hAAAAAAa....',
  '...hAAAAAAAAa...',
  '..hAAAAAAAAAAa..',
  '..aaaaaaaaaaaa..',
  '................',
  '................',
  '................',
];
const KNIGHT: Grid = [
  '................',
  '......h.h.......',
  '.....hAAAA......',
  '....hAAAAAAa....',
  '...hAeAAAAAAa...',
  '..hAAAAAAAAAa...',
  '.hAAAAAAAAAAAa..',
  '.aaa..hAAAAAAa..',
  '......AAAAAAAa..',
  '.....hAAAAAAAa..',
  '....hAAAAAAAAa..',
  '...hAAAAAAAAAa..',
  '..hAAAAAAAAAAAa.',
  '..aaaaaaaaaaaaa.',
  '................',
  '................',
];
const BISHOP: Grid = [
  '................',
  '.......hA.......',
  '......hAAa......',
  '.....hAAAAa.....',
  '.....AAAaAa.....',
  '.....AAaAAa.....',
  '.....AAAAAa.....',
  '......AAAa......',
  '.....hAAAAa.....',
  '......AAAa......',
  '......AAAa......',
  '.....hAAAAa.....',
  '...hAAAAAAAAa...',
  '...aaaaaaaaaa...',
  '................',
  '................',
];
const QUEEN: Grid = [
  '................',
  '..y...y..y...y..',
  '..A..AA..AA..A..',
  '..AA.AA..AA.AA..',
  '..hAAAAAAAAAAa..',
  '...AAAAAAAAAA...',
  '...AyAAyyAAyA...',
  '....AAAAAAAa....',
  '.....AAAAAa.....',
  '.....hAAAAa.....',
  '....hAAAAAAa....',
  '...hAAAAAAAAa...',
  '..hAAAAAAAAAAa..',
  '..aaaaaaaaaaaa..',
  '................',
  '................',
];
const pieceOverlay: Partial<Record<UnitKind, Grid>> = {
  soggyPawn: [
    '................', '................', '................', '...d........d...', '...d........d...', '................',
    '..d..........d..', '................', '................', '................', '................', '..d..........d..',
  ],
  lawyerBishop: [
    '................', '................', '................', '....www..www....', '...wwww..wwww...', '...www....www...',
    '...ww......ww...', '................', '................', '.........nnn....', '.........nnn....',
  ],
  cryptoKnight: [
    '................', '................', '................', '................', '.....rrrrrrrrrr.', '................',
    '................', '................', '.....y.....y....', '......y...y.....', '.......yyy......', '.......yGy......',
  ],
};

// ---------------------------------------------------------------- zombies & agent
const ZOMBIE_A: Grid = [
  '................',
  '................',
  '.....gggggg.....',
  '....gggggggg....',
  '....gwwggwwg....',
  '....gwkggwkg....',
  '....gggggggg....',
  '....ggkkkkgg....',
  '.....gggggg.....',
  '..g.ssssssss.g..',
  '..ggsssttsssgg..',
  '....sssttsss....',
  '....ssssssss....',
  '....ss....ss....',
  '...ggg....ggg...',
  '................',
];
const ZOMBIE_B_FIX: Grid = ZOMBIE_A.map((r, i) => (i === 13 ? '.....ss..ss.....' : i === 14 ? '....ggg..ggg....' : i === 9 ? '.g..ssssssss..g.' : i === 10 ? '.gg.sssttsss.gg.' : r));
const CONE: Grid = ['.......oo.......', '......oWWo......', '.....oooooo.....', '....oooooooo....'];
const BUCKET: Grid = ['....bbbbbbbb....', '....bBbbbbBb....', '....bbbbbbbb....', '...BBBBBBBBBB...'];
const IRS: Grid = [
  '................',
  '.....kkkkkk.....',
  '....kffffffk....',
  '....ffffffff....',
  '....kkkffkkk....',
  '....kkkffkkk....',
  '....ffffffff....',
  '.....ffkkff.....',
  '......ffff......',
  '....KKKwwKKK....',
  '...KKKKtwKKKK...',
  '...KKKKtwKKKK...',
  '...KKKKKKKKKnnn.',
  '....KKKKKKKnnnn.',
  '....KK..KK.nnn..',
  '................',
];

// ---------------------------------------------------------------- plants
const SUNFLOWER_A: Grid = [
  '................',
  '.....y.yy.y.....',
  '....yyyyyyyy....',
  '...yyYccccYyy...',
  '..yyYcckcckYyy..',
  '...yYccccccYy...',
  '..yyYcckkccYyy..',
  '...yyYccccYyy...',
  '....yyyyyyyy....',
  '.....y.GG.y.....',
  '.......GG.......',
  '..ggg..GG..ggg..',
  '...gggGGGGggg...',
  '.....GGGGGG.....',
  '................',
  '................',
];
const SUNFLOWER_B: Grid = SUNFLOWER_A.map((r, i) => (i === 1 ? '....y.yy.y......' : i === 11 ? '.ggg...GG...ggg.' : r));
const PICKET: Grid = ['', '', '...........wwwww', '...........wrrrw', '...........wwwww', '.............n..', '.............n..', '.............n..'];
const TOPHAT: Grid = ['.....kkkkkk.....', '.....kyyyyk.....', '...kkkkkkkkkk...'];
const PEA_A: Grid = [
  '......pppp......',
  '.....pPkkPp.....',
  '......pppp......',
  '......pppp......',
  '....pppppppp....',
  '...pppppppppp...',
  '...ppkppppkpp...',
  '...pphppppppp...',
  '....pppppppp....',
  '......pppp......',
  '.......PP.......',
  '..PPP..PP..PPP..',
  '...PPPPPPPPPP...',
  '.....PPPPPP.....',
  '................',
  '................',
];
const PEA_B: Grid = PEA_A.map((r, i) => (i === 1 ? '.....pPkkPp.....' : i === 0 ? '.....pppppp.....' : r));
const BADGE: Grid = ['', '', '', '', '', '', '', '', '', '.....wwwwww.....', '.....wbbbbw.....'];
const WALLNUT: Grid = [
  '................',
  '.....nnnnnn.....',
  '....nnnnnnnn....',
  '...nnhnnnnnnN...',
  '...nhnnnnnnnN...',
  '...nnwwnnwwnN...',
  '...nnwknnwknN...',
  '...nnnnnnnnnN...',
  '...nnnnnnnnnN...',
  '...nnnkkkknnN...',
  '...nnnnnnnnnN...',
  '...NnnnnnnnnN...',
  '....NnnnnnnN....',
  '.....NNNNNN.....',
  '................',
  '................',
];
const CRACKS1: Grid = ['', '', '', '........k.......', '.......k........', '........k.......'];
const CRACKS2: Grid = ['', '', '', '', '', '', '', '', '', '', '....k...........', '.....k..........', '....k...........'];
const GLASSES: Grid = ['', '', '', '', '..kkkkk.kkkkk...', '..k...kkk...k...', '..k...k.k...k...', '..kkkkk.kkkkk...', '', '', '...........www..', '...........wbw..', '...........www..'];

// ---------------------------------------------------------------- marine
const OTTER: Grid = [
  '................',
  '....o......o....',
  '...oooooooooo...',
  '...occcccccco...',
  '...ockcccckco...',
  '...occcnnccco...',
  '....oooooooo....',
  '...oooccccooo...',
  '..oooccccccooo..',
  '..oooccccccooo..',
  '...ooccccccoo...',
  '...oooooooooo...',
  '...oo......ooOO.',
  '............OOO.',
  '................',
  '................',
];
const OTTER_BLINK: Grid = OTTER.map((r, i) => (i === 4 ? '...occcccccco...' : r));
const HAND_R: Grid = ['', '', '', '', '', '', '', '', '.............ooo', '..............oo'];
const BROWS: Grid = ['', '', '...kk....kk.....'];
const VISOR: Grid = ['', '', '', '', '...tttttttttt...'];
const DOLPHIN: Grid = [
  '................',
  '................',
  '.......DD.......',
  '......DDD.......',
  '...ddddddddd....',
  '..dddddddddkdd..',
  '.ddddddddddddddc',
  'dDcccccccccccdd.',
  'dD.cccccccccd...',
  'D....ccccc......',
  '......D.........',
  '................',
  '..s.s.....s.s...',
  '.ssssss.ssssss..',
  '................',
  '................',
];

// ---------------------------------------------------------------- palettes
const TEAM: Record<Team, Palette> = {
  blue: { A: C.cyan, a: C.cyanDk, h: C.white, e: C.black, y: C.yellow },
  red: { A: C.red, a: C.redDk, h: '#FFB0BC', e: C.black, y: C.yellow },
};
const GOLD: Palette = { A: C.yellow, a: '#C88A00', h: C.white, e: C.black, y: C.red };
const SUIT: Record<Team, string> = { blue: C.blue, red: C.purple };
const BASE_PAL: Palette = {
  g: '#8CFF6A', w: C.white, k: C.black, t: C.red, W: C.white, o: C.orange, b: '#C9D1E0', B: '#6A7488',
  f: C.skin, K: '#20202C', n: C.brown, y: C.yellow, Y: C.orange, c: '#8B4513', G: C.greenDk, r: C.red,
  p: C.green, P: C.greenDk, N: C.brownDk, d: C.cyan, D: '#2E6FB0', s: '#5AB0FF',
};

export interface SpriteRef { url: string; w: number; h: number; frames: number }

export interface SpriteOpts { promoted?: boolean; dmg?: number; striking?: boolean; bereaved?: boolean; hand?: 'l' | 'r' | null }

export function unitSprite(kind: UnitKind, team: Team, o: SpriteOpts = {}): SpriteRef {
  const dmgLvl = (o.dmg ?? 0) > 0.66 ? 2 : (o.dmg ?? 0) > 0.33 ? 1 : 0;
  const key = `${kind}|${team}|${o.promoted ? 1 : 0}|${dmgLvl}|${o.striking ? 1 : 0}|${o.bereaved ? 1 : 0}|${o.hand ?? ''}`;
  const pal: Palette = { ...BASE_PAL };
  let frames: Grid[];
  const chess = (g: Grid, p: Palette, over?: Grid) => { Object.assign(pal, p); frames = [layer(g, over)]; };
  switch (o.promoted ? 'queen' : kind) {
    case 'pawn': chess(PAWN, TEAM[team]); break;
    case 'soggyPawn': chess(PAWN, team === 'blue' ? { ...TEAM.blue, A: '#8FE3FF', a: C.blue } : TEAM.red, pieceOverlay.soggyPawn); break;
    case 'knight': chess(KNIGHT, TEAM[team]); break;
    case 'cryptoKnight': chess(KNIGHT, TEAM[team], pieceOverlay.cryptoKnight); break;
    case 'bishop': chess(BISHOP, TEAM[team]); break;
    case 'lawyerBishop': chess(BISHOP, TEAM[team], pieceOverlay.lawyerBishop); break;
    case 'rook': chess(ROOK, TEAM[team]); break;
    case 'queen': chess(QUEEN, kind === 'empress' ? GOLD : TEAM[team]); break;
    case 'empress': chess(QUEEN, GOLD); break;
    case 'zombie': case 'conehead': case 'buckethead': {
      pal.s = SUIT[team];
      pal.t = team === 'red' ? C.yellow : C.red;
      const hat = kind === 'conehead' ? CONE : kind === 'buckethead' ? BUCKET : null;
      frames = [layer(ZOMBIE_A, hat), layer(ZOMBIE_B_FIX, hat)];
      break;
    }
    case 'irs': frames = [IRS]; break;
    case 'sunflower': case 'ceoSunflower': {
      const extra = kind === 'ceoSunflower' ? TOPHAT : o.striking ? PICKET : null;
      const sad = o.striking ? SUNFLOWER_A.map((r, i) => (i === 6 ? '..yyYccccccYyy..' : i === 5 ? '...yYcckkccYy...' : r)) : null;
      frames = sad ? [layer(sad, extra)] : [layer(SUNFLOWER_A, extra), layer(SUNFLOWER_B, extra)];
      break;
    }
    case 'peashooter': case 'internPea': case 'gigaPea': {
      if (kind === 'gigaPea') { pal.p = C.yellow; pal.P = '#C88A00'; pal.h = C.white; }
      else pal.h = '#C8FFC8';
      const extra = kind === 'internPea' ? BADGE : null;
      pal.b = C.blue;
      frames = [layer(PEA_A, extra), layer(PEA_B, extra)];
      break;
    }
    case 'wallnut': case 'taxWallnut': {
      pal.h = '#E8B07A';
      pal.b = C.blue;
      frames = [layer(WALLNUT, dmgLvl >= 1 && CRACKS1, dmgLvl >= 2 && CRACKS2, kind === 'taxWallnut' && GLASSES)];
      break;
    }
    case 'otter': case 'annoyedOtter': case 'cyberOtter': {
      if (kind === 'cyberOtter') { pal.o = '#8C97AD'; pal.O = '#4A5266'; pal.t = C.cyan; }
      else { pal.o = '#B0662B'; pal.O = '#6B3A12'; }
      pal.c = C.cream;
      pal.k = o.bereaved ? '#FF1E1E' : C.black;
      pal.n = C.black;
      const hand = o.hand === 'r' ? HAND_R : o.hand === 'l' ? mirror(HAND_R.map((r) => r.padEnd(16, '.'))) : null;
      const extra = kind === 'annoyedOtter' ? BROWS : kind === 'cyberOtter' ? VISOR : null;
      frames = [layer(OTTER, hand, extra), layer(OTTER_BLINK, hand, extra)];
      break;
    }
    case 'dolphin': frames = [DOLPHIN]; pal.c = '#CFE8FF'; pal.d = '#5AA0E0'; pal.k = C.black; break;
    default: frames = [PAWN]; Object.assign(pal, TEAM[team]);
  }
  return sheet(key, frames!, pal);
}

// ---------------------------------------------------------------- whale (procedural 64×32, 2 frames)
export function whaleSprite(team: Team, orbital: boolean): SpriteRef {
  return procedural(`whale|${team}|${orbital}`, 64, 32, 2, (px, f) => {
    const body = orbital ? '#3C6FFF' : '#2D5FD0', dark = orbital ? '#22409E' : '#1B3A86', belly = '#CFE3FF';
    for (let y = 0; y < 32; y++) for (let x = 0; x < 64; x++) {
      const nx = (x - 27) / 25, ny = (y - 18) / 11;
      const inBody = nx * nx + ny * ny <= 1;
      if (inBody) {
        let c = body;
        if (y > 20 && nx > -0.95) c = belly;
        if (y > 20 && (x % 4 === 0) && nx > -0.8 && nx < 0.7) c = '#9CC0F0';
        if (y < 12) c = dark;
        px(x, y, c);
      }
    }
    // tail (frame-dependent flick)
    const ty = f === 0 ? 0 : 2;
    for (let i = 0; i < 9; i++) for (let j = -i; j <= i; j++) if (Math.abs(j) <= i * 0.8) px(50 + i, 15 - ty + Math.round(j * 0.9), body);
    for (let i = 0; i < 4; i++) { px(58 + i, 7 - ty + i, body); px(58 + i, 23 - ty - i, body); px(59 + i, 6 - ty + i, dark); }
    // eye & smile
    px(10, 15, '#FFFFFF'); px(11, 15, '#FFFFFF'); px(10, 16, '#000'); px(11, 16, '#000'); px(10, 14, '#FFFFFF');
    for (let x = 4; x < 12; x++) px(x, 20 + (x > 7 ? 0 : 0), dark);
    // flipper
    for (let i = 0; i < 6; i++) { px(22 + i, 24 + Math.floor(i / 2), dark); px(23 + i, 24 + Math.floor(i / 2), dark); }
    // spout (animated)
    const sp = f === 0 ? ['#00F0FF', '#FFFFFF'] : ['#FFFFFF', '#00F0FF'];
    for (let i = 0; i < 5; i++) { px(20, 6 - i, sp[i % 2]); }
    px(18, 1 + f, sp[0]); px(22, 1 + f, sp[0]); px(17, 0 + f, sp[1]); px(23, 0 + f, sp[1]);
    if (orbital) { for (let x = 0; x < 64; x += 2) px(x, 30, '#FFE600'); px(40, 10, '#FFE600'); px(41, 10, '#FFE600'); px(42, 10, '#FFE600'); px(40, 11, '#FFE600'); px(40, 12, '#FFE600'); px(41, 12, '#FFE600'); }
    if (team === 'red') for (let x = 22; x < 34; x++) px(x, 13, '#FF2E4D');
  });
}

// ---------------------------------------------------------------- towers (procedural 32×32)
export function towerSprite(team: Team, opts: { hat?: boolean; sunglasses?: boolean; tie?: boolean; lanyard?: boolean; monocle?: boolean; cracked?: boolean; emoting?: boolean }): SpriteRef {
  const k = `tower|${team}|${JSON.stringify(opts)}`;
  return procedural(k, 32, 32, 1, (px) => {
    const wall = team === 'blue' ? '#3A4A8C' : '#7A2A55', wallLt = team === 'blue' ? '#5A6FC8' : '#B0407E', trim = team === 'blue' ? C.cyan : C.red;
    // walls with brick pattern
    for (let y = 10; y < 32; y++) for (let x = 2; x < 30; x++) {
      const brick = (y % 4 === 0) || ((x + (Math.floor(y / 4) % 2) * 3) % 6 === 0);
      px(x, y, brick ? wall : wallLt);
    }
    // battlements
    for (let x = 2; x < 30; x++) for (let y = 6; y < 10; y++) if (Math.floor((x - 2) / 4) % 2 === 0) px(x, y, wallLt);
    for (let x = 2; x < 30; x++) px(x, 26, trim);
    // door
    for (let y = 27; y < 32; y++) for (let x = 13; x < 19; x++) px(x, y, '#1A1030');
    if (opts.cracked) { [[6, 14], [7, 15], [6, 16], [7, 17], [24, 20], [25, 21], [24, 22]].forEach(([x, y]) => px(x, y, '#000')); }
    // king (head peeking above battlements)
    const robe = team === 'blue' ? C.blue : C.purple;
    for (let y = 16; y < 26; y++) for (let x = 10; x < 22; x++) if (Math.abs(x - 15.5) <= (y - 14) * 0.7) px(x, y, robe);
    if (opts.tie) for (let y = 17; y < 23; y++) px(15, y, C.yellow), px(16, y, C.yellow);
    if (opts.lanyard) { for (let i = 0; i < 5; i++) { px(13 + i * 0.2, 16 + i, C.hot); px(18 - i * 0.2, 16 + i, C.hot); } for (let x = 14; x < 18; x++) for (let y = 21; y < 24; y++) px(x, y, C.white); }
    for (let y = 9; y < 17; y++) for (let x = 11; x < 21; x++) { const d = (x - 15.5) ** 2 / 25 + (y - 13) ** 2 / 16; if (d <= 1) px(x, y, C.skin); }
    // beard
    for (let x = 12; x < 20; x++) px(x, 16, C.white);
    for (let x = 13; x < 19; x++) px(x, 17, C.white);
    // eyes / glasses
    if (opts.sunglasses) { for (let x = 12; x < 20; x++) px(x, 12, '#000'); px(12, 13, '#000'); px(13, 13, '#000'); px(14, 13, '#000'); px(17, 13, '#000'); px(18, 13, '#000'); px(19, 13, '#000'); px(13, 12, '#5A5A5A'); }
    else { px(13, 12, '#000'); px(18, 12, '#000'); if (opts.monocle) { px(17, 11, C.gold); px(19, 11, C.gold); px(17, 13, C.gold); px(19, 13, C.gold); px(18, 11, C.gold); px(18, 13, C.gold); } }
    if (opts.emoting) { px(15, 15, C.redDk); px(16, 15, C.redDk); px(15, 14, C.redDk); px(16, 14, C.redDk); }
    else { px(14, 15, '#8B4513'); px(15, 15, '#8B4513'); px(16, 15, '#8B4513'); px(17, 15, '#8B4513'); }
    // crown or CEO hat
    if (opts.hat) { for (let y = 1; y < 9; y++) for (let x = 11; x < 21; x++) px(x, y, C.gold); for (let x = 9; x < 23; x++) px(x, 8, C.gold); for (let x = 11; x < 21; x++) px(x, 6, '#000'); }
    else { for (let x = 11; x < 21; x++) px(x, 8, C.yellow); for (let x = 11; x < 21; x++) px(x, 7, C.yellow); [11, 14, 17, 20].forEach((x) => { px(x, 6, C.yellow); px(x, 5, C.yellow); }); px(15, 7, C.red); px(16, 7, C.red); }
  });
}

export function cannonSprite(team: Team): SpriteRef {
  return sheet(`cannon|${team}`, [[
    '..xxxx..........',
    '.xXXXXxooooooooo',
    'xXXbbXXoooooooOO',
    'xXbbbbXoooooooOO',
    'xXXbbXXoooooooOO',
    '.xXXXXxooooooooo',
    '..xxxx..........',
  ]], { x: '#000', X: team === 'blue' ? C.cyan : C.red, b: '#000', o: '#3A3F55', O: '#8A90A8' });
}

// ---------------------------------------------------------------- icons & misc
export const ICONS: Record<string, { grid: Grid; pal: Palette }> = {
  gem: { grid: ['..aaaa..', '.abAAba.', 'abAAAAba', 'aAAAAAAa', '.aAAAAa.', '..aAAa..', '...aa...', '........'], pal: { a: '#8A1050', A: C.hot, b: C.white } },
  elixir: { grid: ['...a....', '..aAa...', '.aAAAa..', 'aAbAAAa.', 'aAbAAAa.', 'aAAAAAa.', '.aAAAa..', '..aaa...'], pal: { a: '#7A0E5A', A: '#FF3DB4', b: '#FFC2EC' } },
  rp: { grid: ['..aaa...', '..aAa...', '..aAa...', '.aAAAa..', 'aAAAAAa.', 'aBBBBBa.', 'aBbBBBa.', '.aaaaa..'], pal: { a: C.white, A: '#203040', B: C.green, b: C.white } },
  shard: { grid: ['...a....', '..aAa...', '..aAAa..', '.aAbAa..', '.aAAAAa.', '..aAAa..', '...aa...', '........'], pal: { a: '#5A1E9E', A: C.purple, b: C.white } },
  star: { grid: ['...a....', '...a....', 'aaaAaaa.', '.aAAAa..', '..aAa...', '.aa.aa..', '.a...a..', '........'], pal: { a: C.yellow, A: C.white } },
  mine: { grid: ['....w...', '..k.w.k.', '...kkk..', '.kkwkkkk', '..kkkkk.', '.k.kkk.k', '...k.k..', '........'], pal: { k: '#1A1A1A', w: C.white } },
  flag: { grid: ['.rrr....', '.rrrrr..', '.rrrrrrr', '.rrrrr..', '.r......', '.k......', '.k......', 'kkk.....'], pal: { r: C.red, k: C.white } },
  flagFoe: { grid: ['.rrr....', '.ryrrr..', '.ryrrrrr', '.rrrrr..', '.r......', '.k......', '.k......', 'kkk.....'], pal: { r: C.purple, y: C.yellow, k: C.white } },
  sun: { grid: ['y..y..y.', '.yyyyy..', '.yYYYy..', 'yyYYYyyy', '.yYYYy..', '.yyyyy..', 'y..y..y.', '........'], pal: { y: C.yellow, Y: C.orange } },
  wave: { grid: ['........', '..ww....', '.wbbw..w', 'wbbbbwwb', 'bbbbbbbb', 'BBBBBBBB', 'bbbbbbbb', 'BBBBBBBB'], pal: { w: C.white, b: C.cyan, B: C.blue } },
  eclipse: { grid: ['..yyyy..', '.yyykkk.', 'yyykkkkk', 'yyykkkkk', 'yyykkkkk', 'yyykkkkk', '.yyykkk.', '..yyyy..'], pal: { y: C.yellow, k: '#1A1A3A' } },
  acid: { grid: ['.gggg...', 'gggggg..', 'gggggggg', '.gggggg.', '..l.l.l.', '.l.l.l..', '..l.l.l.', '.l.l.l..'], pal: { g: '#9AA3B5', l: C.lime } },
  coin: { grid: ['..yyyy..', '.yYYYYy.', 'yYwYYYYy', 'yYYYYYYy', 'yYYYYYYy', 'yYYYYYYy', '.yYYYYy.', '..yyyy..'], pal: { y: C.orange, Y: C.yellow, w: C.white } },
  cherry: {
    grid: ['..........GG....', '........GGG.....', '.......G..G.....', '......G....G....', '.....G......G...', '..rrrG......G...', '.rrrrrr...rrrr..', 'rrwrrrrr.rrrrrr.', 'rwrrrrrrrrwrrrrr', 'rrrrrrrrrwrrrrrr', 'rrrrrrrrrrrrrrrr', '.rrrrrr.rrrrrrr.', '..rrrr...rrrrr..', '..........rrr...', '................', '................'],
    pal: { r: C.red, w: C.white, G: '#C67A2C' },
  },
  uno: { grid: ['.kkkkkkkkkk.', 'krrrrrrrrrrk', 'krrrwwwwrrrk', 'krrwwyywwrrk', 'krwwyrrywwrk', 'krwyrrrrywrk', 'krwyrrrrywrk', 'krwwyrrywwrk', 'krrwwyywwrrk', 'krrrwwwwrrrk', 'krrrrrrrrrrk', '.kkkkkkkkkk.'], pal: { k: C.white, r: C.red, w: C.white, y: C.yellow } },
  uno4: { grid: ['.kkkkkkkkkk.', 'kbbbbbbbbbbk', 'kbrrbbbbbbbk', 'kbrrbggbbbbk', 'kbbbbggbyybk', 'kbbcccbbyybk', 'kbbcccbbbbbk', 'kbbbbbbbbbbk', 'kbwbbwwwbbbk', 'kbwwbbbwbbbk', 'kbbwbwwwbbbk', '.kkkkkkkkkk.'], pal: { k: C.white, b: '#141433', r: C.red, g: C.green, y: C.yellow, c: C.cyan, w: C.white } },
  logo: { grid: ['..yyyy..', '.yyyyyy.', 'yyyyk...', 'yyyy....', 'yyyy....', 'yyyyyy..', '.yyyyyy.', '..yyyy..'], pal: { y: C.yellow, k: C.black } },
};

export function iconSprite(name: string): SpriteRef {
  const ic = ICONS[name] ?? ICONS.star;
  return sheet('icon|' + name, [ic.grid], ic.pal);
}

/** Pac-style chomping crown logo (2 frames). */
export function logoSprite(): SpriteRef {
  const open = ['....yyyyy...', '..yyyyyyyyy.', '.yyyyykyyy..', 'yyyyyyyy....', 'yyyyyy......', 'yyyyyyyy....', '.yyyyyyyyy..', '..yyyyyyyyy.', '....yyyyy...'];
  const shut = ['....yyyyy...', '..yyyyyyyyy.', '.yyyyykyyyyy', 'yyyyyyyyyyyy', 'yyyyyyyyyyyy', 'yyyyyyyyyyyy', '.yyyyyyyyyyy', '..yyyyyyyyy.', '....yyyyy...'];
  return sheet('logo-chomp', [open, shut], { y: C.yellow, k: C.black });
}

export function frogSprite(mood: 'happy' | 'meh' | 'sad', crying: boolean, eating: boolean): SpriteRef {
  return procedural(`frog|${mood}|${crying}|${eating}`, 24, 20, 2, (px, f) => {
    const g = crying ? '#4E8F5A' : C.green, gd = C.greenDk;
    for (let y = 8; y < 19; y++) for (let x = 2; x < 22; x++) { const d = (x - 11.5) ** 2 / 100 + (y - 13.5) ** 2 / 30; if (d <= 1) px(x, y, g); }
    for (let y = 13; y < 19; y++) for (let x = 6; x < 18; x++) { const d = (x - 11.5) ** 2 / 36 + (y - 16) ** 2 / 9; if (d <= 1) px(x, y, '#C8FF9A'); }
    for (const cx of [6, 17]) for (let y = 3; y < 10; y++) for (let x = cx - 3; x <= cx + 3; x++) { const d = (x - cx) ** 2 + (y - 6) ** 2; if (d <= 10) px(x, y, g); if (d <= 4) px(x, y, C.white); }
    const pupilY = mood === 'sad' ? 7 : 6;
    const blink = f === 1 && !crying;
    for (const cx of [6, 17]) { if (blink) { px(cx - 1, 6, gd); px(cx, 6, gd); px(cx + 1, 6, gd); } else { px(cx, pupilY, C.black); px(cx + (mood === 'happy' ? 1 : 0), pupilY, C.black); } }
    if (eating) for (let x = 9; x < 15; x++) for (let y = 12; y < 15; y++) px(x, y, C.hot);
    else if (mood === 'happy') { for (let x = 8; x < 16; x++) px(x, 12, gd); px(7, 11, gd); px(16, 11, gd); }
    else if (mood === 'meh') for (let x = 8; x < 16; x++) px(x, 12, gd);
    else { for (let x = 8; x < 16; x++) px(x, 12, gd); px(7, 13, gd); px(16, 13, gd); }
    if (crying) { const o = f; px(5, 9 + o, C.cyan); px(5, 11 + o, C.cyan); px(18, 9 + o, C.cyan); px(18, 11 + o, C.cyan); }
  });
}

export const SUIT_GRID: Record<'S' | 'H' | 'D' | 'C', Grid> = {
  S: ['...a...', '..aaa..', '.aaaaa.', 'aaaaaaa', 'aaaaaaa', '.a.a.a.', '...a...', '..aaa..'],
  H: ['.aa.aa.', 'aaaaaaa', 'aaaaaaa', 'aaaaaaa', '.aaaaa.', '..aaa..', '...a...', '.......'],
  D: ['...a...', '..aaa..', '.aaaaa.', 'aaaaaaa', '.aaaaa.', '..aaa..', '...a...', '.......'],
  C: ['..aaa..', '..aaa..', 'aa.a.aa', 'aaaaaaa', 'aa.a.aa', '...a...', '..aaa..', '.......'],
};
export const SUIT_COLOR: Record<'S' | 'H' | 'D' | 'C', string> = { S: C.cyan, H: C.red, D: C.orange, C: C.green };
export function suitSprite(s: 'S' | 'H' | 'D' | 'C'): SpriteRef { return sheet('suit|' + s, [SUIT_GRID[s]], { a: SUIT_COLOR[s] }); }
