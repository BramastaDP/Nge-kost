import { useEffect, useState } from 'preact/hooks';
import { applyCommand, type Command } from '../engine/commands';
import { advanceDay } from '../engine/game';
import type { CommandResult } from '../engine/helpers';
import { createNewGame, type NewGameOptions } from '../engine/newGame';
import { weekday } from '../engine/calendar';
import { SaveManager, type StorageLike } from '../save';
import { LegacyStore, type LegacyArchive } from '../save/legacy';
import { COMMAND_XP } from '../data/progress';
import { t } from '../i18n';
import { formatRupiah } from '../i18n/format';
import { syncDailyRewardFromRemote } from '../systems/dailyReward';
import {
  buildSubmissionFromState,
  createOnlineClient,
  MAX_REPLAY_ACTIONS,
  type CloudSaveMeta,
  type OnlineActionResult,
  type ReplayAction,
  type ReplayLog,
} from '../online';
import { SoundEngine, triggerHaptic } from './audio';
import type { GameState } from '../engine/types';

export interface Toast {
  id: number;
  text: string;
  tone: 'pos' | 'info' | 'bad';
}

export type Speed = 0 | 1 | 2 | 4;
const TICK_MS: Record<Exclude<Speed, 0>, number> = { 1: 1000, 2: 500, 4: 200 };

function safeStorage(): StorageLike {
  try {
    const s = window.localStorage;
    s.getItem('nge-kost:probe');
    return s;
  } catch {
    const mem = new Map<string, string>();
    return {
      getItem: (k) => mem.get(k) ?? null,
      setItem: (k, v) => void mem.set(k, v),
      removeItem: (k) => void mem.delete(k),
    };
  }
}

