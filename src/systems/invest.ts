import { prevPeriod } from '../engine/calendar';
import { allRooms, book, clamp, fail, nextId, OK, type CommandResult } from '../engine/helpers';
import type { BuildingKind, GameState, Holding } from '../engine/types';
import { ECONOMY, inflationFactor } from '../data/economy';
import { cityOf } from '../data/cities';
import { BUILDING_BY_ID, BUILDING_RESALE, catalogOf, LOT_MAX_LEVEL, SELL_FEE } from '../data/invest';
import { allLots, lotCityId, type Lot } from '../data/world';
import { gateOpen } from '../data/progress';
import { competitionMult, playerAvgRent } from './economy';
import { branchOf, totalBranchValue } from './branches';
import { kindSeasonMult } from './cityEconomy';
import { bizCompetition, tickCompetition } from './competition';
import { CITY_PROJECTS, hasLandmark } from './expansion';
import { hasStaff } from './staff';
import type { System } from './types';

const roundK = (n: number): number => Math.round(n / 1000) * 1000;

/** Kavling dicari di semua kota (kavling Yogyakarta tetap dikenali saat peta yang aktif Jakarta, dan sebaliknya). */
export const lotById = (id: string): Lot | undefined => allLots().find((l) => l.id === id);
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
    if (!h.building || lotCityId(h.lotId) !== 'jakarta') continue; // usaha di kota lain tidak menambah kepuasan penghuni kost utama
    const bonus = BUILDING_BY_ID[h.building]?.satBonus ?? 0;
    if (bonus <= 0) continue;
    const lvBonus = (lotLevelOf(h) - 1) * 1;
    // Jenis usaha pertama memberi bonus penuh; duplikat jenis sama memberi separuh
    sum += (seen.has(h.building) ? Math.round(bonus * 0.5) : bonus) + lvBonus;
    seen.add(h.building);
  }
  return Math.min(10, sum);
}

/** Porsi modal kost (kamar, lantai, perabot, fasilitas, warung, landmark) yang dihitung sebagai aset: sisanya dianggap susut. */
export const CAPEX_BOOK_RATIO = 0.75;
export const capexValue = (state: GameState): number => Math.round((state.finance.capex ?? 0) * CAPEX_BOOK_RATIO);

/** Nilai dasar properti kost awal (tanah + 2 kamar awal warisan) yang ikut mengapresiasi bersama inflasi & harga sewa kota. */
export function kostBaseValue(state: GameState): number {
  const mult = cityOf(state).rentMult;
  return roundK(12_500_000 * mult * inflationFactor(state.clock.elapsedDays) * (0.9 + 0.2 * state.market.rentIndex));
}

export interface AssetBreakdown {
  /** Nilai bangunan & kamar kost utama (properti dasar + modal kamar/lantai/fasilitas/warung/dekorasi). */
  kostProperty: number;
  /** Nilai seluruh kavling tanah & usaha kavling (termasuk upgrade Lv 1-3). */
  lots: number;
  /** Nilai seluruh kost cabang di kota lain. */
  branches: number;
  /** Nilai buku proyek landmark kota (Bioskop & Jembatan). */
  landmarks: number;
  /** Total aset non-kas (penentu utama kekayaan bersama kas). */
  totalAssets: number;
  /** Kas tunai di tangan. */
  cash: number;
  /** Total sisa utang pinjaman. */
  debt: number;
  /** Total Kekayaan Bersih = Kas + Total Aset − Utang (skor resmi Peringkat Paling Kaya). */
  netWorth: number;
}

