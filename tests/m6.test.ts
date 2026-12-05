import { describe, expect, it } from 'vitest';
import { applyCommand } from '../src/engine/commands';
import { eventWeight } from '../src/engine/events/runtime';
import { advanceDay } from '../src/engine/game';
import { allRooms, livingTenants } from '../src/engine/helpers';
import type { GameState, Room } from '../src/engine/types';
import { COMMON } from '../src/data/common';
import { ALL_EVENTS } from '../src/data/events';
import { ROLES } from '../src/data/staff';
import { ROOM_UPGRADES } from '../src/data/upgrades';
import { hasKey } from '../src/i18n';
import '../src/i18n/format';
import { migrate } from '../src/save';
import { appealTotal, commonEffects, commonSatisfaction, hasCommon, upgradeCost } from '../src/systems/facilities';
import { computeMonthlyBills } from '../src/systems/finance';
import { reputationFactors } from '../src/systems/reputation';
import { hasStaff, monthlyPayroll, staffSkill } from '../src/systems/staff';
import { satisfactionFactors } from '../src/systems/wellbeing';
import { game } from './helpers';

const rich = (g: GameState): GameState => { g.finance.cash = 1e9; return g; };
const vacantRoom = (g: GameState): Room => allRooms(g).find((r) => !r.tenantId)!;
const bill = (g: GameState, cat: string): number => computeMonthlyBills(g).find((b) => b.category === cat)?.amount ?? 0;

