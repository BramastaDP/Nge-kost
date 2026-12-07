import { fetchGameConfig, NO_MAINTENANCE, redeemPromoCode, sendPresence, type AdminGift, type Announcement, type MaintenanceInfo, type RedeemReward } from '../online/telemetry';
import { awayReport, awayWorthShowing, snapshotAway, type AwayReport } from '../systems/awaySummary';
import { getLiveEvent, setLiveEvent, type LiveEventConfig } from '../online/liveEvent';
import { useEffect, useState } from 'preact/hooks';
import { installAnalytics, track } from '../online/analytics';
import { ENGINE_REV } from '../engine/rev';
import { applyCommand, type Command } from '../engine/commands';
import type { GrantPayload } from '../systems/grant';
import { advanceDay } from '../engine/game';
import { allRooms, type CommandResult } from '../engine/helpers';
import { netWorth } from '../systems/invest';
import { createNewGame, type NewGameOptions } from '../engine/newGame';
import { weekday } from '../engine/calendar';
import { SaveManager, SLOTS, type StorageLike } from '../save';
import { COMMAND_XP, levelOf } from '../data/progress';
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
import type { CityId, GameState } from '../engine/types';
import { hasWorld, setActiveWorld } from '../data/world';

export interface Toast {
  id: number;
  text: string;
  tone: 'pos' | 'info' | 'bad';
}

/** Kecepatan waktu; waktu tidak bisa dijeda oleh pemain. */
export type Speed = 1 | 2 | 8;
export const SPEEDS: readonly Speed[] = [1, 2, 8];
/**
 * Milidetik nyata per hari permainan. Waktu normal (1×): satu hari = 1 menit nyata (satu bulan = 30 menit, satu tahun ≈ 6 jam).
 * 2× = 30 detik per hari, 8× = 7,5 detik.
 */
export const TICK_MS: Record<Speed, number> = { 1: 60_000, 2: 30_000, 8: 7_500 };
/** Kemajuan saat pemain pergi lebih lambat dari bermain aktif: 5 menit nyata = 1 hari permainan, paling banyak 14 hari. */
export const OFFLINE_DAY_MS = 5 * 60 * 1000;
export const OFFLINE_CAP_DAYS = 14;
const LAST_SEEN_KEY = 'nge-kost:lastSeen';

/** Berapa hari permainan yang berlalu selama pemain pergi `awayMs` milidetik (0 bila belum sehari). */
export function offlineDays(awayMs: number): number {
  if (!Number.isFinite(awayMs) || awayMs <= 0) return 0;
  return Math.min(OFFLINE_CAP_DAYS, Math.floor(awayMs / OFFLINE_DAY_MS));
}

/** Permainan baru/dimuat mulai pukul 07.00 pagi (tanggal berganti pukul 00.00). */
const DAY_START_PHASE = 7 / 24;
/** Satu menit permainan dalam milidetik nyata pada 1× (1 menit nyata per hari ÷ 1440 menit). */
export const GAME_MINUTE_MS = 60_000 / 1440;

/**
 * Satu-satunya alasan waktu berhenti otomatis: tab/aplikasi tidak terlihat (agar permainan tidak jalan sendiri di latar belakang).
 * Membuka panel atau pesan, atau datangnya kejadian dan calon penghuni, TIDAK menghentikan waktu.
 */
export type HoldReason = 'hidden' | 'modal' | 'maintenance';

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

const LB_LAST_KEY = 'nge-kost:lb:last';
type LbAuto = { state: 'idle' | 'sending' | 'ok' | 'skip' | 'err'; at: number; score?: number; msg?: string };
function loadLbLast(): LbAuto {
  try {
    const v = JSON.parse(window.localStorage.getItem(LB_LAST_KEY) ?? 'null') as { at?: number; score?: number } | null;
    if (v && typeof v.at === 'number') return { state: 'ok', at: v.at, score: v.score };
  } catch { /* penyimpanan tak tersedia */ }
  return { state: 'idle', at: 0 };
}
function saveLbLast(v: { at: number; score?: number }): void {
  try { window.localStorage.setItem(LB_LAST_KEY, JSON.stringify({ at: v.at, score: v.score })); } catch { /* abaikan */ }
}

