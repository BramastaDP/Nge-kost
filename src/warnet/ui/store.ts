import { useEffect, useState } from 'preact/hooks';
import { advanceHour, startGame } from '../engine/sim';
import { normalize } from '../engine/state';
import { applyCommand, type Command } from '../engine/commands';
import type { DayReport, Fx, Result, WarnetState } from '../engine/types';
import { sound } from './audio';
import { online } from '../online';

const SAVE_KEY = 'warnet:save:v1';
const SEEN_KEY = 'warnet:seen';
const TIPS_KEY = 'warnet:tips';
const SETTINGS_KEY = 'warnet:settings';
const CLOUD_BASE_KEY = 'warnet:cloudbase';
/** Lama satu jam permainan (ms) untuk tiap kecepatan: 1x ≈ 5 menit per hari. */
export const HOUR_MS: Record<number, number> = { 1: 12_500, 2: 6_250, 4: 3_125, 8: 1_560 };
export const SPEEDS = [1, 2, 4, 8] as const;
const DAILY_KEY = 'warnet:daily';
const LEGACY_KEY = 'warnet:legacy';
const OFFLINE_MAX_HOURS = 24;

export type SheetId = string;
export interface Settings { sfx: boolean; music: boolean; notif: boolean; text: 's' | 'm' | 'l'; contrast: boolean; lite: boolean }
export interface Daily { streak: number; reward: number }
export interface CloudStatus { state: 'idle' | 'saving' | 'ok' | 'err' | 'conflict'; at: number; msg?: string }
export interface Pop { id: number; k: Fx['k']; text: string; stationId?: string }
export interface Confirm { title: string; text: string; yes: string; danger?: boolean; onYes: () => void }
export interface Welcome { hours: number; cash: number; served: number; day: number }

const SFX_FOR: Record<Fx['k'], 'coin' | 'star' | 'clean' | 'fix' | 'error'> = { coin: 'coin', tip: 'coin', star: 'star', clean: 'clean', fix: 'fix', warn: 'error' };

class Store {
  state: WarnetState | null = null;
  speed = 1;
  sheet: SheetId | null = null;
  floor: 1 | 2 = 1;
  view: 'peta' | 'dalam' = 'peta';
  tokoTab: 'dekor' | 'usaha' | 'vip' = 'dekor';
  toast: { text: string; bad: boolean } | null = null;
  report: DayReport | null = null;
  settings: Settings = { sfx: true, music: true, notif: true, text: 'm', contrast: false, lite: false };
  daily: Daily | null = null;
  ending = false;
  batteryLow = false;
  cloud: CloudStatus = { state: 'idle', at: 0 };
  private lastCloud = 0;
  private lastPing = 0;
  pops: Pop[] = [];
  confirmBox: Confirm | null = null;
  welcome: Welcome | null = null;
  version = 0;
  private subs = new Set<() => void>();
  private timer: ReturnType<typeof setInterval> | null = null;
  private acc = 0;
  private last = 0;
  private toastTimer: ReturnType<typeof setTimeout> | null = null;
  /** Mode pemeliharaan dari admin: selama aktif, game diblokir dan waktu dijeda. */
  maintenance = { active: false, message: '' };
  private lastSave = 0;
  private popId = 1;
  private lastOrders = 0;

  constructor() {
    try { const raw = window.localStorage.getItem(SETTINGS_KEY); if (raw) this.settings = { ...this.settings, ...JSON.parse(raw) }; } catch { /* abaikan */ }
    sound.set(this.settings.sfx, this.settings.music);
    online.subscribe(() => this.emit());
    if (import.meta.env.PROD) {
      void this.pullMaintenance();
      window.setInterval(() => void this.pullMaintenance(), 20_000);
      document.addEventListener('visibilitychange', () => { if (!document.hidden) void this.pullMaintenance(); });
    }
    // Hemat otomatis saat baterai tinggal sedikit.
    try {
      const nav = navigator as Navigator & { getBattery?: () => Promise<{ level: number; charging: boolean; addEventListener: (t: string, f: () => void) => void }> };
      void nav.getBattery?.().then((b) => { const f = () => { this.batteryLow = b.level <= 0.2 && !b.charging; this.emit(); }; f(); b.addEventListener('levelchange', f); b.addEventListener('chargingchange', f); });
    } catch { /* tidak didukung */ }
  }

