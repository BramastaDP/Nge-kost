import { addDays, compareDate, monthsBetween } from '../engine/calendar';
import {
  addMemory, book, clamp, fail, findRoom, livingTenants, nextId, OK, playerTitle, pushMessage,
  type CommandResult, type Ctx,
} from '../engine/helpers';
import type { GameDate } from '../engine/calendar';
import type { Rng } from '../engine/rng';
import type { GameState, HabitId, LeaveReason, OccupationId, ProspectScreen, Room, Tenant, TenantProfile, TraitId } from '../engine/types';
import { cityOf } from '../data/cities';
import { DIFFICULTY, ECONOMY, inflationFactor } from '../data/economy';
import { OCCUPATION_BY_ID, OCCUPATIONS, REGION_BY_ID, REGIONS } from '../data/people';
import { HABITS, NOCTURNAL_OCCUPATIONS, TRAITS } from '../data/personality';
import { addReview } from './reputation';
import { delayMult, incomeMult } from './economy';
import { addJournal } from './journal';
import { onTenantLeft } from './social';
import { staffSkill } from './staff';
import { MAX_ROOM_RENT } from './rooms';
import { reputationPremium } from './wellbeing';
import type { System } from './types';

function pickTraits(rng: Rng, allowNocturnal: boolean): TraitId[] {
  const count = rng.weighted([[1, 50], [2, 35], [3, 15]] as const);
  const chosen: TraitId[] = [];
  for (let i = 0; i < count; i++) {
    const pool = (Object.keys(TRAITS) as TraitId[]).filter(
      (t) => (allowNocturnal || t !== 'nokturnal') && !chosen.includes(t) && !chosen.some((c) => TRAITS[c].conflicts.includes(t) || TRAITS[t].conflicts.includes(c)),
    );
    if (pool.length === 0) break;
    chosen.push(rng.weighted(pool.map((t) => [t, TRAITS[t].weight] as const)));
  }
  return chosen;
}

/** Peluang tiap kebiasaan, dipengaruhi sifat dan pekerjaan. */
function pickHabits(rng: Rng, traits: TraitId[], occ: string, gender: 'L' | 'P'): HabitId[] {
  const has = (t: TraitId): boolean => traits.includes(t);
  const p: Record<HabitId, number> = {
    bangun_siang: 0.15 + (has('nokturnal') ? 0.25 : 0),
    masak_di_kamar: 0.25 + (has('hemat') ? 0.1 : 0) + (occ === 'mahasiswa' ? 0.1 : 0),
    bawa_tamu: 0.12 + (has('ramah') ? 0.15 : 0) - (has('pendiam') ? 0.08 : 0),
    kucing_diam_diam: 0.07,
    merokok: gender === 'L' ? 0.22 : 0.05,
    main_gitar_malam: 0.06 + (has('nokturnal') ? 0.1 : 0),
    kerja_online: occ === 'freelancer' ? 0.7 : occ === 'karyawan' ? 0.12 : occ === 'mahasiswa' ? 0.15 : 0.03,
    musik_keras: 0.1 - (has('pendiam') ? 0.06 : 0) - (has('religius') ? 0.04 : 0),
  };
  return (Object.keys(p) as HabitId[]).filter((h) => rng.chance(Math.max(0, p[h])));
}

