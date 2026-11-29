import { allRooms, clamp, fail, livingTenants, nextId, OK, pushMessage, type CommandResult, type Ctx } from '../engine/helpers';
import type { GameState, JuraganStyleId, LegacyGrade, LegacyRecord, RuleId } from '../engine/types';
import { gradeForScore, RETIRE_MIN_DAYS, RETIRE_MIN_LEVEL } from '../data/legacy';
import { levelOf } from '../data/progress';
import { ruleLevel } from '../data/rules';
import { marketAverageRent, playerAvgRent } from './economy';
import { netWorth } from './invest';
import { addJournal } from './journal';

export interface JuraganStyleInfo {
  id: JuraganStyleId;
  warmth: number;
  discipline: number;
  business: number;
}

export function juraganStyle(state: GameState): JuraganStyleInfo {
  const active = livingTenants(state).filter((t) => t.status === 'tinggal');
  const avgSat = active.length ? active.reduce((a, t) => a + t.satisfaction, 0) / active.length : 60;
  const avgComp = active.length ? active.reduce((a, t) => a + t.compliance, 0) / active.length : 60;
  const openViol = active.reduce((a, t) => a + t.openViolations.length, 0);
  const evicted = Object.values(state.tenants).filter((t) => t.leaveReason === 'diusir').length;
  const gatherings = state.stats.gatherings ?? 0;

  const warmth = Math.round(clamp(avgSat * 0.72 + Math.min(25, gatherings * 5) - evicted * 6, 0, 100));

  const strictSum = (Object.keys(state.rules) as RuleId[]).reduce((a, k) => a + ruleLevel(state.rules, k), 0);
  const discipline = Math.round(clamp(strictSum * 6 + avgComp * 0.45 - openViol * 5, 0, 100));

  const nw = Math.max(0, netWorth(state));
  const built = state.holdings.filter((h) => h.building).length;
  const business = Math.round(
    clamp((nw / 150_000_000) * 50 + state.holdings.length * 10 + built * 8 + state.warung.level * 10, 0, 100),
  );

  const rooms = allRooms(state);
  const occ = rooms.length ? rooms.filter((r) => r.tenantId).length / rooms.length : 0;
  const avgRent = playerAvgRent(state);
  const market = marketAverageRent(state);

  let id: JuraganStyleId = 'perintis';
  if (state.clock.elapsedDays >= 30) {
    if (business >= 65 && business >= warmth && business >= discipline) id = 'pebisnis_ulung';
    else if (discipline >= 65 && discipline > warmth) id = 'juragan_tegas';
    else if (warmth >= 65) id = 'pelindung_anak_kost';
    else if (avgRent > 0 && avgRent <= market * 1.02 && occ >= 0.75) id = 'juragan_rakyat';
  }

  return { id, warmth, discipline, business };
}

export interface LegacyBreakdown {
  wealth: number;
  reputation: number;
  achievements: number;
  stories: number;
  alumni: number;
  tenure: number;
  score: number;
  grade: LegacyGrade;
}

export function legacySummary(state: GameState): LegacyBreakdown {
  const nw = Math.max(0, netWorth(state));
  const wealth = Math.min(250, Math.round((nw / 200_000_000) * 250));
  const reputation = Math.min(200, Math.round(state.reputation * 2));
  const achievements = Math.min(210, Object.keys(state.achievements.unlocked).length * 15);
  const stories = Math.min(140, Object.keys(state.stories.completed).length * 35);
  const goodLeaves = Object.values(state.tenants).filter(
    (t) => t.status === 'pindah' && (t.leaveReason === 'lulus' || t.leaveReason === 'menikah'),
  ).length;
  const alumni = Math.min(100, goodLeaves * 20);
  const tenure = Math.min(100, Math.floor((state.clock.elapsedDays / 365) * 40));
  const score = wealth + reputation + achievements + stories + alumni + tenure;
  return {
    wealth,
    reputation,
    achievements,
    stories,
    alumni,
    tenure,
    score,
    grade: gradeForScore(score),
  };
}

export function buildLegacyRecord(state: GameState): LegacyRecord {
  const sum = legacySummary(state);
  const style = juraganStyle(state);
  return {
    id: nextId(state, 'leg'),
    generation: state.legacy.generation,
    kostName: state.properties[0]?.name ?? '',
    playerName: state.player.name,
    years: Math.round((state.clock.elapsedDays / 365) * 10) / 10,
    netWorth: netWorth(state),
    reputation: Math.round(state.reputation),
    level: levelOf(state.progress.xp),
    achievements: Object.keys(state.achievements.unlocked).length,
    storiesDone: Object.keys(state.stories.completed).length,
    score: sum.score,
    grade: sum.grade,
    style: style.id,
    retiredAt: { ...state.clock.date },
  };
}

export function canRetire(state: GameState): boolean {
  return !state.legacy.retired && (state.clock.elapsedDays >= RETIRE_MIN_DAYS || levelOf(state.progress.xp) >= RETIRE_MIN_LEVEL);
}

export function retireKost(state: GameState, ctx: Ctx): CommandResult {
  if (state.legacy.retired) return fail('err.already_retired');
  if (!canRetire(state)) return fail('err.cant_retire');
  const rec = buildLegacyRecord(state);
  state.legacy.retired = true;
  state.legacy.record = rec;
  addJournal(state, {
    kind: 'prestasi',
    textKey: 'journal.retired',
    params: { grade: `grade.${rec.grade}`, score: rec.score },
  });
  pushMessage(state, ctx, {
    from: 'Kabar Kost',
    kind: 'info',
    textKey: 'msg.retired',
    params: { grade: `grade.${rec.grade}`, score: rec.score },
  });
  return OK;
}
