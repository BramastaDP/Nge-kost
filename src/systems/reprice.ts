import { allRooms } from '../engine/helpers';
import type { GameState, Room } from '../engine/types';
import { inflationFactor } from '../data/economy';
import { facilityPremium, type RoomUpgrade } from '../data/upgrades';
import { addJournal } from './journal';

/** Harga otomatis naik setelah upgrade (bawaan: aktif). */
export const autoRentOn = (state: Pick<GameState, 'autoRent'>): boolean => state.autoRent !== false;

const BATH_MULT = 1.3; // sama dengan pengali kamar mandi dalam di `marketRentFor`
export const roundRent = (n: number): number => Math.round(n / 10_000) * 10_000;

/** Pengali harga wajar sebuah kamar bila peningkatan dipasang (1 = tak berpengaruh). */
export function upgradeFactor(room: Pick<Room, 'facilities' | 'bathroom'>, up: Pick<RoomUpgrade, 'kind' | 'facility'>, buildingPremium = 0): number {
  if (up.kind === 'bathroom') return room.bathroom === 'luar' ? BATH_MULT : 1;
  if (up.kind === 'paint') return 1.03;
  if (up.kind === 'overhaul') return 1.08;
  if (up.kind === 'facility' && up.facility && !room.facilities.includes(up.facility)) {
    const before = facilityPremium(room.facilities);
    const after = facilityPremium([...room.facilities, up.facility]);
    return (1 + after + buildingPremium) / (1 + before + buildingPremium);
  }
  return 1;
}

/** Perkiraan tambahan sewa per bulan dan lama balik modal bila harga mengikuti upgrade. */
export function upgradeGain(room: Room, factor: number, cost: number): { gain: number; paybackMonths: number | null } {
  const gain = Math.max(0, roundRent(room.rent * factor) - room.rent);
  return { gain, paybackMonths: gain > 0 ? Math.ceil(cost / gain) : null };
}

/**
 * Menaikkan harga pasang kamar sebesar `factor` secara otomatis saat fasilitas/gedung di-upgrade,
 * sekaligus menyesuaikan tarif sewa penghuni aktif secara proporsional (dalam batas kemampuan wajar).
 */
export function repriceRoom(state: GameState, room: Room, factor: number): { from: number; to: number } | null {
  if (!autoRentOn(state) || factor <= 1.0005) return null;
  const from = room.rent;
  const to = roundRent(from * factor);
  if (to <= from) return null;
  room.rent = to;
  const t = room.tenantId ? state.tenants[room.tenantId] : undefined;
  if (t && t.status === 'tinggal') {
    const next = roundRent(t.rent * factor);
    const limit = roundRent(t.budget * inflationFactor(state.clock.elapsedDays) * 1.25);
    const capped = Math.min(to, limit);
    if (next > t.rent && capped > t.rent) {
      t.rent = Math.min(next, capped);
      t.rentNotice = null;
    }
  }
  return { from, to };
}

export function repriceAll(state: GameState, factor: number): number {
  let n = 0;
  for (const r of allRooms(state)) if (repriceRoom(state, r, factor)) n++;
  if (n > 0) addJournal(state, { kind: 'keuangan', textKey: 'journal.reprice_all', params: { n, pct: Math.round((factor - 1) * 100) } });
  return n;
}

export function repriceForUpgrade(state: GameState, room: Room, factor: number): void {
  const r = repriceRoom(state, room, factor);
  if (r) addJournal(state, { kind: 'keuangan', textKey: 'journal.reprice', params: { room: room.name, from: r.from, to: r.to } });
}