/** Bangun profil penghuni acak. Bila `targetRent` tinggi (≥ Rp 1,8 jt), pendapatan digeser ke segmen atas profesi agar sepadan dengan kelas kamar. */
export function generateProfile(
  rng: Rng, state: Pick<GameState, 'meta'>, occMult: Partial<Record<OccupationId, number>> = {}, targetRent = 0,
): TenantProfile {
  const region = REGION_BY_ID[rng.weighted(REGIONS.map((r) => [r.id, r.weight] as const))];
  const occ = OCCUPATION_BY_ID[rng.weighted(OCCUPATIONS.map((o) => [o.id, o.weight * (occMult[o.id] ?? 1)] as const))];
  const gender = rng.chance(0.5) ? 'L' : 'P';
  const first = rng.pick(region.first[gender]);
  const last = rng.chance(0.85) ? ` ${rng.pick(region.last)}` : '';
  const cityIncomeScale = 0.75 + 0.25 * cityOf(state).rentMult;
  const loInc = targetRent >= 1_800_000
    ? Math.min(occ.income[1], Math.max(occ.income[0], Math.round((targetRent * 2.25) / cityIncomeScale)))
    : occ.income[0];
  const income = Math.round((rng.float(loInc, occ.income[1]) * cityIncomeScale) / 50_000) * 50_000;
  const diff = DIFFICULTY[state.meta.difficulty];

  const traits = pickTraits(rng, (NOCTURNAL_OCCUPATIONS as readonly string[]).includes(occ.id));
  const has = (t: TraitId): boolean => traits.includes(t);
  const schedule = has('nokturnal') ? 'nokturnal' : rng.weighted(occ.schedules);
  const reliabilityShift = (has('hemat') ? 0.1 : 0) - (has('boros') ? 0.1 : 0);

  return {
    name: `${first}${last}`,
    gender,
    age: rng.int(occ.age[0], occ.age[1]),
    region: region.id,
    religion: rng.weighted(region.religions),
    occupation: occ.id,
    monthlyIncome: income,
    budget: Math.round((income * rng.float(0.3, 0.44)) / 10_000) * 10_000,
    payReliability: clamp(rng.float(0.46, 1.0) + occ.reliabilityShift + diff.reliabilityShift + reliabilityShift, 0.08, 1),
    plannedStayMonths: rng.int(occ.stayMonths[0], occ.stayMonths[1]),
    traits,
    patience: clamp(Math.round(rng.float(25, 90) - (has('pemarah') ? 25 : 0) + (has('religius') ? 5 : 0)), 5, 100),
    compliance: clamp(Math.round(rng.float(35, 95) + (has('religius') ? 10 : 0) - (has('jorok') ? 10 : 0)), 5, 100),
    sociability: clamp(Math.round(rng.float(25, 80) + (has('ramah') ? 20 : 0) - (has('pendiam') ? 25 : 0)), 5, 100),
    habits: pickHabits(rng, traits, occ.id, gender),
    schedule,
    kwhBase: Math.round(rng.float(2.3, 4.3) * 10) / 10,
  };
}

/** Anggaran sewa efektif calon penghuni saat ini (sudah disesuaikan inflasi dan reputasi kost). */
export function prospectBudget(state: GameState, profile: Pick<TenantProfile, 'budget'>): number {
  return profile.budget * inflationFactor(state.clock.elapsedDays) * reputationPremium(state);
}

/** Tawaran sewa calon untuk sebuah kamar: harga kamar bila terjangkau, selain itu sebesar anggarannya. */
export const prospectOffer = (rent: number, budget: number): number => (rent <= budget ? rent : Math.round(budget / 10_000) * 10_000);

export function roomFits(room: Room, gender: 'L' | 'P'): boolean {
  return room.type === 'campur' || (room.type === 'putra' ? gender === 'L' : gender === 'P');
}

