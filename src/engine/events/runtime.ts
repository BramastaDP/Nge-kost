import {
  addMemory, allRooms, clamp, fail, findRoom, livingTenants, nextId, OK, playerTitle, pushMessage,
  type CommandResult, type Ctx,
} from '../helpers';
import type { Rng } from '../rng';
import type { GameState, Message, Room, Tenant } from '../types';
import { seasonWeightMult } from '../../data/calendar';
import { inflationFactor } from '../../data/economy';
import { ALL_EVENTS, EVENT_BY_ID } from '../../data/events';
import { FLAGS } from '../../data/flags';
import { REGION_BY_ID } from '../../data/people';
import type { SeasonId } from '../../data/calendar';
import { flagActive, roomOf, roomOk, tenantOk, worldOk } from './conditions';
import { affinityOf } from '../../systems/social';
import { commonEffects } from '../../systems/facilities';
import { staffSkill } from '../../systems/staff';
import { applyEffects, type Subjects } from './effects';
import type { Outcome, PendingEvent, RegisteredEvent } from './types';

/** Rata-rata kejadian baru per hari (sebelum pengali kesulitan). */
export const BASE_EVENT_RATE = 0.12;
const MAX_PENDING = 3;

const eventRate: Record<string, number> = { mudah: 0.8, normal: 1, sulit: 1.3 };

/** Cari penghuni/kamar yang memenuhi syarat kejadian. null = tidak ada yang cocok. */
export function resolveSubjects(state: GameState, rng: Rng, def: RegisteredEvent): Subjects | null {
  const sub = def.subject;
  if (!sub) return {};
  const tenants = livingTenants(state).filter((t) => t.status === 'tinggal' && t.roomId);
  const out: Subjects = {};
  let tenant: Tenant | undefined;
  let room: Room | undefined;

  /** Pihak lain yang cocok untuk `t` (syarat other, tetangga, dan hubungan). */
  const othersFor = (t: Tenant): Tenant[] => {
    const r = roomOf(state, t);
    let pool = tenants.filter((x) => x.id !== t.id);
    if (sub.neighbor && r) pool = pool.filter((x) => r.neighbors.includes(x.roomId ?? ''));
    if (sub.other) pool = pool.filter((x) => tenantOk(state, x, sub.other));
    if (sub.relation) {
      const { min = -100, max = 100 } = sub.relation;
      pool = pool.filter((x) => {
        const a = affinityOf(state, t.id, x.id);
        return a >= min && a <= max;
      });
    }
    return pool;
  };
  const needsOther = !!(sub.other || sub.neighbor);

  if (sub.tenant) {
    let cands = tenants.filter((t) => tenantOk(state, t, sub.tenant) && (!sub.room || roomOk(roomOf(state, t)!, sub.room)));
    if (needsOther) cands = cands.filter((t) => othersFor(t).length > 0);
    if (cands.length === 0) return null;
    tenant = rng.pick(cands);
    room = roomOf(state, tenant);
  } else if (sub.room) {
    const cond = { occupied: true, ...sub.room };
    const rooms = allRooms(state).filter((r) => roomOk(r, cond));
    if (rooms.length === 0) return null;
    room = rng.pick(rooms);
    tenant = room.tenantId ? state.tenants[room.tenantId] : undefined;
  }
  out.tenantId = tenant?.id;
  out.roomId = room?.id;

  if (needsOther) {
    const pool = tenant ? othersFor(tenant) : [];
    if (pool.length === 0) return null;
    out.otherId = rng.pick(pool).id;
  }
  return out;
}

export function eventParams(state: GameState, s: Subjects): Record<string, string | number> {
  const t = s.tenantId ? state.tenants[s.tenantId] : undefined;
  const o = s.otherId ? state.tenants[s.otherId] : undefined;
  const r = s.roomId ? findRoom(state, s.roomId) : undefined;
  return {
    name: t?.name ?? '',
    room: r?.name ?? '',
    other: o?.name ?? '',
    bu: playerTitle(state),
    sorry: t ? REGION_BY_ID[t.region].sorry : 'Permisi',
    kost: state.properties[0]?.name ?? '',
  };
}

/** Biaya pilihan setelah inflasi (dibulatkan ribuan). */
export function choiceCost(state: GameState, cost: number | undefined): number {
  return cost ? Math.round((cost * inflationFactor(state.clock.elapsedDays)) / 1000) * 1000 : 0;
}

