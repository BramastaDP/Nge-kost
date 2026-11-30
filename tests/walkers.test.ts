import { describe, expect, it } from 'vitest';
import { BUILDINGS, WALKERS, type Walker } from '../src/data/world';
import { depthKey } from '../src/engine/iso';
import { walkerBands, walkerPosition } from '../src/ui/world/walkers';

const occ = BUILDINGS.filter((b) => b.type !== 'bridge').map((b) => ({ x: b.x, y: b.y, w: b.w, d: b.d, key: depthKey(b) }));
const w = (over: Partial<Walker>): Walker => ({ id: 't', from: [0.5, 6.27], to: [7.5, 6.27], dur: 30, delay: 0, shirt: '#fff', ...over });

describe('pejalan dan urutan kedalaman', () => {
  it('pejalan di belakang rumah (trotoar utara) dibagi pita: di belakang rumah lalu di depannya', () => {
    // rumah h1 (0,7,2,2) berkunci 11; kaki pejalan (x+y) melewati 11 di tengah jalurnya
    const bands = walkerBands(w({}), occ);
    expect(bands.length).toBeGreaterThanOrEqual(2);
    expect(bands[0]!.lo).toBe(-Infinity);
    for (let i = 1; i < bands.length; i++) expect(bands[i]!.lo).toBe(bands[i - 1]!.hi); // pita bersambung tanpa celah
    expect(bands.at(-1)!.hi).toBe(Infinity);
    expect(bands.some((b) => b.lo === 11 || b.hi === 11)).toBe(true);
  });

  it('pejalan jauh dari bangunan hanya punya satu salinan (hemat)', () => {
    const far = walkerBands(w({ id: 'far', from: [0.5, 25.3], to: [3.5, 25.3] }), occ.filter((o) => o.y < 20));
    expect(far).toHaveLength(1);
  });

  it('kunci urutan salinan berada tepat setelah benda yang dilewati, supaya digambar di depannya', () => {
    const bands = walkerBands(w({}), occ);
    for (const b of bands.slice(1)) expect(b.key).toBeCloseTo(b.lo + 0.001, 5);
  });

  it('setiap titik jalur jatuh tepat di satu pita (tidak hilang, tidak ganda)', () => {
    for (const wk of WALKERS) {
      const bands = walkerBands(wk, occ);
      for (let i = 0; i <= 30; i++) {
        const x = wk.from[0] + ((wk.to[0] - wk.from[0]) * i) / 30, y = wk.from[1] + ((wk.to[1] - wk.from[1]) * i) / 30;
        const d = x + y;
        expect(bands.filter((b) => d >= b.lo && d < b.hi).length, `${wk.id} @${i}`).toBe(1);
      }
    }
  });

  it('gerak bolak-balik lurus dan mulus: berbalik di ujung jalur dan kembali ke awal setelah dua kali durasi', () => {
    const wk = w({ delay: 0 });
    const a = walkerPosition(wk, 0, 0), mid = walkerPosition(wk, 30_000, 0), back = walkerPosition(wk, 45_000, 0);
    expect(a.forward).toBe(true);
    expect(mid.x).toBeGreaterThan(7.0); // di ujung tujuan pada t = dur
    expect(back.forward).toBe(false);
    expect(back.x).toBeLessThan(mid.x);
  });
});
