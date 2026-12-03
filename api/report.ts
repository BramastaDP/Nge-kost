import { Rest, cleanText, readEnv } from './_lib/adminCore.js';

interface ApiReq { method?: string; headers?: Record<string, string | string[] | undefined>; body?: unknown }
interface ApiRes { status(code: number): ApiRes; json(body: unknown): void }

const recent = new Map<string, number[]>();

/** Laporan masalah dari pemain (pesan + info perangkat). Pemain masuk dikaitkan ke akunnya; tamu tetap boleh melapor. */
export default async function handler(req: ApiReq, res: ApiRes): Promise<void> {
  if (req.method !== 'POST') { res.status(405).json({ ok: false }); return; }
  const env = readEnv();
  if (!env.url || !env.key) { res.status(503).json({ ok: false, error: 'err.online_unconfigured' }); return; }
  const ip = String((req.headers?.['x-forwarded-for'] as string | undefined) ?? 'local').split(',')[0]!.trim();
  const now = Date.now();
  const hits = (recent.get(ip) ?? []).filter((t) => now - t < 3600_000);
  if (hits.length >= 5) { res.status(429).json({ ok: false, error: 'err.rate_limit' }); return; }
  recent.set(ip, [...hits, now]);
  const b = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const message = cleanText(b.message, 2000);
  const diagnostics = cleanText(b.diagnostics, 6000);
  const senderName = cleanText(b.senderName, 40);
  if (!message && !diagnostics) { res.status(400).json({ ok: false, error: 'empty' }); return; }
  let userId: string | null = null, username = senderName;
  const auth = String(req.headers?.authorization ?? req.headers?.Authorization ?? '');
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  try {
    if (token) {
      const ur = await fetch(`${env.url}/auth/v1/user`, { headers: { apikey: env.key, Authorization: `Bearer ${token}` } });
      if (ur.ok) {
        const u = (await ur.json()) as { id?: string; user_metadata?: { username?: string } };
        userId = u.id ?? null;
        const authName = cleanText(u.user_metadata?.username, 40);
        if (authName) username = authName;
      }
    }
    const r = await new Rest(env).insert('reports', { user_id: userId, username, message, diagnostics });
    res.status(r.ok ? 200 : 500).json({ ok: r.ok });
  } catch {
    res.status(500).json({ ok: false });
  }
}
