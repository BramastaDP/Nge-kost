import { describe, expect, it } from 'vitest';
import { applyCommand } from '../src/engine/commands';
import { createNewGame } from '../src/engine/newGame';
import { LEVEL_XP } from '../src/data/progress';
import { t } from '../src/i18n';
import { branchBookValue } from '../src/systems/branches';
import { detailedAssets, monthlyCashflowForecast, splitReportExpenses } from '../src/systems/cashflow';
import { buildReport } from '../src/systems/finance';
import { assetBreakdown, netWorth } from '../src/systems/invest';
import { periodOf } from '../src/engine/calendar';
import type { GameState } from '../src/engine/types';

const mk = (): GameState =>
  createNewGame({
    seed: 'FIN',
    playerName: 'Bu Sri',
    playerGender: 'ibu',
    kostName: 'Kost Melati',
    kostType: 'campur',
    difficulty: 'normal',
    mode: 'cerita',
    cityId: 'jakarta',
  });

const atLevel = (g: GameState, lv: number): void => {
  g.progress.xp = LEVEL_XP[lv - 1]!;
};

describe('rincian arus kas & aset', () => {
  it('proyeksi arus kas mencakup semua sumber pemasukan dan pengeluaran rutin tanpa tercampur capex 1x', () => {
    const g = mk();
    g.finance.cash = 1_000_000_000;
    g.reputation = 90;
    atLevel(g, 12);

    const f0 = monthlyCashflowForecast(g);
    expect(f0.income.some((x) => x.id === 'sewa')).toBe(true);
    expect(f0.expense.some((x) => x.id === 'listrik')).toBe(true);
    expect(f0.expense.some((x) => x.id === 'air')).toBe(true);

    // Bangun warung, beli kavling + laundry, buka cabang + manajer, akuisisi bioskop, ambil pinjaman
    expect(applyCommand(g, { type: 'build_warung' }).ok).toBe(true);
    expect(applyCommand(g, { type: 'buy_lot', lotId: 'lot_belakang' }).ok).toBe(true);
    expect(applyCommand(g, { type: 'build_on_lot', lotId: 'lot_belakang', kind: 'laundry' }).ok).toBe(true);
    expect(applyCommand(g, { type: 'open_branch', cityId: 'yogyakarta' }).ok).toBe(true);
    expect(applyCommand(g, { type: 'branch_manager', cityId: 'yogyakarta', hire: true }).ok).toBe(true);
    expect(applyCommand(g, { type: 'acquire_landmark', id: 'bioskop' }).ok).toBe(true);
    expect(applyCommand(g, { type: 'take_loan', kind: 'koperasi', amount: 5_000_000, months: 6 }).ok).toBe(true);

    const f1 = monthlyCashflowForecast(g);
    expect(f1.income.map((x) => x.id)).toEqual(
      expect.arrayContaining(['sewa', 'warung', 'sewa_kavling', 'sewa_cabang', 'sewa_landmark']),
    );
    expect(f1.expense.map((x) => x.id)).toEqual(
      expect.arrayContaining(['listrik', 'air', 'gaji', 'bahan_warung', 'biaya_investasi', 'cicilan']),
    );
    expect(f1.totalIncome).toBeGreaterThan(f0.totalIncome);
    expect(f1.net).toBe(f1.totalIncome - f1.totalExpense);

    // Belanja modal 1x (tambah lantai & dekorasi) TIDAK boleh meledakkan estimasi pengeluaran rutin bulanan
    const expBeforeFloor = f1.totalExpense;
    expect(applyCommand(g, { type: 'add_floor' }).ok).toBe(true);
    const f2 = monthlyCashflowForecast(g);
    expect(f2.totalExpense).toBe(expBeforeFloor);
  });

  it('splitReportExpenses memisahkan biaya operasional, belanja modal (capex), dan deposit kembali', () => {
    const g = mk();
    g.finance.cash = 500_000_000;
    atLevel(g, 8);
    expect(applyCommand(g, { type: 'build_warung' }).ok).toBe(true);
    expect(applyCommand(g, { type: 'add_floor' }).ok).toBe(true);
    expect(applyCommand(g, { type: 'start_campaign', channel: 'spanduk' }).ok).toBe(true);

    const rep = buildReport(g, periodOf(g.clock.date));
    const sp = splitReportExpenses(rep.expense);
    expect(sp.capexTotal).toBeGreaterThan(0);
    expect(sp.operationalTotal).toBeGreaterThan(0);
    expect(sp.operationalTotal + sp.capexTotal + sp.nonOpTotal).toBe(rep.totalExpense);
  });

  it('upgrade cabang menaikkan nilai buku aset cabang sehingga kekayaan bersih tidak anjlok 100%', () => {
    const g = mk();
    g.finance.cash = 1_000_000_000;
    atLevel(g, 10);
    expect(applyCommand(g, { type: 'open_branch', cityId: 'yogyakarta' }).ok).toBe(true);
    const v0 = branchBookValue(g, 'yogyakarta');
    const nw0 = netWorth(g);
    const cash0 = g.finance.cash;

    expect(applyCommand(g, { type: 'upgrade_branch', cityId: 'yogyakarta' }).ok).toBe(true);
    const spent = cash0 - g.finance.cash;
    const v1 = branchBookValue(g, 'yogyakarta');
    expect(v1).toBeGreaterThan(v0);
    // Penurunan netWorth hanya sebesar penyusutan nilai buku (~15%), bukan 100% dari biaya upgrade
    expect(nw0 - netWorth(g)).toBeLessThan(spent * 0.25);
  });

  it('detailedAssets selalu cocok persis dengan assetBreakdown', () => {
    const g = mk();
    g.finance.cash = 1_000_000_000;
    g.reputation = 90;
    atLevel(g, 12);
    applyCommand(g, { type: 'build_warung' });
    applyCommand(g, { type: 'buy_lot', lotId: 'lot_belakang' });
    applyCommand(g, { type: 'build_on_lot', lotId: 'lot_belakang', kind: 'minimarket' });
    applyCommand(g, { type: 'open_branch', cityId: 'yogyakarta' });
    applyCommand(g, { type: 'acquire_landmark', id: 'bioskop' });

    const ab = assetBreakdown(g);
    const det = detailedAssets(g);
    expect(det.summary).toEqual(ab);
    expect(det.kost.total).toBe(ab.kostProperty);
    expect(det.lots.reduce((a, l) => a + l.totalValue, 0)).toBe(ab.lots);
    expect(det.branches.reduce((a, b) => a + b.bookValue, 0)).toBe(ab.branches);
    expect(det.landmarks.reduce((a, l) => a + l.bookValue, 0)).toBe(ab.landmarks);
  });

  it('seluruh kategori arus kas baru tersedia di kamus i18n', () => {
    for (const k of ['cat.lainnya', 'cat.cicilan', 'cat.sewa_kavling', 'cat.sewa_cabang', 'cat.sewa_landmark']) {
      expect(t(k)).not.toBe(k);
    }
  });
});
