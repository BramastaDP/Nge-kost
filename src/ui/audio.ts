import type { StorageLike } from '../save';

export type SoundId =
  | 'click'
  | 'coin'
  | 'notify'
  | 'event'
  | 'level'
  | 'win'
  | 'error'
  | 'toktok'
  | 'tingting'
  | 'kunci'
  | 'gembok'
  | 'petir'
  | 'diamond';

export type AmbienceMood = 'off' | 'day' | 'night' | 'rain';

export type HapticPattern = 'tap' | 'coin' | 'warn' | 'success' | 'alert';

export function triggerHaptic(type: HapticPattern): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    switch (type) {
      case 'tap':
        navigator.vibrate(10);
        break;
      case 'coin':
        navigator.vibrate([15, 30, 20]);
        break;
      case 'warn':
        navigator.vibrate([40, 50, 40]);
        break;
      case 'success':
        navigator.vibrate([25, 40, 40, 60]);
        break;
      case 'alert':
        navigator.vibrate([80, 50, 100]);
        break;
    }
  } catch {
    // Abaikan jika perangkat membatasi getar
  }
}

interface ToneStep {
  freq: number;
  dur: number;
  type?: OscillatorType;
  delay?: number;
}

const TONES: Record<SoundId, ToneStep[]> = {
  click: [{ freq: 520, dur: 0.045, type: 'triangle' }],
  coin: [
    { freq: 880, dur: 0.06, type: 'sine' },
    { freq: 1175, dur: 0.09, type: 'sine', delay: 0.055 },
  ],
  notify: [
    { freq: 660, dur: 0.07, type: 'sine' },
    { freq: 784, dur: 0.08, type: 'sine', delay: 0.07 },
  ],
  event: [
    { freq: 523, dur: 0.08, type: 'triangle' },
    { freq: 659, dur: 0.1, type: 'triangle', delay: 0.08 },
  ],
  level: [
    { freq: 523, dur: 0.07, type: 'sine' },
    { freq: 659, dur: 0.07, type: 'sine', delay: 0.07 },
    { freq: 784, dur: 0.12, type: 'sine', delay: 0.14 },
  ],
  win: [
    { freq: 523, dur: 0.08, type: 'triangle' },
    { freq: 659, dur: 0.08, type: 'triangle', delay: 0.08 },
    { freq: 784, dur: 0.08, type: 'triangle', delay: 0.16 },
    { freq: 1046, dur: 0.16, type: 'triangle', delay: 0.24 },
  ],
  error: [{ freq: 210, dur: 0.09, type: 'sawtooth' }],
  toktok: [
    { freq: 210, dur: 0.035, type: 'triangle' },
    { freq: 190, dur: 0.04, type: 'triangle', delay: 0.08 },
  ],
  tingting: [
    { freq: 2093, dur: 0.1, type: 'sine' },
    { freq: 2349, dur: 0.14, type: 'sine', delay: 0.12 },
  ],
  kunci: [
    { freq: 3136, dur: 0.025, type: 'triangle' },
    { freq: 4186, dur: 0.025, type: 'triangle', delay: 0.035 },
    { freq: 3520, dur: 0.035, type: 'triangle', delay: 0.075 },
  ],
  gembok: [
    { freq: 140, dur: 0.05, type: 'sawtooth' },
    { freq: 480, dur: 0.04, type: 'square', delay: 0.035 },
  ],
  petir: [
    { freq: 85, dur: 0.28, type: 'sawtooth' },
    { freq: 60, dur: 0.4, type: 'triangle', delay: 0.1 },
  ],
  diamond: [
    { freq: 1046, dur: 0.06, type: 'sine' },
    { freq: 1318, dur: 0.06, type: 'sine', delay: 0.055 },
    { freq: 1568, dur: 0.07, type: 'sine', delay: 0.11 },
    { freq: 2093, dur: 0.14, type: 'sine', delay: 0.165 },
  ],
};

const clamp01 = (v: number): number => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 1);
const readVolume = (raw: string | null): number => (raw === null ? 1 : clamp01(Number(raw)));

export class SoundEngine {
  private muted: boolean;
  private ambienceOn: boolean;
  private desiredMood: AmbienceMood = 'off';
  private activeMood: AmbienceMood = 'off';
  private ctx: AudioContext | null = null;
  private ambOut: GainNode | null = null;
  private sfxVol: number;
  private ambVol: number;

