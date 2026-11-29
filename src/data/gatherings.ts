import type { Tenant } from '../engine/types';

export interface GatheringDef {
  id: string;
  icon: string;
  /** Biaya tetap + per kepala penghuni (Rupiah, sebelum inflasi). */
  cost: number;
  perHead: number;
  cooldown: number;
  minTenants: number;
  /** Perubahan kedekatan antar pesertanya (pasangan yang bermusuhan malah cekcok). */
  affinity: number;
  sat: number;
  stress: number;
  rep: number;
  /** Tambahan kebersihan semua kamar. */
  clean?: number;
  /** Peluang hadir (0-1) untuk penghuni tertentu. */
  attend(t: Tenant): number;
}

const social = (t: Tenant): number =>
  0.4 + t.sociability / 150 + (t.traits.includes('ramah') ? 0.15 : 0) - (t.traits.includes('pendiam') ? 0.15 : 0);

export const GATHERINGS: GatheringDef[] = [
  { id: 'makan_bersama', icon: '🍛', cost: 100_000, perHead: 25_000, cooldown: 30, minTenants: 3, affinity: 6, sat: 4, stress: -3, rep: 0.3, attend: social },
  { id: 'arisan', icon: '🧕', cost: 40_000, perHead: 0, cooldown: 30, minTenants: 4, affinity: 4, sat: 2, stress: -1, rep: 0.2, attend: (t) => social(t) + 0.1 },
  { id: 'nonton_bareng', icon: '📺', cost: 60_000, perHead: 10_000, cooldown: 14, minTenants: 2, affinity: 5, sat: 3, stress: -2, rep: 0, attend: (t) => social(t) - (t.schedule === 'shift_malam' || t.schedule === 'ojol' ? 0.3 : 0) },
  {
    id: 'kerja_bakti', icon: '🧹', cost: 30_000, perHead: 5_000, cooldown: 45, minTenants: 3, affinity: 3, sat: -1, stress: 1, rep: 0.5, clean: 12,
    attend: (t) => 0.45 + (t.traits.includes('rapi') ? 0.25 : 0) - (t.traits.includes('jorok') ? 0.25 : 0) - (t.traits.includes('nokturnal') ? 0.1 : 0),
  },
  { id: 'pengajian', icon: '🕌', cost: 50_000, perHead: 10_000, cooldown: 30, minTenants: 2, affinity: 8, sat: 3, stress: -4, rep: 0.3, attend: (t) => (t.traits.includes('religius') ? 0.9 : 0.15) },
];

export const GATHERING_BY_ID = Object.fromEntries(GATHERINGS.map((g) => [g.id, g])) as Record<string, GatheringDef>;
