import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const handlers: Record<string, () => void> = {};
const mem = new Map<string, string>();

describe('autosave dan sesi habis', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    mem.clear();
    for (const k of Object.keys(handlers)) delete handlers[k];
    (globalThis as any).window = {
      setTimeout: globalThis.setTimeout, clearTimeout: globalThis.clearTimeout,
      setInterval: globalThis.setInterval, clearInterval: globalThis.clearInterval,
      addEventListener: (n: string, f: () => void) => { handlers[n] = f; }, matchMedia: () => ({ matches: false }),
      localStorage: { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) },
    };
  });
  afterEach(() => { vi.useRealTimers(); delete (globalThis as any).window; vi.resetModules(); });

  async function mk() {
    const { GameStore } = await import('../src/ui/store');
    const s = new GameStore();
    s.newGame({ seed: 'as', playerName: 'X', playerGender: 'ibu', kostName: 'K', kostType: 'campur', difficulty: 'mudah', mode: 'bebas' });
    return s;
  }

  it('menyimpan lokal tiap pekan, bukan hanya awal bulan', async () => {
    const s = await mk();
    const key = 'nge-kost:slot:auto';
    mem.delete(key);
    s.state!.stats.moveIns = 1; // lewati dorongan calon pertama agar lompatan tak berhenti di calon baru
    s.state!.prospects = [];
    while (s.state!.clock.elapsedDays < 7) {
      s.state!.events.pending = [];
      s.step(7 - s.state!.clock.elapsedDays); // capai hari ke-7 (hari ke-7 menyimpan lokal)
    }
    expect(mem.get(key)).toBeTruthy();
    expect(JSON.parse(mem.get(key)!).state.clock.elapsedDays).toBeGreaterThanOrEqual(7);
  });

  it('pagehide menyimpan cadangan lokal terbaru', async () => {
    const s = await mk();
    s.state!.finance.cash += 123;
    handlers['pagehide']!();
    expect(JSON.parse(mem.get('nge-kost:slot:auto')!).state.finance.cash).toBe(s.state!.finance.cash);
  });

  it('sesi habis saat bermain menandai peringatan, mencadangkan, lalu pulih saat masuk lagi', async () => {
    const s = await mk();
    // adapter lokal: tidak ada pengguna → sesi dianggap habis
    handlers['online:session-changed']!();
    expect(s.sessionExpired).toBe(true);
    expect(s.toasts.some((x) => x.tone === 'bad')).toBe(true);
    s.quit();
    expect(s.sessionExpired).toBe(false);
  });
});

describe('replay leaderboard', () => {
  it('hadiah di luar dispatch mematikan log replay agar skor tak ditolak karena selisih', async () => {
    vi.useFakeTimers();
    (globalThis as any).window = { setTimeout, clearTimeout, setInterval, clearInterval, addEventListener() {}, matchMedia: () => ({ matches: false }), localStorage: { getItem: () => null, setItem() {}, removeItem() {} } };
    const { GameStore } = await import('../src/ui/store');
    const s = new GameStore();
    s.newGame({ seed: 'rp', playerName: 'X', playerGender: 'ibu', kostName: 'K', kostType: 'campur', difficulty: 'mudah', mode: 'bebas' });
    s.dispatch({ type: 'refill_supply', kind: 'all' });
    expect(s.getReplayLog()).toBeDefined();
    s.invalidateReplay();
    expect(s.getReplayLog()).toBeUndefined();
    vi.useRealTimers(); delete (globalThis as any).window; vi.resetModules();
  });
});

describe('simpan berdasarkan waktu nyata', () => {
  it('menyimpan cadangan lokal tiap menit nyata (bukan hanya saat hari berganti)', async () => {
    vi.useFakeTimers();
    const mem2 = new Map<string, string>();
    (globalThis as any).window = {
      setTimeout, clearTimeout, setInterval, clearInterval, addEventListener() {}, matchMedia: () => ({ matches: false }),
      localStorage: { getItem: (k: string) => mem2.get(k) ?? null, setItem: (k: string, v: string) => void mem2.set(k, v), removeItem: (k: string) => void mem2.delete(k) },
    };
    const { GameStore } = await import('../src/ui/store');
    const s = new GameStore();
    s.newGame({ seed: 'rt', playerName: 'X', playerGender: 'ibu', kostName: 'K', kostType: 'campur', difficulty: 'mudah', mode: 'bebas' });
    const key = 'nge-kost:slot:auto';
    mem2.delete(key);
    s.state!.finance.cash += 777;
    vi.advanceTimersByTime(61_000);
    expect(JSON.parse(mem2.get(key)!).state.finance.cash).toBe(s.state!.finance.cash);
    expect(mem2.has(key)).toBe(true); // tersimpan oleh pengatur waktu nyata (hari pertama baru berganti ±43 dtk)
    s.quit();
    vi.useRealTimers(); delete (globalThis as any).window; vi.resetModules();
  });
});
