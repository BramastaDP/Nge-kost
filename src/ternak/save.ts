import { DEFAULT_UPGRADES, LEVELS, TROPHIES, TROPHY_ORDER, UPGRADES } from './catalog';
import type { FarmState, Medal, TernakSave, TrophyId, UpgradeId } from './types';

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
    bgmMuted: false,
    trophies: [],
    endlessBestScore: 0,
    endlessBestSec: 0,
    stats: {
      levelsCleared: 0,
      totalCoinsEarned: 0,
      pestsCaught: 0,
      perfectWins: 0,
      maxCombo: 0,
      factoriesUpgraded: 0,
      boluMade: 0,
      martabakMade: 0,
      kejuMade: 0,
    },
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
      bgmMuted: !!p.bgmMuted,
      trophies: Array.isArray(p.trophies) ? (p.trophies.filter((x) => typeof x === 'string') as TrophyId[]) : [],
      endlessBestScore: Math.max(0, Number(p.endlessBestScore) || 0),
      endlessBestSec: Math.max(0, Number(p.endlessBestSec) || 0),
      stats: {
        levelsCleared: Number(p.stats?.levelsCleared) || 0,
        totalCoinsEarned: Number(p.stats?.totalCoinsEarned) || 0,
        pestsCaught: Number(p.stats?.pestsCaught) || 0,
        perfectWins: Number(p.stats?.perfectWins) || 0,
        maxCombo: Number(p.stats?.maxCombo) || 0,
        factoriesUpgraded: Number(p.stats?.factoriesUpgraded) || 0,
        boluMade: Number(p.stats?.boluMade) || 0,
        martabakMade: Number(p.stats?.martabakMade) || 0,
        kejuMade: Number(p.stats?.kejuMade) || 0,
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

/** Periksa apakah ada piala baru yang terbuka dan otomatis berikan hadiah ⭐ Bintang. */
export function evaluateTrophies(save: TernakSave): { next: TernakSave; unlocked: TrophyId[]; bonusStars: number } {
  const owned = new Set<TrophyId>(save.trophies);
  const goldCount = Object.values(save.records).filter((r) => r.medal === 'gold').length;
  const checks: Record<TrophyId, boolean> = {
    panen_pertama: save.stats.levelsCleared >= 1,
    pawang_hama: save.stats.pestsCaught >= 10,
    anti_lapar: save.stats.perfectWins >= 3,
    kombo_kilat: save.stats.maxCombo >= 5,
    ahli_pabrik: save.stats.factoriesUpgraded >= 5,
    juragan_bolu: save.stats.boluMade >= 10,
    juragan_martabak: save.stats.martabakMade >= 10,
    raja_keju: save.stats.kejuMade >= 10,
    tahan_endless: save.endlessBestScore >= 2500,
    kolektor_emas: goldCount >= 10,
  };
  const unlocked: TrophyId[] = [];
  let bonusStars = 0;
  for (const id of TROPHY_ORDER) {
    if (!owned.has(id) && checks[id]) {
      owned.add(id);
      unlocked.push(id);
      bonusStars += TROPHIES[id].rewardStars;
    }
  }
  if (unlocked.length === 0) return { next: save, unlocked: [], bonusStars: 0 };
  return {
    next: {
      ...save,
      trophies: Array.from(owned),
      stars: save.stars + bonusStars,
      totalStarsEarned: save.totalStarsEarned + bonusStars,
    },
    unlocked,
    bonusStars,
  };
}

export interface RunTelemetry {
  animalsLost?: number;
  maxCombo?: number;
  factoriesUpgraded?: number;
  boluMade?: number;
  martabakMade?: number;
  kejuMade?: number;
}

export const telemetryFromState = (st: FarmState): RunTelemetry => ({
  animalsLost: st.animalsLost,
  maxCombo: st.maxCombo,
  factoriesUpgraded: st.factoriesUpgraded,
  boluMade: st.collectedTotals.kue_bolu ?? 0,
  martabakMade: st.collectedTotals.martabak ?? 0,
  kejuMade: st.collectedTotals.keju ?? 0,
});

/** Catat kemenangan level, hitung bintang tambahan bila rekor meningkat, buka level berikutnya, dan cek piala. */
export function recordLevelWin(
  save: TernakSave,
  levelId: number,
  medal: Medal,
  elapsedSec: number,
  starsForMedal: number,
  coinsEarned: number,
  pestsCaught: number,
  extra: RunTelemetry = {},
): { next: TernakSave; starsAwarded: number; unlockedTrophies: TrophyId[]; trophyStars: number } {
  const prev = save.records[levelId];
  const prevStars = prev
    ? prev.medal === 'gold'
      ? LEVELS[levelId - 1]!.starsGold
      : prev.medal === 'silver'
        ? LEVELS[levelId - 1]!.starsSilver
        : LEVELS[levelId - 1]!.starsBronze
    : 0;
  const starsAwarded = !prev
    ? starsForMedal
    : Math.max(Math.round(starsForMedal * 0.25), starsForMedal - prevStars);

  const bestMedal = prev && MEDAL_RANK[prev.medal] > MEDAL_RANK[medal] ? prev.medal : medal;
  const bestSec = prev ? Math.min(prev.bestSec, elapsedSec) : elapsedSec;

  const baseNext: TernakSave = {
    ...save,
    highestUnlocked: Math.min(LEVELS.length, Math.max(save.highestUnlocked, levelId + 1)),
    stars: save.stars + starsAwarded,
    totalStarsEarned: save.totalStarsEarned + starsAwarded,
    records: { ...save.records, [levelId]: { medal: bestMedal, bestSec } },
    stats: {
      levelsCleared: save.stats.levelsCleared + 1,
      totalCoinsEarned: save.stats.totalCoinsEarned + coinsEarned,
      pestsCaught: save.stats.pestsCaught + pestsCaught,
      perfectWins: save.stats.perfectWins + ((extra.animalsLost ?? 1) === 0 ? 1 : 0),
      maxCombo: Math.max(save.stats.maxCombo, extra.maxCombo ?? 0),
      factoriesUpgraded: save.stats.factoriesUpgraded + (extra.factoriesUpgraded ?? 0),
      boluMade: save.stats.boluMade + (extra.boluMade ?? 0),
      martabakMade: save.stats.martabakMade + (extra.martabakMade ?? 0),
      kejuMade: save.stats.kejuMade + (extra.kejuMade ?? 0),
    },
  };
  const evaluated = evaluateTrophies(baseNext);
  return {
    next: evaluated.next,
    starsAwarded,
    unlockedTrophies: evaluated.unlocked,
    trophyStars: evaluated.bonusStars,
  };
}

/** Catat sesi Mode Endless (skor tertinggi, bintang hadiah, & cek piala). */
export function recordEndlessRun(
  save: TernakSave,
  score: number,
  elapsedSec: number,
  coinsEarned: number,
  pestsCaught: number,
  extra: RunTelemetry = {},
): { next: TernakSave; starsAwarded: number; isNewBest: boolean; unlockedTrophies: TrophyId[]; trophyStars: number } {
  const isNewBest = score > save.endlessBestScore;
  const starsAwarded = Math.min(180, Math.floor(score / 85));
  const baseNext: TernakSave = {
    ...save,
    stars: save.stars + starsAwarded,
    totalStarsEarned: save.totalStarsEarned + starsAwarded,
    endlessBestScore: Math.max(save.endlessBestScore, score),
    endlessBestSec: Math.max(save.endlessBestSec, Math.floor(elapsedSec)),
    stats: {
      ...save.stats,
      totalCoinsEarned: save.stats.totalCoinsEarned + coinsEarned,
      pestsCaught: save.stats.pestsCaught + pestsCaught,
      maxCombo: Math.max(save.stats.maxCombo, extra.maxCombo ?? 0),
      factoriesUpgraded: save.stats.factoriesUpgraded + (extra.factoriesUpgraded ?? 0),
      boluMade: save.stats.boluMade + (extra.boluMade ?? 0),
      martabakMade: save.stats.martabakMade + (extra.martabakMade ?? 0),
      kejuMade: save.stats.kejuMade + (extra.kejuMade ?? 0),
    },
  };
  const evaluated = evaluateTrophies(baseNext);
  return {
    next: evaluated.next,
    starsAwarded,
    isNewBest,
    unlockedTrophies: evaluated.unlocked,
    trophyStars: evaluated.bonusStars,
  };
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
