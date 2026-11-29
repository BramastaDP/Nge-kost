import { describe, expect, it } from 'vitest';
import { applyCommand } from '../src/engine/commands';
import { advanceDay, makeCtx } from '../src/engine/game';
import { findRoom } from '../src/engine/helpers';
import { eligibleEvents, eventWeight, fireEvent, resolveSubjects, stepEvents } from '../src/engine/events/runtime';
import { flagMult } from '../src/engine/events/flags';
import { flagActive } from '../src/engine/events/conditions';
import { applyEffect } from '../src/engine/events/effects';
import { EVENT_BY_ID } from '../src/data/events';
import { parseSave } from '../src/save';
import { game } from './helpers';

const day = (s: ReturnType<typeof game>, n: number): void => { for (let i = 0; i < n; i++) advanceDay(s); };

describe('pemilihan kejadian berbasis kondisi', () => {
  it('banjir hanya mungkin di musim hujan setelah beberapa hari', () => {
    const s = game();
    s.clock.elapsedDays = 100;
    s.clock.date = { y: 2026, m: 7, d: 10 }; // kemarau
    const ctx = makeCtx(s);
    expect(eligibleEvents(s, ctx.rng).some((c) => c.def.id === 'banjir')).toBe(false);
    s.clock.date = { y: 2026, m: 12, d: 10 }; // hujan
    expect(eligibleEvents(s, ctx.rng).some((c) => c.def.id === 'banjir')).toBe(true);
    s.clock.elapsedDays = 5;
    expect(eligibleEvents(s, ctx.rng).some((c) => c.def.id === 'banjir')).toBe(false);
  });
  it('AC bocor hanya memilih kamar ber-AC, dan bobotnya naik di musim hujan', () => {
    const s = game({ difficulty: 'mudah' });
    for (const r of s.properties[0]!.rooms) if (!r.tenantId) r.facilities = r.facilities.filter((f) => f !== 'ac');
    const ctx = makeCtx(s);
    const def = EVENT_BY_ID.ac_bocor!;
    // tidak ada penghuni di kamar ber-AC → tidak cocok
    for (const t of Object.values(s.tenants)) { const r = findRoom(s, t.roomId!)!; r.facilities = ['kasur', 'lemari', 'kipas']; }
    expect(resolveSubjects(s, ctx.rng, def)).toBeNull();
    const t0 = Object.values(s.tenants)[0]!;
    findRoom(s, t0.roomId!)!.facilities.push('ac');
    const sub = resolveSubjects(s, ctx.rng, def)!;
    expect(sub.tenantId).toBe(t0.id);
    s.clock.date = { y: 2026, m: 7, d: 1 };
    const dry = eventWeight(s, def, sub);
    s.clock.date = { y: 2026, m: 12, d: 1 };
    expect(eventWeight(s, def, sub)).toBeGreaterThan(dry);
  });
  it('cooldown mencegah kejadian yang sama muncul lagi', () => {
    const s = game({ difficulty: 'mudah' });
    const ctx = makeCtx(s);
    const def = EVENT_BY_ID.token_habis_malam!;
    fireEvent(s, ctx, def, resolveSubjects(s, ctx.rng, def)!);
    s.events.pending = [];
    expect(eligibleEvents(s, ctx.rng).some((c) => c.def.id === def.id)).toBe(false);
    s.clock.elapsedDays += 61;
    expect(eligibleEvents(s, ctx.rng).some((c) => c.def.id === def.id)).toBe(true);
  });
  it('makin sering muncul, bobot turun (anti pengulangan)', () => {
    const s = game({ difficulty: 'mudah' });
    const def = EVENT_BY_ID.token_habis_malam!;
    const sub = { tenantId: Object.keys(s.tenants)[0] };
    const w0 = eventWeight(s, def, sub);
    s.events.seen[def.id] = 5;
    expect(eventWeight(s, def, sub)).toBeLessThan(w0);
  });
});

