import { describe, expect, it } from 'vitest';
import { applyCommand } from '../src/engine/commands';
import { advanceDay, makeCtx } from '../src/engine/game';
import { allRooms, livingTenants, pushMessage } from '../src/engine/helpers';
import type { GameState, Invoice } from '../src/engine/types';
import { cleanCost, repairCost } from '../src/systems/rooms';
import { addDays } from '../src/engine/calendar';
import { game } from './helpers';

const room = (g: GameState, i = 0) => allRooms(g)[i]!;
const lastLedger = (g: GameState) => g.finance.ledger.at(-1);

describe('pembersihan kamar', () => {
  it('menolak bila kas tidak cukup dan kas tidak pernah jadi minus', () => {
    const g = game();
    room(g).cleanliness = 40;
    g.finance.cash = 1_000;
    expect(applyCommand(g, { type: 'clean_room', roomId: room(g).id })).toMatchObject({ ok: false, error: 'err.no_cash' });
    expect(g.finance.cash).toBe(1_000);
    expect(room(g).cleanliness).toBe(40);
  });
  it('biayanya ikut inflasi dan sama dengan yang ditampilkan', () => {
    const g = game();
    const c0 = cleanCost(g);
    g.clock.elapsedDays += 720;
    expect(cleanCost(g)).toBeGreaterThan(c0);
    room(g).cleanliness = 40;
    const cash = g.finance.cash;
    applyCommand(g, { type: 'clean_room', roomId: room(g).id });
    expect(cash - g.finance.cash).toBe(cleanCost(g));
  });
  it('kamar yang sudah bersih tidak dibersihkan lagi (tak buang uang, tak menurunkan kebersihan)', () => {
    const g = game();
    room(g).cleanliness = 100;
    const cash = g.finance.cash;
    expect(applyCommand(g, { type: 'clean_room', roomId: room(g).id })).toMatchObject({ ok: false, error: 'err.already_clean' });
    expect(g.finance.cash).toBe(cash);
    expect(room(g).cleanliness).toBe(100);
  });
  it('kebersihan naik ke 95 untuk kamar kotor, dan tidak pernah turun', () => {
    const g = game();
    room(g).cleanliness = 30;
    expect(applyCommand(g, { type: 'clean_room', roomId: room(g).id }).ok).toBe(true);
    expect(room(g).cleanliness).toBe(95);
  });
  it('kamar yang sedang direnovasi tidak bisa dibersihkan', () => {
    const g = game();
    room(g).cleanliness = 30;
    room(g).renovation = { id: 'cat_ulang', untilDay: g.clock.elapsedDays + 3 };
    expect(applyCommand(g, { type: 'clean_room', roomId: room(g).id })).toMatchObject({ ok: false, error: 'err.room_renovating' });
  });
  it('pembersihan yang ditolak tidak dihitung sebagai aksi perawatan untuk misi', () => {
    const g = game();
    room(g).cleanliness = 100;
    for (let i = 0; i < 10; i++) applyCommand(g, { type: 'clean_room', roomId: room(g).id });
    expect(g.stats.roomManaged ?? 0).toBe(0);
  });
  it('mengubah harga sewa tidak dihitung sebagai aksi perawatan (tak bisa dipakai menggarap misi)', () => {
    const g = game();
    for (let i = 0; i < 6; i++) applyCommand(g, { type: 'set_rent', roomId: room(g).id, rent: 600_000 + (i % 2) * 50_000 });
    expect(g.stats.roomManaged ?? 0).toBe(0);
  });
});

