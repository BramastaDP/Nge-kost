import { Rest, maintenanceState, readEnv, wibDay } from '../adminCore.js';

interface ApiReq { method?: string; headers?: Record<string, string | string[] | undefined> }
interface ApiRes { status(code: number): ApiRes; json(body: unknown): void }

interface SubRow { endpoint: string; user_id: string; p256dh: string; auth: string; last_sent_at: string | null }

const QUIET_HOURS = 8; // jangan ganggu pemain yang baru saja bermain
const BATCH = 500;

/**
 * Dipanggil Vercel Cron sekali sehari: kirim pengingat hadiah harian ke pemain berlangganan yang belum mengklaimnya
 * hari ini dan sudah lama tidak bermain. Dilindungi CRON_SECRET (Vercel mengirimnya otomatis sebagai Bearer).
 */
export default async function handler(req: ApiReq, res: ApiRes): Promise<void> {
  const secret = process.env.CRON_SECRET ?? '';
  const auth = String(req.headers?.authorization ?? req.headers?.Authorization ?? '');
  if (secret.length < 16 || auth !== `Bearer ${secret}`) { res.status(401).json({ ok: false }); return; }
  const env = readEnv();
  const pub = process.env.VAPID_PUBLIC_KEY ?? '', priv = process.env.VAPID_PRIVATE_KEY ?? '';
  if (!env.url || !env.key || !pub || !priv) { res.status(200).json({ ok: false, skipped: 'unconfigured' }); return; }
  if ((await maintenanceState(env.url, env.key)).on) { res.status(200).json({ ok: true, skipped: 'maintenance' }); return; }

  // Dimuat saat dibutuhkan saja: paket CJS ini tak boleh menjatuhkan endpoint lain yang berbagi fungsi yang sama.
  const mod = (await import('web-push')) as unknown as { default?: typeof import('web-push').default } & typeof import('web-push').default;
  const webpush = mod.default ?? mod;
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:admin@example.com', pub, priv);
  const db = new Rest(env);
  const subs = await db.select<SubRow>('push_subscriptions', `select=endpoint,user_id,p256dh,auth,last_sent_at&limit=${BATCH}`);
  if (!subs.ok) { res.status(200).json({ ok: false, skipped: 'no_table' }); return; }

  const now = Date.now();
  const today = wibDay(now);
  const ids = [...new Set(subs.rows.map((s) => s.user_id))];
  const inList = ids.length ? `in.(${ids.join(',')})` : 'in.()';
  const [pres, meta] = await Promise.all([
    db.select<{ user_id: string; last_seen: string }>('presence', `select=user_id,last_seen&user_id=${inList}`),
    db.select<{ user_id: string; daily_reward: { lastClaimDate?: string } | null }>('player_meta', `select=user_id,daily_reward&user_id=${inList}`),
  ]);
  const seen = new Map(pres.rows.map((r) => [r.user_id, Date.parse(r.last_seen)]));
  const claimed = new Map(meta.rows.map((r) => [r.user_id, r.daily_reward?.lastClaimDate ?? '']));

  let sent = 0, removed = 0, skipped = 0;
  const payload = JSON.stringify({ title: 'Nge-Kost', body: 'Hadiah harian juragan sudah menunggu! Yuk cek kostmu hari ini.', url: '/kost' });
  for (const s of subs.rows) {
    const recent = now - (seen.get(s.user_id) ?? 0) < QUIET_HOURS * 3_600_000;
    const doneToday = claimed.get(s.user_id) === today;
    const sentToday = s.last_sent_at ? wibDay(Date.parse(s.last_sent_at)) === today : false;
    if (recent || doneToday || sentToday) { skipped++; continue; }
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 6 * 3600 });
      await db.update('push_subscriptions', `endpoint=eq.${encodeURIComponent(s.endpoint)}`, { last_sent_at: new Date(now).toISOString() });
      sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) { await db.remove('push_subscriptions', `endpoint=eq.${encodeURIComponent(s.endpoint)}`); removed++; }
    }
  }
  res.status(200).json({ ok: true, sent, removed, skipped, total: subs.rows.length });
}
