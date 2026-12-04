import { describe, expect, it } from 'vitest';
import {
  BUILDINGS, DISTRICT_NAME, KOST_SPOT, LANDMARKS, LOTS, PARKING, POLES, TRAFFIC, TREES, WALKERS, WIRES, WORLD_H, WORLD_W, buildGrid, lampPositions, propList, roadAxis, solidFootprints, walkerBlockedTiles, PARKED, STALLS, SIGNALS,
} from '../src/data/world';
import { hasKey, t } from '../src/i18n';
import { currentTip } from '../src/ui/tips';
import { kostFootprint } from '../src/ui/world/KostBuilding';
import { worldLabels } from '../src/ui/world/labels';
import { buildingActivity, isCfdActive, isNightMarketActive, NORTH_BUILDINGS, NORTH_EXTRA_TREES, promoHintForBuilding, tenantsAtBuilding } from '../src/ui/world/jakartaInfo';
import { destinationOf } from '../src/ui/world/trips';
import { mrtTrainX } from '../src/ui/world/vehicles';
import { TrafficSim } from '../src/ui/world/traffic';
import { cityMomentOf } from '../src/systems/cityMoments';
import { applyCommand } from '../src/engine/commands';
import { advanceDay } from '../src/engine/game';
import { game } from './helpers';

type Rect = { id: string; x: number; y: number; w: number; d: number };
const overlap = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.d && b.y < a.y + a.d;

describe('data dunia', () => {
  const grid = buildGrid();
  const kost = (cols: number): Rect => ({ id: 'kost', x: KOST_SPOT.x, y: KOST_SPOT.y, w: cols, d: KOST_SPOT.d });
  const footprints = (cols: number): Rect[] => [
    ...BUILDINGS.map((b) => ({ id: b.id, x: b.x, y: b.y, w: b.w, d: b.d })),
    ...LOTS.map((l) => ({ id: l.id, x: l.x, y: l.y, w: l.w, d: l.d })),
    { id: 'parkir', ...PARKING },
    kost(cols),
  ];

  it('ukuran grid sesuai', () => {
    expect(grid).toHaveLength(WORLD_H);
    for (const row of grid) expect(row).toHaveLength(WORLD_W);
  });
  it('tidak ada bangunan/lahan yang saling menimpa (untuk kost selebar 3 sampai 5 kamar)', () => {
    for (const cols of [3, 4, 5]) {
      const list = footprints(cols);
      for (let i = 0; i < list.length; i++) {
        for (let j = i + 1; j < list.length; j++) {
          expect(overlap(list[i]!, list[j]!), `${list[i]!.id} x ${list[j]!.id} (kost ${cols})`).toBe(false);
        }
      }
    }
  });
  it('semua di dalam peta dan tidak berdiri di jalan atau air', () => {
    for (const r of footprints(5)) {
      expect(r.x).toBeGreaterThanOrEqual(0);
      expect(r.y).toBeGreaterThanOrEqual(0);
      expect(r.x + r.w).toBeLessThanOrEqual(WORLD_W);
      expect(r.y + r.d).toBeLessThanOrEqual(WORLD_H);
      if (r.id.startsWith('jembatan') || r.id.startsWith('jpo')) continue; // jembatan di atas air, JPO melintang di atas jalan
      for (let y = r.y; y < r.y + r.d; y++) {
        for (let x = r.x; x < r.x + r.w; x++) {
          expect(['#', '~'].includes(grid[y]![x]!), `${r.id} di (${x},${y})`).toBe(false);
        }
      }
    }
  });
  it('pohon tidak di jalan, air, atau di atas bangunan', () => {
    for (const [x, y] of TREES) {
      expect(['#', '~', 'd'].includes(grid[y]![x]!), `pohon (${x},${y})`).toBe(false);
      for (const r of footprints(5)) expect(overlap({ id: 't', x, y, w: 1, d: 1 }, r), `pohon (${x},${y}) di ${r.id}`).toBe(false);
    }
  });
  it('lahan dijual punya harga wajar dan semua teks dunia ada di kamus', () => {
    for (const l of LOTS) {
      expect(l.price).toBeGreaterThan(10_000_000);
      expect(l.price).toBeLessThan(500_000_000);
    }
    for (const b of BUILDINGS) expect(hasKey(`world.type.${b.type}`), b.type).toBe(true);
    for (const b of BUILDINGS) expect(hasKey(`world.name.${b.type}`) || !!b.label, b.id).toBe(true);
    expect(LANDMARKS.length).toBeGreaterThan(3);
  });
  it('arah jalan: lurus di ruas, silang di perempatan', () => {
    expect(roadAxis(grid, 20, 14)).toBe('cross'); // Sudirman × Setiabudi Raya
    expect(roadAxis(grid, 5, 5)).toBe('x');
    expect(roadAxis(grid, 20, 2)).toBe('y');
  });
  it('kost menempati lahan yang disediakan', () => {
    const g = game();
    const fp = kostFootprint(g);
    expect(fp).toMatchObject({ x: KOST_SPOT.x, y: KOST_SPOT.y, floors: 4, cols: 5, w: 5, unlockedFloors: 1, unlockedCols: 2 });
  });
});

