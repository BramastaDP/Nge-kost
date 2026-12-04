import { hasGrants, validateSanity, validateSubmission, type GrantTruth } from '../validator.js';
import { maintenanceState } from '../adminCore.js';
import type { LeaderboardEntry, SubmitScoreRequest } from '../../../src/online/types';
import type { CityId } from '../../../src/engine/types';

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

/** Catatan resmi hadiah luar-mesin milik pemain, dibaca dengan kunci layanan. null bila gagal dibaca. */
async function loadGrantTruth(url: string, key: string, uid: string): Promise<GrantTruth | undefined> {
  const h = { apikey: key, Authorization: `Bearer ${key}` };
  const q = encodeURIComponent(uid);
  try {
    const [meta, giftsTry, claimsTry] = await Promise.all([
      fetch(`${url}/rest/v1/player_meta?user_id=eq.${q}&select=daily_reward`, { headers: h }),
      fetch(`${url}/rest/v1/admin_gifts?user_id=eq.${q}&claimed_at=not.is.null&select=id,cash,xp,diamonds,bless,clear_loans&limit=2000`, { headers: h }),
      fetch(`${url}/rest/v1/redeem_claims?user_id=eq.${q}&select=code,redeem_codes(cash,xp,diamonds,bless)&limit=2000`, { headers: h }),
    ]);
    const gifts = giftsTry.ok ? giftsTry : await fetch(`${url}/rest/v1/admin_gifts?user_id=eq.${q}&claimed_at=not.is.null&select=id,cash,xp,bless,clear_loans&limit=2000`, { headers: h });
    const claims = claimsTry.ok ? claimsTry : await fetch(`${url}/rest/v1/redeem_claims?user_id=eq.${q}&select=code,redeem_codes(cash,xp,bless)&limit=2000`, { headers: h });
    if (!meta.ok || !gifts.ok || !claims.ok) return undefined;
    const m = ((await meta.json()) as { daily_reward?: { totalClaimed?: number; _social?: { visitTotal?: number } } }[])[0]?.daily_reward;
    const truth: GrantTruth = { dailyTotal: Number(m?.totalClaimed ?? 0), visitTotal: Number(m?._social?.visitTotal ?? 0), gifts: {}, redeems: {} };
    for (const g of (await gifts.json()) as { id: string; cash: number; xp: number; diamonds?: number; bless: boolean; clear_loans: boolean }[]) {
      truth.gifts[String(g.id)] = { cash: Number(g.cash) || 0, xp: Number(g.xp) || 0, diamonds: Number(g.diamonds) || 0, bless: !!g.bless, clearLoans: !!g.clear_loans };
    }
    for (const c of (await claims.json()) as { code: string; redeem_codes?: { cash: number; xp: number; diamonds?: number; bless: boolean } | null }[]) {
      if (c.redeem_codes) truth.redeems[String(c.code)] = { cash: Number(c.redeem_codes.cash) || 0, xp: Number(c.redeem_codes.xp) || 0, diamonds: Number(c.redeem_codes.diamonds) || 0, bless: !!c.redeem_codes.bless };
    }
    return truth;
  } catch {
    return undefined;
  }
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

  // Pemeriksaan ringan dulu (sebelum login); pemutaran ulang penuh yang mahal baru dijalankan setelah akun terverifikasi.
  const sane = validateSanity(body);
  if (!sane.ok) {
    res.status(400).json({ error: sane.reason ?? 'err.cheat_sanity' });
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

    // Pemutaran ulang untuk label "terverifikasi": hadiah luar-mesin dicocokkan dengan catatan resmi server.
    let truth: GrantTruth | undefined;
    if (body.replay && hasGrants(body.replay.actions)) {
      truth = await loadGrantTruth(url, serviceKey, authUser.id);
      if (!truth) body.replay = undefined; // catatan resmi tak terbaca: kirim tanpa label verifikasi
    }
    const check = validateSubmission(body, truth);
    if (!check.ok) {
      res.status(400).json({ error: check.reason ?? 'err.cheat_sanity' });
      return;
    }

    // 2. Ambil nama juragan dari tabel profiles
    const profRes = await fetch(
      `${url}/rest/v1/profiles?id=eq.${encodeURIComponent(authUser.id)}&select=username`,
      { headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` } },
    );
    const profs = profRes.ok ? ((await profRes.json()) as { username: string }[]) : [];
    const username = profs[0]?.username ?? authUser.user_metadata?.username ?? 'Juragan';

    // 3. Cek entri sebelumnya untuk rate limit; Paling Kaya selalu diperbarui ke kost aktif terkini agar nama & kekayaan sinkron.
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
