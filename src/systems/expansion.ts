import { book, clamp, fail, linkNeighbors, OK, pushMessage, type CommandResult, type Ctx } from '../engine/helpers';
import type { ConstructionProject, GameState, LandmarkProjectId, Room } from '../engine/types';
import type { System } from './types';
import { staffCount } from './staff';
import { cityOf } from '../data/cities';
import { inflationFactor } from '../data/economy';
import { gateOpen, levelOf } from '../data/progress';
import { addJournal } from './journal';
import { applyBuildDiscount } from '../online/liveEvent';

export const MAX_ROOMS_PER_FLOOR = 5;
export const MAX_FLOORS = 4;
export const FLOOR_STARTER_ROOMS = 2;
export const FLOOR2_LEVEL = 3;
export const FLOOR3_LEVEL = 6;
export const FLOOR4_LEVEL = 9;
/** Level minimum untuk membuka lantai ke-n (gedung 4 tingkat × 5 kamar = 20 kamar maks). */
export const FLOOR_LEVELS: Record<number, number> = { 2: FLOOR2_LEVEL, 3: FLOOR3_LEVEL, 4: FLOOR4_LEVEL };
export const floorLevel = (floor: number): number => FLOOR_LEVELS[floor] ?? 99;
/** Lama pengerjaan (hari permainan). Biaya dibayar di muka; kamar/lantai jadi setelah tukang selesai. */
export const ROOM_BUILD_DAYS = 2;
export const FLOOR_BUILD_DAYS = 5;

export const NORTH_MIN_REP = 65;
export const NORTH_BASE_COST = 25_000_000;
export const NORTH_PROSPECT_MULT = 1.18;
export const NORTH_RENT_MULT = 1.06;
export const NORTH_WARUNG_MULT = 1.15;

const round100k = (n: number): number => Math.round(n / 100_000) * 100_000;

/** Biaya beli & bangun 1 slot kamar terkunci di lantai tertentu (progresif per slot & lantai). */
export function addRoomCost(state: GameState, bathroom: 'luar' | 'dalam', floor = 1): number {
  const base = bathroom === 'dalam' ? 7_500_000 : 5_000_000;
  const prop = state.properties[0];
  const onFloor = prop ? prop.rooms.filter((r) => r.floor === floor).length : FLOOR_STARTER_ROOMS;
  const pending = state.projects.filter((p) => p.kind === 'room' && p.floor === floor).length;
  const slotIndex = Math.max(0, onFloor + pending - FLOOR_STARTER_ROOMS);
  const slotMult = 1 + slotIndex * 0.2;
  const floorMult = floor <= 1 ? 1 : floor === 2 ? 1.2 : floor === 3 ? 1.45 : 1.75;
  return applyBuildDiscount(round100k(base * slotMult * floorMult * inflationFactor(state.clock.elapsedDays)));
}

const FLOOR_BASE_COSTS: Record<number, number> = {
  2: 16_000_000,
  3: 28_000_000,
  4: 45_000_000,
};

/** Biaya upgrade & membuka lantai ke-n (termasuk 2 kamar awal; makin tinggi makin mahal). */
export function addFloorCost(state: GameState, floor = 2): number {
  const base = FLOOR_BASE_COSTS[floor] ?? 45_000_000 * Math.max(1, floor - 2);
  return applyBuildDiscount(round100k(base * inflationFactor(state.clock.elapsedDays)));
}

/** Banyaknya proyek yang bisa berjalan bersamaan: 1 tukang borongan + tiap tukang karyawan (maks 3) + slot berlian permanen (maks 2). */
export const builderCapacity = (state: GameState): number =>
  1 + staffCount(state, 'tukang') + Math.min(2, state.world?.extraBuilderSlots ?? 0);