describe('M6 — fasilitas kamar dan renovasi', () => {
  it('fasilitas instan langsung terpasang dan memotong kas', () => {
    const g = rich(game());
    const r = vacantRoom(g);
    r.facilities = r.facilities.filter((f) => f !== 'meja');
    const cash = g.finance.cash;
    expect(applyCommand(g, { type: 'buy_upgrade', roomId: r.id, upgrade: 'meja' }).ok).toBe(true);
    expect(r.facilities).toContain('meja');
    expect(g.finance.cash).toBeLessThan(cash);
    expect(applyCommand(g, { type: 'buy_upgrade', roomId: r.id, upgrade: 'meja' })).toMatchObject({ ok: false, error: 'err.already_has' });
  });
  it('menolak kas kurang, peningkatan tak dikenal, dan kamar tak dikenal', () => {
    const g = game();
    const r = vacantRoom(g);
    r.facilities = r.facilities.filter((f) => f !== 'ac');
    g.finance.cash = 10;
    expect(applyCommand(g, { type: 'buy_upgrade', roomId: r.id, upgrade: 'ac' })).toMatchObject({ ok: false, error: 'err.no_cash' });
    g.finance.cash = 1e9;
    expect(applyCommand(g, { type: 'buy_upgrade', roomId: r.id, upgrade: 'xx' })).toMatchObject({ ok: false, error: 'err.bad_upgrade' });
    expect(applyCommand(g, { type: 'buy_upgrade', roomId: 'nope', upgrade: 'ac' })).toMatchObject({ ok: false, error: 'err.no_room' });
  });
  it('syarat kamar dihormati: pemanas air hanya untuk kamar mandi dalam, kamar mandi dalam hanya untuk yang luar', () => {
    const g = rich(game());
    const luar = allRooms(g).find((r) => r.bathroom === 'luar')!;
    const dalam = allRooms(g).find((r) => r.bathroom === 'dalam')!;
    expect(applyCommand(g, { type: 'buy_upgrade', roomId: luar.id, upgrade: 'water_heater' })).toMatchObject({ ok: false, error: 'err.upgrade_na' });
    expect(applyCommand(g, { type: 'buy_upgrade', roomId: dalam.id, upgrade: 'kamar_mandi_dalam' })).toMatchObject({ ok: false, error: 'err.upgrade_na' });
    expect(applyCommand(g, { type: 'buy_upgrade', roomId: dalam.id, upgrade: 'water_heater' }).ok).toBe(true);
  });
  it('upgrade kamar mandi dalam langsung terpasang instan dan menyelesaikan renovasi lama bila ada', () => {
    const g = rich(game());
    const r = allRooms(g).find((x) => !x.tenantId && x.bathroom === 'luar')!;
    expect(applyCommand(g, { type: 'buy_upgrade', roomId: r.id, upgrade: 'kamar_mandi_dalam' }).ok).toBe(true);
    expect(r.renovation).toBeNull();
    expect(r.bathroom).toBe('dalam');
    // Save lama yang masih membawa state renovation tetap diselesaikan sistem dengan pesan
    r.renovation = { id: 'cat_ulang', untilDay: g.clock.elapsedDays + 2 };
    expect(applyCommand(g, { type: 'buy_upgrade', roomId: r.id, upgrade: 'cat_ulang' })).toMatchObject({ ok: false, error: 'err.room_renovating' });
    const msgs: string[] = [];
    for (let i = 0; i < 3; i++) for (const m of advanceDay(g)) msgs.push(m.textKey);
    expect(r.renovation).toBeNull();
    expect(msgs).toContain('msg.renovation_done');
  });
  it('kamar yang direnovasi tak ditawarkan ke calon penghuni dan tak bisa diisi', () => {
    const g = rich(game());
    const r = vacantRoom(g);
    r.renovation = { id: 'renovasi_total', untilDay: 9999 };
    const t = livingTenants(g)[0]!;
    expect(applyCommand(g, { type: 'move_tenant', tenantId: t.id, roomId: r.id })).toMatchObject({ ok: false, error: 'err.room_renovating' });
    for (let i = 0; i < 200; i++) {
      for (const tn of livingTenants(g)) tn.satisfaction = 100;
      advanceDay(g);
      expect(g.prospects.every((p) => p.roomId !== r.id)).toBe(true);
      g.prospects = [];
    }
  });
  it('penghuni terganggu selama renovasi (kompatibilitas save lama)', () => {
    const g = rich(game());
    const t = livingTenants(g)[0]!;
    const r = allRooms(g).find((x) => x.id === t.roomId)!;
    r.renovation = { id: 'renovasi_total', untilDay: g.clock.elapsedDays + 5 };
    const sat = t.satisfaction, stress = t.stress;
    advanceDay(g);
    advanceDay(g);
    expect(t.stress).toBeGreaterThan(stress);
    expect(t.satisfaction).toBeLessThan(sat + 1);
  });
  it('cat ulang memulihkan kamar 1x dan save lama renovasi total selesai aman', () => {
    const g = rich(game());
    const r = vacantRoom(g);
    r.cleanliness = 20; r.condition = 20;
    expect(applyCommand(g, { type: 'buy_upgrade', roomId: r.id, upgrade: 'cat_ulang' }).ok).toBe(true);
    expect(r.cleanliness).toBe(100);
    expect(r.condition).toBe(30);
    expect(applyCommand(g, { type: 'buy_upgrade', roomId: r.id, upgrade: 'cat_ulang' })).toMatchObject({ ok: false, error: 'err.already_has' });
    // Save lama yang kebetulan masih membawa renovasi_total berjalan tetap diselesaikan dengan aman.
    r.renovation = { id: 'renovasi_total', untilDay: g.clock.elapsedDays + 2 };
    for (let i = 0; i < 4; i++) advanceDay(g);
    expect(r.renovation).toBeNull();
    expect(r.condition).toBeGreaterThan(90);
    expect(r.cleanliness).toBeGreaterThan(90);
  });
  it('AC menaikkan kepuasan dan listrik; LED menurunkan listrik; keran hemat menurunkan air', () => {
    const g = rich(game());
    const t = livingTenants(g)[0]!;
    const room = allRooms(g).find((x) => x.id === t.roomId)!;
    room.facilities = room.facilities.filter((f) => f !== 'ac');
    const fac = (): number => satisfactionFactors(g, t).factors.find((f) => f.key === 'sat.facilities')!.value;
    const before = fac();
    const run = (s: GameState): Room => {
      const c = structuredClone(s);
      for (let i = 0; i < 20; i++) advanceDay(c);
      return allRooms(c).find((x) => x.id === t.roomId)!;
    };
    const base = run(g);
    room.facilities.push('ac');
    expect(fac()).toBeGreaterThan(before);
    expect(run(g).kwhMonth).toBeGreaterThan(base.kwhMonth);
    room.facilities = room.facilities.filter((f) => f !== 'ac');
    room.facilities.push('led', 'keran_hemat');
    const eco = run(g);
    expect(eco.kwhMonth).toBeLessThan(base.kwhMonth);
    expect(eco.waterMonth).toBeLessThan(base.waterMonth);
  });
  it('biaya mengikuti inflasi', () => {
    const g = game();
    const up = ROOM_UPGRADES.find((u) => u.id === 'ac')!;
    const c0 = upgradeCost(g, up);
    g.clock.elapsedDays += 720;
    expect(upgradeCost(g, up)).toBeGreaterThan(c0);
  });
});

