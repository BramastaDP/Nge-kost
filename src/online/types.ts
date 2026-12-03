import type { Command } from '../engine/commands';
import type { NewGameOptions } from '../engine/newGame';
import type { CityId, GameState } from '../engine/types';

export type LeaderboardCategory = 'net_worth' | 'legacy_score';

export interface OnlineUser {
  id: string;
  username: string;
  email: string | null;
  isGuest: boolean;
  cityId: CityId;
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: number; // epoch milliseconds
}

export interface CloudSaveMeta {
  slot: string;
  kostName: string;
  cityId: CityId;
  gameDate: string;
  elapsedDays: number;
  netWorth: number;
  updatedAt: string;
  /** Id perangkat yang terakhir menyimpan (untuk mendeteksi bentrok antar perangkat). */
  savedBy?: string | null;
}

/** Pilihan saat mengunggah simpanan Cloud. */
export interface UploadOptions {
  /** Timpa walau simpanan Cloud berubah dari perangkat lain. */
  force?: boolean;
  /** `updatedAt` simpanan yang terakhir dilihat perangkat ini untuk slot tersebut. */
  base?: string | null;
}

export interface LeaderboardEntry {
  id: string;
  userId: string;
  username: string;
  category: LeaderboardCategory;
  scopeKey: string;
  kostName: string;
  cityId: CityId;
  score: number;
  elapsedDays: number;
  level: number;
  reputation: number;
  verified: boolean;
  updatedAt: string;
}

/** Satu halaman peringkat: daftar teratas, jumlah peserta, dan posisi pemain sendiri. */
export interface LeaderboardPage {
  entries: LeaderboardEntry[];
  total: number;
  mine?: { entry: LeaderboardEntry; rank: number };
  /** Peserta tepat di atas pemain (untuk selisih menuju peringkat berikutnya). */
  next?: { score: number; username: string; rank: number };
}

export interface ReplayAction {
  day: number;
  cmd: Command;
}

export interface ReplayLog {
  options: NewGameOptions;
  targetDays: number;
  actions: ReplayAction[];
}

export interface SubmitScoreRequest {
  category: LeaderboardCategory;
  scopeKey: string;
  kostName: string;
  cityId: CityId;
  seed: string;
  score: number;
  elapsedDays: number;
  roomsCount: number;
  level: number;
  reputation: number;
  replay?: ReplayLog;
}

export interface ValidationResult {
  ok: boolean;
  verified: boolean;
  reason?: string;
  computedScore?: number;
}

export interface OnlineActionResult<T = void> {
  ok: boolean;
  error?: string;
  data?: T;
}

export interface DailyRewardSync {
  lastClaimDate: string;
  streak: number;
  totalClaimed: number;
}

export interface LegacyArchiveSync {
  generations: number;
  bestScore: number;
  unlockedPerks: string[];
  history: unknown[];
}

export interface PlayerMetaSync {
  dailyReward?: DailyRewardSync;
  legacyArchive?: LegacyArchiveSync;
}

export interface ServerDailyClaimResult {
  serverDate: string;
  day?: number;
  state?: DailyRewardSync;
  fallback?: boolean;
}

export interface OnlineAdapter {
  readonly mode: 'local' | 'supabase';
  currentUser(): OnlineUser | null;
  ensureValidSession?(): Promise<OnlineUser | null>;
  isRestoringAuth?(): boolean;
  signUp(email: string, password: string, username: string, cityId?: CityId): Promise<OnlineActionResult<OnlineUser>>;
  signIn(email: string, password: string): Promise<OnlineActionResult<OnlineUser>>;
  signInWithOAuth?(provider: 'google'): Promise<OnlineActionResult<OnlineUser | void>>;
  resetPassword?(email: string): Promise<OnlineActionResult>;
  updatePassword?(newPassword: string): Promise<OnlineActionResult>;
  updateProfile?(username: string, cityId: CityId): Promise<OnlineActionResult<OnlineUser>>;
  fetchPlayerMeta?(): Promise<OnlineActionResult<PlayerMetaSync>>;
  savePlayerMeta?(meta: PlayerMetaSync): Promise<OnlineActionResult<PlayerMetaSync>>;
  claimServerDailyReward?(): Promise<OnlineActionResult<ServerDailyClaimResult>>;
  signInGuest(username?: string): Promise<OnlineActionResult<OnlineUser>>;
  signOut(): Promise<void>;
  listCloudSaves(): Promise<OnlineActionResult<CloudSaveMeta[]>>;
  uploadCloudSave(slot: string, state: GameState, opts?: UploadOptions): Promise<OnlineActionResult<CloudSaveMeta>>;
  downloadCloudSave(slot: string): Promise<OnlineActionResult<GameState>>;
  deleteCloudSave(slot: string): Promise<OnlineActionResult>;
  fetchLeaderboard(category: LeaderboardCategory, scopeKey?: string): Promise<OnlineActionResult<LeaderboardEntry[]>>;
  fetchLeaderboardPage?(category: LeaderboardCategory, scopeKey?: string, opts?: { limit?: number }): Promise<OnlineActionResult<LeaderboardPage>>;
  submitScore(req: SubmitScoreRequest): Promise<OnlineActionResult<LeaderboardEntry>>;
}
