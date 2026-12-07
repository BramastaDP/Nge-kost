import { maintenanceState, rateHit } from '../adminCore.js';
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
  supporterBadge?: boolean;
  goldenFrame?: boolean;
}

export interface GuestbookEntry {
  id: string;
  userId: string;
  username: string;
  message: string;
  createdAt: string;
}

interface MetaSocial {
  kudosCount?: number;
  kudosLog?: Record<string, string>; // senderId -> YYYY-MM-DD
  communityBadges?: string[]; // YYYY-MM
  guestbook?: GuestbookEntry[];
  visitBonusDay?: string; // YYYY-MM-DD
  visitBonusTargets?: string[]; // targetUserIds visited today (max 3/day)
  visitTotal?: number; // total bonus kunjungan yang pernah diklaim (batas atas untuk verifikasi replay)
}

interface DailyRewardBag {
  lastClaimDate?: string;
  streak?: number;
  totalClaimed?: number;
  _social?: MetaSocial;
}

const VISIT_BONUS_MAX_PER_DAY = 3;
const VISIT_BONUS_CASH = 100_000;
const VISIT_BONUS_XP = 5;

function readToken(req: ApiReq): string {
  const h = String(req.headers?.authorization ?? req.headers?.Authorization ?? '');
  return h.startsWith('Bearer ') ? h.slice(7).trim() : '';
}

