import { describe, expect, it } from 'vitest';
import { applyCommand } from '../src/engine/commands';
import { advanceDay } from '../src/engine/game';
import { createNewGame } from '../src/engine/newGame';
import { allRooms } from '../src/engine/helpers';
import { parseSave, SaveManager } from '../src/save';
import { CITIES } from '../src/data/cities';
import { netWorth } from '../src/systems/invest';
import { LegacyStore } from '../src/save/legacy';
import type { GameState } from '../src/engine/types';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };

/** Pemain "otomatis": terima calon, tagih, bersihkan, perbaiki, selesaikan kejadian. */
function play(g: GameState, days: number): void {
  for (let i = 0; i < days; i++) {
    advanceDay(g);
    for (const p of [...g.prospects]) applyCommand(g, { type: 'accept_prospect', id: p.id });
    for (const pe of [...g.events.pending]) applyCommand(g, { type: 'choose_event', pendingId: pe.id, choice: 0 });
    applyCommand(g, { type: 'collect_all' });
    for (const r of allRooms(g)) {
      if (r.cleanliness < 40) applyCommand(g, { type: 'clean_room', roomId: r.id });
      if (r.condition < 40) applyCommand(g, { type: 'repair_room', roomId: r.id });
    }
  }
}
const mk = (cityId: string, kostType: 'putra' | 'putri' | 'campur') => {
  const c = CITIES.find((x) => x.id === cityId)!;
  return createNewGame({ seed: `E2E-${cityId}-${kostType}`, playerName: 'Bu Sri', playerGender: 'ibu', kostName: 'Kost Melati', kostType, difficulty: c.difficulty, mode: 'cerita', cityId: c.id, generation: 1, legacyPerks: [] });
};

describe('alur utuh: mulai → main → simpan → muat', () => {
  for (const c of CITIES) {
    it(`kota ${c.id}: awal valid, 1 tahun stabil, tanpa NaN`, () => {
      const g = mk(c.id, 'campur');
      expect(g.finance.cash).toBe(c.startCash);
      expect(allRooms(g).filter((r) => r.tenantId).length).toBe(c.startTenants);
      play(g, 365);
      expect(Number.isFinite(g.finance.cash)).toBe(true);
      expect(Number.isFinite(netWorth(g))).toBe(true);
      expect(JSON.stringify(g)).not.toMatch(/NaN|null,null|undefined/);
      expect(Object.values(g.tenants).filter((t) => t.status !== 'pindah').length).toBeGreaterThan(0);
    }, 60000);
  }

  it('simpan lalu muat di tengah jalan menghasilkan jalannya permainan yang sama persis', () => {
    const a = mk('bandung', 'putri');
    const b = mk('bandung', 'putri');
    play(a, 120); play(b, 120);
    const sm = new SaveManager(mem());
    sm.save('auto', b);
    const b2 = sm.load('auto')!;
    expect(JSON.stringify(b2)).toBe(JSON.stringify(b));
    play(a, 150); play(b2, 150);
    expect(JSON.stringify(b2)).toBe(JSON.stringify(a));
  }, 60000);

  it('save lewat JSON (seperti cloud) tetap utuh dan dapat dilanjutkan', () => {
    const g = mk('jakarta', 'putra');
    play(g, 200);
    const wire = JSON.stringify({ version: g.version, savedAt: 'x', label: 'auto', state: g });
    const back = parseSave(JSON.stringify(JSON.parse(wire))).state;
    expect(back.clock.elapsedDays).toBe(g.clock.elapsedDays);
    play(back, 60);
    expect(Number.isFinite(back.finance.cash)).toBe(true);
  }, 60000);

  it('pensiun juragan mencatat warisan dan tidak merusak state', () => {
    const g = mk('bandung', 'campur');
    play(g, 400);
    const r = applyCommand(g, { type: 'retire_kost' });
    if (r.ok) expect(g.legacy.record).toBeTruthy();
    expect(() => play(g, 5)).not.toThrow();
  }, 60000);

  it('generasi berikutnya: pensiun → arsip warisan → kost baru dengan perk tetap valid', () => {
    const store = mem();
    const legacy = new LegacyStore(store);
    const g = mk('surabaya', 'putri');
    play(g, 500);
    const r = applyCommand(g, { type: 'retire_kost' });
    expect(r.ok).toBe(true);
    legacy.record(g.legacy.record!, g);
    const arc = legacy.load();
    expect(arc.generations).toBe(1);
    const g2 = createNewGame({ seed: 'gen2', playerName: 'Pak Budi', playerGender: 'bapak', kostName: 'Kost Dua', kostType: 'putra', difficulty: 'normal', mode: 'cerita', cityId: 'bandung', generation: arc.generations + 1, legacyPerks: arc.unlockedPerks });
    expect(g2.legacy.generation).toBe(2);
    expect(Number.isFinite(g2.finance.cash)).toBe(true);
    play(g2, 120);
    expect(JSON.stringify(g2)).not.toMatch(/NaN/);
  }, 60000);
});

