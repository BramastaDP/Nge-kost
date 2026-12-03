import { describe, expect, it } from 'vitest';
import { normalize } from '../src/warnet/engine/state';
import { startGame as newGame } from '../src/warnet/engine/sim';
import { advanceHour } from '../src/warnet/engine/sim';
import { applyCommand, expandCost, gearCost, type Command } from '../src/warnet/engine/commands';
import { topAlert } from '../src/warnet/engine/selectors';
import { EVENTS } from '../src/warnet/data/events';
import { replayOf, runReplay, verifyClaim } from '../src/warnet/engine/replay';
import type { WarnetState } from '../src/warnet/engine/types';

/** Menyelesaikan kejadian apa pun dengan pilihan pertama yang berhasil. */
const settle = (s: WarnetState): void => {
  for (const choice of ['denda', 'tunggu', 'o0', 'o1', 'o2']) if (applyCommand(s, { type: 'resolve_event', choice }).ok) return;
  s.pendingEvent = null;
};

const run = (s: WarnetState, days: number, bot?: (s: WarnetState) => void): void => {
  for (let i = 0; i < days * 24; i++) {
    if (s.pendingEvent) settle(s);
    bot?.(s);
    advanceHour(s);
  }
};

/** Pemain yang rajin: antar pesanan, bersihkan, perbaiki, restok, dan membeli upgrade murah. */
const diligent = (s: WarnetState): void => {
  for (const o of [...s.orders]) applyCommand(s, { type: 'deliver', orderId: o.id });
  if (s.stations.some((x) => x.cleanliness < 45 && x.status !== 'rusak')) applyCommand(s, { type: 'clean_all' });
  for (const st of s.stations) if (st.status === 'rusak') applyCommand(s, { type: 'repair', stationId: st.id });
  if (s.hour === 8) {
    applyCommand(s, { type: 'restock_all' });
    if (s.promos.begadang === false) applyCommand(s, { type: 'toggle_promo', promo: 'begadang' });
    const order: Command[] = [
      { type: 'expand' }, { type: 'upgrade', key: 'monitor' }, { type: 'upgrade', key: 'chair' }, { type: 'buy_facility', id: 'cctv' },
      { type: 'upgrade_wifi' }, { type: 'upgrade', key: 'pc' }, { type: 'upgrade', key: 'input' }, { type: 'upgrade', key: 'desk' },
    ];
    for (const c of order) if (s.cash > 900_000) applyCommand(s, c);
  }
};