/** Rincian lengkap seluruh aset & kekayaan bersih juragan. */
export function assetBreakdown(state: GameState): AssetBreakdown {
  const capex = state.finance.capex ?? 0;
  const landmarkSpend =
    (hasLandmark(state, 'bioskop') ? CITY_PROJECTS.bioskop.cost : 0) +
    (hasLandmark(state, 'jembatan') ? CITY_PROJECTS.jembatan.cost : 0);
  const landmarkCapex = Math.min(capex, landmarkSpend);
  const landmarks = Math.round(landmarkCapex * CAPEX_BOOK_RATIO);
  const kostCapex = Math.round(Math.max(0, capex - landmarkCapex) * CAPEX_BOOK_RATIO);
  const kostProperty = kostBaseValue(state) + kostCapex;
  const lots = state.holdings.reduce((a, h) => a + holdingValue(state, h), 0);
  const branches = totalBranchValue(state);
  const assets = kostProperty + lots + branches + landmarks;
  const cash = state.finance.cash;
  const debt = state.loans.reduce((a, l) => a + l.remaining, 0);
  return {
    kostProperty,
    lots,
    branches,
    landmarks,
    totalAssets: assets,
    cash,
    debt,
    netWorth: cash + assets - debt,
  };
}

export const totalAssets = (state: GameState): number => assetBreakdown(state).totalAssets;

/** Kekayaan bersih: kas + total aset − utang (digunakan sebagai skor Peringkat Paling Kaya). */
export function netWorth(state: GameState): number {
  return assetBreakdown(state).netWorth;
}

export function buyLot(state: GameState, lotId: string): CommandResult {
  if (!gateOpen(state.progress.xp, 'investasi')) return fail('err.need_level');
  const lot = lotById(lotId);
  if (!lot) return fail('err.bad_lot');
  if (lot.requiresNorth && !state.world?.unlockedNorth) return fail('err.need_north');
  const lotCity = lotCityId(lotId);
  if (lotCity !== 'jakarta' && !branchOf(state, lotCity)) return fail('err.need_branch');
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
  if (!catalogOf(lotCityId(lotId)).some((b) => b.id === kind)) return fail('err.bad_building');
  if (kind === 'cabang' && !gateOpen(state.progress.xp, 'cabang')) return fail('err.need_level');
  if (state.reputation < def.minRep) return fail('err.need_rep');
  if (def.needsManager && !hasStaff(state, 'pengelola')) return fail('err.need_manager');
  const cost = buildingCost(state, kind);
  if (state.finance.cash < cost) return fail('err.no_cash');
  state.finance.cash -= cost;
  h.building = kind;
  h.level = 1;
  h.stock = 100;
  h.builtDay = state.clock.elapsedDays;
  return OK;
}

const round1 = (n: number): number => Math.round(n * 10) / 10;

/** Stok/kesiapan operasional usaha kavling (0–100; default 100). */
export const businessStock = (h: Pick<Holding, 'stock'>): number => (h.stock === undefined ? 100 : clamp(h.stock, 0, 100));

/** Pemakaian stok harian usaha kavling (usaha ritel seperti minimarket/kafe/laundry lebih cepat habis). */
export function businessDailyBurn(h: Pick<Holding, 'building' | 'level'>): number {
  if (!h.building) return 0;
  const lv = lotLevelOf(h);
  const retail = h.building === 'minimarket' || h.building === 'kafe' || h.building === 'laundry' || h.building === 'burjo' || h.building === 'angkringan' || h.building === 'fotokopi';
  return round1((retail ? 1.8 : 1.0) + (lv - 1) * 0.4);
}

/** Biaya restok penuh 1 usaha kavling ke 100%. */
export function businessRestockCost(state: GameState, h: Holding): number {
  if (!h.building) return 0;
  const missing = Math.max(0, 100 - businessStock(h));
  if (missing < 1) return 0;
  const def = BUILDING_BY_ID[h.building];
  const lv = lotLevelOf(h);
  const fullBase = Math.max(90_000, Math.round(def.upkeep * 0.35) * lv);
  const raw = fullBase * (missing / 100) * inflationFactor(state.clock.elapsedDays);
  return Math.max(20_000, Math.round(raw / 5_000) * 5_000);
}

/** Total biaya restok seluruh usaha kavling yang stoknya < 99%. */
export function restockAllBusinessesCost(state: GameState): number {
  return state.holdings.reduce((a, h) => a + businessRestockCost(state, h), 0);
}

