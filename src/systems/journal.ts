import { monthsBetween } from '../engine/calendar';
import { nextId } from '../engine/helpers';
import type { GameState, JournalKind } from '../engine/types';

export const MAX_JOURNAL = 120;

export function addJournal(
  state: GameState,
  entry: { kind: JournalKind; textKey: string; params: Record<string, string | number> },
): void {
  state.journal.entries.push({
    id: nextId(state, 'jrn'),
    date: { ...state.clock.date },
    kind: entry.kind,
    textKey: entry.textKey,
    params: entry.params,
  });
  if (state.journal.entries.length > MAX_JOURNAL) {
    state.journal.entries.splice(0, state.journal.entries.length - MAX_JOURNAL);
  }
}

export interface AlumniSummary {
  totalTenants: number;
  living: number;
  alumni: number;
  goodLeaves: number;
  badLeaves: number;
  longestStayMonths: number;
  longestTenantName: string;
  bestMonthlyNet: number;
  bestMonthlyPeriod: string;
}

export function alumniSummary(state: GameState): AlumniSummary {
  const all = Object.values(state.tenants);
  const living = all.filter((t) => t.status !== 'pindah').length;
  const alumniList = all.filter((t) => t.status === 'pindah');
  let goodLeaves = 0;
  let badLeaves = 0;
  let longestStayMonths = 0;
  let longestTenantName = '';

  for (const t of all) {
    const endDate = t.status === 'pindah' && t.leaveOn ? t.leaveOn : state.clock.date;
    const months = Math.max(0, monthsBetween(t.moveIn, endDate));
    if (months > longestStayMonths) {
      longestStayMonths = months;
      longestTenantName = t.name;
    }
    if (t.status === 'pindah') {
      if (t.leaveReason === 'lulus' || t.leaveReason === 'menikah') goodLeaves++;
      else if (
        t.leaveReason === 'kabur'
        || t.leaveReason === 'diusir'
        || t.leaveReason === 'tidak_betah'
        || t.leaveReason === 'pindah_saingan'
      ) {
        badLeaves++;
      }
    }
  }

  let bestMonthlyNet = 0;
  let bestMonthlyPeriod = '';
  for (const r of state.finance.reports) {
    if (!bestMonthlyPeriod || r.net > bestMonthlyNet) {
      bestMonthlyNet = r.net;
      bestMonthlyPeriod = r.period;
    }
  }

  return {
    totalTenants: all.length,
    living,
    alumni: alumniList.length,
    goodLeaves,
    badLeaves,
    longestStayMonths,
    longestTenantName,
    bestMonthlyNet,
    bestMonthlyPeriod,
  };
}