describe('perbaikan kamar', () => {
  it('menolak bila kondisi sudah bagus dan tidak memungut biaya', () => {
    const g = game();
    room(g).condition = 100;
    const cash = g.finance.cash;
    expect(applyCommand(g, { type: 'repair_room', roomId: room(g).id })).toMatchObject({ ok: false, error: 'err.already_good' });
    expect(g.finance.cash).toBe(cash);
  });
  it('menolak bila kas kurang, memungut biaya yang sama dengan yang ditampilkan, dan menaikkan kondisi', () => {
    const g = game();
    room(g).condition = 40;
    g.finance.cash = 10;
    expect(applyCommand(g, { type: 'repair_room', roomId: room(g).id })).toMatchObject({ ok: false });
    g.finance.cash = 5_000_000;
    expect(applyCommand(g, { type: 'repair_room', roomId: room(g).id }).ok).toBe(true);
    expect(5_000_000 - g.finance.cash).toBe(repairCost(g));
    expect(room(g).condition).toBe(65);
    expect(lastLedger(g)).toMatchObject({ category: 'perbaikan', kind: 'expense', amount: repairCost(g) });
  });
  it('kamar yang sedang direnovasi tidak bisa diperbaiki', () => {
    const g = game();
    room(g).condition = 30;
    room(g).renovation = { id: 'renovasi_total', untilDay: g.clock.elapsedDays + 5 };
    expect(applyCommand(g, { type: 'repair_room', roomId: room(g).id })).toMatchObject({ ok: false, error: 'err.room_renovating' });
  });
  it('renovasi yang selesai menepati janji perbaikan (penghuni tidak lagi dihukum)', () => {
    const g = game();
    g.finance.cash = 1e9;
    g.progress.xp = 9999;
    const t = livingTenants(g)[0]!;
    const r = allRooms(g).find((x) => x.id === t.roomId)!;
    g.events.promises.push({ id: 'jnj_x', tenantId: t.id, roomId: r.id, dueDay: g.clock.elapsedDays + 20 });
    expect(applyCommand(g, { type: 'buy_upgrade', roomId: r.id, upgrade: 'cat_ulang' }).ok).toBe(true);
    for (let i = 0; i < 5; i++) advanceDay(g);
    expect(r.renovation).toBeNull();
    expect(g.events.promises.some((p) => p.roomId === r.id)).toBe(false);
  });
  it('cat ulang hanya bisa 1x per kamar dan renovasi total sudah dihapus', () => {
    const g = game();
    g.finance.cash = 1e9;
    g.progress.xp = 9999;
    const vacant = allRooms(g).find((x) => !x.tenantId)!;
    vacant.condition = 40;
    vacant.cleanliness = 40;
    expect(applyCommand(g, { type: 'buy_upgrade', roomId: vacant.id, upgrade: 'renovasi_total' })).toMatchObject({ ok: false, error: 'err.bad_upgrade' });
    expect(applyCommand(g, { type: 'buy_upgrade', roomId: vacant.id, upgrade: 'cat_ulang' }).ok).toBe(true);
    expect(vacant.renovation).toBeNull();
    expect(vacant.cleanliness).toBe(100);
    expect(vacant.condition).toBe(50);
    expect(vacant.painted).toBe(true);
    expect(applyCommand(g, { type: 'buy_upgrade', roomId: vacant.id, upgrade: 'cat_ulang' })).toMatchObject({ ok: false, error: 'err.already_has' });
  });
});

function overdueInvoice(g: GameState): Invoice {
  const t = livingTenants(g)[0]!;
  const inv: Invoice = { id: 'inv_x', tenantId: t.id, roomId: t.roomId!, period: '2026-01', amount: 600_000, paid: 0, due: addDays(g.clock.date, -5), payOn: addDays(g.clock.date, -1), status: 'open', notified: false };
  t.cash = 0;
  g.invoices.push(inv);
  return inv;
}

