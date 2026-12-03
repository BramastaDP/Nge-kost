import { chance, pick, rand, randInt, seedFrom } from './rng';
import type { Fx, FacilityId, GearKey, ItemId, Op, Station, WarnetState } from './types';
import {
  ACHIEVEMENTS, DECOR, FACILITIES, GEAR, ITEMS, ITEM_BY_ID, MISSION_TEMPLATES, OP_CANDIDATES, PKG, START_CASH, START_STATIONS,
  VIP_RATE_DEFAULT, WIFI_LEVELS, levelOf, MARKET_RATE, WEEKLY_TEMPLATES,
} from '../data/catalog';
import type { Mission } from './types';

export const nid = (s: WarnetState, p: string): string => `${p}${s.nextId++}`;
export const absHour = (s: Pick<WarnetState, 'day' | 'hour'>): number => s.day * 24 + s.hour;
/** 0 = Senin … 6 = Minggu; hari 1 = Senin. */
export const dow = (day: number): number => (day - 1) % 7;
export const isWeekend = (day: number): boolean => dow(day) >= 5;
export const DAY_NAMES = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];

export const regulars = (s: WarnetState): Station[] => s.stations.filter((x) => !x.vip);
export const vips = (s: WarnetState): Station[] => s.stations.filter((x) => x.vip);
export const level = (s: WarnetState): number => levelOf(s.xp);
export const hasFacility = (s: WarnetState, id: FacilityId | string): boolean => s.facilities.includes(id as FacilityId);
export const stationNo = (s: WarnetState, st: Station): number => s.stations.filter((x) => x.vip === st.vip).findIndex((x) => x.id === st.id) + 1;
export const stationLabel = (s: WarnetState, st: Station): string => `${st.vip ? 'VIP' : 'Bilik'} #${String(stationNo(s, st)).padStart(2, '0')}`;

/** Tambahan tarif per jam dari perangkat yang terpasang. */
export function gearBonus(s: WarnetState): number {
  let b = 0;
  for (const k of ['monitor', 'pc', 'input', 'chair'] as GearKey[]) b += GEAR[k].levels[s.gear[k] - 1]!.rateBonus;
  return b;
}

/** Kenyamanan (0..~45): perangkat, Wi-Fi, fasilitas, dekorasi. */
export function comfort(s: WarnetState, vip = false): number {
  let c = 0;
  for (const k of Object.keys(GEAR) as GearKey[]) c += GEAR[k].levels[s.gear[k] - 1]!.comfort;
  c += WIFI_LEVELS[s.wifi - 1]!.comfort;
  if (hasFacility(s, 'ac')) c += 8;
  for (const d of DECOR) if (s.decor.includes(d.id)) c += d.comfort ?? 0;
  if (vip) c += 12;
  return c;
}

export function attractiveness(s: WarnetState): number {
  let a = 0.55 + 0.22 * (s.rating - 1);
  for (const d of DECOR) if (s.decor.includes(d.id)) a *= 1 + (d.attract ?? 0);
  if (hasFacility(s, 'ac')) a *= 1.1;
  return a;
}

/** Faktor harga: <1 bila terlalu mahal dibanding nilai yang dirasakan, >1 bila murah. */
export function priceFactor(s: WarnetState, discount = 0): number {
  const value = MARKET_RATE * (1 + comfort(s) / 60);
  const paid = Math.max(500, (s.tariff + gearBonus(s)) * (1 - discount));
  return Math.min(1.5, Math.max(0.35, Math.pow(value / paid, 1.4)));
}

/** Menaikkan daya tarik seiring jumlah bilik (word of mouth), bukan hanya reputasi. */
export const stationDraw = (s: WarnetState): number => 1 + 0.07 * (regulars(s).length - 4) + 0.1 * vips(s).length;

export function pushFx(s: WarnetState, k: Fx['k'], text: string, stationId?: string): void {
  s.fx.push({ k, text, stationId });
  if (s.fx.length > 24) s.fx.shift();
}

export function genWeekly(s: WarnetState): void {
  const t = WEEKLY_TEMPLATES[Math.floor(rand(s) * WEEKLY_TEMPLATES.length)]!;
  const scale = (regulars(s).length / 4) * (1 + (level(s) - 1) * 0.05);
  const target = t.kind === 'billing' ? Math.round((t.base * scale) / 100_000) * 100_000 : Math.round(t.base * scale);
  s.weekly = { kind: t.kind, target, reward: Math.round((t.reward * (1 + (level(s) - 1) * 0.08)) / 10_000) * 10_000, claimed: false, startDay: s.day };
  s.wk = { served: 0, billing: 0, mie: 0, orders: 0 };
}

export function newStation(s: WarnetState, vip: boolean): Station {
  return { id: nid(s, vip ? 'v' : 'b'), vip, condition: 100, cleanliness: 100, status: 'kosong', customerId: null };
}