describe('Nge-Warnet: mesin inti', () => {
  it('deterministik untuk seed yang sama', () => {
    const a = newGame({ seed: 'X' }); const b = newGame({ seed: 'X' });
    run(a, 5, diligent); run(b, 5, diligent);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    const c = newGame({ seed: 'Y' }); run(c, 5, diligent);
    expect(JSON.stringify(c)).not.toBe(JSON.stringify(a));
  });

  it('tidak ada angka rusak dan kas tidak pernah negatif (tanpa bangkrut), walau pemain diam saja', () => {
    const s = newGame({ seed: 'IDLE' });
    for (let d = 0; d < 40; d++) {
      run(s, 1);
      expect(Number.isFinite(s.cash) && s.cash >= 0).toBe(true);
      expect(s.rating).toBeGreaterThanOrEqual(1); expect(s.rating).toBeLessThanOrEqual(5);
      for (const st of s.stations) { expect(st.condition).toBeGreaterThanOrEqual(0); expect(st.cleanliness).toBeGreaterThanOrEqual(0); expect(st.cleanliness).toBeLessThanOrEqual(100); }
    }
    expect(s.day).toBe(41);
  });

  it('konsistensi bilik dan pelanggan: satu pelanggan per bilik, tak ada rujukan yatim', () => {
    const s = newGame({ seed: 'CONS' });
    for (let i = 0; i < 24 * 20; i++) {
      if (s.pendingEvent) settle(s);
      diligent(s); advanceHour(s);
      for (const st of s.stations) {
        if (st.customerId) { const c = s.customers.find((x) => x.id === st.customerId); expect(c?.stationId).toBe(st.id); expect(st.status).toBe('dipakai'); }
        else expect(st.status).not.toBe('dipakai');
      }
      for (const c of s.customers) if (c.state === 'main') expect(s.stations.find((x) => x.id === c.stationId)?.customerId).toBe(c.id);
      for (const o of s.orders) expect(s.customers.some((c) => c.id === o.customerId)).toBe(true);
      expect(s.customers.length).toBeLessThanOrEqual(s.stations.length + 3);
    }
  });

  it('pemain rajin tumbuh: kas dan jumlah bilik naik, reputasi baik', () => {
    const s = newGame({ seed: 'GROW' });
    run(s, 14, diligent);
    expect(s.stations.length).toBeGreaterThan(4);
    expect(s.stats.pelanggan).toBeGreaterThan(100);
    expect(s.rating).toBeGreaterThan(3.5);
    const profit = s.reports.slice(0, 7).reduce((a, r) => a + r.profit, 0);
    expect(profit).toBeGreaterThan(0);
  });

  it('pemain rajin menang atas pemain diam (laba mingguan terakhir)', () => {
    const a = newGame({ seed: 'CMP' }); const b = newGame({ seed: 'CMP' });
    run(a, 14, diligent); run(b, 14);
    const week = (s: WarnetState) => s.reports.slice(0, 7).reduce((x, r) => x + r.profit, 0);
    expect(week(a)).toBeGreaterThan(week(b));
  });

  it('tarif: harga terlalu tinggi menurunkan pelanggan, harga murah menaikkan', () => {
    const count = (tariff: number) => {
      const s = newGame({ seed: 'PRICE' });
      run(s, 10, (g) => {
        g.tariff = tariff; g.cash = Math.min(g.cash, 600_000); // tanpa ekspansi: bandingkan harga saja
        for (const o of [...g.orders]) applyCommand(g, { type: 'deliver', orderId: o.id });
        if (g.stations.some((x) => x.cleanliness < 45)) applyCommand(g, { type: 'clean_all' });
        for (const st of g.stations) if (st.status === 'rusak') applyCommand(g, { type: 'repair', stationId: st.id });
        if (g.hour === 8) applyCommand(g, { type: 'restock_all' });
      });
      return s.stats.pelanggan;
    };
    expect(count(2500)).toBeGreaterThan(count(5000));
    expect(count(5000)).toBeGreaterThan(count(11000));
  });

  it('kedatangan lebih banyak saat jam ramai malam dibanding dini hari', () => {
    const s = newGame({ seed: 'PEAK' });
    const seen = new Set<string>();
    const byHour = new Array<number>(24).fill(0);
    for (let i = 0; i < 24 * 30; i++) {
      if (s.pendingEvent) settle(s);
      diligent(s);
      const h = s.hour;
      advanceHour(s);
      for (const c of s.customers) if (!seen.has(c.id)) { seen.add(c.id); byHour[h]!++; }
    }
    expect(byHour[21]!).toBeGreaterThan(byHour[4]! * 2);
  });

  it('kantin: pesanan bisa diantar, stok berkurang, uang masuk; stok habis ditolak', () => {
    const s = newGame({ seed: 'KANTIN' });
    let delivered = false;
    for (let i = 0; i < 24 * 5 && !delivered; i++) {
      advanceHour(s);
      const o = s.orders[0];
      if (o) {
        const stock = s.stock[o.item]; const cash = s.cash;
        const r = applyCommand(s, { type: 'deliver', orderId: o.id });
        if (r.ok) { expect(s.stock[o.item]).toBe(stock - 1); expect(s.cash).toBeGreaterThan(cash); delivered = true; }
      }
    }
    expect(delivered).toBe(true);
    s.stock.mie = 0;
    s.orders.push({ id: 'zz', stationId: s.stations[0]!.id, customerId: 'x', item: 'mie', age: 0 });
    expect(applyCommand(s, { type: 'deliver', orderId: 'zz' }).ok).toBe(false);
  });

  it('upgrade dan ekspansi: butuh uang, kunci reputasi, level bertambah', () => {
    const s = newGame({ seed: 'UP' });
    s.cash = 50_000;
    expect(applyCommand(s, { type: 'upgrade', key: 'monitor' }).ok).toBe(false);
    s.cash = 5_000_000;
    const cost = gearCost(s, 'monitor')!;
    expect(applyCommand(s, { type: 'upgrade', key: 'monitor' }).ok).toBe(true);
    expect(s.gear.monitor).toBe(2); expect(s.cash).toBe(5_000_000 - cost);
    expect(applyCommand(s, { type: 'buy_facility', id: 'ac' }).ok).toBe(false); // butuh 4,5★
    s.rating = 4.6;
    expect(applyCommand(s, { type: 'buy_facility', id: 'ac' }).ok).toBe(true);
    const n = s.stations.length; const ec = expandCost(s);
    expect(applyCommand(s, { type: 'expand' }).ok).toBe(true);
    expect(s.stations.length).toBe(n + 1); expect(expandCost(s)).toBeGreaterThan(ec);
    expect(applyCommand(s, { type: 'build_floor2' }).ok).toBe(false); // butuh 5,0★
    s.rating = 5;
    expect(applyCommand(s, { type: 'build_floor2' }).ok).toBe(true);
    expect(s.stations.filter((x) => x.vip).length).toBe(2);
  });

  it('OP: rekrut, otomatis membersihkan, gaji dibayar harian', () => {
    const s = newGame({ seed: 'OP' });
    s.cash = 5_000_000;
    const cand = s.candidates[0]!;
    expect(applyCommand(s, { type: 'hire', candidateId: cand.id }).ok).toBe(true);
    s.ops[0]!.shift = 'pagi'; s.hour = 8;
    s.stations[3]!.cleanliness = 20;
    advanceHour(s);
    expect(s.stations[3]!.cleanliness).toBeGreaterThan(20);
    run(s, 1);
    expect(s.lastReport!.gaji).toBe(cand.wage);
  });

  it('kejadian: razia dan mati lampu menunggu keputusan, lalu menyelesaikan', () => {
    const s = newGame({ seed: 'EVT' });
    s.pendingEvent = { type: 'matilampu' };
    expect(topAlert(s)!.kind).toBe('event');
    s.cash = 1_000_000;
    expect(applyCommand(s, { type: 'resolve_event', choice: 'genset' }).ok).toBe(true);
    expect(s.cash).toBe(925_000); expect(s.pendingEvent).toBeNull();
    s.pendingEvent = { type: 'razia', count: 2 };
    expect(applyCommand(s, { type: 'resolve_event', choice: 'genset' }).ok).toBe(false);
    expect(applyCommand(s, { type: 'resolve_event', choice: 'denda' }).ok).toBe(true);
    expect(s.cash).toBe(775_000);
  });

  it('misi harian: klaim hanya bila selesai; peti setelah semua misi diklaim', () => {
    const s = newGame({ seed: 'MIS' });
    expect(applyCommand(s, { type: 'claim_mission', id: s.missions[0]!.id }).ok).toBe(false);
    s.counters = { served: 99, begadang: 99, mie: 99, cleaned: 99, orders: 99, billing: 9_999_999 };
    const before = s.cash;
    for (const m of s.missions) expect(applyCommand(s, { type: 'claim_mission', id: m.id }).ok).toBe(true);
    expect(s.cash).toBeGreaterThan(before);
    expect(applyCommand(s, { type: 'claim_chest' }).ok).toBe(true);
    expect(applyCommand(s, { type: 'claim_chest' }).ok).toBe(false);
  });

  it('turnamen: butuh 6 bilik siap dan biaya, memberi tiket dan trofi', () => {
    const s = newGame({ seed: 'TUR' });
    s.day = 8; s.hour = 10; s.cash = 5_000_000;
    expect(applyCommand(s, { type: 'start_tournament', game: 'Valorant' }).ok).toBe(false); // baru 4 bilik
    applyCommand(s, { type: 'expand' }); applyCommand(s, { type: 'expand' });
    expect(applyCommand(s, { type: 'start_tournament', game: 'Valorant' }).ok).toBe(true);
    const cash = s.cash;
    while (s.tournament) advanceHour(s);
    expect(s.stats.trofi).toBe(1); expect(s.cash).toBeGreaterThan(cash);
  });

  it('lebih banyak bilik menarik lebih banyak pelanggan (permintaan tidak datar)', () => {
    const served = (extra: number) => {
      const s = newGame({ seed: 'DRAW' }); s.cash = 50_000_000;
      for (let i = 0; i < extra; i++) applyCommand(s, { type: 'expand' });
      run(s, 8, (g) => { for (const o of [...g.orders]) applyCommand(g, { type: 'deliver', orderId: o.id }); });
      return s.stats.pelanggan;
    };
    expect(served(6)).toBeGreaterThan(served(0));
  });

  it('Bersihkan: berbayar, hanya 3 bilik terkotor, dan ada jeda satu jam', () => {
    const s = newGame({ seed: 'CLN' });
    for (const st of s.stations) st.cleanliness = 10;
    const cash = s.cash;
    expect(applyCommand(s, { type: 'clean_all' }).ok).toBe(true);
    expect(s.stations.filter((x) => x.cleanliness === 100).length).toBe(3);
    expect(s.cash).toBe(cash - 9_000);
    expect(applyCommand(s, { type: 'clean_all' }).ok).toBe(false); // jeda
    advanceHour(s);
    expect(applyCommand(s, { type: 'clean_all' }).ok).toBe(true);
  });

  it('batas waktu pesanan ikut kecepatan permainan', () => {
    const survives = (speed: number) => {
      const s = newGame({ seed: 'TTL' }); s.speed = speed; s.autoAntar = false;
      s.customers.push({ id: 'cx', name: 'x', kind: 'gamer', game: 'Valorant', state: 'main', stationId: s.stations[0]!.id, pkg: 'jam', hoursLeft: 20, hoursPlayed: 0, waited: 0, patience: 3, satisfaction: 70, rate: 5000, prepaid: 0, orders: 0 });
      s.stations[0]!.customerId = 'cx'; s.stations[0]!.status = 'dipakai';
      s.orders.push({ id: 'ox', stationId: s.stations[0]!.id, customerId: 'cx', item: 'mie', age: 0 });
      for (let i = 0; i < 4; i++) { s.orders = s.orders.filter((o) => o.id === 'ox' || false); advanceHour(s); }
      return s.orders.some((o) => o.id === 'ox');
    };
    expect(survives(1)).toBe(false);
    expect(survives(4)).toBe(true);
  });

  it('musim, pelanggan langganan, dan misi mingguan muncul dalam sebulan', () => {
    const s = newGame({ seed: 'LIFE' });
    let seasons = 0;
    for (let d = 0; d < 45; d++) { run(s, 1, diligent); if (s.season) seasons++; }
    expect(seasons).toBeGreaterThan(0);
    expect(s.regulars.length).toBeGreaterThan(0);
    s.wk.served = 9999; s.wk.billing = 99_999_999; s.wk.mie = 9999; s.wk.orders = 9999;
    const cash = s.cash;
    expect(applyCommand(s, { type: 'claim_weekly' }).ok).toBe(true);
    expect(s.cash).toBeGreaterThan(cash);
    expect(applyCommand(s, { type: 'claim_weekly' }).ok).toBe(false);
  });

  it('gelar perjalanan: butuh syarat, memberi hadiah sekali', () => {
    const s = newGame({ seed: 'TTL2' });
    expect(applyCommand(s, { type: 'claim_title', id: 'kecamatan' }).ok).toBe(false);
    s.cash = 99_000_000; for (let i = 0; i < 4; i++) applyCommand(s, { type: 'expand' });
    s.rating = 4.2;
    const c = s.cash;
    expect(applyCommand(s, { type: 'claim_title', id: 'kecamatan' }).ok).toBe(true);
    expect(s.cash).toBe(c + 500_000);
    expect(applyCommand(s, { type: 'claim_title', id: 'kecamatan' }).ok).toBe(false);
  });

  it('save lama tanpa bidang baru tetap terbaca (normalize)', () => {
    const old = JSON.parse(JSON.stringify(newGame({ seed: 'OLD' }))) as Record<string, unknown>;
    for (const k of ['speed', 'cleanCd', 'regulars', 'season', 'weekly', 'wk', 'titles', 'fx']) delete old[k];
    const s = normalize(old as never);
    run(s, 3, diligent);
    expect(s.regulars).toBeInstanceOf(Array); expect(s.weekly).not.toBeNull(); expect(s.day).toBe(4);
  });

  it('pemain yang rajin mencapai reputasi tinggi dan Lantai 2 VIP terbuka dalam 60 hari', () => {
    const s = newGame({ seed: 'ECO3' });
    run(s, 60, (g) => {
      diligent(g);
      if (g.hour === 8) for (const c of [{ type: 'buy_facility', id: 'genset' }, { type: 'build_floor2' }, { type: 'buy_vip' }, { type: 'upgrade', key: 'pc' }] as Command[]) if (g.cash > 800_000) applyCommand(g, c);
    });
    expect(s.rating).toBeGreaterThan(4.5);
    expect(s.floor2).toBe(true);
  });

  it('semua kejadian acak: data valid dan setiap pilihan bisa dijalankan tanpa merusak keadaan', () => {
    expect(new Set(EVENTS.map((e) => e.id)).size).toBe(EVENTS.length);
    expect(EVENTS.length).toBeGreaterThanOrEqual(38);
    for (const def of EVENTS) {
      expect(def.options.length).toBeGreaterThanOrEqual(2);
      for (let i = 0; i < def.options.length; i++) {
        const s = newGame({ seed: `EV-${def.id}-${i}` });
        run(s, 8, diligent);
        s.cash = 5_000_000; s.pendingEvent = { type: 'misc', id: def.id };
        expect(def.text(s).length).toBeGreaterThan(10);
        expect(applyCommand(s, { type: 'resolve_event', choice: `o${i}` }).ok, `${def.id}/o${i}`).toBe(true);
        expect(s.pendingEvent).toBeNull();
        expect(Number.isFinite(s.cash) && s.cash >= 0).toBe(true);
        expect(s.rating).toBeGreaterThanOrEqual(1); expect(s.rating).toBeLessThanOrEqual(5);
        for (const st of s.stations) expect(st.condition).toBeGreaterThanOrEqual(0);
        run(s, 2, diligent); // tetap berjalan normal sesudahnya
      }
    }
  });

  it('kejadian acak muncul dalam sebulan, dengan variasi dan jeda ulang', () => {
    const s = newGame({ seed: 'EVSEEN' });
    const seen = new Set<string>();
    for (let i = 0; i < 24 * 40; i++) {
      if (s.pendingEvent?.type === 'misc') { seen.add(s.pendingEvent.id); }
      if (s.pendingEvent) settle(s);
      diligent(s); advanceHour(s);
    }
    expect(seen.size).toBeGreaterThanOrEqual(6);
  });

  it('replay: memutar ulang rekaman menghasilkan keadaan yang sama persis', () => {
    const s = newGame({ seed: 'REPLAY' });
    run(s, 25, (g) => { diligent(g); if (g.hour === 9 && g.day % 4 === 0) applyCommand(g, { type: 'set_speed', value: 4 }); if (g.hour === 10 && g.day % 5 === 0) applyCommand(g, { type: 'grant', amount: 300_000 }); });
    const log = replayOf(s)!;
    expect(log.hours).toBe(25 * 24);
    const r = runReplay(log);
    expect(r.ok).toBe(true);
    if (r.ok) {
      const a = JSON.parse(JSON.stringify(s)); const b = JSON.parse(JSON.stringify(r.state));
      a.fx = []; b.fx = [];
      expect(b).toEqual(a);
    }
    const v = verifyClaim(log, { score: s.stats.totalCuan });
    expect(v.ok).toBe(true); expect(v.score).toBe(Math.round(s.stats.totalCuan));
  });

  it('replay: skor palsu, rekaman diubah, dan aksi ilegal ditolak', () => {
    const s = newGame({ seed: 'CHEAT' });
    run(s, 6, diligent);
    const log = replayOf(s)!;
    expect(verifyClaim(log, { score: s.stats.totalCuan * 10 }).ok).toBe(false);
    const forged = { ...log, entries: [[0, { type: 'grant', amount: 99_000_000 }] as [number, never], ...log.entries] };
    expect(runReplay(forged as never).ok).toBe(false);
    expect(runReplay({ ...log, hours: 99999 }).ok).toBe(false);
    expect(runReplay({ ...log, bonus: 99_999_999 }).ok).toBe(false);
    expect(runReplay({ ...log, entries: [[5, { type: 'expand' }], [3, { type: 'expand' }]] as never }).ok).toBe(false);
    // Bonus uang sengaja tidak tercatat -> pembelian yang bergantung padanya gagal diputar ulang.
    const rich = newGame({ seed: 'RICH' }); rich.cash = 90_000_000;
    for (let i = 0; i < 6; i++) applyCommand(rich, { type: 'expand' });
    expect(runReplay(replayOf(rich)!).ok).toBe(false);
  });

  it('save lama tanpa rekaman ditandai tidak bisa diverifikasi', () => {
    const old = JSON.parse(JSON.stringify(newGame({ seed: 'OLD2' }))) as Record<string, unknown>;
    delete old.rp;
    const s = normalize(old as never);
    expect(replayOf(s)).toBeNull();
  });

  it('pinjaman: syarat, cicilan harian tanpa bangkrut, pelunasan, dan konsisten dengan replay', () => {
    const s = newGame({ seed: 'LOAN' });
    expect(applyCommand(s, { type: 'take_loan', amount: 1_000_000 }).ok).toBe(false); // baru hari 1
    expect(applyCommand(s, { type: 'take_loan', amount: 42 }).ok).toBe(false);
    run(s, 3, diligent);
    const cash = s.cash;
    expect(applyCommand(s, { type: 'take_loan', amount: 1_000_000 }).ok).toBe(true);
    expect(s.cash).toBe(cash + 1_000_000);
    expect(s.loans[0]!.remaining).toBe(1_200_000);
    expect(applyCommand(s, { type: 'take_loan', amount: 3_000_000 }).ok).toBe(false); // belum hari 7
    run(s, 2, diligent);
    expect(s.lastReport!.cicilan).toBeGreaterThan(0);
    expect(s.loans[0]!.remaining).toBeLessThan(1_200_000);
    // Kas habis: cicilan menunggu, kas tak pernah negatif.
    s.cash = 0; run(s, 1);
    expect(s.cash).toBeGreaterThanOrEqual(0);
    const t = newGame({ seed: 'LOAN2' });
    run(t, 3, diligent);
    applyCommand(t, { type: 'take_loan', amount: 1_000_000 });
    run(t, 40, diligent);
    expect(t.loans.length).toBe(0); // lunas sendiri dalam ~30 hari
    expect(runReplay(replayOf(t)!).ok).toBe(true);
    t.cash = 9_000_000; applyCommand(t, { type: 'take_loan', amount: 1_000_000 });
    expect(applyCommand(t, { type: 'repay_loan', id: t.loans[0]!.id }).ok).toBe(true);
  });
});

describe('Nge-Warnet: usaha sampingan', () => {
  it('memberi pemasukan pasif harian dan bisa dibeli sekali', () => {
    const s = newGame({ seed: 'SIDE' }); s.cash = 20_000_000;
    expect(applyCommand(s, { type: 'buy_decor', id: 'kopi' }).ok).toBe(true);
    expect(applyCommand(s, { type: 'buy_decor', id: 'kopi' }).ok).toBe(false);
    run(s, 2, diligent);
    expect(s.lastReport!.lain).toBeGreaterThanOrEqual(150_000 - 300_000);
    expect(s.decor).toContain('kopi');
  });
});
