import { useEffect, useState } from 'preact/hooks';
import { advanceHour } from '../engine/sim';
import { newGame } from '../engine/state';
import { applyCommand, type Command } from '../engine/commands';
import type { DayReport, Result, WarnetState } from '../engine/types';

const SAVE_KEY = 'warnet:save:v1';
const SEEN_KEY = 'warnet:seen';
const SETTINGS_KEY = 'warnet:settings';
/** Lama satu jam permainan (ms) untuk tiap kecepatan: 1x ≈ 5 menit per hari. */
export const HOUR_MS: Record<number, number> = { 1: 12_500, 2: 6_250, 4: 3_125 };
export const SPEEDS = [1, 2, 4] as const;
const OFFLINE_MAX_HOURS = 24;

export type SheetId = string; // 'upgrade' | 'kantin' | 'tarif' | 'op' | 'toko' | 'vip' | 'misi' | 'laporan' | 'review' | 'profil' | 'rank' | 'setting' | 'panduan' | 'cctv' | 'turnamen' | `bilik:${string}`

export interface Settings { sfx: boolean; music: boolean; notif: boolean }

class Store {
  state: WarnetState | null = null;
  speed = 1;
  sheet: SheetId | null = null;
  floor: 1 | 2 = 1;
  toast: { text: string; bad: boolean } | null = null;
  report: DayReport | null = null;
  settings: Settings = { sfx: true, music: true, notif: true };
  version = 0;
  private subs = new Set<() => void>();
  private timer: ReturnType<typeof setInterval> | null = null;
  private acc = 0;
  private last = 0;
  private toastTimer: ReturnType<typeof setTimeout> | null = null;
  private lastSave = 0;

  constructor() {
    try { const raw = window.localStorage.getItem(SETTINGS_KEY); if (raw) this.settings = { ...this.settings, ...JSON.parse(raw) }; } catch { /* abaikan */ }
  }

  subscribe(fn: () => void): () => void { this.subs.add(fn); return () => this.subs.delete(fn); }
  private emit(): void { this.version++; for (const f of this.subs) f(); }

  hasSave(): boolean { try { return !!window.localStorage.getItem(SAVE_KEY); } catch { return false; } }
  seenGuide(): boolean { try { return !!window.localStorage.getItem(SEEN_KEY); } catch { return true; } }
  markGuide(): void { try { window.localStorage.setItem(SEEN_KEY, '1'); } catch { /* abaikan */ } }

  newGame(opts?: { juragan?: string; name?: string; seed?: string }): void {
    this.state = newGame({ seed: opts?.seed ?? `W${Date.now()}`, ...opts });
    this.sheet = this.seenGuide() ? null : 'panduan';
    this.floor = 1; this.report = null; this.speed = 1;
    this.save(); this.start(); this.emit();
  }

  load(): boolean {
    try {
      const raw = window.localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const { s, t } = JSON.parse(raw) as { s: WarnetState; t: number };
      if (!s || s.v !== 1) return false;
      this.state = s;
      // Kejar waktu saat ditinggal (maks. 24 jam permainan), tanpa campur tangan pemain.
      const away = Math.min(OFFLINE_MAX_HOURS, Math.floor((Date.now() - t) / (HOUR_MS[1]! * 2)));
      for (let i = 0; i < away && !s.pendingEvent; i++) advanceHour(s);
      this.sheet = null; this.floor = 1; this.report = null;
      this.start(); this.emit();
      return true;
    } catch { return false; }
  }

  save(): void {
    if (!this.state) return;
    try { window.localStorage.setItem(SAVE_KEY, JSON.stringify({ s: this.state, t: Date.now() })); } catch { /* penyimpanan penuh */ }
    this.lastSave = Date.now();
  }
  clearSave(): void { try { window.localStorage.removeItem(SAVE_KEY); } catch { /* abaikan */ } }

  exitToStart(): void { this.save(); this.stop(); this.state = null; this.sheet = null; this.emit(); }
  resetProgress(): void { this.clearSave(); this.stop(); this.state = null; this.sheet = null; this.emit(); }

  setSetting(k: keyof Settings, v: boolean): void {
    this.settings = { ...this.settings, [k]: v };
    try { window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings)); } catch { /* abaikan */ }
    this.emit();
  }

  openSheet(id: SheetId | null): void { this.sheet = id; this.emit(); }
  setFloor(f: 1 | 2): void { this.floor = f; this.emit(); }
  cycleSpeed(): void { const i = SPEEDS.indexOf(this.speed as 1 | 2 | 4); this.speed = SPEEDS[(i + 1) % SPEEDS.length]!; this.emit(); }
  closeReport(): void { this.report = null; this.emit(); }

  say(text: string, bad = false): void {
    this.toast = { text, bad };
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => { this.toast = null; this.emit(); }, 2200);
    this.emit();
  }

  /** Menjalankan perintah pemain; gagal → toast merah. */
  act(c: Command, okText?: string): Result {
    if (!this.state) return { ok: false, err: 'Belum mulai' };
    const r = applyCommand(this.state, c);
    if (!r.ok) this.say(r.err, true); else if (okText) this.say(okText);
    else this.emit();
    return r;
  }

  /** Bagian jam yang sudah berjalan (0..1) untuk menampilkan menit. */
  frac(): number { return this.paused ? 0 : Math.min(0.99, this.acc / HOUR_MS[this.speed]!); }

  get paused(): boolean { return !!this.sheet || !!this.state?.pendingEvent || !!this.report; }

  private start(): void {
    this.stop();
    this.last = Date.now(); this.acc = 0;
    this.timer = setInterval(() => this.frame(), 250);
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', this.onVis);
  }
  private stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', this.onVis);
  }
  private onVis = (): void => { if (document.hidden) this.save(); else this.last = Date.now(); };

  private frame(): void {
    const now = Date.now(); const dt = Math.min(1000, now - this.last); this.last = now;
    const s = this.state; if (!s) return;
    if (document.hidden || this.paused) { if (now - this.lastSave > 15_000) this.save(); return; }
    this.acc += dt;
    const step = HOUR_MS[this.speed]!;
    let changed = false;
    while (this.acc >= step) {
      this.acc -= step;
      const day = s.day;
      advanceHour(s); changed = true;
      if (s.day !== day && s.lastReport) { this.report = s.lastReport; this.save(); break; }
      if (s.pendingEvent) break;
    }
    if (changed) this.emit();
    if (now - this.lastSave > 15_000) this.save();
  }
}

export const store = new Store();

export function useStore(): Store {
  const [, set] = useState(0);
  useEffect(() => store.subscribe(() => set((n) => n + 1)), []);
  return store;
}
