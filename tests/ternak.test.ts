import { describe, expect, it } from 'vitest';
import { DEFAULT_UPGRADES, GOODS, LEVELS, PROCESSORS } from '../src/ternak/catalog';
import {
  buyAnimal, collectDrop, createLevelState, interactProcessor, refillWell, sellAllWarehouse, stepFarm, tapPest, warehouseUsed, waterAt,
} from '../src/ternak/engine';
import { buyUpgrade, freshSave, recordLevelWin } from '../src/ternak/save';

describe('Nge-Ternak (Farm Frenzy Nusantara)', () => {
  it('15 level kampanye valid, seimbang, dan hadiah bintang menurun dari Emas → Perak → Perunggu', () => {
    expect(LEVELS.length).toBe(15);
    for (let i = 0; i < LEVELS.length; i++) {
      const lv = LEVELS[i]!;
      expect(lv.id).toBe(i + 1);
      expect(lv.goals.length).toBeGreaterThan(0);
      expect(lv.goldSec).toBeLessThan(lv.silverSec);
      expect(lv.starsGold).toBeGreaterThan(lv.starsSilver);
      expect(lv.starsSilver).toBeGreaterThan(lv.starsBronze);
      for (const g of lv.goals) {
        expect(g.target).toBeGreaterThan(0);
        if (g.kind === 'good') expect(GOODS[g.good!]).toBeDefined();
      }
    }
  });

  it('core loop Level 1: siram rumput, isi sumur, ayam bertelur, pungut 4 telur → menang Medali Emas', () => {
    const st = createLevelState(1);
    expect(st.animals.length).toBe(2);
    expect(waterAt(st, 40, 50)).toBe(true);
    expect(st.water).toBe(st.maxWater - 1);
    expect(refillWell(st)).toBe(true);
    expect(st.water).toBe(st.maxWater);

    // Jalankan simulasi sampai ayam bertelur dan kita pungut 4 telur
    for (let tick = 0; tick < 500 && st.status === 'playing'; tick++) {
      stepFarm(st, 0.1);
      if (st.grass.length < 3 && st.water >= 1) waterAt(st, 50, 50);
      for (const d of [...st.drops]) collectDrop(st, d.id);
    }
    expect(st.status).toBe('won');
    expect(st.medal).toBe('gold');
    expect(st.starsEarned).toBe(LEVELS[0]!.starsGold);
  });

  it('hama Musang muncul sesuai jadwal, 4× tap mengurung, tap ke-5 menyimpan ke gudang untuk dijual', () => {
    const st = createLevelState(3);
    // Maju sampai melewati detik ke-18 saat musang pertama datang
    for (let i = 0; i < 190; i++) stepFarm(st, 0.1);
    expect(st.pests.length).toBe(1);
    const pestId = st.pests[0]!.id;
    for (let k = 0; k < 4; k++) expect(tapPest(st, pestId)).toBe(true);
    expect(st.pests[0]!.caged).toBe(true);
    expect(tapPest(st, pestId)).toBe(true);
    expect(st.pests.length).toBe(0);
    expect(st.warehouse.musang_kurung).toBe(1);
    expect(st.pestsCaught).toBe(1);
  });

  it('pabrik Telur Asin mengolah telur menjadi telur_asin dan kendaraan pasar menjualnya jadi koin', () => {
    const st = createLevelState(4);
    st.warehouse.telur = 2;
    expect(interactProcessor(st, 'pengasin')).toBe(true); // bangun pabrik
    expect(st.processors.pengasin.built).toBe(true);
    expect(interactProcessor(st, 'pengasin')).toBe(true); // masukkan 1 telur
    expect(st.warehouse.telur).toBe(1);

    // Jalankan sampai selesai diproses
    const dur = PROCESSORS.pengasin.duration;
    for (let i = 0; i < Math.ceil((dur + 1) / 0.1); i++) stepFarm(st, 0.1);
    expect(st.warehouse.telur_asin).toBe(1);

    const coinsBefore = st.coins;
    expect(sellAllWarehouse(st)).toBe(true);
    expect(st.truck.status).toBe('going');
    expect(warehouseUsed(st)).toBe(0);

    // Jalankan sampai truk pergi dan pulang membawa koin
    for (let i = 0; i < 200 && st.truck.status !== 'idle'; i++) stepFarm(st, 0.1);
    expect(st.truck.status).toBe('idle');
    expect(st.coins).toBeGreaterThan(coinsBefore);
  });

  it('Kucing Oren & Anjing Penjaga bekerja otomatis saat sudah di-upgrade', () => {
    const st = createLevelState(3, { ...DEFAULT_UPGRADES, kucing: 1, anjing: 1 });
    expect(st.helpers.length).toBe(2);
    st.drops.push({ id: 999, good: 'telur', x: 35, y: 70, age: 0, maxAge: 16 });
    for (let i = 0; i < 120; i++) stepFarm(st, 0.1);
    expect(st.collectedTotals.telur ?? 0).toBeGreaterThanOrEqual(1);
  });

  it('save mencatat kemenangan, membuka level baru, dan pembelian upgrade mengurangi bintang', () => {
    let sv = freshSave();
    const res = recordLevelWin(sv, 1, 'gold', 38, 40, 200, 0);
    sv = res.next;
    expect(sv.highestUnlocked).toBe(2);
    expect(sv.stars).toBe(40);
    expect(sv.records[1]?.medal).toBe('gold');

    const up = buyUpgrade(sv, 'sumur'); // biaya 35 bintang
    expect(up).not.toBeNull();
    expect(up!.upgrades.sumur).toBe(2);
    expect(up!.stars).toBe(5);
    expect(buyUpgrade(up!, 'kucing')).toBeNull(); // bintang tidak cukup

    // Beli hewan pada level 1
    const st = createLevelState(1, up!.upgrades);
    expect(buyAnimal(st, 'ayam')).toBe(true);
    expect(st.animals.length).toBe(3);
  });

  it('efek visual (percikan air, animasi sumur, item terbang, banner hama, koin truk) muncul dan bersih otomatis', () => {
    const st = createLevelState(3);
    expect(waterAt(st, 45, 55)).toBe(true);
    expect(st.splashes.length).toBe(1);

    expect(refillWell(st)).toBe(true);
    expect(st.wellAnim).toBeGreaterThan(0);

    st.drops.push({ id: 777, good: 'telur', x: 40, y: 50, age: 0, maxAge: 16 });
    expect(collectDrop(st, 777)).toBe(true);
    expect(st.flyers.length).toBe(1);

    // Maju 1 detik: percikan air, animasi sumur, dan item terbang harus sudah hilang bersih
    for (let i = 0; i < 12; i++) stepFarm(st, 0.1);
    expect(st.splashes.length).toBe(0);
    expect(st.wellAnim).toBe(0);
    expect(st.flyers.length).toBe(0);

    // Jual barang di gudang → truk pulang memicu coinBurst
    expect(sellAllWarehouse(st)).toBe(true);
    for (let i = 0; i < 200 && st.truck.status !== 'idle'; i++) stepFarm(st, 0.1);
    expect(st.coinBurst).toBeGreaterThan(0);

    // Maju sampai gelombang musang muncul → pestBanner aktif
    while (st.elapsed < 18.5) stepFarm(st, 0.1);
    expect(st.pestBanner).not.toBeNull();
    expect(st.pestBanner!.kind).toBe('musang');
  });
});
