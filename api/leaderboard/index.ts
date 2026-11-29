import type { LeaderboardCategory, LeaderboardEntry } from '../../src/online/types';
import type { CityId } from '../../src/engine/types';

interface ApiReq {
  method?: string;
  query?: Record<string, string | string[] | undefined>;
}

interface ApiRes {
  status(code: number): ApiRes;
  json(body: unknown): void;
}

const CATEGORIES = new Set<LeaderboardCategory>(['net_worth', 'legacy_score', 'challenge', 'weekly']);

export default async function handler(req: ApiReq, res: ApiRes): Promise<void> {
  if (req.method && req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';
  if (!url || !key) {
    res.status(503).json({ error: 'err.online_unconfigured' });
    return;
  }

  const rawCat = String(req.query?.category ?? 'net_worth');
  const category: LeaderboardCategory = CATEGORIES.has(rawCat as LeaderboardCategory)
    ? (rawCat as LeaderboardCategory)
    : 'net_worth';
  const scope = String(req.query?.scope ?? 'all');
  const order = category === 'challenge' ? 'score.asc' : 'score.desc';
  const scopeQuery = scope && scope !== 'all' ? `&scope_key=eq.${encodeURIComponent(scope)}` : '';

  try {
    const sb = await fetch(
      `${url}/rest/v1/leaderboard_entries?category=eq.${encodeURIComponent(category)}${scopeQuery}&order=${order}&limit=50`,
      { headers: { apikey: key, Authorization: `Bearer ${key}` } },
    );
    if (!sb.ok) {
      res.status(502).json({ error: 'err.network' });
      return;
    }
    const rows = (await sb.json()) as Record<string, unknown>[];
    const entries: LeaderboardEntry[] = rows.map((r) => ({
      id: String(r.id),
      userId: String(r.user_id),
      username: String(r.username),
      category: r.category as LeaderboardCategory,
      scopeKey: String(r.scope_key),
      kostName: String(r.kost_name),
      cityId: r.city_id as CityId,
      score: Number(r.score),
      elapsedDays: Number(r.elapsed_days),
      level: Number(r.level),
      reputation: Number(r.reputation),
      verified: Boolean(r.verified),
      updatedAt: String(r.updated_at),
    }));
    res.status(200).json({ entries });
  } catch {
    res.status(500).json({ error: 'err.network' });
  }
}
