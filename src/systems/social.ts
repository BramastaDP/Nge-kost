import {
  addMemory, book, clamp, fail, findRoom, livingTenants, playerTitle, pushMessage,
  type CommandResult, type Ctx,
} from '../engine/helpers';
import type { GameState, Relation, Tenant, TraitId } from '../engine/types';
import { inflationFactor } from '../data/economy';
import { GATHERING_BY_ID } from '../data/gatherings';
import { flagActive } from '../engine/events/conditions';
import { nightNoise } from './household';
import type { System } from './types';

export const pairKey = (a: string, b: string): string => (a < b ? `${a}|${b}` : `${b}|${a}`);

const has = (t: Tenant, x: TraitId): boolean => t.traits.includes(x);

function areNeighbors(state: GameState, a: Tenant, b: Tenant): boolean {
  const ra = a.roomId ? findRoom(state, a.roomId) : undefined;
  return !!ra && !!b.roomId && ra.neighbors.includes(b.roomId);
}

/** "Klik" atau tidaknya dua orang di luar sifat mereka: tetap untuk pasangan yang sama (hash id), -1..1. */
export function chemistry(aId: string, bId: string): number {
  const key = pairKey(aId, bId);
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return (((h >>> 0) % 2001) - 1000) / 1000;
}

/** Kecocokan alami dua penghuni (-70..70): arah yang akan dituju kedekatan mereka seiring waktu. */
export function compatibility(state: GameState, a: Tenant, b: Tenant): number {
  let c = 0;
  if (a.region === b.region) c += 8;
  if (a.religion === b.religion) c += 6;
  else if (has(a, 'religius') && has(b, 'religius')) c -= 4;
  if (a.occupation === b.occupation) c += 5;
  const dAge = Math.abs(a.age - b.age);
  c += dAge <= 4 ? 5 : dAge > 12 ? -4 : 0;
  if (has(a, 'ramah') && has(b, 'ramah')) c += 8;
  if (has(a, 'pendiam') && has(b, 'pendiam')) c += 4;
  if ((has(a, 'rapi') && has(b, 'jorok')) || (has(a, 'jorok') && has(b, 'rapi'))) c -= 14;
  if ((has(a, 'boros') && has(b, 'hemat')) || (has(a, 'hemat') && has(b, 'boros'))) c -= 4;
  for (const t of [a, b]) {
    if (has(t, 'pemarah')) c -= 8;
    if (has(t, 'tukang_ghibah')) c -= 6;
  }
  if (has(a, 'nokturnal') && has(b, 'nokturnal')) c += 6;
  else if (has(a, 'nokturnal') !== has(b, 'nokturnal')) c -= 4;
  if (areNeighbors(state, a, b)) {
    const noise = (nightNoise(a, false, state.rules) + nightNoise(b, false, state.rules)) / 2;
    c -= Math.min(25, noise * 0.4);
  }
  return clamp((c + chemistry(a.id, b.id) * 22) * 1.5, -70, 70);
}

/** Seberapa sering dua penghuni berpapasan: tetangga kamar > selantai > beda lantai. */
function contact(state: GameState, a: Tenant, b: Tenant): number {
  const ra = a.roomId ? findRoom(state, a.roomId) : undefined;
  const rb = b.roomId ? findRoom(state, b.roomId) : undefined;
  const near = areNeighbors(state, a, b) ? 2 : ra && rb && ra.floor === rb.floor ? 1.2 : 0.6;
  return near * (0.6 + (a.sociability + b.sociability) / 200);
}

/** Golongan hubungan untuk tampilan: sahabat, akrab, biasa, renggang, musuh. */
export function relationKind(affinity: number): 'sahabat' | 'akrab' | 'biasa' | 'renggang' | 'musuh' {
  return affinity >= 40 ? 'sahabat' : affinity >= 15 ? 'akrab' : affinity > -15 ? 'biasa' : affinity > -40 ? 'renggang' : 'musuh';
}

export const relationBetween = (state: GameState, a: string, b: string): Relation | undefined => state.relations[pairKey(a, b)];
export const affinityOf = (state: GameState, a: string, b: string): number => relationBetween(state, a, b)?.affinity ?? 0;

