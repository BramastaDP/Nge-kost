import { Rest, cleanText, rateHit, readEnv } from '../adminCore.js';

interface ApiReq { method?: string; headers?: Record<string, string | string[] | undefined>; body?: unknown }
interface ApiRes { status(code: number): ApiRes; json(body: unknown): void }

/** Hanya nama peristiwa yang dikenal yang diterima (mencegah pengisian sampah ke database). */
export const EVENT_NAMES = new Set([
  'tutorial_done', 'first_rent', 'day_7', 'day_30', 'day_100', 'day_365', 'level_up',
  'daily_claim', 'redeem', 'visit', 'sheet_open', 'client_error', 'account_deleted',
  'branch_open', 'pondok_accept', 'pondok_activity', 'moment_claim',
]);

/** Penerima peristiwa analitik dari game. Tanpa login pun diterima (dibatasi per IP), dengan login terkait akunnya. */
export default async function handler(req: ApiReq, res: ApiRes): Promise<void> {
  if (req.method !== 'POST') { res.status(405).json({ ok: false }); return; }
  const env = readEnv();
  if (!env.url || !env.key) { res.status(200).json({ ok: false, skipped: 'unconfigured' }); return; }

  const ip = String((req.headers?.['x-forwarded-for'] as string | undefined) ?? 'local').split(',')[0]!.trim();
  const auth = String(req.headers?.authorization ?? req.headers?.Authorization ?? '');
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  let userId: string | null = null;
  try {
    if (token) {
      const ur = await fetch(`${env.url}/auth/v1/user`, { headers: { apikey: env.key, Authorization: `Bearer ${token}` } });
      if (ur.ok) userId = ((await ur.json()) as { id?: string }).id ?? null;
    }
    if (!(await rateHit(env.url, env.key, `evt:${userId ?? ip}`, 60, 20))) { res.status(429).json({ ok: false }); return; }

    const b = (req.body && typeof req.body === 'object' ? req.body : {}) as { events?: unknown; version?: unknown };
    const list = Array.isArray(b.events) ? b.events.slice(0, 20) : [];
    const rows: Record<string, unknown>[] = [];
    for (const raw of list) {
      const e = (raw && typeof raw === 'object' ? raw : {}) as { name?: unknown; props?: unknown; day?: unknown };
      const name = String(e.name ?? '');
      if (!EVENT_NAMES.has(name)) continue;
      const props: Record<string, string | number> = {};
      if (e.props && typeof e.props === 'object') {
        for (const [k, v] of Object.entries(e.props as Record<string, unknown>).slice(0, 6)) {
          if (typeof v === 'number' && Number.isFinite(v)) props[cleanText(k, 24)] = v;
          else if (typeof v === 'string') props[cleanText(k, 24)] = cleanText(v, 200);
        }
      }
      rows.push({
        user_id: userId,
        name,
        props,
        day: Math.max(0, Math.min(100000, Math.floor(Number(e.day) || 0))),
        version: cleanText(b.version, 20),
      });
    }
    if (rows.length === 0) { res.status(200).json({ ok: true, stored: 0 }); return; }
    const db = new Rest(env);
    let stored = 0;
    for (const r of rows) { const x = await db.insert('game_events', r); if (x.ok) stored++; }
    res.status(200).json({ ok: true, stored });
  } catch {
    res.status(200).json({ ok: false });
  }
}
