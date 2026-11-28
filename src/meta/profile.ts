// Persistent meta-progression: currencies, gacha collection, tech tree, battle pass,
// login rewards, cosmetics and settings. Versioned localStorage with corruption fallback.
// All mutations go through `transact`, which is synchronous and all-or-nothing, so
// double-clicks cannot double-claim and balances can never go negative or NaN.
import type { GachaId } from '../sim/types';
import { GACHA_POOL } from '../content/cards';
import { TECH } from '../content/tech';

export const SAVE_KEY = 'synergy-checkmate-royale/profile';
export const SAVE_VERSION = 3;

export interface Settings { sfx: boolean; music: boolean; shake: boolean; reducedMotion: boolean; crt: boolean; volume: number }

export interface Profile {
  gems: number;
  rp: number;
  shards: number;
  collection: Partial<Record<GachaId, { count: number; ascension: number }>>;
  equipped: GachaId[];
  pity: number;
  totalPulls: number;
  tech: string[];
  bp: { xp: number; exec: boolean; claimedFree: number[]; claimedExec: number[] };
  login: { streak: number; lastClaimDay: string | null };
  hourlyLast: number;
  perSecondLast: number;
  perMinuteLast: number;
  cosmetics: { ceoHat: boolean; lanyard: boolean; goldenTie: boolean; monocle: boolean };
  titles: string[];
  adsRemoved: boolean;
  purchases: Record<string, number>;
  settings: Settings;
  record: { matches: number; wins: number; losses: number; draws: number };
  uptime: string;
}

export function defaultProfile(): Profile {
  return {
    gems: 0, rp: 0, shards: 0, collection: {}, equipped: [], pity: 0, totalPulls: 0, tech: [],
    bp: { xp: 0, exec: false, claimedFree: [], claimedExec: [] },
    login: { streak: 0, lastClaimDay: null },
    hourlyLast: 0, perSecondLast: 0, perMinuteLast: 0,
    cosmetics: { ceoHat: false, lanyard: false, goldenTie: false, monocle: false },
    titles: ['Intern'], adsRemoved: false, purchases: {},
    settings: { sfx: true, music: true, shake: true, reducedMotion: false, crt: true, volume: 0.6 },
    record: { matches: 0, wins: 0, losses: 0, draws: 0 },
    uptime: '99.98',
  };
}

// ----------------------------------------------------------------------------- sanitize
const n = (v: unknown, d = 0, min = 0, max = 1e15) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : d);
const b = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d);
const numArr = (v: unknown) => (Array.isArray(v) ? v.filter((x) => typeof x === 'number' && Number.isFinite(x)) : []);
const GACHA_IDS = new Set(GACHA_POOL.map((g) => g.id));
const TECH_IDS = new Set(TECH.map((t) => t.id));

export function sanitize(raw: unknown): Profile {
  const d = defaultProfile();
  if (!raw || typeof raw !== 'object') return d;
  const r = raw as Record<string, any>;
  const collection: Profile['collection'] = {};
  if (r.collection && typeof r.collection === 'object') {
    for (const [k, v] of Object.entries(r.collection)) {
      if (!GACHA_IDS.has(k as GachaId) || !v || typeof v !== 'object') continue;
      const count = n((v as any).count, 0, 0, 1e6);
      if (count > 0) collection[k as GachaId] = { count, ascension: n((v as any).ascension, 0, 0, 5) };
    }
  }
  const equipped = (Array.isArray(r.equipped) ? r.equipped : []).filter((x: unknown) => GACHA_IDS.has(x as GachaId) && collection[x as GachaId]).slice(0, 3) as GachaId[];
  return {
    gems: Math.floor(n(r.gems)), rp: Math.floor(n(r.rp)), shards: Math.floor(n(r.shards)),
    collection, equipped: [...new Set(equipped)],
    pity: n(r.pity, 0, 0, 9), totalPulls: n(r.totalPulls),
    tech: (Array.isArray(r.tech) ? r.tech : []).filter((x: unknown) => TECH_IDS.has(x as string)),
    bp: {
      xp: n(r.bp?.xp), exec: b(r.bp?.exec, false),
      claimedFree: numArr(r.bp?.claimedFree), claimedExec: numArr(r.bp?.claimedExec),
    },
    login: { streak: n(r.login?.streak, 0, 0, 7), lastClaimDay: typeof r.login?.lastClaimDay === 'string' ? r.login.lastClaimDay : null },
    hourlyLast: n(r.hourlyLast), perSecondLast: n(r.perSecondLast), perMinuteLast: n(r.perMinuteLast),
    cosmetics: {
      ceoHat: b(r.cosmetics?.ceoHat, false), lanyard: b(r.cosmetics?.lanyard, false),
      goldenTie: b(r.cosmetics?.goldenTie, false), monocle: b(r.cosmetics?.monocle, false),
    },
    titles: Array.isArray(r.titles) ? r.titles.filter((x: unknown) => typeof x === 'string').slice(0, 20) : d.titles,
    adsRemoved: b(r.adsRemoved, false),
    purchases: r.purchases && typeof r.purchases === 'object' ? Object.fromEntries(Object.entries(r.purchases).map(([k, v]) => [k, n(v)])) : {},
    settings: {
      sfx: b(r.settings?.sfx, true), music: b(r.settings?.music, true), shake: b(r.settings?.shake, true),
      reducedMotion: b(r.settings?.reducedMotion, false), crt: b(r.settings?.crt, true), volume: n(r.settings?.volume, 0.6, 0, 1),
    },
    record: { matches: n(r.record?.matches), wins: n(r.record?.wins), losses: n(r.record?.losses), draws: n(r.record?.draws) },
    uptime: r.uptime === '99.99' ? '99.99' : '99.98',
  };
}

