import { describe, expect, it, beforeEach } from 'vitest';
import { game } from './helpers';
import {
  claimDailyReward,
  getDailyRewardState,
  getNextRewardDay,
  isDailyRewardClaimable,
  saveDailyRewardState,
  setDailyRewardStorage,
} from '../src/systems/dailyReward';
import { DAILY_REWARDS } from '../src/data/dailyRewards';

describe('Hadiah Absen Harian 7 Hari', () => {
  let mockStore: Record<string, string>;

  beforeEach(() => {
    mockStore = {};
    setDailyRewardStorage({
      getItem: (k) => mockStore[k] ?? null,
      setItem: (k, v) => { mockStore[k] = v; },
      removeItem: (k) => { delete mockStore[k]; },
    });
  });

  it('terdiri dari 7 hadiah berjenjang dengan hadiah spesial di hari ke-7', () => {
    expect(DAILY_REWARDS).toHaveLength(7);
    expect(DAILY_REWARDS[0]!.cash).toBe(50_000);
    expect(DAILY_REWARDS[6]!.day).toBe(7);
    expect(DAILY_REWARDS[6]!.cash).toBe(500_000);
    expect(DAILY_REWARDS[6]!.rep).toBe(2);
  });

  it('klaim hari pertama memberikan uang dan menambah streak', () => {
    const g = game();
    const cashBefore = g.finance.cash;

    expect(isDailyRewardClaimable()).toBe(true);
    const res = claimDailyReward(g);
    expect(res.result.ok).toBe(true);
    expect(res.reward?.day).toBe(1);
    expect(g.finance.cash).toBe(cashBefore + 50_000);

    // Klaim kedua di hari yang sama harus ditolak
    expect(isDailyRewardClaimable()).toBe(false);
    const res2 = claimDailyReward(g);
    expect(res2.result.ok).toBe(false);
    expect(res2.result.error).toBe('err.already_has');
  });

  it('streak berlanjut hingga hari ke-7 dan memberikan bonus reputasi', () => {
    const g = game();
    // Simulasi streak sampai hari ke-6
    saveDailyRewardState({
      lastClaimDate: '2026-11-20',
      streak: 6,
      totalClaimed: 6,
    });

    const s = getDailyRewardState();
    expect(getNextRewardDay(s)).toBe(7);

    const repBefore = g.reputation;
    const res = claimDailyReward(g);
    expect(res.result.ok).toBe(true);
    expect(res.reward?.day).toBe(7);
    expect(res.reward?.cash).toBe(500_000);
    expect(g.reputation).toBe(repBefore + 2);
  });
});
