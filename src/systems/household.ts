import { allRooms, clamp, findRoom, isWeekend, livingTenants, playerTitle, pushMessage } from '../engine/helpers';
import type { GameState, HabitId, Room, RuleSet, Tenant } from '../engine/types';
import { ruleLevel } from '../data/rules';
import { kwhFactor, waterFactor } from '../data/upgrades';
import { hasCommon } from './facilities';
import { HABITS, slotStatus } from '../data/personality';
import type { System } from './types';

/** Kebisingan yang dipancarkan penghuni di malam hari (0-100). */
export function nightNoise(t: Tenant, weekend: boolean, rules?: RuleSet): number {
  if (slotStatus(t.schedule, weekend, 3) !== 'home') return 0;
  // Jam malam meredam kebiasaan berisik pada penghuni yang patuh.
  const curfew = rules ? ruleLevel(rules, 'jam_malam') : 0;
  const damp = 1 - 0.25 * curfew * (t.compliance / 100);
  let n = t.habits.reduce((a, h) => a + HABITS[h].noise * ((h === 'main_gitar_malam' || h === 'musik_keras') ? damp : 1), 0);
  if (t.traits.includes('nokturnal')) n += 8;
  return Math.min(100, n * (weekend ? 1.3 : 1));
}

/** Seberapa sensitif penghuni terhadap suara. */
export function noiseSensitivity(t: Tenant): number {
  let s = 1;
  if (t.traits.includes('pendiam')) s *= 1.4;
  if (t.traits.includes('religius')) s *= 1.15;
  if (t.traits.includes('nokturnal')) s *= 0.5;
  return s;
}

const homeSlotsOf = (t: Tenant, weekend: boolean): number =>
  ([0, 1, 2, 3] as const).filter((i) => slotStatus(t.schedule, weekend, i) !== 'out').length;

/** Kebiasaan yang bergeser ke dapur bersama bila ada: masak di kamar tak lagi boros dan berantakan. */
const habitScale = (state: GameState, h: HabitId): number => (h === 'masak_di_kamar' && hasCommon(state, 'dapur_bersama') ? 0.5 : 1);

export function dailyKwh(state: GameState, t: Tenant, weekend: boolean, room: Room): number {
  const homeSlots = homeSlotsOf(t, weekend);
  const habits = t.habits.reduce((a, h) => a + HABITS[h].kwh * habitScale(state, h), 0);
  const ac = room.facilities.includes('ac') ? 0.35 * homeSlots : 0; // AC menyala saat penghuni di kamar
  const heater = room.facilities.includes('water_heater') && homeSlots > 0 ? 0.25 : 0;
  return Math.max(0.5, (t.kwhBase + habits + ac + heater + (homeSlots - 2.5) * 0.4) * kwhFactor(room));
}

/** Pemakaian air harian (m³): mandi, cuci, masak; lebih banyak bila di rumah seharian. */
export function dailyWater(t: Tenant, weekend: boolean, room: Room): number {
  const base = 0.05 + 0.025 * homeSlotsOf(t, weekend) + (room.bathroom === 'dalam' ? 0.02 : 0) + (t.habits.includes('masak_di_kamar') ? 0.01 : 0);
  return base * waterFactor(room);
}

function neighborsOf(state: GameState, t: Tenant): Tenant[] {
  const room = t.roomId ? findRoom(state, t.roomId) : undefined;
  if (!room) return [];
  return room.neighbors
    .map((id) => findRoom(state, id)?.tenantId)
    .map((id) => (id ? state.tenants[id] : undefined))
    .filter((x): x is Tenant => !!x && x.status !== 'pindah');
}

const SOURCE_MESSAGES: Partial<Record<HabitId, true>> = { kucing_diam_diam: true, merokok: true };

export const householdSystem: System = {
  id: 'household',

  onDay(state) {
    const weekend = isWeekend(state.clock.date);
    const tenants = livingTenants(state);

    for (const t of tenants) {
      const room = t.roomId ? findRoom(state, t.roomId) : undefined;
      if (!room) continue;
      // Listrik per kamar.
      room.kwhMonth += dailyKwh(state, t, weekend, room);
      room.waterMonth += dailyWater(t, weekend, room);
      // Kebersihan: kebiasaan dan sifat.
      let mess = t.habits.reduce((a, h) => a + HABITS[h].mess * habitScale(state, h), 0);
      if (t.traits.includes('jorok')) mess += 0.3;
      if (t.traits.includes('rapi')) mess -= 0.25;
      room.cleanliness = clamp(room.cleanliness - mess, 0, 100);
      // Kebisingan yang didengar dari tetangga (rata-rata bergerak).
      const heard = neighborsOf(state, t).reduce((a, n) => a + nightNoise(n, weekend, state.rules) * 0.6, 0) * noiseSensitivity(t);
      t.noiseHeard = t.noiseHeard * 0.9 + Math.min(100, heard) * 0.1;
    }
  },

  onMonthStart(state, ctx) {
    const bu = playerTitle(state);
    for (const t of livingTenants(state)) {
      if (t.status !== 'tinggal') continue;
      const room = t.roomId ? findRoom(state, t.roomId) : undefined;
      const neighbors = neighborsOf(state, t);

      // Kebiasaan tersembunyi ketahuan tetangga.
      for (const h of t.habits) {
        if (!HABITS[h].hidden || t.revealedHabits.includes(h) || !SOURCE_MESSAGES[h]) continue;
        if (!ctx.rng.chance(0.2)) continue;
        t.revealedHabits.push(h);
        const reporter = neighbors.length ? ctx.rng.pick(neighbors) : null;
        pushMessage(state, ctx, {
          from: reporter?.name ?? 'Bu Sri (tetangga)', kind: 'tenant', textKey: `msg.discover.${h}`,
          params: { name: t.name, room: room?.name ?? '', bu },
          ref: { type: 'tenant', id: t.id },
        });
      }

      // Keluhan kebisingan.
      if (t.noiseHeard > 40 && ctx.rng.chance(0.15 + (1 - t.patience / 100) * 0.5)) {
        const loud = [...neighbors].sort((a, b) => nightNoise(b, false, state.rules) - nightNoise(a, false, state.rules))[0];
        if (loud && nightNoise(loud, false, state.rules) > 0) {
          loud.record.complaints += 1;
          pushMessage(state, ctx, {
            from: t.name, kind: 'tenant', textKey: 'msg.complaint_noise',
            params: { name: t.name, noisy: loud.name, bu },
            ref: { type: 'tenant', id: t.id },
          });
        }
      }
    }
  },
};

export function totalKwh(state: GameState): number {
  return allRooms(state).reduce((a, r) => a + r.kwhMonth, 0);
}
