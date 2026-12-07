import { describe, expect, it } from 'vitest';
import { advanceDay } from '../src/engine/game';
import { createNewGame } from '../src/engine/newGame';
import { LIGA_DAYS, ligaGain, ligaReward, ligaRivals, ligaStanding } from '../src/systems/liga';
import type { GameState } from '../src/engine/types';

const mk = (seed = 'LG'): GameState => createNewGame({ seed, playerName: 'Bu Sri', playerGender: 'ibu', kostName: 'Kost Melati', kostType: 'campur', difficulty: 'normal', mode: 'cerita', cityId: 'jakarta' });
const days = (g: GameState, n: number): void => { for (let i = 0; i < n; i++) advanceDay(g); };

describe('Liga Juragan', () => {
  it('musim dimulai setelah hari pertama dengan 6 pesaing deterministik', () => {
    const a = mk(), b = mk();
    days(a, 2); days(b, 2);
    expect(a.liga?.season).toBe(1);
    expect(a.liga!.rivals).toHaveLength(6);
    expect(JSON.stringify(a.liga)).toBe(JSON.stringify(b.liga));
    expect(ligaRivals('LG', 1)).toEqual(ligaRivals('LG', 1));
    expect(ligaRivals('LG', 1)).not.toEqual(ligaRivals('LG', 2));
  });
  it('papan peringkat memuat pemain dan pesaing, terurut menurun', () => {
    const g = mk();
    days(g, 30);
    const rows = ligaStanding(g);
    expect(rows).toHaveLength(7);
    expect(rows.filter((r) => r.player)).toHaveLength(1);
    for (let i = 1; i < rows.length; i++) expect(rows[i - 1]!.gain).toBeGreaterThanOrEqual(rows[i]!.gain);
  });
  it('musim selesai tiap 90 hari: riwayat tercatat, musim baru dimulai, hadiah sesuai peringkat', () => {
    const g = mk();
    days(g, 2);
    const start = g.liga!.startDay;
    days(g, LIGA_DAYS + 1);
    expect(g.liga!.season).toBe(2);
    expect(g.liga!.history).toHaveLength(1);
    expect(g.liga!.history[0]!.season).toBe(1);
    expect(g.liga!.startDay).toBeGreaterThanOrEqual(start + LIGA_DAYS);
    expect(g.inbox.some((m) => m.textKey.startsWith('msg.liga.'))).toBe(true);
  });
  it('hadiah naik untuk peringkat lebih baik dan nol di luar tiga besar; skala dengan kekayaan', () => {
    const r1 = ligaReward(100_000_000, 1), r2 = ligaReward(100_000_000, 2), r3 = ligaReward(100_000_000, 3), r4 = ligaReward(100_000_000, 4);
    expect(r1.cash).toBeGreaterThan(r2.cash);
    expect(r2.cash).toBeGreaterThan(r3.cash);
    expect(r4.cash).toBe(0);
    expect(ligaReward(10_000_000_000, 1).cash).toBeGreaterThan(r1.cash);
  });
  it('pertumbuhan pemain dihitung relatif terhadap kekayaan awal', () => {
    const g = mk();
    days(g, 2);
    expect(Math.abs(ligaGain(g, g.liga!))).toBeLessThan(0.5);
  });
});
