import { Rest, rateHit, readEnv } from '../_lib/adminCore.js';

interface ApiReq { method?: string; headers?: Record<string, string | string[] | undefined>; body?: unknown }
interface ApiRes { status(code: number): ApiRes; json(body: unknown): void }

/** Daftar/hapus langganan notifikasi pengingat harian milik pemain yang sudah masuk. */
export default async function handler(req: ApiReq, res: ApiRes): Promise<void> {
  if (req.method !== 'POST') { res.status(405).json({ ok: false }); return; }
  const env = readEnv();
  if (!env.url || !env.key) { res.status(503).json({ ok: false, error: 'Server online belum dikonfigurasi.' }); return; }
  const auth = String(req.headers?.authorization ?? req.headers?.Authorization ?? '');
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token) { res.status(401).json({ ok: false, error: 'Silakan masuk terlebih dahulu.' }); return; }
  try {
    const ur = await fetch(`${env.url}/auth/v1/user`, { headers: { apikey: env.key, Authorization: `Bearer ${token}` } });
    if (!ur.ok) { res.status(401).json({ ok: false, error: 'Sesi berakhir.' }); return; }
    const user = (await ur.json()) as { id?: string };
    if (!user.id) { res.status(401).json({ ok: false }); return; }
    if (!(await rateHit(env.url, env.key, `push:${user.id}`, 60, 10))) { res.status(429).json({ ok: false }); return; }

    const b = (req.body && typeof req.body === 'object' ? req.body : {}) as { action?: unknown; subscription?: { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } } };
    const endpoint = String(b.subscription?.endpoint ?? '');
    if (!/^https:\/\/[^\s]{10,900}$/.test(endpoint)) { res.status(400).json({ ok: false, error: 'Langganan tidak valid.' }); return; }
    const db = new Rest(env);
    if (b.action === 'unsubscribe') {
      await db.remove('push_subscriptions', `endpoint=eq.${encodeURIComponent(endpoint)}&user_id=eq.${encodeURIComponent(user.id)}`);
      res.status(200).json({ ok: true });
      return;
    }
    const p256dh = String(b.subscription?.keys?.p256dh ?? ''), authKey = String(b.subscription?.keys?.auth ?? '');
    if (p256dh.length < 20 || p256dh.length > 200 || authKey.length < 8 || authKey.length > 100) { res.status(400).json({ ok: false, error: 'Kunci langganan tidak valid.' }); return; }
    // Satu perangkat bisa ganti pemilik (ganti akun): upsert menimpa user_id.
    const r = await db.insert('push_subscriptions', { endpoint, user_id: user.id, p256dh, auth: authKey }, { upsert: 'endpoint' });
    if (!r.ok) { res.status(503).json({ ok: false, error: 'Tabel push_subscriptions belum dibuat di Supabase.' }); return; }
    res.status(200).json({ ok: true });
  } catch {
    res.status(500).json({ ok: false });
  }
}
