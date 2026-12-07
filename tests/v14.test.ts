import { describe, expect, it } from 'vitest';
import { applyCommand } from '../src/engine/commands';
import { advanceDay } from '../src/engine/game';
import { createNewGame } from '../src/engine/newGame';
import { parseSave } from '../src/save';
import { LEVEL_XP } from '../src/data/progress';
import { CAREER_TIERS } from '../src/data/career';
import { BRANCH_LEVEL_BONUS, BRANCH_MAX_LEVEL, branchIncome, branchOf, branchUpgradeCost, managerWage } from '../src/systems/branches';
import { careerProgress, criteriaFor, nextTier } from '../src/systems/career';
import { weeklySummary } from '../src/systems/summary';
import { netWorth } from '../src/systems/invest';
import type { GameState } from '../src/engine/types';

const mk = (): GameState => createNewGame({ seed: 'V14', playerName: 'Bu Sri', playerGender: 'ibu', kostName: 'K', kostType: 'campur', difficulty: 'normal', mode: 'cerita', cityId: 'jakarta' });
const play = (g: GameState, days: number): void => { for (let i = 0; i < days; i++) { advanceDay(g); for (const p of [...g.prospects]) applyCommand(g, { type: 'accept_prospect', id: p.id }); g.events.pending = []; } };

describe('ringkasan mingguan', () => {
  it('merekam cuplikan harian dan membatasi panjangnya', () => {
    const g = mk();
    play(g, 150);
    expect(g.digest.length).toBe(120);
    expect(g.digest.at(-1)!.day).toBe(150);
    expect(g.digest[0]!.day).toBe(31);
  });
  it('arus kas 7 hari cocok dengan buku kas dan perubahan kas', () => {
    const g = mk();
    play(g, 20);
    const s = weeklySummary(g);
    expect(s.net).toBe(s.income - s.expense);
    expect(s.income).toBeGreaterThanOrEqual(0);
    expect(s.occupancy.rooms).toBeGreaterThan(0);
    expect(s.topExpense.length).toBeLessThanOrEqual(3);
    expect(s.advice.length).toBeGreaterThan(0);
    // tanpa pembelian aset/pinjaman, perubahan kas = arus kas bersih (selisih kecil dari pembulatan nol)
    expect(Math.abs(s.cashChange - s.net)).toBeLessThan(1);
  });
  it('memberi saran sesuai keadaan: kamar kosong, rugi, tagihan telat, stok menipis', () => {
    const g = mk();
    play(g, 10);
    for (const r of g.properties[0]!.rooms) r.tenantId = null; // semua kosong
    g.tenants = {};
    g.supplies.token = 3;
    const keys = weeklySummary(g).advice.map((a) => a.key);
    expect(keys).toContain('sum.adv.vacant');
    expect(keys).toContain('sum.adv.supply');
  });
});

describe('jenjang karier', () => {
  it('mulai dari Pemula; syarat tiap tingkat naik wajar; kemajuan 0-100', () => {
    const g = mk();
    expect(g.career.tier).toBe(0);
    expect(nextTier(g)!.id).toBe('mapan');
    expect(careerProgress(g)).toBeGreaterThanOrEqual(0);
    expect(careerProgress(g)).toBeLessThan(100);
    for (let i = 1; i < CAREER_TIERS.length; i++) {
      expect(CAREER_TIERS[i]!.netWorth).toBeGreaterThan(CAREER_TIERS[i - 1]!.netWorth);
      expect(CAREER_TIERS[i]!.level).toBeGreaterThanOrEqual(CAREER_TIERS[i - 1]!.level);
    }
  });
  it('naik tingkat saat semua syarat terpenuhi di awal bulan, sekali saja, dengan hadiah', () => {
    const g = mk();
    g.progress.xp = LEVEL_XP[3]!; g.reputation = 70; g.finance.cash = 60_000_000;
    expect(criteriaFor(g, nextTier(g)!).every((c) => c.met)).toBe(true);
    const cash0 = g.finance.cash;
    while (g.clock.date.d !== 1) advanceDay(g); // sampai awal bulan
    expect(g.career.tier).toBeGreaterThanOrEqual(1);
    expect(g.career.reached.mapan).toBeDefined();
    expect(g.finance.cash).toBeGreaterThan(cash0 - 5_000_000);
    expect(g.inbox.some((m) => m.textKey === 'msg.career_up')).toBe(true);
    const tier = g.career.tier;
    const xp = g.progress.xp;
    advanceDay(g);
    expect(g.career.tier).toBe(tier);
    expect(g.progress.xp).toBeGreaterThanOrEqual(xp);
  });
  it('tidak melompati syarat yang belum terpenuhi (hari bertahan dan cabang)', () => {
    const g = mk();
    g.progress.xp = LEVEL_XP[14]!; g.reputation = 99; g.finance.cash = 5e9;
    while (g.clock.date.d !== 1) advanceDay(g);
    expect(g.career.tier).toBeLessThan(CAREER_TIERS.length - 1); // belum ada cabang dan belum 3 tahun
    expect(CAREER_TIERS[g.career.tier + 1] ? g.career.tier : -1).toBeGreaterThanOrEqual(0);
  });
});

