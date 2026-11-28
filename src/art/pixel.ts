// Pixel-art engine. Sprites are authored as character grids (one char = one pixel)
// or drawn procedurally, rasterized once into a tiny <canvas>, cached as a data URL,
// and displayed with `image-rendering: pixelated`. No image files are shipped.

export type Grid = string[];
export type Palette = Record<string, string>;

/** Arcade palette (Pac-Man-adjacent, but legally distinct). */
export const C = {
  black: '#000000', ink: '#05051A', night: '#0B0B2E', wall: '#2121DE', wallLt: '#4F6BFF',
  yellow: '#FFE600', gold: '#FFB800', orange: '#FF8A1F', red: '#FF2E4D', redDk: '#A3102C',
  pink: '#FFB8FF', hot: '#FF4FD8', cyan: '#00F0FF', cyanDk: '#0088CC', blue: '#2D6CFF',
  green: '#3DFF6E', greenDk: '#1F9E3F', lime: '#B6FF3D', white: '#FFFFFF', grey: '#9AA3B5', greyDk: '#4A5266',
  skin: '#FFC98A', brown: '#B0662B', brownDk: '#6B3A12', cream: '#FFE7C2', purple: '#A24BFF', peach: '#FFB8AE',
};

const cache = new Map<string, { url: string; w: number; h: number; frames: number }>();

function normalize(g: Grid, w: number): Grid {
  return g.map((row) => (row.length >= w ? row.slice(0, w) : row + '.'.repeat(w - row.length)));
}

/** Overlay grids: non-'.' pixels of `top` replace `base`. */
export function layer(base: Grid, ...tops: (Grid | null | undefined | false)[]): Grid {
  const w = Math.max(...base.map((r) => r.length));
  let out = normalize(base, w).map((r) => r.split(''));
  for (const t of tops) {
    if (!t) continue;
    const tt = normalize(t, w);
    tt.forEach((row, y) => {
      if (!out[y]) out[y] = '.'.repeat(w).split('');
      row.split('').forEach((ch, x) => { if (ch !== '.') out[y][x] = ch; });
    });
  }
  return out.map((r) => r.join(''));
}

export function mirror(g: Grid): Grid { return g.map((r) => r.split('').reverse().join('')); }

/** Rasterizes one or more frames (same size) into a horizontal sprite sheet. */
export function sheet(key: string, frames: Grid[], pal: Palette): { url: string; w: number; h: number; frames: number } {
  const hit = cache.get(key);
  if (hit) return hit;
  const w = Math.max(...frames[0].map((r) => r.length));
  const h = frames[0].length;
  const cv = document.createElement('canvas');
  cv.width = w * frames.length;
  cv.height = h;
  const ctx = cv.getContext('2d')!;
  frames.forEach((g, f) => {
    normalize(g, w).forEach((row, y) => {
      for (let x = 0; x < w; x++) {
        const ch = row[x];
        if (ch === '.' || ch === ' ') continue;
        const col = pal[ch];
        if (!col) continue;
        ctx.fillStyle = col;
        ctx.fillRect(f * w + x, y, 1, 1);
      }
    });
  });
  const res = { url: cv.toDataURL(), w, h, frames: frames.length };
  cache.set(key, res);
  return res;
}

/** Procedural sprite: draw(px) is called with a pixel setter on a w×h canvas. */
export function procedural(key: string, w: number, h: number, frames: number, draw: (px: (x: number, y: number, c: string) => void, frame: number) => void) {
  const hit = cache.get(key);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = w * frames;
  cv.height = h;
  const ctx = cv.getContext('2d')!;
  for (let f = 0; f < frames; f++) {
    const px = (x: number, y: number, c: string) => {
      if (x < 0 || y < 0 || x >= w || y >= h) return;
      ctx.fillStyle = c;
      ctx.fillRect(f * w + Math.floor(x), Math.floor(y), 1, 1);
    };
    draw(px, f);
  }
  const res = { url: cv.toDataURL(), w, h, frames };
  cache.set(key, res);
  return res;
}
