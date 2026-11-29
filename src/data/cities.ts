import type { CityId, GameState, OccupationId } from '../engine/types';

export interface CityDef {
  id: CityId;
  name: string;
  district: string;
  rentMult: number;
  demandMult: number;
  rivalQualityShift: number;
  occMult: Partial<Record<OccupationId, number>>;
}

export const DEFAULT_CITY: CityId = 'bandung';

export const CITIES: CityDef[] = [
  {
    id: 'bandung',
    name: 'Bandung',
    district: 'Gang Mawar, Dago',
    rentMult: 1.0,
    demandMult: 1.0,
    rivalQualityShift: 0,
    occMult: {},
  },
  {
    id: 'yogyakarta',
    name: 'Yogyakarta',
    district: 'Pogung, Sleman',
    rentMult: 0.85,
    demandMult: 1.15,
    rivalQualityShift: -4,
    occMult: { mahasiswa: 1.8, freelancer: 1.2, pekerja_pabrik: 0.5 },
  },
  {
    id: 'jakarta',
    name: 'Jakarta',
    district: 'Setiabudi, Jaksel',
    rentMult: 1.35,
    demandMult: 1.05,
    rivalQualityShift: 8,
    occMult: { karyawan: 1.9, freelancer: 1.3, ojol: 1.2, mahasiswa: 0.55 },
  },
  {
    id: 'surabaya',
    name: 'Surabaya',
    district: 'Rungkut, Surabaya',
    rentMult: 1.1,
    demandMult: 1.0,
    rivalQualityShift: 3,
    occMult: { pekerja_pabrik: 1.8, karyawan: 1.4, perawat: 1.25, mahasiswa: 0.8 },
  },
];

export const CITY_BY_ID = Object.fromEntries(CITIES.map((c) => [c.id, c])) as Record<CityId, CityDef>;

export const cityOf = (state: Pick<GameState, 'meta'>): CityDef =>
  CITY_BY_ID[state.meta.cityId] ?? CITY_BY_ID[DEFAULT_CITY];
