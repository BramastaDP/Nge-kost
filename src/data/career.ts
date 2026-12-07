export interface CareerTier {
  id: 'pemula' | 'mapan' | 'kota' | 'taipan' | 'legenda' | 'maharaja';
  /** Syarat (semua harus terpenuhi). */
  level: number;
  netWorth: number;
  reputation: number;
  branches: number;
  /** Hari bertahan minimal sejak mulai. */
  days: number;
  reward: { cash: number; xp: number };
}

/** Jenjang karier juragan: tujuan jangka panjang dari kost kecil sampai legenda kota. */
export const CAREER_TIERS: CareerTier[] = [
  { id: 'pemula', level: 1, netWorth: 0, reputation: 0, branches: 0, days: 0, reward: { cash: 0, xp: 0 } },
  { id: 'mapan', level: 4, netWorth: 40_000_000, reputation: 55, branches: 0, days: 0, reward: { cash: 2_000_000, xp: 80 } },
  { id: 'kota', level: 8, netWorth: 150_000_000, reputation: 65, branches: 1, days: 0, reward: { cash: 8_000_000, xp: 200 } },
  { id: 'taipan', level: 11, netWorth: 400_000_000, reputation: 75, branches: 2, days: 540, reward: { cash: 25_000_000, xp: 400 } },
  { id: 'legenda', level: 13, netWorth: 900_000_000, reputation: 85, branches: 3, days: 1095, reward: { cash: 100_000_000, xp: 1000 } },
  // Setelah Legenda: tujuan lanjutan bagi yang terus bermain.
  { id: 'maharaja', level: 15, netWorth: 4_000_000_000, reputation: 92, branches: 3, days: 1825, reward: { cash: 400_000_000, xp: 2000 } },
];
