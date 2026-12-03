import { Rest, cleanText, readEnv, wibDay } from '../_lib/adminCore.js';

interface ApiReq { method?: string; headers?: Record<string, string | string[] | undefined>; body?: unknown }
interface ApiRes { status(code: number): ApiRes; json(body: unknown): void }

// Satu denyut per pemain paling sering tiap 30 dtk (pembatas di memori instance).
const last = new Map<string, number>();

/** Denyut kehadiran dari game: menandai pemain sedang online dan mencatat aktivitas harian (untuk dashboard admin). */
export default async function handler(req: ApiReq, res: ApiRes): Promise<void> {
  if (req.method !== 'POST') { res.status(405).json({ ok: false }); return; }
  const env = readEnv();
  if (!env.url || !env.key) { res.status(200).json({ ok: false, skipped: 'unconfigured' }); return; }
  const auth = String(req.headers?.authorization ?? req.headers?.Authorization ?? '');
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token) { res.status(401).json({ ok: false }); return; }
  try {
    const ur = await fetch(`${env.url}/auth/v1/user`, { headers: { apikey: env.key, Authorization: `Bearer ${token}` } });
    if (!ur.ok) { res.status(401).json({ ok: false }); return; }
    const user = (await ur.json()) as { id?: string };
    if (!user.id) { res.status(401).json({ ok: false }); return; }
    const now = Date.now();
    if (now - (last.get(user.id) ?? 0) < 10_000) { res.status(200).json({ ok: true, throttled: true }); return; }
    last.set(user.id, now);
    const b = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const db = new Rest(env);
    const up = await db.insert('presence', {
      user_id: user.id,
      last_seen: new Date(now).toISOString(),
      game_day: Math.max(0, Math.min(100000, Math.floor(Number(b.day) || 0))),
      client_version: cleanText(b.version, 20),
      platform: cleanText(b.platform, 20),
    }, { upsert: 'user_id' });
    if (!up.ok) { res.status(200).json({ ok: false, skipped: 'presence_table_missing' }); return; }
    // Aktivitas harian (WIB): baris pertama hari ini dibuat; denyut berikutnya cukup menaikkan penghitung lewat upsert baru.
    await db.insert('activity_days', { user_id: user.id, day: wibDay(now), pings: 1 }, { upsert: 'user_id,day' });
    const banned = (await db.count('bans', `user_id=eq.${user.id}`)) > 0;
    res.status(200).json({ ok: true, banned });
  } catch {
    res.status(200).json({ ok: false });
  }
}