describe('saran (tips)', () => {
  it('urutan prioritas: kas minus > tunggakan > calon penghuni > kamar kosong', () => {
    const g = game({ difficulty: 'sulit' });
    const tn = Object.values(g.tenants)[0]!;
    // kosongkan semua kamar agar skenario >= 2 kamar kosong tanpa iklan teruji
    for (const r of g.properties[0]!.rooms) r.tenantId = null;
    expect(currentTip(g).key).toBe('tip.no_ads'); // kamar kosong banyak dan belum ada iklan
    g.campaigns.push({ id: 'c', channel: 'spanduk', untilDay: g.clock.elapsedDays + 10 });
    expect(currentTip(g).key).toBe('tip.vacant');
    g.prospects.push({ id: 'p', profile: tn, roomId: 'room_2', offer: 1, expires: g.clock.date });
    expect(currentTip(g).key).toBe('tip.prospect');
    g.properties[0]!.rooms[0]!.tenantId = tn.id;
    g.invoices.push({ id: 'i', tenantId: tn.id, roomId: tn.roomId!, period: '2025-12', amount: 1, paid: 0, due: { y: 2025, m: 12, d: 1 }, payOn: g.clock.date, status: 'open', notified: false });
    expect(currentTip(g).key).toBe('tip.overdue');
    g.finance.cash = -1;
    expect(currentTip(g).key).toBe('tip.cash_negative');
  });
  it('tanpa masalah: saran umum bergilir dan semua teksnya ada', () => {
    const g = game({ difficulty: 'mudah' });
    for (const r of g.properties[0]!.rooms) if (!r.tenantId) r.tenantId = 'x';
    const keys = new Set<string>();
    for (let i = 0; i < 4; i++) {
      keys.add(currentTip(g).key);
      g.clock.elapsedDays += 1;
    }
    expect(keys.size).toBe(3);
    for (const k of keys) expect(hasKey(k), k).toBe(true);
    for (const k of ['tip.cash_negative', 'tip.overdue', 'tip.prospect', 'tip.unhappy', 'tip.vacant']) expect(t(k, { n: 2, name: 'Sri' })).not.toBe(k);
    advanceDay;
  });
});

