import { timingSafeEqual } from 'node:crypto';

/** Lapisan tipis ke REST Supabase (service_role) untuk fungsi admin. Hanya dipakai di server. */
export interface Env { url: string; key: string; adminToken: string }

export function readEnv(): Env {
  return {
    url: (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/$/, ''),
    key: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
    adminToken: process.env.ADMIN_TOKEN || '',
  };
}

/** Bandingkan dua teks dalam waktu tetap supaya token admin tak bocor lewat selisih waktu. */
export function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a), y = Buffer.from(b);
  if (x.length !== y.length) return false;
  return timingSafeEqual(x, y);
}

/** Token admin dari header `Authorization: Bearer …` atau `x-admin-token`; valid hanya bila ADMIN_TOKEN diset (≥ 16 karakter). */
export function isAdminRequest(headers: Record<string, string | string[] | undefined> | undefined, adminToken: string): boolean {
  if (adminToken.length < 16) return false;
  const h = headers ?? {};
  const auth = String(h['authorization'] ?? h['Authorization'] ?? '');
  const given = (auth.startsWith('Bearer ') ? auth.slice(7) : String(h['x-admin-token'] ?? '')).trim();
  return given.length > 0 && safeEqual(given, adminToken);
}

export class Rest {
  constructor(private readonly env: Env) {}

  private headers(extra: Record<string, string> = {}): Record<string, string> {
    return { apikey: this.env.key, Authorization: `Bearer ${this.env.key}`, 'Content-Type': 'application/json', ...extra };
  }

  /** SELECT; `query` memakai sintaks PostgREST (mis. `select=*&order=created_at.desc&limit=20`). */
  async select<T = Record<string, unknown>>(table: string, query = ''): Promise<{ ok: boolean; rows: T[]; error?: string }> {
    const r = await fetch(`${this.env.url}/rest/v1/${table}?${query}`, { headers: this.headers() });
    if (!r.ok) return { ok: false, rows: [], error: await r.text().catch(() => String(r.status)) };
    return { ok: true, rows: (await r.json()) as T[] };
  }

  /** Jumlah baris (dengan filter PostgREST). -1 bila tabel belum ada. */
  async count(table: string, filter = ''): Promise<number> {
    const r = await fetch(`${this.env.url}/rest/v1/${table}?select=*${filter ? `&${filter}` : ''}`, { headers: this.headers({ Prefer: 'count=exact', Range: '0-0' }) });
    if (!r.ok) return -1;
    const m = /\/(\d+|\*)$/.exec(r.headers.get('content-range') ?? '');
    return m && m[1] !== '*' ? Number(m[1]) : 0;
  }

  async insert(table: string, row: Record<string, unknown> | Record<string, unknown>[], opts: { upsert?: string } = {}): Promise<{ ok: boolean; rows: Record<string, unknown>[]; error?: string }> {
    const q = opts.upsert ? `?on_conflict=${opts.upsert}` : '';
    const r = await fetch(`${this.env.url}/rest/v1/${table}${q}`, {
      method: 'POST',
      headers: this.headers({ Prefer: `return=representation${opts.upsert ? ',resolution=merge-duplicates' : ''}` }),
      body: JSON.stringify(row),
    });
    if (!r.ok) return { ok: false, rows: [], error: await r.text().catch(() => String(r.status)) };
    const parsed = await r.json().catch(() => []);
    return { ok: true, rows: Array.isArray(parsed) ? (parsed as Record<string, unknown>[]) : [] };
  }

  async update(table: string, filter: string, patch: Record<string, unknown>, opts: { returning?: boolean } = {}): Promise<{ ok: boolean; rows?: Record<string, unknown>[]; error?: string }> {
    const extra: Record<string, string> = opts.returning ? { Prefer: 'return=representation' } : {};
    const r = await fetch(`${this.env.url}/rest/v1/${table}?${filter}`, { method: 'PATCH', headers: this.headers(extra), body: JSON.stringify(patch) });
    if (!r.ok) return { ok: false, error: await r.text().catch(() => String(r.status)) };
    if (opts.returning) return { ok: true, rows: (await r.json().catch(() => [])) as Record<string, unknown>[] };
    return { ok: true };
  }

  async remove(table: string, filter: string): Promise<{ ok: boolean; error?: string }> {
    const r = await fetch(`${this.env.url}/rest/v1/${table}?${filter}`, { method: 'DELETE', headers: this.headers() });
    return r.ok ? { ok: true } : { ok: false, error: await r.text().catch(() => String(r.status)) };
  }

  /** Admin API autentikasi Supabase (akun pengguna). */
  async authAdmin(path: string, init: { method?: string; body?: unknown } = {}): Promise<{ ok: boolean; data: unknown }> {
    const r = await fetch(`${this.env.url}/auth/v1/admin/${path}`, {
      method: init.method ?? 'GET',
      headers: this.headers(),
      ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
    });
    return { ok: r.ok, data: await r.json().catch(() => null) };
  }
}

// ---- Perhitungan murni (diuji) ----

/** Tanggal WIB (UTC+7) `YYYY-MM-DD` untuk sebuah waktu. */
export const wibDay = (ms: number): string => new Date(ms + 7 * 3600_000).toISOString().slice(0, 10);

