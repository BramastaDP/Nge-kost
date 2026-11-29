import { book, fail, linkNeighbors, OK, pushMessage, type CommandResult, type Ctx } from '../engine/helpers';
import type { GameState, Room } from '../engine/types';
import { inflationFactor } from '../data/economy';
import { gateOpen, levelOf } from '../data/progress';
import { addJournal } from './journal';

export const MAX_ROOMS_PER_FLOOR = 5;
export const MAX_FLOORS = 3;
export const FLOOR3_LEVEL = 6;

export const NORTH_MIN_REP = 65;
export const NORTH_BASE_COST = 25_000_000;
export const NORTH_PROSPECT_MULT = 1.18;
export const NORTH_RENT_MULT = 1.06;
export const NORTH_WARUNG_MULT = 1.15;

const round100k = (n: number): number => Math.round(n / 100_000) * 100_000;

export function addRoomCost(state: GameState, bathroom: 'luar' | 'dalam'): number {
  const base = bathroom === 'dalam' ? 12_500_000 : 8_000_000;
  return round100k(base * inflationFactor(state.clock.elapsedDays));
}

export function addFloorCost(state: GameState): number {
  return round100k(28_000_000 * inflationFactor(state.clock.elapsedDays));
}

export function districtUnlockCost(state: GameState): number {
  return round100k(NORTH_BASE_COST * inflationFactor(state.clock.elapsedDays));
}

export function nextRoomNumber(rooms: Room[]): number {
  let max = 0;
  for (const r of rooms) {
    const m = /^room_(\d+)$/.exec(r.id);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return max + 1;
}

export function floorsSummary(state: GameState): { floor: number; count: number; max: number }[] {
  const rooms = state.properties[0]?.rooms ?? [];
  const floors = [...new Set(rooms.map((r) => r.floor))].sort((a, b) => a - b);
  return floors.map((floor) => ({
    floor,
    count: rooms.filter((r) => r.floor === floor).length,
    max: MAX_ROOMS_PER_FLOOR,
  }));
}

function makeRoom(num: number, floor: number, type: Room['type'], bathroom: 'luar' | 'dalam'): Room {
  const inside = bathroom === 'dalam';
  return {
    id: `room_${num}`,
    name: `Kamar ${num}`,
    floor,
    sizeM2: inside ? 12 : 9,
    type,
    rent: inside ? 850_000 : 600_000,
    cleanliness: 95,
    condition: 90,
    bathroom,
    facilities: inside ? ['kasur', 'lemari', 'ac', 'meja'] : ['kasur', 'lemari', 'kipas'],
    tenantId: null,
    neighbors: [],
    kwhMonth: 0,
    kwhLast: 0,
    waterMonth: 0,
    waterLast: 0,
    renovation: null,
  };
}

/** Bangun 1 kamar tambahan di lantai yang sudah ada (maks 5 kamar per lantai). */
export function addRoom(state: GameState, floor: number, bathroom: 'luar' | 'dalam'): CommandResult {
  if (!gateOpen(state.progress.xp, 'ekspansi')) return fail('err.need_level');
  const prop = state.properties[0];
  if (!prop || prop.rooms.length === 0) return fail('err.no_room');
  const onFloor = prop.rooms.filter((r) => r.floor === floor);
  if (onFloor.length === 0) return fail('err.bad_floor');
  if (onFloor.length >= MAX_ROOMS_PER_FLOOR) return fail('err.floor_full');
  const cost = addRoomCost(state, bathroom);
  if (state.finance.cash < cost) return fail('err.no_cash');

  book(state, { kind: 'expense', category: 'ekspansi', amount: cost, note: `room_f${floor}_${bathroom}` });
  const num = nextRoomNumber(prop.rooms);
  const type = prop.rooms[0]?.type ?? 'campur';
  const room = makeRoom(num, floor, type, bathroom);
  prop.rooms.push(room);
  linkNeighbors(prop.rooms);
  addJournal(state, { kind: 'bangunan', textKey: 'journal.add_room', params: { room: room.name, floor } });
  return OK;
}

/** Tambah Lantai 3 beserta 3 kamar awal. */
export function addFloor(state: GameState): CommandResult {
  if (levelOf(state.progress.xp) < FLOOR3_LEVEL) return fail('err.need_level');
  const prop = state.properties[0];
  if (!prop || prop.rooms.length === 0) return fail('err.no_room');
  const maxFloor = Math.max(...prop.rooms.map((r) => r.floor));
  if (maxFloor >= MAX_FLOORS) return fail('err.max_floors');
  const cost = addFloorCost(state);
  if (state.finance.cash < cost) return fail('err.no_cash');

  book(state, { kind: 'expense', category: 'ekspansi', amount: cost, note: `floor_${maxFloor + 1}` });
  const newFloor = maxFloor + 1;
  const type = prop.rooms[0]?.type ?? 'campur';
  let num = nextRoomNumber(prop.rooms);
  prop.rooms.push(
    makeRoom(num++, newFloor, type, 'luar'),
    makeRoom(num++, newFloor, type, 'luar'),
    makeRoom(num++, newFloor, type, 'dalam'),
  );
  linkNeighbors(prop.rooms);
  addJournal(state, { kind: 'bangunan', textKey: 'journal.add_floor', params: { floor: newFloor } });
  return OK;
}

/** Buka akses ke kawasan utara peta untuk memperluas pasar kost. */
export function unlockDistrict(state: GameState, ctx: Ctx): CommandResult {
  if (state.world.unlockedNorth) return fail('err.already_unlocked');
  if (!gateOpen(state.progress.xp, 'kawasan')) return fail('err.need_level');
  if (state.reputation < NORTH_MIN_REP) return fail('err.need_rep');
  const cost = districtUnlockCost(state);
  if (state.finance.cash < cost) return fail('err.no_cash');

  book(state, { kind: 'expense', category: 'ekspansi', amount: cost, note: 'unlock_north' });
  state.world.unlockedNorth = true;
  addJournal(state, { kind: 'bangunan', textKey: 'journal.unlock_north', params: {} });
  pushMessage(state, ctx, { from: 'Kabar Kawasan', kind: 'info', textKey: 'msg.north_unlocked', params: {} });
  return OK;
}