describe('M6 — listrik dan air', () => {
  it('air ditagih per m³ pemakaian nyata', () => {
    const g = game();
    const low = bill(g, 'air');
    for (const r of allRooms(g)) r.waterMonth = 10;
    expect(bill(g, 'air')).toBeGreaterThan(low);
  });
  it('pemakaian air tercatat per kamar dan dibawa ke bulan lalu saat awal bulan', () => {
    const g = game();
    let guard = 0;
    while (g.clock.date.d !== 1 && guard++ < 40) advanceDay(g);
    advanceDay(g); // tepat setelah awal bulan: waterMonth direset
    const occupied = allRooms(g).filter((r) => r.tenantId);
    expect(occupied.some((r) => r.waterLast > 0)).toBe(true);
    expect(occupied.every((r) => r.waterMonth < 1)).toBe(true);
  });
});

describe('M6 — fasilitas bersama', () => {
  it('membangun memotong kas, tak bisa dua kali, dan tercatat di properti', () => {
    const g = rich(game());
    expect(applyCommand(g, { type: 'build_common', id: 'cctv' }).ok).toBe(true);
    expect(hasCommon(g, 'cctv')).toBe(true);
    expect(applyCommand(g, { type: 'build_common', id: 'cctv' })).toMatchObject({ ok: false, error: 'err.already_has' });
    expect(applyCommand(g, { type: 'build_common', id: 'xx' })).toMatchObject({ ok: false, error: 'err.bad_common' });
    g.finance.cash = 10;
    expect(applyCommand(g, { type: 'build_common', id: 'taman' })).toMatchObject({ ok: false, error: 'err.no_cash' });
  });
  it('efek agregat: pengali calon, keamanan, beban listrik/air dan perawatan', () => {
    const g = rich(game());
    expect(commonEffects(g)).toMatchObject({ prospectMult: 1, securityMult: 1, kwh: 0, water: 0, upkeep: 0 });
    for (const id of ['wifi_cepat', 'parkir', 'cctv', 'mesin_cuci']) applyCommand(g, { type: 'build_common', id });
    const e = commonEffects(g);
    expect(e.prospectMult).toBeGreaterThan(1);
    expect(e.securityMult).toBeLessThan(1);
    expect(e.kwh).toBeGreaterThan(0);
    expect(e.water).toBeGreaterThan(0);
    expect(e.upkeep).toBeGreaterThan(0);
    expect(bill(g, 'perawatan')).toBe(e.upkeep);
  });
  it('parkir lebih dihargai ojol daripada penghuni lain; kepuasan dibatasi +10', () => {
    const g = rich(game({ difficulty: 'mudah' }));
    for (const c of COMMON) applyCommand(g, { type: 'build_common', id: c.id });
    const [a, b] = livingTenants(g) as [ReturnType<typeof livingTenants>[number], ReturnType<typeof livingTenants>[number]];
    a.occupation = 'ojol'; b.occupation = 'mahasiswa';
    a.habits = []; b.habits = []; a.traits = []; b.traits = [];
    expect(commonSatisfaction(g, a)).toBeLessThanOrEqual(10);
    expect(commonSatisfaction(g, a)).toBeGreaterThan(0);
    const g2 = rich(game({ difficulty: 'mudah' }));
    applyCommand(g2, { type: 'build_common', id: 'parkir' });
    const [x, y] = livingTenants(g2) as [ReturnType<typeof livingTenants>[number], ReturnType<typeof livingTenants>[number]];
    x.occupation = 'ojol'; y.occupation = 'mahasiswa';
    expect(commonSatisfaction(g2, x)).toBeGreaterThan(commonSatisfaction(g2, y));
  });
  it('dapur bersama mengurangi listrik dan kotor kebiasaan masak di kamar', () => {
    const g = rich(game());
    for (const t of livingTenants(g)) t.habits = ['masak_di_kamar'];
    const run = (s: GameState): number => {
      const c = structuredClone(s);
      for (let i = 0; i < 20; i++) advanceDay(c);
      return allRooms(c).reduce((a, r) => a + r.kwhMonth, 0);
    };
    const before = run(g);
    applyCommand(g, { type: 'build_common', id: 'dapur_bersama' });
    expect(run(g)).toBeLessThan(before);
  });
  it('daya tarik fasilitas ikut membentuk reputasi', () => {
    const g = rich(game());
    expect(reputationFactors(g).factors.some((f) => f.key === 'rep.facilities')).toBe(false);
    applyCommand(g, { type: 'build_common', id: 'taman' });
    expect(appealTotal(g)).toBeGreaterThan(0);
    expect(reputationFactors(g).factors.some((f) => f.key === 'rep.facilities')).toBe(true);
  });
  it('CCTV menekan bobot kejadian keamanan', () => {
    const g = rich(game());
    const def = ALL_EVENTS.find((e) => e.cat === 'keamanan' && !e.chain)!;
    const before = eventWeight(g, def, {});
    applyCommand(g, { type: 'build_common', id: 'cctv' });
    expect(eventWeight(g, def, {})).toBeLessThan(before);
  });
});

