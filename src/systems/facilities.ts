import {
  book, clamp, fail, findRoom, livingTenants, OK, pushMessage, allRooms,
  type CommandResult,
} from '../engine/helpers';
import type { GameState, Room, Tenant } from '../engine/types';
import { COMMON, COMMON_BY_ID } from '../data/common';
import { inflationFactor } from '../data/economy';
import { ROOM_UPGRADES, UPGRADE_BY_ID, type RoomUpgrade } from '../data/upgrades';
import { decorEffects } from './decor';
import { buildingRentPremium } from './market';
import { repriceAll, repriceForUpgrade, upgradeFactor } from './reprice';
import type { System } from './types';

const money = (state: GameState, base: number): number =>
  Math.round((base * inflationFactor(state.clock.elapsedDays)) / 1000) * 1000;

export const upgradeCost = (state: GameState, up: RoomUpgrade): number => money(state, up.cost);
export const commonCost = (state: GameState, id: string): number => money(state, COMMON_BY_ID[id]?.cost ?? 0);

export const hasCommon = (state: GameState, id: string): boolean => (state.properties[0]?.common ?? []).includes(id);

/** Kunci galat bila peningkatan tak bisa dipasang di kamar ini, atau null bila boleh. */
export function upgradeBlocker(room: Room, up: RoomUpgrade): string | null {
  if (room.renovation) return 'err.room_renovating';
  if (up.kind === 'facility' && room.facilities.includes(up.facility!)) return 'err.already_has';
  if (up.requires && !up.requires(room)) return 'err.upgrade_na';
  return null;
}

function applyUpgrade(room: Room, up: RoomUpgrade): void {
  switch (up.kind) {
    case 'facility': room.facilities.push(up.facility!); break;
    case 'bathroom': room.bathroom = 'dalam'; room.condition = clamp(room.condition + 10, 0, 100); break;
    case 'paint': room.cleanliness = 100; room.condition = clamp(room.condition + 10, 0, 100); break;
    case 'overhaul': room.cleanliness = 100; room.condition = 100; break;
  }
}

export function buyUpgrade(state: GameState, roomId: string, upgradeId: string): CommandResult {
  const room = findRoom(state, roomId);
  if (!room) return fail('err.no_room');
  const up = UPGRADE_BY_ID[upgradeId];
  if (!up) return fail('err.bad_upgrade');
  const blocked = upgradeBlocker(room, up);
  if (blocked) return fail(blocked);
  const cost = upgradeCost(state, up);
  if (state.finance.cash < cost) return fail('err.no_cash');
  book(state, { kind: 'expense', category: 'renovasi', amount: cost, note: `${room.name}: ${up.id}`, capex: true });
  const factor = upgradeFactor(room, up, buildingRentPremium(state));
  if (up.days <= 0) { applyUpgrade(room, up); repriceForUpgrade(state, room, factor); }
  else {
    room.renovation = { id: up.id, untilDay: state.clock.elapsedDays + up.days };
    // Calon penghuni untuk kamar yang sedang dibongkar tidak bisa masuk: batalkan, jangan digantung.
    state.prospects = state.prospects.filter((p) => p.roomId !== room.id);
  }
  return OK;
}

export function buildCommon(state: GameState, id: string): CommandResult {
  const def = COMMON_BY_ID[id];
  const prop = state.properties[0];
  if (!def || !prop) return fail('err.bad_common');
  if (prop.common.includes(id)) return fail('err.already_has');
  const cost = commonCost(state, id);
  if (state.finance.cash < cost) return fail('err.no_cash');
  book(state, { kind: 'expense', category: 'renovasi', amount: cost, note: id, capex: true });
  const before = buildingRentPremium(state);
  prop.common.push(id);
  repriceAll(state, (1 + buildingRentPremium(state)) / (1 + before));
  return OK;
}

const built = (state: GameState) => COMMON.filter((c) => hasCommon(state, c.id));

export interface CommonEffects {
  prospectMult: number;
  securityMult: number;
  /** Beban bulanan fasilitas bersama. */
  kwh: number;
  water: number;
  upkeep: number;
}

export function commonEffects(state: GameState): CommonEffects {
  const tenants = livingTenants(state).filter((t) => t.status === 'tinggal').length;
  const out: CommonEffects = { prospectMult: 1, securityMult: 1, kwh: 0, water: 0, upkeep: 0 };
  for (const c of built(state)) {
    out.prospectMult *= c.prospect ?? 1;
    out.securityMult *= c.security ?? 1;
    out.kwh += c.kwh;
    out.water += c.water + (c.waterPerTenant ?? 0) * tenants;
    out.upkeep += money(state, c.upkeep);
  }
  const d = decorEffects(state);
  out.prospectMult *= d.prospectMult;
  out.securityMult *= d.securityMult;
  return out;
}

const isRainySeason = (m: number): boolean => m >= 11 || m <= 3;

/** Kepuasan penghuni dari fasilitas bersama (maks +8). */
export function commonSatisfaction(state: GameState, t: Tenant): number {
  const rainy = isRainySeason(state.clock.date.m);
  return Math.min(8, built(state).reduce((a, c) => a + c.sat(t, rainy), 0));
}

export const appealTotal = (state: GameState): number => built(state).reduce((a, c) => a + c.appeal, 0) + decorEffects(state).appeal;

export const facilitiesSystem: System = {
  id: 'facilities',

  onDay(state, ctx) {
    const day = state.clock.elapsedDays;
    for (const room of allRooms(state)) {
      const rn = room.renovation;
      if (!rn) continue;
      const tenant = room.tenantId ? state.tenants[room.tenantId] : undefined;
      if (day >= rn.untilDay) {
        const up = UPGRADE_BY_ID[rn.id];
        if (up) {
          const factor = upgradeFactor(room, up, buildingRentPremium(state));
          applyUpgrade(room, up);
          repriceForUpgrade(state, room, factor);
          // Renovasi yang memperbaiki kamar (cat, kamar mandi, total) menepati janji perbaikan ke penghuninya.
          if (up.kind !== 'facility') state.events.promises = state.events.promises.filter((p) => p.roomId !== room.id);
        }
        room.renovation = null;
        pushMessage(state, ctx, { from: 'Tukang', kind: 'info', textKey: 'msg.renovation_done', params: { room: room.name, what: `upgrade.${rn.id}` } });
      } else if (tenant && tenant.status !== 'pindah') {
        // Penghuni terganggu debu dan suara selama renovasi.
        tenant.satisfaction = clamp(tenant.satisfaction - 0.8, 0, 100);
        tenant.stress = clamp(tenant.stress + 1, 0, 100);
      }
    }
  },
};

/** Paket perabot dasar: semua peningkatan fasilitas murah (tanpa pengerjaan) yang belum dimiliki kamar ini. */
export function basicBundle(state: GameState, room: Room): { ups: RoomUpgrade[]; total: number } {
  const ups = ROOM_UPGRADES.filter((u) => u.kind === 'facility' && u.days === 0 && upgradeBlocker(room, u) === null);
  return { ups, total: ups.reduce((a, u) => a + upgradeCost(state, u), 0) };
}
