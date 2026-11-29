import type { GameDate } from '../engine/calendar';
import { pushMessage, type Ctx } from '../engine/helpers';
import type { GameState } from '../engine/types';
import { ACHIEVEMENTS, TIER_XP, type AchievementDef } from '../data/achievements';
import { addJournal } from './journal';
import { addXp, bump } from './progress';
import type { System } from './types';

export interface AchievementStatus {
  def: AchievementDef;
  unlocked: boolean;
  date?: GameDate;
}

export function achievementStatuses(state: GameState): AchievementStatus[] {
  return ACHIEVEMENTS.map((def) => {
    const date = state.achievements.unlocked[def.id];
    return { def, unlocked: !!date, date };
  });
}

function checkAchievements(state: GameState, ctx: Ctx): void {
  for (const def of ACHIEVEMENTS) {
    if (state.achievements.unlocked[def.id]) continue;
    if (!def.check(state)) continue;
    state.achievements.unlocked[def.id] = { ...state.clock.date };
    addJournal(state, {
      kind: 'prestasi',
      textKey: 'journal.achievement',
      params: { name: `ach.${def.id}` },
    });
    pushMessage(state, ctx, {
      from: 'Kabar Kost',
      kind: 'info',
      textKey: 'msg.achievement_unlocked',
      params: { name: `ach.${def.id}`, xp: TIER_XP[def.tier] },
    });
    addXp(state, ctx, TIER_XP[def.tier]);
  }
}

export const achievementsSystem: System = {
  id: 'achievements',

  onDay(state, ctx) {
    checkAchievements(state, ctx);
  },

  // Setelah finance & economy agar laporan bulan lalu dan riwayat pasar sudah tercatat.
  onMonthStart(state, ctx) {
    const lastReport = state.finance.reports.at(-1);
    const lastMarket = state.market.history.at(-1);
    if (lastReport && lastReport.net > 0 && lastMarket?.regime === 'resesi') {
      bump(state, 'resesiProfit');
    }
    checkAchievements(state, ctx);
  },
};