function ensureRelation(state: GameState, a: Tenant, b: Tenant): Relation {
  const key = pairKey(a.id, b.id);
  let r = state.relations[key];
  if (!r) {
    const [x, y] = a.id < b.id ? [a.id, b.id] : [b.id, a.id];
    r = { a: x, b: y, affinity: Math.round(compatibility(state, a, b) * 0.3) };
    state.relations[key] = r;
  }
  return r;
}

export function adjustAffinity(state: GameState, aId: string, bId: string, delta: number): void {
  const a = state.tenants[aId];
  const b = state.tenants[bId];
  if (!a || !b || a.status === 'pindah' || b.status === 'pindah' || aId === bId) return;
  const r = ensureRelation(state, a, b);
  r.affinity = clamp(r.affinity + delta, -100, 100);
}

/** Hubungan seorang penghuni dengan penghuni lain yang masih tinggal, urut dari yang terdekat. */
export function relationsOf(state: GameState, tenantId: string): { other: Tenant; affinity: number }[] {
  const out: { other: Tenant; affinity: number }[] = [];
  for (const r of Object.values(state.relations)) {
    if (r.a !== tenantId && r.b !== tenantId) continue;
    const other = state.tenants[r.a === tenantId ? r.b : r.a];
    if (other && other.status !== 'pindah') out.push({ other, affinity: r.affinity });
  }
  return out.sort((x, y) => y.affinity - x.affinity);
}

export function livingRelations(state: GameState): Relation[] {
  return Object.values(state.relations).filter((r) => {
    const a = state.tenants[r.a];
    const b = state.tenants[r.b];
    return a && b && a.status !== 'pindah' && b.status !== 'pindah';
  });
}

export function averageAffinity(state: GameState): number {
  const rs = livingRelations(state);
  return rs.length ? rs.reduce((s, r) => s + r.affinity, 0) / rs.length : 0;
}

/** Pengaruh pergaulan ke kepuasan: sahabat dekat menyenangkan, musuh serumah menyiksa. */
export function socialFactor(state: GameState, t: Tenant): number {
  let v = 0;
  for (const { other, affinity } of relationsOf(state, t.id)) {
    const w = areNeighbors(state, t, other) ? 1 : 0.5;
    if (affinity > 10) v += ((affinity - 10) / 100) * w * 10;
    else if (affinity < -10) v += ((affinity + 10) / 100) * w * 14;
  }
  return clamp(v * (0.6 + t.sociability / 150), -8, 6);
}

export const socialSystem: System = {
  id: 'social',

  onDay(state) {
    const living = livingTenants(state);
    const alive = new Set(living.map((t) => t.id));
    for (const [k, r] of Object.entries(state.relations)) if (!alive.has(r.a) || !alive.has(r.b)) delete state.relations[k];

    const akrab = flagActive(state, 'kost_akrab') ? 0.15 : 0;
    const tegang = flagActive(state, 'kost_tegang') ? 0.15 : 0;
    for (let i = 0; i < living.length; i++) {
      for (let j = i + 1; j < living.length; j++) {
        const a = living[i]!;
        const b = living[j]!;
        const r = ensureRelation(state, a, b);
        const target = compatibility(state, a, b);
        r.affinity = clamp(r.affinity + (target - r.affinity) * 0.012 * contact(state, a, b) + akrab - tegang, -100, 100);
      }
    }
  },

  onMonthStart(state, ctx) {
    // Satu permusuhan terang-terangan diberitakan tiap bulan supaya pemain tahu ada yang membara.
    const bu = playerTitle(state);
    const feud = livingRelations(state)
      .filter((r) => r.affinity <= -40)
      .map((r) => [state.tenants[r.a]!, state.tenants[r.b]!] as const)
      .filter(([a, b]) => a.status === 'tinggal' && b.status === 'tinggal');
    const pair = feud.length ? ctx.rng.pick(feud) : null;
    if (pair && ctx.rng.chance(0.4)) {
      pushMessage(state, ctx, {
        from: 'Bu Sri (tetangga)', kind: 'info', textKey: 'msg.rivalry',
        params: { name: pair[0].name, other: pair[1].name, bu },
      });
    }
  },
};

