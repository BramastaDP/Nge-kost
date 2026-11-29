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
  /** Kepuasan untuk penghuni tertentu (dijumlahkan, maks +8). */
  sat(t: Tenant, rainy: boolean): number;
}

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
];

export const COMMON_BY_ID = Object.fromEntries(COMMON.map((c) => [c.id, c])) as Record<string, CommonDef>;
