import { describe, expect, it } from 'vitest';
import { deriveWorld } from '../src/data/worldKit';
import { YOGYAKARTA_SPEC as Y } from '../src/data/worldYogya';
import { isAbuActive, isWisudaActive, WISUDA_MONTHS } from '../src/ui/world/YogyaSeason';
import { ACHIEVEMENTS } from '../src/data/achievements';
import { t } from '../src/i18n';
import { SPEEDS } from '../src/ui/store';

/** Anggaran objek peta: Yogyakarta tidak boleh jauh lebih berat daripada peta Jakarta agar HP kelas bawah tetap lancar. */
describe('anggaran peta Yogyakarta', () => {
  const d = deriveWorld(Y);
  it('jumlah objek gambar wajar', () => {
    const objs = Y.buildings.length + Y.trees.length + Y.traffic.length + d.walkers.length + Y.stalls.length + Y.poles.length;
    expect(objs).toBeLessThan(900);
    expect(Y.trees.length).toBeLessThan(450);
    expect(d.walkers.length).toBeLessThan(120);
  });
  it('wisuda hanya pada bulan wisuda dan jam siang', () => {
    for (let m = 1; m <= 12; m++) expect(isWisudaActive(m, 10)).toBe(WISUDA_MONTHS.includes(m));
    expect(isWisudaActive(2, 22)).toBe(false);
  });
  it('hujan abu aktif hanya sampai hari yang ditentukan', () => {
    expect(isAbuActive(undefined, 10)).toBe(false);
    expect(isAbuActive(16, 10)).toBe(true);
    expect(isAbuActive(16, 17)).toBe(false);
  });
  it('lencana Yogyakarta punya teks', () => {
    for (const id of ['juragan_jogja', 'raja_angkringan', 'juragan_kampus']) {
      expect(ACHIEVEMENTS.some((a) => a.id === id)).toBe(true);
      expect(t(`ach.${id}`)).not.toBe(`ach.${id}`);
      expect(t(`achdesc.${id}`)).not.toBe(`achdesc.${id}`);
    }
  });
  it('kecepatan 24× sudah dihapus', () => {
    expect([...SPEEDS]).toEqual([1, 2, 8]);
  });
});
