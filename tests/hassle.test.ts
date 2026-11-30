import { describe, expect, it } from 'vitest';
import { createNewGame } from '../src/engine/newGame';
import { Rng } from '../src/engine/rng';
import { generateProfile } from '../src/systems/tenants';
import { hassleLevel } from '../src/systems/prospects';

describe('kerepotan calon penghuni', () => {
  it('ketiga tingkat muncul dengan sebaran wajar dan konsisten dengan skor', () => {
    const g = createNewGame({ seed: 'hassle', playerName: 'X', playerGender: 'ibu', kostName: 'K', kostType: 'campur', difficulty: 'normal', mode: 'bebas' });
    const rng = new Rng(g.rng);
    const count = { ringan: 0, sedang: 0, repot: 0 };
    for (let i = 0; i < 600; i++) count[hassleLevel(generateProfile(rng, g, {}))]++;
    for (const k of ['ringan', 'sedang', 'repot'] as const) expect(count[k], k).toBeGreaterThan(30);
    expect(count.repot).toBeLessThan(count.ringan + count.sedang);
  });
  it('patuh dan sabar = ringan; membangkang dan tak sabar dengan banyak kebiasaan = repot', () => {
    expect(hassleLevel({ compliance: 95, patience: 90, traits: [], habits: [], sociability: 40 })).toBe('ringan');
    expect(hassleLevel({ compliance: 20, patience: 25, traits: ['a', 'b'], habits: ['x', 'y', 'z'], sociability: 90 })).toBe('repot');
  });
});
