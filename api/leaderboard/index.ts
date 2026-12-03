import { queryLeaderboardPage } from '../_lib/leaderboardPage.js';
import type { LeaderboardCategory } from '../../src/online/types';

interface ApiReq {
  method?: string;
  query?: Record<string, string | string[] | undefined>;
}

interface ApiRes {
  status(code: number): ApiRes;
  json(body: unknown): void;
}

const CATEGORIES = new Set<LeaderboardCategory>(['net_worth']);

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
  const limit = Number(req.query?.limit ?? 50) || 50;
  const me = req.query?.me ? String(req.query.me) : undefined;

  try {
    const r = await queryLeaderboardPage(fetch, url, { apikey: key, Authorization: `Bearer ${key}` }, { category, scope, limit, me, verifiedOnly: String(req.query?.verified ?? '') === '1' });
    if (!r.ok) {
      res.status(502).json({ error: 'err.network' });
      return;
    }
    res.status(200).json(r.page);
  } catch {
    res.status(500).json({ error: 'err.network' });
  }
}
