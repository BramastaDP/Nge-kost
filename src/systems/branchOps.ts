import { clamp, book, fail, OK, pushMessage, type CommandResult, type Ctx } from '../engine/helpers';
import type { Branch, BranchOps, BranchProspect, BranchRoom, BranchRoomKind, BranchTenant, CityId, GameState } from '../engine/types';
import { BRANCH_ACTIVITIES, BRANCH_KIND_MULT, BRANCH_LAYOUT, CITY_PROFILE } from '../data/branchOps';
import { CITY_BY_ID } from '../data/cities';
import { ECONOMY, inflationFactor } from '../data/economy';
import { OCCUPATION_BY_ID, REGION_BY_ID } from '../data/people';
import { prevPeriod } from '../engine/calendar';
import { kostSeasonMult } from './cityEconomy';
import { BRANCH_LEVEL_BONUS, branchOf, cityBusinessBoost } from './branches';
import type { System } from './types';

const roundK = (n: number): number => Math.round(n / 1000) * 1000;
const stayOf = (ctx: Ctx, occ: BranchTenant['occupation']): number => {
  const [lo, hi] = OCCUPATION_BY_ID[occ].stayMonths;
  return Math.max(3, Math.round(ctx.rng.int(lo, hi) * 0.5));
};
const round25 = (n: number): number => Math.round(n / 25_000) * 25_000;
const UPKEEP = 250_000;
const UTILITIES_PER_ROOM = 90_000;
export const MAX_PROSPECTS = 6;
export const MIN_RENT = 200_000;
export const MAX_RENT = 8_000_000;

/** Harga pasar kamar standar (AC) di kota itu sekarang. */
export function branchMarketRent(state: GameState, cityId: CityId): number {
  const city = CITY_BY_ID[cityId];
  return round25(ECONOMY.marketRent * inflationFactor(state.clock.elapsedDays) * state.market.rentIndex * city.rentMult);
}

export const branchRoomSuggested = (state: GameState, cityId: CityId, kind: BranchRoomKind): number => round25(branchMarketRent(state, cityId) * BRANCH_KIND_MULT[kind]);

function newId(state: GameState, ops: BranchOps, prefix: string, cityId: CityId): string {
  void state;
  ops.seq += 1;
  return `${cityId}_${prefix}${ops.seq}`;
}

function makeProfile(ctx: Ctx, cityId: CityId): { name: string; gender: 'L' | 'P'; occupation: BranchTenant['occupation']; income: number } {
  const prof = CITY_PROFILE[cityId];
  const occupation = prof ? ctx.rng.weighted(prof.jobs) : ctx.rng.weighted([['mahasiswa', 40], ['karyawan', 40], ['freelancer', 20]] as const);
  const regionId = prof ? ctx.rng.pick(prof.regions) : 'jawa';
  const region = REGION_BY_ID[regionId] ?? REGION_BY_ID.jawa;
  const gender = ctx.rng.chance(0.5) ? 'L' : 'P';
  const name = `${ctx.rng.pick(region.first[gender])} ${ctx.rng.pick(region.last)}`;
  const [lo, hi] = OCCUPATION_BY_ID[occupation].income;
  return { name, gender, occupation, income: ctx.rng.int(lo, hi) };
}

/** Rencana awal: delapan kamar pondok dengan harga sesuai pasar kota. Cabang lama (≥ 30 hari) diisi beberapa penghuni awal. */
export function ensureOps(state: GameState, b: Branch, ctx: Ctx): BranchOps {
  if (b.ops) return b.ops;
  const ops: BranchOps = { rooms: [], tenants: [], prospects: [], reputation: clamp(45 + state.reputation * 0.15, 30, 70), seq: 0 };
  BRANCH_LAYOUT.forEach((l, i) => {
    ops.rooms.push({ id: `${b.cityId}_r${i + 1}`, name: l.name, kind: l.kind, rent: branchRoomSuggested(state, b.cityId, l.kind), cleanliness: 80, tenantId: null });
  });
  b.ops = ops;
  const age = state.clock.elapsedDays - b.openedDay;
  {
    // Pondok yang baru dibuka dibantu warga sekitar sehingga tidak kosong sama sekali; cabang lama mendapat penghuni awal sesuai umurnya.
    const seed = age < 30 ? 3 : Math.min(5, 2 + Math.floor(age / 90));
    for (let i = 0; i < seed; i++) {
      const room = ops.rooms.find((r) => !r.tenantId && r.kind !== 'paviliun');
      if (!room) break;
      const p = makeProfile(ctx, b.cityId);
      moveIn(state, b, room, { name: p.name, gender: p.gender, occupation: p.occupation, budget: Math.max(room.rent, round25(p.income * 0.35)), stayMonths: stayOf(ctx, p.occupation) });
    }
  }
  return ops;
}

