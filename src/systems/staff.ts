import { addDays, type GameDate } from '../engine/calendar';
import {
  book, clamp, fail, nextId, OK, playerTitle, pushMessage, allRooms, type CommandResult, type Ctx,
} from '../engine/helpers';
import type { GameState, Staff, StaffCandidate, StaffRole } from '../engine/types';
import { seasonsOn } from '../data/calendar';
import { inflationFactor } from '../data/economy';
import { REGIONS } from '../data/people';
import { marketWage, ROLES, ROLE_BY_ID } from '../data/staff';
import { addJournal } from './journal';
import type { System } from './types';

export const MAX_PER_ROLE = 1;
/** Tukang boleh direkrut hingga 3 orang agar proyek bangun kamar/lantai bisa berjalan bersamaan. */
export const MAX_TUKANG = 3;
export const CALL_TUKANG_COST = 250_000;
export const MAX_STAFF_SKILL = 1.4;
export const TRAIN_COOLDOWN_DAYS = 30;
export const TRAIN_BASE_COST = 1_200_000;

export const maxPerRole = (role: StaffRole): number => (role === 'tukang' ? MAX_TUKANG : MAX_PER_ROLE);
export const staffCount = (state: GameState, role: StaffRole): number => state.staff.filter((s) => s.role === role).length;
export const staffOf = (state: GameState, role: StaffRole): Staff | undefined => state.staff.find((s) => s.role === role);
/** Kecakapan karyawan untuk peran tertentu; 0 bila tak ada. Tukang tambahan ikut mempercepat perawatan harian. */
export const staffSkill = (state: GameState, role: StaffRole): number => {
  const list = state.staff.filter((s) => s.role === role);
  if (list.length === 0) return 0;
  if (list.length === 1) return list[0]!.skill;
  return list
    .map((s) => s.skill)
    .sort((a, b) => b - a)
    .reduce((sum, sk, idx) => sum + sk * Math.pow(0.75, idx), 0);
};
export const hasStaff = (state: GameState, role: StaffRole): boolean => !!staffOf(state, role);

export const wageNow = (state: GameState, role: StaffRole, skill: number): number =>
  marketWage(role, skill, inflationFactor(state.clock.elapsedDays));

export const monthlyPayroll = (state: GameState): number => state.staff.reduce((a, s) => a + s.wage, 0);

/** Kepuasan penghuni dari karyawan yang responsif dan keamanan malam. */
export const staffSatisfaction = (state: GameState): number =>
  2.0 * staffSkill(state, 'satpam') + 1.8 * staffSkill(state, 'pengelola');

function newCandidate(state: GameState, ctx: Ctx, role: StaffRole): StaffCandidate {
  const region = ctx.rng.weighted(REGIONS.map((r) => [r, r.weight] as const));
  const gender = ctx.rng.chance(role === 'satpam' ? 0.1 : 0.5) ? 'P' : 'L';
  const first = ctx.rng.pick(region.first[gender]);
  const last = ctx.rng.chance(0.6) ? ` ${ctx.rng.pick(region.last)}` : '';
  const skill = Math.round(ctx.rng.float(0.6, 1.4) * 100) / 100;
  return { id: nextId(state, 'cnd'), name: `${first}${last}`, role, skill, wage: wageNow(state, role, skill) };
}

/** Segarkan calon karyawan: selalu ada pilihan untuk peran yang masih punya slot kosong (tukang maks. 3). */
export function refreshCandidates(state: GameState, ctx: Ctx): void {
  const open = ROLES.map((r) => r.id).filter((r) => staffCount(state, r) < maxPerRole(r));
  state.staffCandidates = [];
  for (const role of open) {
    const n = role === 'tukang' ? 2 : ctx.rng.int(1, 2);
    for (let i = 0; i < n; i++) state.staffCandidates.push(newCandidate(state, ctx, role));
  }
}

