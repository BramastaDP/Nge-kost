import type { Tenant } from '../engine/types';

export interface CommonDef {
  id: string;
  icon: string;
  /** Biaya bangun (Rupiah, sebelum inflasi). */
  cost: number;
  /** Biaya perawatan per bulan. */
  upkeep: number;
  /** Beban listrik (kWh/bulan) dan air (m³/bulan; `waterPerTenant` per penghuni). */
  kwh: number;
  water: number;
  waterPerTenant?: number;
  /** Daya tarik kost (menambah reputasi, maks +6 total). */
  appeal: number;
  /** Pengali kedatangan calon penghuni. */
  prospect?: number;
  /** Pengali peluang kejadian keamanan. */
  security?: number;
  /** Kepuasan untuk penghuni tertentu (dijumlahkan, maks +10). `floor` = lantai kamar penghuni. */
  sat(t: Tenant, rainy: boolean, floor?: number): number;
  /** Level juragan minimum untuk membangun. */
  minLevel?: number;
  /** Jumlah lantai gedung minimum untuk membangun. */
  needsFloors?: number;
}

/** Fasilitas bersama bisa ditingkatkan sampai level ini; tiap level menambah efeknya 50% dari efek awal. */
export const COMMON_MAX_LEVEL = 3;
/** Biaya naik ke level 2 dan 3 sebagai kelipatan biaya bangun. */
export const COMMON_LEVEL_COST = [0, 1, 0.9, 1.6];

const has = (t: Tenant, h: string): boolean => (t.habits as string[]).includes(h);

export const COMMON: CommonDef[] = [
  {
    id: 'dapur_bersama', icon: '🍳', cost: 4_500_000, upkeep: 60_000, kwh: 20, water: 2, appeal: 2,
    sat: (t) => (has(t, 'masak_di_kamar') || t.traits.includes('hemat') ? 2.5 : 0.5),
  },
  {
    id: 'mesin_cuci', icon: '🧺', cost: 3_200_000, upkeep: 30_000, kwh: 25, water: 0, waterPerTenant: 0.6, appeal: 2,
    sat: (t) => (t.occupation === 'karyawan' || t.occupation === 'perawat' || t.occupation === 'pekerja_pabrik' ? 2.5 : 1.5),
  },
  {
    id: 'cctv', icon: '📹', cost: 2_500_000, upkeep: 20_000, kwh: 10, water: 0, appeal: 1, security: 0.6,
    sat: (t) => 1 + (t.gender === 'P' || t.schedule === 'shift_malam' ? 1 : 0),
  },
  {
    id: 'wifi_cepat', icon: '📶', cost: 1_800_000, upkeep: 150_000, kwh: 0, water: 0, appeal: 1, prospect: 1.08,
    sat: (t) => (has(t, 'kerja_online') || t.occupation === 'freelancer' || t.occupation === 'mahasiswa' ? 3 : 1),
  },
  {
    id: 'parkir', icon: '🛵', cost: 5_000_000, upkeep: 0, kwh: 0, water: 0, appeal: 2, prospect: 1.06,
    sat: (t) => (t.occupation === 'ojol' ? 3 : t.occupation === 'karyawan' ? 1.5 : 0.5),
  },
  { id: 'jemuran', icon: '👕', cost: 1_200_000, upkeep: 0, kwh: 0, water: 0, appeal: 1, sat: (_t, rainy) => (rainy ? 0.5 : 1.5) },
  { id: 'taman', icon: '🌿', cost: 1_500_000, upkeep: 40_000, kwh: 0, water: 1, appeal: 2, prospect: 1.04, sat: () => 1.5 },
  { id: 'ruang_tamu', icon: '🛋️', cost: 2_800_000, upkeep: 0, kwh: 8, water: 0, appeal: 1, minLevel: 4, sat: (t) => (t.traits.includes('ramah') ? 3 : 1.5) },
  { id: 'gym', icon: '🏋️', cost: 4_200_000, upkeep: 50_000, kwh: 15, water: 0, appeal: 1, minLevel: 5, sat: (t) => (t.occupation === 'mahasiswa' || t.occupation === 'freelancer' ? 2.5 : 1.5) },
  { id: 'mushola', icon: '🕌', cost: 5_600_000, upkeep: 50_000, kwh: 6, water: 1, appeal: 2, minLevel: 6, sat: (t) => (t.traits.includes('religius') ? 3.5 : 1) },
  { id: 'lift', icon: '🛗', cost: 12_000_000, upkeep: 500_000, kwh: 60, water: 0, appeal: 3, prospect: 1.05, minLevel: 8, needsFloors: 2, sat: (_t, _r, floor = 1) => (floor >= 2 ? 3 : 1) },
  { id: 'rooftop', icon: '🌇', cost: 7_000_000, upkeep: 100_000, kwh: 10, water: 0, appeal: 2, prospect: 1.03, minLevel: 10, needsFloors: 2, sat: (_t, rainy) => (rainy ? 1 : 2.5) },
];

export const COMMON_BY_ID = Object.fromEntries(COMMON.map((c) => [c.id, c])) as Record<string, CommonDef>;
