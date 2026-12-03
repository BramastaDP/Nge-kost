import type { CityId, GameState } from '../engine/types';
import { parseSave, type StorageLike } from '../save';
import { netWorth } from '../systems/invest';
import { containsProfanity } from './profanity';
import type {
  LeaderboardPage,
  CloudSaveMeta,
  DailyRewardSync,
  LeaderboardCategory,
  LeaderboardEntry,
  LegacyArchiveSync,
  OnlineActionResult,
  OnlineAdapter,
  OnlineUser,
  PlayerMetaSync,
  ServerDailyClaimResult,
  SubmitScoreRequest,
  UploadOptions,
} from './types';
import { deviceId, isCloudConflict } from './device';
import { queryLeaderboardPage } from './leaderboardPage';

interface StoredSession {
  user: OnlineUser;
}

export interface SupabaseConfig {
  url: string;
  anonKey: string;
  apiBase: string;
}

export class SupabaseOnlineAdapter implements OnlineAdapter {
  readonly mode = 'supabase' as const;
  private readonly sessionKey: string;
  private readonly recoveryKey: string;
  private refreshInFlight: Promise<OnlineUser | null> | null = null;
  private restoringAuth = false;

  constructor(
    private readonly cfg: SupabaseConfig,
    private readonly storage: StorageLike,
    prefix = 'nge-kost',
  ) {
    this.sessionKey = `${prefix}:supabase:session`;
    this.recoveryKey = `${prefix}:supabase:recovery`;
    void this.initAuth();
  }