export class GameStore {
  state: GameState | null = null;
  /** Kecepatan yang dipilih pemain (1× atau 2×). Waktu selalu berjalan kecuali sedang ditahan (lihat `holds`). */
  speed: Speed = 1;
  private readonly holds = new Set<HoldReason>();
  /** Waktu nyata (ms) saat tab disembunyikan; dasar menghitung kemajuan saat pemain pergi. */
  private hiddenAt: number | null = null;
  /** Kejadian baru yang harus langsung dibuka layar. */
  focusEvent: string | null = null;
  private readonly storage = safeStorage();
  readonly saves = new SaveManager(this.storage);
  readonly audio = new SoundEngine(this.storage);
  readonly online = createOnlineClient(this.storage);
  toasts: Toast[] = [];
  private nextToastId = 1;
  private listeners = new Set<() => void>();
  private timer: number | null = null;
  /** Fase hari 0..1 (0 = 05.00). Hanya untuk tampilan, tidak memengaruhi simulasi. */
  private phaseAt = DAY_START_PHASE;
  private phaseStart = 0;
  cloudSyncState: 'idle' | 'syncing' | 'synced' | 'error' = 'idle';
  lastCloudSyncAt: string | null = null;
  isOnline: boolean = typeof navigator === 'undefined' ? true : navigator.onLine;
  /** Pengumuman dari admin (di-cache server ±20 dtk); tampil sebagai bilah di atas layar. */
  announcements: Announcement[] = [];
  /** Event Global LiveOps dari admin (Bonus Sewa, Bonus XP, Diskon Bangun). */
  liveEvent: LiveEventConfig = getLiveEvent();
  /** Mode pemeliharaan dari admin: selama aktif, game diblokir dan waktu ditahan; setelah mati, pemain bisa lanjut. */
  maintenance: MaintenanceInfo = NO_MAINTENANCE;
  /** URL halaman dukungan Saweria dari server (/api/config). */
  saweriaUrl = 'https://saweria.co/BramBakwan';
  private pendingGifts: AdminGift[] = [];
  private cloudSyncTimer: number | null = null;
  private pendingCloudSync = false;
  private lastAutoLbSubmitAt = 0;
  /** Status kirim skor otomatis (ditampilkan di tab Peringkat). */
  lbAuto: { state: 'idle' | 'sending' | 'ok' | 'skip' | 'err'; at: number; score?: number; msg?: string } = loadLbLast();
  private lastHydratedUserId: string | null = null;
  /** True bila sesi login habis saat permainan berjalan: simpanan Cloud berhenti sampai pemain masuk lagi. */
  sessionExpired = false;
  private lastCloudPushAt = 0;
  private autosaveTimer: number | null = null;
  /** `updatedAt` simpanan Cloud yang terakhir dibaca/ditulis perangkat ini, per slot (untuk mendeteksi bentrok antar perangkat). */
  private cloudBase: Record<string, string | null> = {};
  /** Simpanan Cloud berubah dari perangkat lain: menunggu pilihan pemain. */
  cloudConflict: CloudSaveMeta | null = null;
  /** Pemain memilih menunda: modal disembunyikan tetapi simpanan Cloud tetap dihentikan. */
  cloudConflictDismissed = false;
  private conflictSlot = 'auto';

  private telemetryOn = false;

  /** Ambil pengumuman, Event LiveOps, dan status pemeliharaan dari server (juga dipanggil tombol "Cek lagi"). */
  async pullConfig(force = false): Promise<void> {
    if (!this.isOnline) return;
    if (!force && document.visibilityState === 'hidden') return;
    const { announcements, liveEvent, maintenance, saweriaUrl } = await fetchGameConfig();
    if (maintenance === null) return; // server tak terjangkau: biarkan keadaan terakhir
    const nextEv = setLiveEvent(liveEvent);
    let changed = false;
    if (saweriaUrl && saweriaUrl !== this.saweriaUrl) {
      this.saweriaUrl = saweriaUrl;
      changed = true;
    }
    if (JSON.stringify(announcements) !== JSON.stringify(this.announcements)) {
      const prevIds = new Set(this.announcements.map((a) => a.id));
      const hasNew = announcements.some((a) => !prevIds.has(a.id));
      this.announcements = announcements;
      changed = true;
      if (hasNew && this.state) this.audio.play('tingting');
    }
    if (JSON.stringify(nextEv) !== JSON.stringify(this.liveEvent)) {
      this.liveEvent = nextEv;
      changed = true;
    }
    if (maintenance.active !== this.maintenance.active || maintenance.message !== this.maintenance.message) {
      this.maintenance = maintenance;
      changed = true;
    }
    // Tahan waktu selama pemeliharaan (idempotent; pemain tidak kehilangan hari) dan lepas begitu selesai.
    if (this.state) { if (maintenance.active) this.hold('maintenance'); else this.release('maintenance'); }
    if (changed) this.emit();
  }

  /** Catat perintah ke log replay; bila log penuh, verifikasi dimatikan (daripada kirim rekaman yang tak lengkap). */
  private logReplay(cmd: Command): void {
    const rp = this.state?.replay;
    if (!this.state || !rp) return;
    if (rp.actions.length >= MAX_REPLAY_ACTIONS) { this.state.replay = null; return; }
    rp.actions.push({ day: this.state.clock.elapsedDays, cmd: { ...cmd } });
  }

  /**
   * Terapkan hadiah luar-mesin (absen, hadiah admin, redeem, bonus kunjungan) sebagai perintah `grant` yang ikut direkam,
   * sehingga skor tetap bisa diverifikasi server (yang mencocokkannya dengan catatan resmi).
   */
  grantReward(g: Omit<GrantPayload, 'rep' | 'bless' | 'clearLoans'> & Partial<Pick<GrantPayload, 'rep' | 'diamonds' | 'bless' | 'clearLoans'>>): boolean {
    const st = this.state;
    if (!st) return false;
    const cmd: Command = { type: 'grant', source: g.source, ref: g.ref, cash: Math.max(0, Math.round(g.cash)), xp: Math.max(0, Math.round(g.xp)), rep: g.rep ?? 0, diamonds: Math.max(0, Math.round(g.diamonds ?? 0)), bless: !!g.bless, clearLoans: !!g.clearLoans };
    const r = applyCommand(st, cmd);
    if (!r.ok) return false;
    this.logReplay(cmd);
    return true;
  }

