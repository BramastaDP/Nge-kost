import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WarnetOnline, RANK_CATEGORY, RANK_SCOPE } from '../src/warnet/online/client';
import { startGame as newGame } from '../src/warnet/engine/sim';
import { advanceHour } from '../src/warnet/engine/sim';
import { applyCommand } from '../src/warnet/engine/commands';
import submit from '../api/_lib/h/warnet-submit';

const mem = new Map<string, string>();
const store = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) };
const CFG = { url: 'https://x.supabase.co', anon: 'anon', api: '/api' };

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

function play(days: number) {
  const s = newGame({ seed: 'ONLINE' });
  for (let i = 0; i < days * 24; i++) {
    if (s.pendingEvent) for (const c of ['denda', 'tunggu', 'o0', 'o1']) if (applyCommand(s, { type: 'resolve_event', choice: c }).ok) break;
    for (const o of [...s.orders]) applyCommand(s, { type: 'deliver', orderId: o.id });
    if (s.hour === 8) applyCommand(s, { type: 'restock_all' });
    advanceHour(s);
  }
  return s;
}

beforeEach(() => { mem.clear(); vi.restoreAllMocks(); });

describe('Nge-Warnet online: klien', () => {
  it('tanpa konfigurasi: semua aksi gagal dengan pesan jelas, tanpa melempar', async () => {
    const c = new WarnetOnline(store, null);
    expect(c.configured).toBe(false);
    expect((await c.signIn('a@b.c', '123456')).ok).toBe(false);
    expect((await c.ranking()).ok).toBe(false);
    expect((await c.submit(newGame())).ok).toBe(false);
  });

  it('memakai sesi login yang sama dengan Nge-Kost dan mempertahankan bidangnya', async () => {
    mem.set('nge-kost:supabase:session', JSON.stringify({ user: { id: 'u1', username: 'Budi', email: 'b@x.id', isGuest: false, cityId: 'jakarta', accessToken: 't', expiresAt: Date.now() + 3_600_000 } }));
    const c = new WarnetOnline(store, CFG);
    expect(c.user()?.username).toBe('Budi');
    await c.signOut();
    expect(c.user()).toBeNull();
    mem.set('nge-kost:supabase:session', JSON.stringify({ user: { id: 'g', username: 'Tamu', isGuest: true, accessToken: 't' } }));
    expect(c.user()).toBeNull(); // tamu tidak dihitung
  });

  it('masuk email: menyimpan sesi; kata sandi pendek/salah ditolak', async () => {
    const c = new WarnetOnline(store, CFG);
    expect((await c.signIn('a@b.c', '123')).ok).toBe(false);
    vi.stubGlobal('fetch', vi.fn(async (u: string) => {
      if (u.includes('grant_type=password')) return json({ access_token: 'tok', refresh_token: 'r', expires_in: 3600, user: { id: 'u9', email: 'a@b.c' } });
      if (u.includes('/profiles')) return json([{ username: 'JuraganA' }]);
      return json({}, 404);
    }));
    const r = await c.signIn('A@B.c', 'rahasia1');
    expect(r.ok).toBe(true);
    expect(c.user()?.username).toBe('JuraganA');
    vi.stubGlobal('fetch', vi.fn(async () => json({ error: 'x' }, 400)));
    expect((await c.signIn('a@b.c', 'salahsalah')).ok).toBe(false);
  });

  it('Cloud Save: tabel belum ada → pesan jelas; bentrok perangkat terdeteksi; unggah dan unduh', async () => {
    mem.set('nge-kost:supabase:session', JSON.stringify({ user: { id: 'u1', username: 'Budi', accessToken: 't', expiresAt: Date.now() + 3_600_000 } }));
    const c = new WarnetOnline(store, CFG);
    const s = newGame({ seed: 'CLOUD' });
    vi.stubGlobal('fetch', vi.fn(async () => json({}, 404)));
    expect((await c.listSaves()).error).toMatch(/belum diaktifkan/);
    vi.stubGlobal('fetch', vi.fn(async (u: string, init?: RequestInit) => {
      if (init?.method === 'POST') return json([{ updated_at: '2026-12-05T00:00:00Z' }]);
      if (u.includes('select=updated_at')) return json([{ updated_at: '2026-12-04T00:00:00Z' }]);
      if (u.includes('select=state_json')) return json([{ state_json: s }]);
      return json([]);
    }));
    expect((await c.upload('auto', s, '2026-12-03T00:00:00Z')).error).toBe('BENTROK');
    const up = await c.upload('auto', s, '2026-12-04T00:00:00Z');
    expect(up.ok).toBe(true); expect(up.data?.updatedAt).toBe('2026-12-05T00:00:00Z');
    expect((await c.upload('auto', s, '2026-12-03T00:00:00Z', true)).ok).toBe(true);
    const dl = await c.download('auto');
    expect(dl.ok).toBe(true); expect(dl.data?.name).toBe(s.name);
  });

  it('peringkat: memetakan baris dan memakai kategori + scope yang benar', async () => {
    const c = new WarnetOnline(store, CFG);
    const f = vi.fn(async (_u: string) => json([{ user_id: 'u', username: 'Budi', kost_name: 'Warnet B', score: 5_000_000, elapsed_days: 12, verified: true, updated_at: 't' }]));
    vi.stubGlobal('fetch', f);
    const r = await c.ranking();
    expect(r.data![0]).toMatchObject({ username: 'Budi', score: 5_000_000, verified: true });
    expect(String(f.mock.calls[0]![0])).toContain(`category=eq.${RANK_CATEGORY}`);
    expect(String(f.mock.calls[0]![0])).toContain(encodeURIComponent(RANK_SCOPE));
  });

  it('save lama tanpa rekaman tidak dikirim ke peringkat', async () => {
    mem.set('nge-kost:supabase:session', JSON.stringify({ user: { id: 'u1', username: 'Budi', accessToken: 't', expiresAt: Date.now() + 3_600_000 } }));
    const c = new WarnetOnline(store, CFG);
    const s = newGame(); s.rp.broken = true;
    expect((await c.submit(s)).error).toMatch(/tanpa rekaman/);
  });
});

