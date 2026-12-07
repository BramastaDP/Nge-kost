import { describe, expect, it } from 'vitest';
import { applyCommand } from '../src/engine/commands';
import { advanceDay } from '../src/engine/game';
import { createNewGame } from '../src/engine/newGame';
import { CHALLENGES, SERIES, challengeStatuses, seriesStatus, themeBonusXp, THEMES, weeklyTheme, THEME_DAILY_CAP } from '../src/systems/quests';
import type { GameState } from '../src/engine/types';

const mk = (): GameState => createNewGame({ seed: 'QS', playerName: 'Bu Sri', playerGender: 'ibu', kostName: 'Kost Melati', kostType: 'campur', difficulty: 'normal', mode: 'cerita', cityId: 'jakarta' });
const days = (g: GameState, n: number): void => { for (let i = 0; i < n; i++) advanceDay(g); };

describe('seri misi bercerita', () => {
  it('dimulai di seri pertama langkah pertama; klaim ditolak sebelum selesai', () => {
    const g = mk(); days(g, 1);
    const s = seriesStatus(g)!;
    expect(s.def.id).toBe(SERIES[0]!.id);
    expect(s.step).toBe(0);
    expect(applyCommand(g, { type: 'claim_series' })).toMatchObject({ ok: false, error: 'err.mission_open' });
  });
  it('menyelesaikan langkah demi langkah, hadiah masuk, seri berikutnya terbuka', () => {
    const g = mk(); days(g, 1);
    for (let k = 0; k < SERIES[0]!.steps.length; k++) {
      const s = seriesStatus(g)!;
      const step = s.def.steps[s.step]!;
      g.stats[step.stat] = (g.stats[step.stat] ?? 0) + step.goal;
      const cash = g.finance.cash;
      expect(applyCommand(g, { type: 'claim_series' }).ok).toBe(true);
      expect(g.finance.cash - cash).toBeGreaterThanOrEqual(step.cash);
    }
    expect(g.missions.series!.done).toBe(1);
    expect(seriesStatus(g)!.def.id).toBe(SERIES[1]!.id);
    expect(g.inbox.some((m) => m.textKey === 'msg.series_done')).toBe(true);
  });
});

describe('tantangan sukarela', () => {
  it('bebas utang bertambah tiap hari tanpa pinjaman dan klaim setelah 180 hari', () => {
    const g = mk();
    days(g, 185);
    const st = challengeStatuses(g).find((c) => c.def.id === 'tanpa_utang')!;
    expect(st.streak).toBeGreaterThanOrEqual(180);
    expect(st.done).toBe(true);
    const cash = g.finance.cash;
    expect(applyCommand(g, { type: 'claim_challenge', id: 'tanpa_utang' }).ok).toBe(true);
    expect(g.finance.cash - cash).toBeGreaterThanOrEqual(CHALLENGES[0]!.cash);
    expect(applyCommand(g, { type: 'claim_challenge', id: 'tanpa_utang' })).toMatchObject({ ok: false, error: 'err.already_claimed' });
    expect(applyCommand(g, { type: 'claim_challenge', id: 'nama_harum' }).ok).toBe(false);
  });
  it('hitungan berhenti ketika syarat tidak terpenuhi (punya utang)', () => {
    const g = mk();
    days(g, 20);
    expect(g.stats['ch_tanpa_utang']).toBeGreaterThan(10);
    g.loans.push({ id: 'l', kind: 'bank', principal: 1, remaining: 1, rate: 0, months: 1 } as never);
    days(g, 1);
    expect(g.stats['ch_tanpa_utang']).toBe(0);
  });
});

describe('tema mingguan', () => {
  it('berganti tiap 7 hari dan memberi XP tambahan terbatas per hari', () => {
    const g = mk();
    const a = weeklyTheme(g).id;
    g.clock.elapsedDays = 7;
    expect(weeklyTheme(g).id).not.toBe(a);
    expect(THEMES.length).toBe(4);
    g.clock.elapsedDays = 0;
    const cmd = weeklyTheme(g).commands[0]!;
    let total = 0;
    for (let i = 0; i < THEME_DAILY_CAP + 3; i++) total += themeBonusXp(g, cmd);
    expect(total).toBe(THEME_DAILY_CAP * 5);
    expect(themeBonusXp(g, 'tidak_ada')).toBe(0);
    g.clock.elapsedDays = 1;
    expect(themeBonusXp(g, cmd)).toBe(weeklyTheme(g).commands.includes(cmd) ? 5 : 0);
  });
});

describe('target berikutnya', () => {
  it('muncul hanya setelah langkah awal selesai: kamar dulu, lalu misi, cabang, tantangan, liga', async () => {
    const { nextAmbition, nextStarterGoal } = await import('../src/systems/progress');
    const g = mk();
    days(g, 1);
    expect(nextStarterGoal(g)).not.toBeNull();
    expect(nextAmbition(g)).toBeNull();
    g.stats['moveIns'] = 1; g.stats['upgrades'] = 1; g.stats['campaigns'] = 1; g.missions.claimed.push('x');
    expect(nextStarterGoal(g)).toBeNull();
    // kost awal punya < 4 kamar
    expect(nextAmbition(g)?.id).toBe('kamar');
    g.properties[0]!.rooms.push(...g.properties[0]!.rooms.map((r, i) => ({ ...r, id: `x${i}` })), ...g.properties[0]!.rooms.map((r, i) => ({ ...r, id: `y${i}` })));
    expect(nextAmbition(g)?.id).toBe('misi');
    g.missions.daily!.items[0]!.claimed = true;
    expect(nextAmbition(g)?.id).toBe('tantangan');
    g.missions.challengesClaimed = ['tanpa_utang'];
    expect(nextAmbition(g)?.id).toBe('liga');
  });
});
