import { maintenanceState, rateHit } from '../_lib/adminCore.js';
interface ApiReq {
  method?: string;
  headers?: Record<string, string | string[] | undefined>;
}

interface ApiRes {
  status(code: number): ApiRes;
  json(body: unknown): void;
}

interface DailyRewardJson {
  lastClaimDate?: string;
  streak?: number;
  totalClaimed?: number;
}

export default async function handler(req: ApiReq, res: ApiRes): Promise<void> {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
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

  // Waktu server WIB (UTC+7) sebagai acuan tunggal anti-ubah-jam-perangkat
  const today = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);

  try {
    const userRes = await fetch(`${url}/auth/v1/user`, {
      headers: { apikey: serviceKey, Authorization: `Bearer ${token}` },
    });
    if (!userRes.ok) {
      res.status(401).json({ error: 'err.auth_required' });
      return;
    }
    const authUser = (await userRes.json()) as { id?: string };
    if (!authUser.id) {
      res.status(401).json({ error: 'err.auth_required' });
      return;
    }

    if (!(await rateHit(url, serviceKey, `daily:${authUser.id}`, 60, 6))) {
      res.status(429).json({ error: 'err.rate_limit' });
      return;
    }

    const metaRes = await fetch(
      `${url}/rest/v1/player_meta?user_id=eq.${encodeURIComponent(authUser.id)}&select=daily_reward`,
      { headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` } },
    );

    // Fallback lembut bila tabel player_meta belum dijalankan di SQL Editor Supabase
    if (!metaRes.ok) {
      res.status(200).json({ ok: true, serverDate: today, fallback: true });
      return;
    }

    const rows = (await metaRes.json()) as { daily_reward?: DailyRewardJson }[];
    const prevRaw = rows[0]?.daily_reward ?? {};
    const prev = {
      lastClaimDate: String(prevRaw.lastClaimDate ?? ''),
      streak: Number(prevRaw.streak ?? 0),
      totalClaimed: Number(prevRaw.totalClaimed ?? 0),
    };

    if (prev.lastClaimDate === today) {
      res.status(409).json({ error: 'err.already_has', serverDate: today, state: prev });
      return;
    }

    const nextDay = prev.streak >= 7 ? 1 : prev.streak + 1;
    const nextState = {
      lastClaimDate: today,
      streak: nextDay,
      totalClaimed: prev.totalClaimed + 1,
    };

    const upRes = await fetch(`${url}/rest/v1/player_meta?on_conflict=user_id`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        Prefer: 'resolution=merge-duplicates',
      },
      body: JSON.stringify({
        user_id: authUser.id,
        // Pertahankan bidang lain di dalam daily_reward (mis. _social: buku tamu, jempol, jatah kunjungan).
        daily_reward: { ...prevRaw, ...nextState },
        updated_at: new Date().toISOString(),
      }),
    });

    if (!upRes.ok) {
      res.status(502).json({ error: 'err.network' });
      return;
    }

    res.status(200).json({
      ok: true,
      serverDate: today,
      day: nextDay,
      state: nextState,
      fallback: false,
    });
  } catch {
    res.status(500).json({ error: 'err.network' });
  }
}
