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
        const tables = ['profiles', 'cloud_saves', 'leaderboard_entries', 'presence', 'activity_days', 'announcements', 'reports', 'bans'];
        const counts: Record<string, number> = {};
        for (const t of tables) counts[t] = await db.count(t);
        res.status(200).json({ ok: true, supabase: true, tables: counts, missing: tables.filter((t) => counts[t] === -1) });
        return;
      }

      case 'stats': {
        const nowIso = (ms: number): string => new Date(ms).toISOString();
        const [total, online2, online15, saves, entries, reportsOpen, annActive, banned] = await Promise.all([
          db.count('profiles'),
          db.count('presence', `last_seen=gte.${nowIso(now - 2 * 60_000)}`),
          db.count('presence', `last_seen=gte.${nowIso(now - 15 * 60_000)}`),
          db.count('cloud_saves'),
          db.count('leaderboard_entries'),
          db.count('reports', 'status=eq.open'),
          db.count('announcements', 'active=eq.true'),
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
          moderation: { reportsOpen, announcementsActive: annActive, banned },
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
        const [prof, pres, saves, entries, ban, au] = await Promise.all([
          db.select('profiles', `select=*&id=eq.${id}`),
          db.select('presence', `select=*&user_id=eq.${id}`),
          db.select('cloud_saves', `select=slot,kost_name,city_id,game_date,elapsed_days,net_worth,save_version,updated_at&user_id=eq.${id}`),
          db.select('leaderboard_entries', `select=id,category,scope_key,score,elapsed_days,level,verified,updated_at&user_id=eq.${id}`),
          db.select('bans', `select=*&user_id=eq.${id}`),
          db.authAdmin(`users/${id}`),
        ]);
        const u = (au.data ?? {}) as { email?: string; created_at?: string; last_sign_in_at?: string; app_metadata?: { provider?: string } };
        res.status(200).json({ ok: true, profile: prof.rows[0] ?? null, presence: pres.rows[0] ?? null, saves: saves.rows, entries: entries.rows, ban: ban.rows[0] ?? null, auth: { email: u.email ?? null, createdAt: u.created_at ?? null, lastSignIn: u.last_sign_in_at ?? null, provider: u.app_metadata?.provider ?? null } });
        return;
      }

      case 'delete_saves': {
        const id = uuid(body.userId);
        if (!id) { res.status(400).json({ ok: false, error: 'userId tidak valid' }); return; }
        const r = await db.remove('cloud_saves', `user_id=eq.${id}`);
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
          res.status(200).json({ ok: true, authBlocked: a.ok });
        } else {
          await db.remove('bans', `user_id=eq.${id}`);
          const a = await db.authAdmin(`users/${id}`, { method: 'PUT', body: { ban_duration: 'none' } });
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

      default:
        res.status(404).json({ ok: false, error: `Aksi tidak dikenal: ${action}` });
    }
  } catch (e) {
    res.status(500).json({ ok: false, error: e instanceof Error ? e.message : 'Galat server' });
  }
}
