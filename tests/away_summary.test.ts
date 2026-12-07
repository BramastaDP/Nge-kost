import { describe, expect, it } from 'vitest';
import { advanceDay } from '../src/engine/game';
import { createNewGame } from '../src/engine/newGame';
import { awayReport, awayWorthShowing, snapshotAway } from '../src/systems/awaySummary';
import type { GameState } from '../src/engine/types';

const mk = (): GameState => createNewGame({ seed: 'AW', playerName: 'Bu Sri', playerGender: 'ibu', kostName: 'Kost Melati', kostType: 'campur', difficulty: 'normal', mode: 'cerita', cityId: 'jakarta' });

describe('ringkasan selamat datang kembali', () => {
  it('mencatat perubahan kas, pesan baru, dan calon yang menunggu', () => {
    const g = mk();
    advanceDay(g);
    const snap = snapshotAway(g);
    for (let i = 0; i < 6; i++) advanceDay(g);
    const r = awayReport(snap, g, 6);
    expect(r.days).toBe(6);
    expect(r.cashDelta).toBe(g.finance.cash - snap.cash);
    expect(r.newMessages).toBeGreaterThanOrEqual(0);
    expect(r.prospectsWaiting).toBe(g.prospects.length);
    expect(awayWorthShowing(r)).toBe(true);
  });
  it('kepergian singkat tanpa kabar tidak memunculkan jendela', () => {
    const g = mk();
    advanceDay(g);
    const snap = snapshotAway(g);
    const r = awayReport(snap, g, 1);
    r.newMessages = 0; r.prospectsWaiting = 0; r.pondokProspects = 0;
    expect(awayWorthShowing(r)).toBe(false);
  });
});
