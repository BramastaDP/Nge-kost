import { describe, expect, it } from 'vitest';
import { applyCommand } from '../src/engine/commands';
import { advanceDay } from '../src/engine/game';
import { createNewGame } from '../src/engine/newGame';
import { LEVEL_XP } from '../src/data/progress';
import { branchOf } from '../src/systems/branches';
import { prospectFits } from '../src/systems/branchOps';
import type { GameState } from '../src/engine/types';

const mk = (): GameState => {
  const g = createNewGame({ seed: 'PD', playerName: 'Bu Sri', playerGender: 'ibu', kostName: 'Kost Melati', kostType: 'campur', difficulty: 'normal', mode: 'cerita', cityId: 'jakarta' });
  g.progress.xp = LEVEL_XP[14]!;
  g.finance.cash = 2_000_000_000;
  expect(applyCommand(g, { type: 'open_branch', cityId: 'yogyakarta' }).ok).toBe(true);
  return g;
};
const days = (g: GameState, n: number): void => { for (let i = 0; i < n; i++) advanceDay(g); };

describe('pondok cabang (kost sungguhan)', () => {
  it('hari pertama membuat 8 kamar dan beberapa penghuni awal', () => {
    const g = mk();
    expect(branchOf(g, 'yogyakarta')!.ops).toBeDefined();
    days(g, 1);
    const ops = branchOf(g, 'yogyakarta')!.ops!;
    expect(ops.rooms).toHaveLength(8);
    expect(ops.tenants.length).toBeGreaterThanOrEqual(2);
    for (const t of ops.tenants) expect(ops.rooms.find((r) => r.id === t.roomId)!.tenantId).toBe(t.id);
  });

  it('lamaran datang, bisa diterima dan ditolak; kamar tak bisa ganda', () => {
    const g = mk();
    days(g, 12);
    const b = branchOf(g, 'yogyakarta')!;
    const ops = b.ops!;
    expect(ops.prospects.length).toBeGreaterThan(0);
    const p = ops.prospects[0]!;
    const room = ops.rooms.find((r) => prospectFits(p, r));
    if (room) {
      const n = ops.tenants.length;
      expect(applyCommand(g, { type: 'branch_accept', cityId: 'yogyakarta', prospectId: p.id, roomId: room.id }).ok).toBe(true);
      expect(ops.tenants.length).toBe(n + 1);
      expect(applyCommand(g, { type: 'branch_accept', cityId: 'yogyakarta', prospectId: p.id, roomId: room.id }).ok).toBe(false);
    }
    const q = ops.prospects[0];
    if (q) expect(applyCommand(g, { type: 'branch_reject', cityId: 'yogyakarta', prospectId: q.id }).ok).toBe(true);
  });

  it('sewa bisa diatur dalam batas; di luar batas ditolak', () => {
    const g = mk();
    days(g, 1);
    const room = branchOf(g, 'yogyakarta')!.ops!.rooms[0]!;
    expect(applyCommand(g, { type: 'branch_rent', cityId: 'yogyakarta', roomId: room.id, rent: 900_000 }).ok).toBe(true);
    expect(room.rent).toBe(900_000);
    expect(applyCommand(g, { type: 'branch_rent', cityId: 'yogyakarta', roomId: room.id, rent: 50_000 }).ok).toBe(false);
    expect(applyCommand(g, { type: 'branch_rent', cityId: 'yogyakarta', roomId: room.id, rent: 99_000_000 }).ok).toBe(false);
  });

  it('awal bulan: sewa nyata masuk buku kas dan laporan terisi', () => {
    const g = mk();
    days(g, 45);
    const b = branchOf(g, 'yogyakarta')!;
    expect(b.ops!.report).toBeDefined();
    const inc = g.finance.ledger.filter((e) => e.kind === 'income' && e.note === 'cabang_yogyakarta');
    expect(inc.length).toBeGreaterThan(0);
    expect(inc.reduce((a, e) => a + e.amount, 0)).toBeGreaterThan(0);
  });

  it('kegiatan pondok punya jeda dan biaya; bersihkan kamar memotong kas', () => {
    const g = mk();
    days(g, 1);
    const ops = branchOf(g, 'yogyakarta')!.ops!;
    const cash = g.finance.cash;
    expect(applyCommand(g, { type: 'branch_activity', cityId: 'yogyakarta', activity: 'ngangkring' }).ok).toBe(true);
    expect(g.finance.cash).toBeLessThan(cash);
    expect(applyCommand(g, { type: 'branch_activity', cityId: 'yogyakarta', activity: 'ngangkring' })).toMatchObject({ ok: false, error: 'err.cooldown' });
    ops.rooms[0]!.cleanliness = 40;
    expect(applyCommand(g, { type: 'branch_clean', cityId: 'yogyakarta', roomId: ops.rooms[0]!.id }).ok).toBe(true);
    expect(ops.rooms[0]!.cleanliness).toBe(100);
  });

  it('manajer menerima lamaran yang cocok secara otomatis', () => {
    const g = mk();
    applyCommand(g, { type: 'branch_manager', cityId: 'yogyakarta', hire: true });
    days(g, 40);
    const ops = branchOf(g, 'yogyakarta')!.ops!;
    expect(ops.tenants.length).toBeGreaterThanOrEqual(4);
  });

  it('hasil deterministik: seed sama, kejadian sama', () => {
    const a = mk(), b = mk();
    days(a, 60); days(b, 60);
    expect(JSON.stringify(branchOf(a, 'yogyakarta')!.ops)).toBe(JSON.stringify(branchOf(b, 'yogyakarta')!.ops));
  });

  it('tanpa cabang, perintah pondok ditolak', () => {
    const g = createNewGame({ seed: 'PD2', playerName: 'Bu Sri', playerGender: 'ibu', kostName: 'Kost Melati', kostType: 'campur', difficulty: 'normal', mode: 'cerita', cityId: 'jakarta' });
    expect(applyCommand(g, { type: 'branch_rent', cityId: 'yogyakarta', roomId: 'x', rent: 500_000 })).toMatchObject({ ok: false, error: 'err.branch_none' });
  });
});