import { reputationPremium, marketRentFor } from '../src/systems/wellbeing';
describe('premi reputasi pada harga', () => {
  it('reputasi tinggi menaikkan harga wajar, reputasi rendah menurunkannya; netral di 50', () => {
    const g = mk('bandung', 'campur');
    g.reputation = 50;
    expect(reputationPremium(g)).toBeCloseTo(1, 5);
    const base = marketRentFor(g, 9, false);
    g.reputation = 100;
    expect(marketRentFor(g, 9, false)).toBeGreaterThan(base * 1.04);
    g.reputation = 0;
    expect(marketRentFor(g, 9, false)).toBeLessThan(base * 0.96);
  });
});

import { roomStandard, roomMeetsStandard, substandardVacant, reputationDemand } from '../src/systems/prospects';
import { reputationFactors } from '../src/systems/reputation';
import { currentTip } from '../src/ui/tips';
describe('standar kamar dan permintaan', () => {
  it('standar naik seiring waktu dan dibatasi', () => {
    const g = mk('bandung', 'campur');
    expect(roomStandard(g)).toBe(25);
    g.clock.elapsedDays = 365 * 3;
    expect(roomStandard(g)).toBeCloseTo(43, 0);
    g.clock.elapsedDays = 365 * 30;
    expect(roomStandard(g)).toBe(50);
  });
  it('kamar kosong yang kotor dan rusak tak ditawarkan ke calon, dan pemain diberi tahu', () => {
    const g = mk('bandung', 'campur');
    const room = allRooms(g).find((r) => !r.tenantId)!;
    room.cleanliness = 5; room.condition = 5;
    expect(roomMeetsStandard(g, room)).toBe(false);
    expect(substandardVacant(g)).toContain(room);
    for (let i = 0; i < 200; i++) { advanceDay(g); expect(g.prospects.some((p) => p.roomId === room.id)).toBe(false); room.cleanliness = 5; room.condition = 5; }
    // saran khusus muncul bila tak ada hal mendesak lain
    for (const t of Object.values(g.tenants)) { t.satisfaction = 90; t.openViolations = []; }
    g.prospects = []; g.events.pending = []; g.invoices = []; g.relations = {}; g.finance.cash = 5e7;
    for (const k of ['token', 'galon', 'gas'] as const) g.supplies[k] = 100;
    expect(currentTip(g).key).toBe('tip.substandard');
  });
  it('reputasi rendah menekan calon; stok habis menurunkan reputasi dan calon', () => {
    const g = mk('bandung', 'campur');
    g.reputation = 50; expect(reputationDemand(g)).toBeCloseTo(1, 5);
    g.reputation = 20; expect(reputationDemand(g)).toBeLessThan(0.6);
    g.reputation = 90; expect(reputationDemand(g)).toBeGreaterThan(1.5);
    const before = reputationFactors(g).target;
    g.supplies.token = 0; g.supplies.galon = 0;
    const after = reputationFactors(g);
    expect(after.target).toBeLessThan(before);
    expect(after.factors.some((f) => f.key === 'rep.supplies' && f.value === -8)).toBe(true);
  });
});

