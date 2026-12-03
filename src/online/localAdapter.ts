import { allRooms } from '../engine/helpers';
import type { CityId, GameState } from '../engine/types';
import { parseSave, type StorageLike } from '../save';
import { netWorth } from '../systems/invest';
import { containsProfanity } from './profanity';
import { validateSubmission } from './validator';
import type {
  LeaderboardPage,
  CloudSaveMeta,
  LeaderboardCategory,
  LeaderboardEntry,
  OnlineActionResult,
  OnlineAdapter,
  OnlineUser,
  PlayerMetaSync,
  SubmitScoreRequest,
  UploadOptions,
} from './types';
import { deviceId, isCloudConflict } from './device';

interface LocalAccount {
  id: string;
  email: string;
  username: string;
  passwordHash: string;
  cityId: CityId;
}

interface LocalCloudRecord extends CloudSaveMeta {
  userId: string;
  stateJson: string;
}

interface LocalDb {
  accounts: LocalAccount[];
  saves: LocalCloudRecord[];
  leaderboard: LeaderboardEntry[];
  session: OnlineUser | null;
  meta?: Record<string, PlayerMetaSync>;
}

function simpleHash(text: string): string {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}

function initialLeaderboard(): LeaderboardEntry[] {
  const now = new Date().toISOString();
  return [
    { id: 'seed_1', userId: 'npc_1', username: 'Bu_Hesti_Dago', category: 'net_worth', scopeKey: 'bandung', kostName: 'Griya Melati Indah', cityId: 'bandung', score: 168_500_000, elapsedDays: 420, level: 9, reputation: 86, verified: true, updatedAt: now },
    { id: 'seed_2', userId: 'npc_2', username: 'Pak_Budi_Jaksel', category: 'net_worth', scopeKey: 'jakarta', kostName: 'Setiabudi Residence', cityId: 'jakarta', score: 245_000_000, elapsedDays: 510, level: 11, reputation: 84, verified: true, updatedAt: now },
    { id: 'seed_3', userId: 'npc_3', username: 'Mbak_Ratna_Jogja', category: 'net_worth', scopeKey: 'yogyakarta', kostName: 'Pondok Pogung', cityId: 'yogyakarta', score: 122_000_000, elapsedDays: 390, level: 8, reputation: 91, verified: true, updatedAt: now },
    { id: 'seed_4', userId: 'npc_4', username: 'Cak_Hendra_Sby', category: 'net_worth', scopeKey: 'surabaya', kostName: 'Kost Rungkut Jaya', cityId: 'surabaya', score: 149_000_000, elapsedDays: 455, level: 9, reputation: 80, verified: true, updatedAt: now },
    { id: 'seed_5', userId: 'npc_1', username: 'Bu_Hesti_Dago', category: 'legacy_score', scopeKey: 'all', kostName: 'Griya Melati Indah', cityId: 'bandung', score: 785, elapsedDays: 540, level: 10, reputation: 88, verified: true, updatedAt: now },
    { id: 'seed_6', userId: 'npc_2', username: 'Pak_Budi_Jaksel', category: 'legacy_score', scopeKey: 'all', kostName: 'Setiabudi Residence', cityId: 'jakarta', score: 840, elapsedDays: 680, level: 12, reputation: 89, verified: true, updatedAt: now },
  ];
}

export class LocalOnlineAdapter implements OnlineAdapter {
  readonly mode = 'local' as const;
  private readonly key: string;

  constructor(private readonly storage: StorageLike, prefix = 'nge-kost') {
    this.key = `${prefix}:online:db`;
  }

