// GameController: owns the MatchState, drives the fixed 100 ms tick from
// requestAnimationFrame (accumulator pattern), drains sim events into audio /
// profile / UI, and — when online — runs the host/guest network protocol.
//
//  solo  : local authoritative sim, you are Blue vs the AI.
//  host  : local authoritative sim (Blue). Guest actions arrive over the wire and
//          are executed for Red; a snapshot + events is streamed every tick.
//  guest : no local stepping. Renders host snapshots; actions are sent to the host
//          and resolved asynchronously.
import { AI_SIDE, createMatch, type SideConfig } from '../sim/init';
import { endMatch, step } from '../sim/engine';
import { TICK_MS } from '../sim/core';
import { other, type GachaId, type MatchState, type OutEvent, type PlayerState, type Team, type Tile } from '../sim/types';
import { computeModifiers } from '../content/tech';
import { GACHA_POOL, MAX_EQUIPPED } from '../content/cards';
import { audio } from '../audio/audio';
import { profileStore } from '../meta/profile';
import { addCurrency, recordMatch } from '../meta/economy';
import { ACTIONS, setLoadout, setModifiers, type ActionResult } from '../sim/actions';
import { NetRoom, type GuestProfile, type NetMsg, type RoomStatus } from '../net/room';

export type PauseReason = 'manual' | 'modal' | 'bsod' | 'fishing' | 'ad' | 'hidden' | 'net' | 'title';
export type NetRole = 'solo' | 'host' | 'guest';
type UiListener = (e: OutEvent) => void;

const GACHA_IDS = new Set<string>(GACHA_POOL.map((g) => g.id));
const NAME_KEY = 'synergy-checkmate-royale/display-name';

export function loadDisplayName(): string {
  try { const n = localStorage.getItem(NAME_KEY); if (n) return n.slice(0, 24); } catch { /* blocked */ }
  return 'Associate-' + Math.floor(1000 + Math.random() * 9000);
}
export function saveDisplayName(n: string) { try { localStorage.setItem(NAME_KEY, n.slice(0, 24)); } catch { /* blocked */ } }

function myProfile(): GuestProfile {
  const p = profileStore.get();
  return { tech: [...p.tech], equipped: [...p.equipped], ascension: Object.fromEntries(Object.entries(p.collection).map(([k, v]) => [k, v!.ascension])) };
}
function sideFrom(name: string, gp: GuestProfile): SideConfig {
  const equipped = gp.equipped.filter((x) => GACHA_IDS.has(x)).slice(0, MAX_EQUIPPED) as GachaId[];
  const ascension: Partial<Record<GachaId, number>> = {};
  for (const [k, v] of Object.entries(gp.ascension ?? {})) if (GACHA_IDS.has(k)) ascension[k as GachaId] = Math.max(0, Math.min(5, Number(v) || 0));
  return { name, controller: 'human', mods: computeModifiers(Array.isArray(gp.tech) ? gp.tech.map(String) : []), equipped, ascension };
}

/** Background-safe ticker: Worker timers keep running when the host's tab is hidden. */
function makeWorkerTicker(cb: () => void): () => void {
  try {
    const src = 'let id=setInterval(()=>postMessage(0),50);onmessage=()=>{clearInterval(id);close()}';
    const w = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
    w.onmessage = cb;
    return () => { w.postMessage(0); w.terminate(); };
  } catch {
    const id = window.setInterval(cb, 50);
    return () => clearInterval(id);
  }
}

export class GameController {
  s: MatchState;
  role: NetRole = 'solo';
  room: NetRoom | null = null;
  displayName = loadDisplayName();
  guestProfile: GuestProfile | null = null;
  matchNo = 8472;
  pauses = new Set<PauseReason>();
  private version = 0;
  private listeners = new Set<() => void>();
  private uiListeners = new Set<UiListener>();
  private raf: number | null = null;
  private stopWorker: (() => void) | null = null;
  private last = 0;
  private acc = 0;
  private unsubProfile: (() => void) | null = null;
  private lastTech = '';
  private lastLoadout = '';
  private lastTilesJson = '';
  private lastLogId = 0;
  private forward: OutEvent[] = [];
  private reqId = 1;
  private pending = new Map<number, { resolve: (r: ActionResult) => void; timer: number }>();
  private recordedEnd = false;

  constructor() {
    this.s = this.newSoloMatch();
  }

