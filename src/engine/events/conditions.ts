import { compareDate, monthsBetween } from '../calendar';
import { allRooms, findRoom, livingTenants } from '../helpers';
import type { GameState, Room, Tenant } from '../types';
import { seasonsOn, type SeasonId } from '../../data/calendar';
import { ruleLevel } from '../../data/rules';
import type { RoomCond, TenantCond, WorldCond } from './types';

export function flagActive(state: GameState, key: string): boolean {
  const until = state.events.flags[key];
  return until !== undefined && (until === -1 || until > state.clock.elapsedDays);
}

export function activeFlags(state: GameState): string[] {
  return Object.keys(state.events.flags).filter((k) => flagActive(state, k));
}

export function worldOk(state: GameState, c: WorldCond | undefined): boolean {
  if (!c) return true;
  const date = state.clock.date;
  const rooms = allRooms(state);
  const tenants = livingTenants(state).filter((t) => t.status === 'tinggal');
  const occupied = rooms.filter((r) => r.tenantId).length;
  const occ = rooms.length ? occupied / rooms.length : 0;
  if (c.months && !c.months.includes(date.m)) return false;
  if (c.season) {
    const want = ([] as SeasonId[]).concat(c.season);
    const now = seasonsOn(date);
    if (!want.some((s) => now.has(s))) return false;
  }
  if (c.weekend !== undefined) {
    const w = new Date(Date.UTC(date.y, date.m - 1, date.d)).getUTCDay();
    if ((w === 0 || w === 6) !== c.weekend) return false;
  }
  if (c.minTenants !== undefined && tenants.length < c.minTenants) return false;
  if (c.maxTenants !== undefined && tenants.length > c.maxTenants) return false;
  if (c.minOccupancy !== undefined && occ < c.minOccupancy) return false;
  if (c.maxOccupancy !== undefined && occ > c.maxOccupancy) return false;
  if (c.minVacant !== undefined && rooms.length - occupied < c.minVacant) return false;
  if (c.minCash !== undefined && state.finance.cash < c.minCash) return false;
  if (c.maxCash !== undefined && state.finance.cash > c.maxCash) return false;
  if (c.minRep !== undefined && state.reputation < c.minRep) return false;
  if (c.maxRep !== undefined && state.reputation > c.maxRep) return false;
  if (c.minDay !== undefined && state.clock.elapsedDays < c.minDay) return false;
  if (c.flag !== undefined && !flagActive(state, c.flag)) return false;
  if (c.noFlag !== undefined && flagActive(state, c.noFlag)) return false;
  if (c.roomCondBelow !== undefined && !rooms.some((r) => r.condition < c.roomCondBelow!)) return false;
  if (c.roomCleanBelow !== undefined && !rooms.some((r) => r.cleanliness < c.roomCleanBelow!)) return false;
  if (c.kostType !== undefined && rooms[0]?.type !== c.kostType) return false;
  if (c.hasUnpaid !== undefined) {
    const late = state.invoices.some((i) => i.status === 'open' && compareDate(i.due, date) < 0);
    if (late !== c.hasUnpaid) return false;
  }
  if (c.rule) {
    const lv = ruleLevel(state.rules, c.rule.id);
    if (c.rule.minLevel !== undefined && lv < c.rule.minLevel) return false;
    if (c.rule.maxLevel !== undefined && lv > c.rule.maxLevel) return false;
  }
  if (c.minRooms !== undefined && rooms.length < c.minRooms) return false;
  if (c.unlockedNorth !== undefined && !!state.world?.unlockedNorth !== c.unlockedNorth) return false;
  if (c.lowSupply !== undefined) {
    const low = !!state.supplies && (state.supplies.token < 35 || state.supplies.galon < 35 || state.supplies.gas < 35);
    if (low !== c.lowSupply) return false;
  }
  if (c.minStaff !== undefined && state.staff.length < c.minStaff) return false;
  if (c.minSharedBathroom !== undefined) {
    const shared = rooms.filter((r) => r.tenantId && r.bathroom === 'luar').length;
    if (shared < c.minSharedBathroom) return false;
  }
  return true;
}

export function tenantOk(state: GameState, t: Tenant, c: TenantCond | true | undefined): boolean {
  if (!c || c === true) return true;
  if (c.trait && !t.traits.includes(c.trait)) return false;
  if (c.noTrait && t.traits.includes(c.noTrait)) return false;
  if (c.habit && !t.habits.includes(c.habit)) return false;
  if (c.occupation && !c.occupation.includes(t.occupation)) return false;
  if (c.religion && !c.religion.includes(t.religion)) return false;
  if (c.region && !c.region.includes(t.region)) return false;
  if (c.gender && t.gender !== c.gender) return false;
  if (c.minSat !== undefined && t.satisfaction < c.minSat) return false;
  if (c.maxSat !== undefined && t.satisfaction > c.maxSat) return false;
  if (c.minStress !== undefined && t.stress < c.minStress) return false;
  if (c.maxCash !== undefined && t.cash > c.maxCash) return false;
  if (c.minAge !== undefined && t.age < c.minAge) return false;
  if (c.maxAge !== undefined && t.age > c.maxAge) return false;
  if (c.maxReliability !== undefined && t.payReliability > c.maxReliability) return false;
  if (c.minReliability !== undefined && t.payReliability < c.minReliability) return false;
  const lived = monthsBetween(t.moveIn, state.clock.date);
  if (c.minLivedMonths !== undefined && lived < c.minLivedMonths) return false;
  if (c.maxLivedMonths !== undefined && lived > c.maxLivedMonths) return false;
  if (c.sick !== undefined && !!t.sickUntil !== c.sick) return false;
  if (c.overdue !== undefined) {
    const late = state.invoices.some((i) => i.tenantId === t.id && i.status === 'open' && compareDate(i.due, state.clock.date) < 0);
    if (late !== c.overdue) return false;
  }
  return true;
}

export function roomOk(r: Room, c: RoomCond | undefined): boolean {
  if (!c) return true;
  if (c.condBelow !== undefined && r.condition >= c.condBelow) return false;
  if (c.cleanBelow !== undefined && r.cleanliness >= c.cleanBelow) return false;
  if (c.occupied !== undefined && !!r.tenantId !== c.occupied) return false;
  if (c.floor !== undefined && r.floor !== c.floor) return false;
  if (c.bathroom !== undefined && r.bathroom !== c.bathroom) return false;
  if (c.facility !== undefined && !r.facilities.includes(c.facility)) return false;
  return true;
}

export function roomOf(state: GameState, t: Tenant): Room | undefined {
  return t.roomId ? findRoom(state, t.roomId) : undefined;
}
