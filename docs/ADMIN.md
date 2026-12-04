# Dashboard Admin Nge Kost

Alamat: `https://<domain-game>/admin/` (tidak diindeks mesin pencari, tidak di-cache service worker).

## Menyiapkan (sekali saja)

1. **Jalankan SQL.** Buka Supabase Dashboard → SQL Editor → tempel seluruh `supabase/setup.sql` → Run (lihat `docs/SETUP.md`).
   Tabel baru: `presence`, `activity_days`, `announcements`, `reports`, `bans` (RLS aktif tanpa kebijakan: hanya server yang bisa mengaksesnya).
2. **Buat token admin** (rahasia, minimal 16 karakter), mis. di Terminal: `openssl rand -hex 24`.
3. **Pasang di Vercel**: Project → Settings → Environment Variables → `ADMIN_TOKEN` = token tadi (Production) → Redeploy.
   (Atau: `npx vercel env add ADMIN_TOKEN production`.)
4. Buka `/admin/`, masukkan token. Token disimpan di `sessionStorage` (hilang saat tab ditutup).

`SUPABASE_URL` dan `SUPABASE_SERVICE_ROLE_KEY` sudah ada di Vercel; fungsi admin memakainya di server saja, tidak pernah dikirim ke browser.

## Isi dashboard

| Tab | Fungsi |
|---|---|
| Ringkasan | Online sekarang (denyut ≤ 2 menit) dan 15 menit, DAU/WAU/MAU, total dan pendaftar baru, grafik 14 hari, sebaran lama bermain, kota, versi game, 10 peringkat teratas. Menyegarkan diri tiap 30 detik. |
| Pemain | Cari nama; status online, kost, hari, kekayaan, versi. Klik baris: email, penyedia login, simpanan, entri peringkat; **hapus simpanan**, **hapus entri peringkat**, **blokir/buka blokir** (menonaktifkan login Supabase + menghapus entri peringkat + menolak kiriman skor), **hapus akun** (wajib ketik nama pengguna). |
| Peringkat | Daftar 100 teratas (Paling Kaya); hapus entri curang. |
| Pengumuman | Terbitkan/matikan/hapus pengumuman (info, peringatan, pemeliharaan) yang tampil di game; bisa diberi waktu berakhir. |
| Analitik | Corong pemain (tutorial → penghuni pertama → hari 7/30/100/365), semua peristiwa, panel yang paling sering dibuka, dan galat yang dikirim dari perangkat pemain. Data berasal dari tabel `game_events` (tanpa pelacak pihak ketiga). |
| Laporan | Laporan masalah dari pemain (pesan + info perangkat); tandai selesai. |
| Sistem | Status koneksi Supabase dan tabel yang belum dibuat. |

## Cara kerja "online"

Game (hanya build produksi, pemain masuk, tab terlihat) memanggil `POST /api/presence/ping` tiap 60 detik dengan token pemain.
Server memverifikasi token, lalu mengisi `presence` (terakhir terlihat) dan `activity_days` (aktivitas per hari, WIB). Pemain yang masih memakai versi lama baru terhitung setelah memuat ulang.

## Keamanan

- Semua aksi admin lewat `/api/admin/<aksi>` dengan `Authorization: Bearer <ADMIN_TOKEN>`; dibandingkan dalam waktu tetap; tanpa `ADMIN_TOKEN` (≥ 16 karakter) fungsi menolak semuanya.
- 10 token salah dalam 10 menit dari satu IP → 429, dan total 120 permintaan/menit per IP (tahan lintas instance bila fungsi SQL `rate_hit` sudah dibuat; selain itu cadangan di memori). Untuk perlindungan kuat tambahkan Vercel Firewall/WAF atau proteksi kata sandi Vercel untuk `/admin`.
- Halaman `/admin` memakai Content-Security-Policy sendiri, X-Frame-Options DENY, dan HSTS (lihat `vercel.json`).
- Data pemain ditampilkan sebagai teks (tidak pernah HTML). Hapus akun wajib mengetik nama pengguna.
- Ganti `ADMIN_TOKEN` bila bocor (lalu Redeploy). Jangan bagikan tautan beserta token.
