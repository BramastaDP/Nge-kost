import { addDays } from '../calendar';
import {
  addMemory, allRooms, book, clamp, findRoom, livingTenants, nextId, type Ctx,
} from '../helpers';
import type { GameState, Room, Tenant } from '../types';
import { inflationFactor } from '../../data/economy';
import { annuity } from '../../data/loans';
import { settleOverdue } from '../../systems/billing';
import { adjustAffinity } from '../../systems/social';
import { evictTenant, pickRelocationRoom, relocateTenant } from '../../systems/tenants';
import { activeFlags } from './conditions';
import type { Effect, Who } from './types';

/** Para pihak yang terlibat dalam satu kejadian. */
export interface Subjects {
  tenantId?: string;
  otherId?: string;
  roomId?: string;
}

function targets(state: GameState, who: Who, s: Subjects): Tenant[] {
  const get = (id?: string): Tenant | undefined => (id ? state.tenants[id] : undefined);
  const alive = (t: Tenant | undefined): t is Tenant => !!t && t.status !== 'pindah';
  switch (who) {
    case 'subject': return [get(s.tenantId)].filter(alive);
    case 'other': return [get(s.otherId)].filter(alive);
    case 'all': return livingTenants(state).filter((t) => t.status === 'tinggal');
    case 'neighbors': {
      const room = s.roomId ? findRoom(state, s.roomId) : undefined;
      return (room?.neighbors ?? [])
        .map((id) => findRoom(state, id)?.tenantId)
        .map((id) => get(id ?? undefined))
        .filter(alive);
    }
  }
}

export function fulfillPromises(state: GameState, roomId: string): void {
  state.events.promises = state.events.promises.filter((p) => p.roomId !== roomId);
}

const money = (state: GameState, v: number): number => Math.round((v * inflationFactor(state.clock.elapsedDays)) / 1000) * 1000;

export function applyEffect(state: GameState, ctx: Ctx, fx: Effect, s: Subjects, note: string): void {
  switch (fx.t) {
    case 'money': {
      const v = money(state, fx.v);
      if (v > 0) book(state, { kind: 'income', category: 'kejadian', amount: v, note });
      else if (v < 0) book(state, { kind: 'expense', category: 'kejadian', amount: -v, note });
      return;
    }
    case 'rep': state.reputation = clamp(state.reputation + fx.v, 0, 100); return;
    case 'sat': for (const t of targets(state, fx.to, s)) t.satisfaction = clamp(t.satisfaction + fx.v, 0, 100); return;
    case 'stress': for (const t of targets(state, fx.to, s)) t.stress = clamp(t.stress + fx.v, 0, 100); return;
    case 'bond': for (const t of targets(state, fx.to, s)) addMemory(t, state, fx.kind, fx.v); return;
    case 'room': {
      const rooms: Room[] = fx.to === 'all' ? allRooms(state) : [s.roomId ? findRoom(state, s.roomId) : undefined].filter((r): r is Room => !!r);
      for (const r of rooms) {
        r[fx.field] = clamp(r[fx.field] + fx.v, 0, 100);
        if (fx.field === 'condition' && fx.v > 0 && fx.to === 'subject') fulfillPromises(state, r.id);
      }
      return;
    }
    case 'tenantCash': for (const t of targets(state, fx.to, s)) t.cash = Math.max(0, t.cash + fx.v); return;
    case 'sick':
      for (const t of targets(state, fx.to, s)) {
        const until = addDays(state.clock.date, fx.days);
        if (!t.sickUntil || until.y * 372 + until.m * 31 + until.d > t.sickUntil.y * 372 + t.sickUntil.m * 31 + t.sickUntil.d) t.sickUntil = until;
      }
      return;
    case 'leave':
      for (const t of targets(state, fx.to, s)) {
        if (t.status !== 'tinggal') continue;
        t.status = 'pamit';
        t.leaveReason = fx.reason;
        t.leaveOn = addDays(state.clock.date, ctx.rng.int(7, 14));
      }
      return;
    case 'evict': for (const t of targets(state, fx.to, s)) evictTenant(state, ctx, t.id); return;
    case 'flag': state.events.flags[fx.key] = fx.days === -1 ? -1 : state.clock.elapsedDays + fx.days; return;
    case 'clearFlag': delete state.events.flags[fx.key]; return;
    case 'chain':
      state.events.queue.push({
        defId: fx.id, day: state.clock.elapsedDays + fx.days,
        subjectId: s.tenantId, otherId: s.otherId, roomId: s.roomId,
      });
      return;
    case 'promise': {
      if (!s.tenantId || !s.roomId) return;
      fulfillPromises(state, s.roomId);
      state.events.promises.push({ id: nextId(state, 'jnj'), tenantId: s.tenantId, roomId: s.roomId, dueDay: state.clock.elapsedDays + fx.days });
      return;
    }
    case 'habit':
      for (const t of targets(state, fx.to, s)) {
        if (!t.habits.includes(fx.habit)) t.habits.push(fx.habit);
        if (!t.revealedHabits.includes(fx.habit)) t.revealedHabits.push(fx.habit);
      }
      return;
    case 'rift': {
      // Mengubah kedekatan di graf hubungan. Tanpa pihak lain, berlaku ke tetangga kamar subjek.
      const [a] = targets(state, 'subject', s);
      if (!a) return;
      const [b] = targets(state, 'other', s);
      const partners = b ? [b] : targets(state, 'neighbors', s);
      for (const p of partners) adjustAffinity(state, a.id, p.id, fx.v * 1.5);
      return;
    }
    case 'settle': for (const t of targets(state, fx.to, s)) settleOverdue(state, t.id); return;
    case 'loan': {
      const principal = Math.round(fx.v);
      state.finance.cash += principal;
      state.loans.push({
        id: nextId(state, 'loan'), kind: 'bank', principal, remaining: principal, rate: fx.rate, termMonths: fx.months, monthsLeft: fx.months,
        installment: annuity(principal, fx.rate, fx.months), startDay: state.clock.elapsedDays, missed: 0,
      });
      return;
    }
    case 'relocate': {
      const [mover] = targets(state, fx.to, s);
      if (!mover || mover.status !== 'tinggal') return;
      const [anchor] = targets(state, fx.to === 'subject' ? 'other' : 'subject', s);
      const room = pickRelocationRoom(state, ctx.rng, mover, anchor);
      if (room) relocateTenant(state, mover, room);
      return;
    }
  }
}

export function applyEffects(state: GameState, ctx: Ctx, list: Effect[], s: Subjects, note: string): void {
  for (const fx of list) applyEffect(state, ctx, fx, s, note);
}

export { activeFlags };
