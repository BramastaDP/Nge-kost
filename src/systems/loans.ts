import { prevPeriod } from '../engine/calendar';
import {
  book, clamp, fail, livingTenants, nextId, OK, pushMessage, type CommandResult,
} from '../engine/helpers';
import type { GameState, LoanKind } from '../engine/types';
import { annuity, LOAN_BY_ID } from '../data/loans';
import type { System } from './types';

export const STEP = 500_000;

export const totalDebt = (state: GameState): number => state.loans.reduce((a, l) => a + l.remaining, 0);

/** Sisa batas pinjaman untuk jenis tertentu; 0 bila belum memenuhi syarat. */
export function loanLimit(state: GameState, kind: LoanKind): number {
  const def = LOAN_BY_ID[kind];
  if (state.credit < def.minCredit || state.reputation < def.minRep) return 0;
  const cap = def.base + state.credit * def.perCredit;
  const used = state.loans.filter((l) => l.kind === kind).reduce((a, l) => a + l.remaining, 0);
  return Math.max(0, Math.floor((cap - used) / STEP) * STEP);
}

/** Alasan jenis pinjaman belum tersedia (kunci i18n), atau null. */
export function loanBlocker(state: GameState, kind: LoanKind): string | null {
  const def = LOAN_BY_ID[kind];
  if (state.credit < def.minCredit) return 'loan.need_credit';
  if (state.reputation < def.minRep) return 'loan.need_rep';
  if (loanLimit(state, kind) < STEP) return 'loan.limit_used';
  return null;
}

export function takeLoan(state: GameState, kind: LoanKind, amount: number, months: number): CommandResult {
  const def = LOAN_BY_ID[kind];
  if (!def) return fail('err.bad_loan');
  if (!def.terms.includes(months)) return fail('err.bad_term');
  if (amount < STEP || amount % STEP !== 0) return fail('err.bad_amount');
  if (loanBlocker(state, kind)) return fail('err.loan_denied');
  if (amount > loanLimit(state, kind)) return fail('err.over_limit');
  const fee = Math.round(amount * def.fee);
  state.finance.cash += amount;
  if (fee > 0) book(state, { kind: 'expense', category: 'biaya_pinjaman', amount: fee, note: kind });
  state.loans.push({
    id: nextId(state, 'loan'), kind, principal: amount, remaining: amount, rate: def.rate, termMonths: months, monthsLeft: months,
    installment: annuity(amount, def.rate, months), startDay: state.clock.elapsedDays, missed: 0,
  });
  return OK;
}

/** Bayar sebagian atau lunasi. */
export function repayLoan(state: GameState, loanId: string, amount: number): CommandResult {
  const i = state.loans.findIndex((l) => l.id === loanId);
  const loan = state.loans[i];
  if (!loan) return fail('err.no_loan');
  const pay = Math.min(Math.round(amount), loan.remaining);
  if (pay <= 0) return fail('err.bad_amount');
  if (state.finance.cash < pay) return fail('err.no_cash');
  state.finance.cash -= pay;
  loan.remaining -= pay;
  if (loan.remaining <= 0) {
    state.loans.splice(i, 1);
    // Bonus kredit hanya untuk pinjaman yang benar-benar dipegang minimal sebulan (mencegah ambil-lunasi berulang demi skor kredit).
    if (state.clock.elapsedDays - loan.startDay >= 30) state.credit = clamp(state.credit + 5, 0, 100);
  } else if (loan.monthsLeft > 1) {
    loan.installment = annuity(loan.remaining, loan.rate, loan.monthsLeft);
  }
  return OK;
}

export const loansSystem: System = {
  id: 'loans',

  // Dijalankan sebelum sistem keuangan: bunga masuk ke laporan bulan lalu.
  onMonthStart(state, ctx) {
    const prev = prevPeriod(state.clock.date);
    for (const loan of [...state.loans]) {
      const interest = Math.round(loan.remaining * loan.rate);
      const due = loan.monthsLeft <= 1 ? loan.remaining + interest : loan.installment;
      const principalPart = Math.min(loan.remaining, due - interest);

      if (state.finance.cash >= due) {
        book(state, { kind: 'expense', category: 'bunga', amount: interest, period: prev, note: loan.kind });
        state.finance.cash -= principalPart;
        loan.remaining -= principalPart;
        loan.monthsLeft = Math.max(0, loan.monthsLeft - 1);
        loan.missed = 0;
        state.credit = clamp(state.credit + 2, 0, 100);
        if (loan.remaining <= 0) {
          state.loans = state.loans.filter((l) => l.id !== loan.id);
          state.credit = clamp(state.credit + 5, 0, 100);
          pushMessage(state, ctx, { from: 'Sistem', kind: 'info', textKey: 'msg.loan_paid', params: { kind: `loan.${loan.kind}` } });
        }
        continue;
      }

      // Cicilan terlewat.
      loan.missed += 1;
      const fee = Math.round(due * 0.02);
      book(state, { kind: 'expense', category: 'denda_pinjaman', amount: fee, period: prev, note: loan.kind });
      state.credit = clamp(state.credit - 8, 0, 100);
      pushMessage(state, ctx, { from: 'Sistem', kind: 'info', textKey: 'msg.loan_missed', params: { kind: `loan.${loan.kind}`, due } });

      if (loan.kind === 'pinjol') {
        // Penagih datang ke kost: pinjaman bergulir dengan bunga baru, penghuni tak nyaman, nama kost tercoreng.
        loan.remaining = Math.round(loan.remaining * 1.2);
        loan.installment = annuity(loan.remaining, loan.rate, 1);
        loan.monthsLeft = 1;
        state.credit = clamp(state.credit - 7, 0, 100);
        state.reputation = clamp(state.reputation - 2, 0, 100);
        for (const t of livingTenants(state)) t.stress = clamp(t.stress + 6, 0, 100);
        pushMessage(state, ctx, { from: 'Bu Sri (tetangga)', kind: 'info', textKey: 'msg.pinjol_teror', params: {} });
      } else if (loan.missed === 3) {
        loan.remaining = Math.round(loan.remaining * 1.15);
        state.credit = Math.min(state.credit, 5);
        state.reputation = clamp(state.reputation - 5, 0, 100);
        for (const t of livingTenants(state)) t.satisfaction = clamp(t.satisfaction - 4, 0, 100);
        pushMessage(state, ctx, { from: 'Sistem', kind: 'info', textKey: 'msg.loan_default', params: { kind: `loan.${loan.kind}` } });
      }
    }
  },
};