function moveIn(state: GameState, b: Branch, room: BranchRoom, p: { name: string; gender: 'L' | 'P'; occupation: BranchTenant['occupation']; budget: number; stayMonths: number }): BranchTenant {
  const ops = b.ops!;
  const t: BranchTenant = {
    id: newId(state, ops, 't', b.cityId), name: p.name, gender: p.gender, occupation: p.occupation, roomId: room.id,
    budget: p.budget, sinceDay: state.clock.elapsedDays, stayMonths: p.stayMonths, mood: 62, arrears: 0,
  };
  ops.tenants.push(t);
  room.tenantId = t.id;
  ops.moveIns = (ops.moveIns ?? 0) + 1;
  return t;
}

type LeaveWhy = 'lulus' | 'kerja' | 'tidak_betah' | 'nunggak' | 'pindah_murah' | 'diminta';

/** Kabar kepergian penghuni: cerita kecil yang membuat pondok terasa dihuni orang sungguhan. */
function farewell(state: GameState, ctx: Ctx, b: Branch, t: BranchTenant, why: LeaveWhy): void {
  if (why === 'diminta') return;
  if (why === 'lulus' || why === 'kerja') {
    const list = (b.ops!.alumni ??= []);
    list.push({ name: t.name, why, leftDay: state.clock.elapsedDays });
    if (list.length > 8) list.shift();
  }
  pushMessage(state, ctx, { from: 'Kabar Pondok', kind: 'info', textKey: `msg.pondok.leave_${why}`, params: { name: t.name, city: `city.${b.cityId}` } });
}

function moveOut(ops: BranchOps, t: BranchTenant): void {
  const room = ops.rooms.find((r) => r.id === t.roomId);
  if (room) room.tenantId = null;
  ops.tenants = ops.tenants.filter((x) => x.id !== t.id);
  ops.moveOuts = (ops.moveOuts ?? 0) + 1;
}

export const branchOccupancy = (b: Branch): { occupied: number; total: number } => ({ occupied: b.ops?.tenants.length ?? 0, total: b.ops?.rooms.length ?? 0 });

/** Daya tarik pondok untuk calon penghuni (≈ 0–1,5). */
export function branchDemand(state: GameState, b: Branch): number {
  const ops = b.ops!;
  const city = CITY_BY_ID[b.cityId];
  const season = kostSeasonMult(b.cityId, state.clock.date.m);
  const boost = 1 + cityBusinessBoost(state, b.cityId);
  const quality = 1 + BRANCH_LEVEL_BONUS * (b.level ?? 0);
  const rep = 0.6 + (ops.reputation / 100) * 0.8;
  // Harga yang jauh di atas pasaran mengurangi peminat; harga bersahabat menariknya.
  const ratio = ops.rooms.reduce((a, r) => a + r.rent / Math.max(1, branchRoomSuggested(state, b.cityId, r.kind)), 0) / Math.max(1, ops.rooms.length);
  const price = clamp(2.6 - 1.6 * ratio, 0.05, 1.3);
  return clamp(0.24 * season * boost * quality * rep * price * city.demandMult * state.market.demandIndex, 0, 1.6);
}

/** Calon yang cocok menempati kamar itu: harga kamar tidak melebihi anggaran × 1,1 dan jenis kamar sesuai keinginan. */
export const prospectFits = (p: BranchProspect, room: BranchRoom): boolean => !room.tenantId && room.rent <= p.budget && (!p.wants || p.wants === room.kind);

function tenantMoodTarget(state: GameState, b: Branch, t: BranchTenant, room: BranchRoom): number {
  const ops = b.ops!;
  const fairness = clamp(((t.budget - room.rent) / Math.max(1, t.budget)) * 40, -25, 20);
  const market = branchRoomSuggested(state, b.cityId, room.kind);
  const value = clamp(((market - room.rent) / Math.max(1, market)) * 25, -15, 15);
  return clamp(52 + (room.cleanliness - 60) * 0.3 + fairness * 0.6 + value * 0.5 + (ops.reputation - 50) * 0.12 + (b.manager ? 4 : 0) + (b.level ?? 0) * 2, 5, 95);
}