  private load(): LocalDb {
    const raw = this.storage.getItem(this.key);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as LocalDb;
        if (parsed && Array.isArray(parsed.accounts) && Array.isArray(parsed.leaderboard)) {
          return parsed;
        }
      } catch { /* fallback ke default */ }
    }
    const init: LocalDb = { accounts: [], saves: [], leaderboard: initialLeaderboard(), session: null };
    this.save(init);
    return init;
  }

  private save(db: LocalDb): void {
    this.storage.setItem(this.key, JSON.stringify(db));
  }

  currentUser(): OnlineUser | null {
    return this.load().session;
  }

  async signUp(email: string, password: string, username: string, cityId: CityId = 'bandung'): Promise<OnlineActionResult<OnlineUser>> {
    const cleanEmail = email.trim().toLowerCase();
    const cleanUser = username.trim();
    if (!cleanEmail.includes('@') || password.length < 6) {
      return { ok: false, error: 'err.auth_invalid' };
    }
    if (cleanUser.length < 2 || cleanUser.length > 24) {
      return { ok: false, error: 'err.auth_username' };
    }
    if (containsProfanity(cleanUser)) {
      return { ok: false, error: 'err.auth_profanity' };
    }
    const db = this.load();
    if (db.accounts.some((a) => a.email === cleanEmail)) {
      return { ok: false, error: 'err.auth_exists' };
    }
    if (db.accounts.some((a) => a.username.toLowerCase() === cleanUser.toLowerCase())) {
      return { ok: false, error: 'err.auth_username_taken' };
    }
    const acc: LocalAccount = {
      id: `usr_${Date.now().toString(36)}_${db.accounts.length + 1}`,
      email: cleanEmail,
      username: cleanUser,
      passwordHash: simpleHash(password),
      cityId,
    };
    const user: OnlineUser = { id: acc.id, username: acc.username, email: acc.email, isGuest: false, cityId };
    db.accounts.push(acc);
    db.session = user;
    this.save(db);
    return { ok: true, data: user };
  }

  async signIn(email: string, password: string): Promise<OnlineActionResult<OnlineUser>> {
    const cleanEmail = email.trim().toLowerCase();
    const db = this.load();
    const acc = db.accounts.find((a) => a.email === cleanEmail && a.passwordHash === simpleHash(password));
    if (!acc) return { ok: false, error: 'err.auth_wrong' };
    const user: OnlineUser = { id: acc.id, username: acc.username, email: acc.email, isGuest: false, cityId: acc.cityId };
    db.session = user;
    this.save(db);
    return { ok: true, data: user };
  }

  async signInWithOAuth(provider: 'google' = 'google'): Promise<OnlineActionResult<OnlineUser>> {
    const db = this.load();
    const username = `Juragan_${provider === 'google' ? 'Google' : 'User'}`;
    const email = `juragan.${provider}@demo.local`;
    let acc = db.accounts.find((a) => a.email === email);
    if (!acc) {
      acc = {
        id: `oauth_${Date.now().toString(36)}`,
        email,
        username,
        passwordHash: simpleHash('oauth-dummy'),
        cityId: 'bandung',
      };
      db.accounts.push(acc);
    }
    const user: OnlineUser = { id: acc.id, username: acc.username, email: acc.email, isGuest: false, cityId: acc.cityId };
    db.session = user;
    this.save(db);
    return { ok: true, data: user };
  }

  async resetPassword(email: string): Promise<OnlineActionResult> {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail.includes('@')) return { ok: false, error: 'err.auth_invalid' };
    return { ok: true };
  }

  async updatePassword(newPassword: string): Promise<OnlineActionResult> {
    if (newPassword.length < 6) return { ok: false, error: 'err.auth_invalid' };
    const db = this.load();
    if (!db.session || db.session.isGuest) return { ok: false, error: 'err.auth_required' };
    const acc = db.accounts.find((a) => a.id === db.session?.id);
    if (acc) {
      acc.passwordHash = simpleHash(newPassword);
      this.save(db);
    }
    return { ok: true };
  }

  async signInGuest(username = 'Tamu Juragan'): Promise<OnlineActionResult<OnlineUser>> {
    const db = this.load();
    const user: OnlineUser = {
      id: `guest_${simpleHash(username).slice(0, 6)}`,
      username: username.trim() || 'Tamu Juragan',
      email: null,
      isGuest: true,
      cityId: 'bandung',
    };
    db.session = user;
    this.save(db);
    return { ok: true, data: user };
  }

  async signOut(): Promise<void> {
    const db = this.load();
    db.session = null;
    this.save(db);
  }

  async listCloudSaves(): Promise<OnlineActionResult<CloudSaveMeta[]>> {
    const db = this.load();
    if (!db.session || db.session.isGuest) return { ok: false, error: 'err.auth_required' };
    const list = db.saves
      .filter((s) => s.userId === db.session!.id)
      .map(({ userId: _u, stateJson: _j, ...meta }) => meta)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return { ok: true, data: list };
  }

  async uploadCloudSave(slot: string, state: GameState, opts: UploadOptions = {}): Promise<OnlineActionResult<CloudSaveMeta>> {
    const db = this.load();
    if (!db.session || db.session.isGuest) return { ok: false, error: 'err.auth_required' };
    const device = deviceId(this.storage);
    const existing = db.saves.find((s) => s.userId === db.session!.id && s.slot === slot);
    if (!opts.force && existing && isCloudConflict({ savedBy: existing.savedBy ?? null, updatedAt: existing.updatedAt }, device, opts.base)) {
      const { userId: _u, stateJson: _j, ...remote } = existing;
      return { ok: false, error: 'err.cloud_conflict', data: remote };
    }
    const d = state.clock.date;
    const gameDate = `${d.y}-${String(d.m).padStart(2, '0')}-${String(d.d).padStart(2, '0')}`;
    const rec: LocalCloudRecord = {
      userId: db.session.id,
      slot,
      kostName: state.properties[0]?.name ?? 'Kost',
      cityId: state.meta.cityId,
      gameDate,
      elapsedDays: state.clock.elapsedDays,
      netWorth: Math.round(netWorth(state)),
      updatedAt: new Date().toISOString(),
      savedBy: device,
      stateJson: JSON.stringify({ version: state.version, savedAt: new Date().toISOString(), label: slot, state }),
    };
    const idx = db.saves.findIndex((s) => s.userId === db.session!.id && s.slot === slot);
    if (idx >= 0) db.saves[idx] = rec;
    else db.saves.push(rec);
    this.save(db);
    const { userId: _u, stateJson: _j, ...meta } = rec;
    return { ok: true, data: meta };
  }

  async downloadCloudSave(slot: string): Promise<OnlineActionResult<GameState>> {
    const db = this.load();
    if (!db.session || db.session.isGuest) return { ok: false, error: 'err.auth_required' };
    const rec = db.saves.find((s) => s.userId === db.session!.id && s.slot === slot);
    if (!rec) return { ok: false, error: 'err.cloud_missing' };
    try {
      return { ok: true, data: parseSave(rec.stateJson).state };
    } catch {
      return { ok: false, error: 'err.cloud_corrupt' };
    }
  }

  async deleteCloudSave(slot: string): Promise<OnlineActionResult> {
    const db = this.load();
    if (!db.session || db.session.isGuest) return { ok: false, error: 'err.auth_required' };
    db.saves = db.saves.filter((s) => !(s.userId === db.session!.id && s.slot === slot));
    this.save(db);
    return { ok: true };
  }

  async fetchLeaderboard(category: LeaderboardCategory, scopeKey = 'all'): Promise<OnlineActionResult<LeaderboardEntry[]>> {
    const db = this.load();
    const rows = db.leaderboard.filter((e) => {
      if (e.category !== category) return false;
      if (scopeKey === 'all' || !scopeKey) return true;
      return e.scopeKey === scopeKey;
    });
    rows.sort((a, b) => b.score - a.score);
    return { ok: true, data: rows.slice(0, 50) };
  }

  async fetchLeaderboardPage(category: LeaderboardCategory, scopeKey = 'all', opts: { limit?: number } = {}): Promise<OnlineActionResult<LeaderboardPage>> {
    const db = this.load();
    const all = db.leaderboard
      .filter((e) => e.category === category && (scopeKey === 'all' || !scopeKey || e.scopeKey === scopeKey))
      .sort((a, b) => b.score - a.score);
    const me = this.currentUser()?.id;
    const page: LeaderboardPage = { entries: all.slice(0, opts.limit ?? 50), total: all.length };
    const i = me ? all.findIndex((e) => e.userId === me) : -1;
    if (i >= 0) {
      page.mine = { entry: all[i]!, rank: i + 1 };
      if (i > 0) page.next = { score: all[i - 1]!.score, username: all[i - 1]!.username, rank: i };
    }
    return { ok: true, data: page };
  }

  async submitScore(req: SubmitScoreRequest): Promise<OnlineActionResult<LeaderboardEntry>> {
    const db = this.load();
    if (!db.session) return { ok: false, error: 'err.auth_required' };
    const check = validateSubmission(req);
    if (!check.ok) return { ok: false, error: check.reason ?? 'err.cheat_sanity' };

    const entry: LeaderboardEntry = {
      id: `lb_${db.session.id}_${req.category}_${req.scopeKey}`,
      userId: db.session.id,
      username: db.session.username,
      category: req.category,
      scopeKey: req.scopeKey,
      kostName: req.kostName,
      cityId: req.cityId,
      score: check.computedScore ?? req.score,
      elapsedDays: req.elapsedDays,
      level: req.level,
      reputation: req.reputation,
      verified: check.verified,
      updatedAt: new Date().toISOString(),
    };

    if (entry.category === 'net_worth') {
      db.leaderboard = db.leaderboard.filter(
        (e) => !(e.userId === entry.userId && e.category === 'net_worth'),
      );
      db.leaderboard.push(entry);
      this.save(db);
      return { ok: true, data: entry };
    }

    const idx = db.leaderboard.findIndex(
      (e) => e.userId === entry.userId && e.category === entry.category && e.scopeKey === entry.scopeKey,
    );
    if (idx >= 0) {
      const prev = db.leaderboard[idx]!;
      const better = entry.score >= prev.score;
      db.leaderboard[idx] = better ? entry : prev;
      this.save(db);
      return { ok: true, data: db.leaderboard[idx] };
    }
    db.leaderboard.push(entry);
    this.save(db);
    return { ok: true, data: entry };
  }

  async updateProfile(username: string, cityId: CityId): Promise<OnlineActionResult<OnlineUser>> {
    const cleanUser = username.trim();
    if (cleanUser.length < 2 || cleanUser.length > 24) return { ok: false, error: 'err.auth_username' };
    if (containsProfanity(cleanUser)) return { ok: false, error: 'err.auth_profanity' };

    const db = this.load();
    if (!db.session || db.session.isGuest) return { ok: false, error: 'err.auth_required' };

    const taken = db.accounts.some(
      (a) => a.id !== db.session!.id && a.username.toLowerCase() === cleanUser.toLowerCase(),
    );
    if (taken) return { ok: false, error: 'err.auth_username_taken' };

    const acc = db.accounts.find((a) => a.id === db.session!.id);
    if (acc) {
      acc.username = cleanUser;
      acc.cityId = cityId;
    }
    for (const lb of db.leaderboard) {
      if (lb.userId === db.session.id) lb.username = cleanUser;
    }
    const updated: OnlineUser = { ...db.session, username: cleanUser, cityId };
    db.session = updated;
    this.save(db);
    return { ok: true, data: updated };
  }

  async fetchPlayerMeta(): Promise<OnlineActionResult<PlayerMetaSync>> {
    const db = this.load();
    if (!db.session || db.session.isGuest) return { ok: false, error: 'err.auth_required' };
    return { ok: true, data: db.meta?.[db.session.id] ?? {} };
  }

  async savePlayerMeta(meta: PlayerMetaSync): Promise<OnlineActionResult<PlayerMetaSync>> {
    const db = this.load();
    if (!db.session || db.session.isGuest) return { ok: false, error: 'err.auth_required' };
    db.meta ??= {};
    const prev = db.meta[db.session.id] ?? {};
    const next: PlayerMetaSync = {
      ...prev,
      ...(meta.dailyReward ? { dailyReward: meta.dailyReward } : {}),
      ...(meta.legacyArchive ? { legacyArchive: meta.legacyArchive } : {}),
    };
    db.meta[db.session.id] = next;
    this.save(db);
    return { ok: true, data: next };
  }
}

export { allRooms };
