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
  | 'petir';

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
};

export class SoundEngine {
  private muted: boolean;
  private ambienceOn: boolean;
  private desiredMood: AmbienceMood = 'off';
  private activeMood: AmbienceMood = 'off';
  private ctx: AudioContext | null = null;
  private ambGain: GainNode | null = null;
  private rainSrc: AudioBufferSourceNode | null = null;
  private padOscs: OscillatorNode[] = [];

  constructor(private readonly storage: StorageLike, private readonly prefix = 'nge-kost') {
    this.muted = this.storage.getItem(`${this.prefix}:muted`) === '1';
    this.ambienceOn = this.storage.getItem(`${this.prefix}:ambience`) === '1';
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

  getAmbienceMood(): AmbienceMood {
    return this.desiredMood;
  }

  setAmbienceMood(mood: AmbienceMood): void {
    this.desiredMood = mood;
    this.syncAmbience();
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

  private stopAmbienceNodes(): void {
    try {
      this.rainSrc?.stop();
    } catch { /* ignore */ }
    this.rainSrc?.disconnect();
    this.rainSrc = null;
    for (const o of this.padOscs) {
      try {
        o.stop();
      } catch { /* ignore */ }
      o.disconnect();
    }
    this.padOscs = [];
    this.ambGain?.disconnect();
    this.ambGain = null;
    this.activeMood = 'off';
  }

  private syncAmbience(): void {
    const target: AmbienceMood = this.muted || !this.ambienceOn ? 'off' : this.desiredMood;
    if (target === this.activeMood) return;
    this.stopAmbienceNodes();
    if (target === 'off') return;
    const ctx = this.context();
    if (!ctx) {
      this.activeMood = target;
      return;
    }
    try {
      if (ctx.state === 'suspended') void ctx.resume();
      const now = ctx.currentTime;
      const master = ctx.createGain();
      master.gain.setValueAtTime(0.0001, now);
      master.connect(ctx.destination);
      this.ambGain = master;

      if (target === 'rain') {
        const len = Math.max(1, Math.floor(ctx.sampleRate * 2));
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buf.getChannelData(0);
        // Derau deterministik ringan untuk efek suara rintik hujan lembut.
        let s = 1337;
        for (let i = 0; i < len; i++) {
          s = (s * 16807) % 2147483647;
          data[i] = (s / 1073741823.5) - 1;
        }
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1050, now);
        filter.Q.setValueAtTime(0.7, now);
        src.connect(filter);
        filter.connect(master);
        master.gain.linearRampToValueAtTime(0.025, now + 0.4);
        src.start(now);
        this.rainSrc = src;
      } else {
        const freqs = target === 'day' ? [261.63, 329.63, 392.0] : [220.0, 261.63, 329.63];
        const level = target === 'day' ? 0.008 : 0.007;
        for (const f of freqs) {
          const osc = ctx.createOscillator();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(f, now);
          osc.connect(master);
          osc.start(now);
          this.padOscs.push(osc);
        }
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        lfo.frequency.setValueAtTime(0.18, now);
        lfoGain.gain.setValueAtTime(level * 0.25, now);
        lfo.connect(lfoGain);
        lfoGain.connect(master.gain);
        master.gain.linearRampToValueAtTime(level, now + 0.5);
        lfo.start(now);
        this.padOscs.push(lfo);
      }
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
        gain.gain.setValueAtTime(0.06, start);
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
