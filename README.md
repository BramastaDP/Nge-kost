# Nge Kost

Game simulasi manajemen kost Indonesia. Kamu jadi Ibu/Bapak Kost: cari penghuni, tagih sewa, bayar listrik dan iuran RT, jaga kost tetap hidup.
Web (desktop + HP), TypeScript + Vite + Preact, tanpa backend.

## Jalan
```bash
npm install
npm run dev        # server pengembangan
npm test           # unit test (Vitest)
npm run typecheck
npm run build      # build produksi ke dist/
```

## Pasang PWA (Offline) & Deploy Web
- **Mode Offline (PWA):** Build produksi menyertakan [manifest.webmanifest](public/manifest.webmanifest), ikon SVG/PNG, dan Service Worker [sw.js](public/sw.js) sehingga dapat dipasang ke layar utama HP/desktop (*Add to Home Screen*) dan dimainkan offline.
- **GitHub Pages Otomatis:** Sudah tersedia workflow [.github/workflows/deploy.yml](.github/workflows/deploy.yml). Setelah melakukan commit pertama & push ke branch `main`, aktifkan *Settings → Pages → Source: GitHub Actions* di repositori GitHub.
- **Deploy ke Vercel + Online Leaderboard (Supabase):**
  1. Buat proyek gratis di [Supabase](https://supabase.com) lalu jalankan seluruh isi [supabase/schema.sql](supabase/schema.sql) di **SQL Editor**.
  2. Hubungkan repo ini ke [Vercel](https://vercel.com) (otomatis terbaca lewat [vercel.json](vercel.json)).
  3. Tambahkan Environment Variables di Vercel sesuai [.env.example](.env.example): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_API_BASE=/api`, `SUPABASE_URL`, dan `SUPABASE_SERVICE_ROLE_KEY`.
  4. Tanpa env Supabase sekalipun, game berjalan lancar dalam **Mode Demo Lokal** (login, cloud save, leaderboard, dan validasi anti-cheat tetap dapat diuji di peramban).

## Cara main
- Layar utama adalah **peta kawasan isometrik**: geser, cubit (atau roda mouse) untuk zoom. Ketuk jendela kamar untuk melihat penghuninya, atau ketuk papan nama kost / tombol **Kost** untuk masuk ke penampang kamar. Ketuk lahan **DIJUAL** untuk melihat harga (beli di M7). Tombol samping dan navigasi bawah membuka lembar (calon penghuni, penghuni, fasilitas, keuangan, pesan, menu).
- Atur waktu dengan ⏸ / 1× / 2× / 4×, atau lompat ⏭ sehari / ⏩ ke Senin depan.
  Pintasan: `Spasi` jeda, `1` `2` `3` kecepatan.
- Waktu otomatis berhenti saat ada calon penghuni baru. Buka tab **Pesan**, lalu terima atau tolak.
- Tab **Keuangan**: tagih, tunda, atau beri keringanan kalau penghuni telat. Laporan bulanan muncul tiap awal bulan.
- Tab **Penghuni** → *Detail*: sifat, kebiasaan yang sudah ketahuan, jadwal harian, stres, kesehatan, kedekatan, dan rincian penyebab (puas/tidaknya) mereka.
- Lembar **Calon penghuni** punya tab **Pemasaran** (pasang iklan berbayar: spanduk, brosur kampus, grup kerja, aplikasi kost) dan tombol **Tanya-tanya** untuk menyaring calon sebelum diterima.
- Lembar **Juragan** punya tab **Reputasi** (rincian, ulasan mantan penghuni) dan **Aturan** (tamu, jam malam, rokok, hewan, masak). Aturan longgar = banyak calon tapi kurang tertib; ketat sebaliknya. Pelanggaran bisa **Ditegur**.
- Di detail penghuni: **Naikkan sewa** 5/10/15% (pemberitahuan 30 hari, jeda 6 bulan).
- Lembar **Penghuni** punya tab **Hubungan** (siapa akrab, siapa bermusuhan) dan **Acara** (makan bersama, arisan, nobar, kerja bakti, pengajian). Di detail penghuni ada **Pindah kamar** untuk memisahkan dua orang yang tidak cocok.
- Tombol **Toko & Ekspansi Bangunan**: pasang AC, LED, keran hemat, kamar mandi dalam, cat ulang, renovasi total, fasilitas bersama, serta tab **Bangun** untuk menambah kamar hingga 5 per lantai (Lv4) dan membangun **Lantai 3** (Lv6).
- **Buka Kawasan Baru** (Lv7 & reputasi ≥ 65): ketuk bangunan berkabut di utara peta untuk membuka akses distrik baru (+18% minat calon, +6% sewa wajar, +15% omzet warung).
- **Stok Operasional** (tombol **Stok**): pantau dan isi ulang **Token Listrik PLN**, **Galon Air**, dan **Gas Elpiji** agar penghuni betah; rekrut **Pengelola** untuk isi ulang otomatis.
- **Misi Bulanan & Karyawan v2**: selesaikan misi bulanan bergilir di **Misi**, tingkatkan kecakapan staf lewat **Pelatihan** di **Juragan → Karyawan**, dan bagikan **THR Lebaran** saat Ramadan/Lebaran.
- Lembar **Juragan → Karyawan**: rekrut petugas kebersihan, tukang, satpam, atau pengelola. Mereka digaji tiap bulan dan berhenti kalau gajinya kurang sepadan.
- **Keuangan** menampilkan listrik (kWh) dan air (m³) tiap kamar bulan lalu beserta penghuni paling boros.
- Tombol **Investasi**: beli lahan di peta, bangun kontrakan atau kost cabang, lihat kondisi pasar (boom/resesi) dan **peringkat** kostmu dibanding tiga kost saingan. Kost yang lebih menarik mendapat lebih banyak calon penghuni; yang kurang bisa kehilangan penghuni ke saingan.
- Tombol **Pinjaman**: KUR bank, koperasi, atau pinjol. Cicilan ditagih otomatis tiap awal bulan; telat membuat skor kredit turun, dan pinjol yang telat mengirim penagih ke kostmu.
- **Level, Misi, Medali, dan Cerita**: kelola kost dengan baik untuk mendapat XP dan naik level. Level membuka Hias kost (Lv2), Warung (Lv3), Bangun kamar (Lv4), Investasi lahan (Lv5), Lantai 3 (Lv6), Kawasan Baru (Lv7), dan Kost cabang (Lv8). Tombol **Misi** juga memuat tab **Medali** (14 pencapaian perunggu/perak/emas) dan **Cerita** (4 alur kisah jangka panjang multi-bab).
- **Buku Catatan, Gaya Juragan, dan Warisan**: tab **Juragan** menampilkan gaya mengelola kostmu, tab **Catatan** menyimpan kronik perjalanan dan buku alumni, dan tab **Warisan** menghitung skor warisan untuk menyerahkan estafet kost (pensiun setelah 365 hari atau Level 6) guna membuka bekal permanen generasi berikutnya.
- **Warung** (Lv3): pemasukan tambahan dan penghuni lebih betah. **Hias kost** (Lv2): poster, tanaman, lampu taman, mural, serta ganti warna cat dan papan nama yang tampak di peta.
- Tab **Kost**: ubah harga sewa (terlalu mahal = sepi, terlalu murah = untung tipis) dan bersihkan kamar.
- **Mode Tantangan & Panduan Awal**: pilih **Mode Tantangan** di layar awal untuk memainkan 3 skenario berbatas waktu (*Kost Warisan Sepi*, *Terlilit Utang*, *Juara Kawasan*). Tombol 💡 **Saran** di HUD atas juga memuat daftar 5 langkah panduan awal.
- **Audio & Ambience**: efek suara bawaan dan suara suasana prosedural (siang, malam, rintik hujan) dapat dinyalakan/dimatikan lewat tombol speaker dan not musik di HUD atas.
- **Pilihan Kota Awal**: pilih antara **Bandung**, **Yogyakarta**, **Jakarta**, atau **Surabaya** di layar awal dengan karakter pasar sewa, saingan, dan profil penghuni berbeda.
- Autosave tiap awal bulan, plus 5 slot manual dan ekspor/impor berkas di tab **Simpan**.
- **Seed**: dua orang yang memakai seed sama mulai dari kondisi awal yang sama.

## Jalan pintas pengembangan
Hanya di `npm run dev`: `http://localhost:5173/?mulai=1&hari=60&seed=ABC&jenis=putri&jam=21&event=token_habis_malam&sheet=penghuni&view=dalam&zoom=0.6` langsung memulai game, memajukan 60 hari (calon penghuni diterima otomatis), memaksa jam tampilan, dan membuka lembar tertentu (`calon`, `iklan`, `penghuni`, `hubungan`, `acara`, `toko`, `bersama`, `karyawan`, `investasi`, `pasar`, `peringkat`, `pinjaman`, `misi`, `medali`, `cerita`, `warung`, `hias`, `keuangan`, `pesan`, `menu`, `juragan`, `catatan`, `warisan`, `reputasi`, `aturan`, `tips`, `room:room_1`). `view=dalam` membuka penampang kamar; `zoom` mengatur zoom awal peta.

## Struktur
```
src/engine    rng, kalender, tipe, loop harian, perintah pemain, game baru
src/systems   satu sistem per berkas: rooms, tenants, billing, prospects, finance
src/data      konten: nama/daerah/pekerjaan, ekonomi, libur, varian pesan
src/i18n      kamus id.ts + t() + formatter (rp, date, period)
src/save      slot, versi, migrasi, ekspor/impor
src/ui        HUD, lembar, panel
src/ui/world  peta kawasan isometrik (SVG, kamera, gestur)
src/ui/scene  penampang kamar (SVG)
tests         unit test
```
Rancangan lengkap dan log keputusan: [DESIGN.md](DESIGN.md).

## Menambah konten
- **Daerah/nama penghuni:** tambah entri di `src/data/people.ts` (`REGIONS`) + kunci `region.<id>` di `src/i18n/id.ts` (dan `RegionId` di `engine/types.ts`).
- **Pekerjaan:** `OCCUPATIONS` di `data/people.ts` + kunci `occupation.<id>`.
- **Pesan baru:** tambah teks di `i18n/id.ts`. Untuk varian acak, beri nama `kunci.1`, `kunci.2`, ... dan daftarkan jumlahnya di `data/messageVariants.ts`.
- Tes `tests/i18n.test.ts` otomatis gagal bila ada kunci yang dipakai tapi belum ada di kamus.

## Menambah isi peta
Edit `src/data/world.ts`: `buildGrid` (jalan, air, tanah), `BUILDINGS`, `LOTS` (lahan dijual + harga), `TREES`, `LANDMARKS`. Jalankan `npm test`; tes peta akan menolak bangunan yang bertabrakan atau berdiri di jalan/air.

## Menambah kejadian
Kejadian adalah data di `src/data/events/`. Panduan lengkap format, syarat, efek, rentang angka, dan nada penulisan: [docs/EVENTS.md](docs/EVENTS.md). Setelah menambah, jalankan `npm test`; tes validasi menolak efek di luar batas, id/bendera tak dikenal, dan placeholder tanpa subjek, serta menjalankan setiap pilihan pada state nyata.

## Menambah iklan atau aturan
- **Peningkatan kamar / fasilitas bersama / peran karyawan:** tambah di `ROOM_UPGRADES` (`src/data/upgrades.ts`), `COMMON` (`src/data/common.ts`), atau `ROLES` (`src/data/staff.ts`), lalu kunci `upgrade.<id>` + `upgradedesc.<id>`, `common.<id>` + `commondesc.<id>`, atau `role.<id>` + `roledesc.<id>`; fasilitas kamar baru butuh `facility.<id>`. Efek peran karyawan ditulis di titik yang membacanya (`staffSkill`).
- **Misi / hiasan / tingkat warung:** tambah di `MISSIONS` (`src/systems/progress.ts`, beserta `mission.<id>` dan `missiondesc.<id>`), `DECOR_ITEMS`/`FACADES`/`SIGNS` (`src/data/decor.ts`), atau `WARUNG_LEVELS` (`src/data/warung.ts`). Fitur baru yang ingin dikunci level cukup ditambahkan ke `GATES` (`src/data/progress.ts`) dan dicek dengan `gateOpen`.
- **Lampu, perabot, pejalan kaki:** diatur di bagian bawah `src/data/world.ts` (`lampPositions`, `propList`, `WALKERS`); `npm test` memastikan tak ada yang menimpa bangunan.
- **Acara bersama:** tambah di `GATHERINGS` (`src/data/gatherings.ts`) + kunci `gathering.<id>` dan `gatheringdesc.<id>`.
- **Saluran iklan:** tambah entri di `CHANNELS` (`src/data/marketing.ts`) + kunci `channel.<id>` dan `channeldesc.<id>` di `i18n/id.ts`. `occ` menggeser bauran pekerjaan; `quality: true` membuat efeknya mengikuti kondisi kamar dan ulasan.
- **Aturan kost:** tambah di `RULES` (`src/data/rules.ts`) dengan `RuleId` baru di `engine/types.ts`, bawaan di `DEFAULT_RULES`, lalu kunci `rule.<id>`, `ruledesc.<id>`, `ruleopt.<id>.<opsi>`, `msg.violation.<id>`. Kebiasaan yang diatur ditulis di `habits`.

## Menambah sistem
Buat berkas di `src/systems/` yang mengekspor `System` (`onDay`, `onMonthStart`), lalu daftarkan di `systems/index.ts`. Urutan di sana menentukan urutan eksekusi. Semua keacakan wajib lewat `ctx.rng`, jangan `Math.random()`, supaya seed dan save tetap deterministik.

## Save lama
Mengubah bentuk `GameState`? Naikkan `SAVE_VERSION` di `engine/newGame.ts` dan tambah fungsi migrasi di `MIGRATIONS` (`save/index.ts`).

## Menambah sifat, kebiasaan, jadwal
- **Sifat:** `TraitId` di `engine/types.ts`, `TRAITS` di `data/personality.ts` (bobot + sifat yang bertentangan), kunci `trait.<id>`; pengaruhnya dikodekan di `systems/tenants.ts` (profil), `household.ts`, `wellbeing.ts`.
- **Kebiasaan:** `HABITS` (kebisingan, listrik, kotor, tersembunyi atau tidak) + peluangnya di `pickHabits`, kunci `habit.<id>`. Kebiasaan tersembunyi perlu pesan `msg.discover.<id>`.
- **Jadwal:** `SCHEDULES` (pagi/siang/sore/malam × hari kerja/akhir pekan), kunci `schedule.<id>`, lalu pasangkan ke pekerjaan di `OCCUPATIONS.schedules`.

## Status
M1–M9, upgrade visual realistik, **v1.1 Ekspansi Gameplay**, **v1.2 Ekspansi Konten**, kemasan **PWA offline**, dan **v1.3 Fitur Online** (Login/Akun, Cloud Save, Leaderboard multi-kategori, Seed Mingguan, serta API Vercel + skema Supabase dengan validasi replay anti-cheat) selesai.
