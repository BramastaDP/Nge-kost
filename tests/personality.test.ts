import { describe, expect, it } from 'vitest';
import { advanceDay, makeCtx } from '../src/engine/game';
import { bondOf, findRoom, linkNeighbors } from '../src/engine/helpers';
import { createRngState, Rng } from '../src/engine/rng';
import type { GameState, Tenant, TenantProfile } from '../src/engine/types';
import { SAVE_VERSION } from '../src/engine/newGame';
import { NOCTURNAL_OCCUPATIONS, SCHEDULES, TRAITS, slotStatus } from '../src/data/personality';
import { nightNoise } from '../src/systems/household';
import { generateProfile, moveInTenant } from '../src/systems/tenants';
import { satisfactionFactors } from '../src/systems/wellbeing';
import { parseSave } from '../src/save';
import { game } from './helpers';

/** Ruang kosong dengan semua penghuni awal dikeluarkan, supaya tes terkontrol (siapkan 6 kamar 2 lantai untuk uji tetangga). */
function emptyGame(): GameState {
  const s = game({ difficulty: 'sulit' });
  const rooms = s.properties[0]!.rooms;
  const tpl = rooms[1]!;
  while (rooms.length < 6) {
    const num = rooms.length + 1;
    rooms.push({ ...tpl, id: `room_${num}`, name: `Kamar ${num}`, floor: num <= 3 ? 1 : 2, tenantId: null, neighbors: [] });
  }
  for (const r of rooms) r.tenantId = null;
  linkNeighbors(rooms);
  s.tenants = {};
  return s;
}

function profile(over: Partial<TenantProfile> = {}): TenantProfile {
  return {
    name: 'Tes', gender: 'L', age: 22, region: 'jawa', religion: 'islam', occupation: 'mahasiswa',
    monthlyIncome: 3_000_000, budget: 900_000, payReliability: 0.9, plannedStayMonths: 99,
    traits: [], patience: 60, compliance: 60, sociability: 50, habits: [], schedule: 'kuliah_pagi', kwhBase: 3,
    ...over,
  };
}

function put(s: GameState, roomId: string, p: Partial<TenantProfile> = {}): Tenant {
  const ctx = makeCtx(s);
  return moveInTenant(s, ctx.rng, profile(p), findRoom(s, roomId)!, 600_000, { free: true });
}

describe('profil penghuni', () => {
  it('sifat tidak saling bertentangan, nokturnal hanya untuk pekerjaan yang masuk akal', () => {
    const s = game();
    const rng = new Rng(createRngState('profil'));
    for (let i = 0; i < 600; i++) {
      const p = generateProfile(rng, s);
      expect(p.traits.length).toBeGreaterThanOrEqual(1);
      expect(p.traits.length).toBeLessThanOrEqual(3);
      for (const a of p.traits) for (const b of p.traits) expect(TRAITS[a].conflicts.includes(b)).toBe(false);
      if (p.traits.includes('nokturnal')) {
        expect((NOCTURNAL_OCCUPATIONS as readonly string[]).includes(p.occupation)).toBe(true);
        expect(p.schedule).toBe('nokturnal');
      }
      for (const v of [p.patience, p.compliance, p.sociability]) {
        expect(v).toBeGreaterThanOrEqual(5);
        expect(v).toBeLessThanOrEqual(100);
      }
      expect(SCHEDULES[p.schedule]).toBeDefined();
    }
  });
  it('profil beragam: tidak semua sama', () => {
    const s = game();
    const rng = new Rng(createRngState('beda'));
    const set = new Set(Array.from({ length: 100 }, () => generateProfile(rng, s).habits.join(',')));
    expect(set.size).toBeGreaterThan(8);
  });
});

