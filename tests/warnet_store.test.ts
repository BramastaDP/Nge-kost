import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const mem = new Map<string, string>();
const ls = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) };
let store: typeof import('../src/warnet/ui/store').store;

beforeAll(async () => {
  vi.stubGlobal('window', { localStorage: ls, matchMedia: () => ({ matches: false }) });
  vi.stubGlobal('document', { hidden: false, addEventListener: () => {}, removeEventListener: () => {} });
  vi.stubGlobal('navigator', { userAgent: 'test' });
  ({ store } = await import('../src/warnet/ui/store'));
});
afterAll(() => { store.exitToStart(); vi.unstubAllGlobals(); });

describe('Nge-Warnet: penyimpanan dan hadiah', () => {
  it('kode simpan: ekspor lalu impor memulihkan progres; kode jelek ditolak', () => {
    store.newGame({ seed: 'KODE', juragan: 'Tes', name: 'WARNET KODE' });
    store.state!.cash = 7_777_777;
    const code = store.exportCode();
    expect(code.startsWith('WN1.')).toBe(true);
    store.state!.cash = 1;
    expect(store.importCode(code).ok).toBe(true);
    expect(store.state!.cash).toBe(7_777_777);
    expect(store.state!.name).toBe('WARNET KODE');
    expect(store.importCode('halo').ok).toBe(false);
    expect(store.importCode('WN1.!!!').ok).toBe(false);
    expect(store.importCode(`WN1.${btoa('{"v":2}')}`).ok).toBe(false);
  });

  it('simpan dan muat ulang; save lama tanpa bidang baru tetap terbaca', () => {
    store.newGame({ seed: 'SAVE' });
    store.save();
    const raw = JSON.parse(mem.get('warnet:save:v1')!) as { s: Record<string, unknown>; t: number };
    delete raw.s.regulars; delete raw.s.weekly; delete raw.s.journal;
    mem.set('warnet:save:v1', JSON.stringify(raw));
    expect(store.load()).toBe(true);
    expect(store.state!.regulars).toEqual([]);
    expect(store.state!.weekly).not.toBeNull();
    expect(Array.isArray(store.state!.journal)).toBe(true);
  });

  it('hadiah harian: sekali per hari, naik bila berturut-turut, maksimal hari ke-7', () => {
    mem.clear();
    store.newGame({ seed: 'DAILY' });
    expect(store.daily).toEqual({ streak: 1, reward: 100_000 });
    const cash = store.state!.cash;
    store.claimDaily();
    expect(store.state!.cash).toBe(cash + 100_000);
    store.newGame({ seed: 'DAILY2' });
    expect(store.daily).toBeNull(); // sudah diklaim hari ini
    const y = new Date(Date.now() - 86_400_000).toLocaleDateString('en-CA');
    mem.set('warnet:daily', JSON.stringify({ last: y, streak: 6 }));
    store.newGame({ seed: 'DAILY3' });
    expect(store.daily).toEqual({ streak: 7, reward: 700_000 });
    mem.set('warnet:daily', JSON.stringify({ last: y, streak: 7 }));
    store.newGame({ seed: 'DAILY4' });
    expect(store.daily!.streak).toBe(7);
  });

  it('warisan: tamat memberi modal awal tambahan pada game berikutnya (maks. Rp 3 juta)', () => {
    mem.clear();
    expect(store.legacy()).toEqual({ runs: 0, bonus: 0 });
    store.newGame({ seed: 'LEG1' });
    const s = store.state!;
    s.cash = 999_000_000; s.rating = 5; s.stats.totalCuan = 60_000_000; s.stats.trofi = 3; s.floor2 = true; s.ops.push({ id: 'a', name: 'a', level: 1, shift: 'pagi', wage: 1, stamina: 100, perks: [] }, { id: 'b', name: 'b', level: 1, shift: 'malam', wage: 1, stamina: 100, perks: [] });
    for (let i = 0; i < 12; i++) s.stations.push({ id: `x${i}`, vip: false, condition: 100, cleanliness: 100, status: 'kosong', customerId: null });
    s.titles.push('kecamatan', 'kota');
    expect(store.act({ type: 'claim_title', id: 'legenda' }).ok).toBe(true);
    expect(store.ending).toBe(true);
    expect(store.legacy().runs).toBe(1);
    store.closeEnding();
    mem.delete('warnet:daily');
    store.newGame({ seed: 'LEG2' });
    expect(store.state!.cash).toBe(1_500_000 + 500_000);
    mem.set('warnet:legacy', JSON.stringify({ runs: 99 }));
    expect(store.legacy().bonus).toBe(3_000_000);
  });
});