  /** Terapkan hadiah real-time dari Admin / Saweria (atau Kode Redeem / bonus kunjungan) ke state aktif tanpa bentrok save. */
  private applyRewardPayload(reward: { source: GrantPayload['source']; ref: string; cash?: number; xp?: number; diamonds?: number; bless?: boolean; clear_loans?: boolean; message?: string; label?: string }): void {
    const st = this.state;
    if (!st) return;
    const cash = Math.max(0, Math.round(Number(reward.cash) || 0));
    const xp = Math.max(0, Math.round(Number(reward.xp) || 0));
    const diamonds = Math.max(0, Math.round(Number(reward.diamonds) || 0));
    if (!this.grantReward({ source: reward.source, ref: reward.ref, cash, xp, diamonds, bless: !!reward.bless, clearLoans: !!reward.clear_loans })) return;
    const parts: string[] = [];
    if (diamonds > 0) parts.push(`+💎 ${diamonds} Berlian`);
    if (cash > 0) parts.push(`+${formatRupiah(cash)}`);
    if (xp > 0) parts.push(`+${xp} XP`);
    if (reward.bless) parts.push('✨ Berkah 100%');
    if (reward.clear_loans) parts.push('💳 Utang Lunas');
    const summary = parts.join(' · ');
    const inboxText = reward.message?.trim() || (summary ? `${reward.label ?? 'Hadiah dari Admin'}: ${summary}` : '');
    if (inboxText) {
      st.inbox.push({
        id: `adm_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        date: { ...st.clock.date },
        from: '👑 Admin Nge-Kost',
        kind: 'info',
        textKey: 'msg.admin',
        params: { text: inboxText },
        read: false,
      });
    }
    this.saves.save('auto', st, 'auto');
    this.audio.play(diamonds > 0 ? 'diamond' : cash > 0 ? 'coin' : 'level');
    triggerHaptic('success');
    this.pushToast(`🎁 ${reward.label ?? 'Hadiah Admin'}${summary ? `: ${summary}` : ''}`, 'pos');
    this.emit();
    this.scheduleCloudSync(800);
  }

  private flushPendingGifts(): void {
    if (!this.state || this.pendingGifts.length === 0) return;
    const queue = this.pendingGifts.splice(0, this.pendingGifts.length);
    for (const g of queue) this.applyRewardPayload({ ...g, source: 'gift', ref: g.id, label: 'Hadiah Live Admin' });
  }

  /** Hadiah kunjungan harian ke kost pemain lain (maks 3×/hari, terverifikasi server). */
  grantVisitBonus(cash: number, xp: number, kostName: string): void {
    track('visit', undefined, { day: this.state?.clock.elapsedDays ?? 0 });
    this.applyRewardPayload({
      source: 'visit',
      ref: `${kostName}@${Date.now().toString(36)}`,
      cash,
      xp,
      message: `Bonus silaturahmi berkunjung ke ${kostName}! (+${formatRupiah(cash)} & +${xp} XP)`,
      label: 'Bonus Kunjungan',
    });
  }

  /** Tukar kode voucher / redeem dari Admin secara online. */
  async claimRedeemCode(rawCode: string): Promise<{ ok: boolean; reward?: RedeemReward; error?: string }> {
    const code = rawCode.trim().toUpperCase();
    if (code.length < 3) return { ok: false, error: 'Masukkan minimal 3 karakter kode.' };
    const u = (await this.online.ensureValidSession?.()) ?? this.online.currentUser();
    if (!u || u.isGuest || !u.accessToken) return { ok: false, error: 'Silakan masuk akun online terlebih dahulu.' };
    const r = await redeemPromoCode(u.accessToken, code);
    if (r.ok && r.reward) {
      const msg = r.reward.note
        ? `Kode ${r.reward.code} berhasil ditukar! (${r.reward.note})`
        : `Kode voucher ${r.reward.code} berhasil ditukar!`;
      track('redeem', { code: r.reward.code }, { day: this.state?.clock.elapsedDays ?? 0 });
      this.applyRewardPayload({
        source: 'redeem',
        ref: r.reward.code,
        cash: r.reward.cash,
        xp: r.reward.xp,
        diamonds: r.reward.diamonds ?? 0,
        bless: r.reward.bless,
        message: msg,
        label: `Kode ${r.reward.code}`,
      });
    }
    return r;
  }

  /** Cek manual hadiah/berlian masuk dari server (mis. sesaat setelah dukungan Saweria). */
  async checkPendingGifts(): Promise<{ ok: boolean; count: number; diamonds: number; error?: string }> {
    const u = (await this.online.ensureValidSession?.()) ?? this.online.currentUser();
    if (!u || u.isGuest || !u.accessToken) {
      return { ok: false, count: 0, diamonds: 0, error: 'Masuk akun online dulu untuk mengecek kiriman Berlian.' };
    }
    const res = await sendPresence(u.accessToken, this.state?.clock.elapsedDays ?? 0, Boolean(this.state));
    if (!res.ok) return { ok: false, count: 0, diamonds: 0, error: 'Gagal menghubungi server. Coba lagi sebentar.' };
    const gifts = res.gifts ?? [];
    let totalDiamonds = 0;
    if (gifts.length > 0) {
      for (const g of gifts) {
        totalDiamonds += Number(g.diamonds) || 0;
        if (this.state) {
          this.applyRewardPayload({ ...g, source: 'gift', ref: g.id, label: (g.diamonds ?? 0) > 0 && !g.cash ? 'Berlian Saweria / Admin' : 'Hadiah Live Admin' });
        } else {
          this.pendingGifts.push(g);
        }
      }
    }
    return { ok: true, count: gifts.length, diamonds: totalDiamonds };
  }

  /** Kirim denyut kehadiran ke server (memastikan token segar dulu agar tak diam-diam gagal 401). */
  private pingPresence(force = false): void {
    if (!this.telemetryOn || !this.isOnline || typeof document === 'undefined') return;
    if (!force && document.visibilityState === 'hidden') return;
    void (async () => {
      const u = (await this.online.ensureValidSession?.()) ?? this.online.currentUser();
      if (u && !u.isGuest && u.accessToken) {
        const res = await sendPresence(u.accessToken, this.state?.clock.elapsedDays ?? 0, Boolean(this.state));
        if (res.banned) {
          // Akun diblokir admin: simpan lokal terakhir, keluar dari akun, beri tahu pemain.
          if (this.state) this.saves.save('auto', this.state, 'auto');
          await this.online.signOut();
          this.pushToast(t('toast.banned'), 'bad');
          return;
        }
        if (res.gifts && res.gifts.length > 0) {
          if (this.state) {
            for (const g of res.gifts) this.applyRewardPayload({ ...g, source: 'gift', ref: g.id, label: 'Hadiah Live Admin' });
          } else {
            this.pendingGifts.push(...res.gifts);
          }
        }
      }
    })();
  }

  /** Mulai denyut kehadiran (tiap 45 detik saat pemain masuk) dan ambil pengumuman + event LiveOps live (tiap 20 detik). */
  private startTelemetry(): void {
    installAnalytics(async () => {
      const u = (await this.online.ensureValidSession?.()) ?? this.online.currentUser();
      return u && !u.isGuest && u.accessToken ? u.accessToken : null;
    });
    this.telemetryOn = true;
    const pull = (): Promise<void> => this.pullConfig();
    void pull();
    this.pingPresence(true);
    window.setInterval(() => this.pingPresence(false), 90_000);
    window.setInterval(() => void pull(), 60_000);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        this.pingPresence(true);
        void pull();
      }
    });
  }

  constructor() {
    if (typeof window !== 'undefined' && typeof document !== 'undefined' && !(window as { __NK_NO_TELEMETRY?: boolean }).__NK_NO_TELEMETRY && import.meta.env?.PROD) this.startTelemetry();
    if (typeof window !== 'undefined') {
      window.addEventListener('online:session-changed', () => {
        const u = this.online.currentUser();
        if (!u || u.isGuest) {
          this.lastHydratedUserId = null;
          if (this.state && !this.sessionExpired) {
            this.sessionExpired = true;
            this.saves.save('auto', this.state, 'auto'); // cadangan lokal selagi Cloud tak bisa dijangkau
            this.pushToast(t('toast.session_expired'), 'bad');
          } else if (!this.state) {
            // Keluar dari Lobby: bersihkan cache save lokal agar tidak bocor ke akun lain di perangkat sama.
            for (const sl of SLOTS) this.saves.delete(sl);
          }
        } else {
          if (this.lastHydratedUserId && this.lastHydratedUserId !== u.id && !this.state) {
            for (const sl of SLOTS) this.saves.delete(sl);
          }
          void this.hydratePlayerMeta();
          this.pingPresence(true);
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
        this.markSeen();
        if (this.state) this.saves.save('auto', this.state, 'auto');
      });
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') {
          this.hiddenAt = Date.now();
          this.markSeen();
          this.hold('hidden');
          if (this.state) { void this.syncCloud('auto'); void this.autoSubmitLeaderboard('net_worth', { quiet: true }); }
        } else {
          const away = this.hiddenAt === null ? 0 : Date.now() - this.hiddenAt;
          this.hiddenAt = null;
          this.release('hidden');
          this.catchUp(away);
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
      this.emit();
    }
  }

  /**
   * Mengirim skor ke peringkat secara otomatis (tiap awal bulan, tiap pekan, saat aplikasi ditinggalkan,
   * dan saat naik level). Dibatasi: minimal 2 menit nyata antar kiriman dan hanya bila skor berubah berarti.
   * `force` (tombol "Perbarui sekarang") melewati pembatasan itu.
   */
  async autoSubmitLeaderboard(category: 'net_worth' = 'net_worth', opts: { force?: boolean; quiet?: boolean } = {}): Promise<void> {
    if (!this.state || !this.isOnline) return;
    const u = this.online.currentUser();
    if (!u || u.isGuest) return;
    if (category === 'net_worth' && this.state.clock.elapsedDays < 7) return;
    const now = Date.now();
    if (!opts.force && category === 'net_worth' && now - this.lastAutoLbSubmitAt < 120_000) return;
    const score = category === 'net_worth' ? Math.round(netWorth(this.state)) : this.lbAuto.score ?? 0;
    const last = this.lbAuto.score;
    if (!opts.force && category === 'net_worth' && last !== undefined && Math.abs(score - last) < Math.max(100_000, Math.abs(last) * 0.01)) {
      this.lbAuto = { ...this.lbAuto, state: 'skip' };
      return;
    }
    this.lastAutoLbSubmitAt = now;
    this.lbAuto = { ...this.lbAuto, state: 'sending', at: now };
    this.emit();
    const req = buildSubmissionFromState(this.state, category, this.getReplayLog());
    const r = await this.online.submitScore(req);
    if (r.ok) {
      this.lbAuto = { state: 'ok', at: Date.now(), score: r.data?.score ?? score };
      saveLbLast(this.lbAuto);
      if (!opts.quiet) this.pushToast('🏆 Peringkat online diperbarui!', 'pos');
    } else {
      this.lbAuto = { state: 'err', at: Date.now(), score: last, msg: r.error };
    }
    this.emit();
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  }

  /** Permintaan pindah tampilan dari lembar (mis. "Lihat di peta"); dibaca GameScreen. */
  wantView: 'dunia' | 'dalam' | null = null;
  /** Peta kota yang sedang ditampilkan (Jakarta = kost sendiri; kota lain = kota cabang). */
  mapCity: CityId = 'jakarta';
  /** Ringkasan "selamat datang kembali" yang menunggu dibaca pemain. */
  away: AwayReport | null = null;
  showMap(cityId?: CityId): void {
    if (cityId && cityId !== this.mapCity && hasWorld(cityId)) { setActiveWorld(cityId); this.mapCity = cityId; }
    this.wantView = 'dunia';
    this.emit();
  }
  /** Pindah peta kota (tanpa pindah tampilan). */
  setMapCity(cityId: CityId): void {
    if (cityId === this.mapCity || !hasWorld(cityId)) return;
    setActiveWorld(cityId);
    this.mapCity = cityId;
    this.emit();
  }
  private resetMapCity(): void { this.mapCity = 'jakarta'; setActiveWorld('jakarta'); }

  /** Naik tiap kali keadaan permainan berubah; dipakai peta untuk menggambar ulang hanya saat perlu (bukan tiap detak jam). */
  ver = 0;

  private emit(): void {
    this.ver++;
    this.listeners.forEach((fn) => fn());
  }

  async syncCloud(slot = 'auto', force = false): Promise<OnlineActionResult<CloudSaveMeta>> {
    if (!this.state) return { ok: false, error: 'err.no_game' };
    const u = this.online.currentUser();
    if (!u || u.isGuest) return { ok: false, error: 'err.auth_required' };
    if (this.cloudConflict && !force) return { ok: false, error: 'err.cloud_conflict', data: this.cloudConflict };
    this.cloudSyncState = 'syncing';
    this.lastCloudPushAt = Date.now();
    this.emit();
    const r = await this.online.uploadCloudSave(slot, this.state, { force, base: this.cloudBase[slot] ?? null });
    if (r.ok) {
      this.cloudSyncState = 'synced';
      this.lastCloudSyncAt = r.data?.updatedAt ?? new Date().toISOString();
      this.cloudBase[slot] = r.data?.updatedAt ?? null;
      this.cloudConflict = null;
      this.pendingCloudSync = false;
    } else if (r.error === 'err.cloud_conflict' && r.data) {
      // Jangan menimpa kemajuan perangkat lain: berhenti menyimpan ke Cloud sampai pemain memilih.
      this.cloudConflict = r.data;
      this.cloudConflictDismissed = false;
      this.conflictSlot = slot;
      this.cloudSyncState = 'error';
      this.pendingCloudSync = false;
    } else {
      this.cloudSyncState = 'error';
      this.pendingCloudSync = true;
    }
    this.emit();
    return r;
  }

  /**
   * Selesaikan bentrok simpanan Cloud: 'cloud' memuat simpanan dari perangkat lain (kemajuan di sini dibuang),
   * 'local' menimpa Cloud dengan kemajuan di perangkat ini, 'later' menunda (Cloud tetap tidak disimpan).
   */
  async resolveConflict(choice: 'cloud' | 'local' | 'later'): Promise<void> {
    const conflict = this.cloudConflict;
    if (!conflict || choice === 'later') return;
    const slot = this.conflictSlot;
    if (choice === 'local') { await this.syncCloud(slot, true); return; }
    const r = await this.online.downloadCloudSave(slot);
    if (r.ok && r.data) this.loadState(r.data, { slot, updatedAt: conflict.updatedAt });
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
    this.stopClock();
    this.resetMapCity();
    this.state = createNewGame(opts);
    this.state.replay = { rev: ENGINE_REV, options: { ...opts }, actions: [] };
    this.saves.save('auto', this.state, 'auto');
    this.cloudSyncState = 'idle';
    this.pendingCloudSync = false;
    this.startClock();
    this.emit();
    this.flushPendingGifts();
    this.pingPresence(true);
    if (this.maintenance.active) this.hold('maintenance');
    void this.syncCloud('auto', true); // pemain sudah mengonfirmasi menimpa simpanan lama
  }

  /** `from` = slot Cloud asal dan `updatedAt`-nya, supaya unggahan berikutnya bisa mendeteksi bentrok. */
  loadState(s: GameState, from?: { slot: string; updatedAt: string }): void {
    this.stopClock();
    if (from) this.cloudBase[from.slot] = from.updatedAt;
    this.cloudConflict = null;
    this.resetMapCity();
    this.state = s; // log replay (bila ada) ikut tersimpan di dalam state
    this.cloudSyncState = 'synced';
    this.pendingCloudSync = false;
    this.startClock();
    this.emit();
    this.flushPendingGifts();
    this.pingPresence(true);
    if (this.maintenance.active) this.hold('maintenance');
    if (!from) this.catchUp(this.awaySinceLastSeen(s)); // lanjut dari simpanan lokal: hitung waktu selama pemain pergi
  }

  /** Catat waktu nyata dan hari permainan terakhir yang dilihat pemain (untuk kemajuan saat game ditutup). */
  private markSeen(): void {
    const s = this.state;
    if (!s) return;
    try { this.storage.setItem(LAST_SEEN_KEY, JSON.stringify({ seed: s.meta.seed, day: s.clock.elapsedDays, at: Date.now() })); } catch { /* tak tersedia */ }
  }

  /** Lama (ms) pemain pergi, hanya bila simpanan ini persis yang terakhir dilihat (seed dan hari sama). */
  private awaySinceLastSeen(s: GameState): number {
    try {
      const raw = this.storage.getItem(LAST_SEEN_KEY);
      if (!raw) return 0;
      const v = JSON.parse(raw) as { seed?: string; day?: number; at?: number };
      if (v.seed !== s.meta.seed || v.day !== s.clock.elapsedDays || typeof v.at !== 'number') return 0;
      return Date.now() - v.at;
    } catch { return 0; }
  }

  /**
   * Majukan permainan selama pemain pergi (tab disembunyikan atau game ditutup), memakai mesin harian yang sama sehingga
   * replay tetap sah. Kabar yang lewat batas waktunya sudah ditangani aturan kedaluwarsa; hasilnya diringkas satu toast.
   */
  catchUp(awayMs: number): number {
    const s = this.state;
    if (!s) return 0;
    const days = offlineDays(awayMs);
    if (days < 1) return 0;
    const cash0 = s.finance.cash;
    const snap = snapshotAway(s);
    if (getLiveEvent().active) this.invalidateReplay();
    for (let i = 0; i < days; i++) advanceDay(s);
    this.phaseAt = DAY_START_PHASE;
    this.phaseStart = performance.now();
    this.saves.save('auto', s, 'auto');
    this.markSeen();
    this.reschedule();
    const report = awayReport(snap, s, days);
    if (awayWorthShowing(report)) this.away = report;
    else this.pushToast(t('toast.offline', { days, delta: s.finance.cash - cash0 }), 'info');
    this.emit();
    return days;
  }

  dismissAway(): void {
    if (!this.away) return;
    this.away = null;
    this.emit();
  }

  quit(): void {
    this.markSeen();
    if (this.cloudSyncTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.cloudSyncTimer);
      this.cloudSyncTimer = null;
    }
    const snap = this.state;
    const u = this.online.currentUser();
    if (snap && u && !u.isGuest && !this.cloudConflict) {
      void this.online.uploadCloudSave('auto', snap, { base: this.cloudBase['auto'] ?? null });
    }
    this.stopClock();
    this.audio.setAmbienceMood('off');
    this.state = null;
    this.resetMapCity();
    this.cloudSyncState = 'idle';
    this.pendingCloudSync = false;
    this.sessionExpired = false;
    this.emit();
  }

  notifyOnline(): void {
    this.emit();
  }

  getReplayLog(): ReplayLog | undefined {
    const rp = this.state?.replay;
    if (!this.state || !rp) return undefined;
    if (rp.rev !== ENGINE_REV) return undefined; // dibuat dengan mesin lain (game sudah diperbarui): kirim tanpa label verifikasi
    return {
      rev: rp.rev,
      options: { ...(rp.options as NewGameOptions) },
      targetDays: this.state.clock.elapsedDays,
      actions: [...(rp.actions as ReplayAction[])],
    };
  }

  /**
   * Mematikan verifikasi replay untuk permainan ini (mis. selama Event LiveOps yang mengubah angka sewa/XP). Skor tetap
   * bisa dikirim, hanya tanpa label "terverifikasi".
   */
  invalidateReplay(): void {
    if (this.state) this.state.replay = null;
  }

  toggleMute(): void {
    this.audio.toggleMute();
    this.emit();
  }

  toggleAmbience(): void {
    this.audio.toggleAmbience();
    this.emit();
  }

  setVolume(kind: 'sfx' | 'amb', v: number): void {
    if (kind === 'sfx') this.audio.setSfxVolume(v); else this.audio.setAmbienceVolume(v);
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
    const watch = cmd.type === 'buy_upgrade' || cmd.type === 'build_common' || cmd.type === 'upgrade_building';
    const rentsBefore = watch ? new Map(allRooms(this.state).map((x) => [x.id, x.rent])) : null;
    if (getLiveEvent().active) this.invalidateReplay(); // hasil event tak bisa diputar ulang server
    const r = applyCommand(this.state, cmd);
    if (r.ok && rentsBefore) {
      const up = allRooms(this.state).filter((x) => x.rent > (rentsBefore.get(x.id) ?? x.rent));
      if (up.length === 1) this.pushToast(t('toast.reprice_one', { room: up[0]!.name, to: up[0]!.rent }), 'pos');
      else if (up.length > 1) this.pushToast(t('toast.reprice_n', { n: up.length }), 'pos');
    }
    const delta = this.state.finance.cash - beforeCash;
    if (!r.ok) {
      this.audio.play('error');
      triggerHaptic('warn');
      if (r.error) this.pushToast(t(r.error), 'bad');
    } else {
      if (cmd.type !== 'read_message' && cmd.type !== 'read_all' && cmd.type !== 'clear_done_messages') this.logReplay(cmd);
      const seedKey = this.state.meta.seed;
      if (cmd.type === 'open_branch') track('branch_open', { city: cmd.cityId }, { day: this.state.clock.elapsedDays, once: `${seedKey}:branch_open` });
      if (cmd.type === 'branch_accept') track('pondok_accept', undefined, { day: this.state.clock.elapsedDays, once: `${seedKey}:pondok_accept` });
      if (cmd.type === 'branch_activity') track('pondok_activity', { a: cmd.activity }, { day: this.state.clock.elapsedDays });
      if (cmd.type === 'claim_city_moment') track('moment_claim', undefined, { day: this.state.clock.elapsedDays });
      if (cmd.type === 'accept_prospect') track('first_rent', undefined, { day: this.state.clock.elapsedDays, once: `${this.state.meta.seed}:first_rent` });
      if (cmd.type === 'collect' || cmd.type === 'collect_all' || cmd.type === 'claim_mission' || cmd.type === 'claim_daily_mission' || cmd.type === 'branch_accept' || cmd.type === 'claim_monthly_mission' || cmd.type === 'claim_weekly_mission' || cmd.type === 'claim_seasonal_mission') {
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
      } else if (cmd.type === 'redeem_diamond' || cmd.type === 'claim_city_moment') {
        this.audio.play('diamond');
        triggerHaptic('success');
      } else if (cmd.type === 'add_floor' || cmd.type === 'unlock_district' || cmd.type === 'open_branch') {
        this.audio.play('win');
        triggerHaptic('success');
      } else if (cmd.type === 'add_room' || cmd.type === 'rename_kost' || cmd.type === 'set_sign') {
        this.audio.play('level');
        triggerHaptic('tap');
      } else if (cmd.type !== 'read_message' && cmd.type !== 'read_all' && cmd.type !== 'clear_done_messages') {
        this.audio.play('click');
        triggerHaptic('tap');
      }

      if ((cmd.type === 'collect' || cmd.type === 'collect_all' || cmd.type === 'claim_mission' || cmd.type === 'claim_monthly_mission' || cmd.type === 'claim_weekly_mission' || cmd.type === 'claim_seasonal_mission') && delta > 0) {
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
      } else if (cmd.type === 'open_branch') {
        this.pushToast(t('toast.branch_opened'), 'pos');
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

  /**
   * Majukan `days` hari sekaligus (dipakai pengembangan dan uji; tak ada tombolnya di layar). Jadwal pengatur waktu
   * disinkronkan ulang supaya pergantian hari berikutnya tetap selaras dengan jam di layar.
   */
  step(days: number, untilMonday = false): void {
    this.advance(days, untilMonday);
    if (this.running) this.reschedule();
  }

  /** Waktu sedang berjalan: ada permainan dan tidak ada yang menahannya. */
  get running(): boolean {
    return this.state !== null && this.holds.size === 0;
  }

  /** Waktu sedang ditahan (panel terbuka, menunggu keputusan, atau tab tersembunyi). */
  get held(): boolean {
    return this.state !== null && this.holds.size > 0;
  }

  hold(reason: HoldReason): void {
    if (this.holds.has(reason)) return;
    this.freezePhase();
    this.holds.add(reason);
    this.reschedule();
    this.emit();
  }

  release(reason: HoldReason): void {
    if (!this.holds.has(reason)) return;
    this.freezePhase();
    this.holds.delete(reason);
    this.reschedule();
    this.emit();
  }

  /** Majukan `days` hari; berhenti kalau ada kejadian atau calon penghuni baru. */
  private advance(days: number, untilMonday = false): void {
    const s = this.state;
    if (!s) return;
    this.phaseAt = 0;
    this.phaseStart = performance.now();
    for (let i = 0; i < days; i++) {
      if (getLiveEvent().active) this.invalidateReplay();
      const out = advanceDay(s);
      if (s.clock.elapsedDays > 0 && s.clock.elapsedDays % 7 === 0) this.pushToast(t('toast.weekly_ready'), 'info');
      if (s.clock.date.d === 1) {
        this.saves.save('auto', s, 'auto');
        this.scheduleCloudSync(800);
        void this.autoSubmitLeaderboard('net_worth');
      } else if (s.clock.elapsedDays % 7 === 0) {
        // Simpan berkala tiap pekan: lokal selalu, Cloud dibatasi maksimal sekali per 45 detik nyata.
        this.saves.save('auto', s, 'auto');
        void this.autoSubmitLeaderboard('net_worth', { quiet: true });
        if (Date.now() - this.lastCloudPushAt > 45_000 && !this.sessionExpired) void this.syncCloud('auto');
      }
      if (out.some((m) => m.textKey.startsWith('msg.level_up'))) {
        void this.autoSubmitLeaderboard('net_worth', { quiet: true });
        track('level_up', { lv: levelOf(s.progress.xp) }, { day: s.clock.elapsedDays });
      }
      for (const [d, name] of [[7, 'day_7'], [30, 'day_30'], [100, 'day_100'], [365, 'day_365']] as const) {
        if (s.clock.elapsedDays === d) track(name, undefined, { day: d, once: `${s.meta.seed}:${name}` });
      }
      if (out.some((m) => m.textKey.startsWith('msg.level_up') || m.textKey === 'msg.achievement_unlocked')) {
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
      if (ev || out.some((m) => m.kind === 'prospect')) break; // lompat banyak hari berhenti di kabar baru; waktu berjalan tidak ikut berhenti
      if (untilMonday && weekday(s.clock.date) === 1) break;
    }
    this.emit();
  }

  /** Hanya untuk pengembangan: paksa jam tampilan (0-24). */
  debugHour(h: number): void {
    this.phaseAt = (((h % 24) + 24) % 24) / 24;
    this.emit();
  }

  /** Fase hari saat ini; bergerak mulus selagi waktu berjalan. */
  phase(): number {
    if (!this.running) return this.phaseAt;
    const elapsed = (performance.now() - this.phaseStart) / TICK_MS[this.speed];
    return Math.min(0.999, this.phaseAt + elapsed);
  }

  /** Pilih kecepatan (1×, 2×, atau 8×). Tidak melanjutkan waktu yang sedang ditahan. */
  setSpeed(sp: Speed): void {
    if (sp === this.speed) return;
    this.freezePhase();
    this.speed = sp;
    this.reschedule();
    this.emit();
  }

  /** Simpan fase jam saat ini sebagai titik awal baru (sebelum kecepatan/penahanan berubah). */
  private freezePhase(): void {
    this.phaseAt = this.phase();
    this.phaseStart = performance.now();
  }

  private startClock(): void {
    this.phaseAt = DAY_START_PHASE;
    this.phaseStart = performance.now();
    this.reschedule();
    // Satu hari permainan 1 menit nyata, jadi simpan berdasarkan waktu nyata: lokal tiap menit, Cloud tiap 3 menit.
    if (typeof window !== 'undefined') {
      if (this.autosaveTimer !== null) window.clearInterval(this.autosaveTimer);
      this.autosaveTimer = window.setInterval(() => this.autoPersist(), 60_000);
    }
  }

  private autoPersist(): void {
    if (!this.state) return;
    this.saves.save('auto', this.state, 'auto');
    this.markSeen();
    if (Date.now() - this.lastCloudPushAt > 180_000 && !this.sessionExpired && this.isOnline && !this.cloudConflict) {
      const u = this.online.currentUser();
      if (u && !u.isGuest) void this.syncCloud('auto');
    }
  }

  private stopClock(): void {
    this.clearTimers();
    if (this.autosaveTimer !== null && typeof window !== 'undefined') { window.clearInterval(this.autosaveTimer); this.autosaveTimer = null; }
    this.holds.clear();
  }

  private clearTimers(): void {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      window.clearTimeout(this.timer);
    }
    this.timer = null;
  }

  /**
   * Pasang ulang pengatur waktu sesuai keadaan sekarang (kecepatan, penahanan, ada permainan atau tidak).
   * Tick pertama menunggu sisa hari ini supaya jam di layar sinkron dengan pergantian hari.
   */
  private reschedule(): void {
    if (typeof window === 'undefined') return;
    this.clearTimers();
    if (!this.running) { this.phaseStart = performance.now(); return; }
    this.phaseStart = performance.now();
    const sp = this.speed;
    const remaining = Math.max(50, (1 - this.phaseAt) * TICK_MS[sp]);
    this.timer = window.setTimeout(() => {
      this.advance(1);
      if (this.running && this.speed === sp) this.timer = window.setInterval(() => this.advance(1), TICK_MS[sp]);
    }, remaining);
  }
}

export const store = new GameStore();

export function useStore(): GameStore {
  const [, set] = useState(0);
  useEffect(() => store.subscribe(() => set((n) => n + 1)), []);
  return store;
}