function dailyBranch(state: GameState, b: Branch, ctx: Ctx): void {
  const ops = ensureOps(state, b, ctx);
  const day = state.clock.elapsedDays;
  // calon yang kedaluwarsa
  ops.prospects = ops.prospects.filter((p) => p.expiresDay >= day);
  // kebersihan menurun saat dihuni; manajer menjaga kebersihan
  for (const r of ops.rooms) {
    if (r.tenantId) r.cleanliness = clamp(r.cleanliness - 0.6 + (b.manager ? 1.0 : 0), 0, 100);
    else if (b.manager) r.cleanliness = clamp(r.cleanliness + 1, 0, 90);
  }
  // kepuasan penghuni bergerak pelan menuju target
  for (const t of ops.tenants) {
    const room = ops.rooms.find((r) => r.id === t.roomId);
    if (room) t.mood = clamp(t.mood + (tenantMoodTarget(state, b, t, room) - t.mood) * 0.08, 0, 100);
  }
  // calon penghuni baru
  const vacant = ops.rooms.filter((r) => !r.tenantId).length;
  if (vacant > 0 && ops.prospects.length < Math.min(MAX_PROSPECTS, vacant + 2)) {
    const demand = branchDemand(state, b);
    const n = (ctx.rng.chance(Math.min(1, demand)) ? 1 : 0) + (demand > 1 && ctx.rng.chance(demand - 1) ? 1 : 0);
    for (let i = 0; i < n && ops.prospects.length < MAX_PROSPECTS; i++) {
      const p = makeProfile(ctx, b.cityId);
      const share = p.occupation === 'mahasiswa' ? 0.22 : 0.28;
      const budget = Math.max(350_000, round25(p.income * share * ctx.rng.float(0.9, 1.15)));
      const wants = ctx.rng.chance(0.4) ? ctx.rng.pick(['bilik', 'ac', 'paviliun'] as const) : undefined;
      ops.prospects.push({ id: newId(state, ops, 'p', b.cityId), name: p.name, gender: p.gender, occupation: p.occupation, budget, ...(wants ? { wants } : {}), stayMonths: stayOf(ctx, p.occupation), expiresDay: day + ctx.rng.int(3, 6) });
    }
  }
  // manajer menerima calon yang cocok secara otomatis
  if (b.manager && ops.prospects.length > 0 && ctx.rng.chance(0.5)) {
    const p = ops.prospects[0]!;
    const room = ops.rooms.filter((r) => prospectFits(p, r)).sort((x, y) => y.rent - x.rent)[0];
    if (room) {
      moveIn(state, b, room, p);
      ops.prospects = ops.prospects.filter((x) => x.id !== p.id);
    }
  }
}