describe('M6 — karyawan', () => {
  it('calon tersedia sejak awal untuk tiap posisi kosong', () => {
    const g = game();
    const roles = new Set(g.staffCandidates.map((c) => c.role));
    for (const r of ROLES) expect(roles.has(r.id), r.id).toBe(true);
    for (const c of g.staffCandidates) { expect(c.skill).toBeGreaterThanOrEqual(0.6); expect(c.skill).toBeLessThanOrEqual(1.4); expect(c.wage).toBeGreaterThan(0); }
  });
  it('merekrut: masuk daftar gaji, calon lain di posisi sama hilang, posisi tak bisa ganda', () => {
    const g = game();
    const c = g.staffCandidates.find((x) => x.role === 'satpam')!;
    expect(applyCommand(g, { type: 'hire_staff', candidateId: c.id }).ok).toBe(true);
    expect(hasStaff(g, 'satpam')).toBe(true);
    expect(staffSkill(g, 'satpam')).toBe(c.skill);
    expect(g.staffCandidates.some((x) => x.role === 'satpam')).toBe(false);
    expect(monthlyPayroll(g)).toBe(c.wage);
    expect(bill(g, 'gaji')).toBe(c.wage);
    expect(applyCommand(g, { type: 'hire_staff', candidateId: 'nope' })).toMatchObject({ ok: false, error: 'err.no_candidate' });
  });
  it('petugas kebersihan membersihkan kamar dan menggantikan jasa kebersihan bulanan', () => {
    const g = game();
    expect(bill(g, 'kebersihan')).toBeGreaterThan(0);
    const c = g.staffCandidates.find((x) => x.role === 'kebersihan')!;
    applyCommand(g, { type: 'hire_staff', candidateId: c.id });
    expect(bill(g, 'kebersihan')).toBe(0);
    for (const r of allRooms(g)) r.cleanliness = 30;
    for (let i = 0; i < 10; i++) advanceDay(g);
    expect(allRooms(g).every((r) => r.cleanliness > 30)).toBe(true);
    // tanpa petugas, kamar berpenghuni justru makin kotor
    const h = game();
    for (const r of allRooms(h)) r.cleanliness = 30;
    for (let i = 0; i < 10; i++) advanceDay(h);
    expect(allRooms(h).filter((r) => r.tenantId).every((r) => r.cleanliness < 30)).toBe(true);
  });
  it('tukang menaikkan kondisi dan memangkas biaya perbaikan', () => {
    const g = rich(game());
    const r = vacantRoom(g);
    const cash = g.finance.cash;
    applyCommand(g, { type: 'repair_room', roomId: r.id });
    const normalCost = cash - g.finance.cash;
    const c = g.staffCandidates.find((x) => x.role === 'tukang')!;
    applyCommand(g, { type: 'hire_staff', candidateId: c.id });
    const cash2 = g.finance.cash;
    applyCommand(g, { type: 'repair_room', roomId: r.id });
    expect(cash2 - g.finance.cash).toBeLessThan(normalCost);
    r.condition = 40;
    for (let i = 0; i < 20; i++) advanceDay(g);
    expect(r.condition).toBeGreaterThan(40);
  });
  it('satpam menekan kejadian keamanan dan menambah rasa aman', () => {
    const g = game();
    const def = ALL_EVENTS.find((e) => e.cat === 'keamanan' && !e.chain)!;
    const before = eventWeight(g, def, {});
    const c = g.staffCandidates.find((x) => x.role === 'satpam')!;
    applyCommand(g, { type: 'hire_staff', candidateId: c.id });
    expect(eventWeight(g, def, {})).toBeLessThan(before);
    const t = livingTenants(g)[0]!;
    expect(satisfactionFactors(g, t).factors.find((f) => f.key === 'sat.staff')!.value).toBeGreaterThan(0);
  });
  it('naikkan gaji menambah kesetiaan; berhentikan menghapus; galat jelas', () => {
    const g = game();
    const c = g.staffCandidates[0]!;
    applyCommand(g, { type: 'hire_staff', candidateId: c.id });
    const s = g.staff[0]!;
    s.loyalty = 40;
    const wage = s.wage;
    expect(applyCommand(g, { type: 'raise_wage', staffId: s.id }).ok).toBe(true);
    expect(s.wage).toBeGreaterThan(wage);
    expect(s.loyalty).toBeGreaterThan(40);
    expect(applyCommand(g, { type: 'fire_staff', staffId: s.id }).ok).toBe(true);
    expect(g.staff).toEqual([]);
    expect(applyCommand(g, { type: 'fire_staff', staffId: s.id })).toMatchObject({ ok: false, error: 'err.no_staff' });
    expect(applyCommand(g, { type: 'raise_wage', staffId: 'x' })).toMatchObject({ ok: false, error: 'err.no_staff' });
  });
  it('gaji yang jauh di bawah pasar membuat karyawan akhirnya berhenti', () => {
    let quit = 0;
    for (const seed of ['q1', 'q2', 'q3', 'q4']) {
      const g = game({ seed });
      applyCommand(g, { type: 'hire_staff', candidateId: g.staffCandidates[0]!.id });
      g.staff[0]!.wage = 200_000;
      g.staff[0]!.loyalty = 40;
      g.finance.cash = 1e9;
      for (let i = 0; i < 400 && g.staff.length > 0; i++) advanceDay(g);
      if (g.staff.length === 0) quit++;
    }
    expect(quit).toBeGreaterThan(2);
  });
  it('calon disegarkan tiap bulan, hanya untuk posisi yang kosong', () => {
    const g = game();
    for (const c of [...g.staffCandidates]) if (c.role === 'satpam') { applyCommand(g, { type: 'hire_staff', candidateId: c.id }); break; }
    for (let i = 0; i < 40; i++) advanceDay(g);
    expect(g.staffCandidates.every((c) => c.role !== 'satpam')).toBe(true);
    expect(g.staffCandidates.length).toBeGreaterThan(0);
  });
});