export function makeCandidates(s: WarnetState): Op[] {
  const have = new Set(s.ops.map((o) => o.name));
  const pool = OP_CANDIDATES.filter((c) => !have.has(c.name));
  const out: Op[] = [];
  const pickable = [...pool];
  while (out.length < 2 && pickable.length) {
    const i = Math.floor(rand(s) * pickable.length);
    const c = pickable.splice(i, 1)[0]!;
    out.push({ id: nid(s, 'op'), name: c.name, level: 1, shift: out.length === 0 ? 'pagi' : 'malam', wage: c.wage, stamina: 100, perks: c.perks });
  }
  return out;
}

export function genMissions(s: WarnetState): Mission[] {
  const pool = [...MISSION_TEMPLATES];
  const n = regulars(s).length;
  const out: Mission[] = [];
  while (out.length < 4 && pool.length) {
    const t = pool.splice(Math.floor(rand(s) * pool.length), 1)[0]!;
    const target = Math.max(t.base, Math.round(t.scale(n) * (1 + (level(s) - 1) * 0.06)));
    const reward = Math.round((t.reward * (1 + (level(s) - 1) * 0.08)) / 5000) * 5000;
    out.push({ id: nid(s, 'm'), kind: t.kind, target: t.kind === 'billing' ? Math.round(target / 10_000) * 10_000 : target, reward, claimed: false });
  }
  return out;
}

export function newGame(opts: { seed?: string; juragan?: string; name?: string } = {}): WarnetState {
  const s: WarnetState = {
    v: 1, rng: seedFrom(opts.seed ?? 'WARNET'), juragan: opts.juragan ?? 'Juragan', name: opts.name ?? 'NGE-WARNET JAYA',
    day: 1, hour: 8, cash: START_CASH, rating: 3.5, reviewCount: 0, xp: 0, tariff: 5000, vipTariff: VIP_RATE_DEFAULT,
    promos: { begadang: false, pelajar: false, happy: false },
    gear: { monitor: 1, pc: 1, input: 1, chair: 1, desk: 1 }, wifi: 1, facilities: [], decor: [], floor2: false,
    stations: [], customers: [], orders: [], incidents: [],
    stock: { mie: 10, esteh: 12, kopi: 8, gorengan: 0 }, autoAntar: true,
    ops: [], candidates: [], reviews: [], reviewStats: { puas: 0, biasa: 0, komplain: 0 },
    today: { billing: 0, kantin: 0, customers: 0, razia: 0, lain: 0, occupiedHours: 0 },
    counters: { served: 0, begadang: 0, mie: 0, cleaned: 0, orders: 0, billing: 0 },
    missions: [], chestClaimed: false, achievements: [],
    stats: { totalCuan: 0, mie: 0, pelanggan: 0, raziaLolos: 0, begadang: 0, trofi: 0, pergi: 0 },
    pendingEvent: null, lastReport: null, reports: [], lockUntil: 0, tournament: null, lastTournamentDay: 0, lastRaziaDay: -9, nextId: 1, log: [],
    speed: 1, cleanCd: 0, regulars: [], season: null, news: null, weekly: null, wk: { served: 0, billing: 0, mie: 0, orders: 0 }, titles: [], fx: [], loans: [], rp: { seed: opts.seed ?? 'WARNET', bonus: 0, n: 0, entries: [], broken: false }, evLast: {}, journal: [], journalRead: 0, endingSeen: false,
  };
  for (let i = 0; i < START_STATIONS; i++) s.stations.push(newStation(s, false));
  s.candidates = makeCandidates(s);
  s.missions = genMissions(s);
  genWeekly(s);
  return s;
}

/** Melengkapi bidang baru pada save lama supaya tetap terbaca. */
export function normalize(raw: WarnetState): WarnetState {
  const d = newGame({ seed: 'norm' });
  const s = raw as unknown as Record<string, unknown>;
  const base = d as unknown as Record<string, unknown>;
  const hadRp = s.rp !== undefined;
  for (const k of Object.keys(base)) if (s[k] === undefined) s[k] = base[k];
  // Save lama tanpa rekaman tidak bisa diverifikasi ulang.
  if (!hadRp) raw.rp = { seed: '', bonus: 0, n: 0, entries: [], broken: true };
  raw.fx = [];
  return raw;
}

export const itemUnlocked = (s: WarnetState, id: ItemId): boolean => level(s) >= ITEM_BY_ID[id].unlockLevel;
export const availableItems = (s: WarnetState): ItemId[] => ITEMS.filter((i) => itemUnlocked(s, i.id) && s.stock[i.id] > 0).map((i) => i.id);
export const pushLog = (s: WarnetState, text: string): void => {
  s.log.unshift(text); if (s.log.length > 30) s.log.length = 30;
  s.journal.unshift({ id: s.nextId++, day: s.day, hour: s.hour, text }); if (s.journal.length > 80) s.journal.length = 80;
};
export const ratingOk = (s: WarnetState, req: number): boolean => s.rating >= req - 0.08;

export { chance, pick, randInt, ACHIEVEMENTS, FACILITIES, ITEMS, PKG };
