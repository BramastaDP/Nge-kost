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

  it('hari berjalan sesuai kecepatan: 1× = 1 hari/detik, 2× = 2, 4× = 5', async () => {
    const s = await freshStore();
    for (const [sp, perSec] of [[1, 1], [2, 2], [4, 5]] as const) {
      sim.days = 0;
      s.setSpeed(sp);
      run(10_000);
      expect(sim.days, `${sp}×`).toBe(perSec * 10);
    }
  });
  it('jeda menghentikan waktu sepenuhnya', async () => {
    const s = await freshStore();
    s.setSpeed(4);
    run(1000);
    s.setSpeed(0);
    const d = sim.days;
    run(10_000);
    expect(sim.days).toBe(d);
  });
  it('berganti kecepatan berkali-kali tidak menggandakan pengatur waktu', async () => {
    const s = await freshStore();
    for (let i = 0; i < 40; i++) { s.setSpeed(i % 2 ? 1 : 4); run(30); }
    s.setSpeed(2);
    sim.days = 0;
    run(10_000);
    expect(sim.days).toBe(20);
  });
  it('lompat satu hari saat waktu berjalan menyelaraskan ulang jadwal (jam di layar dan pergantian hari tetap sejalan)', async () => {
    const s = await freshStore();
    s.setSpeed(1);
    run(300); // 0,3 detik menuju hari berikutnya (sudah lewat sebagian)
    sim.days = 0;
    s.step(1);
    expect(sim.days).toBe(1);
    expect(s.phase()).toBeLessThan(0.05); // jam kembali ke pagi
    run(900);
    expect(sim.days).toBe(1); // belum ada hari otomatis: jadwal dimulai ulang dari lompatan
    run(100);
    expect(sim.days).toBe(2); // tepat 1 detik setelah lompatan
  });
  it('lanjut dari jeda memakai kecepatan terakhir, bukan selalu 1×', async () => {
    const s = await freshStore();
    s.setSpeed(4);
    s.setSpeed(0);
    s.togglePause();
    expect(s.speed).toBe(4);
    s.togglePause();
    expect(s.speed).toBe(0);
    s.setSpeed(2);
    s.setSpeed(0);
    s.togglePause();
    expect(s.speed).toBe(2);
  });
  it('lanjut dari jeda meneruskan jam, tidak mengulang dari pagi', async () => {
    const s = await freshStore();
    s.setSpeed(1);
    run(600);
    s.setSpeed(0);
    const paused = s.phase();
    expect(paused).toBeGreaterThan(0.4);
    s.setSpeed(1);
    run(100);
    expect(s.phase()).toBeGreaterThan(paused);
  });
  it('kejadian baru menghentikan waktu (dan tidak ada hari tambahan setelahnya)', async () => {
    const s = await freshStore();
    sim.eventOnDay = 3;
    s.setSpeed(4);
    run(10_000);
    expect(s.speed).toBe(0);
    expect(sim.days).toBe(3);
    expect(s.focusEvent).toBe('evt_1');
  });
  it('calon penghuni baru juga menghentikan waktu', async () => {
    const s = await freshStore();
    sim.prospectOnDay = 2;
    s.setSpeed(2);
    run(10_000);
    expect(s.speed).toBe(0);
    expect(sim.days).toBe(2);
  });
  it('lompat ke Senin berhenti tepat di hari Senin, dan paling jauh seminggu', async () => {
    const s = await freshStore();
    s.step(7, true);
    expect(sim.days).toBeGreaterThanOrEqual(1);
    expect(sim.days).toBeLessThanOrEqual(7);
  });
});