/** Penutupan bulan sebuah pondok: tarik sewa, penghuni pindah, hitung biaya. Mengembalikan pendapatan dan biaya bulan lalu. */
export function settleBranchMonth(state: GameState, b: Branch, ctx: Ctx): { revenue: number; cost: number } {
  const ops = ensureOps(state, b, ctx);
  const f = inflationFactor(state.clock.elapsedDays);
  // Manajer menjaga harga tetap wajar: sewa yang jauh dari pasaran (kemahalan atau terlalu murah) dikembalikan ke sekitar harga pasar.
  if (b.manager) {
    for (const r of ops.rooms) {
      const s = branchRoomSuggested(state, b.cityId, r.kind);
      if (r.rent > s * 1.2 || r.rent < s * 0.9) r.rent = round25(s * 1.05);
    }
  }
  let revenue = 0;
  for (const t of [...ops.tenants]) {
    const room = ops.rooms.find((r) => r.id === t.roomId);
    if (!room) { moveOut(ops, t); continue; }
    const pays = t.mood >= 25 || ctx.rng.chance(0.55);
    if (pays) { revenue += room.rent; t.arrears = 0; } else t.arrears += 1;
    const tenureMonths = (state.clock.elapsedDays - t.sinceDay) / 30;
    // Cerita kecil penghuni: tengah perjalanan, lalu menjelang akhir masa tinggal.
    const kind = t.occupation === 'mahasiswa' ? 'kuliah' : 'kerja';
    const stage = t.arc ?? 0;
    if (stage === 0 && tenureMonths >= 3 && t.stayMonths >= 5) {
      t.arc = 1;
      t.mood = clamp(t.mood + (kind === 'kuliah' ? -3 : 4), 0, 100);
      pushMessage(state, ctx, { from: 'Kabar Pondok', kind: 'info', textKey: `msg.pondok.arc_${kind}_1`, params: { name: t.name, city: `city.${b.cityId}` } });
    } else if (stage === 1 && tenureMonths >= t.stayMonths - 1 && tenureMonths < t.stayMonths) {
      t.arc = 2;
      pushMessage(state, ctx, { from: 'Kabar Pondok', kind: 'info', textKey: `msg.pondok.arc_${kind}_2`, params: { name: t.name, city: `city.${b.cityId}` } });
    }
    if (t.arrears >= 2) { farewell(state, ctx, b, t, 'nunggak'); moveOut(ops, t); ops.reputation = clamp(ops.reputation - 1, 0, 100); continue; }
    if (t.mood < 28) { farewell(state, ctx, b, t, 'tidak_betah'); moveOut(ops, t); ops.reputation = clamp(ops.reputation - 3, 0, 100); continue; }
    if (room.rent > t.budget * 1.25) { farewell(state, ctx, b, t, 'pindah_murah'); moveOut(ops, t); continue; }
    // Penghuni pindah ke kost lain bila sewa jauh di atas pasaran; selalu ada sedikit perputaran alami.
    const over = room.rent / Math.max(1, branchRoomSuggested(state, b.cityId, room.kind));
    if (ctx.rng.chance(clamp((over - 1.05) * 0.7, 0, 0.6) + 0.03)) { farewell(state, ctx, b, t, over > 1.1 ? 'pindah_murah' : t.occupation === 'mahasiswa' ? 'lulus' : 'kerja'); moveOut(ops, t); continue; }
    if (tenureMonths >= t.stayMonths) { farewell(state, ctx, b, t, t.occupation === 'mahasiswa' ? 'lulus' : 'kerja'); moveOut(ops, t); continue; }
  }
  const occupied = ops.tenants.length;
  const avgMood = occupied ? ops.tenants.reduce((a, t) => a + t.mood, 0) / occupied : 55;
  ops.reputation = clamp(ops.reputation + (avgMood - 55) * 0.06, 0, 100);
  const cost = roundK(UPKEEP * f + UTILITIES_PER_ROOM * f * occupied);
  revenue = roundK(revenue);
  ops.report = { revenue, cost, occupied, moveIns: ops.moveIns ?? 0, moveOuts: ops.moveOuts ?? 0 };
  // Pondok teladan: bulan-bulan berturut-turut penuh dan penghuninya betah memberi bonus tiap 3 bulan.
  if (occupied >= 7 && avgMood >= 60) {
    ops.streak = (ops.streak ?? 0) + 1;
    if (ops.streak % 3 === 0) {
      const bonus = roundK(1_000_000 * f * Math.min(4, ops.streak / 3));
      book(state, { kind: 'income', category: 'lainnya', amount: bonus, period: prevPeriod(state.clock.date), note: `pondok_${b.cityId}_teladan` });
      pushMessage(state, ctx, { from: 'Kabar Pondok', kind: 'info', textKey: 'msg.pondok.teladan', params: { city: `city.${b.cityId}`, months: ops.streak, amount: bonus } });
    }
  } else ops.streak = 0;
  // Mantan penghuni yang berkesan kadang mampir membawa oleh-oleh.
  if (ops.alumni?.length && ctx.rng.chance(0.2)) {
    const a = ops.alumni.shift()!;
    const gift = roundK(ctx.rng.int(150_000, 400_000) * f);
    book(state, { kind: 'income', category: 'lainnya', amount: gift, period: prevPeriod(state.clock.date), note: `pondok_${b.cityId}_alumni` });
    ops.reputation = clamp(ops.reputation + 1, 0, 100);
    pushMessage(state, ctx, { from: 'Kabar Pondok', kind: 'info', textKey: `msg.pondok.alumni_${a.why}`, params: { name: a.name, city: `city.${b.cityId}`, amount: gift } });
  }
  ops.moveIns = 0;
  ops.moveOuts = 0;
  return { revenue, cost };
}

export const branchOpsSystem: System = {
  id: 'branchOps',
  onDay(state, ctx) {
    for (const b of state.branches) dailyBranch(state, b, ctx);
  },
};

// ---- Perintah pemain ----

function getOps(state: GameState, cityId: CityId): { b: Branch; ops: BranchOps } | CommandResult {
  const b = branchOf(state, cityId);
  if (!b) return fail('err.branch_none');
  if (!b.ops) return fail('err.branch_not_ready');
  return { b, ops: b.ops };
}
const isErr = (x: { b: Branch; ops: BranchOps } | CommandResult): x is CommandResult => 'ok' in x;