function migrate(version: number, data: any): any {
  let d = data;
  if (version < 2 && d) d = { ...d, cosmetics: d.cosmetics ?? { ceoHat: !!d.ceoHat } };
  if (version < 3 && d) d = { ...d, shards: d.shards ?? d.dupShards ?? 0 };
  return d;
}

export type LoadStatus = 'fresh' | 'loaded' | 'migrated' | 'corrupt';

export function loadProfile(): { profile: Profile; status: LoadStatus } {
  let raw: string | null = null;
  try { raw = localStorage.getItem(SAVE_KEY); } catch { return { profile: defaultProfile(), status: 'fresh' }; }
  if (!raw) return { profile: defaultProfile(), status: 'fresh' };
  try {
    const env = JSON.parse(raw);
    if (!env || env.schema !== 'SCR-PROFILE' || typeof env.version !== 'number') throw new Error('bad envelope');
    const data = env.version < SAVE_VERSION ? migrate(env.version, env.data) : env.data;
    return { profile: sanitize(data), status: env.version < SAVE_VERSION ? 'migrated' : 'loaded' };
  } catch {
    try { localStorage.setItem(SAVE_KEY + '/corrupt-backup', raw); } catch { /* storage full or blocked */ }
    return { profile: defaultProfile(), status: 'corrupt' };
  }
}

export function saveProfile(p: Profile) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ schema: 'SCR-PROFILE', version: SAVE_VERSION, savedAt: Date.now(), data: p }));
  } catch { /* storage unavailable — progress lives in memory this session */ }
}

// ----------------------------------------------------------------------------- store
type Listener = () => void;

export class ProfileStore {
  private state: Profile;
  private listeners = new Set<Listener>();
  private saveTimer: number | null = null;
  readonly loadStatus: LoadStatus;

  constructor() {
    const { profile, status } = loadProfile();
    this.state = profile;
    this.loadStatus = status;
  }
  get = () => this.state;
  subscribe = (fn: Listener) => { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; };

  /** Atomic transaction. The mutator receives a deep copy; return false to abort. */
  transact(fn: (draft: Profile) => boolean | void): boolean {
    const draft = structuredClone(this.state);
    const res = fn(draft);
    if (res === false) return false;
    this.state = sanitize(draft);
    this.emit();
    this.scheduleSave();
    return true;
  }
  replace(p: Profile) { this.state = sanitize(p); this.emit(); this.flush(); }
  private emit() { for (const l of this.listeners) l(); }
  private scheduleSave() {
    if (this.saveTimer != null) return;
    this.saveTimer = window.setTimeout(() => { this.saveTimer = null; saveProfile(this.state); }, 250);
  }
  flush() {
    if (this.saveTimer != null) { clearTimeout(this.saveTimer); this.saveTimer = null; }
    saveProfile(this.state);
  }
}

export const profileStore = new ProfileStore();

export function localDay(t = Date.now()): string {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function dayDiff(a: string, b: string): number {
  const pa = new Date(a + 'T00:00:00').getTime(), pb = new Date(b + 'T00:00:00').getTime();
  return Math.round((pb - pa) / 86400000);
}