/** Masukkan penghuni ke kamar. Deposit dan sewa bulan pertama dibayar di muka. */
export function moveInTenant(
  state: GameState, rng: Rng, profile: TenantProfile, room: Room, rent: number,
  opts: { moveIn?: GameDate; free?: boolean } = {},
): Tenant {
  const moveIn = opts.moveIn ?? { ...state.clock.date };
  const id = nextId(state, 'ten');
  const tenant: Tenant = {
    ...profile,
    id,
    roomId: room.id,
    rent,
    deposit: rent * ECONOMY.depositMonths,
    cash: Math.max(Math.round(rent * 0.7), Math.round(profile.monthlyIncome * rng.float(0.35, 1))),
    incomeDay: rng.int(1, 28),
    dueDay: Math.min(moveIn.d, 28),
    satisfaction: 70,
    moveIn,
    leaveOn: null,
    leaveReason: null,
    status: 'tinggal',
    memories: [],
    revealedHabits: [],
    stress: 30,
    health: 100,
    sickUntil: null,
    pendingIncome: null,
    noiseHeard: 0,
    record: { onTime: 0, late: 0, violations: 0, complaints: 0 },
    rentNotice: null,
    lastRaiseDay: opts.free ? -9999 : state.clock.elapsedDays,
    openViolations: [],
  };
  state.tenants[id] = tenant;
  room.tenantId = id;
  if (!opts.free) {
    book(state, { kind: 'income', category: 'deposit', amount: tenant.deposit, note: tenant.name });
    book(state, { kind: 'income', category: 'sewa', amount: rent, note: tenant.name });
  }
  return tenant;
}

/** Penghuni pergi: lunasi tunggakan dari deposit, kembalikan sisa. */
export function settleAndLeave(
  state: GameState, tenant: Tenant, reason: LeaveReason, refund: boolean,
): { refunded: number; writtenOff: number } {
  let deposit = tenant.deposit;
  let writtenOff = 0;
  for (const inv of state.invoices) {
    if (inv.tenantId !== tenant.id || inv.status !== 'open') continue;
    const remaining = inv.amount - inv.paid;
    const take = Math.min(deposit, remaining);
    deposit -= take;
    inv.paid += take;
    if (inv.paid >= inv.amount) inv.status = 'paid';
    else {
      writtenOff += inv.amount - inv.paid;
      inv.status = 'hapus';
    }
  }
  const refunded = refund ? deposit : 0;
  if (refunded > 0) book(state, { kind: 'expense', category: 'deposit_kembali', amount: refunded, note: tenant.name });
  const room = tenant.roomId ? findRoom(state, tenant.roomId) : undefined;
  if (room) room.tenantId = null;
  tenant.roomId = null;
  tenant.status = 'pindah';
  tenant.leaveReason = reason;
  tenant.deposit = 0;
  return { refunded, writtenOff };
}

const spendRate = (t: Tenant): number =>
  (0.022 + (1 - t.payReliability) * 0.012) * (t.traits.includes('boros') ? 1.25 : t.traits.includes('hemat') ? 0.8 : 1);

