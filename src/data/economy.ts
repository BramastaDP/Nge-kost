import type { Difficulty } from '../engine/types';

/** Konstanta ekonomi (Rupiah). Semua nilai dasar, dikali inflasi saat dipakai. */
export const ECONOMY = {
  marketRent: 650_000,
  electricityPerKwh: 1_445, // tarif PLN R-1 ~ 2026
  kwhCommon: 45,
  waterPerM3: 8_000, // tarif PDAM per m³
  waterBase: 25_000, // abonemen
  waterCommon: 3, // m³/bulan untuk area bersama (pel, taman)
  wifi: 250_000,
  sampahDanRT: 75_000, // iuran sampah + kas RT
  keamanan: 100_000, // iuran keamanan lingkungan
  pbbMonthly: 60_000, // PBB dicicil per bulan
  cleaningServiceRestore: 10,
  cleanRoomCost: 30_000,
  inflationMonthly: 0.003, // ~3,6% per tahun
  depositMonths: 1,
} as const;

export interface DifficultyData {
  startCash: number;
  startTenants: number;
  prospectMult: number;
  reliabilityShift: number;
}

export const DIFFICULTY: Record<Difficulty, DifficultyData> = {
  mudah: { startCash: 25_000_000, startTenants: 2, prospectMult: 1.25, reliabilityShift: 0.08 },
  normal: { startCash: 15_000_000, startTenants: 2, prospectMult: 1, reliabilityShift: 0 },
  sulit: { startCash: 8_000_000, startTenants: 1, prospectMult: 0.8, reliabilityShift: -0.08 },
};

export function inflationFactor(elapsedDays: number): number {
  return Math.pow(1 + ECONOMY.inflationMonthly, elapsedDays / 30);
}
