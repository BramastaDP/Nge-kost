import type { GameState } from '../engine/types';
import { claimableMissions } from '../systems/progress';
import { lowSupplyCount } from '../systems/supplies';
import type { HudIconName } from './icons';

/** Satu aplikasi di HP juragan. `sheet` = panel yang dibuka; 'pengaturan' dibuka di dalam HP itu sendiri. */
export interface PhoneApp {
  id: string;
  sheet: string;
  icon: HudIconName;
  /** Kunci i18n label. */
  label: string;
  badge: number;
  /** Titik merah tanpa angka (mis. absen harian belum diambil). */
  dot?: boolean;
}

/**
 * Aplikasi yang tinggal di HP: yang dipakai berkala atau jarang. Pesan, Tagih, Saran, dan navigasi bawah sengaja
 * tetap di luar karena dipakai terus dan harus satu ketukan.
 */
export function phoneApps(g: GameState, dailyReady: boolean): PhoneApp[] {
  const supplies = g.supplies ? lowSupplyCount(g) : 0;
  return [
    { id: 'misi', sheet: 'misi', icon: 'misi', label: 'side.misi', badge: claimableMissions(g) },
    { id: 'berlian', sheet: 'berlian', icon: 'trophy', label: 'hp.diamonds', badge: 0 },
    { id: 'toko', sheet: 'toko', icon: 'toko', label: 'side.toko', badge: 0 },
    { id: 'hias', sheet: 'hias', icon: 'hias', label: 'side.hias', badge: 0 },
    { id: 'usaha', sheet: 'stok', icon: 'stok', label: 'side.usaha', badge: supplies },
    { id: 'juragan', sheet: 'juragan', icon: 'juragan', label: 'side.juragan', badge: 0 },
    { id: 'peringkat', sheet: 'online', icon: 'trophy', label: 'hp.rank', badge: 0 },
    { id: 'absen', sheet: 'hadiah', icon: 'gift', label: 'hp.daily', badge: 0, dot: dailyReady },
    { id: 'baru', sheet: 'whatsnew', icon: 'tips', label: 'hp.news', badge: 0 },
    { id: 'redeem', sheet: 'redeem', icon: 'gift', label: 'hp.redeem', badge: 0 },
    { id: 'pengaturan', sheet: 'pengaturan', icon: 'sound', label: 'hp.settings', badge: 0 },
    { id: 'panduan', sheet: 'panduan', icon: 'tips', label: 'hp.guide', badge: 0 },
    { id: 'masukan', sheet: 'masukan', icon: 'pesan', label: 'hp.feedback', badge: 0 },
    { id: 'menu', sheet: 'menu', icon: 'menu', label: 'side.menu', badge: 0 },
  ];
}

/** Lencana gabungan di ikon HP: misi yang bisa diklaim + stok menipis + absen belum diambil. */
export const phoneBadge = (apps: PhoneApp[]): number => apps.reduce((a, x) => a + x.badge + (x.dot ? 1 : 0), 0);
