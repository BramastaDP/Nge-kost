import { allRooms, fail, OK, type CommandResult } from '../engine/helpers';
import type { GameState, Room } from '../engine/types';
import { ROOM_UPGRADES, UPGRADE_BY_ID, type RoomUpgrade } from '../data/upgrades';
import { buyUpgrade, upgradeBlocker, upgradeCost } from './facilities';
import { cleanBlocker, cleanCost, cleanRoom, repairBlocker, repairCost, repairRoom, REPAIR_OK } from './rooms';

/** Satu perbaikan menaikkan kondisi 25 poin; kamar rusak parah butuh beberapa kali. */
const repairSteps = (r: Room): number => (repairBlocker(r) === null ? Math.max(1, Math.ceil((REPAIR_OK - r.condition) / 25)) : 0);

export interface CareSummary { rooms: Room[]; clean: number; repair: number; repairs: number; cost: number; avgCondition: number }

/** Kamar yang perlu dibersihkan atau diperbaiki beserta total biayanya. */
export function careSummary(state: GameState): CareSummary {
  const rooms: Room[] = []; let clean = 0; let repair = 0; let repairs = 0;
  for (const r of allRooms(state)) {
    const c = cleanBlocker(r) === null; const p = repairBlocker(r) === null;
    if (c || p) rooms.push(r);
    if (c) clean++;
    if (p) { repair++; repairs += repairSteps(r); }
  }
  const all = allRooms(state);
  return {
    rooms, clean, repair, repairs,
    cost: clean * cleanCost(state) + repairs * repairCost(state),
    avgCondition: all.length ? Math.round(all.reduce((a, r) => a + r.condition, 0) / all.length) : 100,
  };
}

/** Rawat semua kamar yang perlu: bersihkan dan perbaiki sekaligus (semua atau tidak sama sekali). */
export function careAll(state: GameState): CommandResult {
  const sum = careSummary(state);
  if (sum.rooms.length === 0) return fail('err.nothing_to_do');
  if (state.finance.cash < sum.cost) return fail('err.no_cash');
  for (const r of sum.rooms) {
    if (cleanBlocker(r) === null) cleanRoom(state, r.id);
    for (let k = 0; k < 6 && repairBlocker(r) === null; k++) repairRoom(state, r.id);
  }
  return OK;
}

export interface BulkLine { up: RoomUpgrade; rooms: number; cost: number }

/** Untuk tiap peningkatan: berapa kamar yang bisa dipasangi dan biayanya. */
export function bulkLines(state: GameState): BulkLine[] {
  const rooms = allRooms(state);
  return ROOM_UPGRADES.map((up) => {
    const ok = rooms.filter((r) => upgradeBlocker(r, up) === null);
    return { up, rooms: ok.length, cost: ok.length * upgradeCost(state, up) };
  }).filter((l) => l.rooms > 0);
}

export const MAX_BULK = 12;

/** Pasang peningkatan terpilih di semua kamar yang memenuhi syarat; semua atau tidak sama sekali. */
export function bulkUpgrade(state: GameState, ids: string[]): CommandResult {
  const uniq = [...new Set(ids)].slice(0, MAX_BULK);
  if (uniq.length === 0 || uniq.some((id) => !UPGRADE_BY_ID[id])) return fail('err.bad_upgrade');
  const jobs: { roomId: string; id: string }[] = [];
  let total = 0;
  for (const id of uniq) {
    const up = UPGRADE_BY_ID[id]!;
    for (const r of allRooms(state)) if (upgradeBlocker(r, up) === null) { jobs.push({ roomId: r.id, id }); total += upgradeCost(state, up); }
  }
  if (jobs.length === 0) return fail('err.nothing_to_do');
  if (state.finance.cash < total) return fail('err.no_cash');
  for (const j of jobs) buyUpgrade(state, j.roomId, j.id);
  return OK;
}
