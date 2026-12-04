import { Rest, maintenanceState, readEnv } from './_lib/adminCore.js';

interface ApiReq { method?: string }
interface ApiRes { status(code: number): ApiRes; json(body: unknown): void; setHeader?(k: string, v: string): void }

/** Pengumuman, status pemeliharaan, dan Event Global LiveOps untuk game (publik, hanya-baca, di-cache singkat agar live cepat). */
export default async function handler(_req: ApiReq, res: ApiRes): Promise<void> {
  res.setHeader?.('Cache-Control', 'public, s-maxage=5, stale-while-revalidate=10');
  const env = readEnv();
  if (!env.url || !env.key) { res.status(200).json({ announcements: [], liveEvent: null, maintenance: { active: false, message: '' } }); return; }
  try {
    const db = new Rest(env);
    const nowIso = new Date().toISOString();
    const [ann, cfg] = await Promise.all([
      db.select<{ id: string; kind: string; message: string }>('announcements', `select=id,kind,message&active=eq.true&or=(expires_at.is.null,expires_at.gt.${nowIso})&order=created_at.desc&limit=3`),
      db.select<{ key: string; value: Record<string, unknown> }>('live_config', 'select=key,value&key=eq.global_event&limit=1'),
    ]);
    let liveEvent: Record<string, unknown> | null = null;
    const raw = cfg.ok ? cfg.rows[0]?.value : null;
    if (raw && raw.active) {
      const exp = typeof raw.expiresAt === 'string' && raw.expiresAt ? Date.parse(raw.expiresAt) : null;
      if (!exp || exp > Date.now()) liveEvent = raw;
    }
    const maint = await maintenanceState(env.url, env.key);
    const saweriaUrl = (process.env.SAWERIA_URL || 'https://saweria.co/BramBakwan').trim() || null;
    res.status(200).json({ announcements: ann.ok ? ann.rows : [], liveEvent, maintenance: { active: maint.on, message: maint.message }, vapidPublicKey: process.env.VAPID_PUBLIC_KEY || null, saweriaUrl });
  } catch {
    res.status(200).json({ announcements: [], liveEvent: null, maintenance: { active: false, message: '' }, saweriaUrl: (process.env.SAWERIA_URL || 'https://saweria.co/BramBakwan').trim() || null });
  }
}
