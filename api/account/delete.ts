import { Rest, cleanText, rateHit, readEnv } from '../_lib/adminCore.js';

interface ApiReq { method?: string; headers?: Record<string, string | string[] | undefined>; body?: unknown }
interface ApiRes { status(code: number): ApiRes; json(body: unknown): void }

/**
 * Hapus akun milik sendiri (hak pemain). Wajib mengetik username persis. Menghapus pengguna Auth; seluruh data
 * (profil, simpanan Cloud, peringkat, kehadiran, hadiah, klaim) ikut terhapus lewat relasi `on delete cascade`.
 */
export default async function handler(req: ApiReq, res: ApiRes): Promise<void> {
  if (req.method !== 'POST') { res.status(405).json({ ok: false, error: 'Method tidak diizinkan' }); return; }
  const env = readEnv();
  if (!env.url || !env.key) { res.status(503).json({ ok: false, error: 'Server online belum dikonfigurasi.' }); return; }
  const auth = String(req.headers?.authorization ?? req.headers?.Authorization ?? '');
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token) { res.status(401).json({ ok: false, error: 'Silakan masuk terlebih dahulu.' }); return; }
  try {
    const ur = await fetch(`${env.url}/auth/v1/user`, { headers: { apikey: env.key, Authorization: `Bearer ${token}` } });
    if (!ur.ok) { res.status(401).json({ ok: false, error: 'Sesi berakhir. Silakan masuk lagi.' }); return; }
    const user = (await ur.json()) as { id?: string };
    if (!user.id) { res.status(401).json({ ok: false, error: 'Akun tidak ditemukan.' }); return; }
    if (!(await rateHit(env.url, env.key, `delacc:${user.id}`, 3600, 3))) { res.status(429).json({ ok: false, error: 'Terlalu sering. Coba lagi nanti.' }); return; }

    const b = (req.body && typeof req.body === 'object' ? req.body : {}) as { confirm?: unknown };
    const db = new Rest(env);
    const prof = (await db.select<{ username: string }>('profiles', `select=username&id=eq.${encodeURIComponent(user.id)}`)).rows[0];
    const typed = cleanText(b.confirm, 40);
    if (!prof || typed.toLowerCase() !== prof.username.toLowerCase()) {
      res.status(400).json({ ok: false, error: 'Ketik username kamu persis untuk konfirmasi.' });
      return;
    }
    const del = await db.authAdmin(`users/${user.id}`, { method: 'DELETE' });
    if (!del.ok) { res.status(500).json({ ok: false, error: 'Gagal menghapus akun. Hubungi pengembang lewat Kotak Masukan.' }); return; }
    try { await db.insert('admin_logs', { action: 'self_delete', target: prof.username, detail: `id=${user.id}` }); } catch { /* abaikan */ }
    res.status(200).json({ ok: true });
  } catch {
    res.status(500).json({ ok: false, error: 'Gagal memproses permintaan.' });
  }
}
