import { describe, expect, it } from 'vitest';
import { applyCommand } from '../src/engine/commands';
import { createNewGame } from '../src/engine/newGame';
import { cityMomentOf, JAKARTA_FESTIVALS, rtProspectBonus, rtRank } from '../src/systems/cityMoments';
import { festivalActive } from '../src/ui/world/JakartaFestival';
import { landmarkMultipliers } from '../src/systems/expansion';
import type { GameState } from '../src/engine/types';

const mk = (): GameState => createNewGame({ seed: 'JK', playerName: 'Bu Sri', playerGender: 'ibu', kostName: 'Kost Melati', kostType: 'campur', difficulty: 'normal', mode: 'cerita', cityId: 'jakarta' });

describe('Jakarta makin hidup', () => {
  it('festival 17-an muncul sebagai momen tahunan dan hanya bisa diambil sekali per tahun', () => {
    const g = mk();
    g.clock.date = { y: 2026, m: 8, d: 12 };
    g.clock.elapsedDays = 5;
    const m = cityMomentOf(g, 'jakarta');
    expect(m?.festival).toBe('agustusan');
    expect(applyCommand(g, { type: 'claim_city_moment', cityId: 'jakarta' }).ok).toBe(true);
    expect(g.world.festivalClaims?.agustusan).toBe(2026);
    g.clock.elapsedDays = 6;
    expect(cityMomentOf(g, 'jakarta')?.festival).toBeUndefined();
    g.clock.date = { y: 2027, m: 8, d: 12 };
    g.clock.elapsedDays = 400;
    expect(cityMomentOf(g, 'jakarta')?.festival).toBe('agustusan');
  });
  it('momen kota menaikkan reputasi lingkungan dan menambah minat calon penghuni', () => {
    const g = mk();
    g.clock.elapsedDays = 3;
    expect(rtRank(g).key).toBe('baru');
    const before = landmarkMultipliers(g).prospectMult;
    expect(applyCommand(g, { type: 'claim_city_moment', cityId: 'jakarta' }).ok).toBe(true);
    expect(g.world.rtRep).toBeGreaterThan(0);
    expect(g.stats.moments).toBe(1);
    expect(landmarkMultipliers(g).prospectMult).toBeGreaterThan(before);
    g.world.rtRep = 100;
    expect(rtRank(g).key).toBe('sesepuh');
    expect(rtProspectBonus(g)).toBeCloseTo(1.08, 5);
  });
  it('overlay festival hanya pada jam dan musim yang sesuai', () => {
    expect(festivalActive(['agustusan'], 10)).toBe('agustusan');
    expect(festivalActive(['agustusan'], 20)).toBeNull();
    expect(festivalActive(['ramadan'], 17)).toBe('ramadan');
    expect(festivalActive(['ramadan'], 9)).toBeNull();
    expect(festivalActive([], 12)).toBeNull();
  });
  it('data festival lengkap', () => {
    expect(JAKARTA_FESTIVALS.map((f) => f.festival).sort()).toEqual(['agustusan', 'imlek', 'natal', 'ramadan']);
    for (const f of JAKARTA_FESTIVALS) expect(f.cash).toBeGreaterThan(0);
  });
});
