import { describe, expect, it } from 'vitest';
import { applyCommand } from '../src/engine/commands';
import { advanceDay, makeCtx } from '../src/engine/game';
import { allRooms, book } from '../src/engine/helpers';
import { inflationFactor } from '../src/data/economy';
import { formatRupiah } from '../src/i18n/format';
import { buildReport, computeMonthlyBills } from '../src/systems/finance';
import { moveInTenant, settleAndLeave } from '../src/systems/tenants';
import { generateProfile } from '../src/systems/tenants';
import { game } from './helpers';

describe('uang', () => {
  it('format rupiah', () => {
    expect(formatRupiah(1250000)).toBe('Rp 1.250.000');
    expect(formatRupiah(-5000)).toBe('-Rp 5.000');
    expect(formatRupiah(0)).toBe('Rp 0');
  });
  it('inflasi naik pelan', () => {
    expect(inflationFactor(0)).toBe(1);
    const y = inflationFactor(365);
    expect(y).toBeGreaterThan(1.03);
    expect(y).toBeLessThan(1.05);
  });
  it('buku kas mengubah saldo', () => {
    const s = game();
    const c = s.finance.cash;
    book(s, { kind: 'income', category: 'x', amount: 1000 });
    book(s, { kind: 'expense', category: 'y', amount: 400 });
    expect(s.finance.cash).toBe(c + 600);
  });
});

describe('tagihan bulanan', () => {
  it('listrik mengikuti pemakaian nyata kamar yang terisi', () => {
    const empty = game({ difficulty: 'sulit' });
    const full = game({ difficulty: 'sulit' });
    const ctx = makeCtx(full);
    for (const room of allRooms(full)) {
      if (!room.tenantId) moveInTenant(full, ctx.rng, generateProfile(ctx.rng, full), room, room.rent);
    }
    for (let i = 0; i < 15; i++) { advanceDay(empty); advanceDay(full); }
    const sum = (s: typeof empty) => computeMonthlyBills(s).find((b) => b.category === 'listrik')!.amount;
    expect(sum(full)).toBeGreaterThan(sum(empty));
  });
  it('laporan merangkum pemasukan dan pengeluaran per periode', () => {
    const s = game();
    book(s, { kind: 'income', category: 'sewa', amount: 1000, period: '2026-01' });
    book(s, { kind: 'expense', category: 'listrik', amount: 300, period: '2026-01' });
    const r = buildReport(s, '2026-01');
    expect(r.totalIncome).toBe(1000);
    expect(r.net).toBe(700);
    expect(r.expense.listrik).toBe(300);
  });
});

