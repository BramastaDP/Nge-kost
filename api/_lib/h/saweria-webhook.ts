import { createHmac, timingSafeEqual } from 'node:crypto';
import { Rest, cleanText, readEnv } from '../adminCore.js';

interface ApiReq {
  method?: string;
  headers?: Record<string, string | string[] | undefined>;
  body?: unknown;
}
interface ApiRes {
  status(code: number): ApiRes;
  json(body: unknown): void;
}

export interface SaweriaPayload {
  version?: string;
  created_at?: string;
  id?: string;
  type?: string;
  amount_raw?: number;
  cut?: number;
  donator_name?: string;
  donator_email?: string;
  donator_is_user?: boolean;
  message?: string;
}

/** Hitung jumlah 💎 apresiasi dari nominal Saweria (sinkron dengan SAWERIA_PACKAGES di src/systems/diamonds.ts). */
export function computeSaweriaDiamonds(amountRaw: number): number {
  const amt = Math.max(0, Math.floor(Number(amountRaw) || 0));
  if (amt <= 0) return 0;
  let rem = amt;
  let total = 0;
  for (const [price, gems] of [[100_000, 330], [50_000, 150], [25_000, 70], [10_000, 25], [5_000, 10]] as const) {
    if (rem >= price) {
      const n = Math.floor(rem / price);
      total += n * gems;
      rem -= n * price;
    }
  }
  if (rem > 0) total += Math.floor(rem / 500);
  return Math.max(1, total);
}