/** Dipanggil saat penghuni resmi pindah: sahabat kehilangan, musuh lega, dan kadang ikut pindah. */
export function onTenantLeft(state: GameState, ctx: Ctx, left: Tenant): void {
  const bu = playerTitle(state);
  for (const r of Object.values(state.relations)) {
    if (r.a !== left.id && r.b !== left.id) continue;
    const other = state.tenants[r.a === left.id ? r.b : r.a];
    if (!other || other.status !== 'tinggal') continue;
    if (r.affinity >= 40) {
      other.stress = clamp(other.stress + 6, 0, 100);
      other.satisfaction = clamp(other.satisfaction - 5, 0, 100);
      addMemory(other, state, 'sahabat_pindah', -2);
      if (ctx.rng.chance(0.18)) {
        other.status = 'pamit';
        other.leaveReason = 'tidak_betah';
        other.leaveOn = { ...state.clock.date };
        other.leaveOn.d = Math.min(28, other.leaveOn.d + 10);
        pushMessage(state, ctx, {
          from: other.name, kind: 'tenant', textKey: 'msg.friend_follow',
          params: { name: other.name, friend: left.name, bu },
          ref: { type: 'tenant', id: other.id },
        });
      } else {
        pushMessage(state, ctx, {
          from: other.name, kind: 'tenant', textKey: 'msg.friend_left',
          params: { name: other.name, friend: left.name, bu },
          ref: { type: 'tenant', id: other.id },
        });
      }
    } else if (r.affinity <= -40) {
      other.satisfaction = clamp(other.satisfaction + 4, 0, 100);
      other.stress = clamp(other.stress - 4, 0, 100);
    }
  }
}

export function gatheringCost(state: GameState, id: string, headcount: number): number {
  const g = GATHERING_BY_ID[id];
  if (!g) return 0;
  return Math.round(((g.cost + g.perHead * headcount) * inflationFactor(state.clock.elapsedDays)) / 1000) * 1000;
}

export function gatheringCooldownLeft(state: GameState, id: string): number {
  const g = GATHERING_BY_ID[id];
  const last = state.community.lastHeld[id];
  if (!g || last === undefined) return 0;
  return Math.max(0, last + g.cooldown - state.clock.elapsedDays);
}

/** Adakan acara bersama di kost. Peserta ditentukan sifat dan pergaulannya. */
export function holdGathering(state: GameState, ctx: Ctx, id: string): CommandResult {
  const g = GATHERING_BY_ID[id];
  if (!g) return fail('err.bad_gathering');
  const pool = livingTenants(state).filter((t) => t.status === 'tinggal');
  if (pool.length < g.minTenants) return fail('err.gathering_few');
  if (gatheringCooldownLeft(state, id) > 0) return fail('err.gathering_cooldown');
  const cost = gatheringCost(state, id, pool.length);
  if (state.finance.cash < cost) return fail('err.no_cash');

  book(state, { kind: 'expense', category: 'acara', amount: cost, note: id });
  state.community.lastHeld[id] = state.clock.elapsedDays;

  const guests = pool.filter((t) => !t.sickUntil && ctx.rng.chance(clamp(g.attend(t), 0.05, 0.97)));
  if (guests.length < 2) {
    return { ok: true, text: { key: 'msg.gathering.sepi', params: { n: guests.length, total: pool.length } } };
  }
  let clashes = 0;
  for (const t of guests) {
    t.satisfaction = clamp(t.satisfaction + g.sat, 0, 100);
    t.stress = clamp(t.stress + g.stress, 0, 100);
    addMemory(t, state, `acara_${id}`, 1);
  }
  for (let i = 0; i < guests.length; i++) {
    for (let j = i + 1; j < guests.length; j++) {
      const a = guests[i]!;
      const b = guests[j]!;
      const now = affinityOf(state, a.id, b.id);
      if (now < -30) {
        // Dua musuh disatukan: malah cekcok.
        clashes += 1;
        adjustAffinity(state, a.id, b.id, -g.affinity * 0.7);
        a.stress = clamp(a.stress + 3, 0, 100);
        b.stress = clamp(b.stress + 3, 0, 100);
      } else adjustAffinity(state, a.id, b.id, g.affinity);
    }
  }
  if (g.clean) for (const r of state.properties.flatMap((p) => p.rooms)) r.cleanliness = clamp(r.cleanliness + g.clean, 0, 100);
  state.reputation = clamp(state.reputation + g.rep, 0, 100);
  return {
    ok: true,
    text: { key: clashes > 0 ? 'msg.gathering.cekcok' : 'msg.gathering.seru', params: { n: guests.length, total: pool.length, clashes } },
  };
}