  constructor(private readonly storage: StorageLike, private readonly prefix = 'nge-kost') {
    this.muted = this.storage.getItem(`${this.prefix}:muted`) === '1';
    this.ambienceOn = this.storage.getItem(`${this.prefix}:ambience`) === '1';
    this.musicOn = this.storage.getItem(`${this.prefix}:music`) !== '0';
    this.sfxVol = readVolume(this.storage.getItem(`${this.prefix}:sfxvol`));
    this.ambVol = readVolume(this.storage.getItem(`${this.prefix}:ambvol`));
  }

  getSfxVolume(): number { return this.sfxVol; }
  getAmbienceVolume(): number { return this.ambVol; }

  /** Volume efek suara 0..1 (tersimpan). */
  setSfxVolume(v: number): void {
    this.sfxVol = clamp01(v);
    this.storage.setItem(`${this.prefix}:sfxvol`, String(this.sfxVol));
  }

  /** Volume suasana/musik latar 0..1 (tersimpan; langsung berlaku bila sedang diputar). */
  setAmbienceVolume(v: number): void {
    this.ambVol = clamp01(v);
    this.storage.setItem(`${this.prefix}:ambvol`, String(this.ambVol));
    if (this.ambOut && this.ctx) this.ambOut.gain.setValueAtTime(this.ambVol, this.ctx.currentTime);
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(v: boolean): void {
    this.muted = v;
    this.storage.setItem(`${this.prefix}:muted`, v ? '1' : '0');
    this.syncAmbience();
  }

  toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  isAmbienceOn(): boolean {
    return this.ambienceOn;
  }

  setAmbienceOn(v: boolean): void {
    this.ambienceOn = v;
    this.storage.setItem(`${this.prefix}:ambience`, v ? '1' : '0');
    this.syncAmbience();
  }

  toggleAmbience(): boolean {
    this.setAmbienceOn(!this.ambienceOn);
    return this.ambienceOn;
  }

  private musicOn = true;
  private musicBusNode: GainNode | null = null;

  isMusicOn(): boolean {
    return this.musicOn;
  }

  toggleMusic(): boolean {
    this.musicOn = !this.musicOn;
    try { this.storage?.setItem(`${this.prefix}:music`, this.musicOn ? '1' : '0'); } catch { /* abaikan */ }
    if (this.musicBusNode && this.ctx) {
      const target = this.musicOn ? (this.activeMood === 'rain' ? 0.55 : 0.8) : 0.0001;
      this.musicBusNode.gain.setTargetAtTime(target, this.ctx.currentTime, 0.15);
    }
    return this.musicOn;
  }

  getAmbienceMood(): AmbienceMood {
    return this.desiredMood;
  }

  private shownMood: AmbienceMood = 'off';
  private moodTimer: number | null = null;

  /**
   * Suasana yang diminta (siang/malam/hujan). Karena jam permainan melaju cepat, pergantian siang↔malam ditahan 20 detik
   * supaya musik tak terus-menerus mulai dari awal; mulai dari mati, mati, atau hujan langsung berlaku.
   */
  setAmbienceMood(mood: AmbienceMood): void {
    this.desiredMood = mood;
    if (this.moodTimer !== null && typeof window !== 'undefined') { window.clearTimeout(this.moodTimer); this.moodTimer = null; }
    const immediate = this.shownMood === 'off' || mood === 'off' || mood === 'rain' || this.shownMood === 'rain' || typeof window === 'undefined';
    if (immediate) { this.shownMood = mood; this.syncAmbience(); return; }
    if (mood === this.shownMood) return;
    this.moodTimer = window.setTimeout(() => { this.moodTimer = null; this.shownMood = this.desiredMood; this.syncAmbience(); }, 20_000);
  }

  private context(): AudioContext | null {
    if (this.ctx) return this.ctx;
    if (typeof window === 'undefined') return null;
    const w = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
    const Ctor = w.AudioContext ?? w.webkitAudioContext;
    if (!Ctor) return null;
    try {
      this.ctx = new Ctor();
      return this.ctx;
    } catch {
      return null;
    }
  }

  private sceneTimer: number | null = null;
  private sceneNodes: AudioNode[] = [];
  private sceneSrc: AudioScheduledSourceNode[] = [];
  private noiseBuf: AudioBuffer | null = null;

  private stopAmbienceNodes(): void {
    if (this.sceneTimer !== null && typeof window !== 'undefined') window.clearInterval(this.sceneTimer);
    this.sceneTimer = null;
    for (const n of this.sceneSrc) { try { n.stop(); } catch { /* sudah berhenti */ } }
    for (const n of this.sceneNodes) { try { n.disconnect(); } catch { /* sudah lepas */ } }
    this.sceneSrc = [];
    this.sceneNodes = [];
    this.ambOut = null;
    this.musicBusNode = null;
    this.activeMood = 'off';
  }

  /** Derau cokelat (energi di nada rendah) 2 detik, dipakai berulang untuk deru kota dan hujan. */
  private noise(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuf) return this.noiseBuf;
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let s = 1337, last = 0;
    for (let i = 0; i < len; i++) {
      s = (s * 16807) % 2147483647;
      const white = s / 1073741823.5 - 1;
      last = (last + 0.02 * white) / 1.02;
      d[i] = last * 3.2;
    }
    this.noiseBuf = buf;
    return buf;
  }

