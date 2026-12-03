import { describe, expect, it } from 'vitest';
import { queryLeaderboardPage } from '../src/online/leaderboardPage';
import { LocalOnlineAdapter } from '../src/online/localAdapter';
import handler from '../api/leaderboard/index';

interface Row { id: string; user_id: string; username: string; category: string; scope_key: string; kost_name: string; city_id: string; score: number; elapsed_days: number; level: number; reputation: number; verified: boolean; updated_at: string }
const row = (n: number, score: number, over: Partial<Row> = {}): Row => ({ id: `e${n}`, user_id: `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`, username: `J${n}`, category: 'net_worth', scope_key: 'bandung', kost_name: `Kost ${n}`, city_id: 'bandung', score, elapsed_days: 30 + n, level: 3, reputation: 60, verified: true, updated_at: '2026-12-01T00:00:00Z', ...over });

/** PostgREST mini: cukup untuk filter yang dipakai halaman peringkat. */
function fakeRest(rows: Row[]): typeof fetch {
  return (async (input: string, init?: RequestInit) => {
    const u = new URL(String(input));
    let r = [...rows];
    const eq = (k: string) => u.searchParams.get(k)?.replace(/^eq\./, '');
    if (eq('category')) r = r.filter((x) => x.category === eq('category'));
    if (eq('scope_key')) r = r.filter((x) => x.scope_key === eq('scope_key'));
    if (eq('user_id')) r = r.filter((x) => x.user_id === eq('user_id'));
    const gt = u.searchParams.get('score')?.replace(/^gt\./, '');
    if (gt) r = r.filter((x) => x.score > Number(gt));
    r.sort((a, b) => (u.searchParams.get('order') === 'score.asc' ? a.score - b.score : b.score - a.score));
    const total = r.length;
    r = r.slice(0, Number(u.searchParams.get('limit') ?? 1000));
    const headers = new Headers({ 'content-type': 'application/json' });
    if ((init?.headers as Record<string, string> | undefined)?.Prefer?.includes('count=exact')) headers.set('content-range', `0-${Math.max(0, r.length - 1)}/${total}`);
    return new Response(JSON.stringify(r), { status: 200, headers });
  }) as unknown as typeof fetch;
}

const many = Array.from({ length: 120 }, (_, i) => row(i + 1, 10_000_000 - i * 50_000));