export const staffSystem: System = {
  id: 'staff',

  onDay(state) {
    const cleaner = staffSkill(state, 'kebersihan');
    const fixer = staffSkill(state, 'tukang');
    if (cleaner === 0 && fixer === 0) return;
    for (const r of allRooms(state)) {
      if (cleaner > 0) r.cleanliness = clamp(r.cleanliness + 1.3 * cleaner, 0, 100);
      if (fixer > 0 && r.condition < 85) r.condition = clamp(r.condition + 0.12 * fixer, 0, 100);
    }
  },

  // Dijalankan setelah sistem keuangan: gaji bulan lalu sudah dibayar sebelum ada yang berhenti.
  onMonthStart(state, ctx) {
    const bu = playerTitle(state);
    const date = state.clock.date;
    let lebaranJustPassed = false;
    if (!isThrSeason(date)) {
      for (let d = 1; d <= 31; d++) {
        if (seasonsOn(addDays(date, -d)).has('lebaran')) {
          lebaranJustPassed = true;
          break;
        }
      }
    }

    for (const s of [...state.staff]) {
      const market = wageNow(state, s.role, s.skill);
      const ratio = s.wage / market;
      let loyalty = s.loyalty + (ratio - 0.95) * 40;
      if (state.finance.cash < 0) loyalty -= 10;
      if (
        lebaranJustPassed &&
        state.clock.elapsedDays - s.hiredDay >= 60 &&
        (s.lastThrYear ?? 0) !== date.y &&
        (s.lastThrYear ?? 0) !== -date.y
      ) {
        loyalty -= 8;
        s.lastThrYear = -date.y;
        pushMessage(state, ctx, { from: s.name, kind: 'info', textKey: 'msg.thr_missed', params: { name: s.name, bu } });
      }
      s.loyalty = clamp(loyalty, 0, 100);
      if (s.loyalty < 25 && ctx.rng.chance(0.5)) {
        state.staff = state.staff.filter((x) => x.id !== s.id);
        pushMessage(state, ctx, { from: s.name, kind: 'info', textKey: 'msg.staff_quit', params: { name: s.name, role: `role.${s.role}`, bu } });
      }
    }
    refreshCandidates(state, ctx);
  },
};

export function hireStaff(state: GameState, candidateId: string): CommandResult {
  const i = state.staffCandidates.findIndex((c) => c.id === candidateId);
  const c = state.staffCandidates[i];
  if (!c) return fail('err.no_candidate');
  if (staffCount(state, c.role) >= maxPerRole(c.role)) return fail('err.role_filled');
  state.staffCandidates.splice(i, 1);
  state.staff.push({
    id: nextId(state, 'stf'),
    name: c.name,
    role: c.role,
    skill: c.skill,
    wage: c.wage,
    hiredDay: state.clock.elapsedDays,
    loyalty: 70,
    lastTrainedDay: -999,
    lastThrYear: 0,
  });
  // Hapus sisa calon peran ini hanya bila seluruh slot peran sudah penuh.
  if (staffCount(state, c.role) >= maxPerRole(c.role)) {
    state.staffCandidates = state.staffCandidates.filter((x) => x.role !== c.role);
  }
  return OK;
}

export function callTukangCost(state: GameState): number {
  const hasCandidate = state.staffCandidates.some((c) => c.role === 'tukang');
  return hasCandidate ? Math.round((CALL_TUKANG_COST * inflationFactor(state.clock.elapsedDays)) / 50_000) * 50_000 : 0;
}

/** Panggil calon tukang baru kapan saja (gratis bila daftar calon tukang kosong, atau biaya biro kecil untuk segarkan pilihan). */
export function callTukang(state: GameState, ctx: Ctx): CommandResult {
  if (staffCount(state, 'tukang') >= MAX_TUKANG) return fail('err.role_filled');
  const cost = callTukangCost(state);
  if (cost > 0) {
    if (state.finance.cash < cost) return fail('err.no_cash');
    book(state, { kind: 'expense', category: 'pemasaran', amount: cost, note: 'cari_tukang' });
  }
  state.staffCandidates = state.staffCandidates.filter((x) => x.role !== 'tukang');
  state.staffCandidates.push(newCandidate(state, ctx, 'tukang'), newCandidate(state, ctx, 'tukang'));
  return OK;
}

export function fireStaff(state: GameState, staffId: string): CommandResult {
  if (!state.staff.some((s) => s.id === staffId)) return fail('err.no_staff');
  state.staff = state.staff.filter((s) => s.id !== staffId);
  return OK;
}

/** Naikkan gaji 10%: karyawan lebih setia. */
export function raiseWage(state: GameState, staffId: string): CommandResult {
  const s = state.staff.find((x) => x.id === staffId);
  if (!s) return fail('err.no_staff');
  s.wage = Math.round((s.wage * 1.1) / 50_000) * 50_000;
  s.loyalty = clamp(s.loyalty + 12, 0, 100);
  return OK;
}

export function trainStaffCost(state: GameState): number {
  return Math.round((TRAIN_BASE_COST * inflationFactor(state.clock.elapsedDays)) / 50_000) * 50_000;
}