/** Bobot akhir sebuah kejadian pada kondisi saat ini. */
export function eventWeight(state: GameState, def: RegisteredEvent, s: Subjects): number {
  let w = def.weight;
  if (def.world?.season) w *= seasonWeightMult(([] as SeasonId[]).concat(def.world.season));
  const tenant = s.tenantId ? state.tenants[s.tenantId] : undefined;
  for (const b of def.boost ?? []) {
    if (b.world && !worldOk(state, b.world)) continue;
    if (b.tenant && (!tenant || !tenantOk(state, tenant, b.tenant))) continue;
    w *= b.mult;
  }
  // Hindari pengulangan: makin sering muncul makin turun, dan kategori yang baru saja muncul ditekan.
  // Keamanan: CCTV dan satpam mengurangi peluang kejadian pencurian dan sejenisnya.
  if (def.cat === 'keamanan') w *= commonEffects(state).securityMult * (1 - 0.45 * staffSkill(state, 'satpam'));
  w /= 1 + 0.2 * (state.events.seen[def.id] ?? 0);
  const recent = state.events.history.slice(-3).filter((h) => h.cat === def.cat).length;
  w *= Math.pow(0.55, recent);
  return w;
}

export function eligibleEvents(state: GameState, rng: Rng): { def: RegisteredEvent; subjects: Subjects; weight: number }[] {
  const day = state.clock.elapsedDays;
  const out: { def: RegisteredEvent; subjects: Subjects; weight: number }[] = [];
  for (const def of ALL_EVENTS) {
    if (def.chain) continue;
    if (def.once && (state.events.seen[def.id] ?? 0) > 0) continue;
    if ((state.events.cooldowns[def.id] ?? 0) > day) continue;
    if (state.events.pending.some((p) => p.defId === def.id)) continue;
    if (!worldOk(state, def.world)) continue;
    const subjects = resolveSubjects(state, rng, def);
    if (!subjects) continue;
    out.push({ def, subjects, weight: eventWeight(state, def, subjects) });
  }
  return out;
}

function senderOf(state: GameState, def: RegisteredEvent, s: Subjects): string {
  const from = def.from ?? 'subject';
  if (from === 'subject') return (s.tenantId && state.tenants[s.tenantId]?.name) || 'Kabar Kost';
  if (from === 'other') return (s.otherId && state.tenants[s.otherId]?.name) || 'Kabar Kost';
  if (from === 'system') return 'Kabar Kost';
  return from;
}

/** Munculkan kejadian sebagai pesan yang menunggu jawaban pemain. */
export function fireEvent(state: GameState, ctx: Ctx, def: RegisteredEvent, s: Subjects): PendingEvent {
  const id = nextId(state, 'evt');
  const day = state.clock.elapsedDays;
  const msg = pushMessage(state, ctx, {
    from: senderOf(state, def, s), kind: 'event', textKey: def.textKey,
    params: eventParams(state, s), ref: { type: 'event', id },
  });
  const pending: PendingEvent = { id, defId: def.id, ...s, expiresDay: day + (def.expire ?? 3), msgId: msg.id };
  state.events.pending.push(pending);
  state.events.seen[def.id] = (state.events.seen[def.id] ?? 0) + 1;
  state.events.cooldowns[def.id] = day + (def.cooldown ?? 45);
  return pending;
}

function pickOutcome(rng: Rng, outcomes: Outcome[]): { outcome: Outcome; index: number } {
  const idx = rng.weighted(outcomes.map((o, i) => [i, o.w ?? 1] as const));
  return { outcome: outcomes[idx]!, index: idx };
}

function record(state: GameState, def: RegisteredEvent, choice: number): void {
  state.events.history.push({ defId: def.id, day: state.clock.elapsedDays, choice, cat: def.cat });
  if (state.events.history.length > 100) state.events.history.shift();
}

function logResult(state: GameState, ctx: Ctx, def: RegisteredEvent, key: string, s: Subjects): Message {
  return pushMessage(state, ctx, {
    from: 'Kabar Kost', kind: 'info', textKey: key, params: eventParams(state, s),
  });
}

/** Pemain memilih jawaban. */
export function chooseEvent(state: GameState, ctx: Ctx, pendingId: string, choiceIdx: number): CommandResult {
  const pi = state.events.pending.findIndex((p) => p.id === pendingId);
  const pending = state.events.pending[pi];
  if (!pending) return fail('err.event_gone');
  const def = EVENT_BY_ID[pending.defId];
  const choice = def?.choices[choiceIdx];
  if (!def || !choice) return fail('err.event_choice');
  const cost = choiceCost(state, choice.cost);
  if (cost > 0 && state.finance.cash < cost) return fail('err.cash_short');

  const subjects: Subjects = { tenantId: pending.subjectId, otherId: pending.otherId, roomId: pending.roomId };
  state.events.pending.splice(pi, 1);
  const { outcome, index } = pickOutcome(ctx.rng, choice.outcomes);
  if (cost > 0) {
    applyEffects(state, ctx, [{ t: 'money', v: -choice.cost! }], subjects, def.id);
  }
  applyEffects(state, ctx, outcome.fx, subjects, def.id);
  record(state, def, choiceIdx);
  const key = def.choiceKeys[choiceIdx]!.outcomes[index]!;
  logResult(state, ctx, def, key, subjects);
  return { ok: true, text: { key, params: eventParams(state, subjects) } };
}

