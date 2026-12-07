import type { BuildingKind, CityId } from '../engine/types';

/**
 * Ekonomi khas kota: kalender yang menggerakkan permintaan. Yogyakarta adalah kota pelajar dan wisata, jadi hunian kost
 * naik saat mahasiswa baru datang dan anjlok saat libur panjang, sementara usaha wisata (rental motor, homestay)
 * justru ramai saat libur. Jakarta tidak punya kalender seperti ini (pengali 1).
 */
export interface Season {
  id: string;
  /** Pengali hunian kost cabang. */
  kost: number;
  /** Pengali pendapatan per jenis usaha (kosong = 1). */
  kinds: Partial<Record<BuildingKind, number>>;
}

const MABA: Season = { id: 'maba', kost: 1.3, kinds: { burjo: 1.25, angkringan: 1.25, laundry: 1.2, fotokopi: 1.1, kafe: 1.1, rental_motor: 0.95, homestay: 0.9 } };
const KULIAH: Season = { id: 'kuliah', kost: 1.0, kinds: { fotokopi: 1.15, burjo: 1.05, angkringan: 1.05 } };
const LIBUR_AKHIR: Season = { id: 'libur_akhir', kost: 0.85, kinds: { burjo: 0.8, angkringan: 0.85, fotokopi: 0.7, laundry: 0.85, kafe: 1.15, rental_motor: 1.35, homestay: 1.45 } };
const GENAP: Season = { id: 'genap', kost: 1.15, kinds: { burjo: 1.1, angkringan: 1.1, laundry: 1.1, fotokopi: 1.0 } };
const UJIAN: Season = { id: 'ujian', kost: 1.0, kinds: { fotokopi: 1.45, burjo: 1.1, kafe: 1.1, angkringan: 1.05 } };
const LIBUR_PANJANG: Season = { id: 'libur_panjang', kost: 0.7, kinds: { burjo: 0.75, angkringan: 0.85, fotokopi: 0.9, laundry: 0.8, kafe: 1.1, rental_motor: 1.4, homestay: 1.4 } };

/** Bulan 1-12 -> musim Yogyakarta: ganjil mulai Agustus, libur akhir tahun, genap mulai Februari, ujian Mei, libur panjang Juni-Juli. */
const YOGYA_BY_MONTH: Record<number, Season> = {
  1: LIBUR_AKHIR, 2: GENAP, 3: KULIAH, 4: KULIAH, 5: UJIAN, 6: LIBUR_PANJANG,
  7: LIBUR_PANJANG, 8: MABA, 9: MABA, 10: KULIAH, 11: KULIAH, 12: LIBUR_AKHIR,
};

/**
 * Bandung: kota kampus (ITB, Unpad) sekaligus tujuan wisata akhir pekan dan belanja. Pengaruh musim lebih ringan
 * daripada Yogyakarta, tetapi kafe dan minimarket sangat terdorong libur panjang dan akhir tahun.
 */
const B_MABA: Season = { id: 'maba', kost: 1.15, kinds: { laundry: 1.15, minimarket: 1.08, kafe: 1.05 } };
const B_KULIAH: Season = { id: 'kuliah', kost: 1.0, kinds: { laundry: 1.05 } };
const B_UJIAN: Season = { id: 'ujian', kost: 1.0, kinds: { kafe: 1.15, minimarket: 1.05 } };
const B_LIBUR_AKHIR: Season = { id: 'libur_akhir', kost: 0.92, kinds: { kafe: 1.35, minimarket: 1.15, laundry: 0.9 } };
const B_GENAP: Season = { id: 'genap', kost: 1.08, kinds: { laundry: 1.08 } };
const B_LIBUR_PANJANG: Season = { id: 'libur_panjang', kost: 0.85, kinds: { kafe: 1.3, minimarket: 1.12, laundry: 0.88 } };
const BANDUNG_BY_MONTH: Record<number, Season> = {
  1: B_LIBUR_AKHIR, 2: B_GENAP, 3: B_KULIAH, 4: B_KULIAH, 5: B_UJIAN, 6: B_LIBUR_PANJANG,
  7: B_LIBUR_PANJANG, 8: B_MABA, 9: B_MABA, 10: B_KULIAH, 11: B_KULIAH, 12: B_LIBUR_AKHIR,
};

/** Surabaya: kota pelabuhan dan bisnis; hunian pekerja stabil, hanya sedikit terdorong tahun ajaran baru dan libur Lebaran/akhir tahun. */
const S_NORMAL: Season = { id: 'kuliah', kost: 1.0, kinds: { minimarket: 1.04 } };
const S_MABA: Season = { id: 'maba', kost: 1.08, kinds: { laundry: 1.1, minimarket: 1.06 } };
const S_LIBUR: Season = { id: 'libur_akhir', kost: 0.95, kinds: { kafe: 1.15, minimarket: 1.1 } };
const SURABAYA_BY_MONTH: Record<number, Season> = { 1: S_LIBUR, 2: S_NORMAL, 3: S_NORMAL, 4: S_NORMAL, 5: S_NORMAL, 6: S_NORMAL, 7: S_NORMAL, 8: S_MABA, 9: S_MABA, 10: S_NORMAL, 11: S_NORMAL, 12: S_LIBUR };

export function seasonOf(cityId: CityId, month: number): Season | null {
  if (cityId === 'surabaya') return SURABAYA_BY_MONTH[month] ?? null;
  if (cityId === 'yogyakarta') return YOGYA_BY_MONTH[month] ?? null;
  if (cityId === 'bandung') return BANDUNG_BY_MONTH[month] ?? null;
  return null;
}

export const kostSeasonMult = (cityId: CityId, month: number): number => seasonOf(cityId, month)?.kost ?? 1;
export const kindSeasonMult = (cityId: CityId, month: number, kind: BuildingKind): number => seasonOf(cityId, month)?.kinds[kind] ?? 1;

/** Peluang persaingan usaha bergantung kota: modal kecil di Yogyakarta membuat pesaing lebih cepat datang (angkringan paling gampang ditiru). */
export function rivalRateMult(cityId: CityId, kind: BuildingKind): number {
  if (cityId === 'bandung') return kind === 'kafe' ? 1.3 : kind === 'laundry' ? 1.1 : 1.05;
  if (cityId !== 'yogyakarta') return 1;
  return kind === 'angkringan' ? 1.6 : kind === 'burjo' || kind === 'fotokopi' ? 1.3 : kind === 'homestay' ? 0.8 : 1.15;
}
