interface ApiReq {
  method?: string;
  query?: Record<string, string | string[] | undefined>;
  headers?: Record<string, string | string[] | undefined>;
  body?: unknown;
}

interface ApiRes {
  status(code: number): ApiRes;
  json(body: unknown): void;
}

interface KostSnapshot {
  facade?: string;
  floors: number;
  rooms: number;
  tier: number;
  commonCount: number;
  hasWarung: boolean;
  landmarks: string[];
}

interface MetaSocial {
  kudosCount?: number;
  kudosLog?: Record<string, string>; // senderId -> YYYY-MM-DD
  communityBadges?: string[]; // YYYY-MM
}

interface DailyRewardBag {
  lastClaimDate?: string;
  streak?: number;
  totalClaimed?: number;
  _social?: MetaSocial;
}

function readToken(req: ApiReq): string {
  const h = String(req.headers?.authorization ?? req.headers?.Authorization ?? '');
  return h.startsWith('Bearer ') ? h.slice(7).trim() : '';
}

async function resolveAuthUser(url: string, serviceKey: string, token: string): Promise<string | null> {
  if (!token) return null;
  const r = await fetch(`${url}/auth/v1/user`, {
    headers: { apikey: serviceKey, Authorization: `Bearer ${token}` },
  });
  if (!r.ok) return null;
  const u = (await r.json()) as { id?: string };
  return u.id ?? null;
}

function extractSnapshot(stateJson: unknown): KostSnapshot | null {
  if (!stateJson || typeof stateJson !== 'object') return null;
  const s = stateJson as {
    decor?: { facade?: string };
    properties?: { rooms?: { floor?: number }[]; tier?: number; common?: string[] }[];
    warung?: { level?: number };
    world?: { landmarks?: Record<string, boolean> };
  };
  const prop = s.properties?.[0];
  const rooms = Array.isArray(prop?.rooms) ? prop.rooms : [];
  if (rooms.length === 0) return null;
  const floors = Math.max(1, ...rooms.map((r) => Number(r.floor ?? 1)));
  const landmarks = Object.entries(s.world?.landmarks ?? {})
    .filter(([, v]) => !!v)
    .map(([k]) => k);
  return {
    facade: typeof s.decor?.facade === 'string' ? s.decor.facade : undefined,
    floors,
    rooms: rooms.length,
    tier: Number(prop?.tier ?? 0),
    commonCount: Array.isArray(prop?.common) ? prop.common.length : 0,
    hasWarung: Number(s.warung?.level ?? 0) > 0,
    landmarks,
  };
}