describe('jadwal dan kebisingan', () => {
  it('jadwal shift malam: tidur siang, keluar malam', () => {
    expect(slotStatus('shift_malam', false, 0)).toBe('sleep');
    expect(slotStatus('shift_malam', false, 3)).toBe('out');
    expect(slotStatus('kantor', false, 1)).toBe('out');
    expect(slotStatus('kantor', true, 1)).toBe('home');
  });
  it('kebisingan hanya terjadi bila penghuni ada di kost dan terjaga di malam hari', () => {
    const s = emptyGame();
    const guitarist = put(s, 'room_1', { habits: ['main_gitar_malam'], schedule: 'kuliah_pagi' });
    const driver = put(s, 'room_3', { habits: ['main_gitar_malam'], schedule: 'ojol' });
    expect(nightNoise(guitarist, false)).toBeGreaterThan(0);
    expect(nightNoise(driver, false)).toBe(0); // ojol keluar malam
  });
  it('tetangga sebelah mendengar, kamar jauh tidak', () => {
    const s = emptyGame();
    put(s, 'room_1', { habits: ['musik_keras', 'main_gitar_malam'] });
    const next = put(s, 'room_2', { traits: ['pendiam'] });
    const far = put(s, 'room_3', { traits: ['pendiam'] });
    for (let i = 0; i < 40; i++) advanceDay(s);
    expect(next.noiseHeard).toBeGreaterThan(20);
    expect(far.noiseHeard).toBe(0);
    expect(findRoom(s, 'room_1')!.neighbors).toEqual(expect.arrayContaining(['room_2', 'room_4']));
  });
  it('pendiam lebih terganggu daripada nokturnal oleh suara yang sama', () => {
    const s = emptyGame();
    put(s, 'room_2', { habits: ['musik_keras'] });
    const quiet = put(s, 'room_1', { traits: ['pendiam'] });
    const night = put(s, 'room_3', { traits: ['nokturnal'], schedule: 'nokturnal' });
    for (let i = 0; i < 40; i++) advanceDay(s);
    expect(quiet.noiseHeard).toBeGreaterThan(night.noiseHeard);
  });
});

describe('kepuasan', () => {
  it('kamar kotor menurunkan target kepuasan, apalagi untuk orang rapi', () => {
    const s = emptyGame();
    const plain = put(s, 'room_1');
    const neat = put(s, 'room_2', { traits: ['rapi'] });
    const before = [satisfactionFactors(s, plain).target, satisfactionFactors(s, neat).target];
    findRoom(s, 'room_1')!.cleanliness = 10;
    findRoom(s, 'room_2')!.cleanliness = 10;
    const after = [satisfactionFactors(s, plain).target, satisfactionFactors(s, neat).target];
    expect(after[0]!).toBeLessThan(before[0]!);
    expect(before[1]! - after[1]!).toBeGreaterThan(before[0]! - after[0]!);
  });
  it('sewa lebih murah dari pasar bikin lebih puas', () => {
    const s = emptyGame();
    const t = put(s, 'room_2');
    const base = satisfactionFactors(s, t).target;
    t.rent = 400_000;
    expect(satisfactionFactors(s, t).target).toBeGreaterThan(base);
    t.rent = 1_200_000;
    expect(satisfactionFactors(s, t).target).toBeLessThan(base);
  });
  it('kepuasan perlahan bergerak menuju target', () => {
    const s = emptyGame();
    const t = put(s, 'room_1');
    findRoom(s, 'room_1')!.condition = 5;
    t.satisfaction = 90;
    for (let i = 0; i < 20; i++) advanceDay(s);
    expect(t.satisfaction).toBeLessThan(90);
    expect(t.satisfaction).toBeGreaterThan(satisfactionFactors(s, t).target - 1);
  });
  it('memori: keringanan menaikkan kedekatan dan memudar pelan, janji ingkar menurunkannya', () => {
    const s = emptyGame();
    const t = put(s, 'room_1');
    expect(bondOf(t, s.clock.date)).toBe(50);
    t.memories.push({ date: { ...s.clock.date }, kind: 'keringanan', weight: 20 });
    const now = bondOf(t, s.clock.date);
    expect(now).toBe(70);
    const later = bondOf(t, { y: s.clock.date.y + 1, m: s.clock.date.m, d: s.clock.date.d });
    expect(later).toBeGreaterThan(55);
    expect(later).toBeLessThan(now);
    t.memories.push({ date: { ...s.clock.date }, kind: 'janji_ingkar', weight: -40 });
    expect(bondOf(t, s.clock.date)).toBeLessThan(50);
  });
});