import { buildSubmissionFromState, validateSubmission } from '../src/online';
describe('verifikasi replay leaderboard', () => {
  it('permainan nyata dengan aksi pemain lolos verifikasi replay (terverifikasi)', () => {
    const options = { seed: 'RPL-1', playerName: 'Bu Sri', playerGender: 'ibu' as const, kostName: 'Kost Melati', kostType: 'campur' as const, difficulty: 'normal' as const, mode: 'cerita' as const, cityId: 'bandung' as const, generation: 1, legacyPerks: [] };
    const g = createNewGame(options);
    const actions: { day: number; cmd: any }[] = [];
    const act = (cmd: any) => { if (applyCommand(g, cmd).ok) actions.push({ day: g.clock.elapsedDays, cmd }); };
    for (let i = 0; i < 150; i++) {
      advanceDay(g);
      for (const p of [...g.prospects]) act({ type: 'accept_prospect', id: p.id });
      for (const pe of [...g.events.pending]) act({ type: 'choose_event', pendingId: pe.id, choice: 0 });
      act({ type: 'collect_all' });
      for (const r of allRooms(g)) { if (r.cleanliness < 50) act({ type: 'clean_room', roomId: r.id }); if (r.condition < 50) act({ type: 'repair_room', roomId: r.id }); }
      if (i % 20 === 0) act({ type: 'refill_supply', kind: 'all' });
    }
    const req = buildSubmissionFromState(g, 'net_worth', { options, targetDays: g.clock.elapsedDays, actions });
    const res = validateSubmission(req);
    expect(res).toMatchObject({ ok: true, verified: true });
  }, 60000);

  it('skor yang dipalsukan ditolak oleh replay', () => {
    const options = { seed: 'RPL-2', playerName: 'Bu Sri', playerGender: 'ibu' as const, kostName: 'Kost Melati', kostType: 'campur' as const, difficulty: 'normal' as const, mode: 'cerita' as const, cityId: 'bandung' as const, generation: 1, legacyPerks: [] };
    const g = createNewGame(options);
    for (let i = 0; i < 60; i++) advanceDay(g);
    const req = buildSubmissionFromState(g, 'net_worth', { options, targetDays: 60, actions: [] });
    expect(validateSubmission({ ...req, score: req.score + 3_000_000 })).toMatchObject({ ok: false, reason: 'err.replay_mismatch' });
  }, 30000);
});

