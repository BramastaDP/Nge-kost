import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetRateLimits, resetMaintenanceCache, wibDay } from '../api/_lib/adminCore';

const sent: { endpoint: string }[] = [];
let failWith: number | null = null;
vi.mock('web-push', () => ({
  default: {
    setVapidDetails: vi.fn(),
    sendNotification: vi.fn(async (sub: { endpoint: string }) => {
      if (failWith) throw Object.assign(new Error('gone'), { statusCode: failWith });
      sent.push(sub);
    }),
  },
}));

import subscribe from '../api/_lib/h/push-subscribe';
import send from '../api/_lib/h/push-send';

function call(h: (req: never, res: never) => Promise<void>, req: Record<string, unknown>): Promise<{ status: number; body: any }> {
  return new Promise((resolve) => {
    let status = 200;
    const res = { status(c: number) { status = c; return res; }, json(b: unknown) { resolve({ status, body: b }); } };
    void h(req as never, res as never);
  });
}

const EP = 'https://fcm.googleapis.com/fcm/send/abcdefghijklmnop';
const KEYS = { p256dh: 'B'.repeat(60), auth: 'a'.repeat(16) };

beforeEach(() => {
  process.env.SUPABASE_URL = 'https://x.supabase.co'; process.env.SUPABASE_SERVICE_ROLE_KEY = 'srv';
  process.env.VAPID_PUBLIC_KEY = 'pub'; process.env.VAPID_PRIVATE_KEY = 'priv'; process.env.CRON_SECRET = 'rahasia-cron-yang-panjang';
  sent.length = 0; failWith = null; resetRateLimits(); resetMaintenanceCache();
});
afterEach(() => { vi.unstubAllGlobals(); });

describe('pengingat harian (Web Push)', () => {
  it('subscribe: wajib login, endpoint https valid, upsert; unsubscribe menghapus milik sendiri', async () => {
    const calls: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (u: string, init?: { method?: string }) => {
      const url = String(u); calls.push(`${init?.method ?? 'GET'} ${url}`);
      if (url.includes('/auth/v1/user')) return new Response(JSON.stringify({ id: 'u1' }), { status: 200 });
      return new Response('[]', { status: 200 });
    }));
    expect((await call(subscribe, { method: 'POST', headers: {}, body: {} })).status).toBe(401);
    const bad = await call(subscribe, { method: 'POST', headers: { authorization: 'Bearer t' }, body: { subscription: { endpoint: 'http://evil', keys: KEYS } } });
    expect(bad.status).toBe(400);
    const ok = await call(subscribe, { method: 'POST', headers: { authorization: 'Bearer t' }, body: { subscription: { endpoint: EP, keys: KEYS } } });
    expect(ok.status).toBe(200);
    expect(calls.some((c) => c.startsWith('POST') && c.includes('/rest/v1/push_subscriptions'))).toBe(true);
    const un = await call(subscribe, { method: 'POST', headers: { authorization: 'Bearer t' }, body: { action: 'unsubscribe', subscription: { endpoint: EP } } });
    expect(un.status).toBe(200);
    expect(calls.some((c) => c.startsWith('DELETE') && c.includes('user_id=eq.u1'))).toBe(true);
  });

  it('send: butuh CRON_SECRET; hanya kirim ke yang lama tidak main & belum klaim hari ini; hapus langganan mati', async () => {
    const today = wibDay(Date.now());
    const old = new Date(Date.now() - 30 * 3_600_000).toISOString();
    const fresh = new Date(Date.now() - 1 * 3_600_000).toISOString();
    const deleted: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (u: string, init?: { method?: string }) => {
      const url = String(u);
      if (url.includes('/rest/v1/announcements')) return new Response('[]', { status: 200 });
      if (url.includes('/rest/v1/push_subscriptions') && (init?.method ?? 'GET') === 'GET') {
        return new Response(JSON.stringify([
          { endpoint: 'https://p/a-longlonglong', user_id: 'ua', p256dh: 'x', auth: 'y', last_sent_at: null },   // layak
          { endpoint: 'https://p/b-longlonglong', user_id: 'ub', p256dh: 'x', auth: 'y', last_sent_at: null },   // baru main
          { endpoint: 'https://p/c-longlonglong', user_id: 'uc', p256dh: 'x', auth: 'y', last_sent_at: null },   // sudah klaim
        ]), { status: 200 });
      }
      if (url.includes('/rest/v1/presence')) return new Response(JSON.stringify([{ user_id: 'ua', last_seen: old }, { user_id: 'ub', last_seen: fresh }, { user_id: 'uc', last_seen: old }]), { status: 200 });
      if (url.includes('/rest/v1/player_meta')) return new Response(JSON.stringify([{ user_id: 'uc', daily_reward: { lastClaimDate: today } }]), { status: 200 });
      if ((init?.method ?? 'GET') === 'DELETE') { deleted.push(url); return new Response('[]', { status: 200 }); }
      return new Response('[]', { status: 200 });
    }));
    expect((await call(send, { method: 'GET', headers: {} })).status).toBe(401);
    expect((await call(send, { method: 'GET', headers: { authorization: 'Bearer salah' } })).status).toBe(401);
    const r = await call(send, { method: 'GET', headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } });
    expect(r.body).toMatchObject({ ok: true, sent: 1, skipped: 2 });
    expect(sent.map((s) => s.endpoint)).toEqual(['https://p/a-longlonglong']);

    failWith = 410; sent.length = 0;
    const r2 = await call(send, { method: 'GET', headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } });
    expect(r2.body).toMatchObject({ sent: 0, removed: 1 });
    expect(deleted.some((d) => d.includes('push_subscriptions'))).toBe(true);
  });
});
