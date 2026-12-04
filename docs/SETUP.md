# Menyiapkan Supabase & Vercel (checklist)

Semua langkah di bawah dilakukan **sekali**. Urutannya penting.

## 1. Database (Supabase → SQL Editor)

1. Buka berkas `supabase/setup.sql`, salin seluruh isinya, tempel di **SQL Editor → New query → Run**.
   Aman dijalankan berulang. Ia membuat 17 tabel (Nge-Warnet ditunda, jadi `supabase/warnet.sql` tidak perlu dijalankan): `profiles`, `cloud_saves`, `leaderboard_entries`, `player_meta`,
   `presence`, `activity_days`, `announcements`, `reports`, `bans`, `admin_gifts`, `redeem_codes`, `redeem_claims`,
   `live_config`, `admin_logs`, `rate_limits`, `game_events`, `push_subscriptions`, lengkap dengan Row Level Security.
2. Buka `/admin/` → tab **Sistem**. Semua tabel harus berstatus ada. Yang merah = SQL belum dijalankan.

> **Pengamanan (sudah ada di `setup.sql`):** tabel `player_meta` hanya bisa dibaca pemiliknya (penulisan oleh server), dan
> fungsi `rate_hit` + tabel `rate_limits` menjadi pembatas kecepatan yang tahan lintas instance serverless. Jika kamu sudah
> menjalankan SQL versi lama, jalankan ulang `supabase/setup.sql` (aman diulang) agar kebijakan dan fungsi ini terpasang.

## 2. Autentikasi (Supabase → Authentication)

- **URL Configuration → Site URL**: `https://nge-kost.vercel.app`
- **Redirect URLs** (tambahkan keduanya): `https://nge-kost.vercel.app/kost`
- **Providers → Email**: aktif. Putuskan apakah *Confirm email* dinyalakan (disarankan aktif untuk publik).
- **Providers → Google**: aktifkan, isi Client ID/Secret dari Google Cloud Console, lalu tambahkan
  `https://<project-ref>.supabase.co/auth/v1/callback` ke *Authorized redirect URIs* di Google.
- **Email templates / SMTP**: untuk jumlah pemain banyak, pasang SMTP sendiri (bawaan Supabase dibatasi beberapa email per jam).

## 3. Environment Variables (Vercel → Project → Settings → Environment Variables, Production)

| Nama | Isi | Catatan |
|---|---|---|
| `VITE_SUPABASE_URL` | URL proyek Supabase | dipakai browser |
| `VITE_SUPABASE_ANON_KEY` | anon public key | dipakai browser (aman, dijaga RLS) |
| `SUPABASE_URL` | URL proyek Supabase | dipakai server |
| `SUPABASE_SERVICE_ROLE_KEY` | service role key | **rahasia**, hanya server. Jangan diberi awalan `VITE_` |
| `ADMIN_TOKEN` | token rahasia ≥ 16 karakter | buatan sendiri; untuk `/admin/` |
| `VITE_API_BASE` | `/api` | opsional |

Setelah mengubah variabel: **Redeploy**.

## 3b. Pengingat harian (opsional, Web Push)

Pemain bisa mengaktifkan pengingat hadiah harian di HP juragan → Pengaturan. Agar tombolnya muncul dan notifikasi terkirim:

1. Jalankan `npm run vapid` di Terminal proyek. Ia mencetak `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, dan `CRON_SECRET`.
2. Pasang keempatnya di Vercel → Environment Variables (Production). `VAPID_SUBJECT` diisi `mailto:` emailmu. Kunci privat dan `CRON_SECRET` rahasia: jangan masuk repo.
3. Redeploy. Vercel Cron (`vercel.json` → `crons`) memanggil `/api/push/send` tiap hari pukul 11.00 WIB dan otomatis mengirim `CRON_SECRET`.
4. Pengingat hanya dikirim ke pemain berlangganan yang belum mengklaim hadiah hari itu dan sudah ≥ 8 jam tidak bermain, maksimal sekali sehari. Langganan yang sudah mati dihapus otomatis.
5. Tabel `push_subscriptions` sudah ada di `setup.sql` (jalankan ulang bila belum).

Di iPhone, notifikasi web hanya jalan bila game ditambahkan ke Layar Utama (Add to Home Screen).

## 4. Pemeriksaan akhir

- `/api/health` mengembalikan ok.
- Daftar akun baru di `/kost`, main sebentar, buka `/admin/` → Ringkasan: pemain muncul online.
- Admin → Kekuasaan → Mode Maintenance: nyalakan, game harus terblokir dalam ±30 detik; matikan, game lanjut sendiri.
- Admin → Kode & Event: buat kode, tukar dari HP juragan → Kode.
- Kirim Hadiah Live ke akun uji; hadiah muncul saat pemain sedang bermain.

## Cadangan & keamanan

- Aktifkan **Point-in-Time Recovery / backup harian** di Supabase (Database → Backups).
- `SUPABASE_SERVICE_ROLE_KEY` dan `ADMIN_TOKEN` tidak boleh masuk repo atau dibagikan. Ganti bila bocor.
- Disarankan memasang Vercel Firewall/proteksi untuk `/admin` (lihat `docs/ADMIN.md`).
