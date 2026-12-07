import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { VISUAL_DAY_MS, lightStep, visualHour } from '../src/ui/Gate';
import { verifyReplay, MAX_REPLAY_DAYS } from '../src/online/validator';
import { createNewGame } from '../src/engine/newGame';
import { advanceDay } from '../src/engine/game';
import { netWorth } from '../src/systems/invest';
import { allRooms } from '../src/engine/helpers';

const OPTS = { seed: 'year-run', playerName: 'X', playerGender: 'ibu' as const, kostName: 'K', kostType: 'campur' as const, difficulty: 'normal' as const, mode: 'bebas' as const };

describe('waktu 1 detik = 1 menit di semua kecepatan', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    (globalThis as any).window = {
      setTimeout: globalThis.setTimeout, clearTimeout: globalThis.clearTimeout,
      setInterval: globalThis.setInterval, clearInterval: globalThis.clearInterval,
      addEventListener() {}, matchMedia: () => ({ matches: false }),
    };
  });
  afterEach(() => { vi.useRealTimers(); });

  it('setahun penuh berjalan stabil pada tiap kecepatan dan hasilnya sama (mesin tak bergantung kecepatan)', async () => {
    const { GameStore, SPEEDS, TICK_MS } = await import('../src/ui/store');
    const results: string[] = [];
    for (const sp of SPEEDS) {
      const s = new GameStore();
      s.newGame(OPTS);
      s.setSpeed(sp);
      vi.advanceTimersByTime(365 * TICK_MS[sp] + 5);
      const g = s.state!;
      expect(g.clock.elapsedDays, `${sp}×`).toBe(365);
      expect(Number.isFinite(g.finance.cash)).toBe(true);
      results.push(`${Math.round(netWorth(g))}|${allRooms(g).filter((r) => r.tenantId).length}`);
    }
    expect(new Set(results).size).toBe(1);
  });

  it('cahaya peta memakai jam sendiri: satu hari tiap 6 menit nyata, tak bergantung kecepatan, dan berubah paling sering tiap ±7,5 detik', () => {
    expect(visualHour(8, 0, 0)).toBe(8);
    expect(visualHour(8, 0, VISUAL_DAY_MS / 2)).toBeCloseTo(20);
    expect(visualHour(20, 0, VISUAL_DAY_MS / 2)).toBeCloseTo(8); // melewati tengah malam
    expect(visualHour(8, 1000, 1000)).toBe(8);
    expect(lightStep(8.49)).toBe(8);
    expect(lightStep(8.5)).toBe(8.5);
    const seen = new Set<number>();
    for (let sec = 0; sec < 60; sec++) seen.add(lightStep(visualHour(6, 0, sec * 1000)));
    expect(seen.size).toBeLessThanOrEqual(9); // ≤ 1 perubahan gambar per 7,5 detik
    // setara 1 hari cahaya = 6 menit: 48 langkah per hari
    const day = new Set<number>();
    for (let s = 0; s < 360; s++) day.add(lightStep(visualHour(0, 0, s * 1000)));
    expect(day.size).toBe(48);
  });

  it('replay satu tahun diverifikasi cepat dan batas hari replay cukup untuk dua tahun', () => {
    expect(MAX_REPLAY_DAYS).toBeGreaterThanOrEqual(730);
    const g = createNewGame(OPTS);
    for (let i = 0; i < 365; i++) advanceDay(g);
    const t0 = Date.now();
    const r = verifyReplay({
      category: 'net_worth', scopeKey: g.meta.cityId, kostName: 'K', cityId: g.meta.cityId, seed: g.meta.seed,
      score: Math.round(netWorth(g)), elapsedDays: 365, roomsCount: allRooms(g).length, level: 1, reputation: 50,
      replay: { options: OPTS, targetDays: 365, actions: [] },
    } as never);
    expect(r.ok, JSON.stringify(r)).toBe(true);
    expect(Date.now() - t0).toBeLessThan(5000);
  });
});

describe('kemajuan saat pemain pergi', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    (globalThis as any).window = {
      setTimeout: globalThis.setTimeout, clearTimeout: globalThis.clearTimeout,
      setInterval: globalThis.setInterval, clearInterval: globalThis.clearInterval,
      addEventListener() {}, matchMedia: () => ({ matches: false }),
    };
  });
  afterEach(() => { vi.useRealTimers(); });

  it('offlineDays: 5 menit nyata = 1 hari (lebih lambat dari bermain aktif), belum sehari = 0, dibatasi 14 hari', async () => {
    const { offlineDays, OFFLINE_CAP_DAYS, OFFLINE_DAY_MS: DAY } = await import('../src/ui/store');
    expect(offlineDays(0)).toBe(0);
    expect(offlineDays(-5)).toBe(0);
    expect(offlineDays(Number.NaN)).toBe(0);
    expect(offlineDays(DAY - 1)).toBe(0);
    expect(offlineDays(DAY)).toBe(1);
    expect(offlineDays(3.5 * DAY)).toBe(3);
    expect(offlineDays(1000 * DAY)).toBe(OFFLINE_CAP_DAYS);
  });

  it('catchUp memajukan hari dengan mesin yang sama (hasil identik dengan bermain biasa) dan memunculkan ringkasan selamat datang kembali', async () => {
    const { GameStore, OFFLINE_DAY_MS: DAY } = await import('../src/ui/store');
    const a = new GameStore(); a.newGame(OPTS);
    const b = new GameStore(); b.newGame(OPTS);
    expect(a.catchUp(5 * DAY + 123)).toBe(5);
    for (let i = 0; i < 5; i++) advanceDay(b.state!);
    expect(a.state!.clock.elapsedDays).toBe(5);
    expect(a.state!.finance.cash).toBe(b.state!.finance.cash);
    expect(a.away?.days).toBe(5);
    expect(a.toasts.length).toBe(0);
    a.dismissAway();
    expect(a.away).toBeNull();
    expect(a.catchUp(1000)).toBe(0);
  });
});
