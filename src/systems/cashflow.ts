import { ECONOMY, inflationFactor } from '../data/economy';
import { CITY_BY_ID } from '../data/cities';
import { allRooms, livingTenants } from '../engine/helpers';
import type { GameState, LandmarkProjectId } from '../engine/types';
import { flagMult } from '../engine/events/flags';
import { branchBookValue, branchIncome, managerWage } from './branches';
import { CITY_PROJECTS, hasLandmark } from './expansion';
import { commonEffects } from './facilities';
import { dailyKwh, dailyWater } from './household';
import {
  assetBreakdown,
  buildingBookValue,
  buildingIncome,
  businessStock,
  CAPEX_BOOK_RATIO,
  holdingValue,
  kostBaseValue,
  lotById,
  lotLevelOf,
  lotValue,
  type AssetBreakdown,
} from './invest';
import { hasStaff, monthlyPayroll } from './staff';
import { warungMonthlyCogs, warungMonthlyGross } from './warung';

export interface CashflowLine {
  id: string;
  category: string;
  label: string;
  detail?: string;
  amount: number;
}

export interface MonthlyCashflowForecast {
  income: CashflowLine[];
  expense: CashflowLine[];
  totalIncome: number;
  totalExpense: number;
  net: number;
}

export interface CategoryAmount {
  category: string;
  amount: number;
}

export interface SplitReportExpenses {
  operational: CategoryAmount[];
  capex: CategoryAmount[];
  nonOp: CategoryAmount[];
  operationalTotal: number;
  capexTotal: number;
  nonOpTotal: number;
}

/** Kategori belanja modal / investasi satu kali (bukan biaya operasional rutin bulanan). */
export const CAPEX_CATEGORIES = new Set(['renovasi', 'ekspansi', 'hias']);
/** Kategori pengembalian titipan (non-operasional). */
export const NON_OP_CATEGORIES = new Set(['deposit_kembali']);

const round100 = (n: number): number => Math.round(n / 100) * 100;
const roundK = (n: number): number => Math.round(n / 1000) * 1000;

/** Urutkan pemasukan laporan bulan berjalan/riwayat dari terbesar ke terkecil. */
export function sortedCategories(bucket: Record<string, number>): CategoryAmount[] {
  return Object.entries(bucket)
    .filter(([, amount]) => amount > 0)
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount);
}

/** Pisahkan pengeluaran laporan ke dalam Operasional, Belanja Modal (Capex), dan Non-Operasional. */
export function splitReportExpenses(expense: Record<string, number>): SplitReportExpenses {
  const operational: CategoryAmount[] = [];
  const capex: CategoryAmount[] = [];
  const nonOp: CategoryAmount[] = [];
  for (const row of sortedCategories(expense)) {
    if (CAPEX_CATEGORIES.has(row.category)) capex.push(row);
    else if (NON_OP_CATEGORIES.has(row.category)) nonOp.push(row);
    else operational.push(row);
  }
  const sum = (list: CategoryAmount[]): number => list.reduce((a, r) => a + r.amount, 0);
  return {
    operational,
    capex,
    nonOp,
    operationalTotal: sum(operational),
    capexTotal: sum(capex),
    nonOpTotal: sum(nonOp),
  };
}

/** Estimasi pemakaian listrik & air 30 hari penuh untuk semua kamar terisi saat ini. */
function estimatedRoomUtilities(state: GameState): { kwh: number; water: number } {
  let kwh = 0;
  let water = 0;
  const rooms = allRooms(state);
  for (const r of rooms) {
    if (!r.tenantId) continue;
    const tenant = state.tenants[r.tenantId];
    if (!tenant || tenant.status === 'pindah') continue;
    const wkKwh = dailyKwh(state, tenant, false, r);
    const weKwh = dailyKwh(state, tenant, true, r);
    const wkW = dailyWater(tenant, false, r);
    const weW = dailyWater(tenant, true, r);
    kwh += ((5 * wkKwh + 2 * weKwh) / 7) * 30;
    water += ((5 * wkW + 2 * weW) / 7) * 30;
  }
  return { kwh, water };
}

