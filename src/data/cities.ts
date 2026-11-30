import type { CityId, Difficulty, GameState, OccupationId } from '../engine/types';

export interface CityDef {
  id: CityId;
  name: string;
  district: string;
  difficulty: Difficulty;
  difficultyLabel: string;
  difficultyBadge: string;
  difficultyColor: string;
  difficultyBg: string;
  rentMult: number;
  demandMult: number;
  rivalQualityShift: number;
  occMult: Partial<Record<OccupationId, number>>;
  startCash: number;
  startTenants: number;
  tagline: string;
  desc: string;
}

export const DEFAULT_CITY: CityId = 'bandung';
/** Kota tempat semua permainan baru dimulai; kota lain dibuka sebagai cabang di dalam permainan. */
export const START_CITY: CityId = 'jakarta';

/** Urutan membuka kota cabang (dari yang paling mudah) dan level juragan yang dibutuhkan untuk tiap urutan. */
export const BRANCH_ORDER: CityId[] = ['yogyakarta', 'bandung', 'surabaya', 'jakarta'];
export const BRANCH_LEVELS = [8, 10, 12] as const;
/** Modal membuka cabang (Rupiah, sebelum inflasi). */
export const BRANCH_COST: Record<CityId, number> = { yogyakarta: 60_000_000, bandung: 70_000_000, surabaya: 80_000_000, jakarta: 90_000_000 };

/** Level juragan yang dibutuhkan untuk membuka cabang di `cityId`, atau null bila itu kota asal. */
export function branchUnlockLevel(homeId: CityId, cityId: CityId): number | null {
  if (cityId === homeId) return null;
  const idx = BRANCH_ORDER.filter((c) => c !== homeId).indexOf(cityId);
  return idx < 0 ? null : BRANCH_LEVELS[Math.min(idx, BRANCH_LEVELS.length - 1)]!;
}

export const CITIES: CityDef[] = [
  {
    id: 'bandung',
    name: 'Bandung',
    district: 'Gang Mawar, Dago',
    difficulty: 'normal',
    difficultyLabel: 'Seimbang (Normal)',
    difficultyBadge: '🟡 Seimbang',
    difficultyColor: '#b45309',
    difficultyBg: '#fef3c7',
    rentMult: 1.0,
    demandMult: 1.0,
    rivalQualityShift: 0,
    occMult: {},
    startCash: 15_000_000,
    startTenants: 2,
    tagline: 'Kota Kembang Sejuk & Dinamis',
    desc: 'Seimbang dan bersahabat untuk pemula; perpaduan mahasiswa kampus ternama dan pekerja kantor.',
  },
  {
    id: 'yogyakarta',
    name: 'Yogyakarta',
    district: 'Pogung, Sleman',
    difficulty: 'mudah',
    difficultyLabel: 'Santai (Mudah)',
    difficultyBadge: '🟢 Santai',
    difficultyColor: '#15803d',
    difficultyBg: '#dcfce7',
    rentMult: 0.85,
    demandMult: 1.15,
    rivalQualityShift: -4,
    occMult: { mahasiswa: 1.8, freelancer: 1.2, pekerja_pabrik: 0.5 },
    startCash: 25_000_000,
    startTenants: 3,
    tagline: 'Kawasan Pelajar Ramah & Hemat',
    desc: 'Biaya hidup murah, calon mahasiswa melimpah, dan modal awal melimpah. Sangat santai untuk pemula.',
  },
  {
    id: 'surabaya',
    name: 'Surabaya',
    district: 'Rungkut, Surabaya',
    difficulty: 'sulit',
    difficultyLabel: 'Menantang (Sulit)',
    difficultyBadge: '🟠 Menantang',
    difficultyColor: '#c2410c',
    difficultyBg: '#ffedd5',
    rentMult: 1.1,
    demandMult: 1.0,
    rivalQualityShift: 3,
    occMult: { pekerja_pabrik: 1.8, karyawan: 1.4, perawat: 1.25, mahasiswa: 0.8 },
    startCash: 10_000_000,
    startTenants: 1,
    tagline: 'Sentra Industri & Bisnis Cepat',
    desc: 'Didominasi pekerja pabrik dan karyawan. Cuaca terik butuh fasilitas prima, perputaran cepat & persaingan ketat.',
  },
  {
    id: 'jakarta',
    name: 'Jakarta',
    district: 'Setiabudi, Jaksel',
    difficulty: 'sulit',
    difficultyLabel: 'Hardcore (Sangat Sulit)',
    difficultyBadge: '🔴 Hardcore',
    difficultyColor: '#b91c1c',
    difficultyBg: '#fee2e2',
    rentMult: 1.35,
    demandMult: 1.05,
    rivalQualityShift: 8,
    occMult: { karyawan: 1.9, freelancer: 1.3, ojol: 1.2, mahasiswa: 0.55 },
    startCash: 8_000_000,
    startTenants: 1,
    tagline: 'Metropolitan Ibu Kota Bertarif Tinggi',
    desc: 'Potensi omset sewa tertinggi, namun modal ketat, biaya operasional mahal, dan saingan kelas kakap.',
  },
];

export const CITY_BY_ID = Object.fromEntries(CITIES.map((c) => [c.id, c])) as Record<CityId, CityDef>;

export const cityOf = (state: Pick<GameState, 'meta'>): CityDef =>
  CITY_BY_ID[state.meta.cityId] ?? CITY_BY_ID[DEFAULT_CITY];