  legacy(): { runs: number; bonus: number } {
    try { const r = (JSON.parse(window.localStorage.getItem(LEGACY_KEY) ?? '{}') as { runs?: number }).runs ?? 0; return { runs: r, bonus: Math.min(3_000_000, r * 500_000) }; } catch { return { runs: 0, bonus: 0 }; }
  }
  private recordLegacy(): void { try { window.localStorage.setItem(LEGACY_KEY, JSON.stringify({ runs: this.legacy().runs + 1 })); } catch { /* abaikan */ } }

  /** Hadiah harian: naik tiap hari berturut-turut (maks. hari ke-7). */
  private checkDaily(): void {
    try {
      const today = new Date().toLocaleDateString('en-CA');
      const y = new Date(Date.now() - 86_400_000).toLocaleDateString('en-CA');
      const rec = JSON.parse(window.localStorage.getItem(DAILY_KEY) ?? '{}') as { last?: string; streak?: number };
      if (rec.last === today) return;
      const streak = rec.last === y ? Math.min(7, (rec.streak ?? 0) + 1) : 1;
      this.daily = { streak, reward: 100_000 * streak };
    } catch { /* abaikan */ }
  }
  claimDaily(): void {
    const d = this.daily; if (!d || !this.state) return;
    applyCommand(this.state, { type: 'grant', amount: d.reward });
    try { window.localStorage.setItem(DAILY_KEY, JSON.stringify({ last: new Date().toLocaleDateString('en-CA'), streak: d.streak })); } catch { /* abaikan */ }
    this.daily = null; sound.play('claim'); this.say(`+Rp ${d.reward.toLocaleString('id-ID')} hadiah harian!`);
  }

  /** Kode simpan: salin progres untuk dipindah ke perangkat lain. */
  exportCode(): string {
    if (!this.state) return '';
    const fx = this.state.fx; this.state.fx = [];
    const json = JSON.stringify(this.state); this.state.fx = fx;
    return `WN1.${btoa(unescape(encodeURIComponent(json)))}`;
  }
  importCode(code: string): Result {
    try {
      const raw = code.trim();
      if (!raw.startsWith('WN1.')) return { ok: false, err: 'Kode tidak dikenal (harus diawali WN1.)' };
      const s = JSON.parse(decodeURIComponent(escape(atob(raw.slice(4))))) as WarnetState;
      if (!s || s.v !== 1 || !Array.isArray(s.stations) || typeof s.cash !== 'number') return { ok: false, err: 'Isi kode rusak atau bukan simpanan Nge-Warnet' };
      this.state = normalize(s); this.speed = 1; applyCommand(s, { type: 'set_speed', value: 1 }); this.pops = []; this.welcome = null; this.report = null;
      this.sheet = null; this.save(); this.start(); this.emit();
      return { ok: true };
    } catch { return { ok: false, err: 'Kode tidak bisa dibaca' }; }
  }

  /** Mengunggah simpanan ke Cloud (slot auto). Bentrok antar perangkat tidak menimpa diam-diam. */
  async cloudSave(force = false): Promise<void> {
    const s = this.state; if (!s || !online.user()) return;
    this.cloud = { state: 'saving', at: Date.now() }; this.emit();
    let base: string | null = null;
    try { base = window.localStorage.getItem(CLOUD_BASE_KEY); } catch { /* abaikan */ }
    const r = await online.upload('auto', s, base ?? undefined, force);
    if (r.ok) { try { window.localStorage.setItem(CLOUD_BASE_KEY, r.data!.updatedAt); } catch { /* abaikan */ } this.cloud = { state: 'ok', at: Date.now() }; }
    else if (r.error === 'BENTROK') this.cloud = { state: 'conflict', at: Date.now(), msg: 'Simpanan Cloud lebih baru dari perangkat lain.' };
    else this.cloud = { state: 'err', at: Date.now(), msg: r.error };
    this.lastCloud = Date.now(); this.emit();
  }

  /** Mengambil simpanan Cloud dan menjadikannya permainan aktif. */
  async cloudLoad(slot = 'auto'): Promise<Result> {
    const r = await online.download(slot);
    if (!r.ok) return { ok: false, err: r.error ?? 'Gagal memuat' };
    const list = await online.listSaves();
    const meta = list.ok ? list.data!.find((x) => x.slot === slot) : undefined;
    if (meta) { try { window.localStorage.setItem(CLOUD_BASE_KEY, meta.updatedAt); } catch { /* abaikan */ } }
    this.state = normalize(r.data!); this.speed = 1; applyCommand(this.state, { type: 'set_speed', value: 1 });
    this.pops = []; this.welcome = null; this.report = null; this.sheet = null; this.ending = false;
    this.save(); this.start(); this.emit();
    return { ok: true };
  }

