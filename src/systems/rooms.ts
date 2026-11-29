import { OK, clamp, fail, findRoom, type CommandResult } from '../engine/helpers';
import { book } from '../engine/helpers';
import type { GameState } from '../engine/types';
import { ECONOMY } from '../data/economy';
import { hasStaff } from './staff';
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

export function setRent(state: GameState, roomId: string, rent: number): CommandResult {
  const room = findRoom(state, roomId);
  if (!room) return fail('err.no_room');
  room.rent = clamp(Math.round(rent / 10_000) * 10_000, 200_000, 5_000_000);
  return OK;
}

export function cleanRoom(state: GameState, roomId: string): CommandResult {
  const room = findRoom(state, roomId);
  if (!room) return fail('err.no_room');
  book(state, { kind: 'expense', category: 'kebersihan', amount: ECONOMY.cleanRoomCost, note: room.name });
  room.cleanliness = 95;
  return OK;
}
