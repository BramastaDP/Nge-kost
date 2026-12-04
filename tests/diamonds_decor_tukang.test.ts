import { describe, expect, it } from 'vitest';
import { applyCommand } from '../src/engine/commands';
import { advanceDay } from '../src/engine/game';
import { allRooms } from '../src/engine/helpers';
import { hasFacade, hasRoomTheme, hasSign } from '../src/systems/decor';
import { builderCapacity } from '../src/systems/expansion';
import { MAX_TUKANG, staffCount } from '../src/systems/staff';
import {
  diamondsOf,
  MAX_EXTRA_BUILDER_SLOTS,
  missionDiamonds,
  MONTHLY_MISSION_DIAMONDS,
  WEEKLY_MISSION_DIAMONDS,
} from '../src/systems/diamonds';
import { MISSION_BY_ID } from '../src/systems/progress';
import { MAX_PROSPECTS } from '../src/systems/prospects';
import { game } from './helpers';

describe('perbaikan Hias Kost (beli sekali, gratis gonta-ganti)', () => {
  it('cat kost: bayar sekali untuk warna baru, ganti balik ke warna dimiliki selalu gratis meski kas 0', () => {
    const g = game();
    g.progress.xp = 5000;
    g.finance.cash = 5_000_000;
    expect(hasFacade(g, 'mint')).toBe(true);
    expect(hasFacade(g, 'bata')).toBe(false);

    // Beli warna baru 'bata' -> bayar sekali
    const cash0 = g.finance.cash;
    expect(applyCommand(g, { type: 'set_facade', color: 'bata' }).ok).toBe(true);
    expect(g.finance.cash).toBeLessThan(cash0);
    expect(hasFacade(g, 'bata')).toBe(true);

    // Habiskan kas -> ganti balik ke 'mint' dan lagi ke 'bata' harus tetap GRATIS dan berhasil!
    g.finance.cash = 0;
    expect(applyCommand(g, { type: 'set_facade', color: 'mint' }).ok).toBe(true);
    expect(g.finance.cash).toBe(0);
    expect(applyCommand(g, { type: 'set_facade', color: 'bata' }).ok).toBe(true);
    expect(g.finance.cash).toBe(0);
    // Warna yang sedang dipakai tetap ditolak
    expect(applyCommand(g, { type: 'set_facade', color: 'bata' })).toMatchObject({ ok: false, error: 'err.already_has' });
  });

  it('papan nama & tema kamar: beli sekali lalu gratis gonta-ganti', () => {
    const g = game();
    g.progress.xp = 5000;
    g.finance.cash = 5_000_000;
    expect(hasSign(g, 'klasik')).toBe(true);
    expect(applyCommand(g, { type: 'set_sign', style: 'kayu' }).ok).toBe(true);
    expect(hasSign(g, 'kayu')).toBe(true);

    const rooms = allRooms(g);
    expect(applyCommand(g, { type: 'set_room_theme', roomId: rooms[0]!.id, theme: 'hangat' }).ok).toBe(true);
    expect(hasRoomTheme(g, 'hangat')).toBe(true);

    // Kas 0: tetap bisa ganti balik papan nama & pasang tema 'hangat' di kamar lain secara gratis
    g.finance.cash = 0;
    expect(applyCommand(g, { type: 'set_sign', style: 'klasik' }).ok).toBe(true);
    expect(applyCommand(g, { type: 'set_sign', style: 'kayu' }).ok).toBe(true);
    expect(applyCommand(g, { type: 'set_room_theme', roomId: rooms[1]!.id, theme: 'hangat' }).ok).toBe(true);
    expect(applyCommand(g, { type: 'set_room_theme', roomId: rooms[0]!.id, theme: 'polos' }).ok).toBe(true);
    expect(g.finance.cash).toBe(0);
  });
});

describe('multi-tukang & kapasitas proyek', () => {
  it('bisa memanggil calon tukang baru dan merekrut hingga 3 tukang untuk menaikkan kapasitas proyek', () => {
    const g = game();
    g.finance.cash = 20_000_000;
    expect(builderCapacity(g)).toBe(1);

    for (let i = 1; i <= MAX_TUKANG; i++) {
      if (!g.staffCandidates.some((c) => c.role === 'tukang')) {
        expect(applyCommand(g, { type: 'call_tukang' }).ok).toBe(true);
      }
      const cand = g.staffCandidates.find((c) => c.role === 'tukang')!;
      expect(cand).toBeDefined();
      expect(applyCommand(g, { type: 'hire_staff', candidateId: cand.id }).ok).toBe(true);
      expect(staffCount(g, 'tukang')).toBe(i);
      expect(builderCapacity(g)).toBe(1 + i);
    }

    // Setelah 3 tukang, panggil tukang baru ditolak
    expect(applyCommand(g, { type: 'call_tukang' })).toMatchObject({ ok: false, error: 'err.role_filled' });
  });
});