/** Dibiarkan sampai kedaluwarsa. */
function expirePending(state: GameState, ctx: Ctx, pending: PendingEvent): void {
  const def = EVENT_BY_ID[pending.defId];
  state.events.pending = state.events.pending.filter((p) => p.id !== pending.id);
  if (!def) return;
  const subjects: Subjects = { tenantId: pending.subjectId, otherId: pending.otherId, roomId: pending.roomId };
  applyEffects(state, ctx, def.ignore.fx, subjects, def.id);
  record(state, def, -1);
  logResult(state, ctx, def, def.ignoreKey, subjects);
}

/** Satu langkah harian sistem kejadian. */
export function stepEvents(state: GameState, ctx: Ctx): void {
  const ev = state.events;
  const day = state.clock.elapsedDays;

  // Bendera kedaluwarsa dan efek harian.
  for (const k of Object.keys(ev.flags)) if (!flagActive(state, k)) delete ev.flags[k];
  for (const k of Object.keys(ev.flags)) {
    const f = FLAGS[k];
    if (!f) continue;
    for (const t of livingTenants(state)) {
      if (f.satPerDay) t.satisfaction = clamp(t.satisfaction + f.satPerDay, 0, 100);
      if (f.stressPerDay) t.stress = clamp(t.stress + f.stressPerDay, 0, 100);
    }
    if (f.cleanPerDay) for (const r of allRooms(state)) r.cleanliness = clamp(r.cleanliness + f.cleanPerDay, 0, 100);
  }

  // Janji perbaikan yang ingkar.
  for (const p of [...ev.promises]) {
    if (p.dueDay > day) continue;
    ev.promises = ev.promises.filter((x) => x.id !== p.id);
    const t = state.tenants[p.tenantId];
    if (!t || t.status === 'pindah' || t.roomId !== p.roomId) continue;
    addMemory(t, state, 'janji_ingkar', -14);
    t.satisfaction = clamp(t.satisfaction - 8, 0, 100);
    pushMessage(state, ctx, {
      from: t.name, kind: 'tenant', textKey: 'msg.promise_broken',
      params: { name: t.name, bu: playerTitle(state), room: findRoom(state, p.roomId)?.name ?? '' },
      ref: { type: 'tenant', id: t.id },
    });
  }

  // Kejadian yang dibiarkan.
  for (const p of [...ev.pending]) if (p.expiresDay < day) expirePending(state, ctx, p);

  // Kejadian lanjutan yang sudah waktunya.
  const due = ev.queue.filter((q) => q.day <= day);
  ev.queue = ev.queue.filter((q) => q.day > day);
  for (const q of due) {
    const def = EVENT_BY_ID[q.defId];
    if (!def) continue;
    const t = q.subjectId ? state.tenants[q.subjectId] : undefined;
    if (q.subjectId && (!t || t.status === 'pindah')) continue; // orangnya sudah pergi
    fireEvent(state, ctx, def, { tenantId: q.subjectId, otherId: q.otherId, roomId: q.roomId });
  }

  // Kejadian acak baru, dipilih berdasarkan kondisi dunia.
  if (ev.pending.length >= MAX_PENDING) return;
  const rate = BASE_EVENT_RATE * (eventRate[state.meta.difficulty] ?? 1);
  if (!ctx.rng.chance(rate)) return;
  const cands = eligibleEvents(state, ctx.rng);
  if (cands.length === 0) return;
  const pick = ctx.rng.weighted(cands.map((c, i) => [i, c.weight] as const));
  const chosen = cands[pick]!;
  fireEvent(state, ctx, chosen.def, chosen.subjects);
}

/** Perintah: perbaiki kamar (menepati janji bila ada). */
export function repairRoom(state: GameState, roomId: string): CommandResult {
  const room = findRoom(state, roomId);
  if (!room) return fail('err.no_room');
  const cost = Math.round((150_000 * (1 - 0.4 * staffSkill(state, 'tukang')) * inflationFactor(state.clock.elapsedDays)) / 1000) * 1000;
  if (state.finance.cash < cost) return fail('err.cash_short');
  state.finance.cash -= cost;
  state.finance.ledger.push({
    date: { ...state.clock.date }, period: `${state.clock.date.y}-${String(state.clock.date.m).padStart(2, '0')}`,
    kind: 'expense', category: 'perbaikan', amount: cost, note: room.name,
  });
  room.condition = clamp(room.condition + 25, 0, 100);
  state.events.promises = state.events.promises.filter((p) => p.roomId !== roomId);
  return OK;
}