describe('halaman peringkat', () => {
  it('mengembalikan daftar teratas terurut, jumlah peserta total, dan batas limit', async () => {
    const r = await queryLeaderboardPage(fakeRest(many), 'https://x', {}, { category: 'net_worth', limit: 20 });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.page.entries).toHaveLength(20);
    expect(r.page.total).toBe(120);
    expect(r.page.entries[0]!.score).toBeGreaterThan(r.page.entries[1]!.score);
    expect(r.page.mine).toBeUndefined();
    const big = await queryLeaderboardPage(fakeRest(many), 'https://x', {}, { category: 'net_worth', limit: 9999 });
    expect(big.ok && big.page.entries.length).toBe(100); // dibatasi 100
  });

  it('pemain di luar daftar teratas: peringkat dan peserta di atasnya dihitung benar', async () => {
    const me = many[77]!; // peringkat 78
    const r = await queryLeaderboardPage(fakeRest(many), 'https://x', {}, { category: 'net_worth', limit: 50, me: me.user_id });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.page.mine?.rank).toBe(78);
    expect(r.page.mine?.entry.username).toBe('J78');
    expect(r.page.next).toMatchObject({ username: 'J77', rank: 77, score: many[76]!.score });
  });

  it('pemain di daftar teratas, juara 1 (tanpa peserta di atas), dan pemain yang belum punya skor', async () => {
    const top = await queryLeaderboardPage(fakeRest(many), 'https://x', {}, { category: 'net_worth', me: many[0]!.user_id });
    expect(top.ok && top.page.mine?.rank).toBe(1);
    expect(top.ok && top.page.next).toBeUndefined();
    const none = await queryLeaderboardPage(fakeRest(many), 'https://x', {}, { category: 'net_worth', me: '99999999-0000-0000-0000-000000000000' });
    expect(none.ok && none.page.mine).toBeUndefined();
    const bad = await queryLeaderboardPage(fakeRest(many), 'https://x', {}, { category: 'net_worth', me: "x'; drop table--" });
    expect(bad.ok && bad.page.mine).toBeUndefined(); // id tak valid diabaikan, bukan disuntikkan ke kueri
  });

  it('filter kota hanya menghitung peserta kota itu', async () => {
    const rows = [row(1, 900, { scope_key: 'jakarta' }), row(2, 800), row(3, 700, { scope_key: 'jakarta' })];
    const r = await queryLeaderboardPage(fakeRest(rows), 'https://x', {}, { category: 'net_worth', scope: 'jakarta', me: rows[2]!.user_id });
    expect(r.ok && r.page.total).toBe(2);
    expect(r.ok && r.page.mine?.rank).toBe(2);
  });

  it('menghapus duplikat akun lintas kota agar 1 akun hanya muncul sekali di Semua kota', async () => {
    const u1 = '00000000-0000-0000-0000-000000000001';
    const u2 = '00000000-0000-0000-0000-000000000002';
    const rows = [
      row(1, 40_000_000, { id: 'e1', user_id: u1, username: 'Bram', kost_name: 'Kost Jawa', scope_key: 'jakarta', city_id: 'jakarta' }),
      row(2, 15_000_000, { id: 'e2', user_id: u2, username: 'MamBeys', kost_name: 'Kost Juragan', scope_key: 'bandung', city_id: 'bandung' }),
      row(3, 13_000_000, { id: 'e3', user_id: u1, username: 'Bram', kost_name: 'Kost Melati', scope_key: 'bandung', city_id: 'bandung' }),
    ];
    const r = await queryLeaderboardPage(fakeRest(rows), 'https://x', {}, { category: 'net_worth', me: u1 });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.page.entries).toHaveLength(2);
    expect(r.page.entries.map((e) => e.userId)).toEqual([u1, u2]);
    expect(r.page.total).toBe(2);
    expect(r.page.mine?.rank).toBe(1);
    expect(r.page.mine?.entry.kostName).toBe('Kost Jawa');
  });

  it('kegagalan server dilaporkan, bukan melempar', async () => {
    const f = (async () => new Response('x', { status: 500 })) as unknown as typeof fetch;
    expect((await queryLeaderboardPage(f, 'https://x', {}, { category: 'net_worth' })).ok).toBe(false);
  });

  it('API /api/leaderboard meneruskan parameter me dan limit, dan tetap kompatibel (entries)', async () => {
    process.env.SUPABASE_URL = 'https://x.supabase.co'; process.env.SUPABASE_SERVICE_ROLE_KEY = 'svc';
    const real = globalThis.fetch;
    globalThis.fetch = fakeRest(many);
    try {
      const out: { code: number; body: any } = { code: 0, body: null };
      const res = { status(c: number) { out.code = c; return res; }, json(b: unknown) { out.body = b; } };
      await handler({ method: 'GET', query: { category: 'net_worth', limit: '10', me: many[50]!.user_id } }, res);
      expect(out.code).toBe(200);
      expect(out.body.entries).toHaveLength(10);
      expect(out.body.total).toBe(120);
      expect(out.body.mine.rank).toBe(51);
    } finally { globalThis.fetch = real; }
  });

  it('adapter lokal: halaman dengan posisi sendiri', async () => {
    const store: Record<string, string> = {};
    const a = new LocalOnlineAdapter({ getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; }, removeItem: (k: string) => { delete store[k]; } } as never);
    const r = await a.fetchLeaderboardPage('net_worth', 'all', { limit: 10 });
    expect(r.ok).toBe(true);
    expect(r.data?.total).toBeGreaterThanOrEqual(0);
    expect(r.data?.entries.length).toBeLessThanOrEqual(10);
  });
});
