import { validateSubmission } from '../_lib/validator.js';
import { maintenanceState } from '../_lib/adminCore.js';
import type { LeaderboardEntry, SubmitScoreRequest } from '../../src/online/types';
import type { CityId } from '../../src/engine/types';

interface ApiReq {
  method?: string;
  headers?: Record<string, string | string[] | undefined>;
  body?: unknown;
}

interface ApiRes {
  status(code: number): ApiRes;
  json(body: unknown): void;
}

// In-memory rate limiting per identifier (IP / User ID)
const submitHistory = new Map<string, number>();

function isRateLimited(id: string, windowMs = 10_000): boolean {
  const now = Date.now();
  const last = submitHistory.get(id);
  if (last && now - last < windowMs) return true;
  submitHistory.set(id, now);
  if (submitHistory.size > 1000) {
    for (const [k, v] of submitHistory.entries()) {
      if (now - v > 60_000) submitHistory.delete(k);
    }
  }
  return false;
}

export default async function handler(req: ApiReq, res: ApiRes): Promise<void> {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  // Rate limit berdasarkan IP client
  const rawIp = String(req.headers?.['x-forwarded-for'] ?? req.headers?.['x-real-ip'] ?? '127.0.0.1');
  const ip = rawIp.split(',')[0]!.trim();
  if (isRateLimited(`ip:${ip}`, 5000)) {
    res.status(429).json({ error: 'err.rate_limit' });
    return;
  }

  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!url || !serviceKey) {
    res.status(503).json({ error: 'err.online_unconfigured' });
    return;
  }
  const maint = await maintenanceState(url, serviceKey);
  if (maint.on) { res.status(503).json({ error: maint.message || 'Server sedang dalam pemeliharaan.', maintenance: true }); return; }

  const authHeader = String(req.headers?.authorization ?? req.headers?.Authorization ?? '');
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    res.status(401).json({ error: 'err.auth_required' });
    return;
  }

  const body = (typeof req.body === 'string' ? JSON.parse(req.body) : req.body) as SubmitScoreRequest | undefined;
  if (!body || typeof body !== 'object') {
    res.status(400).json({ error: 'err.cheat_invalid_payload' });
    return;
  }

  const check = validateSubmission(body);
  if (!check.ok) {
    res.status(400).json({ error: check.reason ?? 'err.cheat_sanity' });
    return;
  }

  try {
    // 1. Verifikasi JWT pengguna lewat Supabase Auth
    const userRes = await fetch(`${url}/auth/v1/user`, {
      headers: { apikey: serviceKey, Authorization: `Bearer ${token}` },
    });
    if (!userRes.ok) {
      res.status(401).json({ error: 'err.auth_required' });
      return;
    }
    const authUser = (await userRes.json()) as { id?: string; email?: string; user_metadata?: { username?: string } };
    if (!authUser.id) {
      res.status(401).json({ error: 'err.auth_required' });
      return;
    }

    if (isRateLimited(`uid:${authUser.id}`, 10_000)) {
      res.status(429).json({ error: 'err.rate_limit' });
      return;
    }

    // Akun yang diblokir admin tidak boleh mengirim skor (tabel bans belum ada = tak ada yang diblokir).
    const banRes = await fetch(`${url}/rest/v1/bans?user_id=eq.${encodeURIComponent(authUser.id)}&select=user_id`, { headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` } });
    if (banRes.ok && ((await banRes.json()) as unknown[]).length > 0) {
      res.status(403).json({ error: 'err.banned' });
      return;
    }

    // 2. Ambil nama juragan dari tabel profiles
    const profRes = await fetch(
      `${url}/rest/v1/profiles?id=eq.${encodeURIComponent(authUser.id)}&select=username`,
      { headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` } },
    );
    const profs = profRes.ok ? ((await profRes.json()) as { username: string }[]) : [];
    const username = profs[0]?.username ?? authUser.user_metadata?.username ?? 'Juragan';

    // 3. Cek entri sebelumnya untuk rate limit; untuk kategori Warisan pertahankan skor tertinggi,
    //    sedangkan untuk Paling Kaya selalu perbarui ke kost aktif terkini agar nama & kekayaan selalu sinkron.
    const prevRes = await fetch(
      `${url}/rest/v1/leaderboard_entries?user_id=eq.${encodeURIComponent(authUser.id)}&category=eq.${encodeURIComponent(body.category)}&scope_key=eq.${encodeURIComponent(body.scopeKey)}&select=*`,
      { headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` } },
    );
    const prevRows = prevRes.ok ? ((await prevRes.json()) as Record<string, unknown>[]) : [];
    const finalScore = check.computedScore ?? body.score;
    const prev = prevRows[0];
    if (prev) {
      if (Date.now() - new Date(String(prev.updated_at)).getTime() < 10_000) {
        res.status(429).json({ error: 'err.rate_limit' });
        return;
      }
      const prevScore = Number(prev.score);
      if (body.category === 'legacy_score' && finalScore < prevScore) {
        const kept: LeaderboardEntry = {
          id: String(prev.id),
          userId: authUser.id,
          username: String(prev.username),
          category: body.category,
          scopeKey: String(prev.scope_key),
          kostName: String(prev.kost_name),
          cityId: prev.city_id as CityId,
          score: prevScore,
          elapsedDays: Number(prev.elapsed_days),
          level: Number(prev.level),
          reputation: Number(prev.reputation),
          verified: Boolean(prev.verified),
          updatedAt: String(prev.updated_at),
        };
        res.status(200).json({ entry: kept });
        return;
      }
    }

    // 3b. Untuk Paling Kaya, bersihkan entri kota lain milik akun yang sama agar 1 akun hanya muncul 1x di peringkat.
    if (body.category === 'net_worth') {
      await fetch(
        `${url}/rest/v1/leaderboard_entries?user_id=eq.${encodeURIComponent(authUser.id)}&category=eq.net_worth&scope_key=neq.${encodeURIComponent(body.scopeKey)}`,
        {
          method: 'DELETE',
          headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` },
        },
      ).catch(() => undefined);
    }

    // 4. Simpan skor terverifikasi dengan service_role
    const upsertPayload = {
      user_id: authUser.id,
      username,
      category: body.category,
      scope_key: body.scopeKey,
      kost_name: body.kostName.trim(),
      city_id: body.cityId,
      score: finalScore,
      elapsed_days: body.elapsedDays,
      level: body.level,
      reputation: body.reputation,
      verified: check.verified,
      updated_at: new Date().toISOString(),
    };
    const saveRes = await fetch(
      `${url}/rest/v1/leaderboard_entries?on_conflict=user_id,category,scope_key`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          Prefer: 'resolution=merge-duplicates,return=representation',
        },
        body: JSON.stringify(upsertPayload),
      },
    );
    if (!saveRes.ok) {
      res.status(502).json({ error: 'err.network' });
      return;
    }
    const saved = ((await saveRes.json()) as Record<string, unknown>[])[0]!;
    const entry: LeaderboardEntry = {
      id: String(saved.id),
      userId: String(saved.user_id),
      username: String(saved.username),
      category: body.category,
      scopeKey: String(saved.scope_key),
      kostName: String(saved.kost_name),
      cityId: saved.city_id as CityId,
      score: Number(saved.score),
      elapsedDays: Number(saved.elapsed_days),
      level: Number(saved.level),
      reputation: Number(saved.reputation),
      verified: Boolean(saved.verified),
      updatedAt: String(saved.updated_at),
    };
    res.status(200).json({ entry });
  } catch {
    res.status(500).json({ error: 'err.network' });
  }
}
