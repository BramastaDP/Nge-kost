import { maintenanceState } from '../_lib/adminCore.js';
import { verifyClaim } from '../_lib/warnetReplay.js';

interface ApiReq { method?: string; headers?: Record<string, string | string[] | undefined>; body?: unknown }
interface ApiRes { status(code: number): ApiRes; json(body: unknown): void }

const history = new Map<string, number>();
function limited(id: string, windowMs: number): boolean {
  const now = Date.now();
  const last = history.get(id);
  if (last && now - last < windowMs) return true;
  history.set(id, now);
  if (history.size > 1000) for (const [k, v] of history) if (now - v > 60_000) history.delete(k);
  return false;
}

const SCOPE = 'warnet:all';
const CATEGORY = 'challenge';

/**
 * Menerima rekaman permainan Nge-Warnet, memutar ulang dengan mesin yang sama, dan menyimpan skor
 * terverifikasi ke tabel leaderboard_entries yang sudah ada (category 'challenge', scope 'warnet:all').
 */
export default async function handler(req: ApiReq, res: ApiRes): Promise<void> {
  if (req.method !== 'POST') { res.status(405).json({ error: 'Method not allowed' }); return; }
  const ip = String(req.headers?.['x-forwarded-for'] ?? req.headers?.['x-real-ip'] ?? '127.0.0.1').split(',')[0]!.trim();
  if (limited(`ip:${ip}`, 5000)) { res.status(429).json({ error: 'terlalu sering, coba lagi sebentar' }); return; }

  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!url || !serviceKey) { res.status(503).json({ error: 'online belum dikonfigurasi' }); return; }
  const maint = await maintenanceState(url, serviceKey);
  if (maint.on) { res.status(503).json({ error: maint.message || 'Server sedang dalam pemeliharaan.', maintenance: true }); return; }

  const authHeader = String(req.headers?.authorization ?? req.headers?.Authorization ?? '');
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) { res.status(401).json({ error: 'perlu masuk' }); return; }

  let body: { replay?: Parameters<typeof verifyClaim>[0]; claim?: { score?: number } } | undefined;
  try { body = (typeof req.body === 'string' ? JSON.parse(req.body) : req.body) as typeof body; } catch { body = undefined; }
  if (!body || typeof body !== 'object' || !body.replay) { res.status(400).json({ error: 'payload tidak valid' }); return; }
  if (JSON.stringify(body.replay).length > 4_000_000) { res.status(413).json({ error: 'rekaman terlalu besar' }); return; }

  const check = verifyClaim(body.replay, { score: body.claim?.score });
  if (!check.ok) { res.status(400).json({ error: check.reason ?? 'rekaman ditolak' }); return; }

  try {
    const userRes = await fetch(`${url}/auth/v1/user`, { headers: { apikey: serviceKey, Authorization: `Bearer ${token}` } });
    if (!userRes.ok) { res.status(401).json({ error: 'sesi tidak valid' }); return; }
    const au = (await userRes.json()) as { id?: string; user_metadata?: { username?: string } };
    if (!au.id) { res.status(401).json({ error: 'sesi tidak valid' }); return; }
    if (limited(`uid:${au.id}`, 10_000)) { res.status(429).json({ error: 'terlalu sering, coba lagi sebentar' }); return; }

    const svc = { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` };
    const ban = await fetch(`${url}/rest/v1/bans?user_id=eq.${encodeURIComponent(au.id)}&select=user_id`, { headers: svc });
    if (ban.ok && ((await ban.json()) as unknown[]).length > 0) { res.status(403).json({ error: 'akun diblokir' }); return; }

    const prof = await fetch(`${url}/rest/v1/profiles?id=eq.${encodeURIComponent(au.id)}&select=username`, { headers: svc });
    const username = (prof.ok ? ((await prof.json()) as { username: string }[])[0]?.username : undefined) ?? au.user_metadata?.username ?? 'Juragan';

    const prevRes = await fetch(`${url}/rest/v1/leaderboard_entries?user_id=eq.${encodeURIComponent(au.id)}&category=eq.${CATEGORY}&scope_key=eq.${encodeURIComponent(SCOPE)}&select=*`, { headers: svc });
    const prev = prevRes.ok ? ((await prevRes.json()) as Record<string, unknown>[])[0] : undefined;
    const score = check.score ?? 0;
    const toEntry = (r: Record<string, unknown>) => ({ userId: String(r.user_id), username: String(r.username), name: String(r.kost_name), score: Number(r.score), day: Number(r.elapsed_days), verified: Boolean(r.verified), updatedAt: String(r.updated_at) });
    if (prev && Number(prev.score) > score) { res.status(200).json({ entry: toEntry(prev), kept: true }); return; }

    const payload = {
      user_id: au.id, username, category: CATEGORY, scope_key: SCOPE, kost_name: String(body.replay.name ?? 'Warnet').slice(0, 30),
      city_id: 'bandung', score, elapsed_days: check.day ?? 1, level: Math.max(1, Math.min(99, check.stations ?? 1)), reputation: Math.round((check.rating ?? 0) * 20),
      verified: true, updated_at: new Date().toISOString(),
    };
    const save = await fetch(`${url}/rest/v1/leaderboard_entries?on_conflict=user_id,category,scope_key`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', ...svc, Prefer: 'resolution=merge-duplicates,return=representation' }, body: JSON.stringify(payload),
    });
    if (!save.ok) { res.status(502).json({ error: 'gagal menyimpan' }); return; }
    const saved = ((await save.json()) as Record<string, unknown>[])[0]!;
    res.status(200).json({ entry: toEntry(saved) });
  } catch { res.status(500).json({ error: 'kesalahan server' }); }
}