export const tenantsSystem: System = {
  id: 'tenants',

  onDay(state, ctx) {
    const date = state.clock.date;
    for (const t of livingTenants(state)) {
      if (date.d === t.incomeDay) {
        const [p, maxDays] = OCCUPATION_BY_ID[t.occupation].incomeDelay;
        const pay = Math.round(t.monthlyIncome * incomeMult(state));
        if (ctx.rng.chance(p * delayMult(state))) {
          t.pendingIncome = { amount: pay, on: addDays(date, ctx.rng.int(1, maxDays)) };
        } else t.cash += pay;
      }
      if (t.rentNotice && compareDate(date, t.rentNotice.on) >= 0) {
        t.rent = t.rentNotice.rent;
        t.rentNotice = null;
        t.lastRaiseDay = state.clock.elapsedDays;
      }
      if (t.pendingIncome && compareDate(date, t.pendingIncome.on) >= 0) {
        t.cash += t.pendingIncome.amount;
        t.pendingIncome = null;
      }
      // Belanja harian; penghuni yang andal & cukup disiplin menyisihkan uang sewa.
      const reserve = t.payReliability >= 0.6 ? t.rent : t.payReliability >= 0.4 ? Math.round(t.rent * 0.75) : 0;
      const spend = Math.min(t.monthlyIncome * spendRate(t), Math.max(0, t.cash - reserve));
      t.cash -= spend;

      if (t.status === 'pamit' && t.leaveOn && compareDate(date, t.leaveOn) >= 0) {
        const reason = t.leaveReason ?? 'pindah_kerja';
        const refund = reason !== 'kabur';
        const { refunded } = settleAndLeave(state, t, reason, refund);
        addReview(state, ctx, t, reason);
        onTenantLeft(state, ctx, t);
        pushMessage(state, ctx, {
          from: 'Sistem', kind: 'info', textKey: 'msg.moved_out',
          params: { name: t.name, refund: refunded },
        });
        if (reason === 'lulus' || reason === 'menikah') {
          addJournal(state, { kind: 'penghuni', textKey: 'journal.tenant_left_good', params: { name: t.name, reason: `reason.${reason}` } });
        } else if (reason === 'kabur' || reason === 'diusir' || reason === 'pindah_saingan') {
          addJournal(state, { kind: 'penghuni', textKey: 'journal.tenant_left_bad', params: { name: t.name, reason: `reason.${reason}` } });
        }
        if (reason === 'lulus' || reason === 'menikah') state.reputation = clamp(state.reputation + 0.5, 0, 100);
      }
    }
  },

  onMonthStart(state, ctx) {
    const date = state.clock.date;
    const bu = playerTitle(state);
    for (const t of livingTenants(state)) {
      if (t.status !== 'tinggal') continue;
      const lived = monthsBetween(t.moveIn, date);
      const openCount = state.invoices.filter((i) => i.tenantId === t.id && i.status === 'open').length;

      // Kabur diam-diam: tunggakan menumpuk + penghuni tidak andal.
      if (openCount >= 2 && t.payReliability < 0.35 && ctx.rng.chance(0.25 * (1 - 0.5 * staffSkill(state, 'satpam')))) {
        t.status = 'pamit';
        t.leaveReason = 'kabur';
        t.leaveOn = { ...date };
        state.reputation = clamp(state.reputation - 2, 0, 100);
        pushMessage(state, ctx, { from: 'Sistem', kind: 'info', textKey: 'msg.kabur', params: { name: t.name, bu } });
        continue;
      }

      const golden = !!t.goldenLeaseUntilDay && state.clock.elapsedDays < t.goldenLeaseUntilDay;
      if (golden && t.satisfaction < 68) t.satisfaction = 68;
      let reason: LeaveReason | null = null;
      if (lived >= t.plannedStayMonths) reason = ctx.rng.pick(OCCUPATION_BY_ID[t.occupation].reasons);
      else if (!golden && t.satisfaction < 35 && ctx.rng.chance(0.25)) reason = 'tidak_betah';
      if (!reason) continue;

      t.status = 'pamit';
      t.leaveReason = reason;
      t.leaveOn = addDays(date, ctx.rng.int(10, 24));
      pushMessage(state, ctx, {
        from: t.name, kind: 'tenant', textKey: `msg.notice.${reason}`,
        params: { name: t.name, bu, sorry: REGION_BY_ID[t.region].sorry, date: leaveIso(t) },
        ref: { type: 'tenant', id: t.id },
      });
    }
  },
};

function leaveIso(t: Tenant): string {
  const d = t.leaveOn;
  return d ? `${d.y}-${String(d.m).padStart(2, '0')}-${String(d.d).padStart(2, '0')}` : '';
}

// ---- Perintah pemain ----