  /**
   * Suasana hidup: musik lo-fi pelan (piano listrik arpeggio + melodi pentatonik jarang) di atas lapisan lingkungan —
   * deru kota dan kicau burung (siang), jangkrik (malam), atau hujan. Dijadwalkan sedikit ke depan agar tak putus.
   */
  private syncAmbience(): void {
    const target: AmbienceMood = this.muted || !this.ambienceOn ? 'off' : this.shownMood;
    if (target === this.activeMood) return;
    this.stopAmbienceNodes();
    if (target === 'off') return;
    const ctx = this.context();
    if (!ctx) { this.activeMood = target; return; }
    try {
      if (ctx.state === 'suspended') void ctx.resume();
      const out = ctx.createGain();
      out.gain.setValueAtTime(this.ambVol, ctx.currentTime);
      out.connect(ctx.destination);
      this.ambOut = out;
      const master = ctx.createGain();
      master.gain.setValueAtTime(0.0001, ctx.currentTime);
      master.gain.linearRampToValueAtTime(0.8, ctx.currentTime + 1.2);
      master.connect(out);
      this.sceneNodes.push(out, master);

      // Gema lembut (tundaan berumpan balik) untuk musik lo-fi.
      const musicBus = ctx.createGain();
      musicBus.gain.value = this.musicOn ? (target === 'rain' ? 0.55 : 0.8) : 0.0001;
      this.musicBusNode = musicBus;
      const delay = ctx.createDelay(1); delay.delayTime.value = 0.31;
      const fb = ctx.createGain(); fb.gain.value = 0.3;
      const wet = ctx.createGain(); wet.gain.value = 0.35;
      const damp = ctx.createBiquadFilter(); damp.type = 'lowpass'; damp.frequency.value = 2200;
      musicBus.connect(master); musicBus.connect(delay); delay.connect(damp); damp.connect(fb); fb.connect(delay); damp.connect(wet); wet.connect(master);
      this.sceneNodes.push(musicBus, delay, fb, wet, damp);

      // Lapisan lingkungan.
      const bed = ctx.createGain(); bed.connect(master); this.sceneNodes.push(bed);
      const loopNoise = (type: BiquadFilterType, freq: number, q: number, gain: number): void => {
        const src = ctx.createBufferSource(); src.buffer = this.noise(ctx); src.loop = true;
        const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
        const g = ctx.createGain(); g.gain.value = gain;
        src.connect(f); f.connect(g); g.connect(bed); src.start();
        this.sceneSrc.push(src); this.sceneNodes.push(f, g);
      };
      if (target === 'rain') { loopNoise('bandpass', 2600, 0.5, 0.2); loopNoise('lowpass', 380, 0.7, 0.18); }
      else if (target === 'day') { loopNoise('lowpass', 420, 0.7, 0.11); }
      else { loopNoise('lowpass', 300, 0.7, 0.08); }

      // Pola nada: Cmaj7 – Am7 – Fmaj7 – G6 (malam: Am7 – Fmaj7 – Cmaj7 – Em7, lebih pelan).
      const NOTE = (n: number): number => 440 * Math.pow(2, (n - 69) / 12);
      const prog = target === 'night'
        ? [[57, 60, 64, 67], [53, 57, 60, 64], [48, 55, 59, 64], [52, 55, 59, 62]]
        : [[48, 55, 59, 64], [57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 64]];
      const pent = target === 'night' ? [69, 72, 74, 76, 79] : [72, 74, 76, 79, 81];
      const beat = target === 'night' ? 0.95 : target === 'rain' ? 0.9 : 0.78;
      const mood = target;
      let next = ctx.currentTime + 0.4, bar = 0, step = 0, seed = 7;
      const rnd = (): number => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      const note = (when: number, midi: number, vel: number, dur: number): void => {
        const o1 = ctx.createOscillator(); const o2 = ctx.createOscillator();
        const g = ctx.createGain(); const lp = ctx.createBiquadFilter();
        o1.type = 'triangle'; o2.type = 'sine';
        o1.frequency.value = NOTE(midi); o2.frequency.value = NOTE(midi) * 2;
        lp.type = 'lowpass'; lp.frequency.value = 1900;
        g.gain.setValueAtTime(0.0001, when);
        g.gain.linearRampToValueAtTime(vel, when + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0008, when + dur);
        o1.connect(lp); o2.connect(lp); lp.connect(g); g.connect(musicBus);
        o1.start(when); o2.start(when); o1.stop(when + dur + 0.05); o2.stop(when + dur + 0.05);
      };
      const chirp = (when: number): void => {
        const o = ctx.createOscillator(); const g = ctx.createGain();
        o.type = 'sine';
        const f0 = 2600 + rnd() * 1500;
        o.frequency.setValueAtTime(f0, when); o.frequency.exponentialRampToValueAtTime(f0 * 1.35, when + 0.07); o.frequency.exponentialRampToValueAtTime(f0 * 0.9, when + 0.16);
        g.gain.setValueAtTime(0.0001, when); g.gain.linearRampToValueAtTime(0.035, when + 0.02); g.gain.exponentialRampToValueAtTime(0.0005, when + 0.2);
        o.connect(g); g.connect(bed); o.start(when); o.stop(when + 0.25);
      };
      const cricket = (when: number): void => {
        for (let k = 0; k < 4; k++) {
          const o = ctx.createOscillator(); const g = ctx.createGain();
          o.type = 'sine'; o.frequency.value = 4300;
          const t0 = when + k * 0.085;
          g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(0.012, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0005, t0 + 0.07);
          o.connect(g); g.connect(bed); o.start(t0); o.stop(t0 + 0.08);
        }
      };
      const baksoTing = (when: number): void => {
        for (const [k, f] of [[0, 2093], [0.14, 2349], [0.28, 2093]] as const) {
          const o = ctx.createOscillator(); const g = ctx.createGain();
          o.type = 'sine'; o.frequency.value = f;
          const t0 = when + k;
          g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(0.022, t0 + 0.008); g.gain.exponentialRampToValueAtTime(0.0004, t0 + 0.14);
          o.connect(g); g.connect(bed); o.start(t0); o.stop(t0 + 0.16);
        }
      };
      const softThunder = (when: number): void => {
        const src = ctx.createBufferSource(); src.buffer = this.noise(ctx);
        const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 110;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, when); g.gain.linearRampToValueAtTime(0.14, when + 0.35); g.gain.exponentialRampToValueAtTime(0.0005, when + 2.4);
        src.connect(f); f.connect(g); g.connect(bed); src.start(when); src.stop(when + 2.5);
      };
      const schedule = (): void => {
        while (next < ctx.currentTime + 1.6) {
          const chord = prog[bar % prog.length]!;
          const pat = [0, 1, 2, 1, 3, 2, 1, 2][step % 8]!; // arpeggio mengalir
          note(next, chord[pat]! + (pat === 3 ? 12 : 0), 0.085, beat * 1.9);
          if (step % 8 === 0) note(next, chord[0]! - 12, 0.1, beat * 6); // dasar akor
          if (step % 2 === 0 && rnd() < 0.55) note(next + beat * 0.5, pent[Math.floor(rnd() * pent.length)]!, 0.06, beat * 2.4); // melodi jarang
          if (mood === 'day' && step % 8 === 4 && rnd() < 0.35) chirp(next + rnd() * beat);
          if (mood === 'day' && step % 32 === 12 && rnd() < 0.45) baksoTing(next + 0.2);
          if (mood === 'rain' && step % 24 === 8 && rnd() < 0.35) softThunder(next);
          if (mood === 'night' && step % 4 === 0) cricket(next + rnd() * beat * 0.5);
          next += beat; step++;
          if (step % 8 === 0) bar++;
        }
      };
      schedule();
      this.sceneTimer = window.setInterval(schedule, 400);
      this.activeMood = target;
    } catch {
      this.stopAmbienceNodes();
    }
  }

  play(id: SoundId): void {
    if (this.muted) return;
    const ctx = this.context();
    if (!ctx) return;
    try {
      if (ctx.state === 'suspended') void ctx.resume();
      const now = ctx.currentTime;
      for (const s of TONES[id]) {
        const start = now + (s.delay ?? 0);
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = s.type ?? 'sine';
        osc.frequency.setValueAtTime(s.freq, start);
        gain.gain.setValueAtTime(0.13 * this.sfxVol, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + s.dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + s.dur + 0.01);
      }
    } catch {
      /* abaikan bila browser memblokir audio sebelum interaksi */
    }
  }
}
