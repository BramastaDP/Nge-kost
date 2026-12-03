import { prevPeriod } from '../engine/calendar';
import { allRooms, book, clamp, fail, nextId, OK, type CommandResult } from '../engine/helpers';
import type { BuildingKind, GameState, Holding } from '../engine/types';
import { ECONOMY, inflationFactor } from '../data/economy';
import { BUILDING_BY_ID, BUILDING_RESALE, LOT_MAX_LEVEL, SELL_FEE } from '../data/invest';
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

export const lotLevelOf = (h: Pick<Holding, 'level'>): number =>
  Math.max(1, Math.min(LOT_MAX_LEVEL, h.level ?? 1));

export const buildingBookValue = (state: GameState, kind: BuildingKind, level = 1): number =>
  roundK(buildingCost(state, kind) * (1 + 0.45 * (Math.max(1, level) - 1)) * BUILDING_RESALE);

/** Nilai satu aset (lahan + bangunan + tingkatnya bila ada). */
export function holdingValue(state: GameState, h: Holding): number {
  const lot = lotById(h.lotId);
  return (lot ? lotValue(state, lot) : 0) + (h.building ? buildingBookValue(state, h.building, lotLevelOf(h)) : 0);
}

export function lotUpgradeCost(state: GameState, h: Holding): number {
  if (!h.building) return 0;
  const lv = lotLevelOf(h);
  const factor = lv === 1 ? 0.55 : 0.9;
  return roundK(buildingCost(state, h.building) * factor);
}

export function upgradeLotBuilding(state: GameState, lotId: string): CommandResult {
  const h = holdingOf(state, lotId);
  if (!h) return fail('err.not_owned');
  if (!h.building) return fail('err.bad_building');
  const lv = lotLevelOf(h);
  if (lv >= LOT_MAX_LEVEL) return fail('err.maxed');
  const cost = lotUpgradeCost(state, h);
  if (state.finance.cash < cost) return fail('err.no_cash');
  state.finance.cash -= cost;
  h.level = lv + 1;
  return OK;
}

/** Bonus kepuasan penghuni dari usaha kavling sekitar (laundry, minimarket, kafe), maksimal +10. */
export function lotSatisfactionBonus(state: GameState): number {
  let sum = 0;
  const seen = new Set<BuildingKind>();
  for (const h of state.holdings) {
    if (!h.building) continue;
    const bonus = BUILDING_BY_ID[h.building]?.satBonus ?? 0;
    if (bonus <= 0) continue;
    const lvBonus = (lotLevelOf(h) - 1) * 1;
    // Jenis usaha pertama memberi bonus penuh; duplikat jenis sama memberi separuh
    sum += (seen.has(h.building) ? Math.round(bonus * 0.5) : bonus) + lvBonus;
    seen.add(h.building);
  }
  return Math.min(10, sum);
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
  h.level = 1;
  h.builtDay = state.clock.elapsedDays;
  return OK;
}

/** Pendapatan bersih bulanan bangunan (tanpa derau acak; `noise` -0,05…0,08 menggeser hunian; level 1–3 meningkatkan hasil). */
export function buildingIncome(state: GameState, kind: BuildingKind, noise = 0, level = 1): { revenue: number; cost: number } {
  const def = BUILDING_BY_ID[kind];
  const f = inflationFactor(state.clock.elapsedDays);
  const demand = state.market.demandIndex;
  const lvMult = 1 + 0.45 * (Math.max(1, level) - 1);
  const upkeepMult = 1 + 0.25 * (Math.max(1, level) - 1);
  if (kind !== 'cabang') {
    const occ = clamp(0.8 * demand + noise, 0.5, 1.05);
    return { revenue: roundK(def.income * f * state.market.rentIndex * occ * lvMult), cost: roundK(def.upkeep * f * upkeepMult) };
  }
  const occ = clamp(0.5 + (competitionMult(state) - 0.6) * 0.35 + (demand - 1) * 0.3 + noise, 0.35, 0.95);
  const manager = hasStaff(state, 'pengelola') ? 1 : 0.6;
  const rooms = allRooms(state).length || 6;
  const revenue = roundK(rooms * (playerAvgRent(state) || ECONOMY.marketRent * f) * 0.95 * occ * manager * lvMult);
  return { revenue, cost: roundK(revenue * 0.3 + def.upkeep * f * upkeepMult) };
}

export const investSystem: System = {
  id: 'invest',

  onMonthStart(state, ctx) {
    const prev = prevPeriod(state.clock.date);
    for (const h of state.holdings) {
      if (!h.building) { h.lastIncome = 0; continue; }
      const { revenue, cost } = buildingIncome(state, h.building, ctx.rng.float(-0.05, 0.08), lotLevelOf(h));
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