describe('menjawab kejadian', () => {
  function fired(id = 'token_habis_malam') {
    const s = game({ difficulty: 'mudah' });
    const ctx = makeCtx(s);
    const def = EVENT_BY_ID[id]!;
    const pending = fireEvent(s, ctx, def, resolveSubjects(s, ctx.rng, def)!);
    return { s, pending, def };
  }
  it('muncul sebagai pesan ber-ref dan menunggu jawaban', () => {
    const { s, pending } = fired();
    const msg = s.inbox.find((m) => m.id === pending.msgId)!;
    expect(msg.kind).toBe('event');
    expect(msg.ref).toEqual({ type: 'event', id: pending.id });
    expect(s.events.pending).toHaveLength(1);
  });
  it('memilih membayar biaya, menerapkan efek, mencatat riwayat', () => {
    const { s, pending } = fired();
    const cash = s.finance.cash;
    const r = applyCommand(s, { type: 'choose_event', pendingId: pending.id, choice: 0 });
    expect(r.ok).toBe(true);
    expect(r.text?.key).toMatch(/^ev\.token_habis_malam\.c0\.o0$/);
    expect(s.finance.cash).toBeLessThan(cash);
    expect(s.events.pending).toHaveLength(0);
    expect(s.events.history.at(-1)).toMatchObject({ defId: 'token_habis_malam', choice: 0 });
    expect(s.inbox.at(-1)!.textKey).toBe('ev.token_habis_malam.c0.o0');
  });
  it('menolak pilihan berbiaya bila kas tidak cukup, tanpa mengubah apa pun', () => {
    const { s, pending } = fired();
    s.finance.cash = 10_000;
    const r = applyCommand(s, { type: 'choose_event', pendingId: pending.id, choice: 0 });
    expect(r).toMatchObject({ ok: false, error: 'err.cash_short' });
    expect(s.events.pending).toHaveLength(1);
    expect(s.finance.cash).toBe(10_000);
  });
  it('dibiarkan sampai kedaluwarsa: akibat "ignore" berlaku', () => {
    const { s } = fired();
    const t = Object.values(s.tenants);
    const before = t.map((x) => x.satisfaction);
    day(s, 3);
    expect(s.events.pending.filter((p) => p.defId === 'token_habis_malam')).toHaveLength(0);
    expect(s.events.history.some((h) => h.defId === 'token_habis_malam' && h.choice === -1)).toBe(true);
    expect(t.some((x, i) => x.satisfaction < before[i]!)).toBe(true);
  });
  it('jawaban yang sama tidak bisa dipakai dua kali', () => {
    const { s, pending } = fired();
    applyCommand(s, { type: 'choose_event', pendingId: pending.id, choice: 1 });
    expect(applyCommand(s, { type: 'choose_event', pendingId: pending.id, choice: 1 }).error).toBe('err.event_gone');
  });
});