describe('listrik, uang masuk telat, kesehatan', () => {
  it('pemakaian listrik per kamar: kerja online di rumah lebih boros', () => {
    const s = emptyGame();
    put(s, 'room_1', { habits: ['kerja_online', 'masak_di_kamar'], schedule: 'wfh' });
    put(s, 'room_2', { schedule: 'kantor' });
    for (let i = 0; i < 20; i++) advanceDay(s);
    expect(findRoom(s, 'room_1')!.kwhMonth).toBeGreaterThan(findRoom(s, 'room_2')!.kwhMonth * 1.3);
    expect(findRoom(s, 'room_3')!.kwhMonth).toBe(0);
  });
  it('awal bulan: kWh bulan berjalan pindah ke bulan lalu dan direset', () => {
    const s = emptyGame();
    put(s, 'room_1');
    for (let i = 0; i < 30; i++) advanceDay(s); // 5 Jan -> 4 Feb, melewati 1 Feb
    expect(findRoom(s, 'room_1')!.kwhLast).toBeGreaterThan(50);
    expect(findRoom(s, 'room_1')!.kwhMonth).toBeLessThan(findRoom(s, 'room_1')!.kwhLast);
  });
  it('uang masuk yang telat baru masuk saat tanggalnya tiba', () => {
    const s = emptyGame();
    const t = put(s, 'room_1');
    t.cash = 0;
    t.incomeDay = 28;
    t.pendingIncome = { amount: 1_000_000, on: { y: 2026, m: 1, d: 8 } };
    for (let i = 0; i < 2; i++) advanceDay(s); // 7 Jan
    expect(t.pendingIncome).not.toBeNull();
    advanceDay(s); // 8 Jan
    expect(t.pendingIncome).toBeNull();
    expect(t.cash).toBeGreaterThan(0);
  });
  it('penghuni bisa sakit dan sembuh', () => {
    const s = emptyGame();
    const t = put(s, 'room_1');
    let sick = 0;
    let recovered = false;
    for (let i = 0; i < 2500; i++) {
      advanceDay(s);
      t.satisfaction = Math.max(t.satisfaction, 60); // jangan pindah sebelum sempat sakit; yang diuji hanya penyakit
      s.supplies.token = s.supplies.galon = s.supplies.gas = 100; // fokus pada kesehatan, bukan stok habis
      if (t.sickUntil) sick++;
      else if (sick > 0) recovered = true;
      if (t.status === 'pindah') break;
    }
    expect(sick).toBeGreaterThan(0);
    expect(recovered).toBe(true);
    expect(t.health).toBeGreaterThanOrEqual(35);
  });
  it('rekam bayar tercatat', () => {
    const s = game({ difficulty: 'mudah' });
    for (let i = 0; i < 200; i++) advanceDay(s);
    const total = Object.values(s.tenants).reduce((a, t) => a + t.record.onTime + t.record.late, 0);
    expect(total).toBeGreaterThan(3);
  });
});

describe('migrasi save v1 → v2', () => {
  it('save lama (tanpa field M2) bisa dimuat dan disimulasikan terus', () => {
    const s = game({ difficulty: 'mudah' });
    for (let i = 0; i < 60; i++) advanceDay(s);
    // Ubah ke bentuk v1.
    const v1 = JSON.parse(JSON.stringify(s)) as Record<string, any>;
    v1.version = 1;
    const m2 = ['traits', 'patience', 'compliance', 'sociability', 'habits', 'schedule', 'kwhBase',
      'revealedHabits', 'stress', 'health', 'sickUntil', 'pendingIncome', 'noiseHeard', 'record'];
    for (const t of Object.values(v1.tenants) as Record<string, unknown>[]) for (const k of m2) delete t[k];
    for (const r of v1.properties[0].rooms) { delete r.neighbors; delete r.kwhMonth; delete r.kwhLast; }
    for (const p of v1.prospects) for (const k of m2) delete p.profile[k];

    const loaded = parseSave(JSON.stringify({ version: 1, savedAt: '', label: '', state: v1 })).state;
    expect(loaded.version).toBe(SAVE_VERSION);
    for (const t of Object.values(loaded.tenants)) {
      expect(t.traits).toEqual([]);
      expect(t.health).toBe(100);
      expect(SCHEDULES[t.schedule]).toBeDefined();
    }
    expect(loaded.properties[0]!.rooms[0]!.neighbors.length).toBeGreaterThan(0);
    for (let i = 0; i < 120; i++) advanceDay(loaded);
    expect(Number.isFinite(loaded.finance.cash)).toBe(true);
    for (const t of Object.values(loaded.tenants)) expect(Number.isFinite(t.satisfaction)).toBe(true);
  });
});
