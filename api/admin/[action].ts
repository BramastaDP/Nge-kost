import { Rest, cleanText, rateHit, dailySeries, isAdminRequest, readEnv, summarizeSaves, wibDay, type SaveRow } from '../_lib/adminCore.js';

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
  // Batas total permintaan per IP (tahan lintas instance bila fungsi SQL rate_hit sudah dibuat).
  if (env.url && env.key && !(await rateHit(env.url, env.key, `admall:${ip}`, 60, 120))) { res.status(429).json({ ok: false, error: 'Terlalu banyak permintaan. Tunggu sebentar.' }); return; }
  const f = fails.get(ip);
  if (f && now - f.t < WINDOW && f.n >= 10) { res.status(429).json({ ok: false, error: 'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.' }); return; }
  if (!isAdminRequest(req.headers, env.adminToken)) {
    fails.set(ip, { n: f && now - f.t < WINDOW ? f.n + 1 : 1, t: f && now - f.t < WINDOW ? f.t : now });
    if (env.url && env.key && !(await rateHit(env.url, env.key, `admfail:${ip}`, 600, 10))) {
      res.status(429).json({ ok: false, error: 'Terlalu banyak percobaan gagal. Coba lagi 10 menit lagi.' });
      return;
    }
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
          'player_meta', 'rate_limits', 'game_events', 'push_subscriptions', 'saweria_donations',
        ];
        const pairs = await Promise.all(tables.map(async (t) => [t, await db.count(t)] as const));
        const counts: Record<string, number> = Object.fromEntries(pairs);
        res.status(200).json({ ok: true, supabase: true, tables: counts, missing: tables.filter((t) => counts[t] === -1) });
        return;
      }

      case 'stats': {
        const nowIso = (ms: number): string => new Date(ms).toISOString();
        const [total, online2, online15, saves, entries, reportsOpen, annActive, maintActive, banned, saweriaUnmatched, pushSubs] = await Promise.all([
          db.count('profiles'),
          db.count('presence', `last_seen=gte.${nowIso(now - 2 * 60_000)}`),
          db.count('presence', `last_seen=gte.${nowIso(now - 15 * 60_000)}`),
          db.count('cloud_saves'),
          db.count('leaderboard_entries'),
          db.count('reports', 'status=eq.open'),
          db.count('announcements', 'active=eq.true'),
          db.count('announcements', 'kind=eq.maintenance&active=eq.true'),
          db.count('bans'),
          db.count('saweria_donations', 'status=eq.unmatched'),
          db.count('push_subscriptions'),
        ]);
        const today = wibDay(now);
        const [dauRows, newRows, saveRows, top, byVersion, sawRows] = await Promise.all([
          db.select<{ day: string }>('activity_days', `select=day&day=gte.${wibDay(now - 29 * 86_400_000)}&limit=20000`),
          db.select<{ created_at: string }>('profiles', `select=created_at&created_at=gte.${nowIso(now - 29 * 86_400_000)}&limit=20000`),
          db.select<SaveRow>('cloud_saves', 'select=elapsed_days,net_worth,city_id&slot=eq.auto&limit=20000'),
          db.select('leaderboard_entries', 'select=user_id,username,kost_name,score,elapsed_days,verified,city_id&category=eq.net_worth&order=score.desc&limit=10'),
          db.select<{ client_version: string }>('presence', `select=client_version&last_seen=gte.${nowIso(now - 7 * 86_400_000)}&limit=20000`),
          db.select<{ amount_raw: number; diamonds: number; status: string }>('saweria_donations', 'select=amount_raw,diamonds,status&status=neq.test&limit=5000'),
        ]);
        const dayCounts = dailySeries(dauRows.rows.map((r) => r.day), 30, now);
        const sum = (days: number): number => dauRows.rows.filter((r) => r.day >= wibDay(now - (days - 1) * 86_400_000)).length;
        const versions: Record<string, number> = {};
        for (const r of byVersion.rows) versions[r.client_version || '?'] = (versions[r.client_version || '?'] ?? 0) + 1;
        const saweriaTotalRp = sawRows.ok ? sawRows.rows.reduce((a, x) => a + (Number(x.amount_raw) || 0), 0) : 0;
        const saweriaTotalDiamonds = sawRows.ok ? sawRows.rows.filter((x) => x.status === 'delivered').reduce((a, x) => a + (Number(x.diamonds) || 0), 0) : 0;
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
          saweria: { totalRp: saweriaTotalRp, totalDiamonds: saweriaTotalDiamonds, unmatched: Math.max(0, saweriaUnmatched) },
          pushSubscribers: Math.max(0, pushSubs),
          moderation: { reportsOpen, announcementsActive: annActive, maintenanceActive: maintActive > 0, banned },
        });
        return;
      }

      case 'players': {
        const search = cleanText(q1(req.query?.q), 40).replace(/[%*,()]/g, '');
        const page = Math.max(0, Number(q1(req.query?.page)) || 0);
        const sort = q1(req.query?.sort) || 'newest';
        type ProfRow = { id: string; username: string; title: string; city_id: string; created_at: string };
        let profRows: ProfRow[] = [];

        if (search) {
          const enc = encodeURIComponent(search);
          const [byName, byKost] = await Promise.all([
            db.select<ProfRow>('profiles', `select=id,username,title,city_id,created_at&username=ilike.*${enc}*&order=created_at.desc&limit=30&offset=${page * 30}`),
            db.select<{ user_id: string }>('cloud_saves', `select=user_id&slot=eq.auto&kost_name=ilike.*${enc}*&limit=30`),
          ]);
          const seen = new Set(byName.rows.map((r) => r.id));
          const extraIds = byKost.rows.map((r) => r.user_id).filter((uid) => !seen.has(uid));
          profRows = [...byName.rows];
          if (extraIds.length > 0 && page === 0) {
            const extra = await db.select<ProfRow>('profiles', `select=id,username,title,city_id,created_at&id=in.(${extraIds.join(',')})`);
            profRows.push(...extra.rows);
          }
        } else if (sort === 'wealth') {
          const topSaves = await db.select<{ user_id: string }>('cloud_saves', `select=user_id&slot=eq.auto&order=net_worth.desc&limit=30&offset=${page * 30}`);
          const orderedIds = topSaves.rows.map((x) => x.user_id);
          if (orderedIds.length) {
            const pr = await db.select<ProfRow>('profiles', `select=id,username,title,city_id,created_at&id=in.(${orderedIds.join(',')})`);
            const pm0 = new Map(pr.rows.map((r) => [r.id, r]));
            profRows = orderedIds.map((uid) => pm0.get(uid)).filter((x): x is ProfRow => !!x);
          }
        } else if (sort === 'online') {
          const topPres = await db.select<{ user_id: string }>('presence', `select=user_id&order=last_seen.desc&limit=30&offset=${page * 30}`);
          const orderedIds = topPres.rows.map((x) => x.user_id);
          if (orderedIds.length) {
            const pr = await db.select<ProfRow>('profiles', `select=id,username,title,city_id,created_at&id=in.(${orderedIds.join(',')})`);
            const pm0 = new Map(pr.rows.map((r) => [r.id, r]));
            profRows = orderedIds.map((uid) => pm0.get(uid)).filter((x): x is ProfRow => !!x);
          }
        } else {
          const profiles = await db.select<ProfRow>('profiles', `select=id,username,title,city_id,created_at&order=created_at.desc&limit=30&offset=${page * 30}`);
          profRows = profiles.rows;
        }

        const ids = profRows.map((p) => p.id);
        const inList = ids.length ? `in.(${ids.join(',')})` : 'in.()';
        const [pres, saves, bans] = ids.length ? await Promise.all([
          db.select<{ user_id: string; last_seen: string; game_day: number; client_version: string }>('presence', `select=user_id,last_seen,game_day,client_version&user_id=${inList}`),
          db.select<{ user_id: string; kost_name: string; elapsed_days: number; net_worth: number }>('cloud_saves', `select=user_id,kost_name,elapsed_days,net_worth&slot=eq.auto&user_id=${inList}`),
          db.select<{ user_id: string }>('bans', `select=user_id&user_id=${inList}`),
        ]) : [{ rows: [] }, { rows: [] }, { rows: [] }];
        const pm = new Map(pres.rows.map((r) => [r.user_id, r])), sm = new Map(saves.rows.map((r) => [r.user_id, r])), bm = new Set(bans.rows.map((r) => r.user_id));
        res.status(200).json({
          ok: true,
          page,
          sort,
          players: profRows.map((p) => ({ ...p, lastSeen: pm.get(p.id)?.last_seen ?? null, gameDay: pm.get(p.id)?.game_day ?? null, version: pm.get(p.id)?.client_version ?? '', save: sm.get(p.id) ?? null, banned: bm.has(p.id) })),
        });
        return;
      }

      case 'player': {
        const id = uuid(q1(req.query?.id));
        if (!id) { res.status(400).json({ ok: false, error: 'id tidak valid' }); return; }
        const [prof, pres, saves, autoSave, entries, ban, pendingGifts, saweriaHistory, au] = await Promise.all([
          db.select('profiles', `select=*&id=eq.${id}`),
          db.select('presence', `select=*&user_id=eq.${id}`),
          db.select('cloud_saves', `select=slot,kost_name,city_id,game_date,elapsed_days,net_worth,save_version,updated_at&user_id=eq.${id}`),
          db.select<CloudSaveFullRow>('cloud_saves', `select=id,slot,kost_name,net_worth,state_json&user_id=eq.${id}&slot=eq.auto&limit=1`),
          db.select('leaderboard_entries', `select=id,category,scope_key,score,elapsed_days,level,verified,updated_at&user_id=eq.${id}`),
          db.select('bans', `select=*&user_id=eq.${id}`),
          db.select('admin_gifts', `select=id,cash,xp,diamonds,bless,clear_loans,message,created_at&user_id=eq.${id}&claimed_at=is.null&order=created_at.desc&limit=20`),
          db.select('saweria_donations', `select=id,donator_name,amount_raw,diamonds,status,created_at&matched_user_id=eq.${id}&order=created_at.desc&limit=10`),
          db.authAdmin(`users/${id}`),
        ]);
        const st = autoSave.rows[0]?.state_json?.state;
        const prop0 = Array.isArray(st?.properties) ? st.properties[0] : null;
        const tenantsMap = (st?.tenants && typeof st.tenants === 'object') ? st.tenants as Record<string, any> : {};
        const loansList = Array.isArray(st?.loans) ? st.loans : [];
        const totalDebt = loansList.reduce((a: number, l: any) => a + (Number(l?.remaining) || 0), 0);
        const exclusivePerks: string[] = [];
        if (st?.decor?.supporterBadge) exclusivePerks.push('👑 Lencana Sultan');
        if (st?.decor?.goldenFrame) exclusivePerks.push('🌟 Bingkai Emas');
        if (st?.world?.autoScreen) exclusivePerks.push('🕶️ Auto-Screen');
        if (st?.world?.smartAssist) exclusivePerks.push('🤖 Asisten Pintar');
        if (st?.decor?.presetsUnlocked) exclusivePerks.push('🎨 Preset Tema');
        if (Number(st?.world?.extraBuilderSlots) > 0) exclusivePerks.push(`👷 +${Number(st?.world?.extraBuilderSlots)} Slot Tukang`);
        const autoSummary = st ? {
          cash: Number(st.finance?.cash) || 0,
          diamonds: Math.round((Number(st.diamonds) || 0) * 10) / 10,
          xp: Number(st.progress?.xp) || 0,
          level: levelOfXp(Number(st.progress?.xp) || 0),
          reputation: Number(st.reputation) || 0,
          kostName: String(prop0?.name ?? autoSave.rows[0]?.kost_name ?? ''),
          rooms: Array.isArray(prop0?.rooms) ? prop0.rooms.length : 0,
          totalDebt,
          exclusivePerks,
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
          branches: (Array.isArray(st.branches) ? st.branches : []).map((b: any) => ({ cityId: b.cityId, level: Number(b.level) || 0, manager: !!b.manager, paid: Number(b.paid) || 0, lastIncome: Number(b.lastIncome) || 0 })),
          warung: (Number(st.warung?.level) > 0 || st.warung?.built) ? { level: st.warung.level ?? 1, stock: Math.round(Number(st.warung.stock) || 0) } : null,
          staffCount: Array.isArray(st.staff) ? st.staff.length : 0,
          supplies: st.supplies ?? null,
        } : null;
        const u = (au.data ?? {}) as { email?: string; created_at?: string; last_sign_in_at?: string; app_metadata?: { provider?: string } };
        res.status(200).json({ ok: true, profile: prof.rows[0] ?? null, presence: pres.rows[0] ?? null, saves: saves.rows, autoSummary, kostDetail, pendingGifts: pendingGifts.ok ? pendingGifts.rows : [], saweriaHistory: saweriaHistory.ok ? saweriaHistory.rows : [], entries: entries.rows, ban: ban.rows[0] ?? null, auth: { email: u.email ?? null, createdAt: u.created_at ?? null, lastSignIn: u.last_sign_in_at ?? null, provider: u.app_metadata?.provider ?? null } });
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
        if (r.ok) await logAdmin(db, 'delete_entry', id || userId, id ? 'Hapus 1 entri peringkat' : 'Hapus semua entri peringkat user');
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
        const r = await db.select('leaderboard_entries', `select=id,user_id,username,kost_name,city_id,score,elapsed_days,level,verified,updated_at&category=eq.net_worth&order=score.desc&limit=100`);
        res.status(200).json({ ok: true, entries: r.rows });
        return;
      }

      case 'announcements': {
        const r = await db.select('announcements', 'select=*&order=created_at.desc&limit=50');
        res.status(200).json({ ok: true, items: r.rows, missing: !r.ok });
        return;
      }

      case 'announce_save': {
        const id = uuid(body.id);
        if (id && body.toggleOnly) {
          const active = Boolean(body.active);
          const r = await db.update('announcements', `id=eq.${id}`, { active });
          if (r.ok) await logAdmin(db, 'announce_toggle', id, `active=${active}`);
          res.status(r.ok ? 200 : 500).json({ ok: r.ok, error: r.error });
          return;
        }
        const message = cleanText(body.message, 400);
        // Jenis "maintenance" hanya lewat sakelar maintenance_toggle (karena memblokir game); di sini jadi peringatan biasa.
        const kind = body.kind === 'warn' || body.kind === 'maintenance' ? 'warn' : 'info';
        if (!message) { res.status(400).json({ ok: false, error: 'Pesan wajib diisi.' }); return; }
        const row: Record<string, unknown> = { kind, message, active: body.active !== false };
        if (body.expiresAt !== undefined) {
          row.expires_at = body.expiresAt ? new Date(String(body.expiresAt)).toISOString() : null;
        }
        const r = id ? await db.update('announcements', `id=eq.${id}`, row) : await db.insert('announcements', { ...row, expires_at: row.expires_at ?? null });
        if (r.ok) await logAdmin(db, 'announce_save', id || kind, message.slice(0, 100));
        res.status(r.ok ? 200 : 500).json({ ok: r.ok, error: r.error });
        return;
      }

      case 'announce_delete': {
        const id = uuid(body.id);
        if (!id) { res.status(400).json({ ok: false, error: 'id tidak valid' }); return; }
        const r = await db.remove('announcements', `id=eq.${id}`);
        if (r.ok) await logAdmin(db, 'announce_delete', id, 'Pengumuman dihapus');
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
        const nextStatus = body.status === 'open' ? 'open' : 'resolved';
        const r = await db.update('reports', `id=eq.${id}`, { status: nextStatus });
        if (r.ok) await logAdmin(db, 'report_resolve', id, `status=${nextStatus}`);
        res.status(r.ok ? 200 : 500).json({ ok: r.ok, error: r.error });
        return;
      }

      case 'report_delete': {
        const id = uuid(body.id);
        if (!id) { res.status(400).json({ ok: false, error: 'id tidak valid' }); return; }
        const r = await db.remove('reports', `id=eq.${id}`);
        if (r.ok) await logAdmin(db, 'report_delete', id, 'Laporan dihapus');
        res.status(r.ok ? 200 : 500).json({ ok: r.ok, error: r.error });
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
        await logAdmin(db, 'player_rename', id, `username=${username}${title ? ` title=${title}` : ''}`);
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
        if (a.ok) await logAdmin(db, 'player_reset_password', id, 'Kata sandi diatur ulang oleh admin');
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
        const xpDelta = typeof body.xp === 'number' && Number.isFinite(body.xp) ? Math.max(0, Math.min(50_000, Math.round(body.xp))) : 0;
        const diaDelta = typeof body.diamonds === 'number' && Number.isFinite(body.diamonds) ? Math.max(0, Math.min(100_000, Math.round(body.diamonds))) : 0;
        const bless = Boolean(body.bless);
        const msg = cleanText(body.message, 500);
        if (cashDelta <= 0 && xpDelta <= 0 && diaDelta <= 0 && !bless && !msg) {
          res.status(400).json({ ok: false, error: 'Isi bonus kas, berlian, XP, berkah, atau pesan untuk dikirim.' });
          return;
        }
        const ids = await allProfileIds(db);
        let updated = 0, failed = 0;
        for (let i = 0; i < ids.length; i += 100) {
          const chunk = ids.slice(i, i + 100);
          const rows = chunk.map((uid) => ({ user_id: uid, cash: cashDelta, xp: xpDelta, ...(diaDelta > 0 ? { diamonds: diaDelta } : {}), bless, clear_loans: false, message: msg }));
          const ins = await db.insert('admin_gifts', rows);
          if (ins.ok) updated += chunk.length;
          else failed += chunk.length;
        }
        if (updated === 0 && ids.length > 0) {
          res.status(503).json({ ok: false, error: 'Tabel admin_gifts belum dibuat di Supabase. Buka tab Sistem → Salin SQL.' });
          return;
        }
        await logAdmin(db, 'airdrop_all', 'ALL', `gifts=${updated}/${ids.length} cash=${cashDelta} dia=${diaDelta} xp=${xpDelta} bless=${bless}`);
        res.status(200).json({ ok: true, updated, failed, total: ids.length });
        return;
      }

      case 'leaderboard_verify': {
        const id = uuid(body.id);
        if (!id) { res.status(400).json({ ok: false, error: 'id tidak valid' }); return; }
        const verified = Boolean(body.verified);
        const r = await db.update('leaderboard_entries', `id=eq.${id}`, { verified });
        if (r.ok) await logAdmin(db, 'leaderboard_verify', id, `verified=${verified}`);
        res.status(r.ok ? 200 : 500).json({ ok: r.ok, error: r.error });
        return;
      }

      case 'leaderboard_dedupe': {
        const sel = await db.select<{ id: string; user_id: string; score: number }>('leaderboard_entries', 'select=id,user_id,score&category=eq.net_worth&order=score.desc&limit=5000');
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
        await logAdmin(db, 'leaderboard_dedupe', 'net_worth', `removed=${removed} scanned=${sel.rows.length}`);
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
          : 'category=eq.net_worth';
        const r = await db.remove('leaderboard_entries', filter);
        if (r.ok) await logAdmin(db, 'leaderboard_reset', cat, 'Papan peringkat direset');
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
        const diamonds = typeof body.diamonds === 'number' && Number.isFinite(body.diamonds) ? Math.max(0, Math.min(100_000, Math.round(body.diamonds))) : 0;
        const bless = Boolean(body.bless);
        const clearLoans = Boolean(body.clearLoans);
        const message = cleanText(body.message, 500);
        if (cash === 0 && xp === 0 && diamonds === 0 && !bless && !clearLoans && !message) {
          res.status(400).json({ ok: false, error: 'Pilih minimal satu hadiah atau pesan.' });
          return;
        }
        const giftRow = (pid: string) => ({ user_id: pid, cash, xp, ...(diamonds > 0 ? { diamonds } : {}), bless, clear_loans: clearLoans, message });
        if (targetAll) {
          const ids = await allProfileIds(db);
          let sent = 0;
          for (let i = 0; i < ids.length; i += 100) {
            const chunk = ids.slice(i, i + 100);
            const ins = await db.insert('admin_gifts', chunk.map(giftRow));
            if (ins.ok) sent += chunk.length;
          }
          await logAdmin(db, 'gift_all', 'ALL', `sent=${sent} cash=${cash} xp=${xp} diamonds=${diamonds} bless=${bless} clearLoans=${clearLoans}`);
          res.status(200).json({ ok: true, sent, total: ids.length });
          return;
        }
        const ins = await db.insert('admin_gifts', giftRow(uid));
        if (!ins.ok) {
          res.status(503).json({ ok: false, error: 'Tabel/kolom admin_gifts belum diperbarui di Supabase. Jalankan ulang setup.sql.' });
          return;
        }
        await logAdmin(db, 'gift_send', uid, `cash=${cash} xp=${xp} diamonds=${diamonds} bless=${bless} clearLoans=${clearLoans} msg=${message.slice(0, 80)}`);
        res.status(200).json({ ok: true, sent: 1 });
        return;
      }

      case 'gift_cancel': {
        const giftId = uuid(body.id);
        if (!giftId) { res.status(400).json({ ok: false, error: 'id hadiah tidak valid' }); return; }
        const r = await db.remove('admin_gifts', `id=eq.${giftId}&claimed_at=is.null`);
        if (r.ok) await logAdmin(db, 'gift_cancel', giftId, 'Hadiah tertunda dibatalkan');
        res.status(r.ok ? 200 : 500).json({ ok: r.ok, error: r.error });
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
        const diamonds = Math.max(0, Math.min(100_000, Math.round(Number(body.diamonds) || 0)));
        const bless = Boolean(body.bless);
        const maxUses = Math.max(1, Math.min(100_000, Math.round(Number(body.maxUses) || 100)));
        const note = cleanText(body.note, 200);
        const expiresAt = body.expiresAt ? new Date(String(body.expiresAt)).toISOString() : null;
        if (cash === 0 && xp === 0 && diamonds === 0 && !bless) {
          res.status(400).json({ ok: false, error: 'Isi minimal satu hadiah (Kas, XP, Berlian, atau Berkah).' });
          return;
        }
        const ins = await db.insert('redeem_codes', {
          code, cash, xp, ...(diamonds > 0 ? { diamonds } : {}), bless, max_uses: maxUses, note, active: true, expires_at: expiresAt,
        }, { upsert: 'code' });
        if (!ins.ok) {
          res.status(503).json({ ok: false, error: 'Tabel/kolom redeem_codes belum diperbarui di Supabase. Jalankan ulang setup.sql.' });
          return;
        }
        await logAdmin(db, 'redeem_save', code, `cash=${cash} xp=${xp} diamonds=${diamonds} bless=${bless} maxUses=${maxUses}`);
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

      case 'saweria_list': {
        const r = await db.select<{
          id: string; donator_name: string; donator_email: string; amount_raw: number; cut: number;
          message: string; diamonds: number; matched_user_id: string | null; matched_username: string;
          status: string; created_at: string;
        }>('saweria_donations', 'select=*&order=created_at.desc&limit=100');
        const configured = Boolean((process.env.SAWERIA_STREAM_KEY || '').trim());
        const saweriaUrl = (process.env.SAWERIA_URL || 'https://saweria.co/BramBakwan').trim();
        res.status(200).json({ ok: true, items: r.rows, missing: !r.ok, configured, saweriaUrl });
        return;
      }

      case 'saweria_assign': {
        const txId = cleanText(body.id, 80);
        const username = cleanText(body.username, 40).replace(/^@+/, '');
        if (!txId || !username) { res.status(400).json({ ok: false, error: 'ID transaksi dan username wajib diisi.' }); return; }
        const tx = await db.select<{ id: string; status: string; amount_raw: number; diamonds: number }>('saweria_donations', `select=id,status,amount_raw,diamonds&id=eq.${encodeURIComponent(txId)}&limit=1`);
        const row = tx.rows[0];
        if (!row) { res.status(404).json({ ok: false, error: 'Transaksi Saweria tidak ditemukan.' }); return; }
        if (row.status === 'delivered') { res.status(409).json({ ok: false, error: 'Berlian untuk transaksi ini sudah dikirim.' }); return; }
        const prof = await db.select<{ id: string; username: string }>('profiles', `select=id,username&username=ilike.${encodeURIComponent(username)}&limit=1`);
        const user = prof.rows[0];
        if (!user) { res.status(404).json({ ok: false, error: `Username "${username}" tidak ditemukan.` }); return; }
        const diamonds = Math.max(1, Math.round(Number(body.diamonds) || Number(row.diamonds) || 0));
        const gift = await db.insert('admin_gifts', {
          user_id: user.id,
          cash: 0,
          xp: 0,
          diamonds,
          bless: false,
          clear_loans: false,
          message: `💎 Apresiasi Saweria (Rp ${Number(row.amount_raw).toLocaleString('id-ID')}) telah disalurkan admin: +${diamonds} Berlian!`,
        });
        if (!gift.ok) { res.status(500).json({ ok: false, error: 'Gagal mengirim hadiah berlian ke admin_gifts.' }); return; }
        const giftId = Array.isArray(gift.rows) && gift.rows[0] ? String((gift.rows[0] as { id?: string }).id ?? '') : null;
        await db.update('saweria_donations', `id=eq.${encodeURIComponent(txId)}`, {
          matched_user_id: user.id,
          matched_username: user.username,
          diamonds,
          status: 'delivered',
          gift_id: giftId,
        });
        await logAdmin(db, 'saweria_assign', user.id, `tx=${txId} user=${user.username} diamonds=${diamonds}`);
        res.status(200).json({ ok: true, username: user.username, diamonds });
        return;
      }

      case 'saweria_clear_tests': {
        const r = await db.remove('saweria_donations', 'status=eq.test');
        if (r.ok) await logAdmin(db, 'saweria_clear_tests', 'saweria_donations', 'Log test webhook dibersihkan');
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

      case 'analytics': {
        const days = Math.max(1, Math.min(60, Number(q1(req.query?.days)) || 14));
        const since = new Date(Date.now() - days * 86_400_000).toISOString();
        const [lbTotal, lbVerified] = await Promise.all([db.count('leaderboard_entries'), db.count('leaderboard_entries', 'verified=eq.true')]);
        const [ev, total] = await Promise.all([
          db.select<{ name: string; user_id: string | null; props: Record<string, unknown>; day: number; version: string; created_at: string }>('game_events', `select=name,user_id,props,day,version,created_at&created_at=gte.${since}&order=created_at.desc&limit=20000`),
          db.count('profiles'),
        ]);
        if (!ev.ok) { res.status(200).json({ ok: true, missing: true, days, accounts: total, byName: [], funnel: [], sheets: [], errors: [] }); return; }
        const byName = new Map<string, { count: number; users: Set<string> }>();
        const sheets = new Map<string, number>();
        const errs = new Map<string, { msg: string; where: string; count: number; last: string; version: string }>();
        for (const e of ev.rows) {
          const b = byName.get(e.name) ?? { count: 0, users: new Set<string>() };
          b.count++;
          if (e.user_id) b.users.add(e.user_id);
          byName.set(e.name, b);
          if (e.name === 'sheet_open') { const k = String(e.props?.s ?? '?'); sheets.set(k, (sheets.get(k) ?? 0) + 1); }
          if (e.name === 'client_error') {
            const msg = String(e.props?.msg ?? ''), where = String(e.props?.where ?? '');
            const k = `${msg}|${where}`;
            const cur = errs.get(k);
            if (cur) cur.count++; else errs.set(k, { msg, where, count: 1, last: e.created_at, version: e.version });
          }
        }
        const order = ['tutorial_done', 'first_rent', 'day_7', 'day_30', 'day_100', 'day_365', 'branch_open', 'pondok_accept'];
        res.status(200).json({
          ok: true,
          days,
          accounts: total,
          verify: { total: Math.max(0, lbTotal), verified: Math.max(0, lbVerified) },
          events: ev.rows.length,
          byName: [...byName.entries()].map(([name, v]) => ({ name, count: v.count, users: v.users.size })).sort((a, b) => b.count - a.count),
          funnel: order.map((name) => ({ name, users: byName.get(name)?.users.size ?? 0 })),
          sheets: [...sheets.entries()].map(([s, count]) => ({ s, count })).sort((a, b) => b.count - a.count).slice(0, 15),
          errors: [...errs.values()].sort((a, b) => b.count - a.count).slice(0, 20),
        });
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