  /** The guest plays Red only once the host's online match is running; until then it plays solo as Blue. */
  get team(): Team { return this.role === 'guest' && this.s.mode === 'pvp' ? 'red' : 'blue'; }
  get me(): PlayerState { return this.s.players[this.team]; }
  get online() { return this.role !== 'solo'; }
  get inOnlineMatch() { return this.online && this.s.mode === 'pvp'; }

  private newSoloMatch(): MatchState {
    const gp = myProfile();
    this.lastTech = gp.tech.join();
    this.lastLoadout = gp.equipped.join() + '|' + JSON.stringify(gp.ascension);
    this.recordedEnd = false;
    return createMatch({ seed: (Date.now() ^ (Math.random() * 1e9)) | 0, mode: 'solo', blue: sideFrom('You', gp), red: AI_SIDE });
  }

  /** Tech unlocks and loadout changes apply live to your side of the running match. */
  private syncProfile() {
    const gp = myProfile();
    const tech = gp.tech.join();
    const lo = gp.equipped.join() + '|' + JSON.stringify(gp.ascension);
    if (tech === this.lastTech && lo === this.lastLoadout) return;
    const techChanged = tech !== this.lastTech, loChanged = lo !== this.lastLoadout;
    this.lastTech = tech; this.lastLoadout = lo;
    if (this.role === 'guest') { this.room?.send({ t: 'profile', profile: gp }); return; }
    const side = sideFrom(this.me.name, gp);
    if (techChanged) setModifiers(this.s, this.team, side.mods);
    if (loChanged) setLoadout(this.s, this.team, side.equipped, side.ascension);
    this.bump();
  }

  // ------------------------------------------------------------------ loop
  start() {
    if (!this.unsubProfile) { this.unsubProfile = profileStore.subscribe(() => this.syncProfile()); this.syncProfile(); }
    if (this.raf != null) return;
    this.last = performance.now();
    const loop = () => { this.raf = requestAnimationFrame(loop); this.pump(); };
    this.raf = requestAnimationFrame(loop);
  }

  private pump() {
    const now = performance.now();
    const dt = Math.min(500, now - this.last);
    this.last = now;
    if (this.role === 'guest' && this.s.mode === 'pvp') { this.acc = 0; return; }
    if (this.paused) { this.acc = 0; return; }
    this.acc += dt;
    let steps = 0;
    while (this.acc >= TICK_MS && steps < 5) { step(this.s); this.acc -= TICK_MS; steps++; }
    if (steps) { this.drain(); this.broadcast(); this.bump(); }
  }

  stop() { if (this.raf != null) cancelAnimationFrame(this.raf); this.raf = null; }

  /** Stops loops, detaches listeners and closes the room. Safe to start() again (StrictMode). */
  dispose() {
    this.stop();
    this.stopWorker?.(); this.stopWorker = null;
    this.unsubProfile?.(); this.unsubProfile = null;
  }

  rematch() {
    if (this.role === 'guest') return;
    if (this.role === 'host' && this.room?.connected) { this.startOnlineMatch(); return; }
    this.s = this.newSoloMatch();
    this.matchNo++;
    this.acc = 0;
    this.bump();
  }

  // ------------------------------------------------------------------ actions
  /** Executes a registered action for the local player. Online guests round-trip to the host. */
  dispatch(name: string, ...args: unknown[]): Promise<ActionResult> {
    const fn = ACTIONS[name];
    if (!fn) return Promise.resolve({ ok: false, reason: `Unknown action ${name}` });
    if (this.role === 'guest' && this.s.mode === 'pvp') {
      if (!this.room?.connected) return Promise.resolve({ ok: false, reason: 'Not connected to the host.' });
      const id = this.reqId++;
      return new Promise((resolve) => {
        const timer = window.setTimeout(() => { this.pending.delete(id); resolve({ ok: false, reason: 'Request timed out. The host may be lagging.' }); }, 6000);
        this.pending.set(id, { resolve, timer });
        this.room!.send({ t: 'act', id, name, args });
      });
    }
    let r: ActionResult;
    try { r = fn(this.s, this.team, ...args); } catch (e) { r = { ok: false, reason: 'Action failed: ' + (e as Error).message }; }
    this.drain();
    this.bump();
    return Promise.resolve(r);
  }

  /** Local-only mutation (solo tests and host-side utilities). */
  act<T>(fn: (s: MatchState) => T): T {
    const r = fn(this.s);
    this.drain();
    this.bump();
    return r;
  }

