import { prevPeriod } from '../engine/calendar';
import { book, clamp, fail, OK, pushMessage, type CommandResult } from '../engine/helpers';
import type { Branch, CityId, GameState } from '../engine/types';
import { BRANCH_COST, BRANCH_ORDER, branchUnlockLevel, CITY_BY_ID, LEGACY_BRANCH_COST } from '../data/cities';
import { ECONOMY, inflationFactor } from '../data/economy';
import { BUILDING_RESALE } from '../data/invest';
import { levelOf } from '../data/progress';
import { addJournal } from './journal';
import { kostSeasonMult } from './cityEconomy';
import { BUILDING_BY_ID } from '../data/invest';
import { lotCityId } from '../data/world';
import { hasStaff } from './staff';
import { ensureOps, settleBranchMonth } from './branchOps';
import { Rng } from '../engine/rng';
import type { System } from './types';

/** Cabang dihitung abstrak sebagai kost 8 kamar. */
export const BRANCH_ROOMS = 8;
/** Renovasi cabang: tingkat maksimum, tambahan pendapatan per tingkat, dan biaya (bagian dari modal cabang). */
export const BRANCH_MAX_LEVEL = 3;
export const BRANCH_LEVEL_BONUS = 0.08;
const UPGRADE_SHARE = [0.25, 0.4, 0.6] as const;
const MANAGER_WAGE = 1_600_000;
const BRANCH_UPKEEP = 250_000;
const roundK = (n: number): number => Math.round(n / 1000) * 1000;

export const branchOf = (state: GameState, cityId: CityId): Branch | undefined => state.branches.find((b) => b.cityId === cityId);

/** Kota yang bisa dibuka sebagai cabang (semua kecuali kota asal), urut dari yang termudah. */
export const branchCities = (state: GameState): CityId[] => BRANCH_ORDER.filter((c) => c !== state.meta.cityId);

/** Harga dasar cabang: cabang yang sudah dimiliki memakai harga saat dibuka (cabang lama = harga lama), yang belum dibuka memakai harga sekarang. */
export const branchBase = (state: GameState, cityId: CityId): number => {
  const b = branchOf(state, cityId);
  return b ? b.base ?? LEGACY_BRANCH_COST[cityId] : BRANCH_COST[cityId];
};

export const branchCost = (state: GameState, cityId: CityId): number => roundK(branchBase(state, cityId) * inflationFactor(state.clock.elapsedDays));

/** Nilai buku cabang (dipakai kekayaan bersih): modal awal + akumulasi renovasi tingkat (Lv 0-3). */
export function branchBookValue(state: GameState, cityId: CityId): number {
  const b = branchOf(state, cityId);
  const lv = Math.max(0, Math.min(BRANCH_MAX_LEVEL, b?.level ?? 0));
  let upShare = 0;
  for (let i = 0; i < lv; i++) upShare += UPGRADE_SHARE[i] ?? 0;
  return roundK(branchCost(state, cityId) * (1 + upShare) * BUILDING_RESALE);
}

export const totalBranchValue = (state: GameState): number => state.branches.reduce((a, b) => a + branchBookValue(state, b.cityId), 0);

/** Usaha kavling milik pemain di kota itu menarik penghuni cabang: tiap poin bonus kepuasan usaha menambah 1% pendapatan cabang, maks. +10%. */
export function cityBusinessBoost(state: GameState, cityId: CityId): number {
  let pts = 0;
  for (const h of state.holdings) {
    if (!h.building || lotCityId(h.lotId) !== cityId) continue;
    pts += (BUILDING_BY_ID[h.building]?.satBonus ?? 0) + Math.max(0, (h.level ?? 1) - 1);
  }
  return Math.min(0.1, pts * 0.01);
}

/** Pendapatan bulanan sebuah cabang pada kondisi sekarang. `noise` (-0,05…0,08) menggeser hunian; 0 untuk perkiraan. */
export function branchIncome(state: GameState, cityId: CityId, noise = 0): { revenue: number; cost: number } {
  const city = CITY_BY_ID[cityId];
  const f = inflationFactor(state.clock.elapsedDays);
  const rent = ECONOMY.marketRent * f * state.market.rentIndex * city.rentMult;
  const occ = clamp(0.55 + (state.reputation / 100 - 0.5) * 0.4 + (state.market.demandIndex - 1) * 0.3 + (city.demandMult - 1) * 0.5 + noise, 0.35, 0.95);
  const b = branchOf(state, cityId);
  const manager = b?.manager || hasStaff(state, 'pengelola') ? 1 : 0.6;
  const quality = 1 + BRANCH_LEVEL_BONUS * (b?.level ?? 0);
  // Kalender kota (mahasiswa baru, libur panjang) dan usaha sekitar di kota itu (burjo, angkringan, dst.) memengaruhi hunian cabang.
  const season = kostSeasonMult(cityId, state.clock.date.m);
  const revenue = roundK(BRANCH_ROOMS * rent * 0.95 * occ * manager * quality * season * (1 + cityBusinessBoost(state, cityId)));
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
  state.branches.push({ cityId, openedDay: state.clock.elapsedDays, paid: cost, base: BRANCH_COST[cityId], lastIncome: 0, manager: false, level: 0 });
  ensureOps(state, state.branches[state.branches.length - 1]!, { rng: new Rng(state.rng), out: [] });
  addJournal(state, { kind: 'bangunan', textKey: 'journal.open_branch', params: { city: `city.${cityId}` } });
  return OK;
}