describe('sistem Berlian (💎) & Toko Berlian', () => {
  it('misi utama, mingguan, dan bulanan memberikan Berlian (💎)', () => {
    const g = game();
    g.stats.campaigns = 1;
    const before = diamondsOf(g);
    const r = applyCommand(g, { type: 'claim_mission', id: 'pasang_iklan' });
    expect(r.ok).toBe(true);
    expect(diamondsOf(g)).toBeGreaterThanOrEqual(before + missionDiamonds(MISSION_BY_ID.pasang_iklan!));

    // Misi mingguan
    g.missions.weekly = { period: 'w1', kind: 'care_actions', goal: 1, baseline: 0, cash: 250_000, xp: 5, claimed: false };
    g.stats.roomManaged = 2;
    const beforeW = diamondsOf(g);
    expect(applyCommand(g, { type: 'claim_weekly_mission' }).ok).toBe(true);
    expect(diamondsOf(g)).toBeGreaterThanOrEqual(beforeW + WEEKLY_MISSION_DIAMONDS);

    // Misi bulanan
    g.missions.monthly = { period: '2026-01', kind: 'care_actions', goal: 1, baseline: 0, cash: 500_000, xp: 5, claimed: false };
    const beforeM = diamondsOf(g);
    expect(applyCommand(g, { type: 'claim_monthly_mission' }).ok).toBe(true);
    expect(diamondsOf(g)).toBeGreaterThanOrEqual(beforeM + MONTHLY_MISSION_DIAMONDS);
  });

  it('Toko Berlian: tukar uang, percepat tukang, iklan VIP, perawatan total, dan slot tukang permanen', () => {
    const g = game();
    g.diamonds = 0;
    expect(applyCommand(g, { type: 'redeem_diamond', itemId: 'cash_small' })).toMatchObject({ ok: false, error: 'err.no_diamonds' });

    g.diamonds = 100;
    const cash0 = g.finance.cash;
    expect(applyCommand(g, { type: 'redeem_diamond', itemId: 'cash_small' }).ok).toBe(true);
    expect(g.finance.cash).toBeGreaterThan(cash0);
    expect(diamondsOf(g)).toBe(95);

    // Percepat proyek tukang
    expect(applyCommand(g, { type: 'redeem_diamond', itemId: 'rush_projects' })).toMatchObject({ ok: false, error: 'err.no_projects' });
    g.progress.xp = 5000;
    g.finance.cash = 100_000_000;
    const roomsBefore = allRooms(g).length;
    expect(applyCommand(g, { type: 'add_room', floor: 1, bathroom: 'luar' }).ok).toBe(true);
    expect(g.projects.length).toBe(1);
    expect(applyCommand(g, { type: 'redeem_diamond', itemId: 'rush_projects' }).ok).toBe(true);
    expect(g.projects.length).toBe(0);
    expect(allRooms(g).length).toBe(roomsBefore + 1);

    // Iklan VIP instan mendatangkan calon penghuni berkualitas ke kamar kosong
    g.prospects = [];
    expect(applyCommand(g, { type: 'redeem_diamond', itemId: 'vip_prospects' }).ok).toBe(true);
    expect(g.prospects.length).toBeGreaterThanOrEqual(1);
    expect(g.prospects[0]!.source).toBe('vip_berlian');

    // Perawatan total + reputasi
    for (const r of allRooms(g)) { r.cleanliness = 40; r.condition = 50; }
    const rep0 = g.reputation;
    expect(applyCommand(g, { type: 'redeem_diamond', itemId: 'sparkle_kost' }).ok).toBe(true);
    expect(allRooms(g).every((r) => r.cleanliness === 100 && r.condition === 100)).toBe(true);
    expect(g.reputation).toBeGreaterThanOrEqual(Math.min(100, rep0 + 5));

    // Slot tukang permanen (maks 2×)
    const cap0 = builderCapacity(g);
    for (let i = 1; i <= MAX_EXTRA_BUILDER_SLOTS; i++) {
      expect(applyCommand(g, { type: 'redeem_diamond', itemId: 'builder_slot' }).ok).toBe(true);
      expect(builderCapacity(g)).toBe(cap0 + i);
    }
    expect(applyCommand(g, { type: 'redeem_diamond', itemId: 'builder_slot' })).toMatchObject({ ok: false, error: 'err.maxed' });
  });

  it('antrean calon penghuni lebih longgar (maks 4) dan calon datang lebih lancar', () => {
    expect(MAX_PROSPECTS).toBe(4);
    const g = game();
    for (let d = 0; d < 10 && g.prospects.length === 0; d++) advanceDay(g);
    expect(g.prospects.length).toBeGreaterThan(0);
  });
});
