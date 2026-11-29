import type { Rival } from '../engine/types';

/** Kost saingan di kawasan. `rv1` digambar di peta. */
export const RIVAL_TEMPLATES: Omit<Rival, 'rent' | 'occupancy' | 'promoUntilDay'>[] = [
  { id: 'rv1', name: 'Kost Pak Joko', owner: 'Pak Joko', rooms: 8, strategy: 'murah', quality: 52, reputation: 54 },
  { id: 'rv2', name: 'Griya Anyar', owner: 'Bu Rina', rooms: 10, strategy: 'mewah', quality: 82, reputation: 74 },
  { id: 'rv3', name: 'Kost Putri Melati Indah', owner: 'Bu Hesti', rooms: 7, strategy: 'seimbang', quality: 68, reputation: 64 },
];

/** Kost saingan awal, harganya mengikuti pasar. */
export function initialRivals(marketRent: number): Rival[] {
  return RIVAL_TEMPLATES.map((t) => ({
    ...t,
    rent: Math.round((marketRent * STRATEGY_RENT[t.strategy]! * (0.9 + 0.2 * (t.quality / 100))) / 10_000) * 10_000,
    occupancy: 0.75,
    promoUntilDay: 0,
  }));
}

/** Pengali sewa terhadap pasar menurut strategi. */
export const STRATEGY_RENT: Record<string, number> = { murah: 0.86, seimbang: 1.0, mewah: 1.22 };