  setPaused(reason: PauseReason, on: boolean) {
    const had = this.pauses.has(reason);
    if (on) this.pauses.add(reason); else this.pauses.delete(reason);
    if (had !== on) this.bump();
  }
  /** Online matches cannot be paused by either player; only a dropped connection freezes them. */
  get paused() {
    if (this.inOnlineMatch) return this.pauses.has('net');
    return this.pauses.size > 0 && !(this.pauses.size === 1 && this.pauses.has('net'));
  }

  // ------------------------------------------------------------------ events
  private relevant(e: OutEvent): boolean {
    if (e.type === 'gems' || e.type === 'rp' || e.type === 'bpxp' || e.type === 'poker') return e.team === this.team;
    if (e.type === 'toast') return !e.team || e.team === this.team;
    return true;
  }

  private handle(e: OutEvent) {
    if (!this.relevant(e)) return;
    switch (e.type) {
      case 'sfx': audio.play(e.name, e.vol); break;
      case 'gems': addCurrency('gems', e.amount); break;
      case 'rp': addCurrency('rp', e.amount); break;
      case 'bpxp': addCurrency('xp', e.amount); break;
      case 'end':
        if (!this.recordedEnd) { this.recordedEnd = true; recordMatch(e.winner === null ? 'draw' : e.winner === this.team ? 'victory' : 'defeat'); }
        break;
      default: break;
    }
    for (const l of this.uiListeners) l(e);
  }

  private drain() {
    const out = this.s.outbox;
    if (!out.length) return;
    this.s.outbox = [];
    for (const e of out) {
      this.handle(e);
      if (this.role === 'host' && this.s.mode === 'pvp') this.forward.push(e);
    }
  }

  // ------------------------------------------------------------------ networking
  private snapshot(force = false): unknown {
    const { tiles, log, outbox, players, ...rest } = this.s;
    void outbox;
    const tj = JSON.stringify(tiles);
    const sendTiles = force || tj !== this.lastTilesJson;
    this.lastTilesJson = tj;
    const strip = (p: PlayerState) => ({ ...p, poker: { ...p.poker, deck: [] } });
    // log is sent as a delta (new entries only) except on a forced full resync
    const fresh = force ? log.slice(-30) : log.filter((l) => l.id > this.lastLogId).slice(-30);
    if (log.length) this.lastLogId = log[log.length - 1].id;
    return { ...rest, players: { blue: strip(players.blue), red: strip(players.red) }, log: fresh, logDelta: !force, tiles: sendTiles ? tiles : null };
  }

  private broadcast(force = false) {
    if (this.role !== 'host' || this.s.mode !== 'pvp' || !this.room?.connected) { this.forward = []; return; }
    const ev = this.forward;
    this.forward = [];
    this.room.send({ t: 'snap', s: this.snapshot(force), ev, rtt: this.room.rtt });
  }

  private applySnapshot(raw: unknown, ev: OutEvent[], rtt: number) {
    const snap = raw as MatchState & { tiles: Tile[] | null; logDelta?: boolean };
    const firstOnline = this.s.mode !== 'pvp' || snap.seed !== this.s.seed;
    const tiles = snap.tiles ?? this.s.tiles;
    const log = snap.logDelta && !firstOnline ? [...this.s.log, ...snap.log].slice(-60) : snap.log;
    delete snap.logDelta;
    this.s = { ...snap, tiles, log, outbox: [] } as MatchState;
    if (firstOnline) { this.matchNo++; this.recordedEnd = false; }
    if (this.room) this.room.rtt = rtt;
    for (const e of ev) this.handle(e);
    this.bump();
  }

  private onNetMessage = (msg: NetMsg) => {
    if (this.role === 'host') {
      if (msg.t === 'act') {
        let r: ActionResult;
        if (this.s.mode !== 'pvp') r = { ok: false, reason: 'The host has not started the match yet.' };
        else {
          const fn = ACTIONS[msg.name];
          try { r = fn ? fn(this.s, 'red', ...(Array.isArray(msg.args) ? msg.args : [])) : { ok: false, reason: 'Unknown action.' }; }
          catch (e) { r = { ok: false, reason: 'Action failed: ' + (e as Error).message }; }
        }
        this.room?.send({ t: 'res', id: msg.id, r });
        this.drain();
        this.bump();
      } else if (msg.t === 'profile') {
        this.guestProfile = msg.profile;
        if (this.s.mode === 'pvp') {
          const side = sideFrom(this.s.players.red.name, msg.profile);
          setModifiers(this.s, 'red', side.mods);
          setLoadout(this.s, 'red', side.equipped, side.ascension);
        }
      }
      return;
    }
    // guest
    if (msg.t === 'snap') this.applySnapshot(msg.s, msg.ev as OutEvent[], msg.rtt);
    else if (msg.t === 'res') {
      const p = this.pending.get(msg.id);
      if (p) { clearTimeout(p.timer); this.pending.delete(msg.id); p.resolve(msg.r.ok ? { ok: true, msg: msg.r.msg } : { ok: false, reason: msg.r.reason ?? 'Rejected.' }); }
    }
  };

