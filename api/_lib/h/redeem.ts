import { Rest, cleanText, maintenanceState, rateHit, readEnv } from '../adminCore.js';

interface ApiReq { method?: string; headers?: Record<string, string | string[] | undefined>; body?: unknown }
interface ApiRes { status(code: number): ApiRes; json(body: unknown): void }

interface CodeRow {
  code: string;
  cash: number;
  xp: number;
  diamonds?: number;
  bless: boolean;
  max_uses: number;
  used_count: number;
  note: string;
  active: boolean;
  expires_at: string | null;
}

/** Klaim kode redeem/voucher promo dari pemain yang sudah masuk. */
export default async function handler(req: ApiReq, res: ApiRes): Promise<void> {
  if (req.method !== 'POST') { res.status(405).json({ ok: false, error: 'Method tidak diizinkan' }); return; }
  const env = readEnv();
  if (!env.url || !env.key) { res.status(503).json({ ok: false, error: 'Server online belum dikonfigurasi.' }); return; }
  const maint = await maintenanceState(env.url, env.key);
  if (maint.on) { res.status(503).json({ ok: false, error: maint.message || 'Server sedang dalam pemeliharaan.', maintenance: true }); return; }

  const auth = String(req.headers?.authorization ?? req.headers?.Authorization ?? '');
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token) { res.status(401).json({ ok: false, error: 'Silakan masuk akun terlebih dahulu.' }); return; }

  const b = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const code = cleanText(b.code, 24).toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (code.length < 3) { res.status(400).json({ ok: false, error: 'Kode voucher tidak valid.' }); return; }

  try {
    const ur = await fetch(`${env.url}/auth/v1/user`, { headers: { apikey: env.key, Authorization: `Bearer ${token}` } });
    if (!ur.ok) { res.status(401).json({ ok: false, error: 'Sesi login berakhir. Silakan muat ulang.' }); return; }
    const user = (await ur.json()) as { id?: string };
    if (!user.id) { res.status(401).json({ ok: false, error: 'Akun tidak ditemukan.' }); return; }

    if (!(await rateHit(env.url, env.key, `redeem:${user.id}`, 60, 8))) { res.status(429).json({ ok: false, error: 'Terlalu sering mencoba. Tunggu semenit lalu coba lagi.' }); return; }

    const db = new Rest(env);
    const found = await db.select<CodeRow>('redeem_codes', `select=*&code=eq.${encodeURIComponent(code)}&limit=1`);
    if (!found.ok) { res.status(503).json({ ok: false, error: 'Sistem kode redeem belum diaktifkan di database.' }); return; }
    const row = found.rows[0];
    if (!row || !row.active) { res.status(404).json({ ok: false, error: 'Kode tidak ditemukan atau sudah tidak aktif.' }); return; }
    if (row.expires_at && Date.parse(row.expires_at) <= Date.now()) {
      res.status(410).json({ ok: false, error: 'Kode voucher sudah kedaluwarsa.' });
      return;
    }
    if (row.used_count >= row.max_uses) {
      res.status(410).json({ ok: false, error: 'Kuota klaim kode ini sudah habis.' });
      return;
    }

    // Cegah klaim ganda dengan pemeriksaan eksplisit, lalu primary key (code, user_id) sebagai pengaman terakhir.
    const prior = await db.select('redeem_claims', `select=code&code=eq.${encodeURIComponent(row.code)}&user_id=eq.${encodeURIComponent(user.id)}&limit=1`);
    if (!prior.ok) { res.status(503).json({ ok: false, error: 'Sistem kode redeem belum diaktifkan di database.' }); return; }
    if (prior.rows.length > 0) { res.status(409).json({ ok: false, error: 'Kamu sudah pernah menukarkan kode ini.' }); return; }
    const claim = await db.insert('redeem_claims', { code: row.code, user_id: user.id });
    if (!claim.ok) {
      res.status(409).json({ ok: false, error: 'Kamu sudah pernah menukarkan kode ini.' });
      return;
    }
    // Kuota atomik: naikkan used_count hanya jika nilainya belum berubah (dan masih di bawah batas); ulangi bila berebut.
    let used = row.used_count;
    let reserved = false;
    for (let i = 0; i < 5 && used < row.max_uses; i++) {
      const up = await db.update('redeem_codes', `code=eq.${encodeURIComponent(row.code)}&used_count=eq.${used}`, { used_count: used + 1 }, { returning: true });
      if (up.ok && (up.rows?.length ?? 0) > 0) { reserved = true; break; }
      const cur = await db.select<CodeRow>('redeem_codes', `select=*&code=eq.${encodeURIComponent(row.code)}&limit=1`);
      used = cur.rows[0]?.used_count ?? row.max_uses;
    }
    if (!reserved) {
      await db.remove('redeem_claims', `code=eq.${encodeURIComponent(row.code)}&user_id=eq.${encodeURIComponent(user.id)}`);
      res.status(410).json({ ok: false, error: 'Kuota klaim kode ini sudah habis.' });
      return;
    }

    res.status(200).json({
      ok: true,
      reward: {
        code: row.code,
        cash: Number(row.cash) || 0,
        xp: Number(row.xp) || 0,
        diamonds: Number(row.diamonds) || 0,
        bless: Boolean(row.bless),
        note: row.note || '',
      },
    });
  } catch {
    res.status(500).json({ ok: false, error: 'Gagal memproses kode voucher.' });
  }
}
