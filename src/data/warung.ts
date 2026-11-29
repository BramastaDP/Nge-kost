export interface WarungLevel {
  /** Biaya bangun/naik ke level ini (Rupiah, sebelum inflasi). */
  cost: number;
  /** Pengali pemasukan. */
  income: number;
  /** Kepuasan penghuni. */
  sat: number;
}

export const WARUNG_LEVELS: WarungLevel[] = [
  { cost: 5_000_000, income: 1, sat: 1.5 },
  { cost: 4_000_000, income: 1.35, sat: 2.2 },
  { cost: 8_000_000, income: 1.7, sat: 3 },
];

/** Biaya bahan dari pendapatan kotor. */
export const WARUNG_COGS = 0.55;