/** Deret `days` hari terakhir (terlama dulu) berisi jumlah per hari dari daftar tanggal `YYYY-MM-DD…`. */
export function dailySeries(dates: string[], days: number, nowMs: number): { day: string; n: number }[] {
  const buckets = new Map<string, number>();
  for (let i = days - 1; i >= 0; i--) buckets.set(wibDay(nowMs - i * 86_400_000), 0);
  for (const d of dates) {
    const key = d.length > 10 ? wibDay(Date.parse(d)) : d;
    if (buckets.has(key)) buckets.set(key, (buckets.get(key) ?? 0) + 1);
  }
  return [...buckets.entries()].map(([day, n]) => ({ day, n }));
}

export function median(nums: number[]): number {
  if (nums.length === 0) return 0;
  const s = [...nums].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)]!;
}

export interface SaveRow { elapsed_days: number; net_worth: number; city_id: string }

/** Ringkasan simpanan: rata-rata/median, sebaran lama bermain, dan jumlah per kota. */
export function summarizeSaves(rows: SaveRow[]): { count: number; avgDays: number; medianDays: number; avgNetWorth: number; byCity: Record<string, number>; byAge: Record<string, number> } {
  const byCity: Record<string, number> = {};
  const byAge: Record<string, number> = { '0-30 hari': 0, '31-90 hari': 0, '91-365 hari': 0, '> 365 hari': 0 };
  for (const r of rows) {
    byCity[r.city_id] = (byCity[r.city_id] ?? 0) + 1;
    const k = r.elapsed_days <= 30 ? '0-30 hari' : r.elapsed_days <= 90 ? '31-90 hari' : r.elapsed_days <= 365 ? '91-365 hari' : '> 365 hari';
    byAge[k] = (byAge[k] ?? 0) + 1;
  }
  const n = rows.length;
  return {
    count: n,
    avgDays: n ? Math.round(rows.reduce((a, r) => a + r.elapsed_days, 0) / n) : 0,
    medianDays: median(rows.map((r) => r.elapsed_days)),
    avgNetWorth: n ? Math.round(rows.reduce((a, r) => a + Number(r.net_worth), 0) / n) : 0,
    byCity,
    byAge,
  };
}

/** Bersihkan teks bebas dari admin/pemain: batasi panjang dan buang karakter kontrol. */
export function cleanText(v: unknown, max: number): string {
  // eslint-disable-next-line no-control-regex
  return String(v ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, max);
}

// ---- Mode pemeliharaan: dibaca dari pengumuman aktif ber-jenis "maintenance" (di-cache singkat di memori instance) ----
let maintCache: { at: number; on: boolean; message: string } | null = null;
const MAINT_TTL = 5000;

export function resetMaintenanceCache(): void { maintCache = null; }

/** Apakah server sedang dalam pemeliharaan? Gagal baca (mis. tabel belum ada) dianggap tidak aktif agar game tidak terkunci keliru. */
export async function maintenanceState(url: string, key: string): Promise<{ on: boolean; message: string }> {
  const now = Date.now();
  if (maintCache && now - maintCache.at < MAINT_TTL) return maintCache;
  let on = false, message = '';
  try {
    const q = `select=kind,message&kind=eq.maintenance&active=eq.true&or=(expires_at.is.null,expires_at.gt.${new Date(now).toISOString()})&order=created_at.desc&limit=1`;
    const r = await fetch(`${url.replace(/\/$/, '')}/rest/v1/announcements?${q}`, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
    if (r.ok) {
      const rows = (await r.json()) as { kind?: string; message?: string }[];
      if (Array.isArray(rows) && rows[0]?.kind === 'maintenance') { on = true; message = String(rows[0].message ?? ''); }
    }
  } catch { /* abaikan */ }
  maintCache = { at: now, on, message };
  return maintCache;
}

// ---- Pembatas kecepatan: tahan lintas instance lewat fungsi SQL `rate_hit` (Supabase); cadangan di memori bila belum dibuat ----
const memHits = new Map<string, { n: number; t: number }>();

function memRateHit(key: string, windowSec: number, max: number): boolean {
  const now = Date.now();
  const cur = memHits.get(key);
  const fresh = !cur || now - cur.t > windowSec * 1000;
  const n = fresh ? 1 : cur.n + 1;
  memHits.set(key, { n, t: fresh ? now : cur.t });
  if (memHits.size > 5000) for (const [k, v] of memHits) if (now - v.t > windowSec * 1000) memHits.delete(k);
  return n <= max;
}

export function resetRateLimits(): void { memHits.clear(); }

/** true = boleh lanjut; false = terlalu sering. Gagal menghubungi database tidak mengunci pemain (jatuh ke pembatas memori). */
export async function rateHit(url: string, key: string, name: string, windowSec: number, max: number): Promise<boolean> {
  try {
    const r = await fetch(`${url.replace(/\/$/, '')}/rest/v1/rpc/rate_hit`, {
      method: 'POST',
      headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_key: name, p_window_seconds: windowSec, p_max: max }),
    });
    if (r.ok) {
      const v = await r.json();
      if (typeof v === 'boolean') return v;
    }
  } catch { /* jatuh ke memori */ }
  return memRateHit(name, windowSec, max);
}
