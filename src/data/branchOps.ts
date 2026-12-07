import type { BranchRoomKind, CityId, OccupationId, RegionId } from '../engine/types';

/** Pengali harga pasar tiap jenis kamar pondok. */
export const BRANCH_KIND_MULT: Record<BranchRoomKind, number> = { bilik: 0.75, ac: 1.0, paviliun: 1.4 };

/** Susunan 8 kamar pondok cabang: nama, jenis. */
export const BRANCH_LAYOUT: readonly { name: string; kind: BranchRoomKind }[] = [
  { name: 'Bilik Melati', kind: 'bilik' },
  { name: 'Bilik Mawar', kind: 'bilik' },
  { name: 'Bilik Kenanga', kind: 'bilik' },
  { name: 'Bilik Cempaka', kind: 'bilik' },
  { name: 'Kamar Sekar', kind: 'ac' },
  { name: 'Kamar Arum', kind: 'ac' },
  { name: 'Kamar Kinanti', kind: 'ac' },
  { name: 'Paviliun Joglo', kind: 'paviliun' },
];

/** Asal daerah penghuni dan bauran pekerjaan khas tiap kota (Yogyakarta = kota pelajar). */
export const CITY_PROFILE: Partial<Record<CityId, { regions: RegionId[]; jobs: readonly (readonly [OccupationId, number])[] }>> = {
  yogyakarta: { regions: ['jawa'], jobs: [['mahasiswa', 70], ['karyawan', 8], ['freelancer', 8], ['ojol', 4], ['guru_honorer', 5], ['perawat', 5]] },
  bandung: { regions: ['sunda'], jobs: [['mahasiswa', 38], ['karyawan', 24], ['freelancer', 16], ['pekerja_pabrik', 10], ['ojol', 6], ['perawat', 6]] },
  surabaya: { regions: ['jawa', 'madura'], jobs: [['karyawan', 32], ['pekerja_pabrik', 24], ['mahasiswa', 20], ['ojol', 10], ['freelancer', 8], ['perawat', 6]] },
};

export interface BranchActivityDef {
  id: string;
  /** Biaya dasar (sebelum inflasi). */
  cost: number;
  cooldownDays: number;
  mood: number;
  clean: number;
  rep: number;
}

/** Kegiatan pondok: kebersamaan khas anak kost. */
export const BRANCH_ACTIVITIES: readonly BranchActivityDef[] = [
  { id: 'ngangkring', cost: 150_000, cooldownDays: 3, mood: 6, clean: 0, rep: 0.5 },
  { id: 'kerja_bakti', cost: 0, cooldownDays: 7, mood: 3, clean: 25, rep: 0.3 },
  { id: 'selamatan', cost: 450_000, cooldownDays: 30, mood: 12, clean: 0, rep: 1.5 },
];
