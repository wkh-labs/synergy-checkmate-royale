// Meta-economy operations. Each is a single atomic transaction on the profile store.
import { ASCEND_COST, DUP_SHARDS, GACHA_POOL, MAX_ASCENSION, MAX_EQUIPPED, PITY_LIMIT, PULL_COST, RATES, type GachaDef, type Rarity } from '../content/cards';
import { BATTLE_PASS, BP_XP_PER_LEVEL, DAILY_REWARDS, HOURLY_GEMS, PER_MINUTE_GEMS, PER_SECOND, STORE_ITEMS } from '../content/monetization';
import { TECH_BY_ID, prereqOf } from '../content/tech';
import type { GachaId } from '../sim/types';
import { dayDiff, defaultProfile, localDay, profileStore, type Profile } from './profile';

const P = profileStore;
export type Res = { ok: true; msg: string } | { ok: false; reason: string };
const ok = (msg: string): Res => ({ ok: true, msg });
const no = (reason: string): Res => ({ ok: false, reason });

export function addCurrency(kind: 'gems' | 'rp' | 'xp', amount: number) {
  if (!Number.isFinite(amount) || amount === 0) return;
  P.transact((d) => {
    if (kind === 'gems') d.gems = Math.max(0, d.gems + Math.round(amount));
    else if (kind === 'rp') d.rp = Math.max(0, d.rp + Math.round(amount));
    else d.bp.xp = Math.max(0, d.bp.xp + Math.round(amount));
  });
}

// ----------------------------------------------------------------------------- rewards
export const secondIndex = (t = Date.now()) => Math.floor(t / 1000);
export const minuteIndex = (t = Date.now()) => Math.floor(t / 60000);

export function claimPerSecond(now = Date.now()): Res {
  let r: Res = no('Already claimed this second. Resets in <1s.');
  P.transact((d) => {
    const s = secondIndex(now);
    if (d.perSecondLast >= s) return false;
    d.perSecondLast = s;
    d.gems += PER_SECOND.gems; d.rp += PER_SECOND.rp;
    r = ok(`+${PER_SECOND.gems} Gems, +${PER_SECOND.rp} RP`);
  });
  return r;
}

export function claimPerMinute(now = Date.now()): Res {
  let r: Res = no('Already claimed this minute.');
  P.transact((d) => {
    const m = minuteIndex(now);
    if (d.perMinuteLast >= m) return false;
    d.perMinuteLast = m;
    d.gems += PER_MINUTE_GEMS;
    d.bp.xp += 50;
    r = ok(`+${PER_MINUTE_GEMS} Gems + 1 Poker Card`);
  });
  return r;
}

export function hourlyRemaining(p: Profile, now = Date.now()) { return Math.max(0, p.hourlyLast + 3600000 - now); }
export function claimHourly(viaAd: boolean, now = Date.now()): Res {
  let r: Res = no('Hourly reward not ready.');
  P.transact((d) => {
    if (!viaAd && d.hourlyLast + 3600000 > now) return false;
    d.hourlyLast = now;
    d.gems += HOURLY_GEMS;
    r = ok(`+${HOURLY_GEMS} Gems${viaAd ? ' (ad-accelerated)' : ''}`);
  });
  return r;
}

export function dailyState(p: Profile, now = Date.now()) {
  const today = localDay(now);
  let streak = p.login.streak;
  if (p.login.lastClaimDay && dayDiff(p.login.lastClaimDay, today) > 1) streak = 0; // streak lost
  if (streak >= 7) streak = 0;
  const claimable = p.login.lastClaimDay !== today;
  return { streak, claimable, nextDay: streak + 1, today };
}

export function claimDaily(now = Date.now()): Res {
  let r: Res = no('Daily reward already claimed. Return tomorrow (local time).');
  P.transact((d) => {
    const st = dailyState(d, now);
    if (!st.claimable) return false;
    const gems = DAILY_REWARDS[st.nextDay - 1];
    d.gems += gems;
    d.login = { streak: st.nextDay, lastClaimDay: st.today };
    r = ok(`Day ${st.nextDay}: +${gems.toLocaleString()} Gems`);
  });
  return r;
}

// ----------------------------------------------------------------------------- gacha
export interface PullResult { id: GachaId; rarity: Rarity; dup: boolean; shards: number; pityHit: boolean }

function rollRarity(rand: () => number, pity: number): { rarity: Rarity; pityHit: boolean } {
  if (pity + 1 >= PITY_LIMIT) return { rarity: 5, pityHit: true };
  const x = rand();
  if (x < RATES[5]) return { rarity: 5, pityHit: false };
  if (x < RATES[5] + RATES[4]) return { rarity: 4, pityHit: false };
  return { rarity: 3, pityHit: false };
}

export function pull(count: 1 | 10, rand: () => number = Math.random): { res: Res; results: PullResult[] } {
  const cost = PULL_COST * count;
  const results: PullResult[] = [];
  let res: Res = no(`Insufficient Synergy Gems (${cost.toLocaleString()} required).`);
  P.transact((d) => {
    if (d.gems < cost) return false;
    d.gems -= cost;
    for (let i = 0; i < count; i++) {
      const { rarity, pityHit } = rollRarity(rand, d.pity);
      d.pity = rarity === 5 ? 0 : d.pity + 1;
      d.totalPulls++;
      const pool = GACHA_POOL.filter((g: GachaDef) => g.rarity === rarity);
      const g = pool[Math.floor(rand() * pool.length) % pool.length];
      const owned = d.collection[g.id];
      let shards = 0;
      if (owned) { owned.count++; shards = DUP_SHARDS[rarity]; d.shards += shards; }
      else d.collection[g.id] = { count: 1, ascension: 0 };
      results.push({ id: g.id, rarity, dup: !!owned, shards, pityHit });
    }
    res = ok(`${count} pull(s) completed.`);
  });
  return { res, results };
}

