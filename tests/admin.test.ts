import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanText, dailySeries, isAdminRequest, median, safeEqual, summarizeSaves, wibDay } from '../api/_lib/adminCore';
import handler from '../api/admin/[action]';
import ping from '../api/presence/ping';
import redeem from '../api/redeem';
import { applyBuildDiscount, getLiveEvent, setLiveEvent } from '../src/online/liveEvent';

const TOKEN = 'token-admin-yang-panjang-123';

function call(h: (req: never, res: never) => Promise<void>, req: Record<string, unknown>): Promise<{ status: number; body: any }> {
  return new Promise((resolve) => {
    let status = 200;
    const res = { status(c: number) { status = c; return res; }, json(b: unknown) { resolve({ status, body: b }); }, setHeader() {} };
    void h(req as never, res as never);
  });
}

describe('inti admin: fungsi murni', () => {
  it('safeEqual dan isAdminRequest: token harus sama persis dan ADMIN_TOKEN minimal 16 karakter', () => {
    expect(safeEqual('abc', 'abc')).toBe(true);
    expect(safeEqual('abc', 'abd')).toBe(false);
    expect(safeEqual('abc', 'abcd')).toBe(false);
    expect(isAdminRequest({ authorization: `Bearer ${TOKEN}` }, TOKEN)).toBe(true);
    expect(isAdminRequest({ 'x-admin-token': TOKEN }, TOKEN)).toBe(true);
    expect(isAdminRequest({ authorization: 'Bearer salah' }, TOKEN)).toBe(false);
    expect(isAdminRequest({}, TOKEN)).toBe(false);
    expect(isAdminRequest({ authorization: 'Bearer pendek' }, 'pendek')).toBe(false); // token lemah ditolak
    expect(isAdminRequest(undefined, TOKEN)).toBe(false);
  });

  it('dailySeries mengisi hari kosong dengan 0, memakai hari WIB, dan mengabaikan tanggal di luar rentang', () => {
    const now = Date.parse('2026-12-10T20:00:00Z'); // 11 Des 03.00 WIB
    expect(wibDay(now)).toBe('2026-12-11');
    const s = dailySeries(['2026-12-11', '2026-12-11', '2026-12-09T18:00:00Z', '2026-01-01'], 3, now);
    expect(s.map((x) => x.day)).toEqual(['2026-12-09', '2026-12-10', '2026-12-11']);
    expect(s.map((x) => x.n)).toEqual([0, 1, 2]); // 09T18:00Z = 10 Des 01.00 WIB
  });

  it('summarizeSaves menghitung rata-rata, median, sebaran umur, dan kota; kosong aman', () => {
    expect(summarizeSaves([])).toMatchObject({ count: 0, avgDays: 0, medianDays: 0, avgNetWorth: 0 });
    const s = summarizeSaves([
      { elapsed_days: 10, net_worth: 1_000_000, city_id: 'bandung' },
      { elapsed_days: 100, net_worth: 3_000_000, city_id: 'bandung' },
      { elapsed_days: 400, net_worth: 8_000_000, city_id: 'jakarta' },
    ]);
    expect(s.count).toBe(3);
    expect(s.avgDays).toBe(170);
    expect(s.medianDays).toBe(100);
    expect(s.avgNetWorth).toBe(4_000_000);
    expect(s.byCity).toEqual({ bandung: 2, jakarta: 1 });
    expect(s.byAge).toMatchObject({ '0-30 hari': 1, '91-365 hari': 1, '> 365 hari': 1 });
    expect(median([5, 1, 9])).toBe(5);
  });

  it('cleanText membuang karakter kontrol dan membatasi panjang', () => {
    expect(cleanText('  halo\u0000 dunia\u0007  ', 50)).toBe('halo dunia');
    expect(cleanText('x'.repeat(500), 10)).toHaveLength(10);
    expect(cleanText(null, 10)).toBe('');
  });
});

