import { addDays, compareDate } from '../engine/calendar';
import { allRooms, livingTenants } from '../engine/helpers';
import type { DigestDay, GameState } from '../engine/types';
import { netWorth } from './invest';
import type { System } from './types';

export const DIGEST_LIMIT = 120;

/** Cuplikan keadaan kost hari ini. */
export function snapshotOf(state: GameState): DigestDay {
  const rooms = allRooms(state);
  const living = livingTenants(state).filter((t) => t.status === 'tinggal');
  return {
    day: state.clock.elapsedDays,
    cash: state.finance.cash,
    netWorth: Math.round(netWorth(state)),
    occupied: rooms.filter((r) => r.tenantId).length,
    rooms: rooms.length,
    reputation: Math.round(state.reputation * 10) / 10,
    satisfaction: living.length ? Math.round((living.reduce((a, t) => a + t.satisfaction, 0) / living.length) * 10) / 10 : 0,
  };
}

/** Dijalankan paling akhir tiap hari: menyimpan cuplikan harian untuk membandingkan minggu ini dengan minggu lalu. */
export const digestSystem: System = {
  id: 'digest',
  onDay(state) {
    state.digest.push(snapshotOf(state));
    if (state.digest.length > DIGEST_LIMIT) state.digest.splice(0, state.digest.length - DIGEST_LIMIT);
  },
};

export interface SummaryRow { category: string; amount: number }

export interface WeeklySummary {
  days: number;
  income: number;
  expense: number;
  net: number;
  topIncome: SummaryRow[];
  topExpense: SummaryRow[];
  cashChange: number;
  occupancy: { now: number; before: number; rooms: number };
  reputationDelta: number;
  satisfactionDelta: number;
  netWorthDelta: number;
  newTenants: number;
  eventsHandled: number;
  overdue: number;
  /** Kunci i18n saran (urut prioritas). */
  advice: { key: string; params: Record<string, string | number> }[];
}

const top = (m: Map<string, number>, n = 3): SummaryRow[] => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([category, amount]) => ({ category, amount }));

/** Ringkasan 7 hari terakhir: arus kas, perubahan hunian/reputasi/kepuasan, dan saran yang masuk akal. Murni terhadap state. */
export function weeklySummary(state: GameState, window = 7): WeeklySummary {
  const day = state.clock.elapsedDays;
  const since = addDays(state.clock.date, -window);
  const inc = new Map<string, number>(), exp = new Map<string, number>();
  let income = 0, expense = 0;
  for (const e of state.finance.ledger) {
    if (compareDate(e.date, since) <= 0) continue;
    if (e.kind === 'income') { income += e.amount; inc.set(e.category, (inc.get(e.category) ?? 0) + e.amount); }
    else { expense += e.amount; exp.set(e.category, (exp.get(e.category) ?? 0) + e.amount); }
  }
  const now = snapshotOf(state);
  const before = [...state.digest].reverse().find((d) => d.day <= day - window) ?? state.digest[0] ?? now;
  const overdue = state.invoices.filter((i) => i.status === 'open' && compareDate(i.due, state.clock.date) < 0).length;
  const newTenants = Object.values(state.tenants).filter((t) => compareDate(t.moveIn, since) > 0).length;
  const eventsHandled = state.events.history.filter((h) => h.day > day - window).length;

  const s: WeeklySummary = {
    days: Math.min(window, day),
    income, expense, net: income - expense,
    topIncome: top(inc), topExpense: top(exp),
    cashChange: now.cash - before.cash,
    occupancy: { now: now.occupied, before: before.occupied, rooms: now.rooms },
    reputationDelta: Math.round((now.reputation - before.reputation) * 10) / 10,
    satisfactionDelta: Math.round((now.satisfaction - before.satisfaction) * 10) / 10,
    netWorthDelta: now.netWorth - before.netWorth,
    newTenants, eventsHandled, overdue, advice: [],
  };
  const a = s.advice;
  if (s.net < 0) a.push({ key: 'sum.adv.loss', params: { amount: Math.abs(s.net) } });
  if (now.rooms > 0 && now.occupied / now.rooms < 0.7) a.push({ key: 'sum.adv.vacant', params: { n: now.rooms - now.occupied } });
  if (s.satisfactionDelta <= -3) a.push({ key: 'sum.adv.sat_down', params: { n: Math.abs(s.satisfactionDelta) } });
  if (overdue >= 2) a.push({ key: 'sum.adv.overdue', params: { n: overdue } });
  if (state.supplies && (state.supplies.token < 20 || state.supplies.galon < 20 || state.supplies.gas < 20)) a.push({ key: 'sum.adv.supply', params: {} });
  const worstExpense = s.topExpense[0];
  if (worstExpense && expense > 0 && worstExpense.amount / expense > 0.5 && !['stok', 'renovasi', 'hias', 'bunga'].includes(worstExpense.category)) a.push({ key: 'sum.adv.big_expense', params: { cat: `cat.${worstExpense.category}` } });
  if (a.length === 0) a.push({ key: 'sum.adv.good', params: {} });
  return s;
}
