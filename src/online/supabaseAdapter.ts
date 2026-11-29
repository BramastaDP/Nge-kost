import type { CityId, GameState } from '../engine/types';
import { parseSave, type StorageLike } from '../save';
import { netWorth } from '../systems/invest';
import { containsProfanity } from './profanity';
import type {
  CloudSaveMeta,
  LeaderboardCategory,
  LeaderboardEntry,
  OnlineActionResult,
  OnlineAdapter,
  OnlineUser,
  SubmitScoreRequest,
} from './types';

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

  constructor(
    private readonly cfg: SupabaseConfig,
    private readonly storage: StorageLike,
    prefix = 'nge-kost',
  ) {
    this.sessionKey = `${prefix}:supabase:session`;
    this.recoveryKey = `${prefix}:supabase:recovery`;
    void this.handleUrlAuthHash();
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
      return;
    }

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

      const user: OnlineUser = {
        id: authUser.id,
        username: profile.username,
        email: authUser.email ?? null,
        isGuest: false,
        cityId: profile.city_id ?? 'bandung',
        accessToken,
      };
      this.setSession(user);
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
      window.dispatchEvent(new CustomEvent('online:session-changed'));
    } catch {
      /* abaikan error hash */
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
        `${this.cfg.url}/rest/v1/profiles?username=ilike.${encodeURIComponent(cleanUser)}&select=id`,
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
        user?: { id: string; email?: string };
        msg?: string;
        error_description?: string;
      };
      if (!res.ok || !body.user?.id) {
        return { ok: false, error: body.error_description ?? body.msg ?? 'err.auth_exists' };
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

  async signOut(): Promise<void> {
    const u = this.currentUser();
    if (u?.accessToken) {
      try {
        await fetch(`${this.cfg.url}/auth/v1/logout`, { method: 'POST', headers: this.headers(u.accessToken) });
      } catch { /* abaikan kesalahan jaringan saat logout */ }
    }
    this.setSession(null);
  }

  async listCloudSaves(): Promise<OnlineActionResult<CloudSaveMeta[]>> {
    const u = this.currentUser();
    if (!u || !u.accessToken || u.isGuest) return { ok: false, error: 'err.auth_required' };
    try {
      const res = await fetch(
        `${this.cfg.url}/rest/v1/cloud_saves?user_id=eq.${encodeURIComponent(u.id)}&select=slot,kost_name,city_id,game_date,elapsed_days,net_worth,updated_at&order=updated_at.desc`,
        { headers: this.headers(u.accessToken) },
      );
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

  async uploadCloudSave(slot: string, state: GameState): Promise<OnlineActionResult<CloudSaveMeta>> {
    const u = this.currentUser();
    if (!u || !u.accessToken || u.isGuest) return { ok: false, error: 'err.auth_required' };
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
      state_json: { version: state.version, savedAt: new Date().toISOString(), label: slot, state },
      updated_at: new Date().toISOString(),
    };
    try {
      const res = await fetch(`${this.cfg.url}/rest/v1/cloud_saves?on_conflict=user_id,slot`, {
        method: 'POST',
        headers: { ...this.headers(u.accessToken), Prefer: 'resolution=merge-duplicates,return=representation' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) return { ok: false, error: 'err.network' };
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
      const res = await fetch(
        `${this.cfg.url}/rest/v1/cloud_saves?user_id=eq.${encodeURIComponent(u.id)}&slot=eq.${encodeURIComponent(slot)}&select=state_json`,
        { headers: this.headers(u.accessToken) },
      );
      if (!res.ok) return { ok: false, error: 'err.network' };
      const rows = (await res.json()) as { state_json: unknown }[];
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
      const res = await fetch(
        `${this.cfg.url}/rest/v1/cloud_saves?user_id=eq.${encodeURIComponent(u.id)}&slot=eq.${encodeURIComponent(slot)}`,
        { method: 'DELETE', headers: this.headers(u.accessToken) },
      );
      return res.ok ? { ok: true } : { ok: false, error: 'err.network' };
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
      const ord = category === 'challenge' ? 'score.asc' : 'score.desc';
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

  async submitScore(req: SubmitScoreRequest): Promise<OnlineActionResult<LeaderboardEntry>> {
    const u = this.currentUser();
    if (!u || !u.accessToken || u.isGuest) return { ok: false, error: 'err.auth_required' };
    try {
      const res = await fetch(`${this.cfg.apiBase}/leaderboard/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${u.accessToken}` },
        body: JSON.stringify(req),
      });
      const body = (await res.json()) as { entry?: LeaderboardEntry; error?: string };
      if (!res.ok || !body.entry) return { ok: false, error: body.error ?? 'err.cheat_sanity' };
      return { ok: true, data: body.entry };
    } catch {
      return { ok: false, error: 'err.network' };
    }
  }
}