export class GameStore {
  state: GameState | null = null;
  speed: Speed = 0;
  /** Kecepatan terakhir yang dipilih pemain; dipakai saat melanjutkan dari jeda. */
  private lastSpeed: Exclude<Speed, 0> = 1;
  /** Kejadian baru yang harus langsung dibuka layar. */
  focusEvent: string | null = null;
  private readonly storage = safeStorage();
  readonly saves = new SaveManager(this.storage);
  readonly legacy = new LegacyStore(this.storage);
  readonly audio = new SoundEngine(this.storage);
  readonly online = createOnlineClient(this.storage);
  private replayOptions: NewGameOptions | null = null;
  private replayActions: ReplayAction[] = [];
  toasts: Toast[] = [];
  private nextToastId = 1;
  private listeners = new Set<() => void>();
  private timer: number | null = null;
  /** Fase hari 0..1 (0 = 05.00). Hanya untuk tampilan, tidak memengaruhi simulasi. */
  private phaseAt = 0.12;
  private phaseStart = 0;
  cloudSyncState: 'idle' | 'syncing' | 'synced' | 'error' = 'idle';
  lastCloudSyncAt: string | null = null;
  isOnline: boolean = typeof navigator === 'undefined' ? true : navigator.onLine;
  private cloudSyncTimer: number | null = null;
  private pendingCloudSync = false;
  private lastAutoLbSubmitAt = 0;
  private lastHydratedUserId: string | null = null;
  /** True bila sesi login habis saat permainan berjalan: simpanan Cloud berhenti sampai pemain masuk lagi. */
  sessionExpired = false;
  private lastCloudPushAt = 0;

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('online:session-changed', () => {
        const u = this.online.currentUser();
        if (!u || u.isGuest) {
          this.lastHydratedUserId = null;
          if (this.state && !this.sessionExpired) {
            this.sessionExpired = true;
            this.saves.save('auto', this.state, 'auto'); // cadangan lokal selagi Cloud tak bisa dijangkau
            this.pushToast(t('toast.session_expired'), 'bad');
          }
        } else {
          void this.hydratePlayerMeta();
          if (this.sessionExpired) {
            this.sessionExpired = false;
            if (this.state) void this.syncCloud('auto');
          }
        }
        this.emit();
      });
      window.addEventListener('online', () => {
        this.isOnline = true;
        this.emit();
        if (this.state && this.pendingCloudSync) void this.syncCloud('auto');
      });
      window.addEventListener('offline', () => {
        this.isOnline = false;
        this.emit();
      });
    }
    if (typeof window !== 'undefined') {
      // Tab ditutup atau dimuat ulang: simpan cadangan lokal secara sinkron (permintaan jaringan tak dijamin selesai).
      window.addEventListener('pagehide', () => {
        if (this.state) this.saves.save('auto', this.state, 'auto');
      });
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden' && this.state) {
          void this.syncCloud('auto');
        }
      });
    }
    const u = this.online.currentUser();
    if (u && !u.isGuest) void this.hydratePlayerMeta();
  }

  async hydratePlayerMeta(): Promise<void> {
    const u = this.online.currentUser();
    if (!u || u.isGuest) return;
    if (this.lastHydratedUserId === u.id) return;
    this.lastHydratedUserId = u.id;
    const r = await this.online.fetchPlayerMeta?.();
    if (!r?.ok) this.lastHydratedUserId = null; // gagal (mis. jaringan): boleh dicoba lagi nanti
    if (r?.ok && r.data) {
      if (r.data.dailyReward) syncDailyRewardFromRemote(r.data.dailyReward);
      if (r.data.legacyArchive) this.legacy.mergeRemote(r.data.legacyArchive as Partial<LegacyArchive>);
      this.emit();
    }
  }

  async autoSubmitLeaderboard(category: 'net_worth' | 'legacy_score' = 'net_worth'): Promise<void> {
    if (!this.state || !this.isOnline) return;
    const u = this.online.currentUser();
    if (!u || u.isGuest) return;
    if (category === 'net_worth' && this.state.clock.elapsedDays < 7) return;
    const now = Date.now();
    if (category === 'net_worth' && now - this.lastAutoLbSubmitAt < 60_000) return;
    this.lastAutoLbSubmitAt = now;
    const req = buildSubmissionFromState(this.state, category, this.getReplayLog());
    const r = await this.online.submitScore(req);
    if (r.ok) {
      this.pushToast('🏆 Peringkat online diperbarui!', 'pos');
      this.emit();
    }
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  }

  private emit(): void {
    this.listeners.forEach((fn) => fn());
  }

  async syncCloud(slot = 'auto'): Promise<OnlineActionResult<CloudSaveMeta>> {
    if (!this.state) return { ok: false, error: 'err.no_game' };
    const u = this.online.currentUser();
    if (!u || u.isGuest) return { ok: false, error: 'err.auth_required' };
    this.cloudSyncState = 'syncing';
    this.lastCloudPushAt = Date.now();
    this.emit();
    const r = await this.online.uploadCloudSave(slot, this.state);
    if (r.ok) {
      this.cloudSyncState = 'synced';
      this.lastCloudSyncAt = r.data?.updatedAt ?? new Date().toISOString();
      this.pendingCloudSync = false;
    } else {
      this.cloudSyncState = 'error';
      this.pendingCloudSync = true;
    }
    this.emit();
    return r;
  }

  scheduleCloudSync(delayMs = 1200): void {
    if (typeof window === 'undefined') return;
    if (this.cloudSyncTimer !== null) window.clearTimeout(this.cloudSyncTimer);
    this.cloudSyncTimer = window.setTimeout(() => {
      this.cloudSyncTimer = null;
      void this.syncCloud('auto');
    }, delayMs);
  }

  newGame(opts: NewGameOptions): void {
    this.setSpeed(0);
    this.state = createNewGame(opts);
    this.replayOptions = { ...opts };
    this.replayActions = [];
    this.saves.save('auto', this.state, 'auto');
    this.cloudSyncState = 'idle';
    this.pendingCloudSync = false;
    this.emit();
    void this.syncCloud('auto');
  }

  loadState(s: GameState): void {
    this.setSpeed(0);
    this.state = s;
    this.replayOptions = null;
    this.replayActions = [];
    this.cloudSyncState = 'synced';
    this.pendingCloudSync = false;
    this.emit();
  }

  quit(): void {
    if (this.cloudSyncTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.cloudSyncTimer);
      this.cloudSyncTimer = null;
    }
    const snap = this.state;
    const u = this.online.currentUser();
    if (snap && u && !u.isGuest) {
      void this.online.uploadCloudSave('auto', snap);
    }
    this.setSpeed(0);
    this.audio.setAmbienceMood('off');
    this.state = null;
    this.replayOptions = null;
    this.replayActions = [];
    this.cloudSyncState = 'idle';
    this.pendingCloudSync = false;
    this.sessionExpired = false;
    this.emit();
  }

  notifyOnline(): void {
    this.emit();
  }

  getReplayLog(): ReplayLog | undefined {
    if (!this.state || !this.replayOptions) return undefined;
    return {
      options: { ...this.replayOptions },
      targetDays: this.state.clock.elapsedDays,
      actions: [...this.replayActions],
    };
  }

  /**
   * Dipanggil setelah state berubah di luar `dispatch` (mis. hadiah absen harian dari server). Log aksi tidak lagi bisa
   * memutar ulang kejadian ini, jadi verifikasi replay dimatikan; skor tetap bisa dikirim tanpa label "terverifikasi".
   */
  invalidateReplay(): void {
    this.replayOptions = null;
    this.replayActions = [];
  }

  toggleMute(): void {
    this.audio.toggleMute();
    this.emit();
  }

  toggleAmbience(): void {
    this.audio.toggleAmbience();
    this.emit();
  }

  pushToast(text: string, tone: Toast['tone'] = 'info'): void {
    const id = this.nextToastId++;
    this.toasts = [...this.toasts.slice(-3), { id, text, tone }];
    if (typeof window !== 'undefined') {
      window.setTimeout(() => {
        this.toasts = this.toasts.filter((x) => x.id !== id);
        this.emit();
      }, 1800);
    }
  }

  dispatch(cmd: Command): CommandResult {
    if (!this.state) return { ok: false, error: 'err.no_game' };
    const beforeCash = this.state.finance.cash;
    const r = applyCommand(this.state, cmd);
    const delta = this.state.finance.cash - beforeCash;
    if (!r.ok) {
      this.audio.play('error');
      triggerHaptic('warn');
      if (r.error) this.pushToast(t(r.error), 'bad');
    } else {
      if (this.replayOptions && this.replayActions.length < MAX_REPLAY_ACTIONS && cmd.type !== 'read_message' && cmd.type !== 'read_all') {
        this.replayActions.push({ day: this.state.clock.elapsedDays, cmd: { ...cmd } });
      }
      if (cmd.type === 'collect' || cmd.type === 'collect_all' || cmd.type === 'claim_mission' || cmd.type === 'claim_monthly_mission') {
        this.audio.play('coin');
        triggerHaptic('coin');
      } else if (cmd.type === 'negotiate_rent') {
        if (cmd.approach === 'coffee') {
          this.audio.play('tingting');
          triggerHaptic('tap');
        } else if (cmd.approach === 'gembok') {
          this.audio.play('gembok');
          triggerHaptic('warn');
        } else {
          this.audio.play('toktok');
          triggerHaptic('tap');
        }
      } else if (cmd.type === 'retire_kost' || cmd.type === 'add_floor' || cmd.type === 'unlock_district') {
        this.audio.play('win');
        triggerHaptic('success');
      } else if (cmd.type === 'add_room' || cmd.type === 'rename_kost' || cmd.type === 'set_sign') {
        this.audio.play('level');
        triggerHaptic('tap');
      } else if (cmd.type !== 'read_message' && cmd.type !== 'read_all') {
        this.audio.play('click');
        triggerHaptic('tap');
      }

      if ((cmd.type === 'collect' || cmd.type === 'collect_all' || cmd.type === 'claim_mission' || cmd.type === 'claim_monthly_mission') && delta > 0) {
        this.pushToast(`+${formatRupiah(delta)}`, 'pos');
      } else if (cmd.type === 'clean_room') {
        this.pushToast(t('toast.cleaned'), 'info');
      } else if (cmd.type === 'repair_room') {
        this.pushToast(t('toast.repaired'), 'info');
      } else if (cmd.type === 'buy_upgrade' || cmd.type === 'build_common') {
        this.pushToast(t('toast.built'), 'pos');
      } else if (cmd.type === 'add_room') {
        this.pushToast(t('toast.room_added'), 'pos');
      } else if (cmd.type === 'add_floor') {
        this.pushToast(t('toast.floor_added'), 'pos');
      } else if (cmd.type === 'unlock_district') {
        this.pushToast(t('toast.north_unlocked'), 'pos');
      } else if (cmd.type === 'refill_supply') {
        this.pushToast(t('toast.supply_refilled'), 'info');
      } else if (cmd.type === 'train_staff') {
        this.pushToast(t('toast.staff_trained'), 'pos');
      } else if (cmd.type === 'pay_thr') {
        this.pushToast(t('toast.thr_paid'), 'pos');
      } else if (COMMAND_XP[cmd.type]) {
        this.pushToast(`+${COMMAND_XP[cmd.type]} XP`, 'info');
      }
    }
    this.emit();
    return r;
  }

  retire(): CommandResult {
    const r = this.dispatch({ type: 'retire_kost' });
    if (r.ok && this.state?.legacy.record) {
      this.legacy.record(this.state.legacy.record, this.state);
      this.saves.save('auto', this.state, 'auto');
      this.emit();
      void this.online.savePlayerMeta?.({ legacyArchive: this.legacy.load() });
      void this.syncCloud('auto');
      void this.autoSubmitLeaderboard('legacy_score');
    }
    return r;
  }

  /**
   * Lompat manual `days` hari (tombol ⏭ dan ⏩). Bila waktu sedang berjalan, jadwal pengatur waktu disinkronkan ulang
   * supaya pergantian hari berikutnya tetap selaras dengan jam di layar (jam di-reset ke pagi setelah lompat).
   */
  step(days: number, untilMonday = false): void {
    this.advance(days, untilMonday);
    if (this.speed !== 0) this.setSpeed(this.speed);
  }

  /** Jeda atau lanjutkan; lanjut memakai kecepatan terakhir yang dipilih (bukan selalu 1×). */
  togglePause(): void {
    this.setSpeed(this.speed === 0 ? this.lastSpeed : 0);
  }

  /** Majukan `days` hari; berhenti kalau ada kejadian atau calon penghuni baru. */
  private advance(days: number, untilMonday = false): void {
    const s = this.state;
    if (!s) return;
    this.phaseAt = 0;
    this.phaseStart = performance.now();
    for (let i = 0; i < days; i++) {
      const out = advanceDay(s);
      if (s.clock.date.d === 1) {
        this.saves.save('auto', s, 'auto');
        this.scheduleCloudSync(800);
        void this.autoSubmitLeaderboard('net_worth');
      } else if (s.clock.elapsedDays % 7 === 0) {
        // Simpan berkala tiap pekan: lokal selalu, Cloud dibatasi maksimal sekali per 45 detik nyata (aman di kecepatan 4×).
        this.saves.save('auto', s, 'auto');
        if (Date.now() - this.lastCloudPushAt > 45_000 && !this.sessionExpired) void this.syncCloud('auto');
      }
      if (out.some((m) => m.textKey === 'msg.challenge_won')) {
        this.audio.play('win');
        triggerHaptic('success');
      } else if (out.some((m) => m.textKey.startsWith('msg.level_up') || m.textKey === 'msg.achievement_unlocked')) {
        this.audio.play('level');
        triggerHaptic('success');
      }
      const ev = out.find((m) => m.kind === 'event');
      if (ev?.ref) {
        this.focusEvent = ev.ref.id;
        this.audio.play('event');
        triggerHaptic('alert');
      } else if (out.some((m) => m.kind === 'prospect')) {
        this.audio.play('notify');
        triggerHaptic('tap');
      }
      if (ev || out.some((m) => m.kind === 'prospect')) {
        this.setSpeed(0);
        break;
      }
      if (untilMonday && weekday(s.clock.date) === 1) break;
    }
    this.emit();
  }

  /** Hanya untuk pengembangan: paksa jam tampilan (0-24). */
  debugHour(h: number): void {
    this.phaseAt = (((h - 5) % 24) + 24) % 24 / 24;
    this.emit();
  }

  /** Fase hari saat ini; bergerak mulus selagi waktu berjalan. */
  phase(): number {
    if (this.speed === 0) return this.phaseAt;
    const elapsed = (performance.now() - this.phaseStart) / TICK_MS[this.speed];
    return Math.min(0.999, this.phaseAt + elapsed);
  }

  setSpeed(sp: Speed): void {
    this.phaseAt = this.phase();
    this.phaseStart = performance.now();
    this.speed = sp;
    if (sp !== 0) this.lastSpeed = sp;
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      window.clearTimeout(this.timer);
    }
    this.timer = null;
    if (sp !== 0 && this.state) {
      // Tick pertama menunggu sisa hari ini supaya jam tampilan sinkron dengan pergantian hari.
      const remaining = Math.max(50, (1 - this.phaseAt) * TICK_MS[sp]);
      this.timer = window.setTimeout(() => {
        this.advance(1);
        if (this.speed === sp) this.timer = window.setInterval(() => this.advance(1), TICK_MS[sp]);
      }, remaining);
    }
    this.emit();
  }
}

export const store = new GameStore();

export function useStore(): GameStore {
  const [, set] = useState(0);
  useEffect(() => store.subscribe(() => set((n) => n + 1)), []);
  return store;
}
