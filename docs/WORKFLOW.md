# Alur kerja & jadwal rilis

Panduan singkat agar beberapa orang atau agen bisa bekerja bersamaan tanpa saling menimpa.

## Pembagian area
| Area | Berkas utama | Catatan |
| --- | --- | --- |
| Mesin & aturan permainan | `src/engine/*`, `src/systems/*` | Deterministik; setiap perubahan mengubah `ENGINE_REV`. Wajib ada tes. |
| Data konten | `src/data/*` | Peta kota (`world*.ts`), katalog usaha, medali, perubahan (`changelog.ts`). |
| Peta & gambar | `src/ui/world/*` | Animasi CSS yang memakai `transform` harus berada di `<g>` bagian dalam (lihat `tests/animation_safe.test.ts`). |
| Antarmuka | `src/ui/sheets/*`, `src/ui/modals/*`, `src/ui/styles.css` | Teks di `src/i18n/id.ts`. |
| Server & admin | `api/*`, `public/admin/*`, `supabase/setup.sql` | Fungsi server dibatasi 12 di Vercel Hobby; tambahkan lewat `api/svc.ts`. |

Aturan: satu agen/orang memegang satu area dalam satu waktu. Bila harus menyentuh area lain, ubah sekecil mungkin dan beri tahu pemegangnya. Commit hanya berkas milik sendiri (`git add <berkas>`, bukan `git add -A` bila pohon kerja dipakai bersama).

## Sebelum commit
1. `npx tsc --noEmit` bersih.
2. `npx vitest run` lulus semua.
3. Perubahan tampilan: lihat langsung di desktop dan HP (`node scripts/e2e-local.mjs`, `node scripts/perf-map.mjs`).
4. Tambah entri `src/data/changelog.ts` dan naikkan `APP_VERSION` di `src/online/telemetry.ts`.

## Deploy
Deploy dari salinan bersih commit (`git worktree add`), bukan pohon kerja bersama, supaya perubahan yang belum selesai tidak ikut. Setelahnya jalankan `node scripts/smoke-live.mjs`.

## Jadwal rilis (usul)
- **Mingguan:** satu rilis konten kecil (momen kota, medali, misi, penyeimbangan) dengan catatan "Yang Baru".
- **Dua mingguan:** satu fitur sedang (festival baru, proyek kota, perbaikan peta).
- **Bulanan:** satu fitur besar (kota baru, sistem baru) setelah dites bersama pemain aktif.
- Setelah rilis: periksa panel admin (galat per versi, verifikasi skor, funnel) selama 1–2 hari sebelum rilis berikutnya.
