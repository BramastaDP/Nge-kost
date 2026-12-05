import { prevPeriod } from '../engine/calendar';
import { book, clamp, fail, livingTenants, OK, type CommandResult } from '../engine/helpers';
import type { GameState, Tenant } from '../engine/types';
import { inflationFactor } from '../data/economy';
import { gateOpen } from '../data/progress';
import { WARUNG_COGS, WARUNG_LEVELS } from '../data/warung';
import { NORTH_WARUNG_MULT } from './expansion';
import type { System } from './types';

const money = (state: GameState, base: number): number => Math.round((base * inflationFactor(state.clock.elapsedDays)) / 1000) * 1000;
const round1 = (n: number): number => Math.round(n * 10) / 10;

/** Stok dagangan warung saat ini (0–100; save lama tanpa kolom stock dianggap 100). */
export const warungStock = (state: GameState): number => (state.warung.stock === undefined ? 100 : clamp(state.warung.stock, 0, 100));

/** Pemakaian stok dagangan warung per hari saat warung sudah berdiri. */
export function warungDailyBurn(state: GameState): number {
  if (state.warung.level <= 0) return 0;
  const tenants = livingTenants(state).filter((t) => t.status === 'tinggal').length;
  return round1(1.6 + tenants * 0.35 + state.warung.level * 0.45);
}

/** Biaya restok penuh dagangan warung ke 100% (Rp 0 bila belum bangun atau sudah penuh). */
export function warungRestockCost(state: GameState): number {
  if (state.warung.level <= 0) return 0;
  const missing = Math.max(0, 100 - warungStock(state));
  if (missing < 1) return 0;
  const fullBase = 70_000 + state.warung.level * 35_000;
  const raw = fullBase * (missing / 100) * inflationFactor(state.clock.elapsedDays);
  return Math.max(15_000, Math.round(raw / 5_000) * 5_000);
}

/** Restok dagangan warung kembali ke 100%. */
export function restockWarung(state: GameState): CommandResult {
  if (state.warung.level <= 0) return fail('err.no_warung');
  const cost = warungRestockCost(state);
  if (cost <= 0) return fail('err.supply_full');
  if (state.finance.cash < cost) return fail('err.no_cash');
  book(state, { kind: 'expense', category: 'bahan_warung', amount: cost, note: 'restock_warung' });
  state.warung.stock = 100;
  return OK;
}

/** Biaya membangun (level 0 → 1) atau menaikkan ke level berikutnya; null bila sudah maksimal. */
export function warungNextCost(state: GameState): number | null {
  const next = WARUNG_LEVELS[state.warung.level];
  return next ? money(state, next.cost) : null;
}

/** Perkiraan omzet kotor bulanan warung pada kondisi sekarang (memperhitungkan stok/otomasi). */
export function warungMonthlyGross(state: GameState): number {
  const lv = WARUNG_LEVELS[state.warung.level - 1];
  if (!lv) return 0;
  const st = warungStock(state);
  const stockMult = st <= 0 ? 0.72 : st >= 40 && state.automation?.autoWarung ? 1.08 : 1;
  return Math.round((revenue(state, lv.income) * stockMult) / 1000) * 1000;
}

/** Perkiraan biaya bahan dagangan bulanan warung (HPP). */
export function warungMonthlyCogs(state: GameState): number {
  return Math.round(warungMonthlyGross(state) * WARUNG_COGS);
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
  state.warung.stock = 100;
  return OK;
}

export const buildWarung = (state: GameState): CommandResult => (state.warung.level > 0 ? fail('err.already_has') : upgrade(state));
export const upgradeWarung = (state: GameState): CommandResult => (state.warung.level === 0 ? fail('err.no_warung') : upgrade(state));

export const warungSystem: System = {
  id: 'warung',

  onDay(state) {
    if (state.warung.level <= 0) return;
    const burn = warungDailyBurn(state);
    const cur = warungStock(state);
    state.warung.stock = clamp(round1(cur - burn), 0, 100);
    if (state.automation?.autoWarung && state.warung.stock < 30) {
      const cost = warungRestockCost(state);
      if (cost > 0 && state.finance.cash >= cost) {
        book(state, { kind: 'expense', category: 'bahan_warung', amount: cost, note: 'auto_restock_warung' });
        state.warung.stock = 100;
      }
    }
  },

  onMonthStart(state) {
    const lv = WARUNG_LEVELS[state.warung.level - 1];
    if (!lv) { state.warung.lastProfit = 0; return; }
    const prev = prevPeriod(state.clock.date);
    const st = warungStock(state);
    const stockMult = st <= 0 ? 0.72 : st >= 40 && state.automation?.autoWarung ? 1.08 : 1;
    const gross = Math.round((revenue(state, lv.income) * stockMult) / 1000) * 1000;
    const cost = Math.round(gross * WARUNG_COGS);
    book(state, { kind: 'income', category: 'warung', amount: gross, period: prev });
    book(state, { kind: 'expense', category: 'bahan_warung', amount: cost, period: prev });
    state.warung.lastProfit = gross - cost;
  },
};
