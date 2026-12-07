import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanText, dailySeries, isAdminRequest, median, rateHit, resetMaintenanceCache, resetRateLimits, safeEqual, summarizeSaves, wibDay } from '../api/_lib/adminCore';
import config from '../api/config';
import eventHandler from '../api/_lib/h/event';
import deleteAccount from '../api/_lib/h/account-delete';
import submitScore from '../api/_lib/h/leaderboard-submit';
import dailyClaim from '../api/_lib/h/daily-claim';
import handler from '../api/admin/[action]';
import ping from '../api/_lib/h/presence-ping';
import redeem from '../api/_lib/h/redeem';
import socialProfile from '../api/_lib/h/social-profile';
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

  it('kekuasaan admin: God Mode dihapus, pengaman airdrop/reset, dan dedupe peringkat', async () => {
    process.env.SUPABASE_URL = 'https://x.supabase.co'; process.env.SUPABASE_SERVICE_ROLE_KEY = 'srv';
    const uid = '123e4567-e89b-12d3-a456-426614174000';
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
    // God Mode sudah dihapus: aksi edit save langsung tidak dikenal lagi
    expect((await call(handler, { method: 'POST', headers: h, query: { action: 'player_edit_save' }, body: { userId: uid, cashSet: 1 } })).status).toBe(404);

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
      if (url.includes('/rest/v1/redeem_claims') && method === 'GET') return new Response(JSON.stringify(claimed ? [{ code: 'NGEKOST2026' }] : []), { status: 200 });
      if (url.includes('/rest/v1/redeem_codes') && method === 'PATCH') return new Response(JSON.stringify([{ code: 'NGEKOST2026' }]), { status: 200 });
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

  it('Berkunjung ke kost orang lain: full=1 menyaring data privat, buku tamu & bonus kunjungan harian bekerja', async () => {
    process.env.SUPABASE_URL = 'https://x.supabase.co'; process.env.SUPABASE_SERVICE_ROLE_KEY = 'srv';
    let targetMeta: any = {};
    let viewerMeta: any = {};
    vi.stubGlobal('fetch', vi.fn(async (u: string, init?: { method?: string; body?: string }) => {
      const url = String(u);
      const method = init?.method ?? 'GET';
      if (url.includes('/auth/v1/user')) return new Response(JSON.stringify({ id: 'viewer-1', user_metadata: { username: 'Bram' } }), { status: 200 });
      if (url.includes('/rest/v1/cloud_saves')) {
        return new Response(JSON.stringify([{
          kost_name: 'Kost Tetangga',
          elapsed_days: 45,
          net_worth: 35_000_000,
          state_json: {
            version: 15,
            state: {
              clock: { date: { y: 2026, m: 6, d: 1 }, elapsedDays: 45 },
              finance: { cash: 99_000_000, ledger: [{ secret: true }], reports: [] },
              inbox: [{ id: 'm1', textKey: 'rahasia' }],
              loans: [{ id: 'l1', remaining: 5_000_000 }],
              reputation: 82,
              progress: { xp: 500 },
              decor: { owned: [], facade: 'mint', sign: 'kayu' },
              properties: [{
                id: 'p1', name: 'Kost Tetangga', city: 'Jakarta', district: 'Jaksel', ageYears: 1,
                rooms: [{ id: 'room_1', name: 'Kamar 1', floor: 1, sizeM2: 12, type: 'campur', rent: 1_200_000, cleanliness: 92, condition: 95, bathroom: 'dalam', facilities: ['kasur', 'ac'], tenantId: 't1', neighbors: [] }],
                common: ['wifi'],
              }],
              tenants: { t1: { id: 't1', name: 'Rina', gender: 'P', status: 'tinggal', roomId: 'room_1', satisfaction: 88, cash: 5_000_000 } },
            },
          },
        }]), { status: 200 });
      }
      if (url.includes('/rest/v1/player_meta') && method === 'GET') {
        const isViewer = url.includes('viewer-1');
        return new Response(JSON.stringify([{ daily_reward: isViewer ? viewerMeta : targetMeta }]), { status: 200 });
      }
      if (url.includes('/rest/v1/player_meta') && method === 'POST') {
        const row = JSON.parse(init?.body ?? '{}');
        if (row.user_id === 'viewer-1') viewerMeta = row.daily_reward;
        else targetMeta = row.daily_reward;
        return new Response('[]', { status: 200 });
      }
      return new Response('[]', { status: 200 });
    }));

    const visit = await call(socialProfile, { method: 'GET', headers: { authorization: 'Bearer tok' }, query: { userId: 'target-1', full: '1' } });
    expect(visit.status).toBe(200);
    expect(visit.body.visitState.properties[0].rooms).toHaveLength(1);
    expect(visit.body.visitState.finance.cash).toBe(0); // kas privat disaring
    expect(visit.body.visitState.inbox).toEqual([]); // inbox privat disaring
    expect(visit.body.visitState.loans).toEqual([]); // pinjaman privat disaring

    const gb = await call(socialProfile, { method: 'POST', headers: { authorization: 'Bearer tok' }, body: { action: 'guestbook', targetUserId: 'target-1', message: 'Kostnya rapi banget!' } });
    expect(gb.status).toBe(200);
    expect(gb.body.guestbook[0]).toMatchObject({ username: 'Bram', message: 'Kostnya rapi banget!' });

    const bonus1 = await call(socialProfile, { method: 'POST', headers: { authorization: 'Bearer tok' }, body: { action: 'visit_bonus', targetUserId: 'target-1' } });
    expect(bonus1.status).toBe(200);
    expect(bonus1.body.reward).toMatchObject({ cash: 100_000, xp: 5 });

    // Tidak boleh klaim bonus 2x untuk kost yang sama di hari yang sama
    const bonusDup = await call(socialProfile, { method: 'POST', headers: { authorization: 'Bearer tok' }, body: { action: 'visit_bonus', targetUserId: 'target-1' } });
    expect(bonusDup.status).toBe(409);

    // Tidak boleh klaim bonus di kost sendiri
    const bonusSelf = await call(socialProfile, { method: 'POST', headers: { authorization: 'Bearer tok' }, body: { action: 'visit_bonus', targetUserId: 'viewer-1' } });
    expect(bonusSelf.status).toBe(400);
  });

  it('alur hadiah: admin kirim Hadiah Live/airdrop -> pemain mengklaimnya sekali saat di dalam game; pemain diblokir diberi tanda banned', async () => {
    process.env.SUPABASE_URL = 'https://x.supabase.co'; process.env.SUPABASE_SERVICE_ROLE_KEY = 'srv';
    const uid = '123e4567-e89b-12d3-a456-426614174000';
    const uid2 = '223e4567-e89b-12d3-a456-426614174000';
    const gifts: any[] = [];
    let banned = false;
    let authId = uid;
    let saveWrites = 0;
    vi.stubGlobal('fetch', vi.fn(async (u: string, init?: { method?: string; body?: string }) => {
      const url = String(u);
      const method = init?.method ?? 'GET';
      if (url.includes('/auth/v1/user')) return new Response(JSON.stringify({ id: authId }), { status: 200 });
      if (url.includes('/rest/v1/profiles') && method === 'GET') {
        return new Response(JSON.stringify(url.includes('offset=0') ? [{ id: uid }, { id: uid2 }] : []), { status: 200 });
      }
      if (url.includes('/rest/v1/cloud_saves') && method !== 'GET') saveWrites++;
      if (url.includes('/rest/v1/admin_gifts') && method === 'POST') {
        const parsed = JSON.parse(init?.body ?? '{}');
        const list = Array.isArray(parsed) ? parsed : [parsed];
        const rows = list.map((item: any) => {
          const row = { id: 'g' + gifts.length, claimed_at: null, ...item };
          gifts.push(row);
          return row;
        });
        return new Response(JSON.stringify(rows), { status: 201 });
      }
      if (url.includes('/rest/v1/admin_gifts') && method === 'GET') {
        return new Response(JSON.stringify(gifts.filter((g) => g.user_id === uid && !g.claimed_at)), { status: 200 });
      }
      if (url.includes('/rest/v1/admin_gifts') && method === 'PATCH') {
        const id = /id=eq\.([^&]+)/.exec(url)![1];
        const g = gifts.find((x) => x.id === id && !x.claimed_at);
        if (!g) return new Response('[]', { status: 200 });
        g.claimed_at = 'now';
        return new Response(JSON.stringify([g]), { status: 200 });
      }
      if (url.includes('/rest/v1/bans') && method === 'HEAD') return new Response(null, { status: 200, headers: { 'content-range': banned ? '0-0/1' : '*/0' } });
      if (url.includes('/rest/v1/bans')) return new Response('[]', { status: 200, headers: { 'content-range': banned ? '0-0/1' : '*/0' } });
      return new Response('[]', { status: 200, headers: { 'content-range': '*/0' } });
    }));
    const h = { authorization: `Bearer ${TOKEN}`, 'x-forwarded-for': '7.7.7.7' };

    const air = await call(handler, { method: 'POST', headers: h, query: { action: 'airdrop_all' }, body: { cashDelta: 1_000_000, message: 'Halo', confirm: 'KIRIM SEMUA' } });
    expect(air.status).toBe(200);
    expect(air.body).toMatchObject({ ok: true, updated: 2, total: 2 });
    expect(saveWrites).toBe(0); // airdrop tidak lagi menimpa simpanan pemain
    const one = await call(handler, { method: 'POST', headers: h, query: { action: 'gift_send' }, body: { userId: uid, xp: 100 } });
    expect(one.body).toMatchObject({ ok: true, sent: 1 });

    const doPing = (inGame: boolean) => call(ping, { method: 'POST', headers: { authorization: 'Bearer tok' }, body: { day: 3, inGame, version: '1.5' } });
    const lobby = await doPing(false);
    expect((lobby.body as any).gifts).toBeUndefined(); // di Lobby tidak diklaim
    const inGame = await doPing(true);
    expect((inGame.body as any).gifts).toHaveLength(2);
    expect((inGame.body as any).gifts[0]).toMatchObject({ cash: 1_000_000, message: 'Halo' });
    const again = await doPing(true);
    expect((again.body as any).gifts).toBeUndefined(); // sekali klaim

    banned = true;
    authId = uid2; // pemain lain (tidak terkena batas denyut 10 dtk)
    const b = await doPing(true);
    expect(b.body).toMatchObject({ ok: true, banned: true });
  });

  it('mode maintenance memblokir: config melaporkan aktif, kiriman skor/redeem/klaim ditolak 503; mati = normal lagi', async () => {
    process.env.SUPABASE_URL = 'https://x.supabase.co'; process.env.SUPABASE_SERVICE_ROLE_KEY = 'srv';
    resetMaintenanceCache();
    let maint = true;
    vi.stubGlobal('fetch', vi.fn(async (u: string) => {
      const url = String(u);
      if (url.includes('/rest/v1/announcements') && url.includes('kind=eq.maintenance')) {
        return new Response(JSON.stringify(maint ? [{ kind: 'maintenance', message: 'Sedang update' }] : []), { status: 200 });
      }
      if (url.includes('/auth/v1/user')) return new Response(JSON.stringify({ id: 'u1' }), { status: 200 });
      return new Response('[]', { status: 200 });
    }));
    const cfg = await call(config, { method: 'GET' });
    expect(cfg.body).toMatchObject({ maintenance: { active: true, message: 'Sedang update' } });
    const red = await call(redeem, { method: 'POST', headers: { authorization: 'Bearer t' }, body: { code: 'ABC' } });
    expect(red.status).toBe(503);
    expect(red.body).toMatchObject({ maintenance: true });
    const lb = await call(submitScore, { method: 'POST', headers: { authorization: 'Bearer t' }, body: {} });
    expect(lb.status).toBe(503);
    const daily = await call(dailyClaim, { method: 'POST', headers: { authorization: 'Bearer t' }, body: {} });
    expect(daily.status).toBe(503);

    maint = false;
    resetMaintenanceCache();
    const cfg2 = await call(config, { method: 'GET' });
    expect(cfg2.body).toMatchObject({ maintenance: { active: false } });
    const red2 = await call(redeem, { method: 'POST', headers: { authorization: 'Bearer t' }, body: { code: 'ABC' } });
    expect(red2.status).not.toBe(503);
    resetMaintenanceCache();
  });

  it('pembatas kecepatan: fungsi SQL dipakai bila ada, dan jatuh ke memori bila belum dibuat; redeem dibatasi 8/menit', async () => {
    process.env.SUPABASE_URL = 'https://x.supabase.co'; process.env.SUPABASE_SERVICE_ROLE_KEY = 'srv';
    resetRateLimits(); resetMaintenanceCache();
    // 1) rate_hit mengembalikan false -> ditolak
    vi.stubGlobal('fetch', vi.fn(async (u: string) => String(u).includes('/rpc/rate_hit') ? new Response('false', { status: 200 }) : new Response('[]', { status: 200 })));
    expect(await rateHit('https://x.supabase.co', 'srv', 'k1', 60, 3)).toBe(false);
    // 2) fungsi belum ada (404) -> pembatas memori: 3 lolos, ke-4 ditolak
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{"code":"PGRST202"}', { status: 404 })));
    const r = [];
    for (let i = 0; i < 4; i++) r.push(await rateHit('https://x.supabase.co', 'srv', 'k2', 60, 3));
    expect(r).toEqual([true, true, true, false]);
    // 3) redeem: setelah 8 percobaan per menit -> 429
    resetRateLimits();
    vi.stubGlobal('fetch', vi.fn(async (u: string) => {
      const url = String(u);
      if (url.includes('/auth/v1/user')) return new Response(JSON.stringify({ id: 'u9' }), { status: 200 });
      if (url.includes('/rest/v1/redeem_codes')) return new Response('[]', { status: 200 });
      return new Response('[]', { status: 200 });
    }));
    const codes: number[] = [];
    for (let i = 0; i < 10; i++) codes.push((await call(redeem, { method: 'POST', headers: { authorization: 'Bearer t' }, body: { code: 'TEBAK' + i } })).status);
    expect(codes.slice(0, 8).every((c) => c === 404)).toBe(true);
    expect(codes[8]).toBe(429);
    resetRateLimits();
  });

  it('analitik: hanya nama peristiwa dikenal yang disimpan, props dibersihkan, admin merangkum corong & galat', async () => {
    process.env.SUPABASE_URL = 'https://x.supabase.co'; process.env.SUPABASE_SERVICE_ROLE_KEY = 'srv';
    resetRateLimits();
    const stored: any[] = [];
    vi.stubGlobal('fetch', vi.fn(async (u: string, init?: { method?: string; body?: string }) => {
      const url = String(u);
      const method = init?.method ?? 'GET';
      if (url.includes('/auth/v1/user')) return new Response(JSON.stringify({ id: 'u1' }), { status: 200 });
      if (url.includes('/rest/v1/game_events') && method === 'POST') { stored.push(JSON.parse(init?.body ?? '{}')); return new Response('[]', { status: 201 }); }
      if (url.includes('/rest/v1/game_events') && method === 'GET') {
        return new Response(JSON.stringify([
          { name: 'tutorial_done', user_id: 'a', props: {}, day: 0, version: '1.5', created_at: new Date().toISOString() },
          { name: 'tutorial_done', user_id: 'b', props: {}, day: 0, version: '1.5', created_at: new Date().toISOString() },
          { name: 'day_7', user_id: 'a', props: {}, day: 7, version: '1.5', created_at: new Date().toISOString() },
          { name: 'sheet_open', user_id: 'a', props: { s: 'toko' }, day: 3, version: '1.5', created_at: new Date().toISOString() },
          { name: 'client_error', user_id: 'b', props: { msg: 'x is undefined', where: 'a.js:1' }, day: 3, version: '1.5', created_at: new Date().toISOString() },
          { name: 'client_error', user_id: 'a', props: { msg: 'x is undefined', where: 'a.js:1' }, day: 4, version: '1.5', created_at: new Date().toISOString() },
        ]), { status: 200 });
      }
      return new Response('[]', { status: 200, headers: { 'content-range': '*/7' } });
    }));
    const ev = await call(eventHandler, { method: 'POST', headers: { authorization: 'Bearer t' }, body: { version: '1.5', events: [
      { name: 'day_7', day: 7 }, { name: 'drop_table', day: 1 }, { name: 'client_error', props: { msg: 'boom', where: 'x', evil: { a: 1 } }, day: 2 },
    ] } });
    expect(ev.body).toMatchObject({ ok: true, stored: 2 }); // 'drop_table' tak dikenal -> dibuang
    expect(stored[0]).toMatchObject({ user_id: 'u1', name: 'day_7', day: 7 });
    expect(stored[1].props).toEqual({ msg: 'boom', where: 'x' }); // objek bersarang dibuang

    const h = { authorization: `Bearer ${TOKEN}`, 'x-forwarded-for': '11.22.33.44' };
    const an = await call(handler, { method: 'GET', headers: h, query: { action: 'analytics', days: '14' } });
    expect(an.status).toBe(200);
    const b = an.body as any;
    expect(b.funnel.find((f: any) => f.name === 'tutorial_done').users).toBe(2);
    expect(b.funnel.find((f: any) => f.name === 'day_7').users).toBe(1);
    expect(b.sheets[0]).toEqual({ s: 'toko', count: 1 });
    expect(b.errors[0]).toMatchObject({ msg: 'x is undefined', count: 2 });
  });

  it('cari teman lewat username dan hapus akun mandiri (wajib ketik username persis)', async () => {
    process.env.SUPABASE_URL = 'https://x.supabase.co'; process.env.SUPABASE_SERVICE_ROLE_KEY = 'srv';
    resetRateLimits(); resetMaintenanceCache();
    const calls: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (u: string, init?: { method?: string }) => {
      const url = String(u);
      const method = init?.method ?? 'GET';
      calls.push(`${method} ${url}`);
      if (url.includes('/auth/v1/user')) return new Response(JSON.stringify({ id: 'u1' }), { status: 200 });
      if (url.includes('/rest/v1/profiles') && url.includes('ilike')) {
        return new Response(JSON.stringify(url.includes('Bram') ? [{ id: 'u2', username: 'Bram', city_id: 'jakarta' }] : []), { status: 200 });
      }
      if (url.includes('/rest/v1/profiles')) return new Response(JSON.stringify([{ username: 'Bram' }]), { status: 200 });
      if (url.includes('/rest/v1/cloud_saves')) return new Response(JSON.stringify([{ kost_name: 'Kost Melati', city_id: 'jakarta' }]), { status: 200 });
      return new Response('[]', { status: 200 });
    }));
    const found = await call(socialProfile, { method: 'GET', query: { username: 'Bram' } });
    expect(found.body).toMatchObject({ ok: true, userId: 'u2', username: 'Bram', kostName: 'Kost Melati' });
    const none = await call(socialProfile, { method: 'GET', query: { username: 'Hantu' } });
    expect(none.status).toBe(404);

    const bad = await call(deleteAccount, { method: 'POST', headers: { authorization: 'Bearer t' }, body: { confirm: 'salah' } });
    expect(bad.status).toBe(400);
    expect(calls.some((c) => c.startsWith('DELETE') && c.includes('/auth/v1/admin/users/u1'))).toBe(false);
    const ok = await call(deleteAccount, { method: 'POST', headers: { authorization: 'Bearer t' }, body: { confirm: 'bram' } });
    expect(ok.status).toBe(200);
    expect(calls.some((c) => c.startsWith('DELETE') && c.includes('/auth/v1/admin/users/u1'))).toBe(true);
    const noTok = await call(deleteAccount, { method: 'POST', headers: {}, body: { confirm: 'bram' } });
    expect(noTok.status).toBe(401);
  });

  it('upgrade admin v2: detail berlian & cabang, batch airdrop, batal hadiah, hapus test saweria, dan toggle pengumuman aman', async () => {
    process.env.SUPABASE_URL = 'https://x.supabase.co'; process.env.SUPABASE_SERVICE_ROLE_KEY = 'srv';
    resetRateLimits(); resetMaintenanceCache();
    const uid = '123e4567-e89b-12d3-a456-426614174000';
    const gid = '223e4567-e89b-12d3-a456-426614174000';
    const aid = '323e4567-e89b-12d3-a456-426614174000';
    const recorded: { method: string; url: string; body?: any }[] = [];

    vi.stubGlobal('fetch', vi.fn(async (u: string, init?: { method?: string; body?: string }) => {
      const url = String(u);
      const method = init?.method ?? 'GET';
      const parsedBody = init?.body ? JSON.parse(init.body) : undefined;
      recorded.push({ method, url, body: parsedBody });
      if (url.includes('/rest/v1/profiles') && method === 'GET') {
        return new Response(JSON.stringify([{ id: uid, username: 'JuraganTest' }, { id: '423e4567-e89b-12d3-a456-426614174000', username: 'Juragan2' }]), { status: 200 });
      }
      if (url.includes('/rest/v1/cloud_saves') && url.includes('state_json')) {
        return new Response(JSON.stringify([{
          id: 's1', slot: 'auto', kost_name: 'Kost Sultan', net_worth: 500_000_000,
          state_json: {
            state: {
              finance: { cash: 50_000_000 },
              diamonds: 25.3,
              progress: { xp: 1000 },
              reputation: 92,
              decor: { supporterBadge: true, goldenFrame: true, presetsUnlocked: true },
              world: { autoScreen: true, smartAssist: true, extraBuilderSlots: 2 },
              properties: [{ name: 'Kost Sultan', rooms: [{ id: 'r1', name: 'Kamar 1', floor: 1, bathroom: 'dalam', rent: 3_000_000, cleanliness: 95, condition: 90, facilities: ['ac'], tenantId: null }], common: ['wifi'] }],
              branches: [{ cityId: 'yogyakarta', level: 2, manager: true, paid: 200_000_000, lastIncome: 12_000_000 }],
              loans: [],
              holdings: [],
              staff: [],
              tenants: {},
            },
          },
        }]), { status: 200 });
      }
      if (url.includes('/rest/v1/saweria_donations') && method === 'GET') {
        return new Response(JSON.stringify([{ id: 'tx1', donator_name: 'Budi', amount_raw: 25000, diamonds: 70, status: 'delivered', created_at: '2026-12-07T00:00:00Z' }]), { status: 200 });
      }
      if (url.includes('/rest/v1/admin_gifts') && method === 'GET') {
        return new Response(JSON.stringify([{ id: gid, cash: 0, xp: 0, diamonds: 15, bless: false, clear_loans: false, message: 'Bonus', created_at: '2026-12-07T00:00:00Z' }]), { status: 200 });
      }
      return new Response('[]', { status: 200 });
    }));

    const h = { authorization: `Bearer ${TOKEN}`, 'x-forwarded-for': '5.5.5.5' };

    // 1. Detail pemain memuat saldo berlian, exclusivePerks, branches, pendingGifts(diamonds), dan saweriaHistory
    const det = await call(handler, { method: 'GET', headers: h, query: { action: 'player', id: uid } });
    expect(det.status).toBe(200);
    expect(det.body.autoSummary.diamonds).toBe(25.3);
    expect(det.body.autoSummary.exclusivePerks).toContain('👑 Lencana Sultan');
    expect(det.body.autoSummary.exclusivePerks).toContain('🕶️ Auto-Screen');
    expect(det.body.kostDetail.branches).toHaveLength(1);
    expect(det.body.pendingGifts[0].diamonds).toBe(15);
    expect(det.body.saweriaHistory).toHaveLength(1);

    // 2. Batch airdrop mengirim array dalam 1 POST + mendukung diamonds
    const air = await call(handler, { method: 'POST', headers: h, query: { action: 'gift_send' }, body: { userId: 'ALL', cash: 1_000_000, diamonds: 5, xp: 100, bless: true, message: 'Kompensasi', confirm: 'KIRIM SEMUA' } });
    expect(air.status).toBe(200);
    expect(air.body.sent).toBe(2);
    const batchCall = recorded.find((c) => c.method === 'POST' && c.url.includes('/rest/v1/admin_gifts') && Array.isArray(c.body));
    expect(batchCall).toBeDefined();
    expect(batchCall!.body).toHaveLength(2);
    expect(batchCall!.body[0]).toMatchObject({ cash: 1_000_000, diamonds: 5, xp: 100, bless: true });

    // 3. Batal hadiah tertunda
    const cancel = await call(handler, { method: 'POST', headers: h, query: { action: 'gift_cancel' }, body: { id: gid } });
    expect(cancel.status).toBe(200);
    expect(recorded.some((c) => c.method === 'DELETE' && c.url.includes(`/rest/v1/admin_gifts?id=eq.${gid}&claimed_at=is.null`))).toBe(true);

    // 4. Hapus log test Saweria
    const clr = await call(handler, { method: 'POST', headers: h, query: { action: 'saweria_clear_tests' }, body: {} });
    expect(clr.status).toBe(200);
    expect(recorded.some((c) => c.method === 'DELETE' && c.url.includes('/rest/v1/saweria_donations?status=eq.test'))).toBe(true);

    // 5. Toggle pengumuman hanya mengubah kolom active tanpa menimpa expires_at / kind
    const tog = await call(handler, { method: 'POST', headers: h, query: { action: 'announce_save' }, body: { id: aid, toggleOnly: true, active: false } });
    expect(tog.status).toBe(200);
    const patchAnn = recorded.find((c) => c.method === 'PATCH' && c.url.includes(`/rest/v1/announcements?id=eq.${aid}`));
    expect(patchAnn?.body).toEqual({ active: false });
  });
});

