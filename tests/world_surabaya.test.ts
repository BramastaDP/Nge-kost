import { describe, expect, it } from 'vitest';
import { deriveWorld, WORLD_H, WORLD_W, type Rect } from '../src/data/worldKit';
import { SURABAYA_SPEC as B } from '../src/data/worldSurabaya';
import { activeWorldId, allLots, buildGrid, LOTS, lotCityId, setActiveWorld } from '../src/data/world';

const overlap = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.d && b.y < a.y + a.d;

describe('peta Surabaya', () => {
  const d = deriveWorld(B);
  const g = d.grid();

  it('bangunan, kavling, kost, dan parkir di dalam peta dan tidak saling menimpa', () => {
    const rects: { id: string; r: Rect }[] = [
      ...B.buildings.map((b) => ({ id: b.id, r: { x: b.x, y: b.y, w: b.w, d: b.d } })),
      ...B.lots.map((l) => ({ id: l.id, r: { x: l.x, y: l.y, w: l.w, d: l.d } })),
      { id: 'kost', r: { x: B.kostSpot.x, y: B.kostSpot.y, w: 5, d: B.kostSpot.d } },
      { id: 'parkir', r: { x: B.parking.x, y: B.parking.y, w: B.parking.w, d: B.parking.d } },
      { id: 'pos', r: { x: B.guardPost.x, y: B.guardPost.y, w: 1, d: 1 } },
    ];
    for (const { id, r } of rects) expect(r.x >= 0 && r.y >= 0 && r.x + r.w <= WORLD_W && r.y + r.d <= WORLD_H, `${id} di luar peta`).toBe(true);
    const clashes: string[] = [];
    for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) if (overlap(rects[i]!.r, rects[j]!.r)) clashes.push(`${rects[i]!.id}×${rects[j]!.id}`);
    expect(clashes).toEqual([]);
    expect(new Set(rects.map((x) => x.id)).size).toBe(rects.length);
  });

  it('bangunan tidak berdiri di jalan/air (kecuali jembatan, halte); kavling hanya di tanah kosong', () => {
    for (const b of B.buildings) {
      for (let y = b.y; y < b.y + b.d; y++) for (let x = b.x; x < b.x + b.w; x++) {
        const c = g[y]![x]!;
        if (b.type === 'bridge') continue;
        expect(c === '#' || c === '~' || c === 's', `${b.id} menimpa ${c} di ${x},${y}`).toBe(false);
        if (c === '=') expect(['halte', 'billboard'].includes(b.type), `${b.id} (${b.type}) di trotoar ${x},${y}`).toBe(true);
      }
    }
    for (const l of B.lots) for (let y = l.y; y < l.y + l.d; y++) for (let x = l.x; x < l.x + l.w; x++) expect(g[y]![x], `${l.id} ${x},${y}`).toBe('d');
  });

  it('kavling berawalan lot_sb_, harga wajar, dan terbaca milik Bandung', () => {
    expect(B.lots.length).toBeGreaterThanOrEqual(10);
    for (const l of B.lots) {
      expect(l.id.startsWith('lot_sb_')).toBe(true);
      expect(l.price).toBeGreaterThan(40_000_000);
      expect(l.price).toBeLessThan(130_000_000);
      expect(lotCityId(l.id)).toBe('surabaya');
    }
    expect(allLots().length).toBeGreaterThan(B.lots.length);
  });

  it('lalu lintas di aspal, lampu di trotoar, ada angkot dan persimpangan', () => {
    for (const r of B.traffic) {
      const mid = Math.floor((r.from + r.to) / 2);
      const fixed = Math.floor(r.lane);
      const c = r.axis === 'x' ? g[fixed]![mid] : g[mid]![fixed];
      expect(c, `${r.id} bukan aspal`).toMatch(/[#]/);
    }
    for (const s of B.signals) expect(g[s.y]![s.x], `lampu ${s.x},${s.y}`).toBe('=');
    expect(B.traffic.some((r) => r.kind === 'angkot')).toBe(true);
    expect(B.crossings.x.length).toBeGreaterThanOrEqual(3);
  });

  it('khas Surabaya: pelabuhan, Tugu Pahlawan, Tunjungan Plaza, Kali Mas; tanpa fitur Jakarta', () => {
    expect(B.buildings.some((b) => /ITS/.test(b.label ?? ''))).toBe(true);
    expect(B.buildings.some((b) => b.id === 'tugu_pahlawan')).toBe(true);
    expect(B.buildings.some((b) => b.id === 'tp' && b.type === 'mall')).toBe(true);
    expect(g.flat().filter((c) => c === '~').length).toBeGreaterThan(50);
    expect(B.features).toEqual({ busway: false, mrt: false, cfd: false, nightMarket: false, flood: false, north: false });
    expect(d.walkers.some((w) => w.kind === 'mahasiswa')).toBe(true);
    expect(d.lamps.length).toBeGreaterThan(15);
  });

  it('mengganti dunia aktif ke Surabaya lalu kembali ke Jakarta', () => {
    const jak = LOTS.length, jakGrid = buildGrid().flat().join('');
    setActiveWorld('surabaya');
    expect(activeWorldId()).toBe('surabaya');
    expect(LOTS.length).toBe(B.lots.length);
    setActiveWorld('jakarta');
    expect(LOTS.length).toBe(jak);
    expect(buildGrid().flat().join('')).toBe(jakGrid);
  });
});
