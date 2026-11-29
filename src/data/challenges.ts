import { allRooms } from '../engine/helpers';
import type { ChallengeId, GameState } from '../engine/types';
import { ranking } from '../systems/economy';
import { netWorth } from '../systems/invest';

export interface ChallengeDef {
  id: ChallengeId;
  deadlineDay: number;
  won(state: GameState): boolean;
  progress(state: GameState): { pct: number; value: string };
}

export const CHALLENGES: ChallengeDef[] = [
  {
    id: 'kost_sepi',
    deadlineDay: 180,
    won(state) {
      const rooms = allRooms(state);
      return rooms.length > 0 && rooms.every((r) => !!r.tenantId) && state.reputation >= 70;
    },
    progress(state) {
      const rooms = allRooms(state);
      const occ = rooms.filter((r) => r.tenantId).length;
      const pctOcc = rooms.length ? occ / rooms.length : 0;
      const pctRep = Math.min(1, state.reputation / 70);
      return {
        pct: Math.round(((pctOcc + pctRep) / 2) * 100),
        value: `${occ}/${rooms.length} · Rep ${Math.round(state.reputation)}/70`,
      };
    },
  },
  {
    id: 'utang_menumpuk',
    deadlineDay: 365,
    won: (state) => state.loans.length === 0 && state.finance.cash >= 15_000_000,
    progress(state) {
      const debt = state.loans.reduce((a, l) => a + l.remaining, 0);
      const pctDebt = debt === 0 ? 1 : Math.max(0, 1 - debt / 12_000_000);
      const pctCash = Math.min(1, Math.max(0, state.finance.cash) / 15_000_000);
      return {
        pct: Math.round(((pctDebt + pctCash) / 2) * 100),
        value: `${state.loans.length} utang · Kas ${Math.round(state.finance.cash / 1_000_000)}jt/15jt`,
      };
    },
  },
  {
    id: 'raja_kawasan',
    deadlineDay: 540,
    won: (state) => ranking(state)[0]?.player === true && netWorth(state) >= 80_000_000,
    progress(state) {
      const rank = ranking(state).findIndex((r) => r.player) + 1;
      const nw = netWorth(state);
      const pctRank = rank === 1 ? 1 : 0.4;
      const pctNw = Math.min(1, Math.max(0, nw) / 80_000_000);
      return {
        pct: Math.round(((pctRank + pctNw) / 2) * 100),
        value: `#${rank} · ${Math.round(nw / 1_000_000)}jt/80jt`,
      };
    },
  },
];

export const CHALLENGE_BY_ID = Object.fromEntries(CHALLENGES.map((c) => [c.id, c])) as Record<ChallengeId, ChallengeDef>;