describe('API admin dan kehadiran', () => {
  const saved = { ...process.env };
  beforeEach(() => { process.env.ADMIN_TOKEN = TOKEN; process.env.SUPABASE_URL = ''; process.env.SUPABASE_SERVICE_ROLE_KEY = ''; process.env.VITE_SUPABASE_URL = ''; });
  afterEach(() => { process.env = { ...saved }; vi.unstubAllGlobals(); });

  it('menolak tanpa token, token salah, dan bila ADMIN_TOKEN belum diset', async () => {
    expect((await call(handler, { method: 'GET', headers: {}, query: { action: 'stats' } })).status).toBe(401);
    expect((await call(handler, { method: 'GET', headers: { authorization: 'Bearer salah' }, query: { action: 'stats' } })).status).toBe(401);
    process.env.ADMIN_TOKEN = '';
    expect((await call(handler, { method: 'GET', headers: { authorization: `Bearer ${TOKEN}` }, query: { action: 'stats' } })).status).toBe(503);
  });

  it('token benar tanpa Supabase: ping berhasil, aksi lain 503', async () => {
    const h = { authorization: `Bearer ${TOKEN}` };
    expect((await call(handler, { method: 'GET', headers: h, query: { action: 'ping' } })).body).toMatchObject({ ok: true, supabase: false });
    expect((await call(handler, { method: 'GET', headers: h, query: { action: 'stats' } })).status).toBe(503);
  });

  it('pembatas percobaan salah: setelah 10 kali dari IP yang sama dikunci 429', async () => {
    const headers = { 'x-forwarded-for': '9.9.9.9', authorization: 'Bearer salah' };
    let last = 0;
    for (let i = 0; i < 12; i++) last = (await call(handler, { method: 'GET', headers, query: { action: 'ping' } })).status;
    expect(last).toBe(429);
    // IP lain tidak terkunci
    expect((await call(handler, { method: 'GET', headers: { 'x-forwarded-for': '8.8.8.8', authorization: 'Bearer salah' }, query: { action: 'ping' } })).status).toBe(401);
  });

  it('aksi dengan Supabase: id tidak valid ditolak, hapus akun wajib konfirmasi nama persis', async () => {
    process.env.SUPABASE_URL = 'https://x.supabase.co'; process.env.SUPABASE_SERVICE_ROLE_KEY = 'srv';
    const calls: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (u: string, init?: { method?: string }) => {
      calls.push(`${init?.method ?? 'GET'} ${u}`);
      if (String(u).includes('/rest/v1/profiles')) return new Response(JSON.stringify([{ username: 'Budi' }]), { status: 200 });
      return new Response('{}', { status: 200 });
    }));
    const h = { authorization: `Bearer ${TOKEN}`, 'x-forwarded-for': '7.7.7.7' };
    expect((await call(handler, { method: 'POST', headers: h, query: { action: 'ban' }, body: { userId: 'bukan-uuid' } })).status).toBe(400);
    const id = '123e4567-e89b-12d3-a456-426614174000';
    const bad = await call(handler, { method: 'POST', headers: h, query: { action: 'delete_user' }, body: { userId: id, confirm: 'salah' } });
    expect(bad.status).toBe(400);
    expect(calls.some((c) => c.startsWith('DELETE') && c.includes('/auth/v1/admin/users/'))).toBe(false); // belum ada penghapusan
    const ok = await call(handler, { method: 'POST', headers: h, query: { action: 'delete_user' }, body: { userId: id, confirm: 'Budi' } });
    expect(ok.status).toBe(200);
    expect(calls.some((c) => c.startsWith('DELETE') && c.includes(`/auth/v1/admin/users/${id}`))).toBe(true);
  });

  it('kekuasaan admin: edit save (kas, level, berkah, inbox), pengaman airdrop/reset, dan dedupe peringkat', async () => {
    process.env.SUPABASE_URL = 'https://x.supabase.co'; process.env.SUPABASE_SERVICE_ROLE_KEY = 'srv';
    const uid = '123e4567-e89b-12d3-a456-426614174000';
    let savedPatch: any = null;
    const deletedIds: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (u: string, init?: { method?: string; body?: string }) => {
      const url = String(u);
      const method = init?.method ?? 'GET';
      if (url.includes('/rest/v1/cloud_saves') && method === 'GET') {
        return new Response(JSON.stringify([{
          id: 'save-1', user_id: uid, slot: 'auto', kost_name: 'Kost Lama', net_worth: 20_000_000,
          state_json: {
            version: 15,
            state: {
              clock: { date: { y: 2026, m: 5, d: 10 }, elapsedDays: 40 },
              finance: { cash: 10_000_000, ledger: [], reports: [] },
              progress: { xp: 10 },
              reputation: 50,
              supplies: { token: 20, galon: 30, gas: 40 },
              properties: [{ name: 'Kost Lama', rooms: [{ id: 'r1', cleanliness: 40, condition: 55 }] }],
              inbox: [],
            },
          },
        }]), { status: 200 });
      }
      if (url.includes('/rest/v1/cloud_saves') && method === 'PATCH') {
        savedPatch = JSON.parse(init?.body ?? '{}');
        return new Response('[]', { status: 200 });
      }
      if (url.includes('/rest/v1/leaderboard_entries') && method === 'GET') {
        return new Response(JSON.stringify([
          { id: 'lb1', user_id: uid, score: 50_000_000 },
          { id: 'lb2', user_id: uid, score: 15_000_000 },
        ]), { status: 200 });
      }
      if (url.includes('/rest/v1/leaderboard_entries') && method === 'DELETE') {
        deletedIds.push(url);
        return new Response('[]', { status: 200 });
      }
      return new Response('{}', { status: 200 });
    }));

    const h = { authorization: `Bearer ${TOKEN}`, 'x-forwarded-for': '6.6.6.6' };
    const edit = await call(handler, {
      method: 'POST', headers: h, query: { action: 'player_edit_save' },
      body: { userId: uid, cashDelta: 5_000_000, levelSet: 5, reputationSet: 95, kostName: 'Kost Sultan', bless: true, clearLoans: true, unlockAllRooms: true, inboxMessage: 'Bonus dari Admin!' },
    });
    expect(edit.status).toBe(200);
    expect(edit.body).toMatchObject({ ok: true, cash: 15_000_000, netWorth: 25_000_000, level: 5, reputation: 95, kostName: 'Kost Sultan', roomsAdded: 19 });
    expect(savedPatch.state_json.savedBy).toBe('admin');
    expect(savedPatch.state_json.state.supplies).toEqual({ token: 100, galon: 100, gas: 100 });
    expect(savedPatch.state_json.state.properties[0].rooms).toHaveLength(20);
    expect(savedPatch.state_json.state.properties[0].rooms[0]).toMatchObject({ cleanliness: 100, condition: 100 });
    expect(savedPatch.state_json.state.inbox[0]).toMatchObject({ from: '👑 Admin Nge-Kost', textKey: 'msg.admin', params: { text: 'Bonus dari Admin!' } });

    // Pengaman konfirmasi wajib untuk airdrop & reset peringkat
    expect((await call(handler, { method: 'POST', headers: h, query: { action: 'airdrop_all' }, body: { cashDelta: 1_000_000, confirm: 'SALAH' } })).status).toBe(400);
    expect((await call(handler, { method: 'POST', headers: h, query: { action: 'leaderboard_reset' }, body: { category: 'net_worth', confirm: 'SALAH' } })).status).toBe(400);

    // Dedupe peringkat menghapus entri ganda (lb2) dan menyisakan tertinggi (lb1)
    const ded = await call(handler, { method: 'POST', headers: h, query: { action: 'leaderboard_dedupe' }, body: {} });
    expect(ded.status).toBe(200);
    expect(ded.body).toMatchObject({ ok: true, removed: 1 });
    expect(deletedIds.some((u) => u.includes('id=eq.lb2'))).toBe(true);
  });

  it('denyut kehadiran: tanpa token 401; token tak sah 401; konfigurasi kosong dilewati', async () => {
    expect((await call(ping, { method: 'GET' })).status).toBe(405);
    expect((await call(ping, { method: 'POST', headers: {} })).body).toMatchObject({ ok: false });
    process.env.SUPABASE_URL = 'https://x.supabase.co'; process.env.SUPABASE_SERVICE_ROLE_KEY = 'srv';
    expect((await call(ping, { method: 'POST', headers: {} })).status).toBe(401);
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 401 })));
    expect((await call(ping, { method: 'POST', headers: { authorization: 'Bearer abc' } })).status).toBe(401);
  });

  it('LiveOps: event multiplier/diskon, kode redeem (berhasil & tolak klaim ganda)', async () => {
    setLiveEvent({ active: true, title: 'Akhir Pekan', rentMult: 1.5, xpMult: 2, buildDiscountPct: 25, expiresAt: null });
    expect(getLiveEvent()).toMatchObject({ active: true, rentMult: 1.5, xpMult: 2, buildDiscountPct: 25 });
    expect(applyBuildDiscount(10_000_000)).toBe(7_500_000);
    setLiveEvent(null);
    expect(applyBuildDiscount(10_000_000)).toBe(10_000_000);

    process.env.SUPABASE_URL = 'https://x.supabase.co'; process.env.SUPABASE_SERVICE_ROLE_KEY = 'srv';
    let claimed = false;
    vi.stubGlobal('fetch', vi.fn(async (u: string, init?: { method?: string }) => {
      const url = String(u);
      const method = init?.method ?? 'GET';
      if (url.includes('/auth/v1/user')) return new Response(JSON.stringify({ id: 'u1' }), { status: 200 });
      if (url.includes('/rest/v1/redeem_codes') && method === 'GET') {
        return new Response(JSON.stringify([{ code: 'NGEKOST2026', cash: 10_000_000, xp: 200, bless: true, max_uses: 50, used_count: 0, note: 'Promo', active: true, expires_at: null }]), { status: 200 });
      }
      if (url.includes('/rest/v1/redeem_claims') && method === 'POST') {
        if (claimed) return new Response('duplicate', { status: 409 });
        claimed = true;
        return new Response('[]', { status: 201 });
      }
      return new Response('[]', { status: 200 });
    }));

    const first = await call(redeem, { method: 'POST', headers: { authorization: 'Bearer tok' }, body: { code: 'ngekost2026' } });
    expect(first.status).toBe(200);
    expect(first.body).toMatchObject({ ok: true, reward: { code: 'NGEKOST2026', cash: 10_000_000, xp: 200, bless: true } });

    const second = await call(redeem, { method: 'POST', headers: { authorization: 'Bearer tok' }, body: { code: 'NGEKOST2026' } });
    expect(second.status).toBe(409);
  });
});
