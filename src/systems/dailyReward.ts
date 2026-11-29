import type { GameState } from '../engine/types';
import { book, clamp, fail, OK, type CommandResult, type Ctx } from '../engine/helpers';
import { addXp } from './progress';
import { DAILY_REWARDS, type DailyRewardItem } from '../data/dailyRewards';
import type { StorageLike } from '../save';

export interface DailyRewardState {
  lastClaimDate: string; // YYYY-MM-DD
  streak: number; // 0 to 7
  totalClaimed: number;
}

const STORAGE_KEY = 'nge-kost:daily_reward';
let customStorage: StorageLike | null = null;
const memoryStore: Record<string, string> = {};

export function setDailyRewardStorage(storage: StorageLike | null): void {
  customStorage = storage;
}

function getStore(): StorageLike {
  if (customStorage) return customStorage;
  if (typeof localStorage !== 'undefined' && typeof localStorage.getItem === 'function') {
    return localStorage;
  }
  return {
    getItem: (k: string) => memoryStore[k] ?? null,
    setItem: (k: string, v: string) => { memoryStore[k] = v; },
    removeItem: (k: string) => { delete memoryStore[k]; },
  };
}

export function getTodayDateStr(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getDailyRewardState(): DailyRewardState {
  try {
    const raw = getStore().getItem(STORAGE_KEY);
    if (!raw) return { lastClaimDate: '', streak: 0, totalClaimed: 0 };
    return JSON.parse(raw);
  } catch {
    return { lastClaimDate: '', streak: 0, totalClaimed: 0 };
  }
}

export function saveDailyRewardState(s: DailyRewardState): void {
  try {
    getStore().setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {
    // ignore
  }
}

export function isDailyRewardClaimable(): boolean {
  const s = getDailyRewardState();
  const today = getTodayDateStr();
  return s.lastClaimDate !== today;
}

export function getNextRewardDay(s: DailyRewardState): number {
  if (s.streak >= 7) return 1;
  return s.streak + 1;
}

export function applyDailyRewardGrant(
  state: GameState,
  day: number,
  dateStr: string,
  totalClaimed: number,
  ctx?: Ctx,
): DailyRewardItem {
  const reward = DAILY_REWARDS.find((r) => r.day === day) ?? DAILY_REWARDS[0]!;

  if (reward.cash > 0) {
    book(state, {
      kind: 'income',
      category: 'lain',
      amount: reward.cash,
      note: `absen_hari_${reward.day}`,
    });
  }

  if (reward.xp > 0 && ctx) {
    addXp(state, ctx, reward.xp);
  } else if (reward.xp > 0) {
    state.progress.xp += reward.xp;
  }

  if (reward.rep) {
    state.reputation = clamp(state.reputation + reward.rep, 0, 100);
  }

  saveDailyRewardState({
    lastClaimDate: dateStr,
    streak: reward.day,
    totalClaimed,
  });

  return reward;
}

export function syncDailyRewardFromRemote(remote: DailyRewardState): DailyRewardState {
  const local = getDailyRewardState();
  if (
    remote.lastClaimDate > local.lastClaimDate ||
    remote.totalClaimed > local.totalClaimed
  ) {
    saveDailyRewardState(remote);
    return remote;
  }
  return local;
}

export function claimDailyReward(
  state: GameState,
  ctx?: Ctx
): { result: CommandResult; reward?: DailyRewardItem } {
  const s = getDailyRewardState();
  const today = getTodayDateStr();
  if (s.lastClaimDate === today) {
    return { result: fail('err.already_has') };
  }

  const nextDay = getNextRewardDay(s);
  const reward = applyDailyRewardGrant(state, nextDay, today, s.totalClaimed + 1, ctx);
  return { result: OK, reward };
}
