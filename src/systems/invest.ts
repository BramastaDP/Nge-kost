import { prevPeriod } from '../engine/calendar';
import { allRooms, book, clamp, fail, nextId, OK, type CommandResult } from '../engine/helpers';
import type { BuildingKind, GameState, Holding } from '../engine/types';
import { ECONOMY, inflationFactor } from '../data/economy';
import { BUILDING_BY_ID, BUILDING_RESALE, SELL_FEE } from '../data/invest';
import { LOTS, type Lot } from '../data/world';
import { gateOpen } from '../data/progress';
import { competitionMult, playerAvgRent } from './economy';
import { totalBranchValue } from './branches';
import { CITY_PROJECTS, hasLandmark } from './expansion';
import { hasStaff } from './staff';
import type { System } from './types';

const roundK = (n: number): number => Math.round(n / 1000) * 1000;

export const lotById = (id: string): Lot | undefined => LOTS.find((l) => l.id === id);
export const holdingOf = (state: GameState, lotId: string): Holding | undefined => state.holdings.find((h) => h.lotId === lotId);

/** Nilai lahan sekarang: mengikuti inflasi dan harga pasar. */
export function lotValue(state: GameState, lot: Lot): number {
  return roundK(lot.price * inflationFactor(state.clock.elapsedDays) * (0.85 + 0.3 * state.market.rentIndex));
}

export const buildingCost = (state: GameState, kind: BuildingKind): number =>
  roundK(BUILDING_BY_ID[kind].cost * inflationFactor(state.clock.elapsedDays));

export const buildingBookValue = (state: GameState, kind: BuildingKind): number =>
  roundK(buildingCost(state, kind) * BUILDING_RESALE);

/** Nilai satu aset (lahan + bangunan bila ada). */
export function holdingValue(state: GameState, h: Holding): number {
  const lot = lotById(h.lotId);
  return (lot ? lotValue(state, lot) : 0) + (h.building ? buildingBookValue(state, h.building) : 0);
}

/** Porsi modal kost (kamar, lantai, perabot, fasilitas, warung) yang dihitung sebagai aset: sisanya dianggap susut. */
export const CAPEX_BOOK_RATIO = 0.75;
export const capexValue = (state: GameState): number => Math.round((state.finance.capex ?? 0) * CAPEX_BOOK_RATIO);

export const totalAssets = (state: GameState): number => state.holdings.reduce((a, h) => a + holdingValue(state, h), 0) + totalBranchValue(state) + capexValue(state);

/** Kekayaan bersih: kas + aset − utang. */
export function netWorth(state: GameState): number {
  return state.finance.cash + totalAssets(state) - state.loans.reduce((a, l) => a + l.remaining, 0);
}

export function buyLot(state: GameState, lotId: string): CommandResult {
  if (!gateOpen(state.progress.xp, 'investasi')) return fail('err.need_level');
  const lot = lotById(lotId);
  if (!lot) return fail('err.bad_lot');
  if (holdingOf(state, lotId)) return fail('err.lot_owned');
  const price = lotValue(state, lot);
  if (state.finance.cash < price) return fail('err.no_cash');
  state.finance.cash -= price; // pembelian aset: bukan pengeluaran operasional
  state.holdings.push({ id: nextId(state, 'hld'), lotId, boughtDay: state.clock.elapsedDays, paid: price, building: null, builtDay: null, lastIncome: 0 });
  return OK;
}

export function sellLot(state: GameState, lotId: string): CommandResult {
  const i = state.holdings.findIndex((h) => h.lotId === lotId);
  const h = state.holdings[i];
  if (!h) return fail('err.not_owned');
  const gross = holdingValue(state, h);
  const fee = Math.round(gross * SELL_FEE);
  state.finance.cash += gross - fee;
  state.holdings.splice(i, 1);
  return OK;
}

export function buildOnLot(state: GameState, lotId: string, kind: BuildingKind): CommandResult {
  const def = BUILDING_BY_ID[kind];
  if (!def) return fail('err.bad_building');
  const h = holdingOf(state, lotId);
  if (!h) return fail('err.not_owned');
  if (h.building) return fail('err.already_built');
  if (kind === 'cabang' && !gateOpen(state.progress.xp, 'cabang')) return fail('err.need_level');
  if (state.reputation < def.minRep) return fail('err.need_rep');
  if (def.needsManager && !hasStaff(state, 'pengelola')) return fail('err.need_manager');
  const cost = buildingCost(state, kind);
  if (state.finance.cash < cost) return fail('err.no_cash');
  state.finance.cash -= cost;
  h.building = kind;
  h.builtDay = state.clock.elapsedDays;
  return OK;
}

/** Pendapatan bersih bulanan bangunan (tanpa derau acak; `noise` -0,05…0,08 menggeser hunian). */
export function buildingIncome(state: GameState, kind: BuildingKind, noise = 0): { revenue: number; cost: number } {
  const def = BUILDING_BY_ID[kind];
  const f = inflationFactor(state.clock.elapsedDays);
  const demand = state.market.demandIndex;
  if (kind === 'kontrakan') {
    const occ = clamp(0.8 * demand + noise, 0.5, 1);
    return { revenue: roundK(def.income * f * state.market.rentIndex * occ), cost: roundK(def.upkeep * f) };
  }
  const occ = clamp(0.5 + (competitionMult(state) - 0.6) * 0.35 + (demand - 1) * 0.3 + noise, 0.35, 0.95);
  const manager = hasStaff(state, 'pengelola') ? 1 : 0.6;
  const rooms = allRooms(state).length || 6;
  const revenue = roundK(rooms * (playerAvgRent(state) || ECONOMY.marketRent * f) * 0.95 * occ * manager);
  return { revenue, cost: roundK(revenue * 0.3 + def.upkeep * f) };
}

export const investSystem: System = {
  id: 'invest',

  onMonthStart(state, ctx) {
    const prev = prevPeriod(state.clock.date);
    for (const h of state.holdings) {
      if (!h.building) { h.lastIncome = 0; continue; }
      const { revenue, cost } = buildingIncome(state, h.building, ctx.rng.float(-0.05, 0.08));
      book(state, { kind: 'income', category: 'sewa_investasi', amount: revenue, period: prev, note: h.building });
      book(state, { kind: 'expense', category: 'biaya_investasi', amount: cost, period: prev, note: h.building });
      h.lastIncome = revenue - cost;
    }
    const f = inflationFactor(state.clock.elapsedDays);
    for (const id of ['bioskop', 'jembatan'] as const) {
      if (!hasLandmark(state, id)) continue;
      const rev = roundK(CITY_PROJECTS[id].monthlyIncome * f * state.market.demandIndex);
      book(state, { kind: 'income', category: 'sewa_investasi', amount: rev, period: prev, note: `landmark_${id}` });
    }
  },
};