  private onRoomStatus = (st: RoomStatus) => {
    if (this.role === 'host') {
      if (st === 'disconnected' && this.s.mode === 'pvp' && this.s.phase !== 'ended') {
        if (this.room?.detail.includes('left')) endMatch(this.s, 'blue', `${this.s.players.red.name} left the room. Victory by forfeit (HR has accepted the resignation).`);
        else this.setPaused('net', true);
        this.drain();
      }
    } else if (this.role === 'guest' && st === 'disconnected') {
      for (const [, p] of this.pending) { clearTimeout(p.timer); p.resolve({ ok: false, reason: 'Connection lost.' }); }
      this.pending.clear();
    }
    this.bump();
  };

  setDisplayName(n: string) { this.displayName = n.trim().slice(0, 24) || this.displayName; saveDisplayName(this.displayName); this.bump(); }

  hostRoom(password: string) {
    this.leaveRoom(false);
    this.role = 'host';
    this.room = new NetRoom('host', this.displayName, {
      onStatus: this.onRoomStatus,
      onMessage: this.onNetMessage,
      onGuestHello: (hello) => {
        this.guestProfile = hello.profile;
        if (this.s.mode === 'pvp' && this.s.phase !== 'ended') {
          // reconnect during a running match: resume and resend the full state
          this.setPaused('net', false);
          this.broadcast(true);
        }
        this.bump();
      },
    });
    this.room.host(password);
    this.bump();
  }

  async joinRoom(code: string, password: string) {
    this.leaveRoom(false);
    this.role = 'guest';
    this.room = new NetRoom('guest', this.displayName, { onStatus: this.onRoomStatus, onMessage: this.onNetMessage });
    this.bump();
    await this.room.join(code, password, myProfile());
  }

  rejoin() { if (this.role === 'guest' && this.room) { this.room.rejoin(myProfile()); this.bump(); } }

  startOnlineMatch() {
    if (this.role !== 'host' || !this.room?.connected || !this.guestProfile) return;
    const gp = myProfile();
    this.s = createMatch({
      seed: (Date.now() ^ (Math.random() * 1e9)) | 0,
      mode: 'pvp',
      blue: sideFrom(this.displayName, gp),
      red: sideFrom(this.room.peerName || 'Guest', this.guestProfile),
    });
    this.matchNo++;
    this.recordedEnd = false;
    this.acc = 0;
    this.setPaused('net', false);
    if (!this.stopWorker) this.stopWorker = makeWorkerTicker(() => this.pump());
    this.broadcast(true);
    this.bump();
  }

  /** Host: end a stalled match after the opponent disconnected. */
  claimForfeit() {
    if (this.role !== 'host' || this.s.mode !== 'pvp') return;
    endMatch(this.s, 'blue', `${this.s.players.red.name} failed to reconnect. Victory by forfeit.`);
    this.setPaused('net', false);
    this.drain();
    this.bump();
  }

  leaveRoom(newSolo = true) {
    if (this.room) { this.room.close(); this.room = null; }
    this.stopWorker?.(); this.stopWorker = null;
    for (const [, p] of this.pending) { clearTimeout(p.timer); p.resolve({ ok: false, reason: 'Left the room.' }); }
    this.pending.clear();
    this.role = 'solo';
    this.guestProfile = null;
    this.pauses.delete('net');
    if (newSolo && this.s.mode === 'pvp') { this.s = this.newSoloMatch(); this.matchNo++; }
    this.bump();
  }

  /** Local view of the result: 'victory' | 'defeat' | 'draw' | null. */
  get localResult(): 'victory' | 'defeat' | 'draw' | null {
    const w = this.s.winner;
    if (!w) return null;
    if (w === 'draw') return 'draw';
    return w === this.team ? 'victory' : 'defeat';
  }
  get opponentTeam(): Team { return other(this.team); }

  bump() { this.version++; for (const l of this.listeners) l(); }
  subscribe = (fn: () => void) => { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; };
  getVersion = () => this.version;
  onUi(fn: UiListener) { this.uiListeners.add(fn); return () => { this.uiListeners.delete(fn); }; }
}
