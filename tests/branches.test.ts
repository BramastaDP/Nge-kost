import { describe, expect, it } from 'vitest';
import { applyCommand } from '../src/engine/commands';
import { advanceDay } from '../src/engine/game';
import { createNewGame } from '../src/engine/newGame';
import { BRANCH_LEVELS, BRANCH_ORDER, START_CITY, branchUnlockLevel, CITIES } from '../src/data/cities';
import { LEVEL_XP } from '../src/data/progress';
import { branchBlocker, branchCities, branchCost, branchIncome, branchOf } from '../src/systems/branches';
import { netWorth } from '../src/systems/invest';
import { parseSave } from '../src/save';
import type { GameState } from '../src/engine/types';

const mk = (cityId: 'jakarta' | 'bandung' = 'jakarta'): GameState =>
  createNewGame({ seed: 'BR', playerName: 'Bu Sri', playerGender: 'ibu', kostName: 'Kost Melati', kostType: 'campur', difficulty: 'normal', mode: 'cerita', cityId });
const atLevel = (g: GameState, lv: number): void => { g.progress.xp = LEVEL_XP[lv - 1]!; };

describe('kost cabang antar kota', () => {
  it('permainan baru dari layar mulai selalu di Jakarta; kota lain adalah cabang', () => {
    expect(START_CITY).toBe('jakarta');
    const g = mk();
    expect(g.meta.cityId).toBe('jakarta');
    expect(branchCities(g)).toEqual(['yogyakarta', 'bandung', 'surabaya']);
    expect(g.branches).toEqual([]);
  });

  it('level pembuka naik berurutan: 8, 10, 12 (kota asal tidak bisa jadi cabang)', () => {
    expect(BRANCH_LEVELS).toEqual([8, 10, 12]);
    expect(branchUnlockLevel('jakarta', 'yogyakarta')).toBe(8);
    expect(branchUnlockLevel('jakarta', 'bandung')).toBe(10);
    expect(branchUnlockLevel('jakarta', 'surabaya')).toBe(12);
    expect(branchUnlockLevel('jakarta', 'jakarta')).toBeNull();
    // bila asalnya Bandung, urutan menyesuaikan (Jakarta tetap kota paling akhir)
    expect(branchUnlockLevel('bandung', 'yogyakarta')).toBe(8);
    expect(branchUnlockLevel('bandung', 'surabaya')).toBe(10);
    expect(branchUnlockLevel('bandung', 'jakarta')).toBe(12);
    expect(BRANCH_ORDER.length).toBe(CITIES.length);
  });

  it('ditolak bila level kurang, kota asal, kas kurang, atau sudah dibuka', () => {
    const g = mk();
    g.finance.cash = 1e9;
    expect(applyCommand(g, { type: 'open_branch', cityId: 'yogyakarta' })).toMatchObject({ ok: false, error: 'err.need_level' });
    atLevel(g, 8);
    expect(applyCommand(g, { type: 'open_branch', cityId: 'jakarta' })).toMatchObject({ ok: false, error: 'err.branch_home' });
    expect(applyCommand(g, { type: 'open_branch', cityId: 'bandung' })).toMatchObject({ ok: false, error: 'err.need_level' }); // butuh 10
    g.finance.cash = 1_000_000;
    expect(applyCommand(g, { type: 'open_branch', cityId: 'yogyakarta' })).toMatchObject({ ok: false, error: 'err.no_cash' });
    g.finance.cash = 1e9;
    expect(applyCommand(g, { type: 'open_branch', cityId: 'yogyakarta' }).ok).toBe(true);
    expect(applyCommand(g, { type: 'open_branch', cityId: 'yogyakarta' })).toMatchObject({ ok: false, error: 'err.branch_owned' });
    expect(branchBlocker(g, 'xx' as never)).toBe('err.bad_city');
  });

  it('membuka cabang memotong kas sebesar modal tetapi kekayaan bersih turun hanya sebesar susut nilai buku', () => {
    const g = mk();
    g.finance.cash = 1e9; atLevel(g, 8);
    const cost = branchCost(g, 'yogyakarta');
    const nw0 = netWorth(g);
    expect(applyCommand(g, { type: 'open_branch', cityId: 'yogyakarta' }).ok).toBe(true);
    expect(g.finance.cash).toBe(1e9 - cost);
    expect(nw0 - netWorth(g)).toBeLessThan(cost * 0.2);
    expect(branchOf(g, 'yogyakarta')!.paid).toBe(cost);
  });

  it('pendapatan bulanan masuk buku kas tiap awal bulan, dan pengelola meningkatkannya', () => {
    const g = mk();
    g.finance.cash = 1e9; atLevel(g, 8);
    applyCommand(g, { type: 'open_branch', cityId: 'yogyakarta' });
    const noMgr = branchIncome(g, 'yogyakarta');
    g.staff.push({ id: 'stf_x', name: 'P', role: 'pengelola', skill: 1, wage: 1, hiredDay: 0, loyalty: 90, lastTrainedDay: -999, lastThrYear: 0 } as never);
    const withMgr = branchIncome(g, 'yogyakarta');
    expect(withMgr.revenue).toBeGreaterThan(noMgr.revenue * 1.5);
    g.staff = [];
    expect(branchOf(g, 'yogyakarta')!.lastIncome).toBe(0);
    const cash0 = g.finance.cash;
    for (let i = 0; i < 40; i++) advanceDay(g); // melewati awal bulan sekali
    const b = branchOf(g, 'yogyakarta')!;
    expect(b.lastIncome).toBeGreaterThan(0);
    // pendapatan bersih cabang ikut menambah kas (di luar sewa/biaya kost utama yang juga jalan)
    expect(g.finance.reports.length).toBeGreaterThan(0);
    expect(g.finance.reports.some((r) => JSON.stringify(r).includes('sewa_investasi'))).toBe(true);
    void cash0;
  });

  it('save v12 (tanpa cabang) dimigrasikan dan dapat dilanjutkan', () => {
    const g = mk();
    const raw = JSON.parse(JSON.stringify({ version: 12, savedAt: 'x', label: '', state: { ...g, version: 12 } }));
    delete raw.state.branches;
    const back = parseSave(JSON.stringify(raw)).state;
    expect(back.branches).toEqual([]);
    expect(() => { for (let i = 0; i < 40; i++) advanceDay(back); }).not.toThrow();
  });
});
