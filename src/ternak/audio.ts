import type { SimEvent } from './engine';

let ctx: AudioContext | null = null;
let muted = false;

export function setTernakMuted(m: boolean): void {
  muted = m;
}

function ac(): AudioContext | null {
  if (muted || typeof window === 'undefined') return null;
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
      tone(660, 0.08, 'sine', 0.12, 0, 990);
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
    case 'pest_alert':
      tone(220, 0.14, 'sawtooth', 0.11, 0, 165);
      tone(220, 0.16, 'sawtooth', 0.11, 0.16, 150);
      break;
    case 'cage_tap':
      tone(260, 0.06, 'square', 0.08, 0, 190);
      break;
    case 'cage_lock':
      tone(520, 0.08, 'triangle', 0.13, 0);
      tone(780, 0.15, 'triangle', 0.13, 0.07);
      break;
    case 'process':
      tone(420, 0.08, 'sine', 0.09, 0, 540);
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
