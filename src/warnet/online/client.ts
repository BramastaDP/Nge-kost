/**
 * Klien online Nge-Warnet (akun, Cloud Save, peringkat). Ditulis mandiri (tanpa impor kode Nge-Kost).
 * Sesi login disimpan di kunci yang sama dengan Nge-Kost agar satu akun berlaku untuk kedua game.
 */
import type { WarnetState } from '../engine/types';
import { replayOf } from '../engine/replay';

export const APP_VERSION = 'w1.0';
const SESSION_KEY = 'nge-kost:supabase:session';
export const RANK_SCOPE = 'warnet:all';
export const RANK_CATEGORY = 'challenge';

export interface WUser { id: string; username: string; email: string | null; accessToken: string; refreshToken?: string; expiresAt?: number }
export interface Result<T = void> { ok: boolean; error?: string; data?: T }
export interface RankRow { userId: string; username: string; name: string; score: number; day: number; verified: boolean; updatedAt: string }
export interface CloudMeta { slot: string; name: string; day: number; cash: number; updatedAt: string }

interface Cfg { url: string; anon: string; api: string }

const NET = 'Tidak bisa terhubung. Periksa internetmu.';

export class WarnetOnline {
  private cfg: Cfg | null;
  private listeners = new Set<() => void>();
  restoring = false;
  private refreshing: Promise<WUser | null> | null = null;