describe('rantai, janji, dan bendera', () => {
  it('pilihan memicu kejadian lanjutan setelah beberapa hari, dengan subjek yang sama', () => {
    const s = game({ difficulty: 'mudah' });
    const ctx = makeCtx(s);
    applyEffect(s, ctx, { t: 'chain', id: 'banjir_surut', days: 2 }, {}, 'tes');
    expect(s.events.queue).toHaveLength(1);
    day(s, 1);
    expect(s.events.pending.some((p) => p.defId === 'banjir_surut')).toBe(false);
    day(s, 1);
    expect(s.events.pending.some((p) => p.defId === 'banjir_surut')).toBe(true);
    expect(s.events.queue).toHaveLength(0);
  });
  it('kejadian lanjutan dibatalkan bila penghuni terkait sudah pindah', () => {
    const s = game({ difficulty: 'mudah' });
    const ctx = makeCtx(s);
    const t = Object.values(s.tenants)[0]!;
    applyEffect(s, ctx, { t: 'chain', id: 'banjir_surut', days: 1 }, { tenantId: t.id }, 'tes');
    t.status = 'pindah';
    day(s, 1);
    expect(s.events.pending.some((p) => p.defId === 'banjir_surut')).toBe(false);
  });
  it('janji perbaikan: ditepati lewat perbaikan, ingkar → hubungan memburuk', () => {
    const s = game({ difficulty: 'mudah' });
    const ctx = makeCtx(s);
    const [a, b] = Object.values(s.tenants);
    const sub = (t: typeof a) => ({ tenantId: t!.id, roomId: t!.roomId! });
    applyEffect(s, ctx, { t: 'promise', days: 5 }, sub(a), 'tes');
    applyEffect(s, ctx, { t: 'promise', days: 5 }, sub(b), 'tes');
    expect(s.events.promises).toHaveLength(2);
    applyCommand(s, { type: 'repair_room', roomId: a!.roomId! }); // menepati janji ke a
    expect(s.events.promises).toHaveLength(1);
    const satB = b!.satisfaction;
    day(s, 6);
    expect(b!.memories.some((m) => m.kind === 'janji_ingkar')).toBe(true);
    expect(b!.satisfaction).toBeLessThan(satB);
    expect(a!.memories.some((m) => m.kind === 'janji_ingkar')).toBe(false);
    expect(s.inbox.some((m) => m.textKey === 'msg.promise_broken')).toBe(true);
    expect(s.events.promises).toHaveLength(0);
  });
  it('bendera berlaku sementara dan memengaruhi sistem', () => {
    const s = game();
    const ctx = makeCtx(s);
    expect(flagMult(s, 'prospectMult')).toBe(1);
    applyEffect(s, ctx, { t: 'flag', key: 'viral', days: 3 }, {}, 'tes');
    expect(flagActive(s, 'viral')).toBe(true);
    expect(flagMult(s, 'prospectMult')).toBeCloseTo(2.5);
    day(s, 4);
    expect(flagActive(s, 'viral')).toBe(false);
    expect(s.events.flags.viral).toBeUndefined();
  });
  it('bendera dengan dampak harian (mati listrik) menurunkan kepuasan', () => {
    const s = game({ difficulty: 'mudah' });
    const ctx = makeCtx(s);
    const t = Object.values(s.tenants)[0]!;
    t.satisfaction = 80;
    applyEffect(s, ctx, { t: 'flag', key: 'mati_listrik', days: 2 }, {}, 'tes');
    stepEvents(s, ctx);
    expect(t.satisfaction).toBeLessThan(80);
  });
  it('efek uang masuk buku kas dan dikali inflasi', () => {
    const s = game();
    const ctx = makeCtx(s);
    const c = s.finance.cash;
    applyEffect(s, ctx, { t: 'money', v: -200_000 }, {}, 'tes');
    expect(s.finance.cash).toBe(c - 200_000);
    s.clock.elapsedDays = 360;
    applyEffect(s, ctx, { t: 'money', v: -200_000 }, {}, 'tes');
    expect(c - s.finance.cash).toBeGreaterThan(400_000);
    expect(s.finance.ledger.at(-1)!.category).toBe('kejadian');
  });
});

describe('simulasi dengan kejadian', () => {
  it('deterministik: seed sama, riwayat kejadian sama persis', () => {
    const run = () => {
      const s = game({ seed: 'kejadian' });
      for (let i = 0; i < 300; i++) {
        advanceDay(s);
        for (const p of [...s.events.pending]) applyCommand(s, { type: 'choose_event', pendingId: p.id, choice: 0 });
        for (const p of [...s.prospects]) applyCommand(s, { type: 'accept_prospect', id: p.id });
      }
      return JSON.stringify(s);
    };
    expect(run()).toBe(run());
  });
  it('save v2 dimigrasi ke v3 dengan status kejadian kosong', () => {
    const s = game();
    const v2 = JSON.parse(JSON.stringify(s)) as Record<string, any>;
    v2.version = 2;
    delete v2.events;
    const loaded = parseSave(JSON.stringify({ version: 2, savedAt: '', label: '', state: v2 })).state;
    expect(loaded.events).toEqual({ cooldowns: {}, seen: {}, flags: {}, queue: [], pending: [], promises: [], history: [] });
    day(loaded, 50);
    expect(Number.isFinite(loaded.finance.cash)).toBe(true);
  });
});
