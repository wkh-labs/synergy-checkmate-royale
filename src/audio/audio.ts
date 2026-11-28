// Web Audio synthesizer — zero audio files. All SFX are procedurally generated.
// Music/ambience: a deliberately bland elevator-music chord loop.

type Ctx = AudioContext;

class Synth {
  private ctx: Ctx | null = null;
  private master: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private musicTimer: number | null = null;
  private musicStep = 0;
  sfxOn = true;
  musicOn = true;
  volume = 0.6;
  private lastPlayed = new Map<string, number>();

  unlocked = false;
  ensure() {
    if (!this.unlocked) return;
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; }
    try {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume;
      this.master.connect(this.ctx.destination);
      this.sfxBus = this.ctx.createGain(); this.sfxBus.connect(this.master);
      this.musicBus = this.ctx.createGain(); this.musicBus.gain.value = 0.16; this.musicBus.connect(this.master);
      this.applyMusic();
    } catch { this.ctx = null; }
  }

  configure(o: { sfx: boolean; music: boolean; volume: number }) {
    this.sfxOn = o.sfx; this.musicOn = o.music; this.volume = o.volume;
    if (this.master) this.master.gain.value = o.volume;
    this.applyMusic();
  }

  private applyMusic() {
    if (!this.ctx) return;
    if (this.musicOn && this.musicTimer == null) {
      this.musicTimer = window.setInterval(() => this.musicTick(), 210);
    } else if (!this.musicOn && this.musicTimer != null) {
      clearInterval(this.musicTimer); this.musicTimer = null;
    }
  }

  dispose() {
    if (this.musicTimer != null) clearInterval(this.musicTimer);
    this.musicTimer = null;
    void this.ctx?.close();
    this.ctx = null;
  }

  private musicTick() {
    if (!this.ctx || !this.musicBus || this.ctx.state !== 'running') return;
    // Chiptune loop "Quarterly Earnings (8-bit Mix)": Am–F–C–G, square arpeggio lead,
    // triangle bass on the beat, noise hats on the off-beats.
    const chords = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]];
    const bar = Math.floor(this.musicStep / 16) % 4;
    const ch = chords[bar];
    const i = this.musicStep % 16;
    const arp = [0, 1, 2, 1, 0, 1, 2, 3, 0, 1, 2, 1, 2, 1, 0, 3][i];
    const note = arp === 3 ? ch[0] + 12 : ch[arp];
    this.tone(note + 12, 0.16, 'square', 0.07, this.musicBus);
    if (i % 4 === 0) this.tone(ch[0] - 12, 0.38, 'triangle', 0.4, this.musicBus);
    if (i % 4 === 2) this.noise(0.025, 7000, 0.06, this.musicBus, 'highpass');
    if (i === 14 && bar === 3) this.tone(ch[2] + 24, 0.2, 'square', 0.05, this.musicBus);
    this.musicStep++;
  }

  private tone(midi: number, dur: number, type: OscillatorType, vol: number, bus: GainNode | null = this.sfxBus, slideTo?: number, delay = 0) {
    if (!this.ctx || !bus) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    const f = 440 * Math.pow(2, (midi - 69) / 12);
    o.frequency.setValueAtTime(f, t);
    if (slideTo !== undefined) o.frequency.exponentialRampToValueAtTime(Math.max(20, 440 * Math.pow(2, (slideTo - 69) / 12)), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus);
    o.start(t); o.stop(t + dur + 0.02);
  }

  private noise(dur: number, freq: number, vol: number, bus: GainNode | null = this.sfxBus, type: BiquadFilterType = 'lowpass', delay = 0) {
    if (!this.ctx || !bus) return;
    const t = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(bus);
    src.start(t);
  }

  play(name: string, vol = 1) {
    if (!this.sfxOn) return;
    this.ensure();
    if (!this.ctx) return;
    const now = performance.now();
    const last = this.lastPlayed.get(name) ?? 0;
    if (now - last < 45) return; // de-dupe bursts
    this.lastPlayed.set(name, now);
    const v = Math.min(1, vol);
    switch (name) {
      case 'click': this.tone(84, 0.05, 'square', 0.08 * v); this.noise(0.015, 3000, 0.1 * v, undefined, 'highpass'); break;
      case 'hover': this.tone(96, 0.03, 'sine', 0.03 * v); break;
      case 'deny': this.tone(52, 0.12, 'square', 0.12 * v); this.tone(47, 0.16, 'square', 0.1 * v, undefined, undefined, 0.09); break;
      case 'deploy': this.tone(67, 0.12, 'triangle', 0.18 * v, undefined, 79); this.noise(0.08, 800, 0.2 * v); break;
      case 'move': this.noise(0.05, 1800, 0.25 * v, undefined, 'bandpass'); this.tone(72, 0.05, 'sine', 0.08 * v); break;
      case 'capture': this.noise(0.09, 1200, 0.35 * v, undefined, 'bandpass'); this.tone(60, 0.1, 'square', 0.12 * v, undefined, 48); break;
      case 'boom': this.noise(0.7, 400, 0.9 * v); this.tone(40, 0.6, 'sine', 0.6 * v, undefined, 22); break;
      case 'whale': this.tone(36, 1.4, 'sawtooth', 0.22 * v, undefined, 29); this.tone(48, 1.2, 'sine', 0.25 * v, undefined, 60); this.noise(1.0, 300, 0.6 * v); break;
      case 'sonar': this.tone(88, 0.6, 'sine', 0.12 * v, undefined, 86); break;
      case 'pea': this.tone(78, 0.05, 'square', 0.06 * v, undefined, 70); break;
      case 'cannon': this.noise(0.18, 600, 0.35 * v); this.tone(45, 0.15, 'sine', 0.25 * v, undefined, 35); break;
      case 'hit': this.noise(0.05, 2500, 0.15 * v, undefined, 'bandpass'); break;
      case 'chomp': this.noise(0.06, 900, 0.18 * v, undefined, 'bandpass'); break;
      case 'bite': this.tone(70, 0.04, 'square', 0.06 * v); break;
      case 'laser': this.tone(100, 0.35, 'sawtooth', 0.12 * v, undefined, 60); break;
      case 'reveal': this.tone(70, 0.06, 'square', 0.07 * v, undefined, 64); this.tone(64, 0.06, 'square', 0.07 * v, undefined, 70, 0.07); break; // waka-waka
      case 'flag': this.tone(74, 0.06, 'triangle', 0.14 * v); this.tone(81, 0.08, 'triangle', 0.12 * v, undefined, undefined, 0.05); break;
      case 'card': this.noise(0.05, 4000, 0.12 * v, undefined, 'highpass'); break;
      case 'chip': this.tone(88, 0.06, 'square', 0.08 * v); break;
      case 'mult': [72, 76, 79, 84].forEach((m, i) => this.tone(m, 0.15, 'square', 0.1 * v, undefined, undefined, i * 0.05)); break;
      case 'cash': this.tone(88, 0.08, 'square', 0.1 * v); this.tone(93, 0.25, 'square', 0.1 * v, undefined, undefined, 0.07); this.noise(0.1, 6000, 0.1 * v, undefined, 'highpass', 0.05); break;
      case 'stamp': this.noise(0.25, 250, 1.0 * v); this.tone(38, 0.3, 'sine', 0.5 * v); break;
      case 'objection': this.tone(76, 0.08, 'sawtooth', 0.25 * v); this.tone(83, 0.3, 'sawtooth', 0.25 * v, undefined, undefined, 0.08); this.noise(0.3, 2000, 0.4 * v, undefined, 'bandpass'); break;
      case 'alarm': [0, 0.22].forEach((d) => this.tone(81, 0.18, 'square', 0.1 * v, undefined, 76, d)); break;
      case 'weather': this.noise(1.2, 900, 0.2 * v, undefined, 'bandpass'); break;
      case 'wave': this.tone(55, 0.4, 'sawtooth', 0.12 * v, undefined, 50); this.tone(50, 0.5, 'sawtooth', 0.1 * v, undefined, 43, 0.25); break;
      case 'tetro': [76, 71, 72, 74].forEach((m, i) => this.tone(m, 0.1, 'square', 0.08 * v, undefined, undefined, i * 0.1)); break;
      case 'tetris': [72, 76, 79, 84, 88].forEach((m, i) => this.tone(m, 0.18, 'square', 0.12 * v, undefined, undefined, i * 0.07)); break;
      case 'thud': this.noise(0.15, 300, 0.5 * v); break;
      case 'tick': this.tone(90, 0.02, 'square', 0.05 * v); break;
      case 'sun': this.tone(84, 0.12, 'sine', 0.1 * v, undefined, 91); break;
      case 'frog': this.tone(50, 0.08, 'square', 0.15 * v, undefined, 45); this.tone(50, 0.1, 'square', 0.12 * v, undefined, 43, 0.12); break;
      case 'sad': this.tone(64, 0.4, 'triangle', 0.12 * v, undefined, 58); break;
      case 'bubble': this.tone(70, 0.08, 'sine', 0.1 * v, undefined, 84); break;
      case 'uno': this.tone(60, 0.1, 'square', 0.12 * v); this.tone(67, 0.1, 'square', 0.12 * v, undefined, undefined, 0.1); this.tone(72, 0.2, 'square', 0.12 * v, undefined, undefined, 0.2); break;
      case 'promote': [67, 71, 74, 79].forEach((m, i) => this.tone(m, 0.2, 'triangle', 0.14 * v, undefined, undefined, i * 0.08)); break;
      case 'emote': [0, 0.14, 0.28].forEach((d) => this.tone(76, 0.1, 'square', 0.1 * v, undefined, 72, d)); this.tone(60, 0.35, 'sawtooth', 0.12 * v, undefined, 52, 0.44); break;
      case 'start': [60, 64, 67, 72].forEach((m, i) => this.tone(m, 0.18, 'square', 0.1 * v, undefined, undefined, i * 0.09)); break;
      case 'victory': [72, 76, 79, 84, 79, 84].forEach((m, i) => this.tone(m, 0.25, 'square', 0.12 * v, undefined, undefined, i * 0.12)); break;
      case 'defeat': [67, 63, 60, 55].forEach((m, i) => this.tone(m, 0.4, 'triangle', 0.14 * v, undefined, undefined, i * 0.22)); break;
      case 'gacha3': this.tone(79, 0.2, 'sine', 0.15 * v); break;
      case 'gacha4': [76, 81, 84].forEach((m, i) => this.tone(m, 0.25, 'triangle', 0.15 * v, undefined, undefined, i * 0.06)); break;
      case 'gacha5': [72, 76, 79, 84, 88, 91, 96].forEach((m, i) => this.tone(m, 0.4, 'square', 0.1 * v, undefined, undefined, i * 0.06)); this.noise(1.2, 8000, 0.15 * v, undefined, 'highpass'); break;
      case 'bsod': this.tone(40, 1.5, 'square', 0.15 * v); break;
      default: this.tone(80, 0.05, 'sine', 0.05 * v);
    }
  }
}

export const audio = new Synth();
