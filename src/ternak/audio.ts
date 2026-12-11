import type { SimEvent } from './engine';

let ctx: AudioContext | null = null;
let muted = false;
let bgmMuted = false;
let bgmTimer: number | null = null;
let bgmStep = 0;

// Melodi pentatonik desa Nusantara ceria (C-D-E-G-A) yang ringan & menenangkan
const BGM_NOTES = [
  523.25, 0, 659.25, 783.99, 659.25, 0, 587.33, 523.25,
  440.0, 0, 523.25, 659.25, 587.33, 0, 392.0, 0,
  523.25, 587.33, 659.25, 783.99, 880.0, 0, 783.99, 659.25,
  587.33, 0, 523.25, 440.0, 523.25, 0, 0, 0,
];
const BGM_BASS = [261.63, 220.0, 196.0, 261.63];

export function setTernakMuted(m: boolean): void {
  muted = m;
  if (m) stopTernakBgm();
}

export function setTernakBgmMuted(m: boolean): void {
  bgmMuted = m;
  if (m) stopTernakBgm();
}

function ac(allowWhenSfxMuted = false): AudioContext | null {
  if ((!allowWhenSfxMuted && muted) || typeof window === 'undefined') return null;
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    try { ctx = new Ctor(); } catch { return null; }
  }
  if (ctx.state === 'suspended') { void ctx.resume().catch(() => {}); }
  return ctx;
}

function tone(freq: number, dur: number, type: OscillatorType, gainVal: number, delay = 0, slideTo?: number): void {
  const a = ac();
  if (!a) return;
  const now = a.currentTime + delay;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
  g.gain.setValueAtTime(0.0001, now);
  g.gain.linearRampToValueAtTime(gainVal, now + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  osc.connect(g);
  g.connect(a.destination);
  osc.start(now);
  osc.stop(now + dur + 0.02);
}

export function startTernakBgm(): void {
  if (muted || bgmMuted || typeof window === 'undefined' || bgmTimer !== null) return;
  const a = ac(false);
  if (!a) return;
  bgmTimer = window.setInterval(() => {
    if (muted || bgmMuted) { stopTernakBgm(); return; }
    const audio = ac(false);
    if (!audio || audio.state !== 'running') return;
    const note = BGM_NOTES[bgmStep % BGM_NOTES.length] ?? 0;
    if (note > 0) {
      tone(note, 0.2, 'triangle', 0.032, 0);
      tone(note * 2, 0.08, 'sine', 0.01, 0.01);
    }
    if (bgmStep % 8 === 0) {
      const bass = BGM_BASS[Math.floor(bgmStep / 8) % BGM_BASS.length]!;
      tone(bass, 0.36, 'sine', 0.035, 0);
    }
    bgmStep = (bgmStep + 1) % BGM_NOTES.length;
  }, 240);
}

export function stopTernakBgm(): void {
  if (bgmTimer !== null && typeof window !== 'undefined') {
    window.clearInterval(bgmTimer);
    bgmTimer = null;
  }
}

export function vibrateTernak(ms: number): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(ms);
    }
  } catch { /* abaikan */ }
}

export function playTernakSfx(kind: SimEvent['kind']): void {
  if (muted) return;
  switch (kind) {
    case 'water':
      tone(380, 0.09, 'sine', 0.1, 0, 720);
      break;
    case 'well':
      tone(440, 0.09, 'triangle', 0.12, 0);
      tone(587, 0.12, 'triangle', 0.12, 0.07);
      tone(784, 0.14, 'triangle', 0.12, 0.14);
      break;
    case 'collect':
      tone(660, 0.08, 'sine', 0.11, 0, 990);
      break;
    case 'combo':
      tone(784, 0.07, 'triangle', 0.12, 0, 1046);
      tone(1174, 0.11, 'sine', 0.11, 0.055, 1568);
      vibrateTernak(12);
      break;
    case 'coin':
      tone(880, 0.09, 'triangle', 0.13, 0);
      tone(1174, 0.14, 'triangle', 0.13, 0.07);
      tone(1568, 0.18, 'sine', 0.11, 0.14);
      break;
    case 'buy':
      tone(523, 0.08, 'triangle', 0.12, 0);
      tone(659, 0.12, 'triangle', 0.12, 0.06);
      break;
    case 'sell':
      tone(698, 0.08, 'triangle', 0.11, 0);
      tone(1046, 0.14, 'sine', 0.11, 0.07);
      break;
    case 'ayam':
      tone(760, 0.05, 'triangle', 0.055, 0, 920);
      tone(680, 0.06, 'triangle', 0.05, 0.06, 560);
      break;
    case 'bebek':
      tone(420, 0.08, 'sawtooth', 0.04, 0, 310);
      tone(440, 0.09, 'sawtooth', 0.04, 0.09, 300);
      break;
    case 'sapi':
      tone(155, 0.28, 'sawtooth', 0.045, 0, 128);
      break;
    case 'pest_alert':
      tone(220, 0.14, 'sawtooth', 0.11, 0, 165);
      tone(220, 0.16, 'sawtooth', 0.11, 0.16, 150);
      vibrateTernak(28);
      break;
    case 'cage_tap':
      tone(260, 0.06, 'square', 0.08, 0, 190);
      vibrateTernak(10);
      break;
    case 'cage_lock':
      tone(520, 0.08, 'triangle', 0.13, 0);
      tone(780, 0.15, 'triangle', 0.13, 0.07);
      vibrateTernak(24);
      break;
    case 'process':
      tone(420, 0.08, 'sine', 0.09, 0, 540);
      break;
    case 'rain':
      tone(587, 0.14, 'sine', 0.09, 0, 784);
      tone(784, 0.16, 'sine', 0.08, 0.1, 1046);
      tone(1046, 0.2, 'sine', 0.07, 0.2, 1318);
      break;
    case 'vip':
      tone(880, 0.1, 'triangle', 0.12, 0);
      tone(1046, 0.1, 'triangle', 0.12, 0.09);
      tone(1318, 0.18, 'triangle', 0.12, 0.18);
      break;
    case 'trophy':
      tone(523, 0.11, 'triangle', 0.14, 0);
      tone(659, 0.11, 'triangle', 0.14, 0.09);
      tone(784, 0.12, 'triangle', 0.14, 0.18);
      tone(1046, 0.28, 'triangle', 0.15, 0.28);
      vibrateTernak(30);
      break;
    case 'win':
      tone(523, 0.14, 'triangle', 0.15, 0);
      tone(659, 0.14, 'triangle', 0.15, 0.12);
      tone(784, 0.16, 'triangle', 0.15, 0.24);
      tone(1046, 0.35, 'triangle', 0.16, 0.38);
      break;
    case 'warn':
      tone(190, 0.11, 'square', 0.07, 0, 145);
      break;
  }
}
