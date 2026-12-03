import type { Room } from '../engine/types';

export interface RoomUpgrade {
  id: string;
  icon: string;
  /** Rupiah sebelum inflasi. */
  cost: number;
  /** 0 = langsung jadi; >0 = hari renovasi (kamar tak bisa disewakan, penghuni terganggu). */
  days: number;
  kind: 'facility' | 'bathroom' | 'paint' | 'overhaul';
  /** Id fasilitas yang ditambahkan (kind 'facility'). */
  facility?: string;
  /** Syarat kamar; kembalikan false untuk menyembunyikan/menonaktifkan. */
  requires?(r: Room): boolean;
}

export const ROOM_UPGRADES: RoomUpgrade[] = [
  { id: 'kipas', icon: '🌀', cost: 150_000, days: 0, kind: 'facility', facility: 'kipas' },
  { id: 'ac', icon: '❄️', cost: 3_200_000, days: 0, kind: 'facility', facility: 'ac' },
  { id: 'meja', icon: '🪑', cost: 350_000, days: 0, kind: 'facility', facility: 'meja' },
  { id: 'lemari', icon: '🚪', cost: 600_000, days: 0, kind: 'facility', facility: 'lemari' },
  { id: 'jendela', icon: '🪟', cost: 700_000, days: 0, kind: 'facility', facility: 'jendela' },
  { id: 'ventilasi', icon: '💨', cost: 250_000, days: 0, kind: 'facility', facility: 'ventilasi' },
  { id: 'water_heater', icon: '🚿', cost: 1_400_000, days: 0, kind: 'facility', facility: 'water_heater', requires: (r) => r.bathroom === 'dalam' },
  { id: 'led', icon: '💡', cost: 120_000, days: 0, kind: 'facility', facility: 'led' },
  { id: 'keran_hemat', icon: '🚰', cost: 400_000, days: 0, kind: 'facility', facility: 'keran_hemat' },
  { id: 'kamar_mandi_dalam', icon: '🛁', cost: 7_500_000, days: 0, kind: 'bathroom', requires: (r) => r.bathroom === 'luar' },
  { id: 'cat_ulang', icon: '🎨', cost: 600_000, days: 0, kind: 'paint' },
  { id: 'renovasi_total', icon: '🏗️', cost: 4_000_000, days: 0, kind: 'overhaul' },
];

export const UPGRADE_BY_ID = Object.fromEntries(ROOM_UPGRADES.map((u) => [u.id, u])) as Record<string, RoomUpgrade>;

/** Nilai fasilitas untuk kepuasan penghuni. */
export const FACILITY_VALUE: Record<string, number> = {
  ac: 6, kipas: 2, kasur: 3, lemari: 2, meja: 2, jendela: 2, ventilasi: 1, water_heater: 3, led: 1, keran_hemat: 0,
};

/** Kenaikan harga wajar karena fasilitas (dipakai menilai apakah sewa sepadan & menaikkan sewa otomatis saat upgrade). */
export const FACILITY_PREMIUM: Record<string, number> = {
  ac: 0.1, water_heater: 0.04, jendela: 0.025, meja: 0.02, lemari: 0.02, kipas: 0.015, ventilasi: 0.015, led: 0.01, keran_hemat: 0.01,
};

export const facilityPremium = (facilities: string[]): number =>
  facilities.reduce((a, f) => a + (FACILITY_PREMIUM[f] ?? 0), 0);

/** Pengali pemakaian listrik dan air dari fasilitas hemat. */
export const kwhFactor = (r: Pick<Room, 'facilities'>): number => (r.facilities.includes('led') ? 0.88 : 1);
export const waterFactor = (r: Pick<Room, 'facilities'>): number => (r.facilities.includes('keran_hemat') ? 0.75 : 1);
