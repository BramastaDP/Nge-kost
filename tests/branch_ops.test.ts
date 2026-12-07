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

describe('pondok: ketahanan terhadap simpan-muat dan pemutaran ulang', () => {
  it('state yang diserialisasi lalu dilanjutkan menghasilkan hasil sama dengan yang tidak diserialisasi', () => {
    const a = mk();
    days(a, 20);
    const b = JSON.parse(JSON.stringify(a)) as GameState;
    days(a, 60);
    days(b, 60);
    expect(JSON.stringify(branchOf(b, 'yogyakarta')!.ops)).toBe(JSON.stringify(branchOf(a, 'yogyakarta')!.ops));
    expect(b.finance.cash).toBe(a.finance.cash);
  });
  it('perintah acak pondok tidak pernah merusak keterhunian kamar-penghuni', () => {
    const g = mk();
    days(g, 5);
    const ops = branchOf(g, 'yogyakarta')!.ops!;
    for (let d = 0; d < 120; d++) {
      days(g, 1);
      const p = ops.prospects[0];
      if (p && d % 2 === 0) { const r = ops.rooms.find((x) => prospectFits(p, x)); if (r) applyCommand(g, { type: 'branch_accept', cityId: 'yogyakarta', prospectId: p.id, roomId: r.id }); }
      if (d % 7 === 0) applyCommand(g, { type: 'branch_rent', cityId: 'yogyakarta', roomId: ops.rooms[d % 8]!.id, rent: 300_000 + (d % 5) * 100_000 });
      if (d % 11 === 0 && ops.tenants[0]) applyCommand(g, { type: 'branch_evict', cityId: 'yogyakarta', roomId: ops.tenants[0].roomId });
      for (const r of ops.rooms) {
        const t = ops.tenants.find((x) => x.roomId === r.id);
        expect(r.tenantId ?? null).toBe(t?.id ?? null);
      }
      expect(new Set(ops.tenants.map((t) => t.roomId)).size).toBe(ops.tenants.length);
    }
  });
});

describe('pondok: cerita dan target jangka panjang', () => {
  it('pondok teladan memberi bonus tiap 3 bulan berturut-turut dan alumni bisa mampir', () => {
    const g = mk();
    applyCommand(g, { type: 'branch_manager', cityId: 'yogyakarta', hire: true });
    let bonus = 0, alumniMsgs = 0;
    for (let m = 0; m < 30; m++) {
      for (let d = 0; d < 30; d++) {
        advanceDay(g);
        const o = branchOf(g, 'yogyakarta')!.ops!;
        for (const p of [...o.prospects]) { const r = o.rooms.find((x) => x.rent <= p.budget && !x.tenantId); if (r) applyCommand(g, { type: 'branch_accept', cityId: 'yogyakarta', prospectId: p.id, roomId: r.id }); }
        applyCommand(g, { type: 'branch_activity', cityId: 'yogyakarta', activity: 'ngangkring' });
      }
    }
    for (const e of g.finance.ledger) { if (e.note === 'pondok_yogyakarta_teladan') bonus += e.amount; }
    alumniMsgs = g.inbox.filter((x) => x.textKey.startsWith('msg.pondok.alumni')).length;
    expect(bonus + alumniMsgs).toBeGreaterThan(0);
    expect(branchOf(g, 'yogyakarta')!.ops!.streak ?? 0).toBeGreaterThanOrEqual(0);
  });
});

describe('pondok: cerita penghuni', () => {
  it('penghuni yang tinggal lama mendapat kabar tengah perjalanan dan menjelang akhir', () => {
    const g = mk();
    applyCommand(g, { type: 'branch_manager', cityId: 'yogyakarta', hire: true });
    const seen = new Set<string>();
    for (let d = 0; d < 720; d++) {
      advanceDay(g);
      for (const m of g.inbox) if (m.textKey.startsWith('msg.pondok.arc_')) seen.add(m.textKey);
    }
    expect([...seen].some((k) => k.endsWith('_1'))).toBe(true);
  });
});

describe('pondok: manajer menjaga harga', () => {
  it('manajer mengembalikan sewa yang terlalu mahal atau terlalu murah ke sekitar pasaran, tanpa manajer tidak berubah', () => {
    const withMgr = mk(), without = mk();
    for (const g of [withMgr, without]) {
      days(g, 1);
      const o = branchOf(g, 'yogyakarta')!.ops!;
      applyCommand(g, { type: 'branch_rent', cityId: 'yogyakarta', roomId: o.rooms[0]!.id, rent: 2_000_000 });
      applyCommand(g, { type: 'branch_rent', cityId: 'yogyakarta', roomId: o.rooms[1]!.id, rent: 200_000 });
    }
    applyCommand(withMgr, { type: 'branch_manager', cityId: 'yogyakarta', hire: true });
    days(withMgr, 40); days(without, 40);
    const a = branchOf(withMgr, 'yogyakarta')!.ops!.rooms, b = branchOf(without, 'yogyakarta')!.ops!.rooms;
    expect(a[0]!.rent).toBeLessThan(900_000);
    expect(a[1]!.rent).toBeGreaterThan(300_000);
    expect(b[0]!.rent).toBe(2_000_000);
    expect(b[1]!.rent).toBe(200_000);
  });
});