export function acceptProspect(state: GameState, ctx: Ctx, prospectId: string, roomId?: string): CommandResult {
  const idx = state.prospects.findIndex((p) => p.id === prospectId);
  const p = state.prospects[idx];
  if (!p) return fail('err.prospect_gone');
  // Pemilik boleh menempatkan calon di kamar kosong lain yang cocok (jenis kamar dan anggaran).
  if (roomId && roomId !== p.roomId) {
    const alt = findRoom(state, roomId);
    if (!alt || alt.tenantId || alt.renovation) return fail('err.room_taken');
    if (!roomFits(alt, p.profile.gender)) return fail('err.room_type');
    if (state.prospects.some((o) => o.id !== p.id && o.roomId === roomId)) return fail('err.room_reserved');
    const budget = prospectBudget(state, p.profile);
    if (alt.rent > budget * 1.25) return fail('err.over_budget');
    p.roomId = alt.id;
    p.offer = prospectOffer(alt.rent, budget);
  }
  const room = findRoom(state, p.roomId);
  if (!room || room.tenantId) {
    state.prospects.splice(idx, 1);
    return fail('err.room_taken');
  }
  if (room.renovation) return fail('err.room_renovating');
  state.prospects.splice(idx, 1);
  const tenant = moveInTenant(state, ctx.rng, p.profile, room, p.offer);
  pushMessage(state, ctx, {
    from: tenant.name, kind: 'tenant', textKey: 'msg.moved_in',
    params: { name: tenant.name, room: room.name, bu: playerTitle(state) },
    ref: { type: 'tenant', id: tenant.id },
  });
  return OK;
}

export function rejectProspect(state: GameState, prospectId: string): CommandResult {
  const idx = state.prospects.findIndex((p) => p.id === prospectId);
  if (idx < 0) return fail('err.prospect_gone');
  state.prospects.splice(idx, 1);
  return OK;
}

export function evictTenant(state: GameState, ctx: Ctx, tenantId: string): CommandResult {
  const t = state.tenants[tenantId];
  if (!t || t.status === 'pindah') return fail('err.no_tenant');
  // Yang sudah pamit tidak diusir lagi: tiap pengusiran memotong reputasi dan menimpa tanggal pindahnya.
  if (t.status === 'pamit') return fail('err.already_leaving');
  t.status = 'pamit';
  t.leaveReason = 'diusir';
  t.leaveOn = addDays(state.clock.date, 3);
  state.reputation = clamp(state.reputation - 1, 0, 100);
  addMemory(t, state, 'diusir', -10);
  pushMessage(state, ctx, {
    from: t.name, kind: 'tenant', textKey: 'msg.evicted',
    params: { name: t.name, bu: playerTitle(state) }, ref: { type: 'tenant', id: t.id },
  });
  return OK;
}


/** Hasil penyaringan penuh (dipakai Kacamata Detektif permanen dari Toko Berlian): seluruh sifat, kebiasaan, & keandalan langsung terlihat. */
export function fullScreenOf(pr: TenantProfile): ProspectScreen {
  return {
    traits: [...pr.traits],
    habits: [...pr.habits],
    reliability: pr.payReliability >= 0.7 ? 'baik' : pr.payReliability >= 0.45 ? 'sedang' : 'ragu',
  };
}

/**
 * Saring calon penghuni: tanya-tanya, minta KTP dan referensi. Sifat dan kebiasaan bisa terungkap
 * (kebiasaan tersembunyi lebih sulit), tapi calon yang tak sabar bisa tersinggung lalu batal.
 */
export function screenProspect(state: GameState, ctx: Ctx, prospectId: string): CommandResult {
  const idx = state.prospects.findIndex((p) => p.id === prospectId);
  const p = state.prospects[idx];
  if (!p) return fail('err.prospect_gone');
  if (p.screened) return fail('err.already_screened');
  const pr = p.profile;
  if (ctx.rng.chance((1 - pr.patience / 100) * 0.15)) {
    state.prospects.splice(idx, 1);
    pushMessage(state, ctx, {
      from: pr.name, kind: 'info', textKey: 'msg.prospect.offended',
      params: { name: pr.name, bu: playerTitle(state), sorry: REGION_BY_ID[pr.region].sorry },
    });
    return OK;
  }
  const screened: ProspectScreen = {
    traits: pr.traits.filter(() => ctx.rng.chance(0.85)),
    habits: pr.habits.filter((h) => ctx.rng.chance(HABITS[h].hidden ? 0.45 : 0.88)),
    reliability: ctx.rng.chance(0.88)
      ? (pr.payReliability >= 0.7 ? 'baik' : pr.payReliability >= 0.45 ? 'sedang' : 'ragu')
      : ctx.rng.pick(['baik', 'sedang', 'ragu'] as const),
  };
  p.screened = screened;
  return OK;
}

