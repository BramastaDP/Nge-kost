import { prevPeriod } from '../engine/calendar';
import { book, clamp, fail, livingTenants, OK, type CommandResult } from '../engine/helpers';
import type { GameState, Tenant } from '../engine/types';
import { inflationFactor } from '../data/economy';
import { gateOpen } from '../data/progress';
import { WARUNG_COGS, WARUNG_LEVELS } from '../data/warung';
import { NORTH_WARUNG_MULT } from './expansion';
import type { System } from './types';

const money = (state: GameState, base: number): number => Math.round((base * inflationFactor(state.clock.elapsedDays)) / 1000) * 1000;

/** Biaya membangun (level 0 → 1) atau menaikkan ke level berikutnya; null bila sudah maksimal. */
export function warungNextCost(state: GameState): number | null {
  const next = WARUNG_LEVELS[state.warung.level];
  return next ? money(state, next.cost) : null;
}

/** Perkiraan laba bersih bulanan warung pada kondisi sekarang. */
export function warungForecast(state: GameState): number {
  const lv = WARUNG_LEVELS[state.warung.level - 1];
  if (!lv) return 0;
  return Math.round(revenue(state, lv.income) * (1 - WARUNG_COGS));
}

function revenue(state: GameState, mult: number): number {
  const f = inflationFactor(state.clock.elapsedDays);
  let total = 0;
  for (const t of livingTenants(state)) {
    if (t.status !== 'tinggal') continue;
    const spend = clamp(t.cash * 0.06 + 40_000 * f, 40_000 * f, 260_000 * f);
    // Pelanggan yang suka telat bayar juga suka ngutang di warung.
    total += spend * mult * (0.85 + 0.15 * state.market.demandIndex) * (0.88 + 0.12 * t.payReliability);
  }
  const multNorth = state.world.unlockedNorth ? NORTH_WARUNG_MULT : 1;
  return Math.round((total * multNorth) / 1000) * 1000;
}

/** Kepuasan penghuni dari adanya warung di kost. */
export function warungSatisfaction(state: GameState, t: Tenant): number {
  const lv = WARUNG_LEVELS[state.warung.level - 1];
  return lv ? lv.sat * (t.traits.includes('hemat') ? 0.6 : 1) : 0;
}

function upgrade(state: GameState): CommandResult {
  const cost = warungNextCost(state);
  if (cost === null) return fail('err.maxed');
  if (!gateOpen(state.progress.xp, 'warung')) return fail('err.need_level');
  if (state.finance.cash < cost) return fail('err.no_cash');
  book(state, { kind: 'expense', category: 'renovasi', amount: cost, note: `warung_${state.warung.level + 1}`, capex: true });
  state.warung.level += 1;
  return OK;
}

export const buildWarung = (state: GameState): CommandResult => (state.warung.level > 0 ? fail('err.already_has') : upgrade(state));
export const upgradeWarung = (state: GameState): CommandResult => (state.warung.level === 0 ? fail('err.no_warung') : upgrade(state));

export const warungSystem: System = {
  id: 'warung',

  onMonthStart(state) {
    const lv = WARUNG_LEVELS[state.warung.level - 1];
    if (!lv) { state.warung.lastProfit = 0; return; }
    const prev = prevPeriod(state.clock.date);
    const gross = revenue(state, lv.income);
    const cost = Math.round(gross * WARUNG_COGS);
    book(state, { kind: 'income', category: 'warung', amount: gross, period: prev });
    book(state, { kind: 'expense', category: 'bahan_warung', amount: cost, period: prev });
    state.warung.lastProfit = gross - cost;
  },
};
