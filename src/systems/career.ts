import { allRooms, book, pushMessage } from '../engine/helpers';
import type { GameState } from '../engine/types';
import { CAREER_TIERS, type CareerTier } from '../data/career';
import { levelOf } from '../data/progress';
import { addJournal } from './journal';
import { netWorth } from './invest';
import { addXp } from './progress';
import type { System } from './types';

export interface CareerCriterion {
  key: 'level' | 'netWorth' | 'reputation' | 'branches' | 'days';
  have: number;
  need: number;
  met: boolean;
}

/** Tingkat karier berikutnya, atau null bila sudah di puncak. */
export const nextTier = (state: GameState): CareerTier | null => CAREER_TIERS[state.career.tier + 1] ?? null;

export function criteriaFor(state: GameState, tier: CareerTier): CareerCriterion[] {
  const have: Record<CareerCriterion['key'], number> = {
    level: levelOf(state.progress.xp),
    netWorth: Math.round(netWorth(state)),
    reputation: Math.round(state.reputation),
    branches: state.branches.length,
    days: state.clock.elapsedDays,
  };
  const need: Record<CareerCriterion['key'], number> = { level: tier.level, netWorth: tier.netWorth, reputation: tier.reputation, branches: tier.branches, days: tier.days };
  return (Object.keys(have) as CareerCriterion['key'][])
    .filter((k) => need[k] > 0)
    .map((k) => ({ key: k, have: have[k], need: need[k], met: have[k] >= need[k] }));
}

/** Persentase kemajuan (0-100) menuju tingkat berikutnya: rata-rata kemajuan tiap syarat. */
export function careerProgress(state: GameState): number {
  const next = nextTier(state);
  if (!next) return 100;
  const cs = criteriaFor(state, next);
  return Math.round((cs.reduce((a, c) => a + Math.min(1, Math.max(0, c.have / c.need)), 0) / cs.length) * 100);
}

export const careerSystem: System = {
  id: 'career',

  onMonthStart(state, ctx) {
    for (let guard = 0; guard < CAREER_TIERS.length; guard++) {
      const next = nextTier(state);
      if (!next || !criteriaFor(state, next).every((c) => c.met)) break;
      state.career.tier += 1;
      state.career.reached[next.id] = state.clock.elapsedDays;
      if (next.reward.cash > 0) book(state, { kind: 'income', category: 'lain', amount: next.reward.cash, note: `karier_${next.id}` });
      if (next.reward.xp > 0) addXp(state, ctx, next.reward.xp);
      addJournal(state, { kind: 'prestasi', textKey: 'journal.career', params: { tier: `career.${next.id}` } });
      pushMessage(state, ctx, {
        from: 'Kabar Kost', kind: 'info', textKey: next.id === 'legenda' ? 'msg.career_legend' : 'msg.career_up',
        params: { tier: `career.${next.id}`, cash: next.reward.cash, xp: next.reward.xp },
      });
    }
  },
};

/** Apakah pemain sudah mencapai puncak karier (Juragan Legenda). */
export const reachedLegend = (state: GameState): boolean => state.career.reached['legenda'] !== undefined;

/** Ringkasan perjalanan untuk layar tamat. */
export function endingSummary(state: GameState): { days: number; years: number; netWorth: number; rooms: number; branches: number; reputation: number; tenants: number; level: number } {
  return {
    days: state.clock.elapsedDays,
    years: Math.floor(state.clock.elapsedDays / 365),
    netWorth: Math.round(netWorth(state)),
    rooms: allRooms(state).length,
    branches: state.branches.length,
    reputation: Math.round(state.reputation),
    tenants: Object.keys(state.tenants).length,
    level: levelOf(state.progress.xp),
  };
}
