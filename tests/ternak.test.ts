import { describe, expect, it } from 'vitest';
import {
  ANIMALS, DEFAULT_UPGRADES, GOODS, LEVELS, PROCESSORS, PRODUCTION_CHAINS, TROPHIES,
} from '../src/ternak/catalog';
import {
  buyAnimal, collectDrop, createEndlessState, createLevelState, fulfillVipOrder, interactProcessor, refillWell,
  sellAllWarehouse, sellAnimal, stepFarm, tapPest, upgradeProcessor, warehouseUsed, waterAt,
} from '../src/ternak/engine';
import { buyUpgrade, freshSave, recordEndlessRun, recordLevelWin } from '../src/ternak/save';

describe('Nge-Ternak (Farm Frenzy Nusantara)', () => {
  it('15 level kampanye & 3 rantai produksi penuh 3 tahap valid dan seimbang', () => {
    expect(LEVELS.length).toBe(15);
    expect(PRODUCTION_CHAINS.length).toBe(3);
    for (const ch of PRODUCTION_CHAINS) {
      expect(ANIMALS[ch.animal].product).toBe(ch.rawGood);
      let prevGood = ch.rawGood;
      for (const step of ch.steps) {
        const p = PROCESSORS[step.processor];
        expect(p.input).toBe(prevGood);
        expect(p.output).toBe(step.output);
        expect(GOODS[step.output].price).toBeGreaterThan(GOODS[prevGood].price);
        prevGood = step.output;
      }
    }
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

    for (let tick = 0; tick < 500 && st.status === 'playing'; tick++) {
      stepFarm(st, 0.1);
      if (st.grass.length < 3 && st.water >= 1) waterAt(st, 50, 50);
      for (const d of [...st.drops]) collectDrop(st, d.id);
    }
    expect(st.status).toBe('won');
    expect(st.medal).toBe('gold');
    expect(st.starsEarned).toBe(LEVELS[0]!.starsGold);
  });

  it('rantai penuh Ayam 3 tahap: Telur → Pengasin (Telur Asin) → Dapur Bolu (Kue Bolu Lapis) + upgrade pabrik Lv 2 olah 2× sekaligus', () => {
    const st = createLevelState(6);
    st.coins = 2000;
    st.warehouse.telur = 4;
    expect(interactProcessor(st, 'pengasin')).toBe(true); // bangun Pengasin
    expect(upgradeProcessor(st, 'pengasin')).toBe(true);  // upgrade Lv 1 → Lv 2!
    expect(st.processors.pengasin.level).toBe(2);
    expect(st.factoriesUpgraded).toBe(1);

    // Sekali klik langsung memuat 2 telur sekaligus dan menghasilkan 2 telur_asin dalam 1 siklus!
    expect(interactProcessor(st, 'pengasin')).toBe(true);
    expect(st.warehouse.telur).toBe(2);
    for (let i = 0; i < 80; i++) stepFarm(st, 0.1);
    expect(st.warehouse.telur_asin).toBe(2);

    // Lanjut olah Telur Asin di Dapur Kue Bolu → Kue Bolu Lapis!
    expect(interactProcessor(st, 'toko_bolu')).toBe(true);
    expect(interactProcessor(st, 'toko_bolu')).toBe(true);
    for (let i = 0; i < 90; i++) stepFarm(st, 0.1);
    expect(st.warehouse.kue_bolu).toBe(1);
    expect(GOODS.kue_bolu.price).toBeGreaterThan(GOODS.telur_asin.price);
  });

  it('hama Musang muncul sesuai jadwal, 4× tap mengurung (+bonus Pawang), tap ke-5 menyimpan ke gudang', () => {
    const st = createLevelState(3);
    while (st.pests.length === 0 && st.elapsed < 25) stepFarm(st, 0.1);
    expect(st.pests.length).toBe(1);
    const pestId = st.pests[0]!.id;
    const coinsBeforeCage = st.coins;
    for (let k = 0; k < 4; k++) expect(tapPest(st, pestId)).toBe(true);
    expect(st.pests[0]!.caged).toBe(true);
    expect(st.coins).toBe(coinsBeforeCage + 40); // bonus Pawang!
    expect(tapPest(st, pestId)).toBe(true);
    expect(st.pests.length).toBe(0);
    expect(st.warehouse.musang_kurung).toBe(1);
    expect(st.pestsCaught).toBe(1);
  });

  it('pabrik Telur Asin mengolah telur menjadi telur_asin dan kendaraan pasar menjualnya jadi koin', () => {
    const st = createLevelState(4);
    st.warehouse.telur = 2;
    expect(interactProcessor(st, 'pengasin')).toBe(true);
    expect(st.processors.pengasin.built).toBe(true);
    expect(interactProcessor(st, 'pengasin')).toBe(true);
    expect(st.warehouse.telur).toBe(1);

    const dur = PROCESSORS.pengasin.duration;
    for (let i = 0; i < Math.ceil((dur + 1) / 0.1); i++) stepFarm(st, 0.1);
    expect(st.warehouse.telur_asin).toBe(1);

    const coinsBefore = st.coins;
    expect(sellAllWarehouse(st)).toBe(true);
    expect(st.truck.status).toBe('going');
    expect(warehouseUsed(st)).toBe(0);

    for (let i = 0; i < 200 && st.truck.status !== 'idle'; i++) stepFarm(st, 0.1);
    expect(st.truck.status).toBe('idle');
    expect(st.coins).toBeGreaterThan(coinsBefore);
  });

  it('combo panen, jual ternak darurat, dan Pesanan Kilat VIP bekerja dengan benar', () => {
    const st = createLevelState(3);
    st.drops.push({ id: 501, good: 'telur', x: 30, y: 40, age: 0, maxAge: 16 });
    st.drops.push({ id: 502, good: 'telur', x: 35, y: 42, age: 0, maxAge: 16 });
    const coins0 = st.coins;
    expect(collectDrop(st, 501)).toBe(true);
    expect(collectDrop(st, 502)).toBe(true);
    expect(st.combo).toBe(2);
    expect(st.coins).toBeGreaterThan(coins0); // bonus kombo

    // Jual ternak darurat mengembalikan 60% harga beli
    const animalId = st.animals[0]!.id;
    const coinsBeforeSell = st.coins;
    expect(sellAnimal(st, animalId)).toBe(true);
    expect(st.coins).toBe(coinsBeforeSell + Math.round(ANIMALS.ayam.cost * 0.6));

    // Pesanan Kilat VIP
    st.vipOrder = { id: 99, buyer: 'Pak RT', good: 'telur', qty: 2, reward: 120, timeLeft: 20, maxTime: 28 };
    const coinsBeforeVip = st.coins;
    expect(fulfillVipOrder(st)).toBe(true);
    expect(st.vipOrder).toBeNull();
    expect(st.coins).toBe(coinsBeforeVip + 120);
  });

  it('Kucing Oren & Anjing Penjaga bekerja otomatis saat sudah di-upgrade', () => {
    const st = createLevelState(3, { ...DEFAULT_UPGRADES, kucing: 1, anjing: 1 });
    expect(st.helpers.length).toBe(2);
    st.drops.push({ id: 999, good: 'telur', x: 35, y: 70, age: 0, maxAge: 16 });
    for (let i = 0; i < 120; i++) stepFarm(st, 0.1);
    expect(st.collectedTotals.telur ?? 0).toBeGreaterThanOrEqual(1);
  });

  it('save mencatat kemenangan, piala otomatis memberi bintang, Mode Endless menyimpan skor tertinggi, dan upgrade bekerja', () => {
    let sv = freshSave();
    const res = recordLevelWin(sv, 1, 'gold', 38, 40, 200, 0, { maxCombo: 5, animalsLost: 0 });
    sv = res.next;
    expect(sv.highestUnlocked).toBe(2);
    expect(res.unlockedTrophies).toContain('panen_pertama');
    expect(res.unlockedTrophies).toContain('kombo_kilat');
    expect(sv.stars).toBe(40 + TROPHIES.panen_pertama.rewardStars + TROPHIES.kombo_kilat.rewardStars);
    expect(sv.records[1]?.medal).toBe('gold');

    const up = buyUpgrade(sv, 'sumur'); // biaya 35 bintang
    expect(up).not.toBeNull();
    expect(up!.upgrades.sumur).toBe(2);

    // Mode Endless membuka seluruh 6 pabrik & menyimpan rekor + piala tahan_endless
    const endSt = createEndlessState(up!.upgrades);
    expect(endSt.mode).toBe('endless');
    for (let i = 0; i < 50; i++) stepFarm(endSt, 0.1);
    expect(endSt.score).toBeGreaterThan(0);

    const endRes = recordEndlessRun(up!, 3000, 180, 1500, 4);
    expect(endRes.isNewBest).toBe(true);
    expect(endRes.next.endlessBestScore).toBe(3000);
    expect(endRes.unlockedTrophies).toContain('tahan_endless');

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

    for (let i = 0; i < 12; i++) stepFarm(st, 0.1);
    expect(st.splashes.length).toBe(0);
    expect(st.wellAnim).toBe(0);
    expect(st.flyers.length).toBe(0);

    expect(sellAllWarehouse(st)).toBe(true);
    for (let i = 0; i < 200 && st.truck.status !== 'idle'; i++) stepFarm(st, 0.1);
    expect(st.coinBurst).toBeGreaterThan(0);

    while (st.elapsed < 18.5) stepFarm(st, 0.1);
    expect(st.pestBanner).not.toBeNull();
    expect(st.pestBanner!.kind).toBe('musang');
  });
});
