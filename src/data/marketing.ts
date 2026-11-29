import type { OccupationId } from '../engine/types';

export interface ChannelDef {
  id: string;
  icon: string;
  /** Biaya sekali bayar (Rupiah, sebelum inflasi). */
  cost: number;
  days: number;
  /** Pengali kedatangan calon penghuni selama aktif. */
  mult: number;
  /** Pengali bobot pekerjaan calon penghuni (menarik segmen tertentu). */
  occ?: Partial<Record<OccupationId, number>>;
  /** Efektivitas bergantung pada kondisi kamar dan ulasan (foto iklan bagus). */
  quality?: boolean;
}

export const CHANNELS: ChannelDef[] = [
  { id: 'spanduk', icon: '🪧', cost: 200_000, days: 30, mult: 1.25 },
  {
    id: 'brosur_kampus', icon: '🎓', cost: 350_000, days: 14, mult: 1.15,
    occ: { mahasiswa: 3 },
  },
  {
    id: 'grup_kerja', icon: '💼', cost: 120_000, days: 21, mult: 1.1,
    occ: { karyawan: 2.2, pekerja_pabrik: 2.2, perawat: 2, guru_honorer: 1.6 },
  },
  { id: 'marketplace', icon: '📱', cost: 600_000, days: 30, mult: 1.6, quality: true },
];

export const CHANNEL_BY_ID = Object.fromEntries(CHANNELS.map((c) => [c.id, c])) as Record<string, ChannelDef>;

/** Batas total pengali dari semua saluran, supaya iklan tidak menyelesaikan semua masalah. */
export const MARKETING_CAP = 2.6;