describe('isi kota (lampu, perabot, pejalan kaki)', () => {
  const solid = solidFootprints();
  const inRect = (r: { x: number; y: number; w: number; d: number }, x: number, y: number): boolean => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.d;
  const grid = buildGrid();

  it('lampu jalan berdiri di trotoar, tidak menimpa bangunan atau lahan, dan jumlahnya wajar', () => {
    const lamps = lampPositions();
    expect(lamps.length).toBeGreaterThanOrEqual(15);
    for (const [x, y] of lamps) {
      expect(grid[Math.floor(y)]![Math.floor(x)], `lampu ${x},${y}`).toBe('=');
      expect(solid.some((r) => inRect(r, Math.floor(x), Math.floor(y))), `lampu ${x},${y} menimpa`).toBe(false);
    }
    expect(new Set(lamps.map((l) => l.join(','))).size).toBe(lamps.length);
  });
  it('perabot jalan di rumput/taman, bebas bangunan, lahan, dan pohon', () => {
    const props = propList();
    expect(props.length).toBeGreaterThan(8);
    const trees = new Set(TREES.map(([x, y]) => `${x},${y}`));
    for (const p of props) {
      const c = grid[Math.floor(p.y)]![Math.floor(p.x)];
      expect(c === '.' || c === 'p', `${p.kind} ${p.x},${p.y} di '${c}'`).toBe(true);
      expect(solid.some((r) => inRect(r, Math.floor(p.x), Math.floor(p.y))), `${p.kind} ${p.x},${p.y} menimpa`).toBe(false);
      expect(trees.has(`${Math.floor(p.x)},${Math.floor(p.y)}`)).toBe(false);
    }
    expect(props.some((p) => p.kind === 'bush') && props.some((p) => p.kind === 'bench')).toBe(true);
  });
  it('pejalan kaki berjalan lurus di atas trotoar, tidak menyeberang jalan dan tidak menembus bangunan, pohon, tiang, atau kios', () => {
    const blocked = walkerBlockedTiles();
    expect(WALKERS.length).toBeGreaterThanOrEqual(15);
    for (const w of WALKERS.filter((x) => x.idle)) {
      const tx = Math.floor(w.from[0]), ty = Math.floor(w.from[1]);
      expect(['=', 'p', 'c', '.'].includes(grid[ty]![tx]!), `${w.id} di '${grid[ty]![tx]}'`).toBe(true);
      expect(blocked.has(`${tx},${ty}`), `${w.id} berdiri di rintangan (${tx},${ty})`).toBe(false);
    }
    for (const w of WALKERS.filter((x) => !x.idle)) {
      const horizontal = Math.abs(w.from[1] - w.to[1]) < 1e-9, vertical = Math.abs(w.from[0] - w.to[0]) < 1e-9;
      expect(horizontal || vertical, w.id).toBe(true);
      const n = 40;
      for (let i = 0; i <= n; i++) {
        const x = w.from[0] + ((w.to[0] - w.from[0]) * i) / n, y = w.from[1] + ((w.to[1] - w.from[1]) * i) / n;
        const tx = Math.floor(x), ty = Math.floor(y);
        expect(grid[ty]![tx], `${w.id} di (${x.toFixed(2)},${y.toFixed(2)})`).toBe('=');
        expect(blocked.has(`${tx},${ty}`), `${w.id} menembus rintangan di (${tx},${ty})`).toBe(false);
      }
      expect(w.dur).toBeGreaterThan(10);
    }
    expect(new Set(WALKERS.map((w) => w.id)).size).toBe(WALKERS.length);
  });
});


