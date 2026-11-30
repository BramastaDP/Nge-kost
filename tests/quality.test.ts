import { describe, expect, it } from 'vitest';
import { medianFrame, nextQuality } from '../src/ui/world/quality';

const frames = (ms: number, n = 90): number[] => Array.from({ length: n }, () => ms);

describe('mode hemat otomatis', () => {
  it('masuk mode hemat bila frame lambat, kembali normal hanya bila sudah sangat lancar (histeresis)', () => {
    expect(nextQuality(false, frames(17))).toBe(false); // 60 fps
    expect(nextQuality(false, frames(40))).toBe(true); // 25 fps
    expect(nextQuality(true, frames(24))).toBe(true); // masih di antara: tetap hemat
    expect(nextQuality(true, frames(16))).toBe(false); // lancar lagi
    expect(nextQuality(false, frames(24))).toBe(false); // ambang tengah tak memicu
  });
  it('butuh cukup contoh dan tahan lonjakan sesaat (median, bukan rata-rata)', () => {
    expect(nextQuality(false, frames(80, 10))).toBe(false);
    const spiky = [...frames(16, 85), 500, 500, 500, 500, 500];
    expect(medianFrame(spiky)).toBe(16);
    expect(nextQuality(false, spiky)).toBe(false);
  });
});