  private notifySessionChanged(): void {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('online:session-changed'));
    }
  }

  isRestoringAuth(): boolean {
    return this.restoringAuth;
  }

  private async initAuth(): Promise<void> {
    await this.handleUrlAuthHash();
    if (this.currentUser()) {
      await this.ensureValidSession();
    }
  }

  currentUser(): OnlineUser | null {
    const raw = this.storage.getItem(this.sessionKey);
    if (!raw) return null;
    try {
      return (JSON.parse(raw) as StoredSession).user ?? null;
    } catch {
      return null;
    }
  }

  hasRecoverySession(): boolean {
    return Boolean(this.storage.getItem(this.recoveryKey));
  }

  private setSession(user: OnlineUser | null): void {
    if (!user) this.storage.removeItem(this.sessionKey);
    else this.storage.setItem(this.sessionKey, JSON.stringify({ user } satisfies StoredSession));
  }

  private headers(token?: string): Record<string, string> {
    return {
      'Content-Type': 'application/json',
      apikey: this.cfg.anonKey,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  }

  private async handleUrlAuthHash(): Promise<void> {
    if (typeof window === 'undefined' || !window.location.hash) return;
    const hash = window.location.hash.replace(/^#/, '');
    const params = new URLSearchParams(hash);
    const accessToken = params.get('access_token');
    const type = params.get('type');

    if (!accessToken) return;

    if (type === 'recovery') {
      this.storage.setItem(this.recoveryKey, accessToken);
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
      this.notifySessionChanged();
      return;
    }

    this.restoringAuth = true;
    try {
      const userRes = await fetch(`${this.cfg.url}/auth/v1/user`, {
        headers: this.headers(accessToken),
      });
      if (!userRes.ok) return;
      const authUser = (await userRes.json()) as {
        id: string;
        email?: string;
        user_metadata?: { full_name?: string; username?: string; name?: string; city_id?: CityId };
      };
      if (!authUser.id) return;

      const profRes = await fetch(
        `${this.cfg.url}/rest/v1/profiles?id=eq.${encodeURIComponent(authUser.id)}&select=username,city_id`,
        { headers: this.headers(accessToken) },
      );
      const profs = profRes.ok ? ((await profRes.json()) as { username: string; city_id: CityId }[]) : [];
      let profile = profs[0];

      if (!profile) {
        let candidateName = (
          authUser.user_metadata?.username ??
          authUser.user_metadata?.full_name ??
          authUser.user_metadata?.name ??
          (authUser.email ? authUser.email.split('@')[0]! : 'Juragan')
        ).replace(/[^a-zA-Z0-9_]/g, '').slice(0, 20);

        if (candidateName.length < 2 || containsProfanity(candidateName)) {
          candidateName = `Juragan_${Math.floor(1000 + Math.random() * 9000)}`;
        }

        const cityId: CityId = authUser.user_metadata?.city_id ?? 'bandung';
        await fetch(`${this.cfg.url}/rest/v1/profiles`, {
          method: 'POST',
          headers: { ...this.headers(accessToken), Prefer: 'resolution=merge-duplicates' },
          body: JSON.stringify({ id: authUser.id, username: candidateName, city_id: cityId }),
        });
        profile = { username: candidateName, city_id: cityId };
      }

      const rawExpiresAt = params.get('expires_at');
      const rawExpiresIn = params.get('expires_in');
      const expiresAt = rawExpiresAt
        ? Number(rawExpiresAt) * 1000
        : Date.now() + (rawExpiresIn ? Number(rawExpiresIn) : 3600) * 1000;
      const refreshToken = params.get('refresh_token') ?? undefined;

      const user: OnlineUser = {
        id: authUser.id,
        username: profile.username,
        email: authUser.email ?? null,
        isGuest: false,
        cityId: profile.city_id ?? 'bandung',
        accessToken,
        refreshToken,
        expiresAt,
      };
      this.setSession(user);
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    } catch {
      /* abaikan error hash */
    } finally {
      this.restoringAuth = false;
      this.notifySessionChanged();
    }
  }

  async signUp(email: string, password: string, username: string, cityId: CityId = 'bandung'): Promise<OnlineActionResult<OnlineUser>> {
    const cleanEmail = email.trim().toLowerCase();
    const cleanUser = username.trim();
    if (!cleanEmail.includes('@') || password.length < 6) return { ok: false, error: 'err.auth_invalid' };
    if (cleanUser.length < 2 || cleanUser.length > 24) return { ok: false, error: 'err.auth_username' };
    if (containsProfanity(cleanUser)) return { ok: false, error: 'err.auth_profanity' };

    try {
      // 1. Cek ketersediaan nama juragan (unik & tidak case-sensitive)
      const checkRes = await fetch(
        `${this.cfg.url}/rest/v1/profiles?username=ilike.${encodeURIComponent(cleanUser.replace(/([\\%_*])/g, '\\$1'))}&select=id`,
        { headers: this.headers() },
      );
      if (checkRes.ok) {
        const existing = (await checkRes.json()) as { id: string }[];
        if (existing.length > 0) {
          return { ok: false, error: 'err.auth_username_taken' };
        }
      }

      // 2. Buat akun auth
      const res = await fetch(`${this.cfg.url}/auth/v1/signup`, {
        method: 'POST',
        headers: this.headers(),
        body: JSON.stringify({ email: cleanEmail, password, data: { username: cleanUser, city_id: cityId } }),
      });
      const body = (await res.json()) as {
        access_token?: string;
        refresh_token?: string;
        expires_in?: number;
        user?: { id: string; email?: string };
        msg?: string;
        error_description?: string;
      };
      if (!res.ok || !body.user?.id) {
        const detail = `${body.error_description ?? ''} ${body.msg ?? ''}`.toLowerCase();
        return { ok: false, error: /password|sandi/.test(detail) ? 'err.auth_invalid' : 'err.auth_exists' };
      }

      if (body.access_token) {
        const profSave = await fetch(`${this.cfg.url}/rest/v1/profiles`, {
          method: 'POST',
          headers: { ...this.headers(body.access_token), Prefer: 'resolution=merge-duplicates' },
          body: JSON.stringify({ id: body.user.id, username: cleanUser, city_id: cityId }),
        });
        if (!profSave.ok) {
          return { ok: false, error: 'err.auth_username_taken' };
        }
      }

      const user: OnlineUser = {
        id: body.user.id,
        username: cleanUser,
        email: cleanEmail,
        isGuest: false,
        cityId,
        accessToken: body.access_token,
        refreshToken: body.refresh_token,
        expiresAt: body.access_token ? Date.now() + (body.expires_in ?? 3600) * 1000 : undefined,
      };
      if (body.access_token) this.setSession(user);
      return { ok: true, data: user };
    } catch {
      return { ok: false, error: 'err.network' };
    }
  }

  async signIn(email: string, password: string): Promise<OnlineActionResult<OnlineUser>> {
    const cleanEmail = email.trim().toLowerCase();
    try {
      const res = await fetch(`${this.cfg.url}/auth/v1/token?grant_type=password`, {
        method: 'POST',
        headers: this.headers(),
        body: JSON.stringify({ email: cleanEmail, password }),
      });
      const body = (await res.json()) as {
        access_token?: string;
        refresh_token?: string;
        expires_in?: number;
        user?: { id: string; email?: string; user_metadata?: { username?: string; city_id?: CityId } };
      };
      if (!res.ok || !body.access_token || !body.user?.id) {
        return { ok: false, error: 'err.auth_wrong' };
      }

      const profRes = await fetch(
        `${this.cfg.url}/rest/v1/profiles?id=eq.${encodeURIComponent(body.user.id)}&select=username,city_id`,
        { headers: this.headers(body.access_token) },
      );
      const profs = profRes.ok ? ((await profRes.json()) as { username: string; city_id: CityId }[]) : [];
      const profile = profs[0];
      const user: OnlineUser = {
        id: body.user.id,
        username: profile?.username ?? body.user.user_metadata?.username ?? cleanEmail.split('@')[0]!,
        email: cleanEmail,
        isGuest: false,
        cityId: profile?.city_id ?? body.user.user_metadata?.city_id ?? 'bandung',
        accessToken: body.access_token,
        refreshToken: body.refresh_token,
        expiresAt: Date.now() + (body.expires_in ?? 3600) * 1000,
      };
      this.setSession(user);
      return { ok: true, data: user };
    } catch {
      return { ok: false, error: 'err.network' };
    }
  }

  async signInWithOAuth(provider: 'google' = 'google'): Promise<OnlineActionResult> {
    if (typeof window === 'undefined') return { ok: false, error: 'err.network' };
    const redirectUrl = window.location.origin + window.location.pathname;
    window.location.href = `${this.cfg.url}/auth/v1/authorize?provider=${provider}&redirect_to=${encodeURIComponent(redirectUrl)}`;
    return { ok: true };
  }

  async resetPassword(email: string): Promise<OnlineActionResult> {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail.includes('@')) return { ok: false, error: 'err.auth_invalid' };
    try {
      const redirectUrl = typeof window !== 'undefined' ? window.location.origin + window.location.pathname : undefined;
      const res = await fetch(`${this.cfg.url}/auth/v1/recover`, {
        method: 'POST',
        headers: this.headers(),
        body: JSON.stringify({ email: cleanEmail, ...(redirectUrl ? { redirect_to: redirectUrl } : {}) }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { msg?: string; error_description?: string };
        return { ok: false, error: body.error_description ?? body.msg ?? 'err.network' };
      }
      return { ok: true };
    } catch {
      return { ok: false, error: 'err.network' };
    }
  }

  async updatePassword(newPassword: string): Promise<OnlineActionResult> {
    if (newPassword.length < 6) return { ok: false, error: 'err.auth_invalid' };
    const token = this.storage.getItem(this.recoveryKey) || this.currentUser()?.accessToken;
    if (!token) return { ok: false, error: 'err.auth_required' };

    try {
      const res = await fetch(`${this.cfg.url}/auth/v1/user`, {
        method: 'PUT',
        headers: this.headers(token),
        body: JSON.stringify({ password: newPassword }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { msg?: string; error_description?: string };
        return { ok: false, error: body.error_description ?? body.msg ?? 'err.network' };
      }
      this.storage.removeItem(this.recoveryKey);
      return { ok: true };
    } catch {
      return { ok: false, error: 'err.network' };
    }
  }

  async signInGuest(username = 'Tamu Juragan'): Promise<OnlineActionResult<OnlineUser>> {
    const user: OnlineUser = {
      id: `guest_${Date.now().toString(36)}`,
      username: username.trim() || 'Tamu Juragan',
      email: null,
      isGuest: true,
      cityId: 'bandung',
    };
    this.setSession(user);
    return { ok: true, data: user };
  }

  async ensureValidSession(): Promise<OnlineUser | null> {
    return this.refreshSession(false);
  }

  private async refreshSession(force = false): Promise<OnlineUser | null> {
    const u = this.currentUser();
    if (!u || !u.accessToken || u.isGuest) return null;

    const expiringSoon = typeof u.expiresAt === 'number' && Date.now() >= u.expiresAt - 120_000;
    if (!force && !expiringSoon) return u;

    if (!u.refreshToken) {
      if (force) {
        this.setSession(null);
        this.notifySessionChanged();
        return null;
      }
      return u;
    }

    if (this.refreshInFlight) return this.refreshInFlight;

    this.refreshInFlight = (async () => {
      try {
        const res = await fetch(`${this.cfg.url}/auth/v1/token?grant_type=refresh_token`, {
          method: 'POST',
          headers: this.headers(),
          body: JSON.stringify({ refresh_token: u.refreshToken }),
        });
        if (res.ok) {
          const body = (await res.json()) as {
            access_token?: string;
            refresh_token?: string;
            expires_in?: number;
          };
          if (body.access_token) {
            const updated: OnlineUser = {
              ...u,
              accessToken: body.access_token,
              refreshToken: body.refresh_token ?? u.refreshToken,
              expiresAt: Date.now() + (body.expires_in ?? 3600) * 1000,
            };
            this.setSession(updated);
            this.notifySessionChanged();
            return updated;
          }
        } else if (res.status === 400 || res.status === 401) {
          this.setSession(null);
          this.notifySessionChanged();
          return null;
        }
        return u;
      } catch {
        return u;
      } finally {
        this.refreshInFlight = null;
      }
    })();

    return this.refreshInFlight;
  }

  private async fetchWithAuth(
    url: string,
    init: RequestInit = {},
    opts: { supabaseHeaders?: boolean; extraHeaders?: Record<string, string> } = {},
  ): Promise<{ res: Response; user: OnlineUser } | null> {
    const u = await this.ensureValidSession();
    if (!u || !u.accessToken) return null;

    const buildHeaders = (token: string): Record<string, string> =>
      opts.supabaseHeaders !== false
        ? { ...this.headers(token), ...opts.extraHeaders }
        : { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, ...opts.extraHeaders };

    let res = await fetch(url, { ...init, headers: buildHeaders(u.accessToken) });
    if (res.status === 401) {
      const refreshed = await this.refreshSession(true);
      if (!refreshed || !refreshed.accessToken) return null;
      res = await fetch(url, { ...init, headers: buildHeaders(refreshed.accessToken) });
      if (res.status === 401) {
        this.setSession(null);
        this.notifySessionChanged();
        return null;
      }
      return { res, user: refreshed };
    }
    return { res, user: u };
  }

  async signOut(): Promise<void> {
    const u = this.currentUser();
    if (u?.accessToken) {
      try {
        await fetch(`${this.cfg.url}/auth/v1/logout`, { method: 'POST', headers: this.headers(u.accessToken) });
      } catch { /* abaikan kesalahan jaringan saat logout */ }
    }
    this.setSession(null);
    this.notifySessionChanged();
  }

  async listCloudSaves(): Promise<OnlineActionResult<CloudSaveMeta[]>> {
    try {
      const authUser = this.currentUser();
      if (!authUser || !authUser.accessToken || authUser.isGuest) return { ok: false, error: 'err.auth_required' };
      const wrapped = await this.fetchWithAuth(
        `${this.cfg.url}/rest/v1/cloud_saves?user_id=eq.${encodeURIComponent(authUser.id)}&select=slot,kost_name,city_id,game_date,elapsed_days,net_worth,updated_at&order=updated_at.desc`,
      );
      if (!wrapped) return { ok: false, error: 'err.auth_required' };
      const { res } = wrapped;
      if (!res.ok) return { ok: false, error: 'err.network' };
      const rows = (await res.json()) as {
        slot: string;
        kost_name: string;
        city_id: CityId;
        game_date: string;
        elapsed_days: number;
        net_worth: number;
        updated_at: string;
      }[];
      return {
        ok: true,
        data: rows.map((r) => ({
          slot: r.slot,
          kostName: r.kost_name,
          cityId: r.city_id,
          gameDate: r.game_date,
          elapsedDays: r.elapsed_days,
          netWorth: Number(r.net_worth),
          updatedAt: r.updated_at,
        })),
      };
    } catch {
      return { ok: false, error: 'err.network' };
    }
  }

  /** Metadata simpanan di server untuk satu slot (tanpa mengunduh seluruh isinya), atau null bila belum ada. */
  private async remoteMeta(userId: string, slot: string): Promise<CloudSaveMeta | null> {
    const wrapped = await this.fetchWithAuth(
      `${this.cfg.url}/rest/v1/cloud_saves?user_id=eq.${encodeURIComponent(userId)}&slot=eq.${encodeURIComponent(slot)}&select=slot,kost_name,city_id,game_date,elapsed_days,net_worth,updated_at,saved_by:state_json->>savedBy`,
    );
    if (!wrapped || !wrapped.res.ok) return null;
    const rows = (await wrapped.res.json()) as { slot: string; kost_name: string; city_id: CityId; game_date: string; elapsed_days: number; net_worth: number; updated_at: string; saved_by: string | null }[];
    const r = rows[0];
    return r ? { slot: r.slot, kostName: r.kost_name, cityId: r.city_id, gameDate: r.game_date, elapsedDays: r.elapsed_days, netWorth: Number(r.net_worth), updatedAt: r.updated_at, savedBy: r.saved_by } : null;
  }

  async uploadCloudSave(slot: string, state: GameState, opts: UploadOptions = {}): Promise<OnlineActionResult<CloudSaveMeta>> {
    const u = this.currentUser();
    if (!u || !u.accessToken || u.isGuest) return { ok: false, error: 'err.auth_required' };
    const device = deviceId(this.storage);
    if (!opts.force) {
      try {
        const remote = await this.remoteMeta(u.id, slot);
        if (remote && isCloudConflict(remote, device, opts.base)) return { ok: false, error: 'err.cloud_conflict', data: remote };
      } catch { /* gagal memeriksa: lanjutkan unggah seperti biasa */ }
    }
    const d = state.clock.date;
    const gameDate = `${d.y}-${String(d.m).padStart(2, '0')}-${String(d.d).padStart(2, '0')}`;
    const nw = Math.round(netWorth(state));
    const payload = {
      user_id: u.id,
      slot,
      kost_name: state.properties[0]?.name ?? 'Kost',
      city_id: state.meta.cityId,
      game_date: gameDate,
      elapsed_days: state.clock.elapsedDays,
      net_worth: nw,
      save_version: state.version,
      state_json: { version: state.version, savedAt: new Date().toISOString(), label: slot, savedBy: device, state },
      updated_at: new Date().toISOString(),
    };
    try {
      const wrapped = await this.fetchWithAuth(
        `${this.cfg.url}/rest/v1/cloud_saves?on_conflict=user_id,slot`,
        { method: 'POST', body: JSON.stringify(payload) },
        { extraHeaders: { Prefer: 'resolution=merge-duplicates,return=representation' } },
      );
      if (!wrapped) return { ok: false, error: 'err.auth_required' };
      if (!wrapped.res.ok) return { ok: false, error: 'err.network' };
      return {
        ok: true,
        data: {
          slot,
          kostName: payload.kost_name,
          cityId: payload.city_id,
          gameDate,
          elapsedDays: payload.elapsed_days,
          netWorth: nw,
          updatedAt: payload.updated_at,
        },
      };
    } catch {
      return { ok: false, error: 'err.network' };
    }
  }

  async downloadCloudSave(slot: string): Promise<OnlineActionResult<GameState>> {
    const u = this.currentUser();
    if (!u || !u.accessToken || u.isGuest) return { ok: false, error: 'err.auth_required' };
    try {
      const wrapped = await this.fetchWithAuth(
        `${this.cfg.url}/rest/v1/cloud_saves?user_id=eq.${encodeURIComponent(u.id)}&slot=eq.${encodeURIComponent(slot)}&select=state_json`,
      );
      if (!wrapped) return { ok: false, error: 'err.auth_required' };
      if (!wrapped.res.ok) return { ok: false, error: 'err.network' };
      const rows = (await wrapped.res.json()) as { state_json: unknown }[];
      if (!rows[0]) return { ok: false, error: 'err.cloud_missing' };
      return { ok: true, data: parseSave(JSON.stringify(rows[0].state_json)).state };
    } catch {
      return { ok: false, error: 'err.cloud_corrupt' };
    }
  }

  async deleteCloudSave(slot: string): Promise<OnlineActionResult> {
    const u = this.currentUser();
    if (!u || !u.accessToken || u.isGuest) return { ok: false, error: 'err.auth_required' };
    try {
      const wrapped = await this.fetchWithAuth(
        `${this.cfg.url}/rest/v1/cloud_saves?user_id=eq.${encodeURIComponent(u.id)}&slot=eq.${encodeURIComponent(slot)}`,
        { method: 'DELETE' },
      );
      if (!wrapped) return { ok: false, error: 'err.auth_required' };
      return wrapped.res.ok ? { ok: true } : { ok: false, error: 'err.network' };
    } catch {
      return { ok: false, error: 'err.network' };
    }
  }

  async fetchLeaderboard(category: LeaderboardCategory, scopeKey = 'all'): Promise<OnlineActionResult<LeaderboardEntry[]>> {
    try {
      const q = new URLSearchParams({ category, scope: scopeKey });
      const res = await fetch(`${this.cfg.apiBase}/leaderboard?${q.toString()}`);
      if (res.ok) {
        const body = (await res.json()) as { entries: LeaderboardEntry[] };
        return { ok: true, data: body.entries };
      }
      // Fallback langsung ke Supabase PostgREST bila API Vercel tak tersedia (mis. preview statis)
      const ord = 'score.desc';
      const scopeFilter = scopeKey && scopeKey !== 'all' ? `&scope_key=eq.${encodeURIComponent(scopeKey)}` : '';
      const sb = await fetch(
        `${this.cfg.url}/rest/v1/leaderboard_entries?category=eq.${encodeURIComponent(category)}${scopeFilter}&order=${ord}&limit=50`,
        { headers: this.headers() },
      );
      if (!sb.ok) return { ok: false, error: 'err.network' };
      const rows = (await sb.json()) as Record<string, unknown>[];
      return {
        ok: true,
        data: rows.map((r) => ({
          id: String(r.id),
          userId: String(r.user_id),
          username: String(r.username),
          category: r.category as LeaderboardCategory,
          scopeKey: String(r.scope_key),
          kostName: String(r.kost_name),
          cityId: r.city_id as CityId,
          score: Number(r.score),
          elapsedDays: Number(r.elapsed_days),
          level: Number(r.level),
          reputation: Number(r.reputation),
          verified: Boolean(r.verified),
          updatedAt: String(r.updated_at),
        })),
      };
    } catch {
      return { ok: false, error: 'err.network' };
    }
  }

  async fetchLeaderboardPage(category: LeaderboardCategory, scopeKey = 'all', opts: { limit?: number } = {}): Promise<OnlineActionResult<LeaderboardPage>> {
    const me = this.currentUser()?.id;
    const limit = opts.limit ?? 50;
    try {
      const q = new URLSearchParams({ category, scope: scopeKey, limit: String(limit) });
      if (me) q.set('me', me);
      const res = await fetch(`${this.cfg.apiBase}/leaderboard?${q.toString()}`);
      if (res.ok) {
        const body = (await res.json()) as Partial<LeaderboardPage>;
        if (Array.isArray(body.entries)) return { ok: true, data: { entries: body.entries, total: body.total ?? body.entries.length, mine: body.mine, next: body.next } };
      }
      const r = await queryLeaderboardPage(fetch, this.cfg.url, this.headers(), { category, scope: scopeKey, limit, me });
      return r.ok ? { ok: true, data: r.page } : { ok: false, error: 'err.network' };
    } catch {
      return { ok: false, error: 'err.network' };
    }
  }

  async submitScore(req: SubmitScoreRequest): Promise<OnlineActionResult<LeaderboardEntry>> {
    try {
      const wrapped = await this.fetchWithAuth(
        `${this.cfg.apiBase}/leaderboard/submit`,
        { method: 'POST', body: JSON.stringify(req) },
        { supabaseHeaders: false },
      );
      if (!wrapped) return { ok: false, error: 'err.auth_required' };
      const body = (await wrapped.res.json()) as { entry?: LeaderboardEntry; error?: string };
      if (!wrapped.res.ok || !body.entry) return { ok: false, error: body.error ?? 'err.cheat_sanity' };
      return { ok: true, data: body.entry };
    } catch {
      return { ok: false, error: 'err.network' };
    }
  }

  async updateProfile(username: string, cityId: CityId): Promise<OnlineActionResult<OnlineUser>> {
    const cleanUser = username.trim();
    if (cleanUser.length < 2 || cleanUser.length > 24) return { ok: false, error: 'err.auth_username' };
    if (containsProfanity(cleanUser)) return { ok: false, error: 'err.auth_profanity' };

    const u = await this.ensureValidSession();
    if (!u || !u.accessToken) return { ok: false, error: 'err.auth_required' };

    try {
      const dup = await this.fetchWithAuth(
        `${this.cfg.url}/rest/v1/profiles?username=ilike.${encodeURIComponent(cleanUser.replace(/([\\%_*])/g, '\\$1'))}&id=neq.${encodeURIComponent(u.id)}&select=id`,
      );
      if (!dup) return { ok: false, error: 'err.auth_required' };
      if (dup.res.ok) {
        const rows = (await dup.res.json()) as { id: string }[];
        if (rows.length > 0) return { ok: false, error: 'err.auth_username_taken' };
      }

      const wrapped = await this.fetchWithAuth(
        `${this.cfg.url}/rest/v1/profiles?id=eq.${encodeURIComponent(u.id)}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ username: cleanUser, city_id: cityId, updated_at: new Date().toISOString() }),
        },
      );
      if (!wrapped) return { ok: false, error: 'err.auth_required' };
      if (!wrapped.res.ok) return { ok: false, error: 'err.auth_username_taken' };

      const updated: OnlineUser = { ...wrapped.user, username: cleanUser, cityId };
      this.setSession(updated);
      this.notifySessionChanged();
      return { ok: true, data: updated };
    } catch {
      return { ok: false, error: 'err.network' };
    }
  }

  async fetchPlayerMeta(): Promise<OnlineActionResult<PlayerMetaSync>> {
    const u = this.currentUser();
    if (!u || !u.accessToken || u.isGuest) return { ok: false, error: 'err.auth_required' };
    try {
      const wrapped = await this.fetchWithAuth(
        `${this.cfg.url}/rest/v1/player_meta?user_id=eq.${encodeURIComponent(u.id)}&select=daily_reward,legacy_archive`,
      );
      if (!wrapped) return { ok: false, error: 'err.auth_required' };
      if (wrapped.res.status === 404) return { ok: true, data: {} };
      if (!wrapped.res.ok) return { ok: false, error: 'err.network' };
      const rows = (await wrapped.res.json()) as {
        daily_reward?: DailyRewardSync;
        legacy_archive?: LegacyArchiveSync;
      }[];
      const row = rows[0];
      return {
        ok: true,
        data: {
          dailyReward: row?.daily_reward,
          legacyArchive: row?.legacy_archive,
        },
      };
    } catch {
      return { ok: false, error: 'err.network' };
    }
  }

  async savePlayerMeta(meta: PlayerMetaSync): Promise<OnlineActionResult<PlayerMetaSync>> {
    const u = this.currentUser();
    if (!u || !u.accessToken || u.isGuest) return { ok: false, error: 'err.auth_required' };
    const payload = {
      user_id: u.id,
      updated_at: new Date().toISOString(),
      ...(meta.dailyReward ? { daily_reward: meta.dailyReward } : {}),
      ...(meta.legacyArchive ? { legacy_archive: meta.legacyArchive } : {}),
    };
    try {
      const wrapped = await this.fetchWithAuth(
        `${this.cfg.url}/rest/v1/player_meta?on_conflict=user_id`,
        { method: 'POST', body: JSON.stringify(payload) },
        { extraHeaders: { Prefer: 'resolution=merge-duplicates' } },
      );
      if (!wrapped) return { ok: false, error: 'err.auth_required' };
      if (wrapped.res.status === 404) return { ok: true, data: meta };
      if (!wrapped.res.ok) return { ok: false, error: 'err.network' };
      return { ok: true, data: meta };
    } catch {
      return { ok: false, error: 'err.network' };
    }
  }

  async claimServerDailyReward(): Promise<OnlineActionResult<ServerDailyClaimResult>> {
    try {
      const wrapped = await this.fetchWithAuth(
        `${this.cfg.apiBase}/daily-reward/claim`,
        { method: 'POST', body: '{}' },
        { supabaseHeaders: false },
      );
      if (!wrapped) return { ok: false, error: 'err.auth_required' };
      const body = (await wrapped.res.json().catch(() => ({}))) as {
        ok?: boolean;
        serverDate?: string;
        day?: number;
        state?: DailyRewardSync;
        fallback?: boolean;
        error?: string;
      };
      if (wrapped.res.status === 409) {
        return {
          ok: false,
          error: 'err.already_has',
          data: { serverDate: body.serverDate ?? '', state: body.state },
        };
      }
      if (!wrapped.res.ok || !body.serverDate) {
        return { ok: false, error: body.error ?? 'err.network' };
      }
      return {
        ok: true,
        data: {
          serverDate: body.serverDate,
          day: body.day,
          state: body.state,
          fallback: body.fallback,
        },
      };
    } catch {
      return { ok: false, error: 'err.network' };
    }
  }
}