describe('peta Jakarta (Setiabudi)', () => {
  const grid = buildGrid();
  it('lebih luas dari peta lama dan bernama kawasan Jakarta', () => {
    expect(WORLD_W * WORLD_H).toBeGreaterThan(28 * 22 * 1.8);
    expect(DISTRICT_NAME).toContain('Jakarta');
  });
  it('memuat ikon Jakarta: gedung pencakar langit, MRT, halte Transjakarta, JPO, masjid, tugu, papan reklame, busway, kanal', () => {
    const types = new Set(BUILDINGS.map((b) => b.type));
    for (const t of ['tower', 'mrt', 'halte', 'jpo', 'masjid', 'monumen', 'billboard', 'mall', 'flat'] as const) expect(types.has(t), t).toBe(true);
    expect(BUILDINGS.filter((b) => b.type === 'tower').length).toBeGreaterThanOrEqual(6);
    expect(grid.flat().includes('b')).toBe(true);
    expect(grid.flat().includes('~')).toBe(true);
    expect(WALKERS.some((w) => w.kind === 'ondel')).toBe(true);
    expect(TRAFFIC.some((v) => v.kind === 'bajaj') && TRAFFIC.some((v) => v.kind === 'bus')).toBe(true);
  });
  it('jalur busway tersambung di Sudirman dan halte berdiri di trotoar, tidak menghalangi lajur bus', () => {
    for (const x of [0, 5, 15, 25, 39]) expect(grid[15]![x]).toBe('b');
    for (const id of ['halte1', 'halte2']) {
      const h = BUILDINGS.find((b) => b.id === id)!;
      for (let x = h.x; x < h.x + h.w; x++) expect(grid[h.y]![x], `${id} (${x},${h.y})`).toBe('=');
    }
    // tak ada benda berdiri di jalan, jadi kendaraan tak pernah menembus apa pun
    for (const b of BUILDINGS) {
      if (b.type === 'bridge' || b.type === 'jpo') continue;
      for (let y = b.y; y < b.y + b.d; y++) for (let x = b.x; x < b.x + b.w; x++) expect(['#', 'b'].includes(grid[y]![x]!), `${b.id} (${x},${y})`).toBe(false);
    }
  });
  it('motor terparkir, kios, dan lampu lalu lintas tidak menimpa bangunan, pohon, atau jalan', () => {
    const solid = solidFootprints();
    const trees = new Set(TREES.map(([x, y]) => `${x},${y}`));
    const hit = (x: number, y: number): boolean => solid.some((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.d) || trees.has(`${Math.floor(x)},${Math.floor(y)}`);
    for (const m of PARKED) { expect(hit(m.x, m.y), `motor ${m.x},${m.y}`).toBe(false); expect(['.', 'p', 'c'].includes(grid[Math.floor(m.y)]![Math.floor(m.x)]!), `motor ${m.x},${m.y}`).toBe(true); }
    for (const s of STALLS) { expect(hit(s.x, s.y), `kios ${s.x},${s.y}`).toBe(false); expect(['=', '.', 'c', 'p'].includes(grid[Math.floor(s.y)]![Math.floor(s.x)]!)).toBe(true); }
    for (const g of SIGNALS) { expect(grid[g.y]![g.x], `lampu ${g.x},${g.y}`).toBe('='); expect(hit(g.x, g.y)).toBe(false); }
  });
  it('setiap rute lalu lintas berada di lajur jalan (aspal atau busway) dan di dalam peta', () => {
    for (const r of TRAFFIC) {
      expect(r.from).toBeLessThan(r.to);
      const road = (a: number): boolean => { const [x, y] = r.axis === 'x' ? [a, Math.floor(r.lane)] : [Math.floor(r.lane), a]; return ['#', 'b'].includes(grid[y]?.[x] ?? ''); };
      let onRoad = 0, n = 0;
      for (let a = Math.ceil(r.from) + 1; a < Math.min(r.to, r.axis === 'x' ? WORLD_W : WORLD_H); a++) { n++; if (road(a)) onRoad++; }
      expect(onRoad / n, r.id).toBeGreaterThan(0.85);
    }
    expect(new Set(TRAFFIC.map((r) => r.id)).size).toBe(TRAFFIC.length);
  });
  it('tiang dan kabel listrik gang berdiri di trotoar dan kabel menyambung antar tiang', () => {
    for (const [x, y] of POLES) expect(grid[Math.floor(y)]![Math.floor(x)], `tiang ${x},${y}`).toBe('=');
    const keys = new Set(POLES.map((p) => p.join(',')));
    for (const [a, b] of WIRES) { expect(keys.has(a!.join(','))).toBe(true); expect(keys.has(b!.join(','))).toBe(true); }
  });
  it('kost menghadap halaman depan yang lapang dan lahan parkir berdampingan', () => {
    expect(grid[KOST_SPOT.y + KOST_SPOT.d]![KOST_SPOT.x]).toBe('.');
    expect(PARKING.x).toBe(KOST_SPOT.x + 5);
  });
});

describe('poles map Jakarta (Kawasan Utara & aktivitas bangunan)', () => {
  const grid = buildGrid();
  const solid = solidFootprints();

  it('semua 7 gedung Kawasan Utara (lk1–lk7) punya profil arsitektur lengkap', () => {
    const locked = BUILDINGS.filter((b) => b.type === 'locked');
    expect(locked.length).toBe(7);
    for (const b of locked) {
      const info = NORTH_BUILDINGS[b.id];
      expect(info, b.id).toBeDefined();
      expect(info!.name.length).toBeGreaterThan(4);
      expect(info!.desc.length).toBeGreaterThan(10);
    }
  });

  it('pohon tambahan Kawasan Utara berada di petak x dan tidak menimpa gedung atau jalan', () => {
    for (const [x, y] of NORTH_EXTRA_TREES) {
      expect(grid[y]![x], `pohon utara (${x},${y})`).toBe('x');
      for (const r of solid) {
        const hit = x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.d;
        expect(hit, `pohon utara (${x},${y}) menimpa solid`).toBe(false);
      }
    }
  });

  it('label gedung Kawasan Utara hanya muncul setelah kawasan dibuka', () => {
    const g = game();
    const lockedLabels = worldLabels(g, false);
    const unlockedLabels = worldLabels(g, true);
    expect(lockedLabels.some((l) => l.id === 'b_lk1')).toBe(false);
    expect(unlockedLabels.some((l) => l.id === 'b_lk1' && l.text === NORTH_BUILDINGS.lk1!.name)).toBe(true);
    expect(unlockedLabels.some((l) => l.id === 'b_lk6' && l.text === NORTH_BUILDINGS.lk6!.name)).toBe(true);
  });

  it('status keramaian bangunan mengikuti jam sibuk & akhir pekan', () => {
    const mrt = BUILDINGS.find((b) => b.id === 'mrt')!;
    const mall = BUILDINGS.find((b) => b.id === 'mall')!;
    const tugu = BUILDINGS.find((b) => b.id === 'tugu')!;
    expect(buildingActivity(mrt, 8, false).level).toBe('ramai');
    expect(buildingActivity(mrt, 23, false).level).toBe('sepi');
    expect(buildingActivity(mall, 14, true).level).toBe('ramai');
    expect(buildingActivity(tugu, 7.5, true).badge).toContain('CFD');
    expect(promoHintForBuilding(BUILDINGS.find((b) => b.id === 'kampus')!)).toContain('Mahasiswa');
  });

  it('tenantsAtBuilding mendeteksi penghuni aktif yang sedang berada di tujuan', () => {
    const g = game();
    const tn = Object.values(g.tenants).find((x) => x.status !== 'pindah' && x.roomId)!;
    tn.occupation = 'karyawan';
    // Senin jam 11 pagi: karyawan berada di luar (bekerja)
    g.clock.date = { y: 2026, m: 1, d: 5 };
    const dest = destinationOf(tn.occupation, tn.id);
    const found = tenantsAtBuilding(g, dest, 11);
    expect(found.some((x) => x.id === tn.id)).toBe(true);
    // Tengah malam jam 2: karyawan sedang di kost
    expect(tenantsAtBuilding(g, dest, 2).some((x) => x.id === tn.id)).toBe(false);
  });

  it('kavling Kawasan Utara terkunci sebelum unlockedNorth dan bisa dibeli setelah dibuka', () => {
    const g = game();
    g.progress.xp = 10_000;
    g.finance.cash = 500_000_000;
    const northLots = LOTS.filter((l) => l.requiresNorth);
    expect(northLots.length).toBe(2);
    const rLocked = applyCommand(g, { type: 'buy_lot', lotId: northLots[0]!.id });
    expect(rLocked.ok).toBe(false);
    expect(rLocked.error).toBe('err.need_north');
    g.world.unlockedNorth = true;
    const rOpen = applyCommand(g, { type: 'buy_lot', lotId: northLots[0]!.id });
    expect(rOpen.ok).toBe(true);
    expect(g.holdings.some((h) => h.lotId === northLots[0]!.id)).toBe(true);
  });

  it('momen acak kota deterministik, memberi bonus, dan hanya bisa diklaim 1× per hari permainan', () => {
    const g = game();
    g.clock.elapsedDays = 3;
    const m = cityMomentOf(g);
    expect(m).not.toBeNull();
    const cashBefore = g.finance.cash;
    const xpBefore = g.progress.xp;
    const r1 = applyCommand(g, { type: 'claim_city_moment' });
    expect(r1.ok).toBe(true);
    expect(g.finance.cash).toBe(cashBefore + m!.cash);
    expect(g.progress.xp).toBeGreaterThanOrEqual(xpBefore + m!.xp);
    expect(cityMomentOf(g)).toBeNull();
    const r2 = applyCommand(g, { type: 'claim_city_moment' });
    expect(r2.ok).toBe(false);
    expect(r2.error).toBe('err.moment_claimed');
    // Besok tersedia lagi
    g.clock.elapsedDays = 4;
    expect(cityMomentOf(g)).not.toBeNull();
  });

  it('CFD Minggu pagi, Pasar Malam akhir pekan, dan kereta MRT bekerja sesuai jadwal', () => {
    // 2026-01-04 = Minggu, 2026-01-03 = Sabtu, 2026-01-05 = Senin
    expect(isCfdActive({ y: 2026, m: 1, d: 4 }, 8)).toBe(true);
    expect(isCfdActive({ y: 2026, m: 1, d: 4 }, 11)).toBe(false);
    expect(isCfdActive({ y: 2026, m: 1, d: 5 }, 8)).toBe(false);
    expect(isNightMarketActive({ y: 2026, m: 1, d: 3 }, 20)).toBe(true);
    expect(isNightMarketActive({ y: 2026, m: 1, d: 5 }, 20)).toBe(false);
    // Kereta MRT berhenti tepat di stasiun (x=25) pada detik ke-9
    const atStation = mrtTrainX(9);
    expect(atStation.visible).toBe(true);
    expect(atStation.x).toBe(25);
    expect(mrtTrainX(21).visible).toBe(false);
    // Saat CFD aktif, simulasi lalu lintas tetap berjalan sehat & busway tetap aktif
    const sim = new TrafficSim();
    for (let i = 0; i < 40; i++) sim.step(0.5, { t: i * 0.5, crowd: 0.9, slow: 1, cfd: true });
    expect(sim.vehicles.some((v) => v.route.kind === 'bus' && v.active)).toBe(true);
  });
});