  subscribe(fn: () => void): () => void { this.subs.add(fn); return () => this.subs.delete(fn); }
  private emit(): void { this.version++; for (const f of this.subs) f(); }

  hasSave(): boolean { try { return !!window.localStorage.getItem(SAVE_KEY); } catch { return false; } }
  seenGuide(): boolean { try { return !!window.localStorage.getItem(SEEN_KEY); } catch { return true; } }
  markGuide(): void { try { window.localStorage.setItem(SEEN_KEY, '1'); } catch { /* abaikan */ } }
  seenTips(): string[] { try { return JSON.parse(window.localStorage.getItem(TIPS_KEY) ?? '[]') as string[]; } catch { return []; } }
  markTip(id: string): void { try { window.localStorage.setItem(TIPS_KEY, JSON.stringify([...new Set([...this.seenTips(), id])])); } catch { /* abaikan */ } this.emit(); }

  newGame(opts?: { juragan?: string; name?: string; seed?: string }): void {
    this.state = startGame({ seed: opts?.seed ?? `W${Date.now()}`, ...opts });
    this.sheet = this.seenGuide() ? null : 'panduan';
    this.floor = 1; this.report = null; this.speed = 1; this.welcome = null; this.pops = [];
    this.state.speed = 1;
    const bonus = this.legacy().bonus; if (bonus) { this.state.cash += bonus; this.state.rp.bonus = bonus; }
    this.ending = false; this.checkDaily();
    this.save(); this.start(); this.emit();
  }

  load(): boolean {
    try {
      const raw = window.localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const { s, t } = JSON.parse(raw) as { s: WarnetState; t: number };
      if (!s || s.v !== 1) return false;
      this.state = normalize(s);
      this.speed = 1; applyCommand(s, { type: 'set_speed', value: 1 });
      const away = Math.min(OFFLINE_MAX_HOURS, Math.floor((Date.now() - t) / (HOUR_MS[1]! * 2)));
      const cash0 = s.cash; const served0 = s.stats.pelanggan; const day0 = s.day;
      for (let i = 0; i < away && !s.pendingEvent; i++) advanceHour(s);
      s.fx = [];
      this.welcome = away >= 2 ? { hours: away, cash: s.cash - cash0, served: s.stats.pelanggan - served0, day: s.day - day0 } : null;
      this.sheet = null; this.floor = 1; this.report = null; this.pops = []; this.ending = false; this.checkDaily();
      this.start(); this.emit();
      return true;
    } catch { return false; }
  }

  save(): void {
    if (!this.state) return;
    try { const fx = this.state.fx; this.state.fx = []; window.localStorage.setItem(SAVE_KEY, JSON.stringify({ s: this.state, t: Date.now() })); this.state.fx = fx; } catch { /* penyimpanan penuh */ }
    this.lastSave = Date.now();
  }
  clearSave(): void { try { window.localStorage.removeItem(SAVE_KEY); } catch { /* abaikan */ } }

  exitToStart(): void { this.save(); this.stop(); this.state = null; this.sheet = null; this.emit(); }
  resetProgress(): void { this.clearSave(); this.stop(); this.state = null; this.sheet = null; this.emit(); }

