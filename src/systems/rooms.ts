import { OK, clamp, fail, findRoom, type CommandResult } from '../engine/helpers';
import { book } from '../engine/helpers';
import type { GameState, Room } from '../engine/types';
import { ECONOMY, inflationFactor } from '../data/economy';
import { hasStaff, staffSkill } from './staff';
import type { System } from './types';

export const roomsSystem: System = {
  id: 'rooms',

  onDay(state) {
    for (const p of state.properties) {
      for (const r of p.rooms) {
        r.cleanliness = clamp(r.cleanliness - (r.tenantId ? 0.4 : 0.1), 0, 100);
        r.condition = clamp(r.condition - 0.055, 0, 100);
      }
    }
  },

  onMonthStart(state) {
    // Jasa kebersihan bulanan (biayanya ada di sistem keuangan); digantikan bila punya petugas kebersihan.
    if (hasStaff(state, 'kebersihan')) return;
    for (const p of state.properties) {
      for (const r of p.rooms) r.cleanliness = clamp(r.cleanliness + ECONOMY.cleaningServiceRestore, 0, 100);
    }
  },
};

export const MIN_ROOM_RENT = 200_000;
export const MAX_ROOM_RENT = 4_000_000;

export function setRent(state: GameState, roomId: string, rent: number): CommandResult {
  const room = findRoom(state, roomId);
  if (!room) return fail('err.no_room');
  const next = clamp(Math.round(rent / 10_000) * 10_000, MIN_ROOM_RENT, MAX_ROOM_RENT);
  if (next === room.rent) return fail('err.no_change');
  room.rent = next;
  return OK;
}

/** Di atas ambang ini, kamar dianggap sudah bersih/bagus dan tidak perlu ditangani lagi. */
export const CLEAN_OK = 90;
export const REPAIR_OK = 90;

const money = (state: GameState, base: number): number =>
  Math.round((base * inflationFactor(state.clock.elapsedDays)) / 1000) * 1000;

/** Biaya membersihkan satu kamar (ikut inflasi). Dipakai engine dan UI supaya selalu sama. */
export const cleanCost = (state: GameState): number => money(state, ECONOMY.cleanRoomCost);

/** Biaya memperbaiki satu kamar: lebih murah bila ada tukang (maks. diskon 75%, tak pernah negatif walau 3 tukang). */
export const repairCost = (state: GameState): number => money(state, REPAIR_BASE * Math.max(0.25, 1 - 0.3 * staffSkill(state, 'tukang')));

const REPAIR_BASE = 150_000;

/** Kunci galat bila kamar tak perlu/tak bisa dibersihkan, atau null bila boleh. */
export function cleanBlocker(room: Room): string | null {
  if (room.renovation) return 'err.room_renovating';
  if (room.cleanliness >= CLEAN_OK) return 'err.already_clean';
  return null;
}

export function repairBlocker(room: Room): string | null {
  if (room.renovation) return 'err.room_renovating';
  if (room.condition >= REPAIR_OK) return 'err.already_good';
  return null;
}

export function cleanRoom(state: GameState, roomId: string): CommandResult {
  const room = findRoom(state, roomId);
  if (!room) return fail('err.no_room');
  const blocked = cleanBlocker(room);
  if (blocked) return fail(blocked);
  const cost = cleanCost(state);
  if (state.finance.cash < cost) return fail('err.no_cash');
  book(state, { kind: 'expense', category: 'kebersihan', amount: cost, note: room.name });
  room.cleanliness = Math.max(room.cleanliness, 95);
  return OK;
}

/** Perbaiki kamar. Menepati janji perbaikan bila ada. */
export function repairRoom(state: GameState, roomId: string): CommandResult {
  const room = findRoom(state, roomId);
  if (!room) return fail('err.no_room');
  const blocked = repairBlocker(room);
  if (blocked) return fail(blocked);
  const cost = repairCost(state);
  if (state.finance.cash < cost) return fail('err.no_cash');
  book(state, { kind: 'expense', category: 'perbaikan', amount: cost, note: room.name });
  room.condition = clamp(room.condition + 25, 0, 100);
  state.events.promises = state.events.promises.filter((p) => p.roomId !== roomId);
  return OK;
}