async function resolveAuthUser(url: string, serviceKey: string, token: string): Promise<{ id: string; username: string } | null> {
  if (!token) return null;
  const r = await fetch(`${url}/auth/v1/user`, {
    headers: { apikey: serviceKey, Authorization: `Bearer ${token}` },
  });
  if (!r.ok) return null;
  const u = (await r.json()) as { id?: string; user_metadata?: { username?: string } };
  if (!u.id) return null;
  let username = String(u.user_metadata?.username ?? '').trim();
  if (!username) {
    const pr = await fetch(`${url}/rest/v1/profiles?id=eq.${encodeURIComponent(u.id)}&select=username&limit=1`, {
      headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` },
    }).catch(() => null);
    if (pr && pr.ok) {
      const rows = (await pr.json()) as { username?: string }[];
      username = String(rows[0]?.username ?? '').trim();
    }
  }
  return { id: u.id, username: username || 'Juragan' };
}

function unwrapState(stateJson: unknown): Record<string, any> | null {
  if (!stateJson || typeof stateJson !== 'object') return null;
  const raw = stateJson as Record<string, any>;
  if (raw.state && typeof raw.state === 'object') return raw.state as Record<string, any>;
  return raw;
}

function extractSnapshot(stateJson: unknown): KostSnapshot | null {
  const s = unwrapState(stateJson);
  if (!s) return null;
  const prop = s.properties?.[0];
  const rooms = Array.isArray(prop?.rooms) ? prop.rooms : [];
  if (rooms.length === 0) return null;
  const floors = Math.max(1, ...rooms.map((r: { floor?: number }) => Number(r.floor ?? 1)));
  const landmarks = Object.entries((s.world?.landmarks ?? {}) as Record<string, unknown>)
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
    supporterBadge: !!s.decor?.supporterBadge,
    goldenFrame: !!s.decor?.goldenFrame,
  };
}

/**
 * Membangun salinan state kost yang aman (hanya-baca) untuk dirender langsung oleh `<Scene />`:
 * tanpa riwayat keuangan pribadi, kotak masuk, pinjaman, atau log privat pemain.
 */
function sanitizeVisitState(stateJson: unknown): Record<string, unknown> | null {
  const s = unwrapState(stateJson);
  if (!s || !Array.isArray(s.properties) || !s.properties[0]) return null;
  const prop0 = s.properties[0];
  const tenantsIn = (s.tenants && typeof s.tenants === 'object' ? s.tenants : {}) as Record<string, any>;
  const safeTenants: Record<string, unknown> = {};
  for (const [tid, t] of Object.entries(tenantsIn)) {
    if (!t || typeof t !== 'object' || t.status === 'pindah') continue;
    safeTenants[tid] = {
      id: t.id ?? tid,
      name: String(t.name ?? 'Penghuni'),
      gender: t.gender === 'P' ? 'P' : 'L',
      age: Number(t.age ?? 22),
      region: t.region ?? 'jawa',
      religion: t.religion ?? 'islam',
      occupation: t.occupation ?? 'mahasiswa',
      schedule: t.schedule ?? 'kantor',
      traits: Array.isArray(t.traits) ? t.traits.slice(0, 3) : [],
      habits: [],
      revealedHabits: [],
      roomId: t.roomId ?? null,
      rent: Number(t.rent ?? 0),
      satisfaction: Number(t.satisfaction ?? 75),
      stress: Number(t.stress ?? 20),
      health: Number(t.health ?? 90),
      status: t.status ?? 'tinggal',
      moveIn: t.moveIn ?? { y: 2026, m: 1, d: 1 },
      leaveOn: null,
      leaveReason: null,
      sickUntil: null,
      memories: [],
      record: { onTime: 0, late: 0, warnings: 0 },
      monthlyIncome: 0,
      budget: 0,
      payReliability: 1,
      plannedStayMonths: 12,
      patience: 70,
      compliance: 70,
      sociability: 70,
      kwhBase: 1,
      deposit: 0,
      cash: 0,
      incomeDay: 1,
      dueDay: 1,
    };
  }
  const safeRooms = (Array.isArray(prop0.rooms) ? prop0.rooms : []).map((r: any) => ({
    id: String(r.id),
    name: String(r.name ?? 'Kamar'),
    floor: Number(r.floor ?? 1),
    sizeM2: Number(r.sizeM2 ?? 9),
    type: r.type ?? 'campur',
    rent: Number(r.rent ?? 0),
    cleanliness: Math.round(Number(r.cleanliness ?? 85)),
    condition: Math.round(Number(r.condition ?? 85)),
    bathroom: r.bathroom === 'dalam' ? 'dalam' : 'luar',
    facilities: Array.isArray(r.facilities) ? r.facilities : [],
    tenantId: r.tenantId && safeTenants[r.tenantId] ? r.tenantId : null,
    neighbors: Array.isArray(r.neighbors) ? r.neighbors : [],
    kwhMonth: 0,
    kwhLast: 0,
    waterMonth: 0,
    waterLast: 0,
    renovation: null,
    theme: typeof r.theme === 'string' ? r.theme : undefined,
  }));

  return {
    version: Number(s.version ?? 15),
    meta: {
      seed: String(s.meta?.seed ?? 'VISIT'),
      difficulty: s.meta?.difficulty ?? 'normal',
      mode: s.meta?.mode ?? 'cerita',
      cityId: s.meta?.cityId ?? 'jakarta',
      kostType: s.meta?.kostType ?? 'campur',
      generation: Number(s.meta?.generation ?? 1),
    },
    clock: {
      date: s.clock?.date ?? { y: 2026, m: 5, d: 1 },
      elapsedDays: Number(s.clock?.elapsedDays ?? 0),
    },
    player: {
      name: String(s.player?.name ?? 'Juragan'),
      gender: s.player?.gender === 'bapak' ? 'bapak' : 'ibu',
    },
    properties: [
      {
        id: String(prop0.id ?? 'prop_1'),
        name: String(prop0.name ?? 'Kost'),
        city: String(prop0.city ?? 'Jakarta'),
        district: String(prop0.district ?? ''),
        ageYears: Number(prop0.ageYears ?? 0),
        rooms: safeRooms,
        common: Array.isArray(prop0.common) ? prop0.common : [],
        commonLevel: prop0.commonLevel && typeof prop0.commonLevel === 'object' ? prop0.commonLevel : {},
        tier: Number(prop0.tier ?? 0),
      },
    ],
    tenants: safeTenants,
    prospects: [],
    campaigns: [],
    invoices: [],
    finance: { cash: 0, ledger: [], reports: [], accum: { occupiedRoomDays: 0, roomDays: 0 } },
    reputation: Number(s.reputation ?? 60),
    rules: s.rules ?? {},
    inbox: [],
    events: { pending: [], lastFired: {}, flags: {} },
    relations: {},
    community: { lastHeld: {} },
    staff: Array.isArray(s.staff) ? s.staff.map((st: any) => ({ id: st.id, role: st.role, name: st.name, skill: st.skill ?? 1, wage: 0, hiredDay: 0 })) : [],
    staffMarket: [],
    market: { rentIndex: 1, demandIndex: 1, regime: 'normal', regimeUntilDay: 999, history: [] },
    rivals: [],
    loans: [],
    holdings: [],
    branches: [],
    progress: { xp: Number(s.progress?.xp ?? 0), claimed: [], stats: {} },
    decor: s.decor && typeof s.decor === 'object' ? s.decor : { owned: [], facade: 'mint', sign: 'kayu' },
    warung: s.warung && typeof s.warung === 'object' ? { level: Number(s.warung.level ?? 0), stock: Number(s.warung.stock ?? 100), revenueMonth: 0, profitMonth: 0 } : { level: 0, stock: 100, revenueMonth: 0, profitMonth: 0 },
    projects: [],
    world: { northUnlocked: Boolean(s.world?.northUnlocked), landmarks: s.world?.landmarks ?? {} },
    supplies: { token: 100, galon: 100, gas: 100 },
    journal: [],
    achievements: [],
    rng: { s: 1 },
    seq: 1,
  };
}

function cleanMsg(v: unknown, max: number): string {
  return String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}

export default async function handler(req: ApiReq, res: ApiRes): Promise<void> {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!url || !serviceKey) {
    res.status(503).json({ error: 'err.online_unconfigured' });
    return;
  }
  if (req.method === 'POST') {
    const maint = await maintenanceState(url, serviceKey);
    if (maint.on) { res.status(503).json({ error: maint.message || 'Server sedang dalam pemeliharaan.', maintenance: true }); return; }
  }

  const hdrs = { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` };
  const today = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
  const monthKey = today.slice(0, 7);

  try {
    if (req.method === 'GET') {
      const me = String(req.query?.me ?? '') === '1';
      const full = String(req.query?.full ?? '') === '1';
      // Cari teman lewat username (untuk fitur Berkunjung tanpa harus masuk peringkat).
      const byName = String(req.query?.username ?? '').trim().replace(/[%*,()\\]/g, '').slice(0, 24);
      if (byName) {
        const ip = String(req.headers?.['x-forwarded-for'] ?? 'local').split(',')[0]!.trim();
        if (!(await rateHit(url, serviceKey, `usr:${ip}`, 60, 30))) { res.status(429).json({ error: 'Terlalu sering mencari. Coba lagi sebentar.' }); return; }
        const pr = await fetch(`${url}/rest/v1/profiles?username=ilike.${encodeURIComponent(byName.replace(/_/g, '\\_'))}&select=id,username,city_id&limit=1`, { headers: hdrs });
        const prow = pr.ok ? ((await pr.json()) as { id: string; username: string; city_id: string }[])[0] : undefined;
        if (!prow) { res.status(404).json({ error: 'Pemain dengan username itu tidak ditemukan.' }); return; }
        const sv = await fetch(`${url}/rest/v1/cloud_saves?user_id=eq.${encodeURIComponent(prow.id)}&select=kost_name,city_id&order=updated_at.desc&limit=1`, { headers: hdrs });
        const srow = sv.ok ? ((await sv.json()) as { kost_name: string; city_id: string }[])[0] : undefined;
        res.status(200).json({ ok: true, userId: prow.id, username: prow.username, kostName: srow?.kost_name ?? '', cityId: srow?.city_id ?? prow.city_id });
        return;
      }
      let targetId = String(req.query?.userId ?? '').trim();
      let viewerId: string | null = null;
      const tok = readToken(req);
      if (me || (full && tok)) {
        const authUser = await resolveAuthUser(url, serviceKey, tok);
        viewerId = authUser?.id ?? null;
        if (me) {
          if (!viewerId) {
            res.status(401).json({ error: 'err.auth_required' });
            return;
          }
          targetId = viewerId;
        }
      }
      if (!targetId) {
        res.status(400).json({ error: 'err.cheat_invalid_payload' });
        return;
      }

      const [saveRes, warnetRes, metaRes, viewerMetaRes] = await Promise.all([
        fetch(
          `${url}/rest/v1/cloud_saves?user_id=eq.${encodeURIComponent(targetId)}&select=state_json,kost_name,elapsed_days,net_worth&order=updated_at.desc&limit=1`,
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
        full && viewerId && viewerId !== targetId
          ? fetch(
              `${url}/rest/v1/player_meta?user_id=eq.${encodeURIComponent(viewerId)}&select=daily_reward`,
              { headers: hdrs },
            ).catch(() => null)
          : Promise.resolve(null),
      ]);

      let snapshot: KostSnapshot | null = null;
      let visitState: Record<string, unknown> | null = null;
      let kostName: string | null = null;
      let kostDays = 0;
      let netWorthVal = 0;
      if (saveRes.ok) {
        const rows = (await saveRes.json()) as { state_json?: unknown; kost_name?: string; elapsed_days?: number; net_worth?: number }[];
        if (rows[0]) {
          snapshot = extractSnapshot(rows[0].state_json);
          if (full) visitState = sanitizeVisitState(rows[0].state_json);
          kostName = rows[0].kost_name ?? null;
          kostDays = Number(rows[0].elapsed_days ?? 0);
          netWorthVal = Number(rows[0].net_worth ?? 0);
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
      let guestbook: GuestbookEntry[] = [];
      let praisedToday = false;
      if (metaRes && metaRes.ok) {
        const mRows = (await metaRes.json()) as { daily_reward?: DailyRewardBag }[];
        const soc = mRows[0]?.daily_reward?._social;
        kudosCount = Number(soc?.kudosCount ?? 0);
        communityBadges = Array.isArray(soc?.communityBadges) ? soc.communityBadges : [];
        guestbook = Array.isArray(soc?.guestbook) ? soc.guestbook.slice(0, 25) : [];
        if (viewerId && soc?.kudosLog?.[viewerId] === today) praisedToday = true;
      }

      let visitsToday = 0;
      let bonusClaimedForTarget = false;
      if (viewerMetaRes && viewerMetaRes.ok) {
        const vmRows = (await viewerMetaRes.json()) as { daily_reward?: DailyRewardBag }[];
        const vsoc = vmRows[0]?.daily_reward?._social;
        if (vsoc?.visitBonusDay === today && Array.isArray(vsoc.visitBonusTargets)) {
          visitsToday = vsoc.visitBonusTargets.length;
          bonusClaimedForTarget = vsoc.visitBonusTargets.includes(targetId);
        }
      }

      res.status(200).json({
        ok: true,
        userId: targetId,
        kostName,
        kostDays,
        netWorth: netWorthVal,
        snapshot,
        ...(full ? { visitState, visitsToday, maxVisitsPerDay: VISIT_BONUS_MAX_PER_DAY, bonusClaimedForTarget, praisedToday } : {}),
        hasWarnet,
        warnetDay,
        kudosCount,
        communityBadges,
        guestbook,
        monthKey,
      });
      return;
    }

    if (req.method === 'POST') {
      const authUser = await resolveAuthUser(url, serviceKey, readToken(req));
      if (!authUser) {
        res.status(401).json({ error: 'err.auth_required' });
        return;
      }
      const senderId = authUser.id;
      if (!(await rateHit(url, serviceKey, `soc:${senderId}`, 60, 20))) {
        res.status(429).json({ error: 'Terlalu sering. Coba lagi sebentar.' });
        return;
      }
      const body = (typeof req.body === 'string' ? JSON.parse(req.body) : req.body ?? {}) as {
        action?: 'kudos' | 'claim_community' | 'guestbook' | 'visit_bonus';
        targetUserId?: string;
        badgeKey?: string;
        message?: string;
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

      if (body.action === 'guestbook') {
        const targetId = String(body.targetUserId ?? '').trim();
        const message = cleanMsg(body.message, 160);
        if (!targetId || message.length < 2) {
          res.status(400).json({ error: 'Tulis komentar minimal 2 karakter.' });
          return;
        }
        const metaRes = await fetch(
          `${url}/rest/v1/player_meta?user_id=eq.${encodeURIComponent(targetId)}&select=daily_reward`,
          { headers: hdrs },
        );
        if (!metaRes.ok) {
          res.status(503).json({ error: 'Gagal mengakses buku tamu.' });
          return;
        }
        const rows = (await metaRes.json()) as { daily_reward?: DailyRewardBag }[];
        const bag: DailyRewardBag = rows[0]?.daily_reward ? { ...rows[0].daily_reward } : {};
        const prevList = Array.isArray(bag._social?.guestbook) ? [...bag._social!.guestbook!] : [];
        const entry: GuestbookEntry = {
          id: `gb_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
          userId: senderId,
          username: authUser.username,
          message,
          createdAt: new Date().toISOString(),
        };
        const nextList = [entry, ...prevList].slice(0, 25);
        bag._social = { ...(bag._social ?? {}), guestbook: nextList };

        await fetch(`${url}/rest/v1/player_meta?on_conflict=user_id`, {
          method: 'POST',
          headers: { ...hdrs, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates' },
          body: JSON.stringify({ user_id: targetId, daily_reward: bag, updated_at: new Date().toISOString() }),
        });
        res.status(200).json({ ok: true, entry, guestbook: nextList });
        return;
      }

      if (body.action === 'visit_bonus') {
        const targetId = String(body.targetUserId ?? '').trim();
        if (!targetId || targetId === senderId) {
          res.status(400).json({ error: 'Tidak bisa klaim bonus kunjungan di kost sendiri.' });
          return;
        }
        const metaRes = await fetch(
          `${url}/rest/v1/player_meta?user_id=eq.${encodeURIComponent(senderId)}&select=daily_reward`,
          { headers: hdrs },
        );
        if (!metaRes.ok) {
          res.status(503).json({ error: 'Gagal menghubungi server.' });
          return;
        }
        const rows = (await metaRes.json()) as { daily_reward?: DailyRewardBag }[];
        const bag: DailyRewardBag = rows[0]?.daily_reward ? { ...rows[0].daily_reward } : {};
        const soc: MetaSocial = { ...(bag._social ?? {}) };
        const targets = soc.visitBonusDay === today && Array.isArray(soc.visitBonusTargets) ? [...soc.visitBonusTargets] : [];
        if (targets.includes(targetId)) {
          res.status(409).json({ error: 'Kamu sudah klaim bonus kunjungan untuk kost ini hari ini.', visitsToday: targets.length });
          return;
        }
        if (targets.length >= VISIT_BONUS_MAX_PER_DAY) {
          res.status(429).json({ error: `Batas bonus kunjungan hari ini tercapai (${VISIT_BONUS_MAX_PER_DAY}/${VISIT_BONUS_MAX_PER_DAY}). Kembali besok!`, visitsToday: targets.length });
          return;
        }
        targets.push(targetId);
        soc.visitBonusDay = today;
        soc.visitBonusTargets = targets;
        soc.visitTotal = (soc.visitTotal ?? 0) + 1;
        bag._social = soc;

        await fetch(`${url}/rest/v1/player_meta?on_conflict=user_id`, {
          method: 'POST',
          headers: { ...hdrs, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates' },
          body: JSON.stringify({ user_id: senderId, daily_reward: bag, updated_at: new Date().toISOString() }),
        });
        res.status(200).json({
          ok: true,
          reward: { cash: VISIT_BONUS_CASH, xp: VISIT_BONUS_XP },
          visitsToday: targets.length,
          maxVisitsPerDay: VISIT_BONUS_MAX_PER_DAY,
        });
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
