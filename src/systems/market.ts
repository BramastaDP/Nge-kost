import type { GameState } from '../engine/types';

/** Kenaikan harga wajar dari fasilitas bersama yang sudah dibangun. */
export const COMMON_RENT_PREMIUM: Record<string, number> = {
  wifi_cepat: 0.03, dapur_bersama: 0.02, mesin_cuci: 0.02, parkir: 0.015, cctv: 0.01, taman: 0.01, jemuran: 0.005,
  lift: 0.05, rooftop: 0.015, ruang_tamu: 0.01, gym: 0.01, mushola: 0.005,
};
/** Pengali efek menurut level fasilitas (level 1 = 1, tiap level +50%). */
export const levelMult = (level: number): number => 1 + 0.5 * (Math.max(1, level) - 1);
export const commonLevelOf = (state: Pick<GameState, 'properties'>, id: string): number => {
  const prop = state.properties[0];
  return prop?.common.includes(id) ? Math.max(1, prop.commonLevel?.[id] ?? 1) : 0;
};
/** Kenaikan harga wajar dari tingkat bangunan (Sederhana, Nyaman, Premium). */
export const TIER_RENT_PREMIUM = [0, 0.04, 0.09];

/** Total kenaikan harga wajar semua kamar karena kualitas bangunan dan fasilitas bersama. */
export function buildingRentPremium(state: Pick<GameState, 'properties'>): number {
  const prop = state.properties[0];
  if (!prop) return 0;
  const common = (prop.common ?? []).reduce((a, id) => a + (COMMON_RENT_PREMIUM[id] ?? 0) * levelMult(prop.commonLevel?.[id] ?? 1), 0);
  const tier = TIER_RENT_PREMIUM[Math.max(0, Math.min(TIER_RENT_PREMIUM.length - 1, prop.tier ?? 0))] ?? 0;
  return common + tier;
}
