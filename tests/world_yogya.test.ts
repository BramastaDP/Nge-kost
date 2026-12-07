import { describe, expect, it } from 'vitest';
import { deriveWorld, WORLD_H, WORLD_W, type Rect } from '../src/data/worldKit';
import { YOGYAKARTA_SPEC as Y } from '../src/data/worldYogya';
import { activeWorldId, allLots, buildGrid, LOTS, lotCityId, setActiveWorld } from '../src/data/world';
import { createNewGame } from '../src/engine/newGame';
import { applyCommand } from '../src/engine/commands';
import { cityMomentOf } from '../src/systems/cityMoments';
import { hasLandmark } from '../src/systems/expansion';
import { isSekatenActive, isSunmorActive } from '../src/ui/world/YogyaLiving';
import { buildingActivity } from '../src/ui/world/jakartaInfo';
import { branchWorldLabels } from '../src/ui/world/labels';

const overlap = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.d && b.y < a.y + a.d;

describe('peta Yogyakarta', () => {
  const d = deriveWorld(Y);
  const g = d.grid();

  it('semua bangunan, kavling, kost, dan parkir di dalam peta dan tidak saling menimpa', () => {
    const rects: { id: string; r: Rect }[] = [
      ...Y.buildings.map((b) => ({ id: b.id, r: { x: b.x, y: b.y, w: b.w, d: b.d } })),
      ...Y.lots.map((l) => ({ id: l.id, r: { x: l.x, y: l.y, w: l.w, d: l.d } })),
      { id: 'kost', r: { x: Y.kostSpot.x, y: Y.kostSpot.y, w: 5, d: Y.kostSpot.d } },
      { id: 'parkir', r: { x: Y.parking.x, y: Y.parking.y, w: Y.parking.w, d: Y.parking.d } },
      { id: 'pos', r: { x: Y.guardPost.x, y: Y.guardPost.y, w: 1, d: 1 } },
    ];
    for (const { id, r } of rects) {
      expect(r.x >= 0 && r.y >= 0 && r.x + r.w <= WORLD_W && r.y + r.d <= WORLD_H, `${id} di luar peta`).toBe(true);
    }
    const clashes: string[] = [];
    for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) if (overlap(rects[i]!.r, rects[j]!.r)) clashes.push(`${rects[i]!.id}×${rects[j]!.id}`);
    expect(clashes).toEqual([]);
    expect(new Set(rects.map((x) => x.id)).size).toBe(rects.length);
  });

  it('bangunan tidak berdiri di jalan/air (kecuali jembatan, halte, dan pos di trotoar); kavling hanya di tanah/rumput/sawah', () => {
    for (const b of Y.buildings) {
      for (let y = b.y; y < b.y + b.d; y++) for (let x = b.x; x < b.x + b.w; x++) {
        const c = g[y]![x]!;
        if (b.type === 'bridge') continue;
        expect(c === '#' || c === '~' || c === 's', `${b.id} menimpa ${c} di ${x},${y}`).toBe(false);
        if (c === '=') expect(['halte', 'billboard'].includes(b.type), `${b.id} (${b.type}) di trotoar ${x},${y}`).toBe(true);
      }
    }
    for (const l of Y.lots) for (let y = l.y; y < l.y + l.d; y++) for (let x = l.x; x < l.x + l.w; x++) expect(g[y]![x], `${l.id} ${x},${y}`).toBe('d');
  });

  it('kavling punya id unik berawalan lot_yg_, harga wajar, dan terbaca sebagai milik Yogyakarta', () => {
    expect(Y.lots.length).toBeGreaterThanOrEqual(10);
    for (const l of Y.lots) {
      expect(l.id.startsWith('lot_yg_')).toBe(true);
      expect(l.price).toBeGreaterThan(20_000_000);
      expect(l.price).toBeLessThan(120_000_000);
      expect(lotCityId(l.id)).toBe('yogyakarta');
    }
    expect(allLots().length).toBeGreaterThan(Y.lots.length);
  });

  it('lajur lalu lintas jatuh di atas aspal, lampu lalu lintas di trotoar, dan ada persimpangan & halte', () => {
    for (const r of Y.traffic) {
      const fixed = Math.floor(r.lane);
      const tiles = r.axis === 'x' ? [Math.floor(r.from + 1), Math.floor((r.from + r.to) / 2)].map((x) => g[fixed]![x]) : [Math.floor(r.from + 1), Math.floor((r.from + r.to) / 2)].map((y) => g[y]![fixed]);
      expect(tiles.every((c) => c === '#' || c === 'b' || c === '=' || c === 's' || c === '~'), `${r.id}: ${tiles.join('')}`).toBe(true);
      expect(g[r.axis === 'x' ? fixed : Math.floor((r.from + r.to) / 2)]![r.axis === 'x' ? Math.floor((r.from + r.to) / 2) : fixed], `${r.id} bukan aspal`).toMatch(/[#s~]/);
    }
    for (const s of Y.signals) expect(g[s.y]![s.x], `lampu ${s.x},${s.y}`).toBe('=');
    expect(Y.crossings.x.length).toBeGreaterThanOrEqual(3);
    expect(Y.busStops.length).toBeGreaterThanOrEqual(3);
    const kinds = new Set(Y.traffic.map((r) => r.kind));
    expect(kinds.has('becak') && kinds.has('andong') && kinds.has('motor') && kinds.has('bus')).toBe(true);
    expect(Y.traffic.filter((r) => r.kind === 'motor').length).toBeGreaterThan(Y.traffic.filter((r) => r.kind === 'sedan' || r.kind === 'mpv').length);
  });

  it('beda dari Jakarta: tanpa busway, MRT, CFD, banjir, kawasan utara; ada sawah dan Selokan Mataram', () => {
    expect(Y.features).toEqual({ busway: false, mrt: false, cfd: false, nightMarket: false, flood: false, north: false });
    const flat = g.flat();
    expect(flat.includes('b')).toBe(false);
    expect(flat.includes('x')).toBe(false);
    expect(flat.filter((c) => c === 'w').length).toBeGreaterThan(100);
    expect(flat.filter((c) => c === '~').length).toBeGreaterThan(50);
    expect(Y.buildings.some((b) => b.type === 'mrt' || b.type === 'tower' || b.type === 'locked')).toBe(false);
    expect(Y.buildings.some((b) => b.type === 'campus')).toBe(true);
    expect(Y.buildings.some((b) => /Monumen Jogja Kembali|Selokan|UGM/.test(b.label ?? ''))).toBe(true);
  });

  it('dunia hidup: pejalan, perabot jalan, dan lampu turunan terisi; mahasiswa dan pedagang ada', () => {
    expect(d.walkers.length).toBeGreaterThan(15);
    expect(d.walkers.some((w) => w.kind === 'mahasiswa')).toBe(true);
    expect(d.walkers.some((w) => w.kind === 'pedagang')).toBe(true);
    expect(d.lamps.length).toBeGreaterThan(15);
    expect(d.props.length).toBeGreaterThan(10);
    expect(Y.trees.length).toBeGreaterThan(30);
    for (const w of d.walkers) {
      for (const [x, y] of [w.from, w.to]) expect(x >= 0 && y >= 0 && x < WORLD_W && y < WORLD_H, w.id).toBe(true);
    }
  });

  it('mengganti dunia aktif mengubah seluruh data hidup (LOTS, grid) lalu bisa dikembalikan', () => {
    expect(activeWorldId()).toBe('jakarta');
    const jakLots = LOTS.length, jakGrid = buildGrid().flat().join('');
    setActiveWorld('yogyakarta');
    expect(activeWorldId()).toBe('yogyakarta');
    expect(LOTS.length).toBe(Y.lots.length);
    expect(LOTS.map((l) => l.id)[0]).toBe('lot_yg_belakang1');
    expect(buildGrid().flat().join('')).not.toBe(jakGrid);
    const sampleGame = createNewGame({ seed: 'yg-label', cityId: 'jakarta', playerName: 'Budi', playerGender: 'bapak', kostName: 'Kost Uji', kostType: 'campur' });
    const ygLabels = branchWorldLabels(sampleGame, 'yogyakarta', 'Yogyakarta', true);
    expect(ygLabels.some((l) => l.text === 'BUNDARAN UGM')).toBe(true);
    expect(ygLabels.some((l) => l.text === 'TAMAN PINTAR')).toBe(false);
    setActiveWorld('jakarta');
    expect(LOTS.length).toBe(jakLots);
    expect(buildGrid().flat().join('')).toBe(jakGrid);
  });

  it('tata letak khas Yogya: Selokan Mataram berbelok, sawah kaki Merapi luas, ada bangunan joglo & sentra angkringan', () => {
    // Selokan Mataram berbelok (barat di y=25..26, timur di y=28..29)
    expect(g[25]![10]).toBe('~');
    expect(g[28]![10]).not.toBe('~');
    expect(g[25]![40]).not.toBe('~');
    expect(g[28]![40]).toBe('~');
    // Hamparan sawah luas di utara & barat-selatan (> 350 petak) + Embung Sinduadi
    expect(g.flat().filter((c) => c === 'w').length).toBeGreaterThan(350);
    expect(g[4]![8]).toBe('~');
    // Bangunan khas: pendopo joglo & sentra angkringan serta gerobak angkringan pinggir jalan
    expect(Y.buildings.some((b) => b.type === 'joglo')).toBe(true);
    expect(Y.buildings.some((b) => b.type === 'angkringan')).toBe(true);
    expect(Y.buildings.some((b) => b.id === 'embung')).toBe(true);
    expect(Y.stalls.filter((s) => s.kind === 'angkringan').length).toBeGreaterThanOrEqual(4);
    expect(Y.traffic.some((r) => r.kind === 'sepeda')).toBe(true);
    expect(Y.traffic.some((r) => r.kind === 'bus' && r.color === '#2f8a4e')).toBe(true);
  });

  it('event mingguan Sunmor UGM & Sekaten aktif pada jadwalnya, momen kota Yogya & proyek Embung Wisata berfungsi', () => {
    // 2026-01-04 = Minggu (weekday 0), 2026-01-02 = Jumat (weekday 5), 2026-01-05 = Senin (weekday 1)
    expect(isSunmorActive({ y: 2026, m: 1, d: 4 }, 8)).toBe(true);
    expect(isSunmorActive({ y: 2026, m: 1, d: 5 }, 8)).toBe(false);
    expect(isSekatenActive({ y: 2026, m: 1, d: 2 }, 20)).toBe(true);
    expect(isSekatenActive({ y: 2026, m: 1, d: 5 }, 20)).toBe(false);

    const g = createNewGame({ seed: 'yogya-full', cityId: 'jakarta', playerName: 'Budi', playerGender: 'bapak', kostName: 'Kost Uji', kostType: 'campur' });
    g.clock.elapsedDays = 3;
    const m = cityMomentOf(g, 'yogyakarta');
    expect(m).not.toBeNull();
    expect(['kopi_joss_likman', 'maba_ugm', 'karawitan_joglo', 'panen_sawah', 'wisata_monjali']).toContain(m!.id);
    const claimRes = applyCommand(g, { type: 'claim_city_moment', cityId: 'yogyakarta' });
    expect(claimRes.ok).toBe(true);
    expect(cityMomentOf(g, 'yogyakarta')).toBeNull();

    // Akuisisi proyek landmark Embung Wisata Sinduadi (Lv 12, Rp 450jt)
    g.progress.xp = 6000;
    g.finance.cash = 600_000_000;
    const rep0 = g.reputation;
    const lmRes = applyCommand(g, { type: 'acquire_landmark', id: 'embung' });
    expect(lmRes.ok).toBe(true);
    expect(hasLandmark(g, 'embung')).toBe(true);
    expect(g.reputation).toBeGreaterThan(rep0);

    // Status aktivitas bangunan Yogyakarta tidak lagi membocorkan teks Jakarta
    const bridgeAct = buildingActivity({ id: 'jbt_kaliurang', type: 'bridge' }, 10, false, 'yogyakarta');
    expect(bridgeAct.note).toContain('Selokan Mataram');
    expect(bridgeAct.note).not.toContain('Kanal Banjir');
    const angkrAct = buildingActivity({ id: 'angkringan', type: 'angkringan' }, 20, false, 'yogyakarta');
    expect(angkrAct.note).toContain('kopi joss');
    const monjaliAct = buildingActivity({ id: 'monjali', type: 'monumen' }, 11, false, 'yogyakarta');
    expect(monjaliAct.note).toContain('Monumen Jogja Kembali');
  });
});