  constructor(private readonly storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>, cfg?: Cfg | null) {
    if (cfg !== undefined) this.cfg = cfg;
    else {
      const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};
      const url = env.VITE_SUPABASE_URL?.trim(); const anon = env.VITE_SUPABASE_ANON_KEY?.trim();
      this.cfg = url && anon ? { url: url.replace(/\/$/, ''), anon, api: env.VITE_API_BASE?.trim() || '/api' } : null;
    }
  }

  get configured(): boolean { return !!this.cfg; }
  subscribe(fn: () => void): () => void { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  private notify(): void { for (const f of this.listeners) f(); }

  user(): WUser | null {
    try {
      const raw = this.storage.getItem(SESSION_KEY); if (!raw) return null;
      const u = (JSON.parse(raw) as { user?: { id: string; username: string; email: string | null; isGuest?: boolean; accessToken?: string; refreshToken?: string; expiresAt?: number } }).user;
      if (!u || u.isGuest || !u.accessToken) return null;
      return { id: u.id, username: u.username, email: u.email ?? null, accessToken: u.accessToken, refreshToken: u.refreshToken, expiresAt: u.expiresAt };
    } catch { return null; }
  }
  private setUser(u: WUser | null): void {
    try {
      if (!u) this.storage.removeItem(SESSION_KEY);
      else {
        // Pertahankan bidang lain milik Nge-Kost (mis. kota) bila sesi sudah ada.
        let prev: Record<string, unknown> = {};
        try { prev = (JSON.parse(this.storage.getItem(SESSION_KEY) ?? '{}') as { user?: Record<string, unknown> }).user ?? {}; } catch { /* abaikan */ }
        this.storage.setItem(SESSION_KEY, JSON.stringify({ user: { cityId: 'bandung', ...prev, ...u, isGuest: false } }));
      }
    } catch { /* abaikan */ }
    this.notify();
  }

  private headers(token?: string): Record<string, string> {
    return { 'Content-Type': 'application/json', apikey: this.cfg!.anon, ...(token ? { Authorization: `Bearer ${token}` } : {}) };
  }

  /** Menyelesaikan login Google (token ada di #hash saat kembali dari Supabase). */
  async handleHash(hash: string): Promise<void> {
    if (!this.cfg || !hash.includes('access_token=')) return;
    const p = new URLSearchParams(hash.replace(/^#/, ''));
    const accessToken = p.get('access_token'); if (!accessToken) return;
    this.restoring = true; this.notify();
    try {
      const ur = await fetch(`${this.cfg.url}/auth/v1/user`, { headers: this.headers(accessToken) });
      if (!ur.ok) return;
      const au = (await ur.json()) as { id?: string; email?: string; user_metadata?: { username?: string; full_name?: string; name?: string } };
      if (!au.id) return;
      const pr = await fetch(`${this.cfg.url}/rest/v1/profiles?id=eq.${encodeURIComponent(au.id)}&select=username`, { headers: this.headers(accessToken) });
      let username = pr.ok ? ((await pr.json()) as { username: string }[])[0]?.username : undefined;
      if (!username) {
        username = (au.user_metadata?.username ?? au.user_metadata?.full_name ?? au.user_metadata?.name ?? au.email?.split('@')[0] ?? 'Juragan').replace(/[^a-zA-Z0-9_]/g, '').slice(0, 20);
        if (username.length < 2) username = `Juragan_${Math.floor(1000 + Math.random() * 9000)}`;
        await fetch(`${this.cfg.url}/rest/v1/profiles`, { method: 'POST', headers: { ...this.headers(accessToken), Prefer: 'resolution=merge-duplicates' }, body: JSON.stringify({ id: au.id, username, city_id: 'bandung' }) });
      }
      const exp = p.get('expires_at'); const expIn = p.get('expires_in');
      this.setUser({ id: au.id, username, email: au.email ?? null, accessToken, refreshToken: p.get('refresh_token') ?? undefined, expiresAt: exp ? Number(exp) * 1000 : Date.now() + (expIn ? Number(expIn) : 3600) * 1000 });
      try { window.history.replaceState(null, '', window.location.pathname + window.location.search); } catch { /* abaikan */ }
    } catch { /* abaikan */ } finally { this.restoring = false; this.notify(); }
  }

  async signIn(email: string, password: string): Promise<Result<WUser>> {
    if (!this.cfg) return { ok: false, error: 'Fitur online belum dikonfigurasi di versi ini.' };
    if (!email.includes('@') || password.length < 6) return { ok: false, error: 'Email atau kata sandi tidak valid (min. 6 karakter).' };
    try {
      const r = await fetch(`${this.cfg.url}/auth/v1/token?grant_type=password`, { method: 'POST', headers: this.headers(), body: JSON.stringify({ email: email.trim().toLowerCase(), password }) });
      const b = (await r.json()) as { access_token?: string; refresh_token?: string; expires_in?: number; user?: { id: string; email?: string } };
      if (!r.ok || !b.access_token || !b.user?.id) return { ok: false, error: 'Email atau kata sandi salah.' };
      const pr = await fetch(`${this.cfg.url}/rest/v1/profiles?id=eq.${encodeURIComponent(b.user.id)}&select=username`, { headers: this.headers(b.access_token) });
      const username = (pr.ok ? ((await pr.json()) as { username: string }[])[0]?.username : undefined) ?? email.split('@')[0]!;
      const u: WUser = { id: b.user.id, username, email: b.user.email ?? email, accessToken: b.access_token, refreshToken: b.refresh_token, expiresAt: Date.now() + (b.expires_in ?? 3600) * 1000 };
      this.setUser(u); return { ok: true, data: u };
    } catch { return { ok: false, error: NET }; }
  }

  async signUp(email: string, password: string, username: string): Promise<Result<WUser>> {
    if (!this.cfg) return { ok: false, error: 'Fitur online belum dikonfigurasi di versi ini.' };
    const name = username.trim();
    if (!email.includes('@') || password.length < 6) return { ok: false, error: 'Email atau kata sandi tidak valid (min. 6 karakter).' };
    if (name.length < 2 || name.length > 24 || !/^[a-zA-Z0-9_ ]+$/.test(name)) return { ok: false, error: 'Nama juragan 2–24 huruf/angka/spasi/garis bawah.' };
    try {
      const ck = await fetch(`${this.cfg.url}/rest/v1/profiles?username=ilike.${encodeURIComponent(name.replace(/([\\%_*])/g, '\\$1'))}&select=id`, { headers: this.headers() });
      if (ck.ok && ((await ck.json()) as unknown[]).length) return { ok: false, error: 'Nama juragan sudah dipakai.' };
      const r = await fetch(`${this.cfg.url}/auth/v1/signup`, { method: 'POST', headers: this.headers(), body: JSON.stringify({ email: email.trim().toLowerCase(), password, data: { username: name, city_id: 'bandung' } }) });
      const b = (await r.json()) as { access_token?: string; refresh_token?: string; expires_in?: number; user?: { id: string; email?: string } };
      if (!r.ok || !b.user?.id) return { ok: false, error: 'Pendaftaran gagal. Email mungkin sudah terdaftar.' };
      if (!b.access_token) return { ok: false, error: 'Cek emailmu untuk konfirmasi, lalu masuk.' };
      const pf = await fetch(`${this.cfg.url}/rest/v1/profiles`, { method: 'POST', headers: { ...this.headers(b.access_token), Prefer: 'resolution=merge-duplicates' }, body: JSON.stringify({ id: b.user.id, username: name, city_id: 'bandung' }) });
      if (!pf.ok) return { ok: false, error: 'Nama juragan sudah dipakai.' };
      const u: WUser = { id: b.user.id, username: name, email: b.user.email ?? email, accessToken: b.access_token, refreshToken: b.refresh_token, expiresAt: Date.now() + (b.expires_in ?? 3600) * 1000 };
      this.setUser(u); return { ok: true, data: u };
    } catch { return { ok: false, error: NET }; }
  }

  signInGoogle(): Result {
    if (!this.cfg) return { ok: false, error: 'Fitur online belum dikonfigurasi di versi ini.' };
    window.location.href = `${this.cfg.url}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(window.location.origin + '/warnet')}`;
    return { ok: true };
  }

  async signOut(): Promise<void> { this.setUser(null); }

  /** Token yang masih berlaku (memperbarui bila hampir habis). */
  async token(): Promise<string | null> {
    const u = this.user(); if (!u || !this.cfg) return null;
    if (!(typeof u.expiresAt === 'number' && Date.now() >= u.expiresAt - 120_000)) return u.accessToken;
    if (!u.refreshToken) return u.accessToken;
    if (!this.refreshing) {
      this.refreshing = (async () => {
        try {
          const r = await fetch(`${this.cfg!.url}/auth/v1/token?grant_type=refresh_token`, { method: 'POST', headers: this.headers(), body: JSON.stringify({ refresh_token: u.refreshToken }) });
          if (r.ok) {
            const b = (await r.json()) as { access_token?: string; refresh_token?: string; expires_in?: number };
            if (b.access_token) { const nu = { ...u, accessToken: b.access_token, refreshToken: b.refresh_token ?? u.refreshToken, expiresAt: Date.now() + (b.expires_in ?? 3600) * 1000 }; this.setUser(nu); return nu; }
          } else if (r.status === 400 || r.status === 401) { this.setUser(null); return null; }
          return u;
        } catch { return u; } finally { this.refreshing = null; }
      })();
    }
    return (await this.refreshing)?.accessToken ?? null;
  }

  // ---- Cloud Save (tabel warnet_saves, lihat supabase/warnet.sql)
  async listSaves(): Promise<Result<CloudMeta[]>> {
    const t = await this.token(); if (!t || !this.cfg) return { ok: false, error: 'Masuk dulu untuk memakai Cloud Save.' };
    try {
      const r = await fetch(`${this.cfg.url}/rest/v1/warnet_saves?select=slot,name,day,cash,updated_at&order=updated_at.desc`, { headers: this.headers(t) });
      if (r.status === 404) return { ok: false, error: 'Cloud Save Nge-Warnet belum diaktifkan di server.' };
      if (!r.ok) return { ok: false, error: 'Gagal mengambil daftar simpanan.' };
      return { ok: true, data: ((await r.json()) as { slot: string; name: string; day: number; cash: number; updated_at: string }[]).map((x) => ({ slot: x.slot, name: x.name, day: x.day, cash: Number(x.cash), updatedAt: x.updated_at })) };
    } catch { return { ok: false, error: NET }; }
  }

  async upload(slot: string, s: WarnetState, base?: string | null, force = false): Promise<Result<CloudMeta>> {
    const u = this.user(); const t = await this.token();
    if (!u || !t || !this.cfg) return { ok: false, error: 'Masuk dulu untuk memakai Cloud Save.' };
    try {
      if (!force) {
        const cur = await fetch(`${this.cfg.url}/rest/v1/warnet_saves?slot=eq.${encodeURIComponent(slot)}&select=updated_at`, { headers: this.headers(t) });
        if (cur.ok) {
          const row = ((await cur.json()) as { updated_at: string }[])[0];
          if (row && base !== undefined && base !== null && row.updated_at !== base) return { ok: false, error: 'BENTROK' };
        }
      }
      const fx = s.fx; s.fx = [];
      const payload = { user_id: u.id, slot, name: s.name, day: s.day, cash: Math.round(s.cash), state_json: s, updated_at: new Date().toISOString() };
      const r = await fetch(`${this.cfg.url}/rest/v1/warnet_saves?on_conflict=user_id,slot`, { method: 'POST', headers: { ...this.headers(t), Prefer: 'resolution=merge-duplicates,return=representation' }, body: JSON.stringify(payload) });
      s.fx = fx;
      if (r.status === 404) return { ok: false, error: 'Cloud Save Nge-Warnet belum diaktifkan di server.' };
      if (!r.ok) return { ok: false, error: 'Gagal menyimpan ke Cloud.' };
      const row = ((await r.json()) as { updated_at: string }[])[0];
      return { ok: true, data: { slot, name: s.name, day: s.day, cash: Math.round(s.cash), updatedAt: row?.updated_at ?? payload.updated_at } };
    } catch { return { ok: false, error: NET }; }
  }

  async download(slot: string): Promise<Result<WarnetState>> {
    const t = await this.token(); if (!t || !this.cfg) return { ok: false, error: 'Masuk dulu untuk memakai Cloud Save.' };
    try {
      const r = await fetch(`${this.cfg.url}/rest/v1/warnet_saves?slot=eq.${encodeURIComponent(slot)}&select=state_json`, { headers: this.headers(t) });
      if (!r.ok) return { ok: false, error: 'Gagal mengunduh simpanan.' };
      const row = ((await r.json()) as { state_json: WarnetState }[])[0];
      if (!row?.state_json || row.state_json.v !== 1) return { ok: false, error: 'Simpanan tidak ditemukan atau rusak.' };
      return { ok: true, data: row.state_json };
    } catch { return { ok: false, error: NET }; }
  }

  // ---- Peringkat
  async ranking(): Promise<Result<RankRow[]>> {
    if (!this.cfg) return { ok: false, error: 'Fitur online belum dikonfigurasi di versi ini.' };
    try {
      const r = await fetch(`${this.cfg.url}/rest/v1/leaderboard_entries?category=eq.${RANK_CATEGORY}&scope_key=eq.${encodeURIComponent(RANK_SCOPE)}&select=user_id,username,kost_name,score,elapsed_days,verified,updated_at&order=score.desc&limit=50`, { headers: this.headers(this.user()?.accessToken) });
      if (!r.ok) return { ok: false, error: 'Gagal mengambil peringkat.' };
      return { ok: true, data: ((await r.json()) as { user_id: string; username: string; kost_name: string; score: number; elapsed_days: number; verified: boolean; updated_at: string }[]).map((x) => ({ userId: x.user_id, username: x.username, name: x.kost_name, score: Number(x.score), day: x.elapsed_days, verified: !!x.verified, updatedAt: x.updated_at })) };
    } catch { return { ok: false, error: NET }; }
  }

  async submit(s: WarnetState): Promise<Result<RankRow>> {
    const t = await this.token(); if (!t || !this.cfg) return { ok: false, error: 'Masuk dulu untuk ikut peringkat.' };
    const log = replayOf(s);
    if (!log) return { ok: false, error: 'Progres lama tanpa rekaman tidak bisa diverifikasi. Mulai game baru untuk ikut peringkat.' };
    try {
      const r = await fetch(`${this.cfg.api}/warnet/submit`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t}` }, body: JSON.stringify({ replay: log, claim: { score: Math.round(s.stats.totalCuan) } }) });
      const b = (await r.json().catch(() => ({}))) as { entry?: { userId: string; username: string; name: string; score: number; day: number; verified: boolean; updatedAt: string }; error?: string };
      if (!r.ok || !b.entry) return { ok: false, error: b.error ? `Ditolak server: ${b.error}` : 'Gagal mengirim skor.' };
      return { ok: true, data: b.entry };
    } catch { return { ok: false, error: NET }; }
  }

  async ping(day: number): Promise<{ ok: boolean; banned?: boolean }> {
    const t = await this.token(); if (!t || !this.cfg) return { ok: false };
    try {
      const r = await fetch(`${this.cfg.api}/presence/ping`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t}` }, body: JSON.stringify({ day, version: APP_VERSION, platform: window.innerWidth < 700 ? 'ponsel' : 'desktop' }) });
      return r.ok ? ((await r.json()) as { ok: boolean; banned?: boolean }) : { ok: false };
    } catch { return { ok: false }; }
  }
}