import { fireEvent, resolveSubjects } from '../src/engine/events/runtime';
import { EVENT_BY_ID } from '../src/data/events';
import { makeCtx } from '../src/engine/game';
import { totalDebt } from '../src/systems/loans';
describe('kejadian tidak mencetak uang gratis', () => {
  it('KUR menjadi pinjaman nyata (utang tercatat dan cicilan jalan), bukan hadiah tunai', () => {
    const g = mk('bandung', 'campur');
    for (let i = 0; i < 60; i++) advanceDay(g);
    const def = EVENT_BY_ID['eko_tawaran_kredit_bank_kur']!;
    const ctx = makeCtx(g);
    const subj = resolveSubjects(g, ctx.rng, def) ?? {};
    const pe = fireEvent(g, ctx, def, subj);
    const cash0 = g.finance.cash, nw0 = netWorth(g);
    expect(applyCommand(g, { type: 'choose_event', pendingId: pe.id, choice: 1 }).ok).toBe(true); // KUR Rp10 juta
    expect(g.loans.length).toBe(1);
    expect(totalDebt(g)).toBe(10_000_000);
    expect(g.finance.cash - cash0).toBeGreaterThanOrEqual(10_000_000);
    expect(netWorth(g)).toBeLessThan(nw0 + 1_000_000); // kekayaan bersih tak melonjak
    for (let i = 0; i < 70; i++) advanceDay(g);
    expect(totalDebt(g)).toBeLessThan(10_000_000); // cicilan memotong utang
  });

  it('dispensasi sewa melunasi tagihan yang ada, tanpa menambah uang di luar tagihan', () => {
    const g = mk('bandung', 'putri');
    for (let i = 0; i < 40; i++) { advanceDay(g); for (const p of [...g.prospects]) applyCommand(g, { type: 'accept_prospect', id: p.id }); }
    const ten = Object.values(g.tenants).find((t) => t.status === 'tinggal')!;
    g.invoices.push({ id: 'inv_test', tenantId: ten.id, roomId: ten.roomId!, period: '2026-01', amount: ten.rent, paid: 0, due: { ...g.clock.date }, payOn: { ...g.clock.date }, status: 'open', notified: true } as any);
    ten.cash = 0;
    const cash0 = g.finance.cash;
    const def = EVENT_BY_ID['penghuni_nunggak_curhat_uang']!;
    const ctx = makeCtx(g);
    const pe = fireEvent(g, ctx, def, { tenantId: ten.id, roomId: ten.roomId! });
    const rr = applyCommand(g, { type: 'choose_event', pendingId: pe.id, choice: 1 }); // tegas
    expect(rr.ok).toBe(true);
    expect(g.invoices.find((i) => i.id === 'inv_test')!.status).toBe('paid');
    // uang masuk hanya sebesar tagihan (+ denda kecil), bukan ganda
    expect(g.finance.cash - cash0).toBeLessThanOrEqual(ten.rent + 60_000);
    expect(g.finance.cash - cash0).toBeGreaterThanOrEqual(ten.rent);
  });
});

describe('kejadian membawa penghuni yang terlibat', () => {
  it('efek ke penghuni (kepuasan) dan nama di teks hasil benar-benar berlaku', () => {
    const g = mk('bandung', 'putri');
    for (let i = 0; i < 40; i++) { advanceDay(g); for (const p of [...g.prospects]) applyCommand(g, { type: 'accept_prospect', id: p.id }); }
    const ten = Object.values(g.tenants).find((t) => t.status === 'tinggal')!;
    const def = EVENT_BY_ID['penghuni_nunggak_curhat_uang']!;
    const pe = fireEvent(g, makeCtx(g), def, { tenantId: ten.id, roomId: ten.roomId! });
    expect(pe.subjectId).toBe(ten.id);
    const sat0 = ten.satisfaction;
    const r = applyCommand(g, { type: 'choose_event', pendingId: pe.id, choice: 1 }); // tegas: kepuasan −7
    expect(r.ok).toBe(true);
    expect(ten.satisfaction).toBeLessThan(sat0);
    expect((r as any).text.params.name).toBe(ten.name);
  });

  it('save lama dengan kejadian menunggu bernama tenantId dipulihkan menjadi subjectId', () => {
    const g = mk('bandung', 'putri');
    for (let i = 0; i < 40; i++) { advanceDay(g); for (const p of [...g.prospects]) applyCommand(g, { type: 'accept_prospect', id: p.id }); }
    const ten = Object.values(g.tenants).find((t) => t.status === 'tinggal')!;
    const pe = fireEvent(g, makeCtx(g), EVENT_BY_ID['penghuni_nunggak_curhat_uang']!, { tenantId: ten.id, roomId: ten.roomId! });
    const raw = JSON.parse(JSON.stringify({ version: g.version, savedAt: 'x', label: '', state: g }));
    const p0 = raw.state.events.pending.find((p: any) => p.id === pe.id);
    p0.tenantId = p0.subjectId; delete p0.subjectId; // bentuk save lama
    const back = parseSave(JSON.stringify(raw)).state;
    expect(back.events.pending.find((p) => p.id === pe.id)!.subjectId).toBe(ten.id);
  });
});