  setSetting<K extends keyof Settings>(k: K, v: Settings[K]): void {
    this.settings = { ...this.settings, [k]: v };
    try { window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings)); } catch { /* abaikan */ }
    sound.set(this.settings.sfx, this.settings.music);
    this.emit();
  }

  openSheet(id: SheetId | null): void {
    if (id) sound.play('open');
    if (id === 'kabar' && this.state) this.state.journalRead = this.state.journal[0]?.id ?? this.state.journalRead;
    this.sheet = id; this.emit();
  }
  closeEnding(): void { this.ending = false; this.emit(); }
  setFloor(f: 1 | 2): void { this.floor = f; this.emit(); }
  setView(v: 'peta' | 'dalam'): void { this.view = v; sound.play('open'); this.emit(); }
  cycleSpeed(): void {
    const i = SPEEDS.indexOf(this.speed as 1 | 2 | 4 | 8); this.speed = SPEEDS[(i + 1) % SPEEDS.length]!;
    if (this.state) applyCommand(this.state, { type: 'set_speed', value: this.speed });
    sound.play('click'); this.emit();
  }
  closeReport(): void { this.report = null; this.emit(); }
  closeWelcome(): void { this.welcome = null; this.emit(); }
  ask(c: Confirm): void { this.confirmBox = c; this.emit(); }
  answer(yes: boolean): void { const c = this.confirmBox; this.confirmBox = null; this.emit(); if (yes) c?.onYes(); }

  say(text: string, bad = false): void {
    this.toast = { text, bad };
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => { this.toast = null; this.emit(); }, 2200);
    sound.play(bad ? 'error' : 'claim');
    this.emit();
  }

  /** Memindahkan efek sesaat dari mesin ke daftar angka melayang dan mainkan suaranya. */
  private drainFx(): void {
    const s = this.state; if (!s || !s.fx.length) return;
    const played = new Set<string>();
    for (const f of s.fx.splice(0)) {
      const id = this.popId++;
      this.pops.push({ id, k: f.k, text: f.text, stationId: f.stationId });
      setTimeout(() => { this.pops = this.pops.filter((p) => p.id !== id); this.emit(); }, 1600);
      const snd = SFX_FOR[f.k];
      if (!played.has(snd)) { played.add(snd); sound.play(snd); }
    }
    if (this.pops.length > 30) this.pops.splice(0, this.pops.length - 30);
  }

  /** Menjalankan perintah pemain; gagal → toast merah. */
  act(c: Command, okText?: string): Result {
    if (!this.state) return { ok: false, err: 'Belum mulai' };
    const r = applyCommand(this.state, c);
    if (r.ok && c.type === 'claim_title' && c.id === 'legenda' && !this.state.endingSeen) { this.state.endingSeen = true; this.recordLegacy(); this.ending = true; }
    this.drainFx();
    if (!r.ok) this.say(r.err, true); else if (okText) this.say(okText);
    else { sound.play('click'); this.emit(); }
    return r;
  }

  /** Cek status pemeliharaan dari server (publik, di-cache singkat); gagal jangkau = biarkan keadaan terakhir. */
  async pullMaintenance(force = false): Promise<void> {
    if (!force && document.hidden) return;
    try {
      const r = await fetch('/api/config');
      if (!r.ok) return;
      const b = (await r.json()) as { maintenance?: { active?: boolean; message?: string } };
      const next = { active: Boolean(b.maintenance?.active), message: String(b.maintenance?.message ?? '') };
      if (next.active !== this.maintenance.active || next.message !== this.maintenance.message) { this.maintenance = next; this.emit(); }
    } catch { /* offline: abaikan */ }
  }

  /** Jeda: saat ada lembar, kejadian, laporan, atau konfirmasi terbuka. */
  get paused(): boolean { return this.maintenance.active || !!this.sheet || !!this.state?.pendingEvent || !!this.report || !!this.confirmBox || !!this.welcome || !!this.daily || this.ending; }

  frac(): number { return this.paused ? 0 : Math.min(0.99, this.acc / HOUR_MS[this.speed]!); }

  private start(): void {
    this.stop();
    this.last = Date.now(); this.acc = 0;
    this.timer = setInterval(() => this.frame(), 250);
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', this.onVis);
  }
  private stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    sound.setOccupied(0);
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
      if (s.day !== day) {
        if (s.lastReport) this.report = s.lastReport;
        if (s.news) this.say(s.news);
        this.save(); if (online.user()) void this.cloudSave(); break;
      }
      if (s.pendingEvent) { sound.play('alarm'); break; }
    }
    if (changed) {
      this.drainFx();
      if (s.orders.length > this.lastOrders && this.settings.notif) sound.play('order');
      this.lastOrders = s.orders.length;
      sound.setOccupied(s.stations.filter((x) => x.status === 'dipakai').length);
      this.emit();
    }
    if (now - this.lastSave > 15_000) this.save();
    if (online.user()) {
      if (now - this.lastCloud > 180_000) { this.lastCloud = now; void this.cloudSave(); }
      if (now - this.lastPing > 60_000) { this.lastPing = now; void online.ping(s.day); }
    }
  }
}

export const store = new Store();

export function useStore(): Store {
  const [, set] = useState(0);
  useEffect(() => store.subscribe(() => set((n) => n + 1)), []);
  return store;
}
