import { describe, expect, it } from 'vitest';
import { applyCommand } from '../src/engine/commands';
import { advanceDay } from '../src/engine/game';
import { createNewGame, SAVE_VERSION } from '../src/engine/newGame';
import { migrate } from '../src/save';
import { claimableMissions, createWeeklyMission, weeklyMissionStatus } from '../src/systems/progress';
import { game } from './helpers';

describe('v15: proyek tukang dan misi mingguan', () => {
  it('simpanan v14 dimigrasi: projects kosong dan weekly null, lalu misi mingguan dibuat pada hari berikutnya', () => {
    const g = game({ seed: 'v15-mig' });
    const old = JSON.parse(JSON.stringify(g)) as Record<string, any>;
    delete old.projects;
    delete old.missions.weekly;
    const out = migrate({ version: 14, state: old }).state;
    expect(out.version).toBe(SAVE_VERSION);
    expect(out.projects).toEqual([]);
    expect(out.missions.weekly).toBeNull();
    advanceDay(out);
    expect(out.missions.weekly).not.toBeNull();
  });

  it('misi mingguan tak pernah langsung selesai saat dibuat, di banyak seed dan keadaan', () => {
    for (let i = 0; i < 40; i++) {
      const g = createNewGame({ seed: `wk-${i}`, playerName: 'X', playerGender: 'ibu', kostName: 'K', kostType: 'campur', difficulty: 'normal', mode: 'bebas' });
      for (let d = 0; d < i * 3; d++) advanceDay(g);
      g.missions.weekly = createWeeklyMission(g);
      const st = weeklyMissionStatus(g)!;
      expect(st.done, `${g.missions.weekly.kind} ${st.value}/${st.goal}`).toBe(false);
    }
  });

  it('misi mingguan berganti tiap 7 hari dan hadiahnya bisa diklaim sekali', () => {
    const g = game({ seed: 'wk-claim' });
    const first = g.missions.weekly!.period;
    for (let i = 0; i < 7; i++) advanceDay(g);
    expect(g.missions.weekly!.period).not.toBe(first);
    g.missions.weekly!.goal = 0; // paksa selesai
    expect(claimableMissions(g)).toBeGreaterThanOrEqual(1);
    const cash = g.finance.cash;
    expect(applyCommand(g, { type: 'claim_weekly_mission' }).ok).toBe(true);
    expect(g.finance.cash).toBe(cash + g.missions.weekly!.cash);
    expect(applyCommand(g, { type: 'claim_weekly_mission' })).toMatchObject({ ok: false, error: 'err.already_claimed' });
  });
});
