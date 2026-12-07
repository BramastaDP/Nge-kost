# Catatan audit (Desember 2026)

Ringkasan hasil audit menyeluruh dan status tindak lanjutnya.

## Kondisi
- 297 berkas sumber, 82 berkas tes (700+ tes), `tsc` bersih, 0 kerentanan `npm audit`, 8 dependensi produksi.
- Semua 18 tabel Supabase memakai Row Level Security; penulisan peringkat hanya lewat server dengan verifikasi pemutaran ulang.
- Fungsi server: 5 dari batas 12 (Vercel Hobby).
- Build produksi tidak memuat parameter uji (`?cabang=`, `?peta=`, `?usaha=`).

## Tindak lanjut
| Temuan | Status |
| --- | --- |
| Berkas kamus teks terlalu besar (`i18n/id.ts` 1.800+ baris) | Dipecah menjadi 4 berkas; kamus hasil gabungan identik (diperiksa byte-per-byte) |
| Manajer cabang hampir tidak menambah nilai | Manajer kini menjaga sewa tetap wajar (mengembalikan harga yang jauh dari pasaran) |
| Animasi baru tidak menghormati `prefers-reduced-motion` | Ditambahkan ke daftar pengecualian |
| Belum ada uji alur login di live | Skrip `scripts/e2e-live.mjs` (butuh akun penguji milik pemilik) |
| Berkas hasil build `api/_lib/*.js` ikut di repositori | **Sengaja dibiarkan**: fungsi Vercel mengimpornya saat runtime dan urutan build fungsi vs. `buildCommand` belum terbukti; mengeluarkannya berisiko merusak peringkat di produksi |
| Pemutaran ulang server dengan cabang terbuka | Belum teruji end-to-end (replay mulai dari game baru yang belum memenuhi syarat level/uang) |
| Performa peta di HP kelas bawah | Terukur 19–23 fps pada CPU 4× lebih lambat (headless); belum diuji perangkat asli |
| Keseimbangan ekonomi pondok | Perlu data pemain nyata; pantau lewat panel admin (funnel cabang/pondok) |
| Aksesibilitas | Belum diaudit dengan alat khusus |

## Kunci penyimpanan lokal (localStorage)
- `nge-kost:ann:`
- `nge-kost:contrast`
- `nge-kost:daily_reward`
- `nge-kost:device`
- `nge-kost:ending:`
- `nge-kost:errors`
- `nge-kost:feedback:last`
- `nge-kost:hints-seen`
- `nge-kost:kudos:`
- `nge-kost:last`
- `nge-kost:lb:base:`
- `nge-kost:lb:last`
- `nge-kost:probe`
- `nge-kost:quality`
- `nge-kost:recent-visits`
- `nge-kost:seen-version`
- `nge-kost:slot:auto`
- `nge-kost:starter:`
- `nge-kost:supabase:session`
- `nge-kost:textsize`
- `nge-kost:tracked`
- `nge-kost:tutorial:v`
- `nge-kost:warnet-cloud`

## Audit produksi (7 Desember 2026)
- RLS terbukti di produksi: pengguna anon tidak bisa membaca 9 tabel privat, tidak bisa menulis peringkat (`42501`), dan tidak bisa memanggil `rate_hit`.
- Tindak lanjut: batas verifikasi dinaikkan (1.460 → 3.650 hari, aksi 3.000 → 4.500) dengan batas waktu pemutaran 20 dtk; bila terlampaui skor diterima tanpa ✓ (tidak ditolak). Kunci VAPID dan `CRON_SECRET` dipasang (subjek = URL situs, bukan email pribadi).
- **Keterbatasan struktural yang tersisa:** rekaman pemutaran ulang hanya bisa diverifikasi bila `ENGINE_REV` sama dengan saat dimainkan. Setiap rilis yang menyentuh mesin membuat game panjang yang sedang berjalan menjadi tanpa ✓ sampai pemain memulai game baru. Solusi nyata: verifikasi bertahap dengan titik simpan yang diverifikasi server (perlu perancangan tersendiri).
- Pemain lama yang tertinggal di versi lama (tanpa pemberitahuan pembaruan) hanya terjangkau lewat pengumuman admin.