/** Verifikasi tanda tangan HMAC-SHA256 resmi Saweria (`Saweria-Callback-Signature`). */
export function verifySaweriaSignature(payload: SaweriaPayload, signature: string, streamKey: string): boolean {
  if (!signature || !streamKey) return false;
  const msg = `${payload.version ?? ''}${payload.id ?? ''}${String(payload.amount_raw ?? '')}${payload.donator_name ?? ''}${payload.donator_email ?? ''}`;
  const expected = createHmac('sha256', streamKey).update(msg, 'utf8').digest('hex');
  const a = Buffer.from(signature.trim().toLowerCase(), 'utf8');
  const b = Buffer.from(expected.toLowerCase(), 'utf8');
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Ekstrak kandidat username akun Nge-kost dari pesan Saweria (prioritas: `NK-username`, `@username`, atau kata kunci `user:`).
 * Mengembalikan daftar kandidat unik huruf kecil untuk dicocokkan ke tabel `profiles`.
 */
export function extractUsernameCandidates(message: string, donatorName = ''): string[] {
  const out: string[] = [];
  const push = (raw?: string): void => {
    const clean = (raw ?? '').trim().replace(/^[@#]+/, '').replace(/[^a-zA-Z0-9_.-]/g, '').toLowerCase();
    if (clean.length >= 2 && clean.length <= 32 && !out.includes(clean)) out.push(clean);
  };
  // 1) Pola eksplisit: NK-username / NK:username / @username / user:username
  for (const m of message.matchAll(/\bNK[-:\s]+([a-zA-Z0-9_.-]{2,32})/gi)) push(m[1]);
  for (const m of message.matchAll(/(?:^|\s)@([a-zA-Z0-9_.-]{2,32})/g)) push(m[1]);
  for (const m of message.matchAll(/\b(?:user|username|akun)\s*[:=]\s*([a-zA-Z0-9_.-]{2,32})/gi)) push(m[1]);
  // 2) Bila pesan hanya satu kata tanpa spasi (pemain langsung menempel username-nya)
  const trimmed = message.trim();
  if (/^[a-zA-Z0-9_.-]{3,32}$/.test(trimmed)) push(trimmed);
  // 3) Fallback nama donatur bila cocok langsung dengan username akun
  if (/^[a-zA-Z0-9_.-]{3,32}$/.test(donatorName.trim())) push(donatorName.trim());
  return out;
}

/**
 * Endpoint HTTP Webhook Saweria (`POST /api/saweria-webhook`).
 * Memverifikasi HMAC-SHA256 `Saweria-Callback-Signature` dengan `SAWERIA_STREAM_KEY`, mencegah duplikat lewat
 * tabel `saweria_donations`, lalu otomatis mengirimkan Berlian (💎) via antrean Live Gift (`admin_gifts`).
 */
export default async function handler(req: ApiReq, res: ApiRes): Promise<void> {
  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, error: 'Method tidak diizinkan.' });
    return;
  }

  const streamKey = (process.env.SAWERIA_STREAM_KEY || '').trim();
  if (!streamKey) {
    res.status(503).json({ ok: false, error: 'SAWERIA_STREAM_KEY belum dikonfigurasi di Vercel.' });
    return;
  }

  const rawSig = req.headers?.['saweria-callback-signature'] ?? req.headers?.['Saweria-Callback-Signature'];
  const sig = String(Array.isArray(rawSig) ? rawSig[0] : rawSig ?? '').trim();
  let payload: SaweriaPayload;
  try {
    payload = (typeof req.body === 'string' ? JSON.parse(req.body) : req.body) as SaweriaPayload;
  } catch {
    res.status(400).json({ ok: false, error: 'Payload JSON tidak valid.' });
    return;
  }
  if (!payload || typeof payload !== 'object' || !payload.id) {
    res.status(400).json({ ok: false, error: 'Payload Saweria tidak lengkap.' });
    return;
  }

  if (!verifySaweriaSignature(payload, sig, streamKey)) {
    res.status(401).json({ ok: false, error: 'Signature Saweria tidak valid.' });
    return;
  }

  const env = readEnv();
  if (!env.url || !env.key) {
    res.status(503).json({ ok: false, error: 'Supabase belum dikonfigurasi.' });
    return;
  }

  const db = new Rest(env);
  const txId = cleanText(payload.id, 80);
  const amountRaw = Math.max(0, Math.floor(Number(payload.amount_raw) || 0));
  const cut = Math.max(0, Math.floor(Number(payload.cut) || 0));
  const donatorName = cleanText(payload.donator_name, 80);
  const donatorEmail = cleanText(payload.donator_email, 120);
  const message = cleanText(payload.message, 400);
  const isTest = txId === '00000000-0000-0000-0000-000000000000' || donatorName.toLowerCase() === 'someguy';
  const diamonds = isTest ? 0 : computeSaweriaDiamonds(amountRaw);

  // Anti-duplikat: cek apakah transaksi id ini sudah pernah diproses.
  const existing = await db.select<{ id: string; status: string }>('saweria_donations', `select=id,status&id=eq.${encodeURIComponent(txId)}&limit=1`);
  if (existing.ok && existing.rows.length > 0) {
    res.status(200).json({ ok: true, duplicate: true, status: existing.rows[0]!.status });
    return;
  }

  // Tes webhook dari tombol "Munculkan Notifikasi" di Dashboard Saweria: catat rapi tanpa kirim berlian palsu.
  if (isTest) {
    await db.insert('saweria_donations', {
      id: `test_${Date.now().toString(36)}`,
      donator_name: donatorName || 'Test Saweria',
      donator_email: donatorEmail,
      amount_raw: amountRaw,
      cut,
      message: message || 'Test Webhook Saweria berhasil terhubung!',
      diamonds: 0,
      status: 'test',
    });
    res.status(200).json({ ok: true, test: true, message: 'Webhook Saweria terhubung & terverifikasi!' });
    return;
  }

  // Cocokkan username akun Nge-kost dari pesan donasi
  const candidates = extractUsernameCandidates(message, donatorName);
  let matchedUser: { id: string; username: string } | null = null;
  for (const cand of candidates) {
    const prof = await db.select<{ id: string; username: string }>(
      'profiles',
      `select=id,username&username=ilike.${encodeURIComponent(cand)}&limit=1`,
    );
    if (prof.ok && prof.rows[0]?.id) {
      matchedUser = prof.rows[0];
      break;
    }
  }

  let giftId: string | null = null;
  let status: 'delivered' | 'unmatched' = 'unmatched';
  if (matchedUser && diamonds > 0) {
    const giftRes = await db.insert('admin_gifts', {
      user_id: matchedUser.id,
      cash: 0,
      xp: 0,
      diamonds,
      bless: false,
      clear_loans: false,
      message: `💎 Terima kasih atas dukungan Saweria (Rp ${amountRaw.toLocaleString('id-ID')})! Kamu menerima +${diamonds} Berlian.`,
    });
    if (giftRes.ok && Array.isArray(giftRes.rows) && giftRes.rows[0]) {
      giftId = String((giftRes.rows[0] as { id?: string }).id ?? '') || null;
      status = 'delivered';
    }
  }

  const saved = await db.insert('saweria_donations', {
    id: txId,
    donator_name: donatorName,
    donator_email: donatorEmail,
    amount_raw: amountRaw,
    cut,
    message,
    diamonds,
    matched_user_id: matchedUser?.id ?? null,
    matched_username: matchedUser?.username ?? '',
    status,
    gift_id: giftId,
  });

  if (!saved.ok) {
    res.status(500).json({ ok: false, error: 'Gagal menyimpan catatan Saweria (pastikan setup.sql sudah dijalankan).' });
    return;
  }

  res.status(200).json({
    ok: true,
    status,
    diamonds,
    matchedUsername: matchedUser?.username ?? null,
  });
}
