import { describe, expect, it } from 'vitest';
import { gradeAt, parseColor, sunAt, tintSky, weatherAt } from '../src/ui/world/weather';

const days = (month: number, n = 31) => Array.from({ length: n }, (_, i) => ({ y: 2026, m: month, d: i + 1 }));

describe('cuaca tampilan', () => {
  it('deterministik: tanggal dan jam yang sama selalu memberi cuaca yang sama', () => {
    const d = { y: 2026, m: 1, d: 12 };
    expect(weatherAt(d, 15)).toEqual(weatherAt(d, 15));
  });
  it('nilai selalu dalam batas', () => {
    for (const m of [1, 4, 8, 12]) for (const d of days(m, 28)) for (const h of [0, 5, 9, 13, 15, 17, 21, 23.9]) {
      const w = weatherAt(d, h);
      expect(w.rain).toBeGreaterThanOrEqual(0);
      expect(w.rain).toBeLessThanOrEqual(1);
      expect(w.fog).toBeGreaterThanOrEqual(0);
      expect(w.fog).toBeLessThanOrEqual(1);
    }
  });
  it('musim hujan: banyak hari hujan tapi hanya beberapa jam, bukan sepanjang hari', () => {
    let rainyDays = 0, rainyHours = 0, samples = 0;
    for (const d of days(1)) {
      let any = false;
      for (let h = 0; h < 24; h += 0.5) { samples++; if (weatherAt(d, h).rain > 0.05) { any = true; rainyHours += 0.5; } }
      if (any) rainyDays++;
    }
    expect(rainyDays).toBeGreaterThan(10);
    expect(rainyDays).toBeLessThan(26);
    expect(rainyHours / 31).toBeLessThan(5); // rata-rata jam hujan per hari masih sedikit
    expect(samples).toBeGreaterThan(0);
  });
  it('musim kemarau hampir selalu cerah', () => {
    let rainyDays = 0;
    for (const d of days(8)) if ([...Array(48).keys()].some((i) => weatherAt(d, i / 2).rain > 0.05)) rainyDays++;
    expect(rainyDays).toBeLessThan(8);
  });
  it('malam hari tidak hujan (hujan hanya siang-sore)', () => {
    for (const d of days(1)) {
      expect(weatherAt(d, 2).rain).toBe(0);
      expect(weatherAt(d, 23).rain).toBe(0);
    }
  });
  it('banjir memaksa hujan deras dan menandai genangan; mati listrik menandai padam', () => {
    const w = weatherAt({ y: 2026, m: 8, d: 3 }, 3, { banjir: true, mati_listrik: true });
    expect(w.rain).toBeGreaterThanOrEqual(0.9);
    expect(w.flood).toBe(true);
    expect(w.blackout).toBe(true);
    expect(weatherAt({ y: 2026, m: 8, d: 3 }, 3).flood).toBe(false);
  });
  it('petir hanya saat hujan deras dan tidak selalu', () => {
    let storms = 0, heavy = 0;
    for (const m of [1, 2, 12]) for (const d of days(m)) for (let h = 12; h < 20; h += 0.25) {
      const w = weatherAt(d, h);
      if (w.storm) { storms++; expect(w.rain).toBeGreaterThan(0.7); }
      if (w.rain > 0.7) heavy++;
    }
    expect(storms).toBeGreaterThan(0);
    expect(storms).toBeLessThan(heavy);
  });
  it('kabut paling tebal pagi buta dan hilang di siang hari', () => {
    const d = { y: 2026, m: 1, d: 5 };
    expect(weatherAt(d, 5).fog).toBeGreaterThan(weatherAt(d, 8).fog);
    expect(weatherAt(d, 11).fog).toBe(0);
  });
  it('musim perayaan menghias kota sesuai tanggal', () => {
    expect(weatherAt({ y: 2026, m: 8, d: 17 }, 12).festive).toContain('agustusan');
    expect(weatherAt({ y: 2026, m: 12, d: 25 }, 12).festive).toContain('natal');
    expect(weatherAt({ y: 2026, m: 6, d: 10 }, 12).festive).toEqual([]);
  });
});

describe('matahari dan suasana', () => {
  it('bayangan pagi ke kiri, sore ke kanan, dan paling pendek di siang bolong', () => {
    expect(sunAt(7).dx).toBeLessThan(0);
    expect(sunAt(17).dx).toBeGreaterThan(0);
    expect(Math.abs(sunAt(12).dx)).toBeLessThan(2);
    expect(sunAt(12).scale).toBeLessThan(sunAt(7).scale);
    expect(sunAt(12).scale).toBeLessThan(sunAt(17.5).scale);
  });
  it('tidak ada bayangan matahari di malam hari', () => {
    expect(sunAt(22).alpha).toBe(0);
    expect(sunAt(3).alpha).toBe(0);
    expect(sunAt(12).alpha).toBeGreaterThan(0);
  });
  it('penyetel warna: hangat saat fajar dan sore, nol di siang dan malam', () => {
    expect(gradeAt(5.5).alpha).toBeGreaterThan(0);
    expect(gradeAt(17.5).alpha).toBeGreaterThan(0);
    expect(gradeAt(18.8).color).toBe('150,100,200');
    expect(gradeAt(12).alpha).toBe(0);
    expect(gradeAt(23).alpha).toBe(0);
  });
  it('langit meredup dan keabu-abuan saat hujan, untuk format hex maupun rgb()', () => {
    expect(tintSky('#4da3e6', 0)).toBe('#4da3e6');
    expect(tintSky('rgb(77,163,230)', 0)).toBe('rgb(77,163,230)');
    for (const c of ['#4da3e6', 'rgb(77,163,230)']) {
      const wet = tintSky(c, 1);
      expect(wet).toMatch(/^rgb\(\d+,\d+,\d+\)$/);
      expect(wet).not.toContain('NaN');
      const [r, g, b] = parseColor(wet);
      expect(g).toBeGreaterThan(r); // masih kebiruan
      expect(b).toBeLessThan(230); // lebih redup
    }
  });
  it('parseColor membaca kedua format', () => {
    expect(parseColor('#102030')).toEqual([16, 32, 48]);
    expect(parseColor('rgb(1, 2, 3)')).toEqual([1, 2, 3]);
  });
});

import { focusPoint } from '../src/ui/world/WorldMap';
import { markersOf } from '../src/ui/world/seasonal';

describe('penanda dan fokus kamera', () => {
  it('penanda hanya untuk hal yang perlu perhatian, berurutan dari yang paling mendesak', () => {
    expect(markersOf({ events: 0, prospects: 0, overdue: 0 })).toEqual([]);
    const all = markersOf({ events: 2, prospects: 1, overdue: 3 });
    expect(all.map((m) => m.id)).toEqual(['pesan', 'calon', 'keuangan']);
    expect(all.map((m) => m.count)).toEqual([2, 1, 3]);
    expect(markersOf({ events: 0, prospects: 4, overdue: 0 }).map((m) => m.id)).toEqual(['calon']);
  });
  it('fokus kamera untuk lahan, bangunan, parkir, dan kost; selain itu tidak ada', () => {
    const fp = { x: 6, y: 7, w: 3, d: 2 };
    expect(focusPoint('lot:lot_belakang', fp)).not.toBeNull();
    expect(focusPoint('obj:kampus', fp)).not.toBeNull();
    expect(focusPoint('parking', fp)).not.toBeNull();
    expect(focusPoint('room:room_1', fp)).not.toBeNull();
    expect(focusPoint('lot:tidak_ada', fp)).toBeNull();
    expect(focusPoint('keuangan', fp)).toBeNull();
  });
});
