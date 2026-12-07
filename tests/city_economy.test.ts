import { describe, expect, it } from 'vitest';
import { seasonOf, kostSeasonMult, rivalRateMult } from '../src/systems/cityEconomy';
import { catalogOf } from '../src/data/invest';

describe('ekonomi kota', () => {
  it('Bandung punya musim yang lebih ringan dari Yogyakarta', () => {
    for (let m = 1; m <= 12; m++) {
      const b = seasonOf('bandung', m)!;
      const y = seasonOf('yogyakarta', m)!;
      expect(b).not.toBeNull();
      expect(Math.abs(b.kost - 1)).toBeLessThanOrEqual(Math.abs(y.kost - 1) + 1e-9);
    }
    expect(seasonOf('surabaya', 1)).not.toBeNull();
    expect(seasonOf('jakarta', 1)).toBeNull();
  });
  it('Yogyakarta punya musim, Jakarta tidak', () => {
    let yg = 0;
    for (let m = 0; m < 12; m++) {
      if (seasonOf('yogyakarta', m)) yg++;
      expect(seasonOf('jakarta', m)).toBeNull();
      expect(kostSeasonMult('jakarta', m)).toBe(1);
    }
    expect(yg).toBeGreaterThan(0);
  });
  it('katalog usaha berbeda per kota', () => {
    const j = catalogOf('jakarta').map((b) => b.id);
    const y = catalogOf('yogyakarta').map((b) => b.id);
    expect(y).toContain('angkringan');
    expect(j).not.toContain('angkringan');
    expect(typeof rivalRateMult('yogyakarta', 'angkringan')).toBe('number');
  });
});