/** Nomor lantai berikutnya yang bisa dibangun (memperhitungkan proyek lantai yang sedang berjalan). */
export function nextFloorNumber(state: GameState): number {
  const rooms = state.properties[0]?.rooms ?? [];
  const top = rooms.length ? Math.max(...rooms.map((r) => r.floor)) : 1;
  return top + state.projects.filter((p) => p.kind === 'floor').length + 1;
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

function makeRoom(num: number, floor: number, type: Room['type'], bathroom: 'luar' | 'dalam', rentMult = 1): Room {
  const inside = bathroom === 'dalam';
  const baseRent = inside ? 850_000 : 600_000;
  return {
    id: `room_${num}`,
    name: `Kamar ${num}`,
    floor,
    sizeM2: inside ? 12 : 9,
    type,
    rent: Math.round((baseRent * rentMult) / 10_000) * 10_000,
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

/** Mulai proyek 1 kamar tambahan di lantai yang sudah terbuka (maks 5 kamar per lantai); jadi setelah `ROOM_BUILD_DAYS` hari. */
export function addRoom(state: GameState, floor: number, bathroom: 'luar' | 'dalam'): CommandResult {
  if (!gateOpen(state.progress.xp, 'ekspansi')) return fail('err.need_level');
  const prop = state.properties[0];
  if (!prop || prop.rooms.length === 0) return fail('err.no_room');
  const onFloor = prop.rooms.filter((r) => r.floor === floor);
  if (onFloor.length === 0) return fail('err.bad_floor');
  const pending = state.projects.filter((p) => p.kind === 'room' && p.floor === floor).length;
  if (onFloor.length + pending >= MAX_ROOMS_PER_FLOOR) return fail('err.floor_full');
  if (state.projects.length >= builderCapacity(state)) return fail('err.builders_busy');
  const cost = addRoomCost(state, bathroom, floor);
  if (state.finance.cash < cost) return fail('err.no_cash');

  book(state, { kind: 'expense', category: 'ekspansi', amount: cost, note: `room_f${floor}_${bathroom}`, capex: true });
  startProject(state, { kind: 'room', floor, bathroom }, ROOM_BUILD_DAYS);
  return OK;
}

/** Mulai proyek buka/upgrade lantai berikutnya (lantai 2-4) beserta 2 kamar awal; jadi setelah `FLOOR_BUILD_DAYS` hari. */
export function addFloor(state: GameState): CommandResult {
  const prop = state.properties[0];
  if (!prop || prop.rooms.length === 0) return fail('err.no_room');
  const newFloor = nextFloorNumber(state);
  if (newFloor > MAX_FLOORS) return fail('err.max_floors');
  if (levelOf(state.progress.xp) < floorLevel(newFloor)) return fail('err.need_level');
  if (state.projects.length >= builderCapacity(state)) return fail('err.builders_busy');
  const cost = addFloorCost(state, newFloor);
  if (state.finance.cash < cost) return fail('err.no_cash');

  book(state, { kind: 'expense', category: 'ekspansi', amount: cost, note: `floor_${newFloor}`, capex: true });
  startProject(state, { kind: 'floor', floor: newFloor, bathroom: 'luar' }, FLOOR_BUILD_DAYS);
  return OK;
}

function startProject(state: GameState, p: Pick<ConstructionProject, 'kind' | 'floor' | 'bathroom'>, days: number): void {
  const startDay = state.clock.elapsedDays;
  state.projects.push({ id: `prj_${startDay}_${state.projects.length}_${p.kind}${p.floor}`, ...p, startDay, untilDay: startDay + days });
}

/** Selesaikan proyek yang waktunya tiba: kamar/lantai muncul, tetangga dihubungkan ulang, penghuni diberi kabar. */
function finishProjects(state: GameState, ctx: Ctx): void {
  const prop = state.properties[0];
  if (!prop || state.projects.length === 0) return;
  const done = state.projects.filter((p) => p.untilDay <= state.clock.elapsedDays);
  if (done.length === 0) return;
  state.projects = state.projects.filter((p) => p.untilDay > state.clock.elapsedDays);
  const rentMult = cityOf(state).rentMult;
  for (const p of done) {
    const type = prop.rooms[0]?.type ?? 'campur';
    let num = nextRoomNumber(prop.rooms);
    if (p.kind === 'room') {
      const room = makeRoom(num, p.floor, type, p.bathroom, rentMult);
      prop.rooms.push(room);
      addJournal(state, { kind: 'bangunan', textKey: 'journal.add_room', params: { room: room.name, floor: p.floor } });
      pushMessage(state, ctx, { from: 'Tukang', kind: 'info', textKey: 'msg.build_room_done', params: { room: room.name } });
    } else {
      prop.rooms.push(makeRoom(num++, p.floor, type, 'luar', rentMult), makeRoom(num++, p.floor, type, 'dalam', rentMult));
      addJournal(state, { kind: 'bangunan', textKey: 'journal.add_floor', params: { floor: p.floor } });
      pushMessage(state, ctx, { from: 'Tukang', kind: 'info', textKey: 'msg.build_floor_done', params: { floor: p.floor } });
    }
    linkNeighbors(prop.rooms);
  }
}

export const constructionSystem: System = {
  id: 'construction',
  onDay(state, ctx) { finishProjects(state, ctx); },
};

/** Selesaikan seluruh proyek pembangunan kamar/lantai yang sedang berjalan secara instan (dipakai Toko Berlian). */
export function rushAllProjects(state: GameState, ctx: Ctx): number {
  const count = state.projects.length;
  if (count === 0) return 0;
  for (const p of state.projects) p.untilDay = state.clock.elapsedDays;
  finishProjects(state, ctx);
  return count;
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

export interface CityProjectDef {
  id: LandmarkProjectId;
  name: string;
  minLevel: number;
  cost: number;
  monthlyIncome: number;
  prospectMult: number;
  rentMult: number;
  repBonus: number;
  perks: string[];
}

export const LANDMARK_IDS: readonly LandmarkProjectId[] = ['bioskop', 'jembatan', 'embung', 'taman', 'futsal', 'yayasan', 'klinik', 'menara'];

const BASE_PROJECTS: Record<Exclude<LandmarkProjectId, 'taman' | 'futsal' | 'yayasan' | 'klinik' | 'menara'>, CityProjectDef> = {
  bioskop: {
    id: 'bioskop',
    name: 'Bioskop & Foodcourt',
    minLevel: 10,
    cost: 250_000_000,
    monthlyIncome: 14_000_000,
    prospectMult: 1.15,
    rentMult: 1.05,
    repBonus: 6,
    perks: [
      'Pendapatan pasif bulanan ~Rp 14 juta dari bagi hasil tiket & tenant foodcourt',
      'Permintaan calon penghuni naik +15% & harga sewa wajar +5%',
      'Bonus langsung +6 reputasi kawasan',
    ],
  },
  jembatan: {
    id: 'jembatan',
    name: 'Revitalisasi Jembatan',
    minLevel: 14,
    cost: 1_200_000_000,
    monthlyIncome: 58_000_000,
    prospectMult: 1.25,
    rentMult: 1.1,
    repBonus: 12,
    perks: [
      'Pendapatan konsesi & komersial jembatan ~Rp 58 juta/bulan',
      'Lonjakan permintaan sewa dari koridor Tebet (+25%) & sewa wajar +10%',
      'Bonus langsung +12 reputasi & ikon kota milik juragan',
    ],
  },
  embung: {
    id: 'embung',
    name: 'Embung Wisata Sinduadi',
    minLevel: 12,
    cost: 450_000_000,
    monthlyIncome: 24_000_000,
    prospectMult: 1.12,
    rentMult: 1.06,
    repBonus: 8,
    perks: [
      'Menghadirkan dermaga kayu, perahu bebek wisata, gazebo & lampu taman di Embung Sinduadi (Yogyakarta)',
      'Pendapatan pasif bulanan ~Rp 24 juta dari wisata air & kafe tepi sawah kaki Merapi',
      'Permintaan sewa naik +12%, sewa wajar +6%, serta bonus langsung +8 reputasi',
    ],
  },
};

const EXTRA_PROJECTS: Record<'taman' | 'futsal' | 'yayasan' | 'klinik' | 'menara', CityProjectDef> = {
  taman: {
  id: 'taman',
  name: 'Taman Warga SCBD Timur',
  minLevel: 6,
  cost: 60_000_000,
  monthlyIncome: 2_500_000,
  prospectMult: 1.03,
  rentMult: 1.01,
  repBonus: 3,
  perks: [
    'Taman kecil dengan bangku, gazebo, dan lampu di kawasan SCBD timur Jakarta',
    'Pendapatan pasif ~Rp 2,5 juta/bulan dari sewa lapak jajanan akhir pekan',
    'Reputasi lingkungan +6 dan minat calon penghuni naik 3%',
  ],
  },
  futsal: {
  id: 'futsal',
  name: 'Lapangan Futsal Warga Tebet',
  minLevel: 8,
  cost: 140_000_000,
  monthlyIncome: 6_000_000,
  prospectMult: 1.06,
  rentMult: 1.02,
  repBonus: 5,
  perks: [
    'Lapangan futsal sintetis berpagar jaring di kawasan Tebet',
    'Pendapatan pasif ~Rp 6 juta/bulan dari sewa lapangan dan kantin',
    'Reputasi lingkungan +8 dan minat calon penghuni naik 6%',
  ],
  },
  // Proyek raksasa untuk juragan kelas atas: tidak punya lokasi di peta, tetapi berpengaruh besar pada seluruh usahamu.
  yayasan: {
    id: 'yayasan',
    name: 'Yayasan Beasiswa Juragan',
    minLevel: 13,
    cost: 3_000_000_000,
    monthlyIncome: 45_000_000,
    prospectMult: 1.08,
    rentMult: 1.03,
    repBonus: 10,
    perks: [
      'Yayasan yang membiayai anak berprestasi dan dikelola atas namamu',
      'Pendapatan pasif ~Rp 45 juta/bulan dari dana abadi dan donatur',
      'Reputasi lingkungan +20 dan minat calon penghuni naik 8%',
    ],
  },
  klinik: {
    id: 'klinik',
    name: 'Klinik & Rumah Sehat Warga',
    minLevel: 14,
    cost: 12_000_000_000,
    monthlyIncome: 190_000_000,
    prospectMult: 1.12,
    rentMult: 1.05,
    repBonus: 15,
    perks: [
      'Klinik dan rumah sehat untuk warga sekitar dan penghuni kostmu',
      'Pendapatan pasif ~Rp 190 juta/bulan dari layanan kesehatan',
      'Reputasi lingkungan +25 dan minat calon penghuni naik 12%',
    ],
  },
  menara: {
    id: 'menara',
    name: 'Menara Kost Nusantara',
    minLevel: 15,
    cost: 40_000_000_000,
    monthlyIncome: 700_000_000,
    prospectMult: 1.18,
    rentMult: 1.08,
    repBonus: 20,
    perks: [
      'Ikon kerajaan kost nasional: menara hunian dan perkantoran milikmu',
      'Pendapatan pasif ~Rp 700 juta/bulan dari sewa dan hak nama',
      'Reputasi lingkungan +30 dan minat calon penghuni naik 18%',
    ],
  },
};
export const CITY_PROJECTS: Record<LandmarkProjectId, CityProjectDef> = { ...BASE_PROJECTS, ...EXTRA_PROJECTS };
const PROJECT_RT: Partial<Record<LandmarkProjectId, number>> = { taman: 6, futsal: 8, yayasan: 20, klinik: 25, menara: 30 };

export function hasLandmark(state: Pick<GameState, 'world'>, id: LandmarkProjectId): boolean {
  return !!state.world?.landmarks?.[id];
}

export function landmarkMultipliers(state: Pick<GameState, 'world'>): { prospectMult: number; rentMult: number } {
  let prospectMult = 1 + ((state.world?.rtRep ?? 0) / 100) * 0.08; // reputasi lingkungan (RT) menambah minat calon penghuni
  let rentMult = 1;
  for (const id of LANDMARK_IDS) {
    if (!hasLandmark(state, id)) continue;
    prospectMult *= CITY_PROJECTS[id].prospectMult;
    rentMult *= CITY_PROJECTS[id].rentMult;
  }
  return { prospectMult, rentMult };
}

/** Akuisisi / revitalisasi proyek landmark kota (Bioskop & Foodcourt, Jembatan). */
export function acquireLandmark(state: GameState, ctx: Ctx, id: LandmarkProjectId): CommandResult {
  const def = CITY_PROJECTS[id];
  if (!def) return fail('err.bad_building');
  if (hasLandmark(state, id)) return fail('err.already_unlocked');
  if (levelOf(state.progress.xp) < def.minLevel) return fail('err.need_level');
  if (state.finance.cash < def.cost) return fail('err.no_cash');

  book(state, { kind: 'expense', category: 'ekspansi', amount: def.cost, note: `landmark_${id}`, capex: true });
  state.world.landmarks = { ...(state.world.landmarks ?? {}), [id]: true };
  state.reputation = clamp(state.reputation + def.repBonus, 0, 100);
  const rt = PROJECT_RT[id];
  if (rt) state.world.rtRep = clamp((state.world.rtRep ?? 0) + rt, 0, 100);
  addJournal(state, { kind: 'bangunan', textKey: 'journal.landmark_acquired', params: { name: def.name } });
  pushMessage(state, ctx, { from: 'Pemerintah Kota', kind: 'info', textKey: 'msg.landmark_acquired', params: { name: def.name, income: def.monthlyIncome } });
  return OK;
}