export function trainCooldownLeft(state: GameState, s: Staff): number {
  return Math.max(0, TRAIN_COOLDOWN_DAYS - (state.clock.elapsedDays - (s.lastTrainedDay ?? -999)));
}

/** Pelatihan berbayar: menaikkan kecakapan (+0,15) dan kesetiaan (+8). */
export function trainStaff(state: GameState, staffId: string): CommandResult {
  const s = state.staff.find((x) => x.id === staffId);
  if (!s) return fail('err.no_staff');
  if (s.skill >= MAX_STAFF_SKILL) return fail('err.maxed');
  if (trainCooldownLeft(state, s) > 0) return fail('err.train_cooldown');
  const cost = trainStaffCost(state);
  if (state.finance.cash < cost) return fail('err.no_cash');
  book(state, { kind: 'expense', category: 'pelatihan', amount: cost, note: s.name });
  s.skill = Math.min(MAX_STAFF_SKILL, Math.round((s.skill + 0.15) * 100) / 100);
  s.loyalty = clamp(s.loyalty + 8, 0, 100);
  s.lastTrainedDay = state.clock.elapsedDays;
  return OK;
}

export const isThrSeason = (date: GameDate): boolean => {
  const ss = seasonsOn(date);
  return ss.has('ramadan') || ss.has('lebaran');
};

export function staffThrAmount(state: GameState, s: Staff): number {
  return state.clock.elapsedDays - s.hiredDay >= 180
    ? s.wage
    : Math.round((s.wage * 0.5) / 50_000) * 50_000;
}

export function unpaidThrStaff(state: GameState): Staff[] {
  const yr = state.clock.date.y;
  return state.staff.filter((s) => (s.lastThrYear ?? 0) !== yr);
}

export function thrTotal(state: GameState): number {
  return unpaidThrStaff(state).reduce((a, s) => a + staffThrAmount(state, s), 0);
}

/** Bagikan THR Lebaran ke semua karyawan yang belum menerima tahun ini. */
export function payThr(state: GameState): CommandResult {
  if (!isThrSeason(state.clock.date)) return fail('err.thr_not_season');
  const targets = unpaidThrStaff(state);
  if (targets.length === 0) return fail('err.thr_done');
  const total = thrTotal(state);
  if (state.finance.cash < total) return fail('err.no_cash');
  book(state, { kind: 'expense', category: 'thr', amount: total, note: `thr_${state.clock.date.y}` });
  for (const s of targets) {
    s.lastThrYear = state.clock.date.y;
    s.loyalty = clamp(s.loyalty + 18, 0, 100);
  }
  addJournal(state, { kind: 'keuangan', textKey: 'journal.pay_thr', params: { count: targets.length, total } });
  return OK;
}

export const roleIcon = (role: StaffRole): string => ROLE_BY_ID[role].icon;

export interface StaffEffect { key: string; params: Record<string, string | number> }

/**
 * Efek nyata seorang karyawan pada simulasi, dalam angka (rumusnya sama dengan yang dipakai simulasi):
 * kebersihan +1,3×kecakapan poin/kamar/hari; tukang +0,12×kecakapan kondisi/hari, biaya perbaikan −40%×kecakapan, +1 proyek
 * bangun; satpam +2×kecakapan kepuasan dan 50%×kecakapan lebih jarang penghuni penunggak kabur; pengelola +1,8×kecakapan
 * kepuasan dan keterlambatan bayar −40%×kecakapan.
 */
export function staffEffects(role: StaffRole, skill: number): StaffEffect[] {
  const f1 = (n: number): string => (Math.round(n * 10) / 10).toString().replace('.', ',');
  const pct = (n: number): number => Math.round(n * 100);
  switch (role) {
    case 'kebersihan': return [{ key: 'staffeffect.clean', params: { n: f1(1.3 * skill) } }];
    case 'tukang': return [
      { key: 'staffeffect.repair_cost', params: { pct: pct(0.4 * skill) } },
      { key: 'staffeffect.condition', params: { n: f1(0.12 * skill) } },
      { key: 'staffeffect.builder', params: {} },
    ];
    case 'satpam': return [
      { key: 'staffeffect.sat', params: { n: f1(2 * skill) } },
      { key: 'staffeffect.runaway', params: { pct: pct(0.5 * skill) } },
    ];
    case 'pengelola': return [
      { key: 'staffeffect.sat', params: { n: f1(1.8 * skill) } },
      { key: 'staffeffect.late', params: { pct: pct(0.4 * skill) } },
    ];
  }
}