/** Gaji manajer cabang per bulan (mengikuti inflasi). */
export const managerWage = (state: GameState): number => roundK(MANAGER_WAGE * inflationFactor(state.clock.elapsedDays));

/** Biaya renovasi ke tingkat berikutnya; null bila sudah maksimal. */
export function branchUpgradeCost(state: GameState, cityId: CityId): number | null {
  const b = branchOf(state, cityId);
  const lv = b?.level ?? 0;
  if (!b || lv >= BRANCH_MAX_LEVEL) return null;
  return roundK(branchCost(state, cityId) * UPGRADE_SHARE[lv]!);
}

export function upgradeBranch(state: GameState, cityId: CityId): CommandResult {
  const b = branchOf(state, cityId);
  if (!b) return fail('err.branch_none');
  const cost = branchUpgradeCost(state, cityId);
  if (cost === null) return fail('err.maxed');
  if (state.finance.cash < cost) return fail('err.no_cash');
  book(state, { kind: 'expense', category: 'renovasi', amount: cost, note: `cabang_${cityId}_lv${(b.level ?? 0) + 1}` });
  b.level = (b.level ?? 0) + 1;
  return OK;
}

/** Tunjuk atau berhentikan manajer cabang. */
export function setBranchManager(state: GameState, cityId: CityId, hire: boolean): CommandResult {
  const b = branchOf(state, cityId);
  if (!b) return fail('err.branch_none');
  if (!!b.manager === hire) return fail('err.no_change');
  b.manager = hire;
  return OK;
}

export const branchesSystem: System = {
  id: 'branches',

  onMonthStart(state, ctx) {
    const prev = prevPeriod(state.clock.date);
    for (const b of state.branches) {
      const { revenue, cost } = b.ops ? settleBranchMonth(state, b, ctx) : branchIncome(state, b.cityId, ctx.rng.float(-0.05, 0.08));
      book(state, { kind: 'income', category: 'sewa_investasi', amount: revenue, period: prev, note: `cabang_${b.cityId}` });
      book(state, { kind: 'expense', category: 'biaya_investasi', amount: cost, period: prev, note: `cabang_${b.cityId}` });
      b.lastIncome = revenue - cost;
      if (b.manager) {
        const wage = managerWage(state);
        book(state, { kind: 'expense', category: 'gaji', amount: wage, period: prev, note: `manajer_${b.cityId}` });
        b.lastIncome -= wage;
      }
      // Kabar bulanan dari cabang: kadang biaya perbaikan mendadak, kadang bulan ramai, kadang keluhan.
      if (ctx.rng.chance(0.25)) {
        const pick = ctx.rng.int(0, 2);
        const base = Math.max(300_000, revenue - cost);
        if (pick === 0) {
          const amount = roundK(base * ctx.rng.float(0.3, 0.9));
          book(state, { kind: 'expense', category: 'perawatan', amount, period: prev, note: `cabang_${b.cityId}_perbaikan` });
          pushMessage(state, ctx, { from: 'Kabar Cabang', kind: 'info', textKey: 'msg.branch_event.repair', params: { city: `city.${b.cityId}`, amount } });
        } else if (pick === 1) {
          const amount = roundK(base * ctx.rng.float(0.2, 0.6));
          book(state, { kind: 'income', category: 'sewa_investasi', amount, period: prev, note: `cabang_${b.cityId}_ramai` });
          pushMessage(state, ctx, { from: 'Kabar Cabang', kind: 'info', textKey: 'msg.branch_event.busy', params: { city: `city.${b.cityId}`, amount } });
        } else if (!b.manager && !hasStaff(state, 'pengelola')) {
          state.reputation = clamp(state.reputation - 1, 0, 100);
          pushMessage(state, ctx, { from: 'Kabar Cabang', kind: 'info', textKey: 'msg.branch_event.complaint', params: { city: `city.${b.cityId}` } });
        }
      }
    }
  },
};
