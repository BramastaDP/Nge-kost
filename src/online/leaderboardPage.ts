import type { CityId } from '../engine/types';
import type { LeaderboardCategory, LeaderboardEntry, LeaderboardPage } from './types';

export const mapRow = (r: Record<string, unknown>): LeaderboardEntry => ({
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
});

const totalOf = (h: Headers | { get(n: string): string | null }, fallback: number): number => {
  const m = /\/(\d+)$/.exec(h.get('content-range') ?? '');
  return m ? Number(m[1]) : fallback;
};

export interface PageParams { category: string; scope?: string; limit?: number; me?: string; verifiedOnly?: boolean }

/**
 * Mengambil halaman peringkat dari PostgREST: daftar teratas, jumlah peserta, serta posisi dan peserta
 * tepat di atas pemain. Dipakai server (kunci layanan) maupun klien (kunci anon) sebagai cadangan.
 */
export async function queryLeaderboardPage(
  f: typeof fetch, base: string, headers: Record<string, string>, p: PageParams,
): Promise<{ ok: true; page: LeaderboardPage } | { ok: false }> {
  const cat = `category=eq.${encodeURIComponent(p.category)}`;
  const scope = p.scope && p.scope !== 'all' ? `&scope_key=eq.${encodeURIComponent(p.scope)}` : '';
  const ver = p.verifiedOnly ? '&verified=eq.true' : '';
  const limit = Math.min(100, Math.max(10, Math.floor(p.limit ?? 50)));
  const url = (q: string) => `${base}/rest/v1/leaderboard_entries?${cat}${scope}${ver}${q}`;
  const main = await f(url(`&order=score.desc&limit=${limit}`), { headers: { ...headers, Prefer: 'count=exact' } });
  if (!main.ok) return { ok: false };
  const rawEntries = ((await main.json()) as Record<string, unknown>[]).map(mapRow);
  // Pastikan 1 akun hanya tampil 1x (mengambil skor tertinggi bila ada entri lama lintas kota saat scope = 'all').
  const seenUsers = new Set<string>();
  const entries: LeaderboardEntry[] = [];
  for (const e of rawEntries) {
    if (seenUsers.has(e.userId)) continue;
    seenUsers.add(e.userId);
    entries.push(e);
  }
  const dropped = rawEntries.length - entries.length;
  const rawTotal = totalOf(main.headers, rawEntries.length);
  const page: LeaderboardPage = { entries, total: Math.max(entries.length, rawTotal - dropped) };
  const me = p.me && /^[0-9a-f-]{8,40}$/i.test(p.me) ? p.me : '';
  if (me) {
    const idx = entries.findIndex((e) => e.userId === me);
    let entry = idx >= 0 ? entries[idx] : undefined;
    let rank = idx >= 0 ? idx + 1 : undefined;
    if (!entry) {
      const r = await f(url(`&user_id=eq.${me}&order=score.desc&limit=1`), { headers });
      if (r.ok) { const row = ((await r.json()) as Record<string, unknown>[])[0]; if (row) entry = mapRow(row); }
    }
    if (entry && rank === undefined) {
      const c = await f(url(`&score=gt.${entry.score}&select=id&limit=1`), { headers: { ...headers, Prefer: 'count=exact' } });
      rank = c.ok ? totalOf(c.headers, 0) + 1 : undefined;
    }
    if (entry && rank !== undefined) {
      page.mine = { entry, rank };
      if (rank > 1) {
        if (idx > 0) {
          const above = entries[idx - 1]!;
          page.next = { score: above.score, username: above.username, rank: rank - 1 };
        } else {
          const n = await f(url(`&score=gt.${entry.score}&order=score.asc&limit=1`), { headers });
          if (n.ok) { const row = ((await n.json()) as Record<string, unknown>[])[0]; if (row) page.next = { score: Number(row.score), username: String(row.username), rank: rank - 1 }; }
        }
      }
    }
  }
  return { ok: true, page };
}
