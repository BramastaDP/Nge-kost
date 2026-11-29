import { allRooms, clamp, nextId, pushMessage } from '../engine/helpers';
import type { ChallengeId, GameState } from '../engine/types';
import { CHALLENGE_BY_ID, type ChallengeDef } from '../data/challenges';
import { annuity } from '../data/loans';
import { addJournal } from './journal';
import { addXp } from './progress';
import type { System } from './types';

export function applyChallengeSetup(state: GameState, id: ChallengeId): void {
  const def = CHALLENGE_BY_ID[id];
  state.challenge = {
    id,
    deadlineDay: def.deadlineDay,
    status: 'active',
    finishedDate: null,
  };

  if (id === 'kost_sepi') {
    const tenantIds = Object.keys(state.tenants);
    for (const tid of tenantIds.slice(1)) {
      const t = state.tenants[tid];
      if (t?.roomId) {
        const room = allRooms(state).find((r) => r.id === t.roomId);
        if (room) room.tenantId = null;
      }
      delete state.tenants[tid];
    }
    state.invoices = state.invoices.filter((i) => !!state.tenants[i.tenantId]);
    for (const r of allRooms(state)) {
      r.condition = 40;
      r.cleanliness = 45;
    }
    state.reputation = 35;
    state.finance.cash = 5_000_000;
  } else if (id === 'utang_menumpuk') {
    state.finance.cash = 3_000_000;
    const principal = 12_000_000;
    const rate = 0.018;
    const months = 12;
    state.loans.push({
      id: nextId(state, 'loan'),
      kind: 'koperasi',
      principal,
      remaining: principal,
      rate,
      termMonths: months,
      monthsLeft: months,
      installment: annuity(principal, rate, months),
      startDay: 0,
      missed: 0,
    });
  } else if (id === 'raja_kawasan') {
    for (const r of state.rivals) {
      r.quality = clamp(r.quality + 10, 0, 98);
    }
  }
}

export interface ChallengeProgressInfo {
  def: ChallengeDef;
  status: 'active' | 'won' | 'lost';
  daysLeft: number;
  pct: number;
  value: string;
}

export function challengeProgress(state: GameState): ChallengeProgressInfo | null {
  const ch = state.challenge;
  if (!ch) return null;
  const def = CHALLENGE_BY_ID[ch.id];
  const p = def.progress(state);
  return {
    def,
    status: ch.status,
    daysLeft: Math.max(0, ch.deadlineDay - state.clock.elapsedDays),
    pct: ch.status === 'won' ? 100 : p.pct,
    value: p.value,
  };
}

export const challengesSystem: System = {
  id: 'challenges',

  onDay(state, ctx) {
    const ch = state.challenge;
    if (!ch || ch.status !== 'active') return;
    const def = CHALLENGE_BY_ID[ch.id];
    if (def.won(state)) {
      ch.status = 'won';
      ch.finishedDate = { ...state.clock.date };
      addJournal(state, {
        kind: 'prestasi',
        textKey: 'journal.challenge_won',
        params: { name: `challenge.${def.id}` },
      });
      pushMessage(state, ctx, {
        from: 'Kabar Kost',
        kind: 'info',
        textKey: 'msg.challenge_won',
        params: { name: `challenge.${def.id}`, xp: 200 },
      });
      addXp(state, ctx, 200);
    } else if (state.clock.elapsedDays >= ch.deadlineDay) {
      ch.status = 'lost';
      ch.finishedDate = { ...state.clock.date };
      addJournal(state, {
        kind: 'prestasi',
        textKey: 'journal.challenge_lost',
        params: { name: `challenge.${def.id}` },
      });
      pushMessage(state, ctx, {
        from: 'Kabar Kost',
        kind: 'info',
        textKey: 'msg.challenge_lost',
        params: { name: `challenge.${def.id}` },
      });
    }
  },
};
