import { Rest, cleanText, readEnv, wibDay } from '../adminCore.js';

interface ApiReq { method?: string; headers?: Record<string, string | string[] | undefined>; body?: unknown }
interface ApiRes { status(code: number): ApiRes; json(body: unknown): void }

interface GiftRow {
  id: string;
  cash: number;
  xp: number;
  diamonds?: number;
  bless: boolean;
  clear_loans: boolean;
  message: string;
}

// Satu denyut per pemain paling sering tiap 10 dtk (pembatas di memori instance).
const last = new Map<string, number>();

/** Denyut kehadiran dari game: menandai pemain online, mencatat DAU, sekaligus menyalurkan Hadiah Live dari Admin. */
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
    const b = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const db = new Rest(env);

    // Hanya klaim hadiah real-time saat pemain sudah masuk ke dalam kost (inGame === true)
    // dan pakai update atomik return=representation agar mustahil hangus di Lobby atau terklaim ganda.
    const gifts: GiftRow[] = [];
    if (b.inGame === true) {
      let pend = await db.select<GiftRow>('admin_gifts', `select=id,cash,xp,diamonds,bless,clear_loans,message&user_id=eq.${user.id}&claimed_at=is.null&order=created_at.asc&limit=10`);
      if (!pend.ok) {
        pend = await db.select<GiftRow>('admin_gifts', `select=id,cash,xp,bless,clear_loans,message&user_id=eq.${user.id}&claimed_at=is.null&order=created_at.asc&limit=10`);
      }
      if (pend.ok && pend.rows.length > 0) {
        const claimIso = new Date(now).toISOString();
        for (const g of pend.rows) {
          const mark = await db.update('admin_gifts', `id=eq.${g.id}&claimed_at=is.null`, { claimed_at: claimIso }, { returning: true });
          if (mark.ok && Array.isArray(mark.rows) && mark.rows.length === 1) gifts.push(g);
        }
      }
    }

    if (now - (last.get(user.id) ?? 0) < 10_000) {
      res.status(200).json({ ok: true, throttled: true, ...(gifts.length ? { gifts } : {}) });
      return;
    }
    last.set(user.id, now);
    const up = await db.insert('presence', {
      user_id: user.id,
      last_seen: new Date(now).toISOString(),
      game_day: Math.max(0, Math.min(100000, Math.floor(Number(b.day) || 0))),
      client_version: cleanText(b.version, 20),
      platform: cleanText(b.platform, 20),
    }, { upsert: 'user_id' });
    if (!up.ok) {
      res.status(200).json({ ok: false, skipped: 'presence_table_missing', ...(gifts.length ? { gifts } : {}) });
      return;
    }
    await db.insert('activity_days', { user_id: user.id, day: wibDay(now), pings: 1 }, { upsert: 'user_id,day' });
    const banned = (await db.count('bans', `user_id=eq.${user.id}`)) > 0;
    res.status(200).json({ ok: true, banned, ...(gifts.length ? { gifts } : {}) });
  } catch {
    res.status(200).json({ ok: false });
  }
}
