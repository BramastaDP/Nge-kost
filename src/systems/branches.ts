import { prevPeriod } from '../engine/calendar';
import { book, clamp, fail, OK, type CommandResult } from '../engine/helpers';
import type { Branch, CityId, GameState } from '../engine/types';
import { BRANCH_COST, BRANCH_ORDER, branchUnlockLevel, CITY_BY_ID } from '../data/cities';
import { ECONOMY, inflationFactor } from '../data/economy';
import { BUILDING_RESALE } from '../data/invest';
import { levelOf } from '../data/progress';
import { addJournal } from './journal';
import { hasStaff } from './staff';
import type { System } from './types';

/** Cabang dihitung abstrak sebagai kost 8 kamar. */
export const BRANCH_ROOMS = 8;
const BRANCH_UPKEEP = 250_000;
const roundK = (n: number): number => Math.round(n / 1000) * 1000;

export const branchOf = (state: GameState, cityId: CityId): Branch | undefined => state.branches.find((b) => b.cityId === cityId);

/** Kota yang bisa dibuka sebagai cabang (semua kecuali kota asal), urut dari yang termudah. */
export const branchCities = (state: GameState): CityId[] => BRANCH_ORDER.filter((c) => c !== state.meta.cityId);

export const branchCost = (state: GameState, cityId: CityId): number => roundK(BRANCH_COST[cityId] * inflationFactor(state.clock.elapsedDays));

/** Nilai buku cabang (dipakai kekayaan bersih): sebagian modal yang bisa dipulihkan. */
export const branchBookValue = (state: GameState, cityId: CityId): number => roundK(branchCost(state, cityId) * BUILDING_RESALE);

export const totalBranchValue = (state: GameState): number => state.branches.reduce((a, b) => a + branchBookValue(state, b.cityId), 0);

/** Pendapatan bulanan sebuah cabang pada kondisi sekarang. `noise` (-0,05…0,08) menggeser hunian; 0 untuk perkiraan. */
export function branchIncome(state: GameState, cityId: CityId, noise = 0): { revenue: number; cost: number } {
  const city = CITY_BY_ID[cityId];
  const f = inflationFactor(state.clock.elapsedDays);
  const rent = ECONOMY.marketRent * f * state.market.rentIndex * city.rentMult;
  const occ = clamp(0.55 + (state.reputation / 100 - 0.5) * 0.4 + (state.market.demandIndex - 1) * 0.3 + (city.demandMult - 1) * 0.5 + noise, 0.35, 0.95);
  const manager = hasStaff(state, 'pengelola') ? 1 : 0.6;
  const revenue = roundK(BRANCH_ROOMS * rent * 0.95 * occ * manager);
  return { revenue, cost: roundK(revenue * 0.3 + BRANCH_UPKEEP * f) };
}

/** Alasan cabang belum bisa dibuka (kunci i18n), atau null. */
export function branchBlocker(state: GameState, cityId: CityId): string | null {
  if (!BRANCH_ORDER.includes(cityId)) return 'err.bad_city';
  if (cityId === state.meta.cityId) return 'err.branch_home';
  if (branchOf(state, cityId)) return 'err.branch_owned';
  const need = branchUnlockLevel(state.meta.cityId, cityId);
  if (need === null || levelOf(state.progress.xp) < need) return 'err.need_level';
  return null;
}

export function openBranch(state: GameState, cityId: CityId): CommandResult {
  const blocked = branchBlocker(state, cityId);
  if (blocked) return fail(blocked);
  const cost = branchCost(state, cityId);
  if (state.finance.cash < cost) return fail('err.no_cash');
  state.finance.cash -= cost; // pembelian aset: bukan pengeluaran operasional
  state.branches.push({ cityId, openedDay: state.clock.elapsedDays, paid: cost, lastIncome: 0 });
  addJournal(state, { kind: 'bangunan', textKey: 'journal.open_branch', params: { city: `city.${cityId}` } });
  return OK;
}

export const branchesSystem: System = {
  id: 'branches',

  onMonthStart(state, ctx) {
    const prev = prevPeriod(state.clock.date);
    for (const b of state.branches) {
      const { revenue, cost } = branchIncome(state, b.cityId, ctx.rng.float(-0.05, 0.08));
      book(state, { kind: 'income', category: 'sewa_investasi', amount: revenue, period: prev, note: `cabang_${b.cityId}` });
      book(state, { kind: 'expense', category: 'biaya_investasi', amount: cost, period: prev, note: `cabang_${b.cityId}` });
      b.lastIncome = revenue - cost;
    }
  },
};