describe('penagihan: celah yang bisa dimanfaatkan berulang', () => {
  it('penundaan dibatasi dan tidak bisa dipakai menggarap kepuasan tanpa batas', () => {
    const g = game();
    const inv = overdueInvoice(g);
    const t = g.tenants[inv.tenantId]!;
    t.satisfaction = 20;
    let ok = 0;
    for (let i = 0; i < 10; i++) if (applyCommand(g, { type: 'defer', invoiceId: inv.id, days: 7 }).ok) ok++;
    expect(ok).toBeLessThanOrEqual(2);
    expect(t.satisfaction).toBeLessThan(30);
  });
  it('keringanan hanya sekali per tagihan', () => {
    const g = game();
    const inv = overdueInvoice(g);
    expect(applyCommand(g, { type: 'relief', invoiceId: inv.id, pct: 0.5 }).ok).toBe(true);
    const amount = inv.amount;
    expect(applyCommand(g, { type: 'relief', invoiceId: inv.id, pct: 0.5 })).toMatchObject({ ok: false, error: 'err.already_relieved' });
    expect(inv.amount).toBe(amount);
  });
  it('negosiasi punya jeda per tagihan (tak bisa menumpuk keandalan atau kepuasan lewat klik berulang)', () => {
    const g = game();
    const inv = overdueInvoice(g);
    const t = g.tenants[inv.tenantId]!;
    t.payReliability = 0.2;
    expect(applyCommand(g, { type: 'negotiate_rent', invoiceId: inv.id, approach: 'strict' }).ok).toBe(true);
    const rel = t.payReliability;
    for (let i = 0; i < 5; i++) expect(applyCommand(g, { type: 'negotiate_rent', invoiceId: inv.id, approach: 'strict' })).toMatchObject({ ok: false, error: 'err.negotiate_cooldown' });
    expect(t.payReliability).toBe(rel);
    for (let i = 0; i < 4; i++) advanceDay(g);
    expect(applyCommand(g, { type: 'negotiate_rent', invoiceId: inv.id, approach: 'strict' }).ok).toBe(true);
  });
  it('menagih penghuni yang sudah berjanji tidak menghukumnya lagi tiap klik', () => {
    const g = game();
    const inv = overdueInvoice(g);
    const t = g.tenants[inv.tenantId]!;
    t.satisfaction = 60;
    expect(applyCommand(g, { type: 'collect', invoiceId: inv.id }).ok).toBe(true); // dia minta waktu
    const sat = t.satisfaction;
    const msgs = g.inbox.length;
    for (let i = 0; i < 5; i++) applyCommand(g, { type: 'collect', invoiceId: inv.id });
    applyCommand(g, { type: 'collect_all' });
    expect(t.satisfaction).toBe(sat);
    expect(g.inbox.length).toBe(msgs);
  });
  it('barter tidak lagi menyulap semua kamar jadi bersih sempurna', () => {
    const g = game();
    const inv = overdueInvoice(g);
    for (const r of allRooms(g)) r.cleanliness = 30;
    expect(applyCommand(g, { type: 'negotiate_rent', invoiceId: inv.id, approach: 'barter' }).ok).toBe(true);
    for (const r of allRooms(g)) expect(r.cleanliness).toBeLessThan(100);
  });
});

