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

export function seasonOf(cityId: CityId, month: number): Season | null {
  return cityId === 'yogyakarta' ? YOGYA_BY_MONTH[month] ?? null : null;
}

export const kostSeasonMult = (cityId: CityId, month: number): number => seasonOf(cityId, month)?.kost ?? 1;
export const kindSeasonMult = (cityId: CityId, month: number, kind: BuildingKind): number => seasonOf(cityId, month)?.kinds[kind] ?? 1;

/** Peluang persaingan usaha bergantung kota: modal kecil di Yogyakarta membuat pesaing lebih cepat datang (angkringan paling gampang ditiru). */
export function rivalRateMult(cityId: CityId, kind: BuildingKind): number {
  if (cityId !== 'yogyakarta') return 1;
  return kind === 'angkringan' ? 1.6 : kind === 'burjo' || kind === 'fotokopi' ? 1.3 : kind === 'homestay' ? 0.8 : 1.15;
}
