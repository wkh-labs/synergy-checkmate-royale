// GameController: owns the authoritative MatchState, drives the fixed 100 ms tick
// from requestAnimationFrame (accumulator pattern), drains the sim outbox into
// audio / profile / UI events, and guarantees clean teardown on rematch/unmount.
import { createMatch } from '../sim/init';
import { step } from '../sim/engine';
import { TICK_MS } from '../sim/core';
import type { MatchState, OutEvent } from '../sim/types';
import { computeModifiers } from '../content/tech';
import { audio } from '../audio/audio';
import { profileStore } from '../meta/profile';
import { addCurrency, recordMatch } from '../meta/economy';
import { setLoadout, setModifiers } from '../sim/actions';

export type PauseReason = 'manual' | 'manual-book' | 'modal' | 'bsod' | 'fishing' | 'ad' | 'review' | 'hidden';
type UiListener = (e: OutEvent) => void;

export class GameController {
  s: MatchState;
  private version = 0;
  private listeners = new Set<() => void>();
  private uiListeners = new Set<UiListener>();
  private raf: number | null = null;
  private last = 0;
  private acc = 0;
  pauses = new Set<PauseReason>();
  private unsubProfile: (() => void) | null = null;
  private lastTech = '';
  private lastLoadout = '';
  matchNo = 8472;

  constructor() {
    this.s = this.newMatch();
  }

  private newMatch(): MatchState {
    const p = profileStore.get();
    const asc = Object.fromEntries(Object.entries(p.collection).map(([k, v]) => [k, v!.ascension]));
    this.lastTech = p.tech.join();
    this.lastLoadout = p.equipped.join() + '|' + JSON.stringify(asc);
    return createMatch({ seed: (Date.now() ^ (Math.random() * 1e9)) | 0, mods: computeModifiers(p.tech), equipped: p.equipped, ascension: asc });
  }

  /** Tech unlocks and loadout changes apply live to the running match. */
  private syncProfile() {
    const p = profileStore.get();
    const tech = p.tech.join();
    if (tech !== this.lastTech) { this.lastTech = tech; setModifiers(this.s, computeModifiers(p.tech)); this.bump(); }
    const asc = Object.fromEntries(Object.entries(p.collection).map(([k, v]) => [k, v!.ascension]));
    const lo = p.equipped.join() + '|' + JSON.stringify(asc);
    if (lo !== this.lastLoadout) { this.lastLoadout = lo; setLoadout(this.s, p.equipped, asc); this.bump(); }
  }

  start() {
    if (!this.unsubProfile) { this.unsubProfile = profileStore.subscribe(() => this.syncProfile()); this.syncProfile(); }
    if (this.raf != null) return;
    this.last = performance.now();
    const loop = (now: number) => {
      this.raf = requestAnimationFrame(loop);
      const dt = Math.min(500, now - this.last);
      this.last = now;
      if (this.pauses.size) { this.acc = 0; return; }
      this.acc += dt;
      let steps = 0;
      while (this.acc >= TICK_MS && steps < 5) { step(this.s); this.acc -= TICK_MS; steps++; }
      if (steps) { this.drain(); this.bump(); }
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() { if (this.raf != null) cancelAnimationFrame(this.raf); this.raf = null; }

  /** Stops the loop and detaches from the profile store. Safe to start() again (StrictMode). */
  dispose() {
    this.stop();
    this.unsubProfile?.();
    this.unsubProfile = null;
  }

  rematch() {
    this.s = this.newMatch();
    this.matchNo++;
    this.acc = 0;
    this.bump();
  }

  /** Runs any sim action synchronously and flushes its side effects. */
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
  get paused() { return this.pauses.size > 0; }

  private drain() {
    const out = this.s.outbox;
    if (!out.length) return;
    this.s.outbox = [];
    for (const e of out) {
      switch (e.type) {
        case 'sfx': audio.play(e.name, e.vol); break;
        case 'gems': addCurrency('gems', e.amount); break;
        case 'rp': addCurrency('rp', e.amount); break;
        case 'bpxp': addCurrency('xp', e.amount); break;
        case 'end': recordMatch(e.result); break;
        default: break;
      }
      for (const l of this.uiListeners) l(e);
    }
  }

  private bump() { this.version++; for (const l of this.listeners) l(); }
  subscribe = (fn: () => void) => { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; };
  getVersion = () => this.version;
  onUi(fn: UiListener) { this.uiListeners.add(fn); return () => { this.uiListeners.delete(fn); }; }
}