describe('M6 — save, kamus, simulasi panjang', () => {
  it('migrasi v5 → v6 menambah bidang baru', () => {
    const g = game();
    const old = JSON.parse(JSON.stringify(g)) as Record<string, unknown>;
    delete old.staff; delete old.staffCandidates;
    for (const p of old.properties as Record<string, unknown>[]) {
      delete p.common;
      for (const r of p.rooms as Record<string, unknown>[]) { delete r.waterMonth; delete r.waterLast; delete r.renovation; }
    }
    const out = migrate({ version: 5, state: old }).state;
    expect(out.staff).toEqual([]);
    expect(out.properties[0]!.common).toEqual([]);
    expect(out.properties[0]!.rooms.every((r) => r.waterMonth === 0 && r.renovation === null)).toBe(true);
    for (let i = 0; i < 40; i++) advanceDay(out);
  });
  it('kamus lengkap untuk semua peningkatan, fasilitas bersama, peran, dan fasilitas kamar', () => {
    for (const u of ROOM_UPGRADES) { expect(hasKey(`upgrade.${u.id}`), u.id).toBe(true); expect(hasKey(`upgradedesc.${u.id}`), u.id).toBe(true); }
    for (const u of ROOM_UPGRADES) if (u.facility) expect(hasKey(`facility.${u.facility}`), u.facility).toBe(true);
    for (const f of ['kasur', 'lemari', 'ac', 'kipas', 'meja']) expect(hasKey(`facility.${f}`), f).toBe(true);
    for (const c of COMMON) { expect(hasKey(`common.${c.id}`), c.id).toBe(true); expect(hasKey(`commondesc.${c.id}`), c.id).toBe(true); }
    for (const r of ROLES) { expect(hasKey(`role.${r.id}`), r.id).toBe(true); expect(hasKey(`roledesc.${r.id}`), r.id).toBe(true); }
    for (const k of ['sat.common', 'sat.staff', 'rep.facilities', 'msg.renovation_done', 'msg.staff_quit']) expect(hasKey(k), k).toBe(true);
  });
  it('dua tahun dengan semua fasilitas dan karyawan: angka sehat, tagihan terbayar dari pendapatan', () => {
    const g = game({ seed: 'm6-panjang', difficulty: 'mudah' });
    g.finance.cash = 2e8;
    for (const c of COMMON) applyCommand(g, { type: 'build_common', id: c.id });
    for (const r of ROLES) { const c = g.staffCandidates.find((x) => x.role === r.id); if (c) applyCommand(g, { type: 'hire_staff', candidateId: c.id }); }
    for (let i = 0; i < 730; i++) {
      advanceDay(g);
      for (const p of [...g.events.pending]) applyCommand(g, { type: 'choose_event', pendingId: p.id, choice: 0 });
      for (const p of [...g.prospects]) applyCommand(g, { type: 'accept_prospect', id: p.id });
    }
    expect(Number.isFinite(g.finance.cash)).toBe(true);
    expect(Number.isFinite(g.reputation)).toBe(true);
    for (const r of allRooms(g)) { expect(Number.isFinite(r.waterLast)).toBe(true); expect(r.cleanliness).toBeLessThanOrEqual(100); expect(r.condition).toBeLessThanOrEqual(100); }
    const last = g.finance.reports.at(-1)!;
    expect(last.expense.gaji ?? 0).toBeGreaterThan(0);
    expect(last.expense.perawatan ?? 0).toBeGreaterThan(0);
    expect(last.expense.kebersihan ?? 0).toBe(0);
  });
});
