import { CITIES } from '../data/cities';
import type { CityId } from '../engine/types';

export interface WeeklyChallengeInfo {
  weekKey: string;
  seed: string;
  cityId: CityId;
  targetDays: number;
}

/** Hitung minggu ISO UTC (mis. `2026-W48`) untuk seed mingguan global yang konsisten. */
export function isoWeekKey(now = new Date()): string {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function weeklyChallengeInfo(now = new Date()): WeeklyChallengeInfo {
  const weekKey = isoWeekKey(now);
  let hash = 0;
  for (let i = 0; i < weekKey.length; i++) hash = (hash * 31 + weekKey.charCodeAt(i)) >>> 0;
  const city = CITIES[hash % CITIES.length]!;
  return {
    weekKey,
    seed: `PEKAN-${weekKey.replace('-', '')}`,
    cityId: city.id,
    targetDays: 180,
  };
}