export function toggleEquip(id: GachaId): Res {
  let r: Res = no('Not owned.');
  P.transact((d) => {
    if (!d.collection[id]) return false;
    if (d.equipped.includes(id)) { d.equipped = d.equipped.filter((x) => x !== id); r = ok('Unequipped.'); return; }
    if (d.equipped.length >= MAX_EQUIPPED) { r = no(`Loadout full (${MAX_EQUIPPED}). Unequip a unit first.`); return false; }
    d.equipped.push(id);
    r = ok('Equipped. Card added to your deck rotation.');
  });
  return r;
}

export function ascend(id: GachaId): Res {
  let r: Res = no('Not owned.');
  P.transact((d) => {
    const u = d.collection[id];
    if (!u) return false;
    if (u.ascension >= MAX_ASCENSION) { r = no('Maximum ascension reached. Further growth requires a reorg.'); return false; }
    if (d.shards < ASCEND_COST) { r = no(`Requires ${ASCEND_COST} Shards.`); return false; }
    d.shards -= ASCEND_COST;
    u.ascension++;
    r = ok(`Ascended to A${u.ascension} (+15% HP/DMG).`);
  });
  return r;
}

// ----------------------------------------------------------------------------- tech
export function unlockTech(id: string): Res {
  const node = TECH_BY_ID[id];
  if (!node) return no('Unknown node.');
  let r: Res = no('');
  P.transact((d) => {
    if (d.tech.includes(id)) { r = no('Already unlocked.'); return false; }
    const pre = prereqOf(node);
    if (pre && !d.tech.includes(pre.id)) { r = no(`Requires "${pre.name}".`); return false; }
    if (d.rp < node.cost) { r = no(`Requires ${node.cost} RP.`); return false; }
    d.rp -= node.cost;
    d.tech.push(id);
    r = ok(`"${node.name}" unlocked.`);
  });
  return r;
}

// ----------------------------------------------------------------------------- store
export function purchase(id: string): Res {
  const item = STORE_ITEMS.find((i) => i.id === id);
  if (!item) return no('Unknown SKU.');
  let r: Res = no('Card declined.');
  P.transact((d) => {
    if (id === 'execPass' && d.bp.exec) { r = no('Executive Pass already active.'); return false; }
    d.purchases[id] = (d.purchases[id] ?? 0) + 1;
    d.gems += item.gems;
    if (id === 'starter') d.pity = Math.min(9, d.pity + 1);
    if (id === 'whalePack') d.shards += 50;
    if (id === 'company') { d.cosmetics.ceoHat = true; if (!d.titles.includes('Owner')) d.titles.push('Owner'); }
    if (id === 'removeAds') d.adsRemoved = true;
    if (id === 'execPass') d.bp.exec = true;
    r = ok('CARD APPROVED');
  });
  return r;
}

// ----------------------------------------------------------------------------- battle pass
export const bpLevel = (xp: number) => Math.min(10, Math.floor(xp / BP_XP_PER_LEVEL));

export function claimBP(level: number, track: 'free' | 'exec'): Res {
  const L = BATTLE_PASS.find((l) => l.level === level);
  if (!L) return no('Unknown level.');
  let r: Res = no('');
  P.transact((d) => {
    if (bpLevel(d.bp.xp) < level) { r = no('Level not reached.'); return false; }
    if (track === 'exec' && !d.bp.exec) { r = no('Executive track requires the Executive Battle Pass.'); return false; }
    const list = track === 'free' ? d.bp.claimedFree : d.bp.claimedExec;
    if (list.includes(level)) { r = no('Already claimed.'); return false; }
    list.push(level);
    const rw = track === 'free' ? L.free : L.exec;
    if (rw.kind === 'gems') d.gems += rw.amount;
    if (rw.kind === 'rp') d.rp += rw.amount;
    if (rw.kind === 'shards') d.shards += rw.amount;
    if (rw.kind === 'cosmetic' && rw.cosmetic) (d.cosmetics as Record<string, boolean>)[rw.cosmetic] = true;
    if (rw.kind === 'title') { const t = rw.label.split('"')[1]; if (t && !d.titles.includes(t)) d.titles.push(t); }
    if (level === 10 && track === 'exec' && !d.titles.includes('Chairman')) d.titles.push('Chairman');
    r = ok(`Claimed: ${rw.label}`);
  });
  return r;
}

// ----------------------------------------------------------------------------- matches
export function recordMatch(result: 'victory' | 'defeat' | 'draw') {
  P.transact((d) => {
    d.record.matches++;
    if (result === 'victory') { d.record.wins++; d.gems += 500; d.rp += 50; d.bp.xp += 200; }
    else if (result === 'defeat') { d.record.losses++; d.gems += 100; d.rp += 15; d.bp.xp += 50; }
    else { d.record.draws++; d.gems += 250; d.rp += 30; d.bp.xp += 100; }
  });
}

export function setSetting<K extends keyof Profile['settings']>(k: K, v: Profile['settings'][K]) {
  P.transact((d) => { d.settings[k] = v; });
}

export function setUptime(v: string) { P.transact((d) => { d.uptime = v; }); }

export function resetProgress() {
  const keep = P.get().settings;
  const fresh = defaultProfile();
  fresh.settings = keep;
  P.replace(fresh);
}
