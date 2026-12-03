import { Rest, cleanText, dailySeries, isAdminRequest, readEnv, summarizeSaves, wibDay, type SaveRow } from '../_lib/adminCore.js';

interface ApiReq {
  method?: string;
  headers?: Record<string, string | string[] | undefined>;
  query?: Record<string, string | string[] | undefined>;
  body?: unknown;
}
interface ApiRes {
  status(code: number): ApiRes;
  json(body: unknown): void;
  setHeader?(k: string, v: string): void;
}

// Pembatas percobaan salah (per alamat IP, di memori instance): 10 kali dalam 10 menit.
const fails = new Map<string, { n: number; t: number }>();
const WINDOW = 10 * 60_000;

const q1 = (v: string | string[] | undefined): string => (Array.isArray(v) ? v[0] ?? '' : v ?? '');
const uuid = (v: unknown): string => { const s = String(v ?? ''); return /^[0-9a-f-]{32,40}$/i.test(s) ? s : ''; };
const LEVEL_XP = [0, 60, 150, 280, 450, 680, 950, 1300, 1700, 2200, 2800, 3500, 4300, 5200, 6200];
const levelOfXp = (xp: number): number => {
  let lv = 1;
  for (let i = 0; i < LEVEL_XP.length; i++) if (xp >= LEVEL_XP[i]!) lv = i + 1;
  return lv;
};

interface CloudSaveFullRow {
  id: string;
  user_id: string;
  slot: string;
  kost_name: string;
  net_worth: number;
  state_json: {
    version?: number;
    savedAt?: string;
    label?: string;
    savedBy?: string;
    state?: Record<string, any>;
  };
}

