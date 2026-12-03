import { describe, expect, it } from 'vitest';
import { boxFaces, depthKey, project, shade, unproject } from '../src/engine/iso';
import { clampCamera, MAX_ZOOM, MIN_ZOOM, panBy, screenToWorld, zoomAt } from '../src/ui/world/camera';

describe('isometrik', () => {
  it('proyeksi 2:1 dan kembalinya', () => {
    expect(project(0, 0)).toEqual({ sx: 0, sy: 0 });
    expect(project(1, 0)).toEqual({ sx: 32, sy: 16 });
    expect(project(0, 1)).toEqual({ sx: -32, sy: 16 });
    expect(project(2, 2, 10).sy).toBe(64 - 10);
    const p = project(5.5, 3.25);
    const u = unproject(p.sx, p.sy);
    expect(u.x).toBeCloseTo(5.5);
    expect(u.y).toBeCloseTo(3.25);
  });
  it('kotak punya tiga wajah yang terlihat', () => {
    const f = boxFaces(0, 0, 1, 1, 20);
    expect(f.top.split(' ')).toHaveLength(4);
    expect(f.left.split(' ')).toHaveLength(4);
    expect(f.right.split(' ')).toHaveLength(4);
    // wajah atas lebih tinggi 20px dari dasar
    expect(f.top.startsWith('0,-20')).toBe(true);
  });
  it('objek yang lebih dekat ke penonton digambar belakangan', () => {
    expect(depthKey({ x: 0, y: 0, w: 1, d: 1 })).toBeLessThan(depthKey({ x: 3, y: 3, w: 1, d: 1 }));
  });
  it('shade menggelapkan dan memformat heksa', () => {
    expect(shade('#ffffff', 0.5)).toBe('#808080');
    expect(shade('#102030', 1)).toBe('#102030');
  });
});

describe('kamera', () => {
  const vw = 400;
  const vh = 800;
  it('zoom menjaga titik jangkar tetap', () => {
    const c = { x: 100, y: 50, zoom: 1 };
    const before = screenToWorld(c, 120, 300, vw, vh);
    const z = zoomAt(c, 1.8, 120, 300, vw, vh);
    const after = screenToWorld(z, 120, 300, vw, vh);
    expect(z.zoom).toBeCloseTo(1.8);
    expect(after.x).toBeCloseTo(before.x);
    expect(after.y).toBeCloseTo(before.y);
  });
  it('zoom dibatasi', () => {
    expect(zoomAt({ x: 0, y: 0, zoom: 1 }, 100, 0, 0, vw, vh).zoom).toBeLessThanOrEqual(MAX_ZOOM);
    expect(zoomAt({ x: 0, y: 0, zoom: 1 }, 0.001, 0, 0, vw, vh).zoom).toBeGreaterThanOrEqual(MIN_ZOOM);
  });
  it('geser mengikuti jari dan memperhitungkan zoom', () => {
    expect(panBy({ x: 0, y: 0, zoom: 2 }, 40, -20)).toEqual({ x: -20, y: 10, zoom: 2 });
  });
  it('kamera dijepit dalam batas peta', () => {
    const c = clampCamera({ x: 9999, y: -9999, zoom: 1 }, { minX: -100, maxX: 100, minY: 0, maxY: 50 });
    expect(c).toEqual({ x: 100, y: 0, zoom: 1 });
  });
});
