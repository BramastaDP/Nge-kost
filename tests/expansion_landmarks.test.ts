import { describe, expect, it } from 'vitest';
import { createNewGame } from '../src/engine/newGame';
import { applyCommand } from '../src/engine/commands';
import { advanceDay } from '../src/engine/game';
import { CITY_PROJECTS, hasLandmark, landmarkMultipliers } from '../src/systems/expansion';
import { assetBreakdown, buildingIncome, businessStock, holdingOf, lotLevelOf, lotSatisfactionBonus, netWorth, totalAssets } from '../src/systems/invest';
import { allAutomationOn, restockEverythingCost } from '../src/systems/automation';
import { warungStock } from '../src/systems/warung';
import { validateSanity } from '../src/online/validator';
import { BUILDINGS, buildGrid } from '../src/data/world';
import { cityThemeOf } from '../src/data/cityThemes';
import { worldLabels } from '../src/ui/world/labels';
import { doorTile, findPath } from '../src/ui/world/pathfind';
import { kostDoor, tripBlocked } from '../src/ui/world/trips';

describe('proyek landmark kota, usaha kavling, tema kota & validator', () => {
  it('akuisisi Bioskop membutuhkan level & kas yang cukup, lalu menaikkan reputasi dan pendapatan bulanan', () => {
    const g = createNewGame({ seed: 'lm-1', playerName: 'Budi', playerGender: 'bapak', kostName: 'Kost Melati', kostType: 'campur' });
    // Level masih 1 → ditolak
    expect(applyCommand(g, { type: 'acquire_landmark', id: 'bioskop' }).ok).toBe(false);

    // Naikkan level ke >= 10 tapi kas belum cukup → ditolak
    g.progress.xp = 3000;
    expect(applyCommand(g, { type: 'acquire_landmark', id: 'bioskop' }).ok).toBe(false);

    // Beri kas cukup → berhasil
    g.finance.cash = CITY_PROJECTS.bioskop.cost + 5_000_000;
    const repBefore = g.reputation;
    const res = applyCommand(g, { type: 'acquire_landmark', id: 'bioskop' });
    expect(res.ok).toBe(true);
    expect(hasLandmark(g, 'bioskop')).toBe(true);
    expect(g.reputation).toBeGreaterThan(repBefore);
    expect(landmarkMultipliers(g).prospectMult).toBeCloseTo(CITY_PROJECTS.bioskop.prospectMult);

    // Tidak bisa diakuisisi dua kali
    expect(applyCommand(g, { type: 'acquire_landmark', id: 'bioskop' }).ok).toBe(false);

    // Lewati ganti bulan → masuk pendapatan pasif landmark_bioskop
    for (let i = 0; i < 35; i++) advanceDay(g);
    expect(g.finance.ledger.some((e) => e.category === 'sewa_investasi' && e.note === 'landmark_bioskop')).toBe(true);
  });

  it('pejalan kaki dapat melintasi jembatan menuju Tebet & SCBD namun air kanal tetap terblokir', () => {
    const grid = buildGrid();
    const blocked = tripBlocked();
    const door = kostDoor({ x: 11, y: 9, w: 3, d: 2 });

    const tebetMarket = BUILDINGS.find((b) => b.id === 'shop_tebet')!;
    const scbdMall = BUILDINGS.find((b) => b.id === 'mall2')!;

    const toTebet = findPath(grid, blocked, door, doorTile(grid, blocked, tebetMarket)!);
    const toScbd = findPath(grid, blocked, door, doorTile(grid, blocked, scbdMall)!);
    const intoWater = findPath(grid, blocked, door, [12, 28]);

    expect(toTebet).not.toBeNull();
    expect(toScbd).not.toBeNull();
    expect(intoWater).toBeNull();
  });

  it('usaha kavling baru (laundry/minimarket/kafe) bisa dibangun, di-upgrade Lv 1→3, dan menaikkan kepuasan + pendapatan', () => {
    const g = createNewGame({ seed: 'lot-biz', playerName: 'Siti', playerGender: 'ibu', kostName: 'Kost Mawar', kostType: 'campur' });
    g.progress.xp = 1000; // buka investasi
    g.reputation = 75;
    g.finance.cash = 500_000_000;

    expect(applyCommand(g, { type: 'buy_lot', lotId: 'lot_c1' }).ok).toBe(true);
    expect(applyCommand(g, { type: 'build_on_lot', lotId: 'lot_c1', kind: 'kafe' }).ok).toBe(true);

    const h = holdingOf(g, 'lot_c1')!;
    expect(lotLevelOf(h)).toBe(1);
    const inc1 = buildingIncome(g, 'kafe', 0, 1).revenue;
    expect(lotSatisfactionBonus(g)).toBeGreaterThanOrEqual(5);

    expect(applyCommand(g, { type: 'upgrade_lot', lotId: 'lot_c1' }).ok).toBe(true);
    expect(lotLevelOf(h)).toBe(2);
    expect(buildingIncome(g, 'kafe', 0, 2).revenue).toBeGreaterThan(inc1);

    expect(applyCommand(g, { type: 'upgrade_lot', lotId: 'lot_c1' }).ok).toBe(true);
    expect(lotLevelOf(h)).toBe(3);
    // Mentok Lv 3
    expect(applyCommand(g, { type: 'upgrade_lot', lotId: 'lot_c1' }).ok).toBe(false);
  });

  it('tema peta adaptif menyesuaikan label jalan dan landmark sesuai kota pilihan', () => {
    const gBdg = createNewGame({ seed: 'bdg', cityId: 'bandung', playerName: 'Asep', playerGender: 'bapak', kostName: 'Kost Dago', kostType: 'campur' });
    const labelsBdg = worldLabels(gBdg, false);
    expect(labelsBdg.some((l) => l.text === 'SIMPANG DAGO')).toBe(true);
    expect(labelsBdg.some((l) => l.text === 'Tugu Gedung Sate')).toBe(true);
    expect(cityThemeOf('yogyakarta').landmarks.sudirman).toBe('JL. MALIOBORO');
    expect(cityThemeOf('surabaya').landmarks.ecopark).toBe('TAMAN BUNGKUL');
  });

  it('validator leaderboard menerima kost penuh 25 kamar (5 lantai × 5 kamar)', () => {
    const res = validateSanity({
      category: 'net_worth',
      scopeKey: 'all',
      score: 450_000_000,
      kostName: 'Kost Sultan',
      cityId: 'jakarta',
      seed: 'SULTAN-1',
      elapsedDays: 200,
      level: 14,
      reputation: 92,
      roomsCount: 25,
    });
    expect(res.ok).toBe(true);
  });

  it('rincian total aset menghitung kost utama, kavling, cabang, & landmark tanpa hitung ganda dan menentukan skor Paling Kaya', () => {
    const g = createNewGame({ seed: 'ASET-1', cityId: 'jakarta', playerName: 'Budi', playerGender: 'bapak', kostName: 'Kost Aset', kostType: 'campur' });
    const ab0 = assetBreakdown(g);
    expect(ab0.kostProperty).toBeGreaterThan(10_000_000);
    expect(ab0.totalAssets).toBe(totalAssets(g));
    expect(ab0.netWorth).toBe(netWorth(g));
    expect(ab0.netWorth).toBe(ab0.cash + ab0.totalAssets - ab0.debt);

    g.progress.xp = 6000;
    g.reputation = 85;
    g.finance.cash = 600_000_000;
    expect(applyCommand(g, { type: 'buy_lot', lotId: 'lot_c1' }).ok).toBe(true);
    expect(applyCommand(g, { type: 'build_on_lot', lotId: 'lot_c1', kind: 'kafe' }).ok).toBe(true);
    expect(applyCommand(g, { type: 'acquire_landmark', id: 'bioskop' }).ok).toBe(true);
    const ab1 = assetBreakdown(g);
    expect(ab1.lots).toBeGreaterThan(0);
    expect(ab1.landmarks).toBeGreaterThan(0);
    expect(ab1.totalAssets).toBe(ab1.kostProperty + ab1.lots + ab1.branches + ab1.landmarks);
    expect(ab1.netWorth).toBe(ab1.cash + ab1.totalAssets - ab1.debt);
  });

  it('auto isi ulang stok, auto restok warung, auto usaha kavling, auto rawat/tagih, & restok semua bekerja akurat', () => {
    const g = createNewGame({ seed: 'AUTO-1', cityId: 'jakarta', playerName: 'Budi', playerGender: 'bapak', kostName: 'Kost Auto', kostType: 'campur' });
    g.progress.xp = 2000;
    g.reputation = 80;
    g.finance.cash = 500_000_000;

    // Bangun warung & 1 usaha kavling (minimarket)
    expect(applyCommand(g, { type: 'build_warung' }).ok).toBe(true);
    expect(applyCommand(g, { type: 'buy_lot', lotId: 'lot_c1' }).ok).toBe(true);
    expect(applyCommand(g, { type: 'build_on_lot', lotId: 'lot_c1', kind: 'minimarket' }).ok).toBe(true);

    // Turunkan semua stok secara manual lalu uji 1-tap restock_everything
    g.supplies.token = 40;
    g.warung.stock = 50;
    const h = holdingOf(g, 'lot_c1')!;
    h.stock = 50;
    expect(restockEverythingCost(g)).toBeGreaterThan(0);
    expect(applyCommand(g, { type: 'restock_everything' }).ok).toBe(true);
    expect(g.supplies.token).toBe(100);
    expect(warungStock(g)).toBe(100);
    expect(businessStock(h)).toBe(100);

    // Aktifkan semua otomasi sekaligus
    expect(applyCommand(g, { type: 'set_automation', key: 'all', on: true }).ok).toBe(true);
    expect(allAutomationOn(g)).toBe(true);

    // Paksa semua stok tipis + kamar kotor + tagihan jatuh tempo → advanceDay langsung memulihkan otomatis
    g.supplies.token = 20;
    g.warung.stock = 25;
    h.stock = 25;
    g.properties[0]!.rooms[0]!.cleanliness = 30;
    const ten = Object.values(g.tenants)[0]!;
    ten.cash = 5_000_000;
    g.invoices.push({
      id: 'inv_auto',
      tenantId: ten.id,
      roomId: ten.roomId!,
      period: '2026-01',
      amount: 600_000,
      paid: 0,
      due: { ...g.clock.date },
      payOn: { y: 2030, m: 1, d: 1 },
      status: 'open',
      notified: false,
    });

    advanceDay(g);
    expect(g.supplies.token).toBe(100);
    expect(warungStock(g)).toBe(100);
    expect(businessStock(h)).toBe(100);
    expect(g.properties[0]!.rooms[0]!.cleanliness).toBeGreaterThanOrEqual(80);
    expect(g.invoices.find((i) => i.id === 'inv_auto')!.status).toBe('paid');
  });
});
