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
  /** Tambahan kepuasan penghuni kost sekitar (opsional). */
  satBonus?: number;
}

export const LOT_MAX_LEVEL = 3;

export const BUILDINGS_INVEST: BuildingDef[] = [
  { id: 'kontrakan', icon: '🏘️', cost: 60_000_000, income: 1_100_000, upkeep: 100_000, minRep: 0, needsManager: false },
  { id: 'laundry', icon: '🧺', cost: 45_000_000, income: 1_450_000, upkeep: 250_000, minRep: 25, needsManager: false, satBonus: 3 },
  { id: 'minimarket', icon: '🏪', cost: 85_000_000, income: 2_800_000, upkeep: 550_000, minRep: 45, needsManager: false, satBonus: 4 },
  { id: 'kafe', icon: '☕', cost: 105_000_000, income: 3_500_000, upkeep: 700_000, minRep: 55, needsManager: false, satBonus: 5 },
  { id: 'cabang', icon: '🏠', cost: 120_000_000, income: 0, upkeep: 600_000, minRep: 60, needsManager: true },
];

/** Usaha khas Yogyakarta: kota pelajar dan wisata, jadi modalnya lebih kecil tetapi sangat dipengaruhi kalender kampus dan musim turis. */
export const YOGYA_BUILDINGS: BuildingDef[] = [
  { id: 'angkringan', icon: '🍢', cost: 28_000_000, income: 1_500_000, upkeep: 250_000, minRep: 0, needsManager: false, satBonus: 2 },
  { id: 'burjo', icon: '🍲', cost: 42_000_000, income: 2_300_000, upkeep: 500_000, minRep: 15, needsManager: false, satBonus: 3 },
  { id: 'fotokopi', icon: '🖨️', cost: 38_000_000, income: 1_900_000, upkeep: 350_000, minRep: 20, needsManager: false, satBonus: 1 },
  { id: 'rental_motor', icon: '🛵', cost: 70_000_000, income: 3_300_000, upkeep: 650_000, minRep: 35, needsManager: false },
  { id: 'homestay', icon: '🏡', cost: 130_000_000, income: 5_200_000, upkeep: 950_000, minRep: 50, needsManager: true },
];

/** Semua jenis usaha (untuk mencari definisi), dan katalog yang ditawarkan di tiap kota. */
export const BUILDING_BY_ID = Object.fromEntries([...BUILDINGS_INVEST, ...YOGYA_BUILDINGS].map((b) => [b.id, b])) as Record<BuildingKind, BuildingDef>;

const CATALOGS: Partial<Record<string, BuildingDef[]>> = {
  jakarta: BUILDINGS_INVEST,
  yogyakarta: [...YOGYA_BUILDINGS, BUILDINGS_INVEST.find((b) => b.id === 'laundry')!, BUILDINGS_INVEST.find((b) => b.id === 'kafe')!],
};
/** Usaha yang boleh dibangun di kota `cityId` (kota tanpa katalog sendiri memakai katalog Jakarta). */
export const catalogOf = (cityId: string): BuildingDef[] => CATALOGS[cityId] ?? BUILDINGS_INVEST;

export const SELL_FEE = 0.03;
/** Nilai buku bangunan saat dijual, dibanding biaya bangunnya. */
export const BUILDING_RESALE = 0.85;