describe('API /api/warnet/submit', () => {
  const env = { SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'svc' };
  const res = () => { const r = { code: 0, body: null as unknown, status(c: number) { r.code = c; return r; }, json(b: unknown) { r.body = b; } }; return r; };
  let ip = 0;
  const call = async (body: unknown, token = 'jwt') => { const r = res(); await submit({ method: 'POST', headers: { authorization: `Bearer ${token}`, 'x-forwarded-for': `10.0.0.${++ip}` }, body }, r); return r; };

  beforeEach(() => { Object.assign(process.env, env); });

  it('menolak metode salah, tanpa token, dan payload kosong', async () => {
    const r1 = res(); await submit({ method: 'GET', headers: {} }, r1); expect(r1.code).toBe(405);
    const r2 = res(); await submit({ method: 'POST', headers: { 'x-forwarded-for': '9.9.9.9' }, body: {} }, r2); expect(r2.code).toBe(401);
    expect((await call({})).code).toBe(400);
  });

  it('menolak skor palsu dan rekaman yang dimanipulasi (replay)', async () => {
    const s = play(5);
    const log = { seed: s.rp.seed, juragan: s.juragan, name: s.name, bonus: 0, hours: s.rp.n, entries: s.rp.entries };
    vi.stubGlobal('fetch', vi.fn(async () => json({})));
    expect((await call({ replay: log, claim: { score: s.stats.totalCuan * 50 } })).code).toBe(400);
    expect((await call({ replay: { ...log, entries: [[0, { type: 'grant', amount: 9e9 }], ...log.entries] }, claim: { score: s.stats.totalCuan } })).code).toBe(400);
  });

  it('rekaman sah: skor disimpan terverifikasi; skor lebih rendah dari rekor lama tidak menimpa', async () => {
    const s = play(5);
    const log = { seed: s.rp.seed, juragan: s.juragan, name: s.name, bonus: 0, hours: s.rp.n, entries: s.rp.entries };
    let posted: Record<string, unknown> | null = null;
    let prevScore: number | null = null;
    let uid = 'uid-1';
    vi.stubGlobal('fetch', vi.fn(async (u: string, init?: RequestInit) => {
      if (u.includes('/auth/v1/user')) return json({ id: uid, user_metadata: { username: 'Budi' } });
      if (u.includes('/bans')) return json([]);
      if (u.includes('/profiles')) return json([{ username: 'Budi' }]);
      if (init?.method === 'POST') { posted = JSON.parse(String(init.body)); return json([{ ...posted, id: 'e1' }]); }
      if (u.includes('/leaderboard_entries')) return json(prevScore === null ? [] : [{ user_id: 'uid-1', username: 'Budi', kost_name: 'W', score: prevScore, elapsed_days: 9, verified: true, updated_at: 't' }]);
      return json({});
    }));
    const ok = await call({ replay: log, claim: { score: s.stats.totalCuan } }, 'jwt-a');
    expect(ok.code).toBe(200);
    expect(posted).toMatchObject({ category: RANK_CATEGORY, scope_key: RANK_SCOPE, verified: true, user_id: 'uid-1' });
    expect(Number((posted as unknown as { score: number }).score)).toBe(Math.round(s.stats.totalCuan));
    posted = null; prevScore = 999_999_999; uid = 'uid-2';
    const kept = await call({ replay: log, claim: { score: s.stats.totalCuan } }, 'jwt-b');
    expect(kept.code).toBe(200); expect(posted).toBeNull();
  });
});
