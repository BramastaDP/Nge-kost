import type { GameState } from '../engine/types';

/** Kenaikan harga wajar dari fasilitas bersama yang sudah dibangun. */
export const COMMON_RENT_PREMIUM: Record<string, number> = {
  wifi_cepat: 0.03, dapur_bersama: 0.02, mesin_cuci: 0.02, parkir: 0.015, cctv: 0.01, taman: 0.01, jemuran: 0.005,
};
/** Kenaikan harga wajar dari tingkat bangunan (Sederhana, Nyaman, Premium). */
export const TIER_RENT_PREMIUM = [0, 0.04, 0.09];

/** Total kenaikan harga wajar semua kamar karena kualitas bangunan dan fasilitas bersama. */
export function buildingRentPremium(state: Pick<GameState, 'properties'>): number {
  const prop = state.properties[0];
  if (!prop) return 0;
  const common = (prop.common ?? []).reduce((a, id) => a + (COMMON_RENT_PREMIUM[id] ?? 0), 0);
  const tier = TIER_RENT_PREMIUM[Math.max(0, Math.min(TIER_RENT_PREMIUM.length - 1, prop.tier ?? 0))] ?? 0;
  return common + tier;
}