export default async function handler(req: ApiReq, res: ApiRes): Promise<void> {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!url || !serviceKey) {
    res.status(503).json({ error: 'err.online_unconfigured' });
    return;
  }

  const hdrs = { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` };
  const today = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
  const monthKey = today.slice(0, 7);

  try {
    if (req.method === 'GET') {
      const me = String(req.query?.me ?? '') === '1';
      let targetId = String(req.query?.userId ?? '').trim();
      if (me) {
        const authId = await resolveAuthUser(url, serviceKey, readToken(req));
        if (!authId) {
          res.status(401).json({ error: 'err.auth_required' });
          return;
        }
        targetId = authId;
      }
      if (!targetId) {
        res.status(400).json({ error: 'err.cheat_invalid_payload' });
        return;
      }

      const [saveRes, warnetRes, metaRes] = await Promise.all([
        fetch(
          `${url}/rest/v1/cloud_saves?user_id=eq.${encodeURIComponent(targetId)}&select=state_json,kost_name,elapsed_days&order=updated_at.desc&limit=1`,
          { headers: hdrs },
        ),
        fetch(
          `${url}/rest/v1/warnet_saves?user_id=eq.${encodeURIComponent(targetId)}&select=day&limit=1`,
          { headers: hdrs },
        ).catch(() => null),
        fetch(
          `${url}/rest/v1/player_meta?user_id=eq.${encodeURIComponent(targetId)}&select=daily_reward`,
          { headers: hdrs },
        ).catch(() => null),
      ]);

      let snapshot: KostSnapshot | null = null;
      let kostName: string | null = null;
      let kostDays = 0;
      if (saveRes.ok) {
        const rows = (await saveRes.json()) as { state_json?: unknown; kost_name?: string; elapsed_days?: number }[];
        if (rows[0]) {
          snapshot = extractSnapshot(rows[0].state_json);
          kostName = rows[0].kost_name ?? null;
          kostDays = Number(rows[0].elapsed_days ?? 0);
        }
      }

      let hasWarnet = false;
      let warnetDay = 0;
      if (warnetRes && warnetRes.ok) {
        const wRows = (await warnetRes.json()) as { day?: number }[];
        if (wRows[0]) {
          hasWarnet = true;
          warnetDay = Number(wRows[0].day ?? 1);
        }
      }

      let kudosCount = 0;
      let communityBadges: string[] = [];
      if (metaRes && metaRes.ok) {
        const mRows = (await metaRes.json()) as { daily_reward?: DailyRewardBag }[];
        const soc = mRows[0]?.daily_reward?._social;
        kudosCount = Number(soc?.kudosCount ?? 0);
        communityBadges = Array.isArray(soc?.communityBadges) ? soc.communityBadges : [];
      }

      res.status(200).json({
        ok: true,
        userId: targetId,
        kostName,
        kostDays,
        snapshot,
        hasWarnet,
        warnetDay,
        kudosCount,
        communityBadges,
        monthKey,
      });
      return;
    }

    if (req.method === 'POST') {
      const senderId = await resolveAuthUser(url, serviceKey, readToken(req));
      if (!senderId) {
        res.status(401).json({ error: 'err.auth_required' });
        return;
      }
      const body = (typeof req.body === 'string' ? JSON.parse(req.body) : req.body ?? {}) as {
        action?: 'kudos' | 'claim_community';
        targetUserId?: string;
        badgeKey?: string;
      };

      if (body.action === 'kudos') {
        const targetId = String(body.targetUserId ?? '').trim();
        if (!targetId || targetId === senderId) {
          res.status(400).json({ error: 'err.cheat_invalid_payload' });
          return;
        }
        const metaRes = await fetch(
          `${url}/rest/v1/player_meta?user_id=eq.${encodeURIComponent(targetId)}&select=daily_reward`,
          { headers: hdrs },
        );
        if (!metaRes.ok) {
          res.status(200).json({ ok: true, kudosCount: 1, fallback: true });
          return;
        }
        const rows = (await metaRes.json()) as { daily_reward?: DailyRewardBag }[];
        const bag: DailyRewardBag = rows[0]?.daily_reward ? { ...rows[0].daily_reward } : {};
        const soc: MetaSocial = { ...(bag._social ?? {}), kudosLog: { ...(bag._social?.kudosLog ?? {}) } };
        if (soc.kudosLog![senderId] === today) {
          res.status(409).json({ error: 'err.already_has', kudosCount: Number(soc.kudosCount ?? 0) });
          return;
        }
        soc.kudosLog![senderId] = today;
        soc.kudosCount = Number(soc.kudosCount ?? 0) + 1;
        bag._social = soc;

        await fetch(`${url}/rest/v1/player_meta?on_conflict=user_id`, {
          method: 'POST',
          headers: { ...hdrs, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates' },
          body: JSON.stringify({ user_id: targetId, daily_reward: bag, updated_at: new Date().toISOString() }),
        });
        res.status(200).json({ ok: true, kudosCount: soc.kudosCount });
        return;
      }

      if (body.action === 'claim_community') {
        const badge = String(body.badgeKey ?? monthKey).slice(0, 24);
        const metaRes = await fetch(
          `${url}/rest/v1/player_meta?user_id=eq.${encodeURIComponent(senderId)}&select=daily_reward`,
          { headers: hdrs },
        );
        if (!metaRes.ok) {
          res.status(200).json({ ok: true, communityBadges: [badge], fallback: true });
          return;
        }
        const rows = (await metaRes.json()) as { daily_reward?: DailyRewardBag }[];
        const bag: DailyRewardBag = rows[0]?.daily_reward ? { ...rows[0].daily_reward } : {};
        const soc: MetaSocial = { ...(bag._social ?? {}) };
        const badges = new Set<string>(Array.isArray(soc.communityBadges) ? soc.communityBadges : []);
        badges.add(badge);
        soc.communityBadges = [...badges];
        bag._social = soc;

        await fetch(`${url}/rest/v1/player_meta?on_conflict=user_id`, {
          method: 'POST',
          headers: { ...hdrs, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates' },
          body: JSON.stringify({ user_id: senderId, daily_reward: bag, updated_at: new Date().toISOString() }),
        });
        res.status(200).json({ ok: true, communityBadges: soc.communityBadges });
        return;
      }

      res.status(400).json({ error: 'err.cheat_invalid_payload' });
      return;
    }

    res.status(405).json({ error: 'Method not allowed' });
  } catch {
    res.status(500).json({ error: 'err.network' });
  }
}
