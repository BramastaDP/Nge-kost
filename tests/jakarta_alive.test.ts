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

describe('momen bercabang', () => {
  const findDay = (g: GameState, id: string): boolean => {
    for (let d = 1; d < 400; d++) {
      g.clock.elapsedDays = d;
      g.world.lastMomentDay = undefined;
      if (cityMomentOf(g, 'jakarta')?.id === id) return true;
    }
    return false;
  };
  it('pilihan menentukan imbalan dan pilihan di luar jangkauan ditolak', () => {
    const g1 = mk(), g2 = mk();
    expect(findDay(g1, 'banjir_kiriman')).toBe(true);
    expect(findDay(g2, 'banjir_kiriman')).toBe(true);
    expect(applyCommand(g1, { type: 'claim_city_moment', cityId: 'jakarta', choice: 9 })).toMatchObject({ ok: false, error: 'err.bad_choice' });
    expect(applyCommand(g1, { type: 'claim_city_moment', cityId: 'jakarta', choice: 0 }).ok).toBe(true);
    expect(applyCommand(g2, { type: 'claim_city_moment', cityId: 'jakarta', choice: 1 }).ok).toBe(true);
    expect(g1.world.rtRep).toBe(4);
    expect(g2.world.rtRep).toBe(2);
  });
  it('momen tanpa pilihan tetap bisa diambil seperti biasa', () => {
    const g = mk();
    expect(findDay(g, 'bakso_gang')).toBe(true);
    expect(applyCommand(g, { type: 'claim_city_moment', cityId: 'jakarta' }).ok).toBe(true);
  });
});

describe('proyek kota Jakarta: taman warga dan futsal', () => {
  it('bisa diakuisisi sesuai level dan uang, menaikkan RT dan minat, lalu memberi pendapatan pasif', () => {
    const g = mk();
    g.finance.cash = 500_000_000;
    expect(applyCommand(g, { type: 'acquire_landmark', id: 'taman' })).toMatchObject({ ok: false, error: 'err.need_level' });
    g.progress.xp = 5_000_000;
    const before = landmarkMultipliers(g).prospectMult;
    expect(applyCommand(g, { type: 'acquire_landmark', id: 'taman' }).ok).toBe(true);
    expect(applyCommand(g, { type: 'acquire_landmark', id: 'taman' })).toMatchObject({ ok: false, error: 'err.already_unlocked' });
    expect(applyCommand(g, { type: 'acquire_landmark', id: 'futsal' }).ok).toBe(true);
    expect(g.world.rtRep).toBe(14);
    expect(landmarkMultipliers(g).prospectMult).toBeGreaterThan(before * 1.03);
  });
});

describe('Dana Kampung (pengeluaran akhir permainan)', () => {
  it('menyumbang menaikkan RT dan reputasi, memotong kas, dan punya jeda', async () => {
    const { DANA_COOLDOWN_DAYS } = await import('../src/systems/cityMoments');
    const g = mk();
    g.finance.cash = 10_000_000_000;
    const cash = g.finance.cash;
    expect(applyCommand(g, { type: 'donate_dana', tier: 1 }).ok).toBe(true);
    expect(g.finance.cash).toBeLessThan(cash - 400_000_000);
    expect(g.world.rtRep).toBe(8);
    expect(applyCommand(g, { type: 'donate_dana', tier: 0 })).toMatchObject({ ok: false, error: 'err.cooldown' });
    g.clock.elapsedDays += DANA_COOLDOWN_DAYS;
    expect(applyCommand(g, { type: 'donate_dana', tier: 0 }).ok).toBe(true);
    expect(applyCommand(g, { type: 'donate_dana', tier: 9 })).toMatchObject({ ok: false, error: 'err.bad_choice' });
    g.clock.elapsedDays += DANA_COOLDOWN_DAYS;
    g.finance.cash = 1;
    expect(applyCommand(g, { type: 'donate_dana', tier: 2 })).toMatchObject({ ok: false, error: 'err.no_cash' });
  });
});

describe('proyek raksasa', () => {
  it('yayasan, klinik, menara: butuh level dan uang besar, memberi RT dan pendapatan pasif', () => {
    const g = mk();
    g.finance.cash = 100_000_000_000;
    expect(applyCommand(g, { type: 'acquire_landmark', id: 'menara' })).toMatchObject({ ok: false, error: 'err.need_level' });
    g.progress.xp = 50_000_000;
    for (const id of ['yayasan', 'klinik', 'menara'] as const) expect(applyCommand(g, { type: 'acquire_landmark', id }).ok, id).toBe(true);
    expect(g.world.rtRep).toBe(75);
    expect(landmarkMultipliers(g).prospectMult).toBeGreaterThan(1.3);
    g.finance.cash = 1;
    g.progress.xp = 50_000_000;
  });
});
