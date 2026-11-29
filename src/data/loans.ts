import type { LoanKind } from '../engine/types';

export interface LoanDef {
  id: LoanKind;
  icon: string;
  /** Bunga per bulan. */
  rate: number;
  terms: number[];
  /** Biaya administrasi (pecahan dari pinjaman). */
  fee: number;
  minCredit: number;
  minRep: number;
  /** Batas pinjaman (Rupiah): dasar + kredit × per poin. */
  base: number;
  perCredit: number;
}

export const LOANS: LoanDef[] = [
  { id: 'bank', icon: '🏦', rate: 0.0092, terms: [12, 24, 36], fee: 0.01, minCredit: 40, minRep: 40, base: 10_000_000, perCredit: 1_200_000 },
  { id: 'koperasi', icon: '🤝', rate: 0.018, terms: [6, 12], fee: 0, minCredit: 20, minRep: 0, base: 8_000_000, perCredit: 240_000 },
  { id: 'pinjol', icon: '📲', rate: 0.25, terms: [1], fee: 0, minCredit: 0, minRep: 0, base: 5_000_000, perCredit: 0 },
];

export const LOAN_BY_ID = Object.fromEntries(LOANS.map((l) => [l.id, l])) as Record<LoanKind, LoanDef>;

/** Cicilan tetap (anuitas) per bulan. Untuk 1 bulan: pokok + bunga. */
export function annuity(principal: number, rate: number, months: number): number {
  if (months <= 1) return Math.round(principal * (1 + rate));
  const f = Math.pow(1 + rate, -months);
  return Math.round((principal * rate) / (1 - f));
}