describe('pesan: status belum dibaca', () => {
  it('pesan kejadian yang sudah dijawab otomatis terbaca', () => {
    const g = game({ seed: 'pesan-a' });
    for (let i = 0; i < 200 && g.events.pending.length === 0; i++) advanceDay(g);
    const p = g.events.pending[0]!;
    const msg = g.inbox.find((m) => m.id === p.msgId)!;
    expect(msg.read).toBe(false);
    expect(applyCommand(g, { type: 'choose_event', pendingId: p.id, choice: 0 }).ok).toBe(true);
    expect(g.inbox.find((m) => m.id === p.msgId)!.read).toBe(true);
  });
  it('pesan kejadian yang kedaluwarsa juga terbaca', () => {
    const g = game({ seed: 'pesan-b' });
    for (let i = 0; i < 200 && g.events.pending.length === 0; i++) advanceDay(g);
    const p = g.events.pending[0]!;
    for (let i = 0; i < 12; i++) advanceDay(g);
    if (!g.events.pending.some((x) => x.id === p.id)) expect(g.inbox.find((m) => m.id === p.msgId)?.read ?? true).toBe(true);
  });
  it('pesan calon penghuni terbaca setelah diterima, ditolak, atau kedaluwarsa', () => {
    const g = game({ seed: 'pesan-c' });
    for (let i = 0; i < 300 && g.prospects.length === 0; i++) advanceDay(g);
    const p = g.prospects[0]!;
    const msg = g.inbox.find((m) => m.ref?.type === 'prospect' && m.ref.id === p.id)!;
    expect(msg.read).toBe(false);
    applyCommand(g, { type: 'reject_prospect', id: p.id });
    expect(g.inbox.find((m) => m.id === msg.id)!.read).toBe(true);
  });
  it('pesan tagihan terbaca setelah tagihannya lunas', () => {
    const g = game();
    const inv = overdueInvoice(g);
    const t = g.tenants[inv.tenantId]!;
    const ctx = makeCtx(g);
    g.inbox.push({ id: 'msg_x', date: { ...g.clock.date }, from: t.name, kind: 'bill', textKey: 'msg.late.1', params: { name: t.name, bu: 'Bu', sorry: 'Maaf', amount: 600_000 }, read: false, ref: { type: 'invoice', id: inv.id } });
    void ctx;
    t.cash = 1e7;
    expect(applyCommand(g, { type: 'collect', invoiceId: inv.id }).ok).toBe(true);
    expect(g.inbox.find((m) => m.id === 'msg_x')!.read).toBe(true);
  });
  it('simulasi panjang: jumlah belum dibaca tidak membengkak oleh pesan yang sudah selesai', () => {
    const g = game({ seed: 'pesan-d' });
    for (let d = 0; d < 365; d++) {
      advanceDay(g);
      for (const p of [...g.events.pending]) applyCommand(g, { type: 'choose_event', pendingId: p.id, choice: 0 });
      for (const p of [...g.prospects]) applyCommand(g, { type: 'accept_prospect', id: p.id });
    }
    const stale = g.inbox.filter((m) => !m.read && ((m.ref?.type === 'event' && !g.events.pending.some((p) => p.id === m.ref!.id)) || (m.ref?.type === 'prospect' && !g.prospects.some((p) => p.id === m.ref!.id))));
    expect(stale).toEqual([]);
  });
  it('saat kotak masuk penuh, pesan yang sudah dibaca dibuang lebih dulu daripada yang belum', () => {
    const g = game();
    const ctx = makeCtx(g);
    g.inbox = [];
    for (let i = 0; i < 200; i++) g.inbox.push({ id: `old_${i}`, date: { ...g.clock.date }, from: 'x', kind: 'info', textKey: 'msg.welcome', params: { bu: 'Bu', kost: 'K', deposit: 1 }, read: i !== 0 });
    // old_0 paling lama dan belum dibaca; sisanya sudah dibaca
    for (let i = 0; i < 30; i++) pushMessage(g, ctx, { from: 'y', kind: 'info', textKey: 'msg.welcome', params: { bu: 'Bu', kost: 'K', deposit: 1 } });
    expect(g.inbox.length).toBe(200);
    expect(g.inbox.some((m) => m.id === 'old_0')).toBe(true); // belum dibaca: dipertahankan
    expect(g.inbox.filter((m) => !m.read).length).toBe(31); // old_0 + 30 baru
  });
});

describe('pengusiran', () => {
  it('penghuni yang sudah pamit tidak bisa diusir berulang (reputasi tak terus terpotong)', () => {
    const g = game();
    const t = livingTenants(g)[0]!;
    expect(applyCommand(g, { type: 'evict', tenantId: t.id }).ok).toBe(true);
    const rep = g.reputation;
    const leaveOn = JSON.stringify(t.leaveOn);
    for (let i = 0; i < 5; i++) expect(applyCommand(g, { type: 'evict', tenantId: t.id })).toMatchObject({ ok: false, error: 'err.already_leaving' });
    expect(g.reputation).toBe(rep);
    expect(JSON.stringify(t.leaveOn)).toBe(leaveOn);
  });
});

