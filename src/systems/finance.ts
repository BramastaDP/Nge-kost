import { periodOf, prevPeriod } from '../engine/calendar';
import { allRooms, book, pushMessage } from '../engine/helpers';
import type { GameState, MonthlyReport } from '../engine/types';
import { flagMult } from '../engine/events/flags';
import { ECONOMY, inflationFactor } from '../data/economy';
import { commonEffects } from './facilities';
import { hasStaff, monthlyPayroll } from './staff';
import type { System } from './types';

export interface Bill {
  category: string;
  amount: number;
}

/** Hitung tagihan bulanan untuk bulan yang baru lewat. */
export function computeMonthlyBills(state: GameState): Bill[] {
  const f = inflationFactor(state.clock.elapsedDays);
  const rooms = allRooms(state);
  const common = commonEffects(state);

  // Listrik dan air = pemakaian nyata tiap kamar + area bersama dan fasilitas bersama.
  const kwh = ECONOMY.kwhCommon + common.kwh + rooms.reduce((a, r) => a + r.kwhMonth, 0);
  const m3 = ECONOMY.waterCommon + common.water + rooms.reduce((a, r) => a + r.waterMonth, 0);
  const bills: Bill[] = [
    { category: 'listrik', amount: kwh * ECONOMY.electricityPerKwh * f * flagMult(state, 'electricityMult') },
    { category: 'air', amount: (ECONOMY.waterBase + m3 * ECONOMY.waterPerM3) * f * flagMult(state, 'waterMult') },
    { category: 'wifi', amount: ECONOMY.wifi * f },
    { category: 'iuran_rt', amount: (ECONOMY.sampahDanRT + ECONOMY.keamanan) * f },
    { category: 'pbb', amount: ECONOMY.pbbMonthly * f },
    ...(hasStaff(state, 'kebersihan') ? [] : [{ category: 'kebersihan', amount: rooms.length * 15_000 * f }]),
    ...(common.upkeep > 0 ? [{ category: 'perawatan', amount: common.upkeep }] : []),
    ...(state.staff.length > 0 ? [{ category: 'gaji', amount: monthlyPayroll(state) }] : []),
  ];
  return bills.map((b) => ({ ...b, amount: Math.round(b.amount / 100) * 100 }));
}

export function buildReport(state: GameState, period: string): MonthlyReport {
  const income: Record<string, number> = {};
  const expense: Record<string, number> = {};
  for (const e of state.finance.ledger) {
    if (e.period !== period) continue;
    const bucket = e.kind === 'income' ? income : expense;
    bucket[e.category] = (bucket[e.category] ?? 0) + e.amount;
  }
  const sum = (o: Record<string, number>): number => Object.values(o).reduce((a, b) => a + b, 0);
  const { occupiedRoomDays, roomDays } = state.finance.accum;
  return {
    period,
    income,
    expense,
    totalIncome: sum(income),
    totalExpense: sum(expense),
    net: sum(income) - sum(expense),
    occupancyPct: roomDays ? Math.round((occupiedRoomDays / roomDays) * 100) : 0,
    cashEnd: state.finance.cash,
  };
}

export const financeSystem: System = {
  id: 'finance',

  onDay(state) {
    const rooms = allRooms(state);
    state.finance.accum.roomDays += rooms.length;
    state.finance.accum.occupiedRoomDays += rooms.filter((r) => r.tenantId).length;
  },

  onMonthStart(state, ctx) {
    const date = state.clock.date;
    const prev = prevPeriod(date);
    for (const b of computeMonthlyBills(state)) {
      book(state, { kind: 'expense', category: b.category, amount: b.amount, period: prev });
    }
    for (const r of allRooms(state)) {
      r.kwhLast = Math.round(r.kwhMonth);
      r.kwhMonth = 0;
      r.waterLast = Math.round(r.waterMonth * 10) / 10;
      r.waterMonth = 0;
    }
    const report = buildReport(state, prev);
    state.finance.reports.push(report);
    if (state.finance.reports.length > 120) state.finance.reports.shift();
    state.finance.accum = { occupiedRoomDays: 0, roomDays: 0 };

    // Simpan buku kas bulan berjalan saja (laporan lama sudah dirangkum).
    const cur = periodOf(date);
    state.finance.ledger = state.finance.ledger.filter((e) => e.period === cur || e.period === prev);

    pushMessage(state, ctx, {
      from: 'Sistem', kind: 'info', textKey: 'msg.report',
      params: { period: prev, net: report.net, occupancy: report.occupancyPct },
    });
    if (state.finance.cash < 0) {
      pushMessage(state, ctx, { from: 'Sistem', kind: 'info', textKey: 'msg.cash_negative', params: { cash: state.finance.cash } });
    }
  },
};