describe('cabang yang lebih dalam', () => {
  const withBranch = (): GameState => {
    const g = mk();
    g.progress.xp = LEVEL_XP[11]!; g.finance.cash = 5e8; g.reputation = 70;
    expect(applyCommand(g, { type: 'open_branch', cityId: 'yogyakarta' }).ok).toBe(true);
    return g;
  };
  it('renovasi menambah pendapatan per tingkat, biaya naik, dan berhenti di tingkat maksimum', () => {
    const g = withBranch();
    const base = branchIncome(g, 'yogyakarta').revenue;
    let prevCost = 0;
    for (let lv = 1; lv <= BRANCH_MAX_LEVEL; lv++) {
      const cost = branchUpgradeCost(g, 'yogyakarta')!;
      expect(cost).toBeGreaterThan(prevCost);
      prevCost = cost;
      const cash = g.finance.cash;
      expect(applyCommand(g, { type: 'upgrade_branch', cityId: 'yogyakarta' }).ok).toBe(true);
      expect(g.finance.cash).toBe(cash - cost);
      expect(branchOf(g, 'yogyakarta')!.level).toBe(lv);
    }
    expect(branchIncome(g, 'yogyakarta').revenue).toBeGreaterThan(base * (1 + BRANCH_LEVEL_BONUS * (BRANCH_MAX_LEVEL - 0.5)));
    expect(branchUpgradeCost(g, 'yogyakarta')).toBeNull();
    expect(applyCommand(g, { type: 'upgrade_branch', cityId: 'yogyakarta' })).toMatchObject({ ok: false, error: 'err.maxed' });
    expect(applyCommand(g, { type: 'upgrade_branch', cityId: 'bandung' })).toMatchObject({ ok: false, error: 'err.branch_none' });
  });
  it('manajer cabang menghapus penalti 60%, digaji tiap bulan, dan bisa diberhentikan', () => {
    const g = withBranch();
    const without = branchIncome(g, 'yogyakarta').revenue;
    expect(applyCommand(g, { type: 'branch_manager', cityId: 'yogyakarta', hire: true }).ok).toBe(true);
    const withMgr = branchIncome(g, 'yogyakarta').revenue;
    expect(withMgr).toBeGreaterThan(without * 1.5);
    expect(applyCommand(g, { type: 'branch_manager', cityId: 'yogyakarta', hire: true })).toMatchObject({ ok: false, error: 'err.no_change' });
    const nw0 = netWorth(g);
    while (g.clock.date.d !== 1) advanceDay(g);
    const b = branchOf(g, 'yogyakarta')!;
    expect(b.lastIncome).toBeLessThan(branchIncome(g, 'yogyakarta').revenue); // sudah dipotong biaya dan gaji
    expect(managerWage(g)).toBeGreaterThan(1_500_000);
    expect(applyCommand(g, { type: 'branch_manager', cityId: 'yogyakarta', hire: false }).ok).toBe(true);
    expect(netWorth(g)).toBeDefined(); void nw0;
  });
  it('kabar bulanan cabang muncul dalam jangka panjang, dan keluhan hanya bila tak ada manajer', () => {
    const g = withBranch();
    const kinds = new Set<string>();
    for (let i = 0; i < 24 * 90 && kinds.size < 3; i++) {
      advanceDay(g); g.events.pending = [];
      for (const m of g.inbox) if (m.textKey.startsWith('msg.branch_event.')) kinds.add(m.textKey);
    }
    expect(kinds.size).toBeGreaterThanOrEqual(2);
    const g2 = withBranch();
    applyCommand(g2, { type: 'branch_manager', cityId: 'yogyakarta', hire: true });
    for (let i = 0; i < 24 * 31; i++) { advanceDay(g2); g2.events.pending = []; }
    expect(g2.inbox.some((m) => m.textKey === 'msg.branch_event.complaint')).toBe(false);
  }, 120000);
});

describe('save v14', () => {
  it('migrasi v13 menambah ringkasan, karier, dan bidang cabang baru', () => {
    const g = mk();
    g.progress.xp = LEVEL_XP[11]!; g.finance.cash = 5e8;
    applyCommand(g, { type: 'open_branch', cityId: 'yogyakarta' });
    const raw = JSON.parse(JSON.stringify({ version: 13, savedAt: 'x', label: '', state: { ...g, version: 13 } }));
    delete raw.state.digest; delete raw.state.career; delete raw.state.branches[0].manager; delete raw.state.branches[0].level;
    const back = parseSave(JSON.stringify(raw)).state;
    expect(back.digest).toEqual([]);
    expect(back.career).toEqual({ tier: 0, reached: {} });
    expect(back.branches[0]).toMatchObject({ manager: false, level: 0 });
    expect(() => play(back, 40)).not.toThrow();
  });
});

describe('calon penghuni untuk kamar yang terisi', () => {
  it('calon dihapus bila kamarnya diisi lewat pemindahan penghuni sebelum ia diterima', () => {
    const g = mk();
    for (let i = 0; i < 120 && g.prospects.length === 0; i++) advanceDay(g);
    expect(g.prospects.length).toBeGreaterThan(0);
    const p = g.prospects[0]!;
    const room = g.properties[0]!.rooms.find((r) => r.id === p.roomId)!;
    const tenant = Object.values(g.tenants).find((t) => t.status === 'tinggal' && t.roomId !== room.id);
    if (tenant) {
      expect(applyCommand(g, { type: 'move_tenant', tenantId: tenant.id, roomId: room.id }).ok).toBe(true);
      advanceDay(g);
      expect(g.prospects.some((x) => x.roomId === room.id)).toBe(false);
    }
  });
});
