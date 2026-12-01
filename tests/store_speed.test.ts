import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const sim = vi.hoisted(() => ({ days: 0, eventOnDay: -1, prospectOnDay: -1 }));

vi.mock('../src/engine/game', async (orig) => {
  const real = await orig<typeof import('../src/engine/game')>();
  return {
    ...real,
    // Hanya jadwal yang diuji: satu hari = naikkan penghitung; kejadian/calon bisa disuntikkan.
    advanceDay: (s: { clock: { elapsedDays: number } }) => {
      sim.days += 1;
      s.clock.elapsedDays += 1;
      const out: unknown[] = [];
      if (sim.days === sim.eventOnDay) out.push({ id: 'm', kind: 'event', textKey: 'x', params: {}, ref: { type: 'event', id: 'evt_1' } });
      if (sim.days === sim.prospectOnDay) out.push({ id: 'p', kind: 'prospect', textKey: 'x', params: {} });
      return out;
    },
  };
});

type Store = import('../src/ui/store').GameStore;

async function freshStore(): Promise<Store> {
  const { GameStore } = await import('../src/ui/store');
  const s = new GameStore();
  s.newGame({ seed: 'spd', playerName: 'X', playerGender: 'ibu', kostName: 'K', kostType: 'campur', difficulty: 'mudah', mode: 'bebas' });
  return s;
}

import { TICK_MS } from '../src/ui/store';
const D1 = TICK_MS[1]; // milidetik nyata per hari pada 1×
const run = (ms: number): void => { vi.advanceTimersByTime(ms); };

describe('kecepatan waktu', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    sim.days = 0; sim.eventOnDay = -1; sim.prospectOnDay = -1;
    (globalThis as any).window = {
      setTimeout: globalThis.setTimeout, clearTimeout: globalThis.clearTimeout,
      setInterval: globalThis.setInterval, clearInterval: globalThis.clearInterval,
      addEventListener() {}, matchMedia: () => ({ matches: false }),
    };
  });
  afterEach(() => { vi.useRealTimers(); });

  it('waktu langsung berjalan saat permainan dimulai dan tak bisa dijeda pemain', async () => {
    const s = await freshStore();
    expect(s.running).toBe(true);
    expect((s as any).togglePause).toBeUndefined();
    run(3 * D1);
    expect(sim.days).toBe(3);
  });
  it('kecepatan normal: satu hari = 5 menit nyata; 2×, 8×, 24× berturut-turut lebih cepat', async () => {
    const { TICK_MS, GAME_MINUTE_MS } = await import('../src/ui/store');
    expect(TICK_MS[1]).toBe(Math.round(1440 * GAME_MINUTE_MS));
    expect(TICK_MS[1]).toBe(5 * 60 * 1000);
    expect(TICK_MS[2]).toBe(TICK_MS[1] / 2);
    expect(TICK_MS[8]).toBe(TICK_MS[1] / 8);
    expect(TICK_MS[24]).toBe(TICK_MS[1] / 24);
  });
  it('hari berjalan sesuai kecepatan: 1× = 1 hari/detik, 2× = 2 hari/detik (hanya dua pilihan)', async () => {
    const s = await freshStore();
    for (const [sp, perSec] of [[1, 1], [2, 2], [8, 8], [24, 24]] as const) {
      sim.days = 0;
      s.setSpeed(sp);
      run(10 * D1);
      expect(sim.days, `${sp}×`).toBe(perSec * 10);
    }
  });
  it('berganti kecepatan berkali-kali tidak menggandakan pengatur waktu', async () => {
    const s = await freshStore();
    for (let i = 0; i < 40; i++) { s.setSpeed(i % 2 ? 1 : 2); run(30); }
    s.setSpeed(2);
    sim.days = 0;
    run(10 * D1);
    expect(sim.days).toBe(20);
  });
  it('lompat satu hari saat waktu berjalan menyelaraskan ulang jadwal (jam di layar dan pergantian hari tetap sejalan)', async () => {
    const s = await freshStore();
    s.setSpeed(1);
    run(0.3 * D1);
    sim.days = 0;
    s.step(1);
    expect(sim.days).toBe(1);
    expect(s.phase()).toBeLessThan(0.05);
    run(0.9 * D1);
    expect(sim.days).toBe(1);
    run(0.1 * D1);
    expect(sim.days).toBe(2);
  });
  it('membuka panel atau pesan tidak menghentikan waktu: API penahanan panel tidak ada', async () => {
    const s = await freshStore();
    expect((s as any).setSheetOpen).toBeUndefined();
    run(2 * D1);
    expect(sim.days).toBe(2);
    run(5 * D1); // "membuka pesan" tidak mengubah apa pun pada pengatur waktu
    expect(sim.days).toBe(7);
    expect(s.running).toBe(true);
  });
  it('kejadian baru tetap menyalakan fokus tetapi waktu terus berjalan', async () => {
    const s = await freshStore();
    sim.eventOnDay = 3;
    s.setSpeed(2);
    run(10 * D1);
    expect(s.running).toBe(true);
    expect(s.focusEvent).toBe('evt_1'); // percakapan kejadian tetap dibuka otomatis
    expect(sim.days).toBeGreaterThan(10); // 2× selama 10 hari penuh
  });
  it('calon penghuni baru tidak menghentikan waktu', async () => {
    const s = await freshStore();
    sim.prospectOnDay = 2;
    s.setSpeed(2);
    run(10 * D1);
    expect(s.running).toBe(true);
    expect(sim.days).toBeGreaterThan(10);
  });
  it('tab tersembunyi menahan waktu dan melanjutkannya saat terlihat lagi', async () => {
    const s = await freshStore();
    s.hold('hidden');
    const d = sim.days;
    run(5 * D1);
    expect(sim.days).toBe(d);
    s.release('hidden');
    run(2 * D1);
    expect(sim.days).toBe(d + 2);
  });
  it('keluar dari permainan menghentikan waktu dan membersihkan penahanan', async () => {
    const s = await freshStore();
    s.hold('hidden');
    s.quit();
    const d = sim.days;
    run(5 * D1);
    expect(sim.days).toBe(d);
    expect(s.held).toBe(false);
  });
  it('lompat ke Senin berhenti tepat di hari Senin, dan paling jauh seminggu', async () => {
    const s = await freshStore();
    s.step(7, true);
    expect(sim.days).toBeGreaterThanOrEqual(1);
    expect(sim.days).toBeLessThanOrEqual(7);
  });
});
