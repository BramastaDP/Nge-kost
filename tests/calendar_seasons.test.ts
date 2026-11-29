import { describe, expect, it } from 'vitest';
import { idulFitriIn, seasonFraction, seasonProspectMult, seasonWeightMult, seasonsOn } from '../src/data/calendar';

describe('kalender musiman', () => {
  it('Idul Fitri 2026 jatuh 20 Maret, 2027 sekitar 9–10 Maret (perkiraan)', () => {
    expect(idulFitriIn(2026)).toContainEqual({ y: 2026, m: 3, d: 20 });
    const e27 = idulFitriIn(2027)[0]!;
    expect(e27.m).toBe(3);
    expect(e27.d).toBeGreaterThanOrEqual(8);
    expect(e27.d).toBeLessThanOrEqual(11);
  });
  it('Ramadan 2026 mencakup awal Maret, dan tahun-tahun berikutnya maju ±11 hari', () => {
    expect(seasonsOn({ y: 2026, m: 3, d: 1 }).has('ramadan')).toBe(true);
    expect(seasonsOn({ y: 2026, m: 5, d: 1 }).has('ramadan')).toBe(false);
    expect(seasonsOn({ y: 2027, m: 2, d: 20 }).has('ramadan')).toBe(true);
    expect(seasonsOn({ y: 2027, m: 3, d: 20 }).has('ramadan')).toBe(false);
  });
  it('Lebaran meliputi mudik sebelum dan arus balik sesudah Idul Fitri', () => {
    expect(seasonsOn({ y: 2026, m: 3, d: 14 }).has('lebaran')).toBe(true);
    expect(seasonsOn({ y: 2026, m: 3, d: 25 }).has('lebaran')).toBe(true);
    expect(seasonsOn({ y: 2026, m: 4, d: 10 }).has('lebaran')).toBe(false);
  });
  it('Idul Adha ±68 hari setelah Idul Fitri (27 Mei 2026)', () => {
    expect(seasonsOn({ y: 2026, m: 5, d: 27 }).has('idul_adha')).toBe(true);
  });
  it('musim tetap: Agustusan, Natal, Imlek, tahun ajaran, hujan, kemarau', () => {
    expect(seasonsOn({ y: 2026, m: 8, d: 16 }).has('agustusan')).toBe(true);
    expect(seasonsOn({ y: 2026, m: 12, d: 24 }).has('natal')).toBe(true);
    expect(seasonsOn({ y: 2026, m: 2, d: 17 }).has('imlek')).toBe(true);
    expect(seasonsOn({ y: 2026, m: 8, d: 1 }).has('tahun_ajaran')).toBe(true);
    expect(seasonsOn({ y: 2026, m: 1, d: 15 }).has('hujan')).toBe(true);
    expect(seasonsOn({ y: 2026, m: 7, d: 15 }).has('kemarau')).toBe(true);
  });
  it('laju calon penghuni: tahun ajaran rebutan, Lebaran sepi', () => {
    expect(seasonProspectMult({ y: 2026, m: 8, d: 1 })).toBeGreaterThanOrEqual(2);
    expect(seasonProspectMult({ y: 2026, m: 3, d: 22 })).toBeLessThan(0.5);
    expect(seasonProspectMult({ y: 2026, m: 10, d: 5 })).toBe(1);
  });
  it('bobot musiman: jendela sempit didorong kuat, musim panjang hampir tidak', () => {
    expect(seasonFraction(['natal'])).toBeLessThan(0.05);
    expect(seasonWeightMult(['natal'])).toBeGreaterThan(seasonWeightMult(['tahun_ajaran']));
    expect(seasonWeightMult(['tahun_ajaran'])).toBeGreaterThan(seasonWeightMult(['hujan']));
    expect(seasonWeightMult(['hujan'])).toBeLessThanOrEqual(1.5);
    for (const id of ['natal', 'lebaran', 'ramadan'] as const) expect(seasonWeightMult([id])).toBeLessThanOrEqual(14);
  });
});