describe('penghuni, sewa, dan deposit', () => {
  it('pindah masuk membayar deposit dan sewa pertama', () => {
    const s = game({ difficulty: 'sulit' });
    const ctx = makeCtx(s);
    const room = allRooms(s).find((r) => !r.tenantId)!;
    const before = s.finance.cash;
    moveInTenant(s, ctx.rng, generateProfile(ctx.rng, s), room, room.rent);
    expect(s.finance.cash).toBe(before + room.rent * 2);
    expect(room.tenantId).not.toBeNull();
  });
  it('tunggakan dipotong dari deposit, sisanya dikembalikan', () => {
    const s = game({ difficulty: 'sulit' });
    const ctx = makeCtx(s);
    const room = allRooms(s).find((r) => !r.tenantId)!;
    const t = moveInTenant(s, ctx.rng, generateProfile(ctx.rng, s), room, 600_000);
    s.invoices.push({ id: 'i1', tenantId: t.id, roomId: room.id, period: '2026-02', amount: 200_000, paid: 0,
      due: s.clock.date, payOn: s.clock.date, status: 'open', notified: false });
    const cash = s.finance.cash;
    const { refunded } = settleAndLeave(s, t, 'lulus', true);
    expect(refunded).toBe(400_000);
    expect(s.finance.cash).toBe(cash - 400_000);
    expect(room.tenantId).toBeNull();
    expect(t.status).toBe('pindah');
  });
  it('tunggakan lebih besar dari deposit dihapus buku', () => {
    const s = game({ difficulty: 'sulit' });
    const ctx = makeCtx(s);
    const room = allRooms(s).find((r) => !r.tenantId)!;
    const t = moveInTenant(s, ctx.rng, generateProfile(ctx.rng, s), room, 600_000);
    s.invoices.push({ id: 'i1', tenantId: t.id, roomId: room.id, period: '2026-02', amount: 1_000_000, paid: 0,
      due: s.clock.date, payOn: s.clock.date, status: 'open', notified: false });
    const r = settleAndLeave(s, t, 'kabur', false);
    expect(r.refunded).toBe(0);
    expect(r.writtenOff).toBe(400_000);
  });
  it('tagih: penghuni yang punya uang langsung membayar', () => {
    const s = game();
    const t = Object.values(s.tenants)[0]!;
    t.cash = 5_000_000;
    s.invoices.push({ id: 'i1', tenantId: t.id, roomId: t.roomId!, period: '2026-02', amount: t.rent, paid: 0,
      due: s.clock.date, payOn: { y: 2030, m: 1, d: 1 }, status: 'open', notified: false });
    const cash = s.finance.cash;
    expect(applyCommand(s, { type: 'collect', invoiceId: 'i1' }).ok).toBe(true);
    expect(s.finance.cash).toBe(cash + t.rent);
    expect(s.invoices[0]!.status).toBe('paid');
  });
  it('tagih semua: hanya tagihan yang sudah jatuh tempo', () => {
    const s = game({ difficulty: 'mudah' });
    const [a, b] = Object.values(s.tenants);
    a!.cash = 9_000_000; b!.cash = 9_000_000;
    const inv = (id: string, t: typeof a, due: { y: number; m: number; d: number }) =>
      s.invoices.push({ id, tenantId: t!.id, roomId: t!.roomId!, period: '2026-02', amount: 600_000, paid: 0,
        due, payOn: { y: 2030, m: 1, d: 1 }, status: 'open', notified: false });
    inv('due', a, s.clock.date);
    inv('future', b, { y: 2026, m: 3, d: 1 });
    applyCommand(s, { type: 'collect_all' });
    expect(s.invoices.find((i) => i.id === 'due')!.status).toBe('paid');
    expect(s.invoices.find((i) => i.id === 'future')!.status).toBe('open');
  });
  it('tagih: penghuni bokek minta waktu dan kepuasan turun', () => {
    const s = game();
    const t = Object.values(s.tenants)[0]!;
    t.cash = 0;
    const sat = t.satisfaction;
    s.invoices.push({ id: 'i1', tenantId: t.id, roomId: t.roomId!, period: '2026-02', amount: t.rent, paid: 0,
      due: s.clock.date, payOn: s.clock.date, status: 'open', notified: false });
    applyCommand(s, { type: 'collect', invoiceId: 'i1' });
    expect(s.invoices[0]!.status).toBe('open');
    expect(t.satisfaction).toBeLessThan(sat);
    expect(s.inbox.at(-1)!.textKey).toMatch(/^msg\.deferred/);
  });
  it('keringanan memotong tagihan dan menaikkan kepuasan', () => {
    const s = game();
    const t = Object.values(s.tenants)[0]!;
    s.invoices.push({ id: 'i1', tenantId: t.id, roomId: t.roomId!, period: '2026-02', amount: 600_000, paid: 0,
      due: s.clock.date, payOn: s.clock.date, status: 'open', notified: false });
    applyCommand(s, { type: 'relief', invoiceId: 'i1', pct: 0.5 });
    expect(s.invoices[0]!.amount).toBe(300_000);
    expect(t.memories.some((m) => m.kind === 'keringanan')).toBe(true);
  });
  it('kamar putri tidak diisi penghuni laki-laki', () => {
    const s = game({ kostType: 'putri', difficulty: 'mudah' });
    for (let i = 0; i < 200; i++) advanceDay(s);
    for (const t of Object.values(s.tenants)) expect(t.gender).toBe('P');
  });
});

describe('simulasi jangka panjang', () => {
  it('deterministik untuk seed yang sama', () => {
    const a = game({ seed: 'banjir' });
    const b = game({ seed: 'banjir' });
    for (let i = 0; i < 400; i++) { advanceDay(a); advanceDay(b); }
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });
  it('seed berbeda menghasilkan jalan cerita berbeda', () => {
    const a = game({ seed: 'satu' });
    const b = game({ seed: 'dua' });
    for (let i = 0; i < 200; i++) { advanceDay(a); advanceDay(b); }
    expect(JSON.stringify(a.tenants)).not.toBe(JSON.stringify(b.tenants));
  });
  it('2 tahun tanpa NaN, laporan terbit tiap bulan, state tetap konsisten', () => {
    const s = game({ difficulty: 'mudah' });
    // beli 2 kamar tambahan di lantai 1 agar simulasi 2 tahun juga menguji ekspansi & perputaran penghuni
    for (let k = 0; k < 2; k++) {
      applyCommand(s, { type: 'add_room', floor: 1, bathroom: 'luar' });
      for (let d = 0; d < 2; d++) advanceDay(s);
    }
    for (let i = 0; i < 730; i++) {
      advanceDay(s);
      // calon penghuni diterima otomatis supaya simulasi hidup
      for (const p of [...s.prospects]) applyCommand(s, { type: 'accept_prospect', id: p.id });
    }
    expect(Number.isFinite(s.finance.cash)).toBe(true);
    expect(s.finance.reports.length).toBeGreaterThanOrEqual(23);
    for (const r of allRooms(s)) {
      if (r.tenantId) expect(s.tenants[r.tenantId]!.roomId).toBe(r.id);
      expect(r.cleanliness).toBeGreaterThanOrEqual(0);
    }
    const ids = Object.values(s.tenants).length;
    expect(ids).toBeGreaterThan(3); // ada yang keluar-masuk
    expect(s.inbox.length).toBeLessThanOrEqual(200);
  });
});