function pushAdminInbox(st: Record<string, any>, text: string): void {
  const clean = cleanText(text, 500);
  if (!clean) return;
  if (!Array.isArray(st.inbox)) st.inbox = [];
  const d = st.clock?.date ?? { y: 2026, m: 1, d: 1 };
  st.inbox.push({
    id: `adm_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    date: { y: Number(d.y) || 2026, m: Number(d.m) || 1, d: Number(d.d) || 1 },
    from: '👑 Admin Nge-Kost',
    kind: 'info',
    textKey: 'msg.admin',
    params: { text: clean },
    read: false,
  });
  if (st.inbox.length > 80) st.inbox = st.inbox.slice(-80);
}

function applyBless(st: Record<string, any>): void {
  if (st.supplies && typeof st.supplies === 'object') {
    st.supplies.token = 100;
    st.supplies.galon = 100;
    st.supplies.gas = 100;
  }
  if (st.warung && typeof st.warung === 'object' && (Number(st.warung.level) > 0 || st.warung.built)) {
    st.warung.stock = 100;
  }
  if (Array.isArray(st.holdings)) {
    for (const h of st.holdings) {
      if (h && typeof h === 'object' && h.building) h.stock = 100;
    }
  }
  if (Array.isArray(st.properties)) {
    for (const prop of st.properties) {
      if (Array.isArray(prop?.rooms)) {
        for (const r of prop.rooms) {
          if (r && typeof r === 'object') {
            r.cleanliness = 100;
            r.condition = 100;
          }
        }
      }
    }
  }
}

function applyUnlockAllRooms(st: Record<string, any>): number {
  const prop = Array.isArray(st.properties) ? st.properties[0] : null;
  if (!prop || !Array.isArray(prop.rooms)) return 0;
  const kostType = prop.rooms[0]?.type ?? 'campur';
  let maxNum = 0;
  for (const r of prop.rooms) {
    const m = /^room_(\d+)$/.exec(String(r?.id ?? ''));
    if (m) maxNum = Math.max(maxNum, Number(m[1]));
  }
  let added = 0;
  for (let floor = 1; floor <= 4; floor++) {
    const existing = prop.rooms.filter((r: any) => (Number(r?.floor) || 1) === floor).length;
    for (let s = existing; s < 5; s++) {
      maxNum++;
      const inside = s % 2 === 0;
      prop.rooms.push({
        id: `room_${maxNum}`,
        name: `Kamar ${maxNum}`,
        floor,
        sizeM2: inside ? 12 : 9,
        type: kostType,
        rent: inside ? 950_000 : 650_000,
        cleanliness: 100,
        condition: 100,
        bathroom: inside ? 'dalam' : 'luar',
        facilities: inside ? ['kasur', 'lemari', 'ac', 'meja'] : ['kasur', 'lemari', 'kipas'],
        tenantId: null,
        neighbors: [],
        kwhMonth: 0,
        kwhLast: 0,
        waterMonth: 0,
        waterLast: 0,
        renovation: null,
      });
      added++;
    }
  }
  // Relink neighbors per lantai
  for (let floor = 1; floor <= 4; floor++) {
    const onFloor = prop.rooms.filter((r: any) => (Number(r?.floor) || 1) === floor);
    for (let i = 0; i < onFloor.length; i++) {
      const nb: string[] = [];
      if (i > 0) nb.push(onFloor[i - 1].id);
      if (i < onFloor.length - 1) nb.push(onFloor[i + 1].id);
      onFloor[i].neighbors = nb;
    }
  }
  return added;
}

/** Semua id profil, dibaca per halaman (PostgREST membatasi baris per permintaan). */
async function allProfileIds(db: Rest): Promise<string[]> {
  const out: string[] = [];
  for (let off = 0; off < 100_000; off += 1000) {
    const r = await db.select<{ id: string }>('profiles', `select=id&order=created_at.asc&limit=1000&offset=${off}`);
    if (!r.ok || r.rows.length === 0) break;
    out.push(...r.rows.map((x) => x.id));
    if (r.rows.length < 1000) break;
  }
  return out;
}

async function logAdmin(db: Rest, action: string, target: string, detail: string): Promise<void> {
  try {
    await db.insert('admin_logs', {
      action: cleanText(action, 40),
      target: cleanText(target, 80),
      detail: cleanText(detail, 500),
    });
  } catch { /* abaikan bila tabel admin_logs belum dibuat */ }
}

export default async function handler(req: ApiReq, res: ApiRes): Promise<void> {
  res.setHeader?.('Cache-Control', 'no-store');
  const env = readEnv();
  if (!env.adminToken || env.adminToken.length < 16) { res.status(503).json({ ok: false, error: 'ADMIN_TOKEN belum diset (minimal 16 karakter) di Environment Variables Vercel.' }); return; }

  const ip = String((req.headers?.['x-forwarded-for'] as string | undefined) ?? 'local').split(',')[0]!.trim();
  const now = Date.now();
  const f = fails.get(ip);
  if (f && now - f.t < WINDOW && f.n >= 10) { res.status(429).json({ ok: false, error: 'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.' }); return; }
  if (!isAdminRequest(req.headers, env.adminToken)) {
    fails.set(ip, { n: f && now - f.t < WINDOW ? f.n + 1 : 1, t: f && now - f.t < WINDOW ? f.t : now });
    res.status(401).json({ ok: false, error: 'Token admin salah.' });
    return;
  }
  fails.delete(ip);

  const action = q1(req.query?.action);
  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  if (!env.url || !env.key) {
    if (action === 'ping') { res.status(200).json({ ok: true, supabase: false }); return; }
    res.status(503).json({ ok: false, error: 'Supabase belum dikonfigurasi di server.' });
    return;
  }
  const db = new Rest(env);

  try {
    switch (action) {
      case 'ping': {
        const tables = [
          'profiles', 'cloud_saves', 'leaderboard_entries',
          'presence', 'activity_days', 'announcements', 'reports', 'bans',
          'admin_gifts', 'redeem_codes', 'redeem_claims', 'live_config', 'admin_logs',
        ];
        const counts: Record<string, number> = {};
        for (const t of tables) counts[t] = await db.count(t);
        res.status(200).json({ ok: true, supabase: true, tables: counts, missing: tables.filter((t) => counts[t] === -1) });
        return;
      }

      case 'stats': {
        const nowIso = (ms: number): string => new Date(ms).toISOString();
        const [total, online2, online15, saves, entries, reportsOpen, annActive, maintActive, banned] = await Promise.all([
          db.count('profiles'),
          db.count('presence', `last_seen=gte.${nowIso(now - 2 * 60_000)}`),
          db.count('presence', `last_seen=gte.${nowIso(now - 15 * 60_000)}`),
          db.count('cloud_saves'),
          db.count('leaderboard_entries'),
          db.count('reports', 'status=eq.open'),
          db.count('announcements', 'active=eq.true'),
          db.count('announcements', 'kind=eq.maintenance&active=eq.true'),
          db.count('bans'),
        ]);
        const today = wibDay(now);
        const [dauRows, newRows, saveRows, top, byVersion] = await Promise.all([
          db.select<{ day: string }>('activity_days', `select=day&day=gte.${wibDay(now - 29 * 86_400_000)}&limit=20000`),
          db.select<{ created_at: string }>('profiles', `select=created_at&created_at=gte.${nowIso(now - 29 * 86_400_000)}&limit=20000`),
          db.select<SaveRow>('cloud_saves', 'select=elapsed_days,net_worth,city_id&slot=eq.auto&limit=20000'),
          db.select('leaderboard_entries', 'select=username,kost_name,score,elapsed_days,verified,city_id&category=eq.net_worth&order=score.desc&limit=10'),
          db.select<{ client_version: string }>('presence', `select=client_version&last_seen=gte.${nowIso(now - 7 * 86_400_000)}&limit=20000`),
        ]);
        const dayCounts = dailySeries(dauRows.rows.map((r) => r.day), 30, now);
        const sum = (days: number): number => dauRows.rows.filter((r) => r.day >= wibDay(now - (days - 1) * 86_400_000)).length;
        const versions: Record<string, number> = {};
        for (const r of byVersion.rows) versions[r.client_version || '?'] = (versions[r.client_version || '?'] ?? 0) + 1;
        res.status(200).json({
          ok: true,
          generatedAt: nowIso(now),
          users: { total, new7: dailySeries(newRows.rows.map((r) => r.created_at), 7, now).reduce((a, x) => a + x.n, 0), new30: newRows.rows.length },
          online: { now: online2, last15m: online15 },
          active: { dau: dayCounts.find((d) => d.day === today)?.n ?? 0, wau: sum(7), mau: sum(30) },
          series: { activity: dayCounts.slice(-14), signups: dailySeries(newRows.rows.map((r) => r.created_at), 14, now) },
          saves: { total: saves, ...summarizeSaves(saveRows.rows) },
          leaderboard: { entries, top: top.rows },
          versions,
          moderation: { reportsOpen, announcementsActive: annActive, maintenanceActive: maintActive > 0, banned },
        });
        return;
      }

      case 'players': {
        const search = cleanText(q1(req.query?.q), 40).replace(/[%*,()]/g, '');
        const page = Math.max(0, Number(q1(req.query?.page)) || 0);
        const filter = search ? `&username=ilike.*${encodeURIComponent(search)}*` : '';
        const profiles = await db.select<{ id: string; username: string; title: string; city_id: string; created_at: string }>('profiles', `select=id,username,title,city_id,created_at&order=created_at.desc&limit=30&offset=${page * 30}${filter}`);
        const ids = profiles.rows.map((p) => p.id);
        const inList = ids.length ? `in.(${ids.join(',')})` : 'in.()';
        const [pres, saves, bans] = await Promise.all([
          db.select<{ user_id: string; last_seen: string; game_day: number; client_version: string }>('presence', `select=user_id,last_seen,game_day,client_version&user_id=${inList}`),
          db.select<{ user_id: string; kost_name: string; elapsed_days: number; net_worth: number }>('cloud_saves', `select=user_id,kost_name,elapsed_days,net_worth&slot=eq.auto&user_id=${inList}`),
          db.select<{ user_id: string }>('bans', `select=user_id&user_id=${inList}`),
        ]);
        const pm = new Map(pres.rows.map((r) => [r.user_id, r])), sm = new Map(saves.rows.map((r) => [r.user_id, r])), bm = new Set(bans.rows.map((r) => r.user_id));
        res.status(200).json({
          ok: true,
          page,
          players: profiles.rows.map((p) => ({ ...p, lastSeen: pm.get(p.id)?.last_seen ?? null, gameDay: pm.get(p.id)?.game_day ?? null, version: pm.get(p.id)?.client_version ?? '', save: sm.get(p.id) ?? null, banned: bm.has(p.id) })),
        });
        return;
      }

      case 'player': {
        const id = uuid(q1(req.query?.id));
        if (!id) { res.status(400).json({ ok: false, error: 'id tidak valid' }); return; }
        const [prof, pres, saves, autoSave, entries, ban, pendingGifts, au] = await Promise.all([
          db.select('profiles', `select=*&id=eq.${id}`),
          db.select('presence', `select=*&user_id=eq.${id}`),
          db.select('cloud_saves', `select=slot,kost_name,city_id,game_date,elapsed_days,net_worth,save_version,updated_at&user_id=eq.${id}`),
          db.select<CloudSaveFullRow>('cloud_saves', `select=id,slot,kost_name,net_worth,state_json&user_id=eq.${id}&slot=eq.auto&limit=1`),
          db.select('leaderboard_entries', `select=id,category,scope_key,score,elapsed_days,level,verified,updated_at&user_id=eq.${id}`),
          db.select('bans', `select=*&user_id=eq.${id}`),
          db.select('admin_gifts', `select=id,cash,xp,bless,clear_loans,message,created_at&user_id=eq.${id}&claimed_at=is.null&order=created_at.desc&limit=10`),
          db.authAdmin(`users/${id}`),
        ]);
        const st = autoSave.rows[0]?.state_json?.state;
        const prop0 = Array.isArray(st?.properties) ? st.properties[0] : null;
        const tenantsMap = (st?.tenants && typeof st.tenants === 'object') ? st.tenants as Record<string, any> : {};
        const loansList = Array.isArray(st?.loans) ? st.loans : [];
        const totalDebt = loansList.reduce((a: number, l: any) => a + (Number(l?.remaining) || 0), 0);
        const autoSummary = st ? {
          cash: Number(st.finance?.cash) || 0,
          xp: Number(st.progress?.xp) || 0,
          level: levelOfXp(Number(st.progress?.xp) || 0),
          reputation: Number(st.reputation) || 0,
          kostName: String(prop0?.name ?? autoSave.rows[0]?.kost_name ?? ''),
          rooms: Array.isArray(prop0?.rooms) ? prop0.rooms.length : 0,
          totalDebt,
        } : null;
        const kostDetail = st && prop0 ? {
          rooms: (Array.isArray(prop0.rooms) ? prop0.rooms : []).map((r: any) => ({
            id: r.id,
            name: r.name,
            floor: Number(r.floor) || 1,
            bathroom: r.bathroom,
            rent: Number(r.rent) || 0,
            cleanliness: Math.round(Number(r.cleanliness) || 0),
            condition: Math.round(Number(r.condition) || 0),
            facilities: Array.isArray(r.facilities) ? r.facilities.length : 0,
            tenant: r.tenantId ? (tenantsMap[r.tenantId]?.name ?? 'Penghuni') : null,
          })),
          common: Array.isArray(prop0.common) ? prop0.common : [],
          loans: loansList.map((l: any) => ({ kind: l.kind, remaining: Number(l.remaining) || 0, monthsLeft: Number(l.monthsLeft) || 0, installment: Number(l.installment) || 0 })),
          holdings: (Array.isArray(st.holdings) ? st.holdings : []).map((h: any) => ({ lotId: h.lotId, building: h.building?.kind ?? 'Tanah kosong', level: h.building?.level ?? 0 })),
          warung: (Number(st.warung?.level) > 0 || st.warung?.built) ? { level: st.warung.level ?? 1, stock: Math.round(Number(st.warung.stock) || 0) } : null,
          staffCount: Array.isArray(st.staff) ? st.staff.length : 0,
          supplies: st.supplies ?? null,
        } : null;
        const u = (au.data ?? {}) as { email?: string; created_at?: string; last_sign_in_at?: string; app_metadata?: { provider?: string } };
        res.status(200).json({ ok: true, profile: prof.rows[0] ?? null, presence: pres.rows[0] ?? null, saves: saves.rows, autoSummary, kostDetail, pendingGifts: pendingGifts.ok ? pendingGifts.rows : [], entries: entries.rows, ban: ban.rows[0] ?? null, auth: { email: u.email ?? null, createdAt: u.created_at ?? null, lastSignIn: u.last_sign_in_at ?? null, provider: u.app_metadata?.provider ?? null } });
        return;
      }

      case 'delete_saves': {
        const id = uuid(body.userId);
        if (!id) { res.status(400).json({ ok: false, error: 'userId tidak valid' }); return; }
        const r = await db.remove('cloud_saves', `user_id=eq.${id}`);
        if (r.ok) await logAdmin(db, 'delete_saves', id, 'Semua simpanan Cloud dihapus');
        res.status(r.ok ? 200 : 500).json({ ok: r.ok, error: r.error });
        return;
      }

      case 'delete_entry': {
        const id = uuid(body.id), userId = uuid(body.userId);
        if (!id && !userId) { res.status(400).json({ ok: false, error: 'id atau userId wajib' }); return; }
        const r = await db.remove('leaderboard_entries', id ? `id=eq.${id}` : `user_id=eq.${userId}`);
        res.status(r.ok ? 200 : 500).json({ ok: r.ok, error: r.error });
        return;
      }

      case 'ban': case 'unban': {
        const id = uuid(body.userId);
        if (!id) { res.status(400).json({ ok: false, error: 'userId tidak valid' }); return; }
        if (action === 'ban') {
          await db.insert('bans', { user_id: id, reason: cleanText(body.reason, 200) }, { upsert: 'user_id' });
          await db.remove('leaderboard_entries', `user_id=eq.${id}`);
          const a = await db.authAdmin(`users/${id}`, { method: 'PUT', body: { ban_duration: '876000h' } });
          await logAdmin(db, 'ban', id, cleanText(body.reason, 200) || 'Diblokir');
          res.status(200).json({ ok: true, authBlocked: a.ok });
        } else {
          await db.remove('bans', `user_id=eq.${id}`);
          const a = await db.authAdmin(`users/${id}`, { method: 'PUT', body: { ban_duration: 'none' } });
          await logAdmin(db, 'unban', id, 'Blokir dibuka');
          res.status(200).json({ ok: true, authBlocked: !a.ok ? undefined : false });
        }
        return;
      }

      case 'delete_user': {
        const id = uuid(body.userId);
        const prof = id ? (await db.select<{ username: string }>('profiles', `select=username&id=eq.${id}`)).rows[0] : undefined;
        if (!id || !prof) { res.status(404).json({ ok: false, error: 'Pemain tidak ditemukan' }); return; }
        if (String(body.confirm ?? '') !== prof.username) { res.status(400).json({ ok: false, error: 'Ketik nama pengguna persis untuk konfirmasi.' }); return; }
        const a = await db.authAdmin(`users/${id}`, { method: 'DELETE' });
        if (a.ok) await logAdmin(db, 'delete_user', prof.username, `id=${id}`);
        res.status(a.ok ? 200 : 500).json({ ok: a.ok });
        return;
      }

      case 'leaderboard': {
        const cat = q1(req.query?.category) === 'legacy_score' ? 'legacy_score' : 'net_worth';
        const r = await db.select('leaderboard_entries', `select=id,user_id,username,kost_name,city_id,score,elapsed_days,level,verified,updated_at&category=eq.${cat}&order=score.desc&limit=100`);
        res.status(200).json({ ok: true, entries: r.rows });
        return;
      }

      case 'announcements': {
        const r = await db.select('announcements', 'select=*&order=created_at.desc&limit=50');
        res.status(200).json({ ok: true, items: r.rows, missing: !r.ok });
        return;
      }

      case 'announce_save': {
        const message = cleanText(body.message, 400);
        const kind = ['info', 'warn', 'maintenance'].includes(String(body.kind)) ? String(body.kind) : 'info';
        if (!message) { res.status(400).json({ ok: false, error: 'Pesan wajib diisi.' }); return; }
        const row: Record<string, unknown> = { kind, message, active: body.active !== false, expires_at: body.expiresAt ? new Date(String(body.expiresAt)).toISOString() : null };
        const id = uuid(body.id);
        const r = id ? await db.update('announcements', `id=eq.${id}`, row) : await db.insert('announcements', row);
        res.status(r.ok ? 200 : 500).json({ ok: r.ok, error: r.error });
        return;
      }

      case 'announce_delete': {
        const id = uuid(body.id);
        if (!id) { res.status(400).json({ ok: false, error: 'id tidak valid' }); return; }
        const r = await db.remove('announcements', `id=eq.${id}`);
        res.status(r.ok ? 200 : 500).json({ ok: r.ok, error: r.error });
        return;
      }

      case 'reports': {
        const status = q1(req.query?.status) === 'resolved' ? 'resolved' : 'open';
        const r = await db.select('reports', `select=*&status=eq.${status}&order=created_at.desc&limit=100`);
        res.status(200).json({ ok: true, items: r.rows, missing: !r.ok });
        return;
      }

      case 'report_resolve': {
        const id = uuid(body.id);
        if (!id) { res.status(400).json({ ok: false, error: 'id tidak valid' }); return; }
        const r = await db.update('reports', `id=eq.${id}`, { status: body.status === 'open' ? 'open' : 'resolved' });
        res.status(r.ok ? 200 : 500).json({ ok: r.ok, error: r.error });
        return;
      }

      case 'report_delete': {
        const id = uuid(body.id);
        if (!id) { res.status(400).json({ ok: false, error: 'id tidak valid' }); return; }
        const r = await db.remove('reports', `id=eq.${id}`);
        res.status(r.ok ? 200 : 500).json({ ok: r.ok, error: r.error });
        return;
      }

      case 'player_edit_save': {
        const id = uuid(body.userId);
        const slot = ['auto', '1', '2', '3'].includes(String(body.slot ?? 'auto')) ? String(body.slot ?? 'auto') : 'auto';
        if (!id) { res.status(400).json({ ok: false, error: 'userId tidak valid' }); return; }
        const sel = await db.select<CloudSaveFullRow>('cloud_saves', `select=id,user_id,slot,kost_name,net_worth,state_json&user_id=eq.${id}&slot=eq.${slot}&limit=1`);
        const row = sel.rows[0];
        if (!row || !row.state_json?.state) {
          res.status(404).json({ ok: false, error: `Simpanan Cloud (slot ${slot}) tidak ditemukan untuk pemain ini.` });
          return;
        }
        const wrapper = { ...row.state_json };
        const st = structuredClone(wrapper.state!);
        if (!st.finance || typeof st.finance !== 'object') st.finance = { cash: 0, ledger: [], reports: [] };
        const prevCash = Number(st.finance.cash) || 0;
        let nextCash = prevCash;
        if (typeof body.cashSet === 'number' && Number.isFinite(body.cashSet)) {
          nextCash = Math.max(-1_000_000_000, Math.min(999_000_000_000, Math.round(body.cashSet)));
        } else if (typeof body.cashDelta === 'number' && Number.isFinite(body.cashDelta)) {
          nextCash = Math.max(-1_000_000_000, Math.min(999_000_000_000, Math.round(prevCash + body.cashDelta)));
        }
        st.finance.cash = nextCash;
        const cashDiff = nextCash - prevCash;

        if (!st.progress || typeof st.progress !== 'object') st.progress = { xp: 0 };
        const prevXp = Number(st.progress.xp) || 0;
        if (typeof body.levelSet === 'number' && Number.isFinite(body.levelSet)) {
          const lv = Math.max(1, Math.min(LEVEL_XP.length, Math.round(body.levelSet)));
          st.progress.xp = LEVEL_XP[lv - 1]!;
        } else if (typeof body.xpDelta === 'number' && Number.isFinite(body.xpDelta)) {
          st.progress.xp = Math.max(0, Math.min(999_999, Math.round(prevXp + body.xpDelta)));
        }

        if (typeof body.reputationSet === 'number' && Number.isFinite(body.reputationSet)) {
          st.reputation = Math.max(0, Math.min(100, Math.round(body.reputationSet)));
        }

        let nextKostName = row.kost_name;
        const newKost = cleanText(body.kostName, 30);
        if (newKost && Array.isArray(st.properties) && st.properties[0]) {
          st.properties[0].name = newKost;
          nextKostName = newKost;
        }

        if (body.bless === true) applyBless(st);
        let clearedDebt = 0;
        if (body.clearLoans === true && Array.isArray(st.loans)) {
          clearedDebt = st.loans.reduce((a: number, l: any) => a + (Number(l?.remaining) || 0), 0);
          st.loans = [];
        }
        let roomsAdded = 0;
        if (body.unlockAllRooms === true) {
          roomsAdded = applyUnlockAllRooms(st);
        }
        const inboxMsg = cleanText(body.inboxMessage, 500);
        if (inboxMsg) pushAdminInbox(st, inboxMsg);

        const nowIso = new Date().toISOString();
        const nextNetWorth = Math.max(0, Math.round((Number(row.net_worth) || 0) + cashDiff + clearedDebt));
        wrapper.state = st;
        wrapper.savedAt = nowIso;
        wrapper.savedBy = 'admin';

        const upd = await db.update('cloud_saves', `id=eq.${row.id}`, {
          kost_name: nextKostName,
          net_worth: nextNetWorth,
          state_json: wrapper,
          updated_at: nowIso,
        });
        if (!upd.ok) { res.status(500).json({ ok: false, error: upd.error || 'Gagal memperbarui simpanan.' }); return; }
        const presence = await db.select<{ last_seen: string }>('presence', `select=last_seen&user_id=eq.${id}&limit=1`);
        const lastSeen = presence.rows[0]?.last_seen ? Date.parse(presence.rows[0].last_seen) : 0;
        const playerOnline = Date.now() - lastSeen < 3 * 60_000;
        await logAdmin(db, 'edit_save', id, `kost=${nextKostName} cashDiff=${cashDiff} lv=${levelOfXp(Number(st.progress.xp) || 0)} bless=${Boolean(body.bless)} clearLoans=${Boolean(body.clearLoans)} roomsAdded=${roomsAdded}`);
        res.status(200).json({
          ok: true,
          cash: nextCash,
          netWorth: nextNetWorth,
          level: levelOfXp(Number(st.progress.xp) || 0),
          xp: Number(st.progress.xp) || 0,
          reputation: Number(st.reputation) || 0,
          kostName: nextKostName,
          roomsAdded,
          clearedDebt,
          playerOnline,
        });
        return;
      }

      case 'player_rename': {
        const id = uuid(body.userId);
        const username = cleanText(body.username, 24);
        const title = cleanText(body.title, 24);
        if (!id) { res.status(400).json({ ok: false, error: 'userId tidak valid' }); return; }
        if (username.length < 2) { res.status(400).json({ ok: false, error: 'Username minimal 2 karakter.' }); return; }
        const patch: Record<string, unknown> = { username, updated_at: new Date().toISOString() };
        if (title) patch.title = title;
        const pRes = await db.update('profiles', `id=eq.${id}`, patch);
        if (!pRes.ok) { res.status(400).json({ ok: false, error: 'Username mungkin sudah dipakai akun lain.' }); return; }
        await Promise.all([
          db.update('leaderboard_entries', `user_id=eq.${id}`, { username }),
          db.authAdmin(`users/${id}`, { method: 'PUT', body: { user_metadata: { username } } }),
        ]);
        res.status(200).json({ ok: true, username });
        return;
      }

      case 'player_reset_password': {
        const id = uuid(body.userId);
        const newPassword = String(body.newPassword ?? '').trim();
        if (!id) { res.status(400).json({ ok: false, error: 'userId tidak valid' }); return; }
        if (newPassword.length < 6 || newPassword.length > 72) {
          res.status(400).json({ ok: false, error: 'Kata sandi baru minimal 6 karakter.' });
          return;
        }
        const a = await db.authAdmin(`users/${id}`, { method: 'PUT', body: { password: newPassword } });
        res.status(a.ok ? 200 : 500).json({ ok: a.ok, error: a.ok ? undefined : 'Gagal mengubah kata sandi di Auth.' });
        return;
      }

      case 'player_export_save': {
        const id = uuid(q1(req.query?.id));
        const slot = ['auto', '1', '2', '3'].includes(q1(req.query?.slot) || 'auto') ? (q1(req.query?.slot) || 'auto') : 'auto';
        if (!id) { res.status(400).json({ ok: false, error: 'id tidak valid' }); return; }
        const sel = await db.select<CloudSaveFullRow>('cloud_saves', `select=slot,kost_name,state_json,updated_at&user_id=eq.${id}&slot=eq.${slot}&limit=1`);
        if (!sel.rows[0]) { res.status(404).json({ ok: false, error: 'Save tidak ditemukan' }); return; }
        res.status(200).json({ ok: true, save: sel.rows[0] });
        return;
      }

      case 'airdrop_all': {
        if (String(body.confirm ?? '') !== 'KIRIM SEMUA') {
          res.status(400).json({ ok: false, error: 'Ketik persis "KIRIM SEMUA" untuk konfirmasi.' });
          return;
        }
        const cashDelta = typeof body.cashDelta === 'number' && Number.isFinite(body.cashDelta)
          ? Math.max(0, Math.min(1_000_000_000, Math.round(body.cashDelta)))
          : 0;
        const msg = cleanText(body.message, 500);
        if (cashDelta <= 0 && !msg) {
          res.status(400).json({ ok: false, error: 'Isi bonus kas atau pesan untuk dikirim.' });
          return;
        }
        // Lewat Hadiah Live (admin_gifts), bukan menimpa simpanan: pemain yang sedang online tidak kehilangan hadiah
        // karena autosave-nya menimpa, tidak dikagetkan dialog konflik Cloud, dan yang offline menerimanya saat masuk.
        const ids = await allProfileIds(db);
        let updated = 0, failed = 0;
        for (let i = 0; i < ids.length; i += 20) {
          const rs = await Promise.all(ids.slice(i, i + 20).map((uid) => db.insert('admin_gifts', { user_id: uid, cash: cashDelta, xp: 0, bless: false, clear_loans: false, message: msg })));
          for (const x of rs) if (x.ok) updated++; else failed++;
        }
        if (updated === 0 && ids.length > 0) {
          res.status(503).json({ ok: false, error: 'Tabel admin_gifts belum dibuat di Supabase. Buka tab Sistem → Salin SQL.' });
          return;
        }
        await logAdmin(db, 'airdrop_all', 'ALL', `gifts=${updated}/${ids.length} cash=${cashDelta}`);
        res.status(200).json({ ok: true, updated, failed, total: ids.length });
        return;
      }

      case 'leaderboard_verify': {
        const id = uuid(body.id);
        if (!id) { res.status(400).json({ ok: false, error: 'id tidak valid' }); return; }
        const r = await db.update('leaderboard_entries', `id=eq.${id}`, { verified: Boolean(body.verified) });
        res.status(r.ok ? 200 : 500).json({ ok: r.ok, error: r.error });
        return;
      }

      case 'leaderboard_dedupe': {
        const sel = await db.select<{ id: string; user_id: string; score: number }>('leaderboard_entries', 'select=id,user_id,score&category=eq.net_worth&order=score.desc&limit=1000');
        const seen = new Set<string>();
        const dupIds: string[] = [];
        for (const r of sel.rows) {
          if (seen.has(r.user_id)) dupIds.push(r.id);
          else seen.add(r.user_id);
        }
        let removed = 0;
        for (const id of dupIds) {
          const d = await db.remove('leaderboard_entries', `id=eq.${id}`);
          if (d.ok) removed++;
        }
        res.status(200).json({ ok: true, removed, scanned: sel.rows.length });
        return;
      }

      case 'leaderboard_reset': {
        if (String(body.confirm ?? '') !== 'RESET PERINGKAT') {
          res.status(400).json({ ok: false, error: 'Ketik persis "RESET PERINGKAT" untuk konfirmasi.' });
          return;
        }
        const cat = String(body.category ?? 'net_worth');
        const filter = cat === 'all'
          ? 'id=not.is.null'
          : `category=eq.${cat === 'legacy_score' ? 'legacy_score' : 'net_worth'}`;
        const r = await db.remove('leaderboard_entries', filter);
        res.status(r.ok ? 200 : 500).json({ ok: r.ok, error: r.error });
        return;
      }

      case 'maintenance_toggle': {
        const active = Boolean(body.active);
        const msg = cleanText(body.message, 400) || 'Server sedang dalam pemeliharaan singkat. Progresmu aman tersimpan di Cloud.';
        // Nonaktifkan banner pemeliharaan lama terlebih dahulu
        await db.update('announcements', 'kind=eq.maintenance&active=eq.true', { active: false });
        if (active) {
          const ins = await db.insert('announcements', { kind: 'maintenance', message: msg, active: true, expires_at: null });
          if (ins.ok) await logAdmin(db, 'maintenance', 'ON', msg.slice(0, 120));
          res.status(ins.ok ? 200 : 500).json({ ok: ins.ok, active: true, error: ins.error });
        } else {
          await logAdmin(db, 'maintenance', 'OFF', 'Mode pemeliharaan dimatikan');
          res.status(200).json({ ok: true, active: false });
        }
        return;
      }

      case 'bans_list': {
        const b = await db.select<{ user_id: string; reason: string; created_at: string }>('bans', 'select=user_id,reason,created_at&order=created_at.desc&limit=200');
        const ids = b.rows.map((x) => x.user_id);
        const profs = ids.length
          ? await db.select<{ id: string; username: string }>('profiles', `select=id,username&id=in.(${ids.join(',')})`)
          : { ok: true, rows: [] as { id: string; username: string }[] };
        const pm = new Map(profs.rows.map((p) => [p.id, p.username]));
        res.status(200).json({
          ok: true,
          items: b.rows.map((x) => ({ ...x, username: pm.get(x.user_id) ?? x.user_id })),
        });
        return;
      }

      case 'gift_send': {
        const targetAll = String(body.userId ?? '') === 'ALL';
        const uid = targetAll ? '' : uuid(body.userId);
        if (!targetAll && !uid) { res.status(400).json({ ok: false, error: 'userId tidak valid' }); return; }
        if (targetAll && String(body.confirm ?? '') !== 'KIRIM SEMUA') {
          res.status(400).json({ ok: false, error: 'Ketik persis "KIRIM SEMUA" untuk kirim massal.' });
          return;
        }
        const cash = typeof body.cash === 'number' && Number.isFinite(body.cash) ? Math.max(0, Math.min(1_000_000_000, Math.round(body.cash))) : 0;
        const xp = typeof body.xp === 'number' && Number.isFinite(body.xp) ? Math.max(0, Math.min(50_000, Math.round(body.xp))) : 0;
        const bless = Boolean(body.bless);
        const clearLoans = Boolean(body.clearLoans);
        const message = cleanText(body.message, 500);
        if (cash === 0 && xp === 0 && !bless && !clearLoans && !message) {
          res.status(400).json({ ok: false, error: 'Pilih minimal satu hadiah atau pesan.' });
          return;
        }
        if (targetAll) {
          const ids = await allProfileIds(db);
          let sent = 0;
          for (let i = 0; i < ids.length; i += 20) {
            const rs = await Promise.all(ids.slice(i, i + 20).map((pid) => db.insert('admin_gifts', { user_id: pid, cash, xp, bless, clear_loans: clearLoans, message })));
            for (const x of rs) if (x.ok) sent++;
          }
          await logAdmin(db, 'gift_all', 'ALL', `sent=${sent} cash=${cash} xp=${xp} bless=${bless} clearLoans=${clearLoans}`);
          res.status(200).json({ ok: true, sent, total: ids.length });
          return;
        }
        const ins = await db.insert('admin_gifts', { user_id: uid, cash, xp, bless, clear_loans: clearLoans, message });
        if (!ins.ok) {
          res.status(503).json({ ok: false, error: 'Tabel admin_gifts belum dibuat di Supabase. Buka tab Sistem → Salin SQL.' });
          return;
        }
        await logAdmin(db, 'gift_send', uid, `cash=${cash} xp=${xp} bless=${bless} clearLoans=${clearLoans} msg=${message.slice(0, 80)}`);
        res.status(200).json({ ok: true, sent: 1 });
        return;
      }

      case 'redeem_list': {
        const r = await db.select('redeem_codes', 'select=*&order=created_at.desc&limit=100');
        res.status(200).json({ ok: true, items: r.rows, missing: !r.ok });
        return;
      }

      case 'redeem_save': {
        const code = cleanText(body.code, 24).toUpperCase().replace(/[^A-Z0-9_-]/g, '');
        if (code.length < 3) { res.status(400).json({ ok: false, error: 'Kode minimal 3 karakter (huruf/angka).' }); return; }
        const cash = Math.max(0, Math.min(1_000_000_000, Math.round(Number(body.cash) || 0)));
        const xp = Math.max(0, Math.min(50_000, Math.round(Number(body.xp) || 0)));
        const bless = Boolean(body.bless);
        const maxUses = Math.max(1, Math.min(100_000, Math.round(Number(body.maxUses) || 100)));
        const note = cleanText(body.note, 200);
        const expiresAt = body.expiresAt ? new Date(String(body.expiresAt)).toISOString() : null;
        if (cash === 0 && xp === 0 && !bless) {
          res.status(400).json({ ok: false, error: 'Isi minimal satu hadiah (Kas, XP, atau Berkah).' });
          return;
        }
        const ins = await db.insert('redeem_codes', {
          code, cash, xp, bless, max_uses: maxUses, note, active: true, expires_at: expiresAt,
        }, { upsert: 'code' });
        if (!ins.ok) {
          res.status(503).json({ ok: false, error: 'Tabel redeem_codes belum dibuat di Supabase. Buka tab Sistem → Salin SQL.' });
          return;
        }
        await logAdmin(db, 'redeem_save', code, `cash=${cash} xp=${xp} bless=${bless} maxUses=${maxUses}`);
        res.status(200).json({ ok: true, code });
        return;
      }

      case 'redeem_claims': {
        const code = cleanText(q1(req.query?.code) || body.code, 24).toUpperCase().replace(/[^A-Z0-9_-]/g, '');
        if (!code) { res.status(400).json({ ok: false, error: 'Kode wajib diisi' }); return; }
        const r = await db.select<{ user_id: string; claimed_at: string }>('redeem_claims', `select=user_id,claimed_at&code=eq.${encodeURIComponent(code)}&order=claimed_at.desc&limit=100`);
        const ids = r.rows.map((x) => x.user_id);
        const names = ids.length ? await db.select<{ id: string; username: string }>('profiles', `select=id,username&id=in.(${ids.join(',')})`) : { rows: [] as { id: string; username: string }[] };
        const nameOf = new Map(names.rows.map((x) => [x.id, x.username]));
        res.status(200).json({ ok: true, items: r.rows.map((x) => ({ userId: x.user_id, username: nameOf.get(x.user_id) ?? '', claimedAt: x.claimed_at })), missing: !r.ok });
        return;
      }

      case 'redeem_toggle': {
        const code = cleanText(body.code, 24).toUpperCase().replace(/[^A-Z0-9_-]/g, '');
        if (!code) { res.status(400).json({ ok: false, error: 'Kode wajib diisi' }); return; }
        const r = await db.update('redeem_codes', `code=eq.${encodeURIComponent(code)}`, { active: Boolean(body.active) });
        if (r.ok) await logAdmin(db, 'redeem_toggle', code, `active=${Boolean(body.active)}`);
        res.status(r.ok ? 200 : 500).json({ ok: r.ok, error: r.error });
        return;
      }

      case 'redeem_delete': {
        const code = cleanText(body.code, 24).toUpperCase().replace(/[^A-Z0-9_-]/g, '');
        if (!code) { res.status(400).json({ ok: false, error: 'Kode wajib diisi' }); return; }
        const r = await db.remove('redeem_codes', `code=eq.${encodeURIComponent(code)}`);
        if (r.ok) await logAdmin(db, 'redeem_delete', code, 'dihapus');
        res.status(r.ok ? 200 : 500).json({ ok: r.ok, error: r.error });
        return;
      }

      case 'live_event_get': {
        const r = await db.select<{ key: string; value: Record<string, unknown>; updated_at: string }>('live_config', 'select=*&key=eq.global_event&limit=1');
        res.status(200).json({ ok: true, event: r.rows[0]?.value ?? null, missing: !r.ok });
        return;
      }

      case 'live_event_save': {
        const ev = {
          active: Boolean(body.active),
          title: cleanText(body.title, 80) || 'Event Spesial Akhir Pekan',
          rentMult: Math.max(1, Math.min(3, Number(body.rentMult) || 1)),
          xpMult: Math.max(1, Math.min(5, Number(body.xpMult) || 1)),
          buildDiscountPct: Math.max(0, Math.min(50, Math.round(Number(body.buildDiscountPct) || 0))),
          expiresAt: body.expiresAt ? new Date(String(body.expiresAt)).toISOString() : null,
        };
        const r = await db.insert('live_config', { key: 'global_event', value: ev, updated_at: new Date().toISOString() }, { upsert: 'key' });
        if (!r.ok) {
          res.status(503).json({ ok: false, error: 'Tabel live_config belum dibuat di Supabase. Buka tab Sistem → Salin SQL.' });
          return;
        }
        await logAdmin(db, 'live_event', ev.title, `active=${ev.active} rent=x${ev.rentMult} xp=x${ev.xpMult} disc=${ev.buildDiscountPct}%`);
        res.status(200).json({ ok: true, event: ev });
        return;
      }

      case 'audit_logs': {
        const r = await db.select('admin_logs', 'select=*&order=created_at.desc&limit=150');
        res.status(200).json({ ok: true, items: r.rows, missing: !r.ok });
        return;
      }

      default:
        res.status(404).json({ ok: false, error: `Aksi tidak dikenal: ${action}` });
    }
  } catch (e) {
    res.status(500).json({ ok: false, error: e instanceof Error ? e.message : 'Galat server' });
  }
}