export function acceptBranchProspect(state: GameState, cityId: CityId, prospectId: string, roomId: string): CommandResult {
  const r = getOps(state, cityId);
  if (isErr(r)) return r;
  const { b, ops } = r;
  const p = ops.prospects.find((x) => x.id === prospectId);
  if (!p) return fail('err.no_prospect');
  const room = ops.rooms.find((x) => x.id === roomId);
  if (!room) return fail('err.no_room');
  if (room.tenantId) return fail('err.room_occupied');
  if (room.rent > p.budget) return fail('err.over_budget');
  moveIn(state, b, room, p);
  ops.prospects = ops.prospects.filter((x) => x.id !== p.id);
  return OK;
}

export function rejectBranchProspect(state: GameState, cityId: CityId, prospectId: string): CommandResult {
  const r = getOps(state, cityId);
  if (isErr(r)) return r;
  if (!r.ops.prospects.some((x) => x.id === prospectId)) return fail('err.no_prospect');
  r.ops.prospects = r.ops.prospects.filter((x) => x.id !== prospectId);
  return OK;
}

export function setBranchRoomRent(state: GameState, cityId: CityId, roomId: string, rent: number): CommandResult {
  const r = getOps(state, cityId);
  if (isErr(r)) return r;
  const room = r.ops.rooms.find((x) => x.id === roomId);
  if (!room) return fail('err.no_room');
  const v = Math.round(rent / 25_000) * 25_000;
  if (!Number.isFinite(v) || v < MIN_RENT || v > MAX_RENT) return fail('err.bad_rent');
  if (v === room.rent) return fail('err.no_change');
  room.rent = v;
  return OK;
}

export const branchCleanCost = (state: GameState): number => roundK(40_000 * inflationFactor(state.clock.elapsedDays));

export function cleanBranchRoom(state: GameState, cityId: CityId, roomId: string): CommandResult {
  const r = getOps(state, cityId);
  if (isErr(r)) return r;
  const room = r.ops.rooms.find((x) => x.id === roomId);
  if (!room) return fail('err.no_room');
  if (room.cleanliness >= 95) return fail('err.no_change');
  const cost = branchCleanCost(state);
  if (state.finance.cash < cost) return fail('err.no_cash');
  book(state, { kind: 'expense', category: 'perawatan', amount: cost, note: `pondok_${cityId}_bersih` });
  room.cleanliness = 100;
  return OK;
}

export function evictBranchTenant(state: GameState, cityId: CityId, roomId: string): CommandResult {
  const r = getOps(state, cityId);
  if (isErr(r)) return r;
  const t = r.ops.tenants.find((x) => x.roomId === roomId);
  if (!t) return fail('err.no_tenant');
  moveOut(r.ops, t);
  r.ops.reputation = clamp(r.ops.reputation - 1, 0, 100);
  return OK;
}

export const branchActivityCost = (state: GameState, id: string): number => roundK((BRANCH_ACTIVITIES.find((a) => a.id === id)?.cost ?? 0) * inflationFactor(state.clock.elapsedDays));

export function branchActivityReady(state: GameState, b: Branch, id: string): number {
  const def = BRANCH_ACTIVITIES.find((a) => a.id === id);
  const last = b.ops?.activityDay?.[id];
  if (!def || last === undefined) return 0;
  return Math.max(0, last + def.cooldownDays - state.clock.elapsedDays);
}

export function doBranchActivity(state: GameState, cityId: CityId, id: string): CommandResult {
  const r = getOps(state, cityId);
  if (isErr(r)) return r;
  const def = BRANCH_ACTIVITIES.find((a) => a.id === id);
  if (!def) return fail('err.bad_activity');
  if (r.ops.tenants.length === 0) return fail('err.no_tenant');
  if (branchActivityReady(state, r.b, id) > 0) return fail('err.cooldown');
  const cost = branchActivityCost(state, id);
  if (state.finance.cash < cost) return fail('err.no_cash');
  if (cost > 0) book(state, { kind: 'expense', category: 'perawatan', amount: cost, note: `pondok_${cityId}_${id}` });
  for (const t of r.ops.tenants) t.mood = clamp(t.mood + def.mood, 0, 100);
  if (def.clean) for (const room of r.ops.rooms) room.cleanliness = clamp(room.cleanliness + def.clean, 0, 100);
  r.ops.reputation = clamp(r.ops.reputation + def.rep, 0, 100);
  (r.ops.activityDay ??= {})[id] = state.clock.elapsedDays;
  return OK;
}
