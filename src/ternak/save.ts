import { DEFAULT_UPGRADES, LEVELS, UPGRADES } from './catalog';
import type { Medal, TernakSave, UpgradeId } from './types';

export const TERNAK_SAVE_KEY = 'ternak:save:v1';

const MEDAL_RANK: Record<Medal, number> = { bronze: 1, silver: 2, gold: 3 };

export function freshSave(): TernakSave {
  return {
    v: 1,
    highestUnlocked: 1,
    stars: 0,
    totalStarsEarned: 0,
    records: {},
    upgrades: { ...DEFAULT_UPGRADES },
    muted: false,
    stats: { levelsCleared: 0, totalCoinsEarned: 0, pestsCaught: 0 },
  };
}

export function loadTernakSave(): TernakSave {
  try {
    const raw = window.localStorage?.getItem(TERNAK_SAVE_KEY);
    if (!raw) return freshSave();
    const p = JSON.parse(raw) as Partial<TernakSave>;
    if (!p || typeof p !== 'object') return freshSave();
    return {
      v: 1,
      highestUnlocked: Math.max(1, Math.min(LEVELS.length, Number(p.highestUnlocked) || 1)),
      stars: Math.max(0, Number(p.stars) || 0),
      totalStarsEarned: Math.max(0, Number(p.totalStarsEarned) || 0),
      records: p.records && typeof p.records === 'object' ? p.records : {},
      upgrades: { ...DEFAULT_UPGRADES, ...(p.upgrades ?? {}) },
      muted: !!p.muted,
      stats: {
        levelsCleared: Number(p.stats?.levelsCleared) || 0,
        totalCoinsEarned: Number(p.stats?.totalCoinsEarned) || 0,
        pestsCaught: Number(p.stats?.pestsCaught) || 0,
      },
    };
  } catch {
    return freshSave();
  }
}

export function persistTernakSave(save: TernakSave): void {
  try {
    window.localStorage?.setItem(TERNAK_SAVE_KEY, JSON.stringify(save));
  } catch { /* abaikan di mode privasi */ }
}

/** Catat kemenangan level, hitung bintang tambahan bila rekor meningkat, dan buka level berikutnya. */
export function recordLevelWin(
  save: TernakSave,
  levelId: number,
  medal: Medal,
  elapsedSec: number,
  starsForMedal: number,
  coinsEarned: number,
  pestsCaught: number,
): { next: TernakSave; starsAwarded: number } {
  const prev = save.records[levelId];
  const prevStars = prev
    ? prev.medal === 'gold'
      ? LEVELS[levelId - 1]!.starsGold
      : prev.medal === 'silver'
        ? LEVELS[levelId - 1]!.starsSilver
        : LEVELS[levelId - 1]!.starsBronze
    : 0;
  // Bonus mengulang level selalu memberi minimal 25% bintang (atau selisih penuh saat naik medali!)
  const starsAwarded = !prev
    ? starsForMedal
    : Math.max(Math.round(starsForMedal * 0.25), starsForMedal - prevStars);

  const bestMedal = prev && MEDAL_RANK[prev.medal] > MEDAL_RANK[medal] ? prev.medal : medal;
  const bestSec = prev ? Math.min(prev.bestSec, elapsedSec) : elapsedSec;

  const next: TernakSave = {
    ...save,
    highestUnlocked: Math.min(LEVELS.length, Math.max(save.highestUnlocked, levelId + 1)),
    stars: save.stars + starsAwarded,
    totalStarsEarned: save.totalStarsEarned + starsAwarded,
    records: { ...save.records, [levelId]: { medal: bestMedal, bestSec } },
    stats: {
      levelsCleared: save.stats.levelsCleared + 1,
      totalCoinsEarned: save.stats.totalCoinsEarned + coinsEarned,
      pestsCaught: save.stats.pestsCaught + pestsCaught,
    },
  };
  return { next, starsAwarded };
}

export function buyUpgrade(save: TernakSave, id: UpgradeId): TernakSave | null {
  const def = UPGRADES[id];
  const cur = save.upgrades[id];
  if (cur >= def.maxLevel) return null;
  const idx = id === 'kucing' || id === 'anjing' ? cur : cur - 1;
  const cost = def.costs[idx];
  if (cost === undefined || save.stars < cost) return null;
  return {
    ...save,
    stars: save.stars - cost,
    upgrades: { ...save.upgrades, [id]: cur + 1 },
  };
}
