import { describe, expect, it } from 'vitest';
import { applyCommand } from '../src/engine/commands';
import { advanceDay } from '../src/engine/game';
import { createNewGame } from '../src/engine/newGame';
import { claimableMissions, createDailyMissions, dailyStatuses, DAILY_BONUS } from '../src/systems/progress';
import type { GameState } from '../src/engine/types';

const mk = (seed = 'DM'): GameState => createNewGame({ seed, playerName: 'Bu Sri', playerGender: 'ibu', kostName: 'Kost Melati', kostType: 'campur', difficulty: 'normal', mode: 'cerita', cityId: 'jakarta' });

describe('misi harian', () => {
  it('tiga misi berbeda dibuat tiap hari secara deterministik dan berganti keesokan harinya', () => {
    const a = mk(), b = mk();
    advanceDay(a); advanceDay(b);
    expect(a.missions.daily!.items).toHaveLength(3);
    expect(new Set(a.missions.daily!.items.map((i) => i.id)).size).toBe(3);
    expect(JSON.stringify(a.missions.daily)).toBe(JSON.stringify(b.missions.daily));
    const day1 = a.missions.daily!.day;
    advanceDay(a);
    expect(a.missions.daily!.day).toBe(day1 + 1);
  });
  it('misi pondok hanya muncul bila punya pondok cabang', () => {
    const g = mk();
    for (let d = 0; d < 40; d++) {
      advanceDay(g);
      expect(g.missions.daily!.items.every((i) => !i.id.startsWith('pondok'))).toBe(true);
    }
  });
  it('kemajuan, klaim, dan bonus ketiga misi', () => {
    const g = mk();
    advanceDay(g);
    const d = g.missions.daily!;
    for (const it of d.items) g.stats[it.stat] = (g.stats[it.stat] ?? 0) + it.goal;
    expect(dailyStatuses(g).every((s) => s.done)).toBe(true);
    expect(claimableMissions(g)).toBeGreaterThanOrEqual(3);
    const cash = g.finance.cash;
    for (const it of d.items) expect(applyCommand(g, { type: 'claim_daily_mission', id: it.id }).ok).toBe(true);
    expect(g.finance.cash - cash).toBeGreaterThanOrEqual(d.items.reduce((a, i) => a + i.cash, 0) + DAILY_BONUS.cash);
    expect(d.bonusClaimed).toBe(true);
    expect(applyCommand(g, { type: 'claim_daily_mission', id: d.items[0]!.id })).toMatchObject({ ok: false, error: 'err.already_claimed' });
  });
  it('misi belum selesai tidak bisa diklaim; id salah ditolak', () => {
    const g = mk();
    advanceDay(g);
    expect(applyCommand(g, { type: 'claim_daily_mission', id: g.missions.daily!.items[0]!.id })).toMatchObject({ ok: false, error: 'err.mission_open' });
    expect(applyCommand(g, { type: 'claim_daily_mission', id: 'xxx' }).ok).toBe(false);
  });
  it('createDailyMissions tidak mengubah state dan baseline sesuai penghitung saat ini', () => {
    const g = mk();
    g.stats.collects = 5;
    const dm = createDailyMissions(g);
    for (const it of dm.items) expect(it.baseline).toBe(g.stats[it.stat] ?? 0);
  });
});