/** Naikkan sewa penghuni lama dengan pemberitahuan 30 hari; jangan lebih sering dari 6 bulan sekali. */
export function raiseRent(state: GameState, ctx: Ctx, tenantId: string, pct: number): CommandResult {
  const t = state.tenants[tenantId];
  if (!t || t.status !== 'tinggal') return fail('err.no_tenant');
  if (![0.05, 0.1, 0.15].includes(pct)) return fail('err.bad_pct');
  if (t.rentNotice) return fail('err.rent_notice_pending');
  if (state.clock.elapsedDays - t.lastRaiseDay < 180) return fail('err.rent_too_soon');
  const newRent = Math.min(MAX_ROOM_RENT, Math.round((t.rent * (1 + pct)) / 10_000) * 10_000);
  if (newRent <= t.rent) return fail('err.no_change');
  const on = addDays(state.clock.date, 30);
  t.rentNotice = { rent: newRent, on };

  const frugal = t.traits.includes('hemat') ? 1.5 : 1;
  t.satisfaction = clamp(t.satisfaction - pct * 80 * frugal, 0, 100);
  addMemory(t, state, 'sewa_naik', -pct * 30 * frugal);
  const tooMuch = newRent > t.budget * inflationFactor(state.clock.elapsedDays) * 1.15;
  if (tooMuch && ctx.rng.chance(0.5)) {
    t.status = 'pamit';
    t.leaveReason = 'tidak_betah';
    t.leaveOn = on;
    t.rentNotice = null;
    pushMessage(state, ctx, {
      from: t.name, kind: 'tenant', textKey: 'msg.notice.tidak_betah',
      params: { name: t.name, bu: playerTitle(state), sorry: REGION_BY_ID[t.region].sorry, date: leaveIso(t) },
      ref: { type: 'tenant', id: t.id },
    });
  }
  return OK;
}

/** Pindahkan penghuni ke kamar kosong lain (tagihan terbuka ikut pindah). */
export function relocateTenant(state: GameState, t: Tenant, room: Room): void {
  const from = t.roomId ? findRoom(state, t.roomId) : undefined;
  if (from) from.tenantId = null;
  room.tenantId = t.id;
  t.roomId = room.id;
  for (const inv of state.invoices) if (inv.tenantId === t.id && inv.status === 'open') inv.roomId = room.id;
}

/** Perintah pemain: pindah kamar. Repot sedikit, jadi kepuasan turun tipis. */
export function moveTenant(state: GameState, tenantId: string, roomId: string): CommandResult {
  const t = state.tenants[tenantId];
  if (!t || t.status !== 'tinggal') return fail('err.no_tenant');
  const room = findRoom(state, roomId);
  if (!room) return fail('err.no_room');
  if (room.tenantId) return fail('err.room_taken');
  if (room.renovation) return fail('err.room_renovating');
  if (!roomFits(room, t.gender)) return fail('err.room_mismatch');
  relocateTenant(state, t, room);
  t.satisfaction = clamp(t.satisfaction - 2, 0, 100);
  return OK;
}

/** Kamar kosong yang cocok untuk `t`, diutamakan yang tidak bersebelahan dengan `avoid`. */
export function pickRelocationRoom(state: GameState, rng: Rng, t: Tenant, avoid?: Tenant): Room | undefined {
  const vacant = state.properties.flatMap((p) => p.rooms).filter((r) => !r.tenantId && !r.renovation && roomFits(r, t.gender));
  if (vacant.length === 0) return undefined;
  const avoidRoom = avoid?.roomId ? findRoom(state, avoid.roomId) : undefined;
  const far = avoidRoom ? vacant.filter((r) => r.id !== avoidRoom.id && !avoidRoom.neighbors.includes(r.id)) : vacant;
  return rng.pick(far.length > 0 ? far : vacant);
}
