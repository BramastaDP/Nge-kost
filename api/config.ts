import { Rest, readEnv } from './_lib/adminCore.js';

interface ApiReq { method?: string }
interface ApiRes { status(code: number): ApiRes; json(body: unknown): void; setHeader?(k: string, v: string): void }

/** Pengumuman dan status pemeliharaan untuk game (publik, hanya-baca, di-cache singkat). */
export default async function handler(_req: ApiReq, res: ApiRes): Promise<void> {
  res.setHeader?.('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=120');
  const env = readEnv();
  if (!env.url || !env.key) { res.status(200).json({ announcements: [] }); return; }
  try {
    const db = new Rest(env);
    const nowIso = new Date().toISOString();
    const r = await db.select<{ id: string; kind: string; message: string }>('announcements', `select=id,kind,message&active=eq.true&or=(expires_at.is.null,expires_at.gt.${nowIso})&order=created_at.desc&limit=3`);
    res.status(200).json({ announcements: r.ok ? r.rows : [] });
  } catch {
    res.status(200).json({ announcements: [] });
  }
}