/**
 * Proyeksi Arus Kas Rutin / Bulan (real-time):
 * - Pemasukan: Sewa Kamar, Warung, Usaha Kavling, Cabang Kota, Landmark.
 * - Pengeluaran rutin: Utilitas (Listrik, Air, WiFi), Iuran RT/PBB, Kebersihan & Perawatan,
 *   Gaji Karyawan & Manajer Cabang, Bahan Warung, Operasional Kavling & Cabang, Cicilan Pinjaman.
 * Tidak mencampur belanja modal satu kali (beli lantai, renovasi, hias, dll.).
 */
export function monthlyCashflowForecast(state: GameState): MonthlyCashflowForecast {
  const f = inflationFactor(state.clock.elapsedDays);
  const rooms = allRooms(state);
  const occupiedTenants = livingTenants(state).filter((x) => x.roomId);
  const income: CashflowLine[] = [];
  const expense: CashflowLine[] = [];

  // 1) PEMASUKAN RUTIN
  const rentIncome = occupiedTenants.reduce((a, x) => a + x.rent, 0);
  if (rentIncome > 0) {
    income.push({
      id: 'sewa',
      category: 'sewa',
      label: 'Sewa Kamar Kost',
      detail: `${occupiedTenants.length}/${rooms.length} kamar terisi`,
      amount: rentIncome,
    });
  }

  const warungGross = warungMonthlyGross(state);
  if (warungGross > 0) {
    income.push({
      id: 'warung',
      category: 'warung',
      label: 'Warung Kost',
      detail: `Lv ${state.warung.level}`,
      amount: warungGross,
    });
  }

  const autoBiz = !!state.automation?.autoBusinesses;
  let lotRev = 0;
  let lotCost = 0;
  let lotCount = 0;
  for (const h of state.holdings) {
    if (!h.building) continue;
    lotCount++;
    const inc = buildingIncome(state, h.building, 0, lotLevelOf(h), h);
    const st = businessStock(h);
    const mult = st <= 0 ? 0.75 : st >= 40 && autoBiz ? 1.08 : 1;
    lotRev += roundK(inc.revenue * mult);
    lotCost += inc.cost;
  }
  if (lotRev > 0) {
    income.push({
      id: 'sewa_kavling',
      category: 'sewa_kavling',
      label: 'Usaha Kavling',
      detail: `${lotCount} usaha aktif`,
      amount: lotRev,
    });
  }

  let branchRev = 0;
  let branchCostTotal = 0;
  let branchMgrWage = 0;
  let branchMgrCount = 0;
  for (const b of state.branches) {
    const inc = branchIncome(state, b.cityId, 0);
    branchRev += inc.revenue;
    branchCostTotal += inc.cost;
    if (b.manager) {
      branchMgrCount++;
      branchMgrWage += managerWage(state);
    }
  }
  if (branchRev > 0) {
    income.push({
      id: 'sewa_cabang',
      category: 'sewa_cabang',
      label: 'Cabang Kota Lain',
      detail: `${state.branches.length} cabang`,
      amount: branchRev,
    });
  }

  let landmarkRev = 0;
  const ownedLandmarks: string[] = [];
  for (const id of ['bioskop', 'jembatan'] as const) {
    if (!hasLandmark(state, id)) continue;
    ownedLandmarks.push(CITY_PROJECTS[id].name);
    landmarkRev += roundK(CITY_PROJECTS[id].monthlyIncome * f * state.market.demandIndex);
  }
  if (landmarkRev > 0) {
    income.push({
      id: 'sewa_landmark',
      category: 'sewa_landmark',
      label: 'Landmark Kota',
      detail: ownedLandmarks.join(' & '),
      amount: landmarkRev,
    });
  }

  // 2) PENGELUARAN RUTIN
  const common = commonEffects(state);
  const estUtil = estimatedRoomUtilities(state);
  const kwhTotal = ECONOMY.kwhCommon + common.kwh + estUtil.kwh;
  const waterTotal = ECONOMY.waterCommon + common.water + estUtil.water;

  const listrik = round100(kwhTotal * ECONOMY.electricityPerKwh * f * flagMult(state, 'electricityMult'));
  const air = round100((ECONOMY.waterBase + waterTotal * ECONOMY.waterPerM3) * f * flagMult(state, 'waterMult'));
  const wifi = round100(ECONOMY.wifi * f);
  const iuran = round100((ECONOMY.sampahDanRT + ECONOMY.keamanan) * f);
  const pbb = round100(ECONOMY.pbbMonthly * f);

  if (listrik > 0) expense.push({ id: 'listrik', category: 'listrik', label: 'Listrik PLN', detail: `~${Math.round(kwhTotal)} kWh/bln`, amount: listrik });
  if (air > 0) expense.push({ id: 'air', category: 'air', label: 'Air PDAM', detail: `~${Math.round(waterTotal * 10) / 10} m³/bln`, amount: air });
  if (wifi > 0) expense.push({ id: 'wifi', category: 'wifi', label: 'Internet & WiFi', amount: wifi });
  if (iuran > 0) expense.push({ id: 'iuran_rt', category: 'iuran_rt', label: 'Iuran RT, Sampah & Keamanan', amount: iuran });
  if (pbb > 0) expense.push({ id: 'pbb', category: 'pbb', label: 'Pajak PBB', amount: pbb });

  if (!hasStaff(state, 'kebersihan')) {
    const clean = round100(rooms.length * 15_000 * f);
    if (clean > 0) expense.push({ id: 'kebersihan', category: 'kebersihan', label: 'Jasa Kebersihan', detail: `${rooms.length} kamar`, amount: clean });
  }
  if (common.upkeep > 0) {
    expense.push({ id: 'perawatan', category: 'perawatan', label: 'Perawatan Fasilitas Bersama', detail: `${state.properties[0]?.common.length ?? 0} fasilitas`, amount: round100(common.upkeep) });
  }

  const staffPay = monthlyPayroll(state);
  const totalPay = staffPay + branchMgrWage;
  if (totalPay > 0) {
    const parts: string[] = [];
    if (state.staff.length > 0) parts.push(`${state.staff.length} karyawan`);
    if (branchMgrCount > 0) parts.push(`${branchMgrCount} manajer cabang`);
    expense.push({ id: 'gaji', category: 'gaji', label: 'Gaji Karyawan & Manajer', detail: parts.join(' · '), amount: totalPay });
  }

  const warungCogs = warungMonthlyCogs(state);
  if (warungCogs > 0) {
    expense.push({ id: 'bahan_warung', category: 'bahan_warung', label: 'Bahan & Modal Warung', amount: warungCogs });
  }

  const investOpex = lotCost + branchCostTotal;
  if (investOpex > 0) {
    const parts: string[] = [];
    if (lotCount > 0) parts.push(`${lotCount} kavling`);
    if (state.branches.length > 0) parts.push(`${state.branches.length} cabang`);
    expense.push({ id: 'biaya_investasi', category: 'biaya_investasi', label: 'Operasional Usaha & Cabang', detail: parts.join(' · '), amount: investOpex });
  }

  const loanInstallments = state.loans.reduce((a, l) => a + l.installment, 0);
  if (loanInstallments > 0) {
    expense.push({ id: 'cicilan', category: 'cicilan', label: 'Cicilan Pinjaman Aktif', detail: `${state.loans.length} pinjaman`, amount: loanInstallments });
  }

  income.sort((a, b) => b.amount - a.amount);
  expense.sort((a, b) => b.amount - a.amount);

  const totalIncome = income.reduce((a, r) => a + r.amount, 0);
  const totalExpense = expense.reduce((a, r) => a + r.amount, 0);
  return {
    income,
    expense,
    totalIncome,
    totalExpense,
    net: totalIncome - totalExpense,
  };
}

