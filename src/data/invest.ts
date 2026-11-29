import type { BuildingKind } from '../engine/types';

export interface BuildingDef {
  id: BuildingKind;
  icon: string;
  /** Biaya bangun (Rupiah, sebelum inflasi). */
  cost: number;
  /** Pendapatan dasar per bulan sebelum faktor pasar (Rupiah). */
  income: number;
  /** Biaya tetap per bulan. */
  upkeep: number;
  minRep: number;
  needsManager: boolean;
}

export const BUILDINGS_INVEST: BuildingDef[] = [
  { id: 'kontrakan', icon: '🏘️', cost: 60_000_000, income: 1_100_000, upkeep: 100_000, minRep: 0, needsManager: false },
  { id: 'cabang', icon: '🏠', cost: 120_000_000, income: 0, upkeep: 600_000, minRep: 60, needsManager: true },
];

export const BUILDING_BY_ID = Object.fromEntries(BUILDINGS_INVEST.map((b) => [b.id, b])) as Record<BuildingKind, BuildingDef>;

export const SELL_FEE = 0.03;
/** Nilai buku bangunan saat dijual, dibanding biaya bangunnya. */
export const BUILDING_RESALE = 0.85;