/** Restok 1 usaha kavling kembali ke 100%. */
export function restockBusiness(state: GameState, lotId: string): CommandResult {
  const h = holdingOf(state, lotId);
  if (!h || !h.building) return fail('err.bad_building');
  const cost = businessRestockCost(state, h);
  if (cost <= 0) return fail('err.supply_full');
  if (state.finance.cash < cost) return fail('err.no_cash');
  book(state, { kind: 'expense', category: 'biaya_investasi', amount: cost, note: `restock_${h.building}` });
  h.stock = 100;
  return OK;
}

/** Restok seluruh usaha kavling sekaligus. */
export function restockAllBusinesses(state: GameState): CommandResult {
  const targets = state.holdings.filter((h) => h.building && businessRestockCost(state, h) > 0);
  if (targets.length === 0) return fail('err.supply_full');
  const total = targets.reduce((a, h) => a + businessRestockCost(state, h), 0);
  if (state.finance.cash < total) return fail('err.no_cash');
  book(state, { kind: 'expense', category: 'biaya_investasi', amount: total, note: 'restock_all_businesses' });
  for (const h of targets) h.stock = 100;
  return OK;
}

/** Pendapatan bersih bulanan bangunan (tanpa derau acak; `noise` -0,05…0,08 menggeser hunian; level 1–3 meningkatkan hasil). */
export function buildingIncome(state: GameState, kind: BuildingKind, noise = 0, level = 1, holding?: Holding): { revenue: number; cost: number } {
  const base = buildingIncomeBase(state, kind, noise, level);
  if (!holding) return base;
  // Musim kota (kalender kampus & turis di Yogyakarta) dan persaingan usaha sekitar memengaruhi pendapatan.
  const season = kindSeasonMult(lotCityId(holding.lotId), state.clock.date.m, kind);
  return { revenue: roundK(base.revenue * season * bizCompetition(state, holding).mult), cost: base.cost };
}

function buildingIncomeBase(state: GameState, kind: BuildingKind, noise: number, level: number): { revenue: number; cost: number } {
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

  onDay(state) {
    const autoOn = !!state.automation?.autoBusinesses;
    for (const h of state.holdings) {
      if (!h.building) continue;
      const cur = businessStock(h);
      const next = clamp(round1(cur - businessDailyBurn(h)), 0, 100);
      h.stock = next;
      if (autoOn && next < 30) {
        const cost = businessRestockCost(state, h);
        if (cost > 0 && state.finance.cash >= cost) {
          book(state, { kind: 'expense', category: 'biaya_investasi', amount: cost, note: `auto_restock_${h.building}` });
          h.stock = 100;
        }
      }
    }
  },

  onMonthStart(state, ctx) {
    tickCompetition(state, ctx);
    const prev = prevPeriod(state.clock.date);
    const autoOn = !!state.automation?.autoBusinesses;
    for (const h of state.holdings) {
      if (!h.building) { h.lastIncome = 0; continue; }
      const { revenue, cost } = buildingIncome(state, h.building, ctx.rng.float(-0.05, 0.08), lotLevelOf(h), h);
      const st = businessStock(h);
      const mult = st <= 0 ? 0.75 : st >= 40 && autoOn ? 1.08 : 1;
      const adjRev = roundK(revenue * mult);
      book(state, { kind: 'income', category: 'sewa_investasi', amount: adjRev, period: prev, note: h.building });
      book(state, { kind: 'expense', category: 'biaya_investasi', amount: cost, period: prev, note: h.building });
      h.lastIncome = adjRev - cost;
    }
    const f = inflationFactor(state.clock.elapsedDays);
    for (const id of ['bioskop', 'jembatan'] as const) {
      if (!hasLandmark(state, id)) continue;
      const rev = roundK(CITY_PROJECTS[id].monthlyIncome * f * state.market.demandIndex);
      book(state, { kind: 'income', category: 'sewa_investasi', amount: rev, period: prev, note: `landmark_${id}` });
    }
  },
};