export interface DetailedLotAsset {
  lotId: string;
  name: string;
  landValue: number;
  buildingKind: string | null;
  level: number;
  buildingValue: number;
  totalValue: number;
  paid: number;
  estMonthlyNet: number;
}

export interface DetailedBranchAsset {
  cityId: string;
  name: string;
  level: number;
  manager: boolean;
  bookValue: number;
  paid: number;
  estMonthlyNet: number;
}

export interface DetailedLandmarkAsset {
  id: LandmarkProjectId;
  name: string;
  bookValue: number;
  cost: number;
  estMonthlyIncome: number;
}

export interface DetailedAssets {
  summary: AssetBreakdown;
  kost: {
    name: string;
    baseValue: number;
    capexValue: number;
    capexSpent: number;
    total: number;
    floors: number;
    rooms: number;
    occupied: number;
    tier: number;
    commonCount: number;
    warungLevel: number;
  };
  lots: DetailedLotAsset[];
  branches: DetailedBranchAsset[];
  landmarks: DetailedLandmarkAsset[];
}

/** Rincian aset per item (Kost Utama, tiap Kavling, tiap Cabang, tiap Landmark) yang selalu cocok persis dengan `assetBreakdown`. */
export function detailedAssets(state: GameState): DetailedAssets {
  const summary = assetBreakdown(state);
  const prop = state.properties[0];
  const rooms = allRooms(state);
  const floors = new Set(rooms.map((r) => r.floor)).size;
  const occupied = rooms.filter((r) => !!r.tenantId).length;
  const baseValue = kostBaseValue(state);
  const capex = state.finance.capex ?? 0;
  const landmarkSpend =
    (hasLandmark(state, 'bioskop') ? CITY_PROJECTS.bioskop.cost : 0) +
    (hasLandmark(state, 'jembatan') ? CITY_PROJECTS.jembatan.cost : 0);
  const landmarkCapex = Math.min(capex, landmarkSpend);
  const kostCapexSpent = Math.max(0, capex - landmarkCapex);

  const lots: DetailedLotAsset[] = state.holdings.map((h) => {
    const lot = lotById(h.lotId);
    const landValue = lot ? lotValue(state, lot) : 0;
    const lv = lotLevelOf(h);
    const buildingValue = h.building ? buildingBookValue(state, h.building, lv) : 0;
    const est = h.building ? buildingIncome(state, h.building, 0, lv, h) : null;
    return {
      lotId: h.lotId,
      name: lot?.name ?? h.lotId,
      landValue,
      buildingKind: h.building,
      level: lv,
      buildingValue,
      totalValue: holdingValue(state, h),
      paid: h.paid,
      estMonthlyNet: est ? est.revenue - est.cost : 0,
    };
  });

  const branches: DetailedBranchAsset[] = state.branches.map((b) => {
    const inc = branchIncome(state, b.cityId, 0);
    const mgrCost = b.manager ? managerWage(state) : 0;
    return {
      cityId: b.cityId,
      name: CITY_BY_ID[b.cityId].name,
      level: b.level ?? 0,
      manager: !!b.manager,
      bookValue: branchBookValue(state, b.cityId),
      paid: b.paid,
      estMonthlyNet: inc.revenue - inc.cost - mgrCost,
    };
  });

  const f = inflationFactor(state.clock.elapsedDays);
  const landmarks: DetailedLandmarkAsset[] = [];
  for (const id of ['bioskop', 'jembatan'] as const) {
    if (!hasLandmark(state, id)) continue;
    const def = CITY_PROJECTS[id];
    const share = landmarkSpend > 0 ? def.cost / landmarkSpend : 0;
    landmarks.push({
      id,
      name: def.name,
      bookValue: Math.round(landmarkCapex * share * CAPEX_BOOK_RATIO),
      cost: def.cost,
      estMonthlyIncome: roundK(def.monthlyIncome * f * state.market.demandIndex),
    });
  }

  return {
    summary,
    kost: {
      name: prop?.name ?? 'Kost Utama',
      baseValue,
      capexValue: summary.kostProperty - baseValue,
      capexSpent: kostCapexSpent,
      total: summary.kostProperty,
      floors,
      rooms: rooms.length,
      occupied,
      tier: prop?.tier ?? 0,
      commonCount: prop?.common.length ?? 0,
      warungLevel: state.warung.level,
    },
    lots,
    branches,
    landmarks,
  };
}
