# DESIGN — Nge Kost

Dokumen desain hidup. Diperbarui di akhir tiap milestone.

## 1. Visi

Simulasi manajemen kost berbasis browser, terasa seperti hidup sebagai Ibu/Bapak Kost di Indonesia. Kedalaman datang dari **sistem yang saling terhubung** (listrik, air, kebersihan, kebisingan, cuaca, rumor, memori penghuni), bukan dari banyaknya menu.

## 2. Keputusan Teknis

| Keputusan | Pilihan | Alasan |
|---|---|---|
| Bahasa | TypeScript (strict) | Data konten bertipe kuat, refactor aman |
| Build | Vite | Cepat, ramah HP |
| UI | **Preact (TSX)** (React-compatible, ~4 KB) | UI panel banyak (inbox, laporan, buku catatan); deklaratif lebih rapi daripada vanilla. Ringan untuk HP |
| State | Satu `GameState` plain-JSON + reducer/command | Mudah di-save, di-test, di-replay |
| Rendering kost | Fase awal: denah/penampang SVG/DOM; nanti bisa Canvas | Placeholder rapi, aset mudah diganti |
| Test | Vitest | Satu toolchain dengan Vite |
| Save | localStorage, multi-slot, versi + migrasi, ekspor/impor file | Sesuai spesifikasi |
| Random | PRNG seeded (mulberry32), state RNG ikut disimpan | Seed bisa dibagikan, save deterministik |
| i18n | Kamus kunci `id.ts`, fungsi `t(key, params)` | Bahasa lain tinggal tambah kamus |

## 3. Prinsip Arsitektur

1. **Engine murni, tanpa DOM.** `src/engine` dan `src/systems` hanya fungsi atas `GameState`. Bisa dites di Node.
2. **Konten = data.** `src/data/**` berisi penghuni (kumpulan nama/daerah/sifat), kejadian, item, kota. Menambah konten tidak menyentuh logika.
3. **Sistem terpisah, berkomunikasi lewat state dan event bus.** Tiap sistem mengekspor `{ id, onTick?, onDay?, onMonth?, ... }`. Engine memanggilnya berurutan dalam urutan yang tetap (deterministik).
4. **Semua randomness lewat `ctx.rng`.** Dilarang `Math.random()` di engine.
5. **Waktu = hari (tick harian), dengan sub-tahap jam** untuk jadwal penghuni (pagi/siang/sore/malam) agar "siapa di kost jam berapa" bisa dihitung.
6. **Aksi pemain = Command** (`{type, payload}`) yang diterapkan oleh engine. Memudahkan log, undo debug, dan tes.
7. **Save versioned.** `{ version, savedAt, seed, state }` + daftar migrasi `v1→v2→…`.

## 4. Struktur Folder

```
src/
  engine/     rng, clock/kalender, ekonomi, game loop, command, event bus
  systems/    satu file/folder per sistem (tenants, rooms, billing, events, ...)
  data/       konten: names, regions, events, items, cities, achievements
  ui/         komponen, panel, tema, hook
  save/       slot, serialisasi, migrasi, ekspor/impor
  i18n/       id.ts, t()
  main.tsx
tests/        unit test engine/sistem
public/       aset (placeholder)
```

## 5. Model Data Inti (ringkas)

- `GameState`: `meta` (seed, versi, mode, kesulitan), `clock`, `rng`, `player`, `world` (kota, pasar, cuaca), `properties[]`, `tenants{}`, `relations`, `finance`, `inbox[]`, `eventState` (cooldown, flag, rantai), `reputation`, `rules`, `staff[]`, `journal`.
- `Property` → `Room[]` + `SharedFacility[]` + `Utilities`.
- `Tenant`: identitas, kepribadian, kebutuhan, jadwal, kebiasaan, riwayat, `memories[]`, `storyArcs[]`.
- `GameEvent` (data): `id, category, weight, conditions[], cooldownDays, once?, text, choices[{ label, effects[], next? }]`.
- `Effect` adalah union bertipe (`money`, `reputation`, `satisfaction`, `relation`, `flag`, `spawnEvent`, `memory`, ...) sehingga konsekuensi deklaratif di data.

## 6. Sistem Event (inti replayability)

Pemilihan kejadian berbasis **kondisi dunia**, bukan acak murni:
1. Kumpulkan kandidat yang `conditions` terpenuhi (musim, cuaca, kondisi bangunan, sifat penghuni, flag, rantai).
2. Bobot dasar × pengali kesulitan × pengali konteks; kurangi bobot yang baru terjadi (cooldown + peluruhan).
3. Pilih berdasar RNG seeded. Pilihan pemain menerapkan `effects` dan bisa `spawnEvent` lanjutan (rantai).

## 7. Peta Milestone

| M | Isi | Status |
|---|---|---|
| M1 | Engine waktu, 1 kost, kamar, penghuni dasar, sewa & tagihan, save/load | **Selesai** |
| M2 | Atribut penghuni lengkap, kepribadian, jadwal, kepuasan | **Selesai** |
| M2.5 | Antarmuka visual: penampang kost, HUD, lembar bawah | **Selesai** |
| M3 | Sistem kejadian (100+), pilihan, rantai | **Selesai** |
| M4 | Pemasaran, calon penghuni, reputasi, aturan | **Selesai** |
| M5 | Sosial, konflik, event komunitas | **Selesai** |
| M6 | Karyawan, renovasi, fasilitas, listrik & air detail | **Selesai** (warung, hias, stok ditunda) |
| M7 | Ekspansi kota, saingan, ekonomi dinamis, pinjaman | **Selesai** (ekspansi disederhanakan) |
| M8 | Cerita jangka panjang, buku catatan, achievement, legacy | **Selesai** |
| M9 | 300+ kejadian, polesan UI, audio, balancing, tes | **Selesai** |
| v1.1 | Ekspansi kamar & lantai, Kawasan Baru, stok operasional, misi bulanan, pelatihan & THR | **Selesai** |
| v1.2 | Pilihan 4 kota awal, 36 kejadian ekspansi + DSL baru, Audio Ambience v2 | **Selesai** |
| v1.3 | Akun/Login, Cloud Save, Leaderboard Online, Seed Mingguan, & Validasi Replay (Vercel + Supabase) | **Selesai** |

## 8. Log Keputusan Desain

- **D1 – Preact, bukan React penuh:** ukuran kecil, API sama; cocok untuk HP.
- **D2 – Tick harian + slot waktu:** cukup detail untuk jadwal tanpa biaya simulasi per-menit.
- **D3 – Denah 2D top-down dulu:** penampang samping ditunda sampai fondasi stabil (spesifikasi mengizinkan).
- **D4 – Mata uang disimpan integer Rupiah:** hindari galat floating point.
- **D5 – Tanpa stereotip:** logat daerah dibuat lewat kosakata/sapaan ringan, bukan karikatur; ditinjau saat konten ditulis (M2/M9).
- **D6 – Repo:** proyek berada di `Nge-kost/Nge-kost` (repo git yang sudah ada).

## 9. Implementasi M1 (catatan)

**Alur satu hari** (`engine/game.ts` → `advanceDay`): maju 1 hari → `onDay` tiap sistem berurutan (`rooms → tenants → billing → prospects → finance`) → bila tanggal 1, `onMonthStart` tiap sistem (tagihan bulanan, laporan, keputusan pindah/kabur).

**Aksi pemain** (`engine/commands.ts`): union `Command` → `applyCommand`. Menerima/menolak calon penghuni, tagih, tunda, keringanan, usir, ubah sewa, bersihkan kamar, tandai pesan.

**Uang penghuni nyata:** tiap penghuni punya `cash`, tanggal gajian (`incomeDay`), belanja harian, dan `payReliability`. Penghuni andal menyisihkan uang sewa; yang tidak andal bisa telat karena memang kehabisan uang. Keterlambatan lahir dari simulasi, bukan dadu langsung.

**Pesan = data i18n:** pesan inbox menyimpan `textKey + params`, bukan teks jadi, dan di-render saat tampil. Varian acak lewat `data/messageVariants.ts`. Formatter di string: `{amount|rp}`, `{date|date}`, `{period|period}`, `{occupation|t}`. Logat daerah ringan lewat param `{sorry}` (Punten, Nyuwun sewu, Ampura...).

**Save:** `{version, savedAt, label, state}`; state menyertakan state RNG sehingga simulasi setelah muat identik dengan yang tanpa save (diuji). Slot: autosave (tiap awal bulan) + 5 slot manual, ekspor/impor JSON, rantai migrasi di `save/index.ts`.

**Keputusan M1:**
- D7 – Deposit dicatat sebagai pemasukan saat masuk dan sebagai pengeluaran saat dikembalikan (penyederhanaan; kewajiban deposit dipertimbangkan ulang di M7 bersama laporan keuangan penuh).
- D8 – Tagihan memakai tanggal masuk (dibatasi tgl 28) sebagai jatuh tempo; sewa bulan pertama dibayar di muka.
- D9 – Pengeluaran bulanan dibukukan ke periode bulan yang baru lewat supaya laporan konsisten.
- D10 – Ledger hanya menyimpan 2 periode; sisanya hanya ada sebagai `MonthlyReport` (hemat save).
- D11 – Simulasi M1 sengaja masih "terlalu aman" (tanpa kejadian, perbaikan, atau saingan); keseimbangan sesungguhnya dikerjakan di M3, M6, M7, dan M9.

## 10. Implementasi M2 (catatan)

**Urutan sistem harian:** `rooms → household → tenants → wellbeing → billing → prospects → finance`.

**Profil penghuni** (`systems/tenants.ts`, data di `data/personality.ts`): 1–3 sifat dari 10 (ada pasangan yang saling meniadakan: rapi/jorok, pendiam/ramah, hemat/boros...), kesabaran, kepatuhan, kemampuan bergaul, kebiasaan (8), dan jadwal harian. Sifat dan pekerjaan memengaruhi peluang kebiasaan (mis. nokturnal → bangun siang, gitar malam; freelancer → kerja online).

**Jadwal:** tiap hari dibagi 4 bagian (pagi/siang/sore/malam); tiap penghuni punya status `home | out | sleep` per bagian, beda hari kerja dan akhir pekan. Ini dasar "siapa di kost jam berapa menentukan kapan masalah muncul" — kebisingan malam hanya keluar kalau penghuni di kost dan terjaga.

**Kebisingan:** dipancarkan dari kebiasaan (gitar, musik keras, tamu, nokturnal), didengar kamar tetangga (`room.neighbors`: selantai + atas/bawah), dihaluskan (rata-rata bergerak) dan dikali sensitivitas (pendiam ×1,4; nokturnal ×0,5). Bila tinggi, tetangga bisa mengeluh ke pemain (`msg.complaint_noise`).

**Listrik per kamar:** pemakaian harian dari kWh dasar + kebiasaan + lama di rumah, diakumulasi di `room.kwhMonth`; tagihan PLN bulanan = jumlah semua kamar + area bersama. Kebiasaan penghuni langsung terasa di tagihan.

**Kepuasan:** bukan angka acak, tapi menuju target dari faktor yang bisa dilihat pemain: kebersihan, kondisi, fasilitas, harga vs pasar, kebisingan, stres, sakit, kedekatan dengan juragan, watak. Kecepatan bergerak bergantung kesabaran. Rincian muncul di tab Penghuni → Detail. Bulanan, penghuni yang kurang betah mengirim keluhan sesuai faktor terburuk.

**Memori:** `bondOf(tenant, tanggal)` menghitung kedekatan dari memori (keringanan, penundaan, ditagih saat bokek, diusir...) dengan paruh waktu ±1 tahun — keputusan lama berdampak lama tapi tidak abadi. Memori "janji ingkar" disiapkan untuk M3/M6.

**Uang masuk telat:** kiriman ortu / gaji / honor bisa telat masuk (peluang per pekerjaan di `OCCUPATIONS.incomeDelay`). Ini sumber alami tunggakan.

**Kesehatan & stres:** sakit lebih sering di musim hujan (Nov–Mar, sementara; diganti cuaca sungguhan nanti), kamar kotor, dan saat stres.

**Kebiasaan tersembunyi:** kucing diam-diam dan merokok baru terlihat di UI setelah ketahuan (laporan tetangga).

**Migrasi:** `SAVE_VERSION = 2`; `save/migrations.ts` mengisi default untuk save v1. Diuji dengan menurunkan save v2 menjadi bentuk v1.

**Keputusan M2:**
- D12 – Kedekatan diturunkan (derived) dari memori, tidak disimpan, supaya konsisten dan tidak perlu migrasi saat bobot memori diubah.
- D13 – Ambang kabar telat bayar 3 hari: telat 1–2 hari dianggap wajar dan tidak mengirim pesan (mencegah spam inbox).
- D14 – Sebaran keandalan bayar digeser ke atas (0,42–1,0): hasil simulasi ±64% tagihan tepat waktu, ±15% penghuni sering telat.
- D15 – Sewa penghuni lama tidak ikut berubah saat harga kamar diubah; kenaikan sewa untuk penghuni existing menunggu sistem aturan/kontrak (M4). **Diselesaikan di M4 (D36).**

## 11. Antarmuka visual (M2.5)

Arah visual: penampang bangunan kost bertingkat (seperti rumah boneka) dengan HUD ala game mobile, terinspirasi referensi dari pemain. Hanya tata letak dan nuansanya yang dipakai; seluruh gambar dibuat sendiri (vektor prosedural), tanpa menyalin aset. Elemen monetisasi (permata, bonus berwaktu) dan judi daring sengaja tidak diadopsi.

**Struktur:** `ui/scene/` (Scene, Room, Person, palette, activity), `ui/Hud.tsx` (kartu atas, tombol samping, navigasi bawah), `ui/Sheet.tsx` (lembar bawah), `ui/sheets/`, `ui/panels/` (isi lembar).

**Scene:** SVG dihitung dari data (jumlah lantai/kamar), jadi otomatis tumbuh saat ada kamar baru. Langit, matahari/bulan, dan lampu kamar mengikuti jam. Penghuni digambar sesuai jadwal dan kebiasaan: tidur, main HP, masak mi, kerja, gitar, sakit, atau keluar (sandal di kamar). Gelembung harga merah bila ada tunggakan. Detail budaya: tiang listrik dengan kabel, papan gang, warung, jemuran di lantai atas, motor parkir, ojol dan tukang bakso lewat.

**Jam tampilan:** simulasi tetap per hari; jam di layar adalah fase hari (05.00 → 05.00) yang hanya untuk tampilan. `tenantVisual` murni dan deterministik (tanpa RNG), sehingga tampilan tidak bisa mengubah hasil simulasi (diuji).

**Pemetaan ke referensi:** Misi/Toko/Hias kost/Stok/Pinjaman/Investasi tampil sebagai tombol berisi keterangan milestone tempat fiturnya dibangun (M6–M8). Tombol koin = "Tagih" (semua tagihan yang jatuh tempo). "Peringkat" ditunda sampai ada saingan (M7); sebagai gantinya navigasi punya "Penghuni".

**Keputusan:**
- D16 – Kanvas SVG (bukan Canvas/WebGL): mudah diklik, diperbesar, diuji, dan diganti sprite lewat komponen `Person`/`RoomView`.
- D17 – Tampak depan (potongan) dulu; isometrik penuh butuh aset gambar dan ditunda sampai ada seniman atau paket aset.
- D18 – Palet: tosca (cat), kuning lampu, biru seng, oranye senja, sesuai spesifikasi.
- D19 – Layout tunggal berpusat maks. 480px: sama di HP dan desktop. Mode lebar khusus desktop ditunda ke M9. **Dikerjakan lebih awal (D53).**

## 12. Peta kawasan isometrik (M2.6)

Layar utama sekarang peta kawasan isometrik (referensi dari pemain); penampang kamar dibuka dengan mengetuk papan nama kost atau tombol **Kost** di navigasi. Dua tingkat zoom: kawasan → bangunan → kamar.

**Struktur:** `engine/iso.ts` (proyeksi 2:1, wajah kotak, urutan kedalaman), `ui/world/camera.ts` (geser, zoom jangkar, batas), `ui/world/draw.tsx` (tanah, bangunan, atap, pohon, papan lahan), `ui/world/KostBuilding.tsx` (kost milik pemain), `ui/world/WorldMap.tsx` (kamera + gestur), `data/world.ts` (seluruh isi peta sebagai data).

**Data dulu:** peta (kode petak), bangunan, lahan dijual, penanda, dan pohon ada di `data/world.ts`. Menambah kawasan atau bangunan tidak menyentuh kode gambar. Tes memastikan tidak ada bangunan yang bertabrakan, berdiri di jalan/air, atau memotong ruang pertumbuhan kost (sampai 5 kamar per lantai).

**Kost hidup:** tinggi dan lebar bangunan mengikuti jumlah lantai dan kamar. Tiap jendela kamar menyala sesuai penghuni dan jam: kuning = ada orang (malam), biru muda = di rumah (siang), gelap = keluar, X coklat = kosong. Saat di-zoom tampil harga dan kegiatan penghuni; titik merah = ada tunggakan.

**Performa:** lapisan statis (tanah, bangunan, pohon) dibuat sekali (`useMemo`) dan dibagi dua: di belakang dan di depan kost, supaya urutan kedalaman benar sementara hanya kost yang digambar ulang saat jam berubah.

**Interaksi:** geser 1 jari/mouse, cubit 2 jari atau roda mouse untuk zoom, tombol +/−/⌖. Ketukan dibedakan dari geseran (ambang 6 px).

**Saran (Tips):** `ui/tips.ts` memilih saran dari kondisi (kas minus > tunggakan > calon penghuni > penghuni kurang betah > kamar kosong > saran umum). Dasar untuk tutorial bertahap di M9.

**Yang baru berupa pratinjau (hadir kemudian):** beli lahan dan bangun (M7), kawasan terkunci dibuka bertahap (M7), kost saingan bergerak sendiri (M7), jembatan (akhir permainan), pembangunan lahan parkir (M6), warung (M6).

**Keputusan:**
- D20 – Isometrik digambar prosedural dengan SVG (kotak berwarna). Cukup untuk fondasi dan mudah diganti sprite; kehalusan ilustrasi setara game komersial butuh aset dari seniman.
- D21 – Satu petak = ±36 m² (6×6 m) untuk menghitung luas lahan.
- D22 – Lahan parkir dan kavling dipasang menjauh dari lebar maksimum kost (5 kamar/lantai); diuji.
- D23 – "Fasilitas" tidak lagi di navigasi bawah (isinya sama dengan penampang kamar); kembali sebagai fitur sungguhan di M6. Navigasi: Peta, Kost, Calon penghuni, Penghuni, Keuangan.

## 13. Sistem kejadian (M3)

Kejadian = data murni (`src/data/events/*.ts`, panduan penulisan di `docs/EVENTS.md`) yang dijalankan mesin di `src/engine/events/`.

**Pemilihan cerdas, bukan acak buta** (`runtime.ts`): tiap hari ada peluang kejadian baru (±0,12/hari × kesulitan: mudah 0,8; normal 1; sulit 1,3; maks. 3 menunggu; hasil ukur ±4 kejadian per bulan permainan). Kandidat = kejadian yang (1) lolos syarat dunia (musim, kas, hunian, bendera, kondisi kamar...), (2) tidak sedang cooldown, (3) punya subjek yang cocok (penghuni/kamar/tetangga yang memenuhi syarat). Bobot = bobot dasar × dorongan musim (jendela sempit seperti Lebaran/Natal dapat pengali besar, maks. 14×; musim hujan hampir tidak) × pengali konteks (`boost`) ÷ (1 + 0,2 × berapa kali sudah muncul) × 0,55 untuk tiap kejadian sekategori di 3 terakhir. Lalu diundi dengan RNG seeded.

**Satu kejadian = percakapan:** muncul sebagai chat dari penghuni/pihak terkait, waktu otomatis berhenti, pemain memilih jawaban (ada biaya, risiko hasil acak berbobot). Dibiarkan sampai kedaluwarsa → akibat `ignore`. Hasil masuk Pesan sebagai catatan. Kas tidak cukup → pilihan berbiaya mati.

**Konsekuensi** (14 jenis efek): uang (× inflasi), reputasi, kepuasan, stres, memori (→ kedekatan jangka panjang), kondisi/kebersihan kamar, sakit, pamit/diusir, bendera dunia, janji, kebiasaan terbongkar, hubungan antar penghuni.

**Rantai cerita:** efek `chain` menjadwalkan kejadian lanjutan (mewarisi subjek); dibatalkan bila orangnya sudah pindah. Bendera bebas `x_…` mengingat keputusan lama.

**Janji perbaikan:** efek `promise` mencatat janji ke penghuni; dipenuhi lewat tombol Perbaiki di kamar (atau efek perbaikan kamar); ingkar → memori `janji_ingkar` (−14), kepuasan turun, penghuni menagih janji. Ini mewujudkan "keputusan lama berdampak lama".

**Bendera dunia** (`data/flags.ts`): berpengaruh nyata — banjir/viral/hoaks/saingan diskon mengubah laju calon penghuni; listrik naik/air krisis mengubah tagihan; mati listrik/polusi/kost akrab mengubah kepuasan dan stres harian.

**Kalender musiman** (`data/calendar.ts`): Ramadan, Lebaran, Idul Adha dihitung PERKIRAAN dari Idul Fitri 2026 dengan tahun hijriah 354,37 hari (bisa beda 1–2 hari dari sidang isbat); Imlek dari tabel 2026–2035; tahun ajaran, ujian, Natal, Agustusan, dll. dari tanggal tetap. Musim juga mengubah laju calon penghuni: tahun ajaran ×2, Lebaran ×0,3, akhir tahun ×0,7.

**Teks:** semua teks kejadian ditulis di berkas data dan otomatis didaftarkan ke kamus i18n (`ev.<id>.…`), jadi bahasa lain cukup menyediakan kamus dengan kunci yang sama.

**Pengujian:** `events.test.ts` memvalidasi tiap kejadian (struktur, rentang efek, bendera, rantai tak yatim, placeholder sesuai subjek); `event_runtime.test.ts` menguji mesin; `event_content.test.ts` menjalankan SETIAP hasil dari SETIAP pilihan pada state nyata dan mensimulasikan 2 tahun × 3 seed dengan pemain yang menjawab; `events_release.test.ts` menjaga target rilis (≥100 acak, ≥25 lanjutan, sebaran kategori).

**Keputusan:**
- D24 – Kejadian ditulis sebagai data dengan DSL kecil, bukan skrip: konten bisa ditambah ribuan tanpa menyentuh logika, dan divalidasi otomatis.
- D25 – Janji adalah sistem tersendiri (bukan sekadar efek kepuasan) supaya pemain bisa benar-benar menepati atau mengingkari.
- D26 – `rift` (hubungan antar penghuni) sementara memengaruhi kepuasan dan stres kedua pihak; M5 menggantinya dengan graf hubungan. **Diselesaikan di M5 (D37).**
- D27 – Kamar 12 m² kini ber-AC (listrik ikut naik saat penghuni di kamar) supaya kejadian AC bocor dan lonjakan tagihan punya dasar di simulasi.

**Isi rilis M3:** 182 kejadian = 141 acak + 41 lanjutan (perbaikan 25, alam 10, sosial 15, keamanan 9, ekonomi 12, penghuni 40, musiman 18, langka 12). Ditulis paralel oleh empat penulis dengan kontrak `docs/EVENTS.md` dan divalidasi otomatis.

**Hasil ukur keseimbangan** (12 simulasi × 3 tahun, semua kesulitan dan jenis kost, pemain menjawab otomatis): ±4,2 kejadian/bulan; 158 dari 182 kejadian pernah muncul (yang tidak muncul hampir semuanya lanjutan dengan syarat sempit atau kejadian yang butuh kondisi buruk ekstrem); kejadian paling sering hanya ±1,5% dari semua; 15 dari 18 kejadian musiman muncul.

**Pelajaran pengukuran:**
- D28 – Riwayat kejadian dibatasi 100 entri terakhir, jadi statistik jangka panjang harus memakai `events.seen` (hitungan lengkap). Ukuran pertama yang memakai riwayat salah (tampak 2,8/bulan).
- D29 – Tanpa dorongan musim, kejadian musiman nyaris tidak pernah muncul karena hanya eligible ±30 hari/tahun dan bobotnya tenggelam di antara ±100 kandidat lain. Dorongan = 0,5 ÷ porsi hari musim aktif (batas 1–14×).
- D30 – Laju dasar 0,25/hari terasa terlalu padat (±8,7/bulan = satu keputusan tiap ±3 detik di 1×); 0,12 dipilih.

**Keterbatasan yang diketahui:**
- Kebisingan, kulkas, kamar mandi, dan sejenisnya baru berupa kejadian; sistem fisiknya (antrean kamar mandi, kulkas bersama) menunggu M5/M6.
- ~~Aturan kost dirujuk di cerita tetapi belum ada editornya~~ — editor aturan hadir di M4. Teks kejadian lama masih ditulis seolah aturan umum; kejadian yang bereaksi terhadap aturan (kondisi `rule` di DSL) belum ada.
- Libur Islam dihitung perkiraan (±1–2 hari dari ketetapan resmi).

## 14. Pemasaran, calon penghuni, reputasi, aturan (M4)

**Pemasaran** (`data/marketing.ts`, `systems/marketing.ts`): empat saluran berbayar di muka dan berdurasi — spanduk, brosur kampus, info di grup kerja, iklan di aplikasi kost. Tiap saluran mengalikan peluang calon penghuni datang; brosur kampus dan grup kerja juga menggeser bauran pekerjaan (bobot `occ`). Iklan aplikasi efektivitasnya mengikuti kebersihan/kondisi kamar dan rata-rata ulasan (foto iklan yang bagus). Total pengali dibatasi `MARKETING_CAP` = 2,6. Tiap calon mencatat `source` (saluran yang mendatangkannya) supaya pemain bisa menilai iklan mana yang manjur.

**Calon penghuni:** perintah `screen_prospect` (tanya-tanya) sekali per calon membuka sebagian sifat dan kebiasaan (kebiasaan tersembunyi lebih sulit terungkap) plus petunjuk keandalan bayar, tapi 80% akurat dan calon yang tak sabar bisa tersinggung lalu batal (`(1 − sabar) × 25%`). Kartu calon memberi peringatan bila kebiasaan yang terungkap bertentangan dengan aturan.

**Aturan kost** (`data/rules.ts`, `systems/rules.ts`): lima aturan — tamu, jam malam, merokok, hewan, masak — masing-masing 2–3 opsi dengan tingkat keketatan 0/1/2. Pengaruhnya:
- Kedatangan calon: pengali `1 − 0,04 × (total keketatan − 4)`, dibatasi 0,75–1,2 (aturan bawaan = netral). Calon dengan kebiasaan yang jelas dilarang keras (tingkat 2) sering urung melamar; kebiasaan tersembunyi lolos.
- Kepuasan: faktor `sat.rules` (kebiasaan yang dibatasi bikin kesal; pendiam/religius/rapi senang dengan aturan ketat; yang ramah tidak suka aturan tamu ketat) dan `sat.order` (pelanggaran yang dibiarkan mengganggu yang lain).
- Pelanggaran: tiap awal bulan penghuni yang kebiasaannya bentrok bisa melanggar, peluang naik bila kepatuhan rendah. `warn_tenant` (tegur) menutup pelanggaran dan menaikkan kepatuhan, dengan harga kecil pada kepuasan dan kedekatan. Dibiarkan, kepatuhan pelanggar turun dan reputasi ikut tergerus.
- Kebisingan: jam malam meredam gitar/musik keras pada penghuni yang patuh (`nightNoise(t, weekend, rules)`).

**Reputasi** (`systems/reputation.ts`): bukan lagi angka yang hanya digeser kejadian. Tiap bulan reputasi bergerak 15% ke arah `reputationFactors()` = 50 + kepuasan rata-rata + kondisi kamar + ulasan + harga vs pasar − pelanggaran terbuka. Efek `rep` dari kejadian jadi dorongan sementara yang meluruh sendiri (paruh ±4 bulan). Ulasan ditulis penghuni yang pindah (kecuali yang kabur; yang diusir maksimal 2 bintang), disimpan 30 terakhir.

**Kenaikan sewa penghuni lama:** `raise_rent` 5/10/15%, pemberitahuan 30 hari, jeda minimal 180 hari sejak masuk atau kenaikan terakhir. Penghuni langsung turun kepuasannya dan mencatat memori `sewa_naik`; bila sewa baru melewati ±115% anggarannya, 50% langsung pamit.

**UI:** lembar *Calon* kini bertab (Calon | Pemasaran); lembar *Juragan* bertab (Juragan | Reputasi | Aturan). Rute dev `?sheet=iklan|reputasi|aturan`. Detail penghuni punya tombol Tegur dan Naikkan sewa.

**Migrasi:** `SAVE_VERSION = 4`; `v3to4` mengisi `rules`, `campaigns`, `reviews`, serta `rentNotice`, `lastRaiseDay`, `openViolations` pada tiap penghuni.

**Keputusan M4:**
- D31 – Aturan diperlakukan sebagai pertukaran, bukan "makin ketat makin baik": longgar = lebih banyak calon tapi kost kurang tertib; ketat = sebaliknya. Aturan bawaan dibuat netral supaya keseimbangan M3 tidak bergeser.
- D32 – Reputasi diturunkan dari kenyataan (kepuasan, kamar, ulasan, harga, ketertiban) dan bergerak pelan, agar sulit dimanipulasi dengan satu keputusan dan kejadian tidak mengunci reputasi selamanya.
- D33 – Iklan berbayar di muka dan tidak bisa dikembalikan; efek berhenti persis saat masa berlaku habis. Tanpa "iklan otomatis" supaya pemain sadar akan biaya.
- D34 – Hasil tanya-tanya sengaja tidak sepenuhnya benar (keandalan 80% akurat, sifat 75% terungkap) — informasi murah tapi tidak pernah pasti.
- D35 – Urutan sistem: `rules` setelah `tenants` dan sebelum `wellbeing`; `reputation` setelah `prospects` dan sebelum `finance`, supaya reputasi memakai ulasan dan kepuasan hari itu.
- D36 – Kenaikan sewa dibatasi waktu (180 hari) dan besaran (≤15%) daripada dibuat bebas, agar tidak jadi tombol "naikkan semua sewa" tanpa risiko.

**Keterbatasan yang diketahui:**
- Keseimbangan masih longgar (D11): simulasi pemain lalai dengan sewa 1,5× pasar tetap berhunian ±100% dan reputasi ±68 setelah 2 tahun, karena jasa kebersihan bulanan menjaga kamar dan calon menerima tawaran. Penyesuaian dijadwalkan di M9.
- Belum ada kejadian yang bereaksi terhadap aturan tertentu (mis. "aturan tamu ketat → penghuni protes"); butuh kondisi `rule` di DSL kejadian.
- Reputasi belum memengaruhi harga pasar yang bisa ditarik (sewa premium) — direncanakan bersama ekonomi dinamis di M7.

## 15. Sosial, konflik, acara komunitas (M5)

**Graf hubungan** (`systems/social.ts`): tiap pasangan penghuni yang masih tinggal punya `Relation.affinity` (-100…100) di `state.relations` (kunci `idA|idB`, id terurut). Kedekatan **tidak diundi**: ia bergerak pelan (±1,2% per hari × seberapa sering berpapasan) menuju `compatibility()` pasangan itu, jumlah dari daerah/agama/pekerjaan/usia yang sama, kecocokan sifat (rapi vs jorok −14, pemarah −8, ramah+ramah +8, dst.), kebisingan antar tetangga kamar, dan "kimia" tetap tiap pasangan (hash id, ±22) supaya ada pasangan yang klik atau tidak tanpa alasan jelas. Skala dikali 1,5 dan dibatasi ±70. Dari ukur 8 seed × 400 hari: ±15 pasangan, ±3 akrab (≥25), ±1,5 renggang (≤-25), musuh terang-terangan (≤-40) jarang. Hubungan penghuni yang pindah dibuang.

**Dampak graf:**
- Kepuasan: faktor `sat.social` (sahabat tetangga menyenangkan, musuh serumah menyiksa dengan bobot 1,4× lebih besar; tetangga kamar berbobot penuh, yang lain separuh; pemalu merasakannya lebih sedikit).
- Reputasi: faktor `rep.social` = keakraban rata-rata × 0,12 (±5).
- Saat penghuni pindah (`onTenantLeft`): sahabat (≥40) kehilangan (stres +6, kepuasan −5, 18% ikut pamit "tidak betah"); musuh (≤-40) justru lega. Permusuhan terang-terangan diberitakan tetangga satu kali per bulan (40%).
- Bendera `kost_akrab` / `kost_tegang` menggeser semua pasangan ±0,15 per hari.

**Kejadian hubungan** (`data/events/hubungan.ts`, 10 acak + 1 lanjutan): DSL baru `subject.relation {min,max}` memilih pasangan berdasarkan graf (konflik di antara yang renggang, kejadian hangat di antara yang akrab); efek `rift` sekarang mengubah graf (v × 1,5) dan efek `relocate` memindahkan penghuni ke kamar kosong yang jauh dari lawannya. Isi: cekcok lorong, gosip, pinjam barang tak balik, tuduhan kehilangan, merawat teman sakit, belajar bareng, nongkrong malam, naksir sesama penghuni → putus atau lanjut (rantai), kubu grup chat, kejutan ulang tahun.

**Acara bersama** (`data/gatherings.ts`, perintah `host_gathering`): makan bersama, arisan, nobar, kerja bakti, pengajian. Berbayar (tetap + per kepala), ada masa tunggu, dan butuh minimal penghuni tertentu. Peserta ditentukan peluang hadir per orang (sifat ramah/pendiam, rapi/jorok, religius); pasangan peserta yang kedekatannya <−30 malah cekcok (kedekatan turun 0,7× nilai acara, stres naik). Kerja bakti juga menambah kebersihan semua kamar. Kurang dari 2 peserta = acara sepi tanpa efek.

**Pindah kamar** (`move_tenant`): memindahkan penghuni ke kamar kosong yang cocok (jenis putra/putri tetap dihormati), tagihan terbuka ikut pindah, kepuasan turun 2. Alat utama memisahkan dua musuh yang bertetangga.

**UI:** lembar *Penghuni* kini bertab (Penghuni | Hubungan | Acara); detail penghuni menampilkan hubungannya dan pilihan pindah kamar; ada saran "musuh serumah" dan "sudah lama tanpa acara". Rute dev `?sheet=hubungan|acara`.

**Migrasi:** `SAVE_VERSION = 5`; `v4to5` hanya menambah `relations: {}` dan `community: { lastHeld: {} }` — hubungan dibentuk ulang sistem sosial dari kecocokan saat save lama dimuat.

**Keputusan M5:**
- D37 – Kedekatan diturunkan dari kecocokan lewat gerak pelan, bukan diundi, agar konflik bisa diprediksi dan dicegah (mis. jangan sebelahkan si rapi dan si jorok), tetapi tetap bisa digeser keputusan pemain lewat `rift` dan acara.
- D38 – Hanya satu sumber kebenaran: kejadian tidak lagi menyentuh kepuasan lewat `rift`; kepuasan membaca graf lewat `sat.social`. Mencegah hitung ganda.
- D39 – "Kimia" pasangan memakai hash id (bukan RNG) supaya tetap sama setelah save/load dan tidak mengganggu urutan angka acak sistem lain.
- D40 – Dua musuh yang dikumpulkan di acara sengaja dihukum, supaya acara bukan tombol "naikkan keakraban" tanpa risiko.
- D41 – `relocate` tidak gagal keras bila tak ada kamar kosong; kejadian yang mengandalkannya diberi `world.minVacant: 1`.

**Keterbatasan yang diketahui:**
- Graf hanya berisi pasangan; belum ada kelompok/geng, ketua kost, atau pengaruh sosial yang menular (rumor yang menyebar antar penghuni).
- Belum ada interaksi dengan warga luar (RT, tetangga) di graf; itu tetap lewat kejadian kategori sosial.
- Hanya sebagian kejadian lama yang memakai `relation`; kejadian penghuni lama masih memilih pasangan acak.
- Ambang sahabat/musuh (±40) dan kecepatan gerak kedekatan masih perlu disetel di M9.

## 16. Karyawan, renovasi, fasilitas, listrik dan air (M6)

**Fasilitas kamar dan renovasi** (`data/upgrades.ts`, `systems/facilities.ts`, perintah `buy_upgrade`): 12 peningkatan per kamar — kipas, AC, meja, lemari, jendela, ventilasi, pemanas air, LED, keran hemat, kamar mandi dalam, cat ulang, renovasi total. Yang `days: 0` langsung jadi; sisanya jadi `room.renovation {id, untilDay}`: kamar tak ditawarkan ke calon penghuni dan tak bisa jadi tujuan pindah, penghuninya terganggu tiap hari (kepuasan −0,8, stres +1), lalu selesai dengan pesan dari tukang. Biaya mengikuti inflasi. Nilai fasilitas untuk kepuasan ada di `FACILITY_VALUE`; `FACILITY_PREMIUM` menaikkan harga wajar kamar (AC +10%, pemanas air +4%, dst.) sehingga sewa yang naik karena fasilitas tidak dianggap kemahalan.

**Fasilitas bersama** (`data/common.ts`, perintah `build_common`, disimpan di `Property.common`): dapur bersama, mesin cuci, CCTV, wifi cepat, parkir, jemuran atap, taman. Tiap fasilitas punya biaya bangun, perawatan bulanan, beban listrik/air, daya tarik (`appeal`, maks +6 reputasi lewat `rep.facilities`), dan efek: pengali calon penghuni (wifi 1,08; parkir 1,06; taman 1,04), pengali kejadian keamanan (CCTV 0,6), dan kepuasan per penghuni yang bergantung pada orangnya (parkir untuk ojol +3, wifi untuk mahasiswa/freelancer +3, mesin cuci untuk pekerja +2,5; jumlahnya dibatasi +8 sebagai faktor `sat.common`). Dapur bersama menghemat listrik dan kekotoran penghuni yang masak di kamar (×0,5). Lahan parkir di peta kini bisa dibangun dari lembar parkir, dan papannya berubah.

**Listrik dan air:** air kini per kamar (`waterMonth`/`waterLast`, m³): `dailyWater` bergantung pada seberapa lama penghuni di rumah, kamar mandi dalam, dan kebiasaan masak; tagihan = abonemen + (area bersama + fasilitas + Σ kamar) × tarif m³ × inflasi. Listrik kini memperhitungkan pemanas air, LED (×0,88), dan beban fasilitas bersama. Keuangan menampilkan kartu pemakaian per kamar dengan penghuni paling boros.

**Karyawan** (`data/staff.ts`, `systems/staff.ts`): empat peran, maksimal satu per peran. Calon disegarkan tiap awal bulan untuk posisi yang kosong; gaji diminta = gaji dasar × (0,8 + 0,35 × kecakapan) × inflasi.
- Petugas kebersihan: +1,3 × kecakapan kebersihan/hari di semua kamar; menggantikan jasa kebersihan bulanan (tagihan dan pemulihan bulanan dihentikan).
- Tukang: kondisi kamar di bawah 85 naik pelan; biaya `repair_room` turun hingga 40%.
- Satpam: peluang kejadian keamanan turun hingga 45%, penghuni kabur 50% lebih jarang, +1,2 kepuasan (`sat.staff`).
- Pengelola: telat bayar dipersingkat hingga 40%, +1,0 kepuasan.
Gaji masuk `computeMonthlyBills` (kategori `gaji`; fasilitas bersama = `perawatan`). Tiap awal bulan, kesetiaan bergeser sesuai gaji dibanding pasar (`(rasio − 0,95) × 40`, −10 bila kas minus); di bawah 25 mereka berhenti dengan peluang 50% per bulan. `raise_wage` (+10%) menambah kesetiaan 12. Sistem staf dijalankan setelah keuangan agar gaji bulan lalu tetap terbayar.

**UI:** tombol *Toko* kini nyata (tab Kamar | Bersama; juga dibuka dari lembar kamar); lembar *Juragan* punya tab Karyawan; kartu listrik dan air di Keuangan; lembar kamar menampilkan fasilitas dan status renovasi.

**Migrasi:** `SAVE_VERSION = 6`; `v5to6` menambah `staff`, `staffCandidates`, `Property.common`, serta `waterMonth`, `waterLast`, `renovation` di tiap kamar.

**Keputusan M6:**
- D42 – Gaji karyawan sengaja kecil (paruh waktu/harian, 500–800 rb dasar): percobaan pertama dengan gaji penuh (1,6–2,3 jt) membuat kas minus sejak bulan pertama, kesetiaan anjlok, dan semua berhenti dalam setahun. Kost 6 kamar tidak mampu menggaji penuh.
- D43 – Petugas kebersihan harus lebih kuat dari jasa bulanan yang digantikannya (jasa ±35 poin/bulan ≈ 1,2/hari), kalau tidak ia hanya biaya tambahan; pengali 1,3 × kecakapan dipilih lewat uji.
- D44 – Renovasi memakai waktu pengerjaan (kamar terkunci, penghuni terganggu) sebagai harga di luar uang, agar pemain tidak merenovasi semua kamar sekaligus tanpa konsekuensi.
- D45 – Fasilitas menaikkan harga wajar (`FACILITY_PREMIUM`), bukan hanya kepuasan, supaya naikkan sewa setelah berinvestasi terasa adil bagi penghuni dan menutup biaya.
- D46 – Efek karyawan dibaca lewat fungsi kecil (`staffSkill`, `commonEffects`) di titik yang relevan (peluang kejadian, biaya, keterlambatan) dan bukan sistem otomatis baru, agar mudah dites dan tak mengganggu urutan angka acak.

**Keterbatasan yang diketahui:**
- Warung, hias kost, dan stok (galon, gas, token) ditunda: tombolnya tetap pratinjau. Pemakaian listrik juga belum punya meteran token yang bisa habis sendiri.
- Efek karyawan dan fasilitas hampir tak terlihat di rata-rata (kepuasan ±80, reputasi ±77 tanpa apa pun), karena keseimbangan dasar masih terlalu aman (D11). Satpam+pengelola setahun memangkas kas ±1 jt/bulan tanpa selisih kepuasan yang berarti pada uji 2 tahun; perlu disetel di M9 bersama kejadian yang lebih menggigit.
- Fasilitas hanya tambah-bangun: belum ada perawatan yang bisa tertunda, rusak, atau dijual.
- Belum ada THR/gaji ke-13 maupun pemogokan karyawan; kesetiaan hanya bergantung pada gaji dan kas.

## 17. Ekonomi dinamis, saingan, pinjaman, investasi (M7)

**Pasar dinamis** (`systems/economy.ts`, `state.market`): rezim `normal` / `boom` / `resesi` berganti tiap 4–10 bulan (bobot peralihan di `NEXT_WEIGHTS`; resesi dan boom tidak langsung bertukar). Tiap awal bulan `rentIndex` (0,8–1,25) dan `demandIndex` (0,6–1,4) bergerak 25% menuju sasaran rezim ditambah derau kecil; boom: sewa ×1,12 dan minat ×1,22, resesi: ×0,90 dan ×0,74. Efeknya: harga pasar rata-rata (`marketAverageRent`, dipakai menilai kewajaran harga di kepuasan dan reputasi), kedatangan calon penghuni (× `demandIndex`), penghasilan penghuni (boom ×1,03, resesi ×0,94) dan peluang uang masuk telat (resesi ×1,4), serta nilai lahan. Pergantian rezim diberitakan lewat pesan. Hasil ukur 8 seed × 2 tahun: ±57% waktu normal, ±27% resesi, ±16% boom.

**Kost saingan** (`data/rivals.ts`, `state.rivals`): tiga saingan dengan strategi berbeda — Kost Pak Joko (murah, digambar di peta), Griya Anyar (mewah), Kost Putri Melati Indah (seimbang). Tiap bulan mereka menyesuaikan harga ke pasar × strategi, kualitasnya naik acak (hingga 98), hunian dan reputasinya bergerak sesuai daya tarik relatif, dan saingan yang sepi memasang promo 30 hari (harga efektif ×0,85). `attractiveness` = 0,4 reputasi + 0,35 kualitas + 0,25 kewajaran harga. Kedatangan calon dikali `competitionMult` = (daya tarik kita ÷ rata-rata semua kost)^1,3, dibatasi 0,6–1,5. Penghuni dengan kepuasan <50 bisa dibajak saingan yang jauh lebih menarik (alasan pindah baru `pindah_saingan`, dihitung sebagai kepergian buruk untuk ulasan). Lembar Investasi → Peringkat menampilkan urutan semua kost.

**Pinjaman** (`data/loans.ts`, `systems/loans.ts`, `state.loans`, `state.credit` 0–100): tiga jenis. *KUR bank*: 0,92%/bulan, tenor 12/24/36, batas 10 jt + 1,2 jt × skor kredit, butuh kredit ≥40 dan reputasi ≥40, admin 1%. *Koperasi*: 1,8%/bulan, 6/12 bulan, batas 8 jt + 240 rb × kredit, kredit ≥20. *Pinjol*: 25% untuk satu bulan, batas 5 jt, tanpa syarat. Cicilan anuitas ditagih otomatis tiap awal bulan (bunga masuk laporan bulan lalu sebagai `bunga`; pokok langsung mengurangi kas dan bukan pengeluaran, agar laba bersih tidak terdistorsi). Kas kurang = cicilan terlewat: denda 2%, kredit −8. Pinjol terlewat bergulir dengan pokok ×1,2, kredit −7 lagi, reputasi −2, stres semua penghuni +6 (penagih datang ke kost). Bank/koperasi yang terlewat tiga kali berturut-turut macet: utang ×1,15, kredit maksimal 5, reputasi −5, kepuasan penghuni −4. Lunas menambah kredit 5; bayar tepat waktu 2.

**Investasi** (`data/invest.ts`, `systems/invest.ts`, `state.holdings`): tujuh lahan di peta (`LOTS`) bisa dibeli; nilainya = harga dasar × inflasi × (0,85 + 0,3 × `rentIndex`), dijual dengan potongan 3%. Di atas lahan bisa dibangun *kontrakan* (60 jt, ±1,1 jt/bulan × pasar × hunian) atau *kost cabang* (120 jt, butuh reputasi 60 dan pengelola; pendapatan = 6 kamar × rata-rata sewa kita × hunian yang bergantung pada persaingan dan pasar, 60% tanpa pengelola). Laba tercatat tiap bulan di laporan (`sewa_investasi`, `biaya_investasi`). Kekayaan bersih = kas + nilai aset − utang. Lahan milik pemain digambar di peta (papan hijau, rumah kontrakan/cabang).

**UI:** tombol *Pinjaman* dan *Investasi* kini nyata. Investasi bertab Aset | Pasar | Peringkat; lembar lahan di peta memakai komponen yang sama (`LotActions`). Profil juragan menampilkan kekayaan bersih. Rute dev `?sheet=pinjaman|investasi|pasar|peringkat`.

**Migrasi:** `SAVE_VERSION = 7`; `v6to7` menambah `market`, `rivals` (dari harga pasar saat itu), `loans`, `credit` (50), dan `holdings`.

**Keputusan M7:**
- D47 – Ekspansi disederhanakan: cabang kost adalah aset abstrak (pendapatan dihitung, bukan disimulasikan penghuni per penghuni). Mendukung banyak properti penuh menyentuh hampir seluruh UI dan sistem yang kini mengasumsikan `properties[0]`; ditunda.
- D48 – Pokok cicilan tidak masuk buku kas sebagai pengeluaran (hanya bunga dan denda), supaya "laba bersih" tetap berarti dan sama dengan sebelum ada pinjaman.
- D49 – Pinjol sengaja menggoda dan berbahaya: cair seketika tanpa syarat tapi satu kali telat memicu penagih, reputasi turun, dan utang bergulir naik 20%. Menjadi jebakan bagi pemain yang kasnya minus.
- D50 – Saingan kuat di awal (kualitas 52/82/68) supaya pemain yang tak berbuat apa-apa berada di tengah klasemen (±peringkat 2); percobaan pertama dengan kualitas 42/74/58 membuat pemain selalu peringkat 1 (rata-rata 1,1).
- D51 – Pasar memengaruhi hal yang sudah ada (kewajaran harga, kedatangan, penghasilan) daripada menambah mekanik terpisah, agar pemain merasakan resesi lewat angka yang sudah ia pantau.
- D52 – Batas waktu tes dinaikkan ke 30 detik (`vite.config.ts`): tes simulasi panjang sesekali melewati 5 detik saat mesin sibuk.

**Keterbatasan yang diketahui:**
- Satu properti penuh: cabang dan kontrakan tidak bisa dikelola per kamar, tak ada penghuni atau kejadian di sana.
- Kawasan terkunci ("Kawasan Baru") belum bisa dibuka; tombol Misi, Hias kost, dan Warung masih pratinjau.
- Skor kredit hanya dipengaruhi cicilan; belum ada penilaian bank terhadap pendapatan atau aset, dan tak ada penyitaan.
- Saingan tidak bereaksi langsung pada tindakan pemain (mis. mengikuti harga kita); mereka hanya bergerak menurut pasar dan strateginya.
- Baseline masih terlalu aman (D11): pemain yang tak berbuat apa-apa tetap berhunian ±96% dan reputasi ±75.

## 18. Layout lebar dan poles visual kota

**Layout lebar** (`styles.css`, blok `@media (min-width: 900px) and (min-height: 540px)`): di desktop/tablet landscape peta memenuhi layar; HUD atas melebar dan berpusat di area yang tersisa; tombol samping dan navigasi bawah lebih besar; lembar tidak lagi naik dari bawah tetapi menjadi **panel samping kanan** yang tidak menutup peta (latar transparan dengan `pointer-events: none`, jadi peta tetap bisa digeser dan bangunan diketuk saat panel terbuka). Lebar panel disimpan di variabel CSS `--drawer-w`, dan `.phone.has-sheet` menetapkan `--drawer` sehingga HUD, tombol kanan, kontrol zoom, dan navigasi bergeser menghindar. Penampang kamar disesuaikan ke tinggi layar. Di bawah 900px tampilan HP tidak berubah. Zoom awal peta di layar lebar sedikit dibesarkan.

**Isi kota** (`data/world.ts`, `ui/world/`): semua gambar prosedural buatan sendiri, penempatannya berupa data yang divalidasi tes (`tests/world.test.ts`):
- Lampu jalan (`lampPositions`, ±28) di sisi luar trotoar tiap 3 petak; cahayanya (`LampGlows`) digambar di lapisan SVG kedua **di atas** lapisan gelap malam dengan `mix-blend-mode: screen`, sehingga tampak menyala.
- Perabot jalan (`propList`): semak, bangku di taman, tong sampah, ditempatkan otomatis di rumput dekat trotoar tanpa menimpa bangunan, lahan, atau pohon.
- Pejalan kaki (`WALKERS`, 8 orang) mondar-mandir di trotoar lewat animasi CSS; awan tipis melintas di siang hari.
- Bangunan: bayangan jatuh (makin panjang untuk gedung tinggi), pintu, jendela di dua sisi (sebagian menyala di malam hari lewat kelas CSS `win lit` dan variabel `--night`), kanopi toko, tandon air dan AC di atap datar, rusuk atap limas.
- Kost: balkon berpagar tiap lantai, tandon air di atap, motor penghuni yang parkir di depan (jumlah dan warna mengikuti penghuni), dan jendela kamar terisi yang bercahaya di malam hari (`KostGlow`).

**Keputusan:**
- D53 – Layar lebar dibuat murni lewat CSS dan satu kelas (`has-sheet`), tanpa memecah komponen: tampilan HP dan desktop memakai komponen yang sama sehingga tidak ada dua UI yang harus dijaga.
- D54 – Cahaya malam digambar di lapisan terpisah di atas penggelap, bukan dengan menggelapkan tiap kelompok gambar, karena filter pada grup SVG besar mahal saat peta digeser.
- D55 – Benda kecil (lampu, perabot, pejalan kaki) berdata dan diuji tidak menimpa apa pun, mengikuti prinsip lama bahwa isi peta adalah data. Pejalan kaki digambar di depan semua bangunan (tanpa urutan kedalaman) karena posisinya terus berubah; efek sampingnya ia kadang tampak sedikit di depan bangunan yang seharusnya menutupinya.
- D56 – Gaya kost saingan referensi (gedung 5 lantai yang dibangun per lantai, kota lain, permata, iklan, login) tidak ditiru; hanya susunan HUD dan nuansa ramainya yang menjadi acuan.

**Keterbatasan:** gedung kost masih 2 lantai tetap; gambar tidak memakai aset bitmap sehingga kerapatan detail lebih rendah dari game komersial; pejalan kaki tidak berinteraksi dengan penghuni atau kejadian.

## 19. Level, misi, warung, hias kost (bagian dari M8)

**Level dan XP** (`data/progress.ts`, `systems/progress.ts`): `state.progress.xp` → level 1–15 (`LEVEL_XP`). XP datang dari tindakan yang berhasil (`COMMAND_XP`: menerima penghuni 4, memasang fasilitas 6, membangun 10, dst., ditambahkan di `applyCommand` sehingga semua jalur — UI, tes, skrip dev — sama), dari bonus bulanan (25 + hunian × 25 + 15 bila untung), dan dari hadiah misi. Naik level memunculkan pesan, dan melewati gerbang menyebut fitur yang terbuka. Gerbang: **Hias kost Lv2, Warung Lv3, Investasi lahan Lv5, Kost cabang Lv8**, ditegakkan di perintah (`err.need_level`) dan ditampilkan di UI. Hasil ukur 6 seed: Lv3 ±bulan ke-3, Lv5 ±bulan ke-7, Lv7 ±tahun pertama, Lv9 ±tahun kedua.

**Misi:** 17 misi sekali selesai (`MISSIONS`) dengan `value(state)` dan `goal(state)` murni dari keadaan permainan atau penghitung tindakan (`state.stats`): isi semua kamar, pasang iklan, tanyai 3 calon, acara pertama, fasilitas pertama, hias kost, rekrut karyawan, untung 3 bulan, reputasi 60/80, kepuasan 80, bangun warung, kas 30 jt, bertahan setahun, beli lahan, peringkat 1, kekayaan 100 jt. Hadiah uang + XP diambil lewat `claim_mission` (sekali); pemain diberi pesan satu kali saat misi tercapai, dan tombol Misi menampilkan jumlah hadiah yang siap diambil.

**Warung** (`data/warung.ts`, `systems/warung.ts`): 3 tingkat (warung kecil 5 jt → laundry dan galon 4 jt → katering 8 jt). Tiap awal bulan pendapatan = Σ penghuni belanja (≈ 6% kas penghuni, 40–260 rb) × pengali tingkat × minat pasar × (0,88 + 0,12 × keandalan bayar; yang bokek ngutang) dikurangi bahan 55%; masuk laporan sebagai `warung` dan `bahan_warung`. Penghuni mendapat kepuasan +1,5/+2,2/+3 (faktor `sat.warung`, hemat 60%). Kios warung di penampang kamar hanya digambar bila sudah dibangun.

**Hias kost** (`data/decor.ts`, `systems/decor.ts`): poster peraturan (kepatuhan semua penghuni +5 dan pelanggaran ×0,8), pot tanaman, lampu taman (keamanan ×0,9), mural; ganti warna cat (5 pilihan) dan gaya papan nama (3 pilihan) berbayar dan terlihat di peta dan penampang kamar. Hiasan menambah daya tarik (`appealTotal`, ikut reputasi dan peringkat) dan kepuasan kecil (`sat.decor`, maks +4).

**Migrasi:** `SAVE_VERSION = 8`; `v7to8` menambah `progress` (XP awal ±45 per bulan bermain, maks 600, supaya save lama tidak mulai dari nol), `stats`, `missions`, `warung`, `decor`.

**Keputusan:**
- D57 – XP diberikan di `applyCommand`, bukan di tiap sistem, supaya satu tempat menentukan "apa yang bernilai"; kekurangannya, tindakan yang tak lewat perintah (kejadian otomatis) tidak memberi XP.
- D58 – Misi dihitung dari keadaan nyata (bukan flag yang dipasang di mana-mana) sehingga misi yang sudah terpenuhi sebelum dibuka tetap terdeteksi, dan save lama mengikuti.
- D59 – Gerbang level dipasang pada fitur *baru* (hias, warung, investasi, cabang) dan tidak pada fitur lama, agar pemain lama tidak kehilangan apa yang sudah bisa mereka lakukan.
- D60 – Warung memakai keandalan bayar penghuni untuk piutang macet, sehingga penghuni bermasalah juga mengurangi laba warung.

**Keterbatasan:** misi hanya sekali selesai, belum ada misi harian atau berantai; level belum membuka kota lain; hasil karyawan dan fasilitas pada ukuran keseimbangan (D11) belum disetel.

## 20. Buku catatan, medali, cerita jangka panjang, dan warisan (M8 lengkap)

**Buku catatan & alumni** (`systems/journal.ts`, `ui/panels/JournalPanel.tsx`): kronik kost (`state.journal.entries`, maks 120 entri) mencatat pembukaan kost, penghuni keluar dengan alasan menonjol (`lulus`, `menikah`, `kabur`, `diusir`, `pindah_saingan`), pembelian lahan/pembangunan, warung, medali, alur cerita, dan pensiun. `alumniSummary` merangkum total penghuni, lulus/menikah vs pergi tak baik, penghuni terlama, serta laba bulanan terbaik; tab **Juragan → Catatan** juga menampilkan daftar mantan penghuni beserta lama tinggal dan kedekatan akhir.

**Pencapaian bermedali** (`data/achievements.ts`, `systems/achievements.ts`, `ui/panels/AchievementsPanel.tsx`): 14 medali dalam tiga tingkat — perunggu (+20 XP), perak (+40 XP), emas (+80 XP) — yang terbuka otomatis saat syarat terpenuhi (`achievementsSystem.onDay` & `onMonthStart` untuk laba di tengah resesi). Setiap medali mencatat tanggal terbuka, menambah entri catatan, mengirim kabar, dan memberi bonus XP.

**Cerita jangka panjang** (`data/events/cerita.ts`, `data/stories.ts`, `systems/stories.ts`, `ui/panels/StoriesPanel.tsx`): 4 alur cerita multi-bab (12 kejadian: 4 pemula `once: true` + 8 lanjutan `chain: true`) — *Lampu Kamar Tengah Malam* (mahasiswa skripsi), *Proyek di Ujung Gang* (pembangunan ruko), *Sorotan Media Kota* (liputan wartawan), dan *Paguyuban Juragan* (kerja sama pemilik kost kawasan). Keputusan menentukan cabang dan bendera akhir cerita (`x_story_*_end_*`), tercatat otomatis di tab **Misi → Cerita** dan buku catatan (+50 XP saat tuntas).

**Gaya juragan & warisan** (`data/legacy.ts`, `systems/legacy.ts`, `save/legacy.ts`, `ui/panels/LegacyPanel.tsx`):
- `juraganStyle` menghitung skor kehangatan, ketegasan, dan naluri bisnis dari cara mengelola kost untuk menetapkan gelar gaya (*Juragan Perintis*, *Pelindung Anak Kost*, *Juragan Tegas*, *Pebisnis Ulung*, *Juragan Merakyat*).
- Rapor warisan menghitung skor 0–1000 dari kekayaan bersih, reputasi, medali, kisah tuntas, kenangan alumni, dan lama mengelola untuk menentukan gelar (*Perintis Kost* → *Legenda Kost*).
- Setelah bertahan ≥ 365 hari atau mencapai Level 6, pemain dapat pensiun lewat perintah `retire_kost`. Arsip generasi disimpan terpisah di `LegacyStore` (`nge-kost:legacy`) dan membuka bekal permanen (*Nama Harum*, *Modal Warisan*, *Kepercayaan Bank*, *Tukang Langganan*) yang bisa diaktifkan saat memulai generasi baru di `StartScreen` tanpa mengganggu determinisme RNG.

**Migrasi:** `SAVE_VERSION = 9`; `v8to9` menambahkan `journal`, `achievements`, `stories`, dan `legacy`.

**Keputusan:**
- D61 – Bekal warisan diterapkan di `createNewGame` sesudah inisialisasi penghuni dan pesan awal tanpa menyentuh `ctx.rng`, agar seed yang sama tetap deterministik dan adil.
- D62 – Arsip generasi disimpan di kunci penyimpanan terpisah (`LegacyStore`) di luar slot save permainan tunggal, sehingga tetap bertahan meskipun slot permainan di-reset atau dimulai ulang.

## 21. Polesan akhir, balancing, 300+ kejadian, tantangan, dan audio (M9)

**Balancing (menyelesaikan D11):** jasa kebersihan bulanan diturunkan (`35 → 10`) dan peluruhan kondisi kamar dinaikkan (`0,03 → 0,055`/hari) agar perawatan rutin dan karyawan terasa dampaknya; efek tukang (`0,07 → 0,12 × skill`) serta satpam/pengelola pada kepuasan diperkuat; baseline target kepuasan diturunkan (`62 → 57`) dan sensitivitas harga (`sat.price` dan `priceFactor` calon penghuni) dipertajam sehingga kost mahal tanpa perawatan mulai kehilangan kepuasan, reputasi, dan calon penghuni.

**DSL `rule` & 305 kejadian:** `WorldCond` kini mendukung `rule: { id, minLevel?, maxLevel? }` (`conditions.ts`, divalidasi `tests/events.test.ts`). Ditambahkan 100 kejadian baru di `data/events/aturan.ts` (20 kejadian berbasis aturan tamu, jam malam, rokok, hewan, masak), `harian_a.ts` (40 kejadian perbaikan, alam, keamanan, ekonomi, musiman), dan `harian_b.ts` (40 kejadian penghuni, sosial, langka) sehingga total mencapai **305 kejadian**.

**Mode tantangan** (`data/challenges.ts`, `systems/challenges.ts`, `StartScreen.tsx`, `MissionsSheet.tsx`): tiga skenario berbatas waktu — *Kost Warisan Sepi* (180 hari), *Terlilit Utang* (365 hari), dan *Juara Kawasan* (540 hari) — lengkap dengan syarat awal khusus, chip progres di HUD, bonus +200 XP dan catatan saat menang.

**Audio & panduan awal:** `ui/audio.ts` (`SoundEngine` Web Audio API prosedural tanpa aset eksternal, tombol bisu 🔊/🔇 di HUD); `TipsSheet` kini memuat 5 langkah panduan awal yang dicek otomatis dari `GameState`; `vite.config.ts` memecah chunk `events-data` dan `vendor`.

**Migrasi:** `SAVE_VERSION = 10`; `v9to10` menambahkan `challenge: null`.

## 22. Ekspansi Gameplay v1.1

**Tambah kamar & Lantai 3** (`systems/expansion.ts`, `ui/sheets/TokoSheet.tsx`): di tab **Toko → Bangun**, pemain bisa menambah kamar baru (Standar 9 m² atau KM Dalam 12 m²) hingga maksimal 5 kamar per lantai (terbuka di Level 4, `GATES.ekspansi`) dan membangun **Lantai 3** berisi 3 kamar awal di Level 6 (`FLOOR3_LEVEL`). Setiap pembangunan memperbarui tetangga kamar (`linkNeighbors`) serta ukuran bangunan di peta (`KostBuilding`) dan penampang kamar (`Scene`).

**Buka Kawasan Baru** (`systems/expansion.ts`, `ui/world/draw.tsx`, `WorldSheets.tsx`): kawasan utara (`lk1..lk5`) dapat dibuka lewat tombol pada bangunan terkunci di peta saat Level 7 (`GATES.kawasan`), reputasi ≥ 65, dan kas cukup. Pembukaan menghapus kabut, mewarnai distrik menjadi hidup, serta memberi bonus +18% minat calon penghuni, +6% harga sewa pasar wajar, dan +15% omzet warung.

**Stok operasional & token PLN** (`data/supplies.ts`, `systems/supplies.ts`, `ui/sheets/StokSheet.tsx`): token listrik, galon air, dan gas elpiji (`0–100%`) berkurang tiap hari sesuai jumlah kamar terisi, penghuni, dapur, dan warung. Stok < 20% memicu pesan & saran; stok habis mengurangi kepuasan (`sat.supplies`: -2 per jenis habis, +2 bila semua ≥ 40%). Karyawan **Pengelola** otomatis mengisi ulang stok di bawah 15% jika kas cukup.

**Misi bulanan bergilir & Karyawan v2** (`systems/progress.ts`, `systems/staff.ts`, `StaffPanel.tsx`): tiap awal bulan lahir 1 misi bulanan deterministik (`createMonthlyMission` tanpa menyentuh `ctx.rng`). Karyawan kini dapat dilatih berbayar (`train_staff`, +0,15 kecakapan hingga 1,40, jeda 30 hari) serta menerima **THR Lebaran** (`pay_thr` di musim Ramadan/Lebaran, +18 kesetiaan; terlewat mengurangi kesetiaan -8).

**Migrasi:** `SAVE_VERSION = 11`; `v10to11` menambahkan `world`, `supplies`, `missions.monthly`, serta kolom `lastTrainedDay`/`lastThrYear` pada karyawan.

## 23. Ekspansi Konten v1.2

**Pilihan kota awal** (`data/cities.ts`, `StartScreen.tsx`, `Hud.tsx`): pemain dapat memilih **Bandung** (seimbang 1,0×), **Yogyakarta** (sewa 0,85×, minat 1,15×, dominan mahasiswa/freelancer, saingan lebih ringan), **Jakarta** (sewa 1,35×, dominan karyawan, saingan +8 kualitas), atau **Surabaya** (sewa 1,10×, pekerja pabrik/karyawan/perawat). Karakter kota diterapkan deterministik ke tarif awal, sewa pasar wajar, bauran pekerjaan calon penghuni, pendapatan calon, serta kualitas kost saingan.

**36 kejadian ekspansi v1.2** (`data/events/ekspansi.ts`, total **341 kejadian**): `WorldCond` diperluas dengan `minRooms`, `unlockedNorth`, `lowSupply`, dan `minStaff`. Kejadian baru mencakup alarm token PLN, kelangkaan gas elpiji, dinamika kamar tambahan & lantai 3, pembukaan Kawasan Utara, serta pelatihan dan momen THR karyawan.

**Audio Ambience v2** (`ui/audio.ts`, `Hud.tsx`, `GameScreen.tsx`): `SoundEngine` menambahkan suara latar prosedural Web Audio API (rintik hujan tersaring saat musim hujan/banjir, pad harmoni siang yang lembut, pad malam yang tenang) lengkap dengan tombol hidup/mati terpisah di HUD (`hud.ambience_on`/`off`) dan penyimpanan preferensi lokal.

**Migrasi:** `SAVE_VERSION = 12`; `v11to12` menambahkan `meta.cityId: 'bandung'`.

## 24. Fitur Online, Cloud Save, Leaderboard & Anti-Cheat (v1.3)

**Arsitektur Vercel + Supabase** (`supabase/schema.sql`, `vercel.json`, `api/`):
- **Autentikasi & Profil (`profiles`)**: Daftar/Masuk lewat Supabase Auth (email + kata sandi) dan mode Tamu, dengan fallback otomatis ke `LocalOnlineAdapter` (`src/online/localAdapter.ts`) saat kredensial Supabase belum diisi.
- **Cloud Save (`cloud_saves`)**: Tetap *offline-first* (`localStorage` + PWA), dengan unggah/unduh/hapus slot save per akun yang dilindungi PostgreSQL Row Level Security (RLS).
- **Leaderboard Multi-Kategori (`leaderboard_entries`)**: Kategori **Terkaya** (bisa disaring per kota), **Warisan**, **Tantangan** (hari tercepat), dan **Seed Mingguan** (`src/online/weekly.ts`). Penulisan tabel dikunci RLS agar hanya bisa diisi melalui endpoint server `/api/leaderboard/submit` memakai `SUPABASE_SERVICE_ROLE_KEY`.
- **Anti-Cheat Server + Verifikasi Replay (`src/online/validator.ts`)**: Menolak angka tidak masuk akal (`validateSanity`) sekaligus merekam aksi pemain (`store.getReplayLog()`) agar server memutar ulang simulasi deterministik dari `seed` (`verifyReplay`) untuk menandai entri terverifikasi (`✓`).

## 25. Peningkatan visual bertahap (Paket 1–5)

Hasil analisis visual terhadap tampilan yang sudah berjalan, dikerjakan dalam lima paket. Semua gambar tetap prosedural buatan sendiri; logika baru ditaruh di fungsi murni dan diuji.

**Paket 1 — Rapikan.**
- *Label peta di lapisan layar* (`ui/world/labels.tsx`): ukuran tetap berapa pun zoom-nya, lebar mengikuti teks, tak bertabrakan (prioritas lalu penempatan serakah, `placeLabels` murni), menghindari area HUD dan panel samping, dan sebagian dimunculkan hanya saat zoom cukup dekat. Bangunan bernama (kampus, sekolah, bioskop, kost saingan) kini ikut berlabel. Saingan yang sedang promo mengiklankannya di labelnya sendiri. Papan parkir muat teksnya.
- *Chip HUD*: tiga gaya yang tercampur diganti satu kelompok ikon (`.util`) dengan titik status (cloud: tersimpan/menyimpan/gagal; absen harian: bisa diklaim); tombol samping dan navigasi memakai ikon 27–32 px dan label ≥ 11 px; lencana tidak lagi menimpa label.
- *Tumpukan peta*: awan dipindah ke belakang peta (tadinya menempel di atas atap), diganti bayangan awan yang lewat di tanah.
- Perbaikan lain: kolom isian layar masuk yang gelap di kartu terang, ikon emoji di layar masuk, harga sewa di penampang kamar yang terpotong pagar balkon (`RentPill` digambar terpisah), penghuni malam hari diberi cahaya tepi, judul ganda dan ikon jenis pesan di kotak masuk.

**Paket 2 — Hidupkan** (`ui/world/weather.ts`, `seasonal.tsx`).
- *Cuaca deterministik* (`weatherAt`): hujan di sebagian hari musim hujan hanya beberapa jam siang-sore (sebelumnya menyala sepanjang musim), badai berpetir hanya saat hujan deras, kabut pagi dan sisa kabut sesudah hujan, banjir menggenangi jalan, mati listrik memadamkan lampu jalan, jendela, dan kamar. Langit meredup saat hujan (`tintSky` membaca `#hex` maupun `rgb()`; bug awalnya hanya mengenali hex sehingga latar jadi hitam, ditemukan lewat tangkapan layar).
- *Cahaya*: `sunAt` menggeser bayangan bangunan lewat variabel CSS (pagi ke kiri, sore ke kanan, panjang saat matahari rendah, makin panjang untuk gedung tinggi); `gradeAt` memberi nuansa fajar, jam emas, dan senja.
- *Musim perayaan* di kost dan jalan: umbul-umbul dan bendera 17-an, lampu dan lentera Ramadan/Lebaran, lampu dan pohon Natal, lampion Imlek.
- *Penanda di atas kost*: tanda "!" berdenyut untuk kejadian menunggu, "+" untuk calon penghuni, "Rp" untuk tagihan telat; bisa diketuk.
- Kamera meluncur halus ke lahan/bangunan yang dibahas panel (digeser agar tak tertutup panel), kas di HUD menghitung naik/turun.

**Paket 3 — Tampakkan progres** (`ui/world/progressDeco.tsx`): CCTV, antena wifi dan jemuran di atap/fasad, unit AC di bawah jendela kamar ber-AC, dapur bersama (cerobong beruap) dan mesin cuci di samping, taman berbunga, lahan parkir beraspal bergaris dengan kendaraan, dan cincin cahaya lembut di bawah kost supaya tokoh utama menonjol.

**Paket 4 — Kualitas aset**: rumput bernuansa per petak dengan rumpun dan bunga kecil (menghindari bangunan dan lahan), tiga jenis pohon (rindang, kelapa, cemara), atap pelana berselang-seling dengan atap limas, kawasan terkunci tampil sebagai lahan konstruksi (perancah, jalur bahaya, derek yang berputar), dan kawanan burung di siang yang tak hujan.

**Paket 5 — Interior dan UI**: font Nunito (variabel, subset latin ±39 KB, di-*host* sendiri lewat `@fontsource-variable/nunito`, tanpa panggilan ke CDN), token desain (radius, bayangan, fokus), angka tabular di HUD, fokus papan ketik yang jelas, tombol Usir diperkecil agar tidak mendominasi kartu, avatar penghuni dengan cincin dan wajah kecil menurut kepuasan (`moodOf`), dan label kepuasan berwarna.

**Keputusan:**
- D61 – Cuaca dan bayangan murni fungsi tampilan dari tanggal, jam, dan bendera, bukan state simulasi, sehingga tidak memengaruhi angka acak maupun save.
- D62 – Label peta dipindah dari dalam dunia (ikut zoom) ke lapisan layar; papan fisik (DIJUAL, parkir) tetap di dunia karena memang benda di peta.
- D63 – Satu kelompok `.util` untuk pengaturan cepat daripada chip terpisah; status ditandai titik kecil, penjelasan di tooltip.
- D64 – Penimpaan tema gelap tidak ditambahkan pada komponen baru: lembar permainan sudah dipaksa terang oleh gaya lain, jadi penimpaan gelap membuat teks pudar (ditemukan lewat tangkapan layar).
- D65 – Parameter pengembangan `?bangun=…&ac=1&promo=1` (hanya `npm run dev`) memberi uang/XP dan membangun fasilitas supaya hasil belanja bisa diperiksa secara visual.

**Keterbatasan yang diketahui:** gedung kost masih 2 lantai tetap; pejalan kaki digambar di depan semua bangunan; tak ada pencahayaan dinamis per sumber (lampu hanya halo); dan gambar prosedural tidak menyaingi aset ilustrasi komersial. Tidak ada tangkapan layar otomatis di CI, jadi regresi visual masih bergantung pemeriksaan manual.

## 26. Perbaikan bug dan logika (tanpa fitur baru)

Pencarian bug dilakukan secara sistematis: membaca kode, mereproduksi lewat simulasi, lalu menulis tes yang gagal dulu sebelum diperbaiki. Dua alat baru dijadikan tes permanen: `tests/invariants.test.ts` (simulasi acak 6 seed × 2 tingkat kesulitan × 400 hari dengan ±25 jenis aksi pemain acak, memeriksa konsistensi kamar↔penghuni, tagihan, pesan, calon penghuni, relasi, stok, antrean kejadian, dan **kekekalan uang**: perubahan kas harus sama dengan jumlah buku kas per aksi dan per hari) dan `tests/store_speed.test.ts` (penjadwalan waktu dengan jam palsu dan `advanceDay` yang di-mock). Regresi tiap bug ada di `tests/bugfix.test.ts`.

**Pembersihan dan perbaikan kamar** (`systems/rooms.ts`):
- Membersihkan tidak mengecek kas, sehingga kas bisa jadi minus. Kini ditolak (`err.no_cash`).
- Biaya bersih-bersih tetap 30 rb, tidak ikut inflasi, dan UI memakai angka literal. Kini `cleanCost`/`repairCost` jadi satu sumber untuk engine dan UI.
- Membersihkan kamar yang sudah 100% justru menurunkannya ke 95 dan tetap memungut biaya; memperbaiki kamar berkondisi 100 juga tetap memungut. Kini ditolak bila ≥ 90 (`err.already_clean`/`err.already_good`), dan kebersihan tak pernah turun.
- Kamar yang sedang direnovasi bisa dibersihkan/diperbaiki (uang terbuang). Kini ditolak.
- Renovasi yang selesai (cat, kamar mandi, total) tidak menepati janji perbaikan, sehingga penghuni tetap dihukum karena "janji ingkar". Kini janji ikut terpenuhi.
- Calon penghuni untuk kamar yang mulai direnovasi tetap menggantung dengan tombol Terima. Kini dibatalkan.
- Aksi bersih-bersih yang ditolak dan mengubah harga sewa dihitung sebagai "aksi perawatan", sehingga misi bulanan bisa digarap dengan klik berulang. Kini hanya bersih/perbaikan yang berhasil yang dihitung; ubah harga memakai penghitung sendiri (`rentSet`).
- Tombol di UI nonaktif dengan penjelasan ("Sudah bersih", "Kondisi bagus") dan menampilkan biaya sebenarnya.

**Penagihan** (`systems/billing.ts`): menunda, memberi keringanan, bernegosiasi, dan menagih bisa diulang tanpa batas untuk menumpuk kepuasan, kedekatan, keandalan bayar, atau reputasi. Kini penundaan maksimal 2× per tagihan, keringanan 1×, negosiasi punya jeda 3 hari per tagihan, dan menagih penghuni yang sudah berjanji tidak menghukumnya lagi (`collect_all` melewatinya diam-diam). Barter yang tadinya mengisi semua kamar jadi 100% kini menambah 35 poin. Mengusir penghuni yang sudah pamit berulang kali memotong reputasi tiap kali; kini ditolak.

**Pesan** (`engine/helpers.ts`): penghitung "belum dibaca" membengkak tanpa batas (sampai 100+) karena pesan kejadian yang sudah dijawab, calon yang sudah diterima/ditolak/kedaluwarsa, dan tagihan yang sudah lunas tidak pernah ditandai terbaca. Kini `sweepInbox` menandainya setelah tiap aksi dan tiap hari. Saat penuh (200), `trimInbox` membuang pesan lama yang sudah dibaca lebih dulu daripada yang belum dibaca (sebelumnya selalu yang paling lama). Membuka kotak masuk menandai semuanya terbaca setelah 1,2 detik; pesan yang urusannya selesai diberi tanda "✓ Sudah selesai". Perintah baca pesan tidak lagi dicatat di log replay.

**Kecepatan waktu** (`ui/store.ts`): setelah lompat manual (⏭/⏩) saat waktu berjalan, jam tampilan di-reset ke pagi tetapi pengatur waktu tidak dijadwal ulang, sehingga pergantian hari tidak sejalan dengan jam. Kini `step` menyelaraskan ulang jadwal. Spasi (jeda/lanjut) selalu melanjutkan di 1×; kini memakai kecepatan terakhir yang dipilih (`togglePause`), dan tidak aktif saat fokus di kolom pilihan. Penghitungan kecepatan sendiri (1×/2×/4× = 1/2/5 hari per detik, jeda, tidak ada pengatur waktu ganda, berhenti saat ada kejadian/calon) ternyata benar dan kini diuji.

**Bukan bug** (diperiksa dan dibiarkan): kas minus di awal bulan (tagihan, gaji, cicilan, dan pengembalian deposit jatuh bersamaan) memang bagian dari permainan; waktu berhenti otomatis saat ada kejadian atau calon penghuni baru adalah rancangan.

**Keterbatasan:** kecepatan 4× masih berhenti sering karena kejadian dan calon baru (±11 kali per 50 hari dalam uji); itu perilaku yang disengaja tetapi bisa melelahkan, dan belum ada pilihan untuk menahannya. Waktu tidak otomatis dijeda saat tab disembunyikan.


## 27. Audit fondasi: alur register → in-game

- Mesin: uji `tests/e2e_flow.test.ts` (3 kota × 1 tahun, simpan/muat identik, JSON cloud, pensiun) lulus tanpa temuan.
- Daftar akun: bila server meminta konfirmasi email (tanpa sesi), pemain diberi pesan dan diarahkan ke Masuk. Galat Supabase dipetakan ke kunci i18n. Cek nama juragan meng-escape `% _ *`.
- Kost baru meminta konfirmasi jika sudah ada simpanan (slot Cloud `auto` tunggal akan tertimpa).
- Autosave: lokal tiap awal bulan **dan** tiap 7 hari game; Cloud maksimal sekali per 45 detik nyata (aman di 4×); `pagehide` menyimpan cadangan lokal.
- Sesi habis saat bermain: `store.sessionExpired`, toast + chip "Masuk lagi" di HUD, cadangan lokal; setelah masuk lagi Cloud langsung disinkron.
- Meta pemain gagal diambil (jaringan) akan dicoba ulang.

## 28. Pemeriksaan logika dasar & keseimbangan

- Celah ditutup: bonus kredit pelunasan hanya bila pinjaman dipegang ≥30 hari; `set_rule`/`set_rent` ke nilai sama ditolak (`err.no_change`); `set_rule` tidak lagi memberi XP.
- Keseimbangan: stok habis kini mengurangi kepuasan **6 per jenis** (maks −18; dulu −2). Simulasi 3 tahun (bot pasif vs rajin): pasif turun ke reputasi 33–63 dan 7–24 penghuni pindah, rajin 65–92 dan 6 pindah. Selisih kas pemain rajin vs pasif menyempit (Jakarta 93 vs 95 jt).
- Uji acak `invariants.test.ts` kini ikut mengacak misi, warung, hias, lahan, staf, negosiasi, THR, ekspansi, dan sebagian simulasi dimulai kaya raya.
- `e2e_flow.test.ts` menambah alur generasi berikutnya (pensiun → arsip → kost baru dengan perk).
- Premi reputasi (`reputationPremium` = 0,9 + 0,2 × reputasi/100): harga wajar dan anggaran calon penghuni ikut naik/turun hingga ±10%. Reputasi tidak mengangkat dirinya sendiri lewat harga (faktor `rep.price` dibagi premi). Catatan: dalam simulasi 7 tahun pemain pasif masih unggul kas atas pemain rajin; menutup selisih itu butuh perubahan desain biaya/standar penghuni, belum dikerjakan.
- Sapuan runtime: 30 layar/sheet dibuka di hari 2, 200, dan 900 (kaya, fasilitas penuh) di Chrome tanpa galat konsol.
- Merawat kost kini terbayar: (1) **Standar kamar** (`roomStandard`, 25 naik ke 50 dalam ~4 tahun): kamar kosong dengan rata-rata kebersihan+kondisi di bawahnya tak ditawarkan ke calon, dan saran `tip.substandard` memberi tahu pemain. (2) **Permintaan** (`reputationDemand` = 0,25 + 1,5 × reputasi/100, 0,3–1,6) menggantikan kurva lama yang landai. (3) **Stok habis** menurunkan reputasi (−4 per jenis, maks −12, faktor `rep.supplies`) dan kedatangan calon ×0,6. Simulasi 7 tahun: pemain rajin hunian 94–99% dan reputasi 71–83; pasif 83–90% dan 24–47. Kas: rajin sudah mengungguli pasif di Yogyakarta dan Surabaya (3 th), Jakarta (7 th hampir imbang); Bandung masih unggul pasif karena ekspansi/upgrade tak dimodelkan bot.
- Leaderboard: hadiah absen harian mengubah state di luar `dispatch`, sehingga replay server tak bisa menirunya dan skor terverifikasi ditolak (`err.replay_mismatch`). Kini `store.invalidateReplay()` dipanggil setelah klaim: skor tetap terkirim lewat validasi kewajaran (tanpa label terverifikasi). Uji baru memastikan permainan nyata lolos replay dan skor palsu ditolak.
- **Bug kritis kejadian**: `fireEvent` menyimpan penghuni terlibat sebagai `tenantId` padahal dibaca sebagai `subjectId`, sehingga saat pemain memilih jawaban, semua efek ke penghuni (kepuasan, stres, ikatan, sakit, pamit, usir, pindah kamar, ...) dan nama di teks hasil hilang. Kini disimpan sebagai `subjectId`; `parseSave` memulihkan save lama.
- Uang gratis dari kejadian ditutup: efek baru `settle` (penghuni melunasi tagihan yang ada, bukan uang tambahan) dipakai di `penghuni_nunggak_curhat_uang` dan `penghuni_dispensasi_kiriman_telat`; efek baru `loan` membuat KUR menjadi pinjaman nyata dengan cicilan otomatis (sebelumnya Rp25 juta cair hanya dengan satu kali "angsuran" Rp1,2 juta). Kejadian lanjutan `eko_kur_survei_lanjutan` dihapus.
- Uji `events_all.test.ts`: tiap kejadian × tiap pilihan (2.535 kombinasi pada 3 permainan berjalan) dijalankan lalu 8 hari disimulasikan; aturan dasar (`invariants_check.ts`, dipakai bersama uji acak) dan kelengkapan teks hasil harus tetap benar. Semua jenis efek punya penanganan; semua `chain` dan `flag` konsisten.
- Sapuan detail: monkey-click semua tombol/tab/dropdown di 28 sheet (tanpa galat), tata letak HP 390px di 30 sheet (tanpa meluap horizontal), determinisme mesin (tak ada `Math.random`/`Date` di engine selain pembuatan seed), kunci i18n dinamis. Format uang ringkas HUD: 999.500 kini "1jt", bukan "1000rb".

## 29. Waktu: tanpa jeda, hanya 1× dan 2×

- Pemain tidak bisa menjeda waktu dan tidak ada 4×, lompat sehari, atau lompat seminggu (`step()` tinggal API pengembangan/uji). Permainan langsung berjalan 1× saat dimulai/dimuat; kecepatan hanya 1× atau 2× (kecepatan awal 1 hari/detik dianggap terlalu cepat, lihat §32). Pintasan keyboard: `1`, `2`.
- Waktu berhenti **otomatis**, bukan pilihan: (`sheet`) selama ada panel/dialog terbuka; (`attention`) saat kejadian/calon penghuni baru muncul, sampai pemain membuka panel apa pun (chip "Ada kabar baru" di HUD mengarah ke Calon/Pesan); (`hidden`) saat tab disembunyikan. Jam menampilkan label "Berhenti"/"Menunggu" selama ditahan. Fase jam dibekukan lalu diteruskan dari tempat berhenti.

## 30. Kota awal tetap Jakarta + kost cabang antar kota

- Layar mulai tidak lagi memilih kota: semua permainan baru dimulai di **Jakarta** (`START_CITY`, tingkat Hardcore: modal Rp8 jt, 1 penghuni). Kota lain dibuka di dalam permainan sebagai **kost cabang** (Keuangan → Investasi → tab **Kota**).
- Syarat buka: level juragan **8 / 10 / 12** berurutan (Yogyakarta → Bandung → Surabaya; bila kota asal berbeda, urutan menyesuaikan dan Jakarta terakhir) ditambah modal (Rp60 / 70 / 80 / 90 jt, mengikuti inflasi). Cabang dihitung abstrak sebagai kost 8 kamar dengan pasar kotanya (`branchIncome`): pendapatan bersih masuk tiap awal bulan (kategori `sewa_investasi`/`biaya_investasi`), pengelola membuatnya berjalan penuh (tanpanya 60%). Nilai buku (85% modal) masuk kekayaan bersih.
- Perintah `open_branch`; save v13 (`branches: []`, migrasi v12→v13); XP 30.
- Tidak ada tingkat kesulitan: semua permainan **Normal** (modal Rp15 jt, 2 penghuni awal) di semua kota. Perbedaan kota hanya karakter pasar (sewa, permintaan, saingan, jenis penghuni). Kesulitan Jakarta "Hardcore" di poin pertama dibatalkan. Opsi `mudah/sulit` di mesin dipertahankan hanya untuk save/uji lama.

## 31. Peta Jakarta (Setiabudi) 40×30

- Peta awal diganti menjadi kawasan **Setiabudi, Jakarta Selatan**: 40×30 petak (±2× luas peta lama), semua data di `src/data/world.ts`. Semua permainan memakai peta ini (kota lain di masa depan mendapat petanya sendiri).
- Tata kota: Jl. Jenderal Sudirman (aspal 2 lajur + **jalur busway** merah bata di tengah), Jl. Setiabudi Raya, Jl. Kuningan Raya, jalan inspeksi dan **Kanal Banjir** (tanggul + air hijau) di selatan; Gang Mawar (kost, kampung padat, kabel listrik semrawut, pos ronda) di barat; taman tugu, kawasan bisnis, kampus, mal, dan rusun di timur; kawasan baru terkunci di utara.
- Bangunan/tipe baru: `tower` (gedung kaca berpita jendela, mahkota, antena lampu merah), `flat` (rusun), `mall`, `mrt` (stasiun berlogo M), `halte` (Transjakarta, di atas busway), `masjid` (kubah hijau + menara), `monumen` (tugu berapi emas), `jpo` (jembatan penyeberangan beratap di atas jalan), `billboard`.
- Kehidupan kota: bus Transjakarta di busway, bajaj oranye, angkot, ojol, mobil (19 rute di `TRAFFIC`); pejalan kaki termasuk **ondel-ondel** dan pedagang gerobak; tiang dan kabel listrik di gang (`POLES`/`WIRES`); umbul-umbul 17-an melintang di atas jalan (`BUNTING_SPANS`).
- Mesin gambar disesuaikan: kode petak baru `b` (busway) dan `c` (paving bisnis); `roadAxis` menangani jalan lebar; lampu jalan dihitung dari grid; batas kamera mengikuti ukuran dunia; garis lapangan dihitung dari petak `g`. Parameter dev `?at=x,y` memusatkan kamera ke petak tertentu.

## 32. Kecepatan waktu lebih wajar

- 1× = **6 detik nyata per hari** (satu bulan ±3 menit, satu tahun ±36 menit); 2× = 3 detik/hari. Sebelumnya 1 detik/hari terasa terlalu cepat: jam berputar satu hari penuh dalam sedetik, kejadian dan tagihan datang bertubi-tubi. Konstanta tunggal `TICK_MS` di `ui/store.ts`; semua jadwal (jam, tick, simpan berkala) mengikutinya.

## 33. Realisme peta: pejalan, skala, dan detail jalan

- **Pejalan tidak lagi menembus bangunan.** Dulu semua pejalan digambar di atas semuanya dan berjalan lewat animasi CSS. Kini `ui/world/walkers.tsx`: posisi dihitung per frame (`tickWalkers`, bolak-balik lurus dan menghadap arah jalan), dan tiap pejalan punya beberapa salinan (`walkerBands`) yang disisipkan di antara bangunan/pohon/kost menurut kunci kedalaman (x+y) benda tinggi di dekat jalurnya; hanya salinan yang kedalamannya cocok yang tampil. Pejalan di trotoar utara rumah tampak tertutup atap, di selatan tampak di depannya.
- **Jalur pejalan dibangkitkan dari data** (`sidewalkRuns`): hanya trotoar, tak menyeberang jalan, tak melewati bangunan, pohon, tiang listrik, kios, atau lampu lalu lintas; berjalan di sisi trotoar supaya tak menabrak tiang lampu tengah. Uji memeriksa tiap titik jalur.
- **Skala**: orang ±10 px (setara 1,7 m), pintu 10,5 px, mobil/angkot/bus diturunkan agar sebanding; ondel-ondel dan gerobak ikut diperkecil. Orang kini beragam (4 warna kulit, jilbab, topi, rok, tas, celana).
- Halte Transjakarta dipindah ke trotoar (sebelumnya berdiri di jalur busway sehingga bus menembusnya). Tak ada benda berdiri di aspal (diuji).
- Detail baru: lampu lalu lintas bersiklus merah/hijau/kuning di sudut persimpangan, motor terparkir di halaman dan sekitar kost, kios kaki lima beratap bergaris.
- Perbaikan galat: kunci elemen ganda di `Ground` (mis. petak (21,4) dan (2,14) sama-sama "m214") pada peta yang lebih luas.

## 34. Peta hidup: penghuni, lalu lintas, jam kota, cuaca, bangunan

**Karakter**
- **Penghuni tampil di peta** (`ui/world/trips.ts`, `pathfind.ts`): begitu jadwal penghuni (`tenantVisual`) berganti dari "di kost" ke "keluar" (dan sebaliknya), ia berjalan dari pintu kost ke tujuannya menurut pekerjaan (mahasiswa→kampus, karyawan→MRT/halte, guru→SD, freelancer→warteg/mal, dst.) lewat jalur termurah di atas trotoar (Dijkstra; menyeberang jalan berbiaya tinggi; garis jalan di sisi petak agar tak menabrak tiang lampu). Titik hijau/kuning/merah di atas kepala = suasana hati (kepuasan); ketuk membuka profilnya. Halaman depan kost diberi jalan keluar (satu pohon dipindah) karena sebelumnya terkurung.
- **Calon penghuni** berjalan dari stasiun MRT dengan koper dan menunggu di depan kost sampai diterima/ditolak; ketuk membuka daftar calon.
- **Juragan** (avatar pemain) berdiri di halaman depan; ketuk membuka profil juragan.
- **Tokoh Jakarta**: ojol menunggu di pangkalan (dengan motor), pedagang asongan di sudut lampu merah, anak SD berseragam yang hanya berjalan di jam sekolah hari kerja, ondel-ondel dan pedagang gerobak di jam wajar. Orang kini berayun kaki dan tangan saat berjalan dan berdiri diam saat menunggu.
- Pejalan memakai `<use>` ke badan di `<defs>` (satu badan per orang) sehingga simpul SVG turun dari ~10.600 ke ~7.800.

**Lalu lintas** (`traffic.ts`, `vehicles.tsx`): simulasi sungguhan, bukan animasi CSS. Lampu lalu lintas bersiklus 26 detik (fase A jalan mendatar, fase B jalan tegak, tak pernah hijau bersamaan) dan kendaraan berhenti di garis, mengantre, tak menembus kendaraan di depannya, tidak berhenti di tengah persimpangan, dan menyalakan lampu rem; bus Transjakarta berhenti ±3 detik di halte. Hujan/banjir memperlambat laju.

**Jam kota** (`crowd.ts`, `ambient.ts`): keramaian 0..1 menurut jam (puncak 07.30 dan 17.30, siang sedikit naik, larut malam sepi); jumlah kendaraan dan pejalan mengikutinya. Kios kaki lima punya jam buka (nasi uduk pagi, kopi siang-malam, sate malam) dan tutup dengan penutup; jendela gedung kantor menyala banyak di jam kerja dan sedikit larut malam/akhir pekan.

**Cuaca**: jalan basah gelap saat hujan, genangan melebar menurut deras, pejalan berkurang; banjir kini bertingkat (makin dalam ke selatan, dekat Kanal Banjir) dan ikut merendam halaman dataran rendah.

**Bangunan**: tipe `ruko` (rolling door, papan nama, balkon) dan `kolonial` (jendela berlengkung, tiang, jam; "Gedung Arsip Tua"); atap seng bergelombang pada rumah kampung; kontrakan (dua rumah) dan cabang (rusun hijau) di lahan tampil berbeda; kost tampak kusam saat kamar dibiarkan kotor/rusak (noda, retakan, jamur; `roomScore`) dan menjemur pakaian di balkon sesuai penghuni. **Pengaruh lingkungan** (`data/neighborhood.ts`): stasiun/kampus/mal/gedung kantor/halte/SD menambah peluang calon dengan pekerjaan tertentu menurut jarak ke kost (terbatas ×1,18), tampil di sheet bangunan.

**Peta kota lain**: kartu kota di tab Kota diberi label "Peta kota segera hadir"; cabang tetap bisa dibuka.

## 35. Waktu tidak berhenti saat membuka panel atau ada kabar baru

- Permintaan pemain: membuka Pesan/panel apa pun, atau datangnya kejadian dan calon penghuni, **tidak lagi menghentikan waktu**. Hanya tab/aplikasi yang tak terlihat yang menahan waktu (`hidden`), supaya permainan tak berjalan sendiri di latar belakang. Penahanan `sheet` dan `attention` (§29) serta label "Berhenti"/"Menunggu" dan chip "Ada kabar baru" dihapus.
- Karena pemain butuh waktu membaca sementara jam terus jalan (1× = 6 detik/hari), batas waktu menjawab diperpanjang: kejadian bawaan 3 → **5 hari**, calon penghuni 4 → **6 hari** (kejadian yang menentukan `expire` sendiri tidak berubah).

## 36. HP juragan: tombol sisi dirapikan

- Delapan tombol di kiri dan kanan peta digantikan satu **HP juragan** (`ui/PhoneMenu.tsx`, `ui/phoneApps.ts`): tombol "HP" di sisi kanan membuka layar berisi aplikasi **Misi, Toko, Hias kost, Usaha, Juragan, Peringkat, Absen, Pengaturan (suara dan suasana kota, di dalam HP), Menu**. Lencana di ikon HP menjumlahkan misi yang bisa diklaim, stok menipis, dan absen harian yang belum diambil.
- Tetap di luar HP karena dipakai terus dan harus satu ketukan: navigasi bawah (Peta, Kost, Calon, Penghuni, Keuangan), **Pesan** dan **Tagih** (ditumpuk di sisi kanan bersama tombol HP), **Saran**, bintang reputasi, dan indikator Cloud. Ikon lonceng di HUD dihapus karena ganda dengan Pesan; ikon piala, hadiah, dan dua ikon suara pindah ke HP.
- Tiap aplikasi membuka panel yang sudah ada; HP menutup sendiri begitu aplikasi dipilih. Esc, ketuk latar, atau tombol ✕ menutup HP.

## 37. Waktu diperlambat lagi

- 1× = **10 detik nyata per hari** (satu bulan ±5 menit, satu tahun ±1 jam); 2× = 5 detik/hari. Sebelumnya 6 detik/hari masih terasa terlalu cepat. Konstanta tunggal `TICK_MS` di `ui/store.ts`.
- Bug harga: tombol beli Hias kost menampilkan "Rp NaN" karena nilai yang sudah diformat dikirim ke teks berformat `{cost|rp}` (diformat dua kali). Kini angka mentah dikirim; uji `i18n_calls.test.ts` menjaga agar parameter `|rp` tak pernah diberi teks terformat dan semua placeholder terisi. Sapuan teks otomatis 28 panel (termasuk semua tab) pada hari 3, 60, dan 300 tidak menemukan "NaN", "undefined", atau placeholder kosong.
- Glitch peta: (1) pejalan statis kini muncul/hilang hanya di ujung jalurnya (`nextPresence`), tidak lagi lenyap di tengah trotoar saat keramaian jam berubah cepat; (2) garis tepi sewarna pada petak tanah menutup garis tipis antar petak saat zoom; (3) isi panel dibangun ulang hanya saat panel berganti (tidak 8×/detik); pengukuran bersih: 54 fps, tanpa tugas panjang (sebelumnya terukur buruk karena proses Chrome sisa yang membebani CPU).

## 38. Geser layar lebih ringan di HP

- **Geser/zoom lewat transform CSS** (`WorldMap`): SVG dunia digambar sekali pada ukuran tetap (`viewBox`), lalu digeser dan di-zoom dengan `transform` CSS pada elemennya. Selama digeser, lapisan dipromosikan ke GPU (`will-change: transform` hanya saat `.moving`, supaya tetap tajam saat diam). Sebelumnya transform ada di dalam SVG dan state React diubah tiap gerakan jari, sehingga tiap gerakan merender ulang komponen peta dan menggambar ulang ±7.800 elemen. Kini kamera digeser langsung lewat DOM; state (label, tingkat detail) menyusul tiap ±160 ms dan setelah berhenti; label disembunyikan selagi bergerak.
- Mode campuran `mix-blend-mode: screen` pada lapisan cahaya lampu dan hujan dihapus (mahal di HP).
- **Mode hemat otomatis** (`world/quality.ts`): bila median frame > 28 ms (di bawah ±35 fps), animasi hiasan (ayunan langkah, awan, burung, riak, kerlip) dimatikan, pejalan dan kendaraan digerakkan 30 fps, separuh pejalan disembunyikan, dan penyegaran jam diturunkan; kembali normal bila median < 18 ms. Catatan: pengukuran di Chrome headless dengan perlambatan CPU 6× tidak bisa menirukan GPU HP, jadi dampak nyata di HP belum terukur.

## 39. Waktu seperti jam asli

- Permintaan pemain: waktu normal berjalan seperti jam biasa. **1× = 1 detik nyata → 1 menit permainan** (satu hari = 24 menit, satu bulan = 12 jam, satu tahun = 12 hari nyata); 2× = 2 menit permainan per detik. `TICK_MS` = `{1: 1.440.000, 2: 720.000}` ms per hari.
- Karena satu hari sangat panjang, **simpan otomatis berdasarkan waktu nyata** (`autoPersist`): lokal tiap 60 detik, Cloud tiap 3 menit; pemicu awal bulan dan tiap 7 hari game tetap ada. Penyegaran antarmuka jam diturunkan ke 500 ms (1000 ms di mode hemat).

## 40. Paket pengembangan: performa, ringkasan, panduan, karier, cabang, Cloud Save

- **Tanah dengan elemen sedikit** (`Ground`): petak sewarna, garis marka/trotoar/rumput, dan bunga digabung per `<path>`; simpul SVG ±7.800 → ±5.100.
- **Ringkasan mingguan** (`systems/summary.ts`, tab Keuangan → Ringkasan): arus kas 7 hari dari buku kas (7 hari tercakup karena buku kas menyimpan bulan berjalan dan bulan lalu), tren hunian/reputasi/kepuasan/kekayaan dari `state.digest` (cuplikan harian, maks. 120), penghuni baru, kejadian ditangani, tagihan telat, pemasukan/pengeluaran terbesar, dan saran berbasis aturan (rugi, kamar kosong, kepuasan turun, tagihan telat, stok menipis, satu pos pengeluaran dominan). Toast "ringkasan siap" tiap 7 hari game. Kategori buku kas kini punya nama (`cat.*`).
- **Panduan bermain** (`Tutorial.tsx`, `tutorialSteps.ts`): 7 langkah dengan cincin penyorot dan kartu di bawah, muncul otomatis di permainan baru (sekali per perangkat, `nge-kost:tutorial:v1`), tak menghentikan waktu, bisa dibuka lagi dari HP → Panduan.
- **Jenjang karier** (`data/career.ts`, `systems/career.ts`, Juragan → Karier): Pemula → Mapan → Kota → Taipan → **Legenda Kos Jakarta**, syarat gabungan level, kekayaan bersih, reputasi, jumlah cabang, dan hari bertahan (40jt/150jt/400jt/900jt; 0/1/2/3 cabang; 540 dan 1.095 hari), dicek tiap awal bulan, hadiah kas + XP, pesan dan catatan jurnal; permainan boleh dilanjutkan setelah puncak.
- **Cabang lebih dalam** (`systems/branches.ts`): manajer cabang (Rp2,5 jt/bln, tanpa manajer atau pengelola cabang hanya 60%), renovasi 3 tingkat (+8% pendapatan per tingkat; biaya 25/40/60% modal), dan kabar bulanan (perbaikan mendadak, bulan ramai, keluhan bila tak ada pengurus). Perintah `upgrade_branch` dan `branch_manager`.
- **Cloud Save aman antar perangkat** (`online/device.ts`): tiap simpanan membawa id perangkat (`savedBy`, di dalam JSON, tanpa mengubah skema); mengunggah ke slot yang sudah diubah perangkat lain sejak terakhir dibaca ditolak (`err.cloud_conflict`) dan memunculkan modal: pakai Cloud, timpa dengan perangkat ini, atau tunda (Cloud berhenti menyimpan sampai dipilih). Memulai kost baru tetap menimpa dengan konfirmasi. Multi-slot Cloud sudah tersedia di panel Online dan kini ikut terlindungi.
- Save versi 14 (`digest`, `career`, `Branch.manager/level`).

## 41. Diet: grafis lebih ringan dan kode mati dibuang

- **Kualitas grafis** (HP → Pengaturan): Otomatis (default, pemantau frame `watchQuality`), Tinggi, Hemat; tersimpan di `localStorage` (`nge-kost:quality`). Hanya mode Otomatis yang berpindah sendiri.
- Hiasan dipangkas di semua mode: bayangan awan, burung, genangan hujan, riak banjir dihapus; riak/kedip/derek/ayunan statis; kaki-tangan pejalan hanya beranimasi saat zoom ≥ 1,15 (`data-near`); bayangan matahari berubah per 15 menit permainan; noda kost baru tampak saat keausan > 0,12; pejalan trotoar ±30% lebih sedikit.
- **Dihapus**: mode Tantangan + skenario, kategori papan peringkat `challenge`/`weekly`, `online/weekly.ts`, placeholder `soon:`, kunci i18n tak terpakai. Save lama: kolom `challenge` dibuang dan mode `tantangan` dimainkan sebagai `bebas` (di `migrate`). Slot simpan 1–5 dipertahankan agar save pemain tak hilang.

## 42. Kecepatan 8×/24× dan gambar peta yang tidak ikut detak jam

- **Kecepatan**: 1× (hari = 24 menit nyata), 2×, 8× (3 menit), 24× (1 menit). Tombol di HUD dan tombol keyboard 1–4. Mesin per-hari tidak bergantung kecepatan: setahun penuh pada tiap kecepatan menghasilkan keadaan yang sama (`tests/speed_year.test.ts`), sehingga replay dan papan peringkat tetap sah.
- **Frekuensi kejadian sengaja tidak diubah**: peluang kejadian/calon per hari menentukan hasil deterministik dan keseimbangan; mengubahnya per kecepatan akan merusak replay. Pemain yang ingin lebih ramai memakai kecepatan lebih tinggi.
- **Gambar peta dipisah dari detak jam** (`Gate.tsx`): jam di HUD berubah tiap detik, tetapi peta/ruang dalam hanya digambar ulang bila `store.ver` (keadaan berubah), jam peta, atau panel berganti. `mapHour` membulatkan jam ke 10 menit (1×/2×), 15 menit (8×), 30 menit (24×) sehingga ≤ 2 pembaruan visual per detik nyata di semua kecepatan. Lapisan warna langit/malam bertransisi 2,5 dtk agar tak melompat.
- Diukur di Chrome headless (10 dtk, 1×): 0 node ditambah/dibuang pada peta; mutasi hanya `transform`/`opacity` dari animasi pejalan/kendaraan dan ±2,5 pembaruan `style`/dtk.
- Batas replay tetap 730 hari; verifikasi replay setahun < 5 dtk.

## 43. Perbaikan dari rekaman layar HP (24×)

- **Temuan**: pada 24× bangunan sempat hilang 0,1–0,3 dtk tiap ±1 dtk (DOM tak berubah; yang gagal adalah penggambaran lapisan SVG besar di HP). Perbaikan bersifat mengurangi beban gambar, belum terverifikasi di HP asli.
- **Saat 8×/24×** (`quality.fast`): pejalan/kendaraan digerakkan tiap 3 frame (20 fps), perjalanan penghuni (`trips.sync`) ditahan sehingga peta tak dibangun ulang, jam peta berubah tiap 30 menit (8×) / 60 menit (24×).
- **Tanggal berganti pukul 00.00** (`phaseToHour = phase × 24`); permainan baru/dimuat mulai 07.00 (`DAY_START_PHASE`).
- **Laut di luar pulau**: persegi air di belakang tanah dan viewBox diperluas `SEA = 900`, sehingga peta tak tampak melayang di langit saat zoom keluar.

## 44. Pelajaran dari game referensi (Papi Kos): offline, tukang, lantai, misi mingguan, kerepotan calon

- **Kemajuan saat pemain pergi** (`store.catchUp`, `offlineDays`): tab disembunyikan atau game ditutup lalu dibuka lagi → tiap 24 menit nyata = 1 hari permainan, maksimal 14 hari, memakai `advanceDay` yang sama (replay tetap sah). Dasarnya `hiddenAt` (tab) dan `nge-kost:lastSeen` (seed + hari + waktu; hanya berlaku bila simpanan yang dimuat persis yang terakhir dilihat). Hasil diringkas satu toast; kabar basi ditangani aturan kedaluwarsa.
- **Proyek tukang** (`systems/expansion.ts`, `state.projects`, save v15): kamar baru (2 hari) dan lantai baru (5 hari) dibayar di muka lalu jadi setelah selesai. Kapasitas 1 proyek, 2 bila ada karyawan tukang (`builderCapacity`); `err.builders_busy` bila penuh. Penyelesaian di `constructionSystem` (kabar + jurnal).
- **Lantai sampai 5**: lantai 3/4/5 butuh Lv 6/9/12, biaya ×1/×1,35/×1,7. UI Toko → Ekspansi menampilkan antrean tukang. Tampilan 4–5 lantai di peta belum diperiksa visual di perangkat.
- **Misi mingguan** (`createWeeklyMission`): berganti tiap 7 hari; target relatif terhadap keadaan saat dibuat sehingga tak pernah langsung selesai.
- **Kartu calon**: menampilkan anggaran sewa; setelah disaring, tingkat kerepotan (`hassleLevel`: ringan/sedang/repot).
- Tidak diadopsi: mata uang premium (Diamond) dan bantuan instan berbayar. Mode tamu tanpa akun belum dikerjakan karena bertabrakan dengan aturan "wajib masuk" yang ada.

## 45. Tujuh pelajaran dari rekaman Papi Kos

1. **Penanda aksi di bangunan** (`labels.tsx: buildLabel`): "BANGUN LANTAI n · Rp… · 5 hari" (emas, bisa diketuk → Toko → Bangun), "TERKUNCI · LANTAI n · Terbuka di Level x", atau "TUKANG BEKERJA · sisa N hari". Label berpenanda `action` memakai `pointer-events:auto`; animasi label tak boleh memakai `transform` (posisi label lewat transform inline). Label kost dipindah ke sudut depan bangunan agar tetap tampak saat kamera dekat.
2. **Kamera awal HP dekat ke bangunan kost** (lebar ±82% layar, zoom 1–1,9). Panduan membuka dengan "Tujuan pertama: isi kamar" (Calon penghuni).
3. **Paket perabot dasar** (`basicBundle`, Toko → Kamar) dan **alat harga sewa** di Kamar (`RentTools`): pembanding harga pasaran, penggeser, tombol Pasaran 100% / Diskon −10% / −20% beserta pengaruh mood (`priceMood`, dipakai juga oleh kepuasan penghuni).
4. **Kartu calon**: anggaran, sisa hari, dropdown kamar (`accept_prospect.roomId`, `roomsForProspect`), ringkasan "kamar kosong / menunggu / ±calon per hari" (`expectedProspectsPerDay`, memakai `arrivalChance` yang sama dengan simulasi), **Tutup pendaftaran** (`registrationClosed`, opsional di state, tanpa migrasi), Tolak semua.
5. **Misi**: tombol "Kerjakan →" ke layar terkait (`MISSION_GO`); kartu Level menampilkan fitur yang dibuka level berikutnya dan sumber XP utama.
6. **Musim**: chip di HUD (nama musim + pengali minat calon, `seasonEffects`) membuka layar Musim dan kabar kawasan; 12 musim punya nama dan deskripsi.
7. **Suara dan cadangan**: penggeser volume musik latar dan efek suara + tombol tes (tersimpan); **kode simpan lintas perangkat** (`save/code.ts`, `NK1:` + gzip base64url) di Menu.

## 46. Tempo baru: 1 hari = 5 menit nyata

- Keputusan pemain setelah membandingkan dengan Papi Kos (1 hari ≈ 1 menit pada 1×). **1× = 5 menit nyata per hari** (bulan ≈ 2,5 jam, tahun ≈ 30 jam); 2× = 2,5 menit; 8× = 37,5 dtk; 24× = 12,5 dtk. Ini menggantikan angka "1 detik = 1 menit (hari = 24 menit)" di §39 dan tabel kecepatan di §42/§44.
- Kemajuan saat pergi (`offlineDays`): 5 menit nyata = 1 hari, maksimal 14 hari (±70 menit).
- Jam peta (`mapHour`): langkah 10 menit (1×/2×), 30 menit (8×), 120 menit (24×) → ≤ 2 pembaruan gambar per detik nyata di semua kecepatan (diuji).
- Kedaluwarsa kejadian (5 hari) dan calon (6 hari) kini ±25–30 menit nyata pada 1×; kemajuan saat pergi menangani kabar yang lewat saat pemain tak ada.

## 47. Tempo lebih cepat: 1× = 1 hari 1 menit (seperti Papi Kos)

- Menggantikan §46. **1× = 60 dtk per hari** (bulan 30 menit, tahun ≈ 6 jam); 2× = 30 dtk; 8× = 7,5 dtk; 24× = 2,5 dtk.
- **Kemajuan saat pergi sengaja lebih lambat**: `OFFLINE_DAY_MS` = 5 menit nyata per hari (maks. 14 hari), terpisah dari kecepatan bermain.
- **Kedaluwarsa dilonggarkan** karena hari kini singkat: kejadian bawaan 10 hari (`def.expire ?? 10`), calon penghuni 10 hari.
- **Jam peta** (`mapHour`) 30/60/120/360 menit untuk 1×/2×/8×/24× (≤ 2 pembaruan gambar per detik nyata). `quality.fast` (pejalan 20 fps, perjalanan penghuni ditahan) aktif mulai 2×; 1× tetap hidup penuh. Pada 1× jam permainan melaju 24 menit per detik, setara 24× lama yang dulu memunculkan bangunan berkedip di HP: **belum terverifikasi di perangkat asli**.

## 48. Audit kelayakan: keseimbangan, performa, rilis, tamat

- **Simulasi keseimbangan** (8 seed × 2 tahun, bot malas/hemat/agresif): tak ada yang bangkrut; main malas masih untung (kas 15 → 52 jt, hunian 83%). Temuan: kekayaan bersih (`netWorth`) tidak menghitung modal yang ditanam di kost, sehingga menimbun kas mengalahkan semua investasi dan peringkat menghukum pemain yang berkembang. **Perbaikan**: `finance.capex` (opsional, tanpa migrasi) dicatat lewat `book({capex:true})` untuk kamar, lantai, perabot, fasilitas bersama, dan warung; 75% nilainya masuk `totalAssets` (`CAPEX_BOOK_RATIO`). Setelah itu, 2 tahun: hemat 38 jt, +kamar 54 jt, +warung 56 jt, +lantai 44 jt. Peringkat/karier/misi kekayaan kini ikut menghargai investasi (entri peringkat lama tak sebanding).
- **Pemain baru**: calon pertama sebelumnya median hari ke-7 (p90 hari ke-24, 4 dari 60 seed tak datang dalam 30 hari). `onboardingChance`: sebelum penghuni pertama dan selama 6 hari awal, peluang ≥ 60%/hari (hari ke-3 dijamin); diuji ≤ hari ke-5 di 80 seed.
- **Performa** (Chrome headless, CPU diperlambat 4×, 12 dtk): 1× 36→40 fps (p50 16,7 ms), 24× 33→45 fps, tugas panjang 22→15. Pejalan/kendaraan di luar layar disembunyikan (`viewport.ts`), `seasonsOn` di-cache. Waktu terbanyak ada di (program)/render peramban, bukan JS (engine 1,1 ms/hari; simpan 0,3 ms). Belum diuji di HP asli.
- **Rilis**: halaman `privasi.html` dan `ketentuan.html` (perlu ditinjau pemilik/ahli hukum), tautan di layar awal dan Menu; log galat lokal (`errorLog.ts`, 20 entri, tak dikirim) dan tombol "Salin info masalah". PWA/service worker sudah ada sebelumnya.
- **Layar tamat** (`EndingModal`): sekali per kost saat Juragan Legenda tercapai; ringkasan perjalanan, lanjut main atau wariskan kost.
- Belum dikerjakan: uji dengan pemain sungguhan, notifikasi dorong (butuh server push), event musiman berhadiah, musik latar sungguhan.

## 49. Kotak pesan terorganisir

- `systems/inbox.ts`: `isActionable` (kejadian belum dijawab, calon belum diputuskan, tagihan jatuh tempo belum lunas), `isFinished`, `inTab`, `clearFinished`.
- Panel Pesan punya lima tab: **Perlu tindakan** (lencana jumlah; terbuka otomatis bila ada), **Semua**, **Penghuni**, **Keuangan**, **Info**. Di tab Semua, urusan yang menunggu tindakan disematkan di atas; sisanya dikelompokkan per tanggal (Hari ini, Kemarin, tanggal). Pesan yang sudah selesai tampak redup.
- Perintah baru `clear_done_messages` ("Bersihkan selesai (n)") membuang pesan yang sudah dibaca dan selesai; tak dicatat di log replay (tak memengaruhi skor).

## 50. Penagihan lebih cepat dan transparan

- Masukan: pemain terlalu lama menunggu uang sewa bisa diambil. **Keterlambatan bayar dipersingkat** (`payDelayDays`): referensi baik 0 atau 1–3 hari, sedang 1–6, buruk 3–10 hari (dulu sampai 21).
- **Ikhtisar penagihan** (`collectionsOverview`, `daysToNextIncome`): jatuh tempo sekarang, sudah berjanji bayar, dan jadwal uang sewa berikutnya per penghuni.
- Tombol Tagih: bila ada yang jatuh tempo, satu ketukan menagih semua (seperti dulu); bila tidak ada, membuka layar **Penagihan** dan menampilkan hitung mundur ("3 hr", "hari ini") menggantikan tulisan "Tagih".

## 51. Peningkatan tahap berikut

- **HUD ringkas** di layar ≤ 440 px: chip status (Saran, bintang, musim, Cloud) muat satu baris.
- **Langkah awal** (`StarterPill`, `starterGoals`): penanda kecil di atas navigasi bawah untuk 4 tujuan pertama (terima penyewa, pasang perabot, pasang iklan, ambil hadiah misi); terdeteksi otomatis dari statistik, hilang setelah selesai, dibuang pemain, atau hari ke-90.
- **Misi musiman** (`SEASON_MISSIONS`, `state.missions.seasonal`, opsional tanpa migrasi): satu misi per musim bermisi (tahun ajaran → terima 2 penghuni, Ramadan/Agustusan → acara, dst.), kemajuan dihitung dari penghitung tindakan sejak musim mulai; perintah `claim_seasonal_mission`.
- **Ukuran teks** (HP → Pengaturan): Normal / Besar (112%) / Sangat besar (125%) lewat skala huruf dasar halaman, tersimpan lokal.
- **Tinjauan API**: pengiriman skor wajib token Supabase dan diverifikasi ulang di server (replay); pembatas laju hanya di memori per instance (tidak tahan antar-instance) dan aturan akses tabel Supabase (RLS) tidak dapat diperiksa dari repo ini.

## 52. Karyawan terlihat bekerja di peta

- **Pos satpam** (`GUARD_POST`, petak (14,12) di halaman depan kost, `GuardPostView`): selalu berdiri; jendela menyala bila ada satpam. Tanpa satpam muncul label "POS SATPAM (KOSONG) · Ketuk untuk merekrut satpam" yang membuka tab Karyawan (label berperan `button` kini selalu bisa diketuk).
- **Pejalan karyawan** (`staffWalkers`, `STAFF_SPOTS`, `STAFF_HOURS`): tukang kebersihan menyapu trotoar depan kost pukul 06–10 dan 14–17 (sapu berayun); satpam berjaga di dekat pos sepanjang hari (topi, lencana, pentungan); pengelola mendata dengan papan jalan pukul 08–18; tukang berhelm memalu pukul 07–17 bila kost mempekerjakan tukang atau ada proyek bangun. Tumpukan bahan dan rambu proyek muncul selama proyek berjalan (`ConstructionPile`). Mengetuk karyawan membuka tab Karyawan.
- Halaman depan kost sempit (rumah ronda, warteg, pohon, mobil terparkir), jadi titik kerja dipilih dari petak yang kosong dan diuji tak menimpa bangunan, lahan, atau pohon. Alat berayun hanya animasi saat peta didekati dan bukan mode hemat.
- Parameter pengembangan: `?staff=kebersihan,satpam,pengelola,tukang` dan `?proyek=1`.

## 53. Dashboard admin

- **Halaman** `public/admin/index.html` (JS tanpa pustaka, teks selalu lewat `textContent`): Ringkasan, Pemain, Peringkat, Pengumuman, Laporan, Sistem. Panduan pemasangan di `docs/ADMIN.md`.
- **API** `api/admin/[action].ts` (satu fungsi, banyak aksi; token `ADMIN_TOKEN` waktu-tetap, pembatas 10 gagal/10 menit/IP), `api/_lib/adminCore.ts` (REST Supabase + fungsi murni teruji), `api/presence/ping.ts` (denyut kehadiran), `api/config.ts` (pengumuman publik, cache 30 dtk), `api/report.ts` (laporan masalah).
- **Data baru** (`supabase/schema.sql`): `presence`, `activity_days`, `announcements`, `reports`, `bans`; semua RLS tertutup, hanya via service_role. Bila tabel belum dibuat, game dan dashboard tetap jalan (dashboard menampilkan petunjuk).
- **Klien** (`online/telemetry.ts`): denyut tiap 60 dtk (hanya produksi, masuk, tab terlihat), pengumuman tiap 5 menit (`AnnouncementBar`), tombol "Kirim ke pengelola" di Menu. `submit.ts` menolak akun yang ada di `bans`. Service worker tak lagi meng-cache `/api/` dan `/admin`.

## 54. Analisis rekaman HP (1 Des, 30 dtk, 1×) dan perbaikannya

- **Temuan**: (1) frame hampir lancar (±52 fps, tak ada jeda > 160 ms), jadi "lemot" bukan frame rendah; (2) **petak kosong**: beberapa frame saat menggeser/zoom/kembali dari tampilan dalam kost memperlihatkan latar malam + cahaya lampu saja, bangunan hilang, dengan batas persegi (petak yang belum selesai dirasterisasi); (3) **suara**: hanya satu nada 221 Hz konstan pada −45 dB (dengung sinus), tanpa musik; (4) baterai 20% dan penghemat baterai Android muncul (CPU ditekan); (5) pada 1× jam game melaju 24 menit/dtk sehingga siang-malam berganti tiap ±30 dtk.
- **Lapisan peta**: lapisan cahaya tak lagi seukuran seluruh peta (2 SVG raksasa), melainkan seukuran layar, hanya lampu yang tampak, disembunyikan saat menggeser. `will-change: transform` kini permanen (memasang/mencabut tiap geseran membuat ulang lapisan → petak kosong); rasterisasi ulang hanya saat zoom berubah > 35%. `SEA` 900 → 440 (lapisan lebih kecil) dengan gradien laut di latar. Peta tetap terpasang saat melihat dalam kost (`paused`), tak dibangun ulang saat kembali.
- **Hemat otomatis**: `watchBattery` menyalakan mode hemat bila baterai ≤ 25% dan tak diisi (hanya pengaturan Otomatis); `quality.frameLow` dan `quality.battery` terpisah.
- **Suara baru** (`audio.ts`): musik lo-fi (piano listrik arpeggio Cmaj7–Am7–Fmaj7–G6, malam lebih pelan, melodi pentatonik jarang, gema lembut) + lapisan lingkungan (deru kota + kicau siang, jangkrik malam, hujan). Level rata-rata −45 → −28 dB (puncak −14 dB), diukur dengan merekam keluaran WebAudio di Chrome; efek suara 2× lebih keras. Pergantian siang↔malam ditahan 20 dtk supaya musik tak terus mengulang dari awal.
- Jam peta 1× kini berubah per 60 menit permainan (≈ 2,5 dtk nyata).

## 55. Peningkatan fitur yang ada

- **Cahaya peta berjalan sendiri** (`visualHour`, `VISUAL_DAY_MS` = 6 menit nyata per hari cahaya, tak bergantung kecepatan): HUD tetap menampilkan jam permainan; peta, pejalan, lalu lintas, dan suasana suara mengikuti jam cahaya (konsisten di dalam peta). Langkah gambar 30 menit cahaya ≈ 7,5 dtk nyata.
- **Tingkat detail peta** tiga tingkat (dekat 1 / sedang 0,8 / jauh 0,5): zoom jauh tidak menggambar semak, motor terparkir, dan tiang lampu.
- **Efek karyawan berangka** (`staffEffects`) di panel Karyawan (karyawan terpasang dan calon): kebersihan +1,3×kecakapan/kamar/hari; tukang −40%×kecakapan biaya perbaikan, +0,12×kecakapan kondisi/hari, +1 proyek; satpam +2×kecakapan kepuasan dan penunggak lebih jarang kabur; pengelola +1,8×kecakapan kepuasan dan keterlambatan −40%×kecakapan. Diuji terhadap simulasi (selisih dua game identik).
- **Penanda "KAMAR BUTUH PERAWATAN (n)"** di sisi kost (kamar dengan kondisi < 50 atau kebersihan < 40), bisa diketuk ke daftar kamar; keterangan berubah bila ada karyawan kebersihan/tukang.
- **Kontras tinggi** (HP → Pengaturan, `[data-contrast=high]`), tersimpan lokal.

## 56. Bangunan kost dan dalamnya

- **Yang sebenarnya sudah ada** (dikoreksi): fasilitas bersama sudah tampak di luar (`progressDeco.tsx`: CCTV, wifi, jemuran, dapur, mesin cuci, taman, parkir) dan kamar sudah menggambar AC/kipas/meja/lemari/water heater/LED/kamar mandi dalam serta kotor/retak.
- **Tingkat bangunan** (`BUILDING_TIERS`, `upgrade_building`, `Property.tier` opsional): Sederhana → Nyaman (Lv 5, Rp18 jt) → Premium (Lv 9, Rp45 jt). Efek lewat `decorEffects` (daya tarik +1/+2,5; minat calon ×1,05/×1,12; kepuasan +0,8/+1,6), dihitung sebagai aset (`capex`). Tampilan luar (`TierExterior`: pot di pagar balkon; Premium: tiang sudut, lis emas, lentera) dan dalam (`SceneTierDeco`).
- **Tema kamar** (`ROOM_THEMES`, `set_room_theme`, `Room.theme` opsional): wallpaper dan sprei; +0,8 kepuasan, +1,6 lagi bila sifat penghuni cocok (`themeSatisfaction`, dilipat ke faktor fasilitas). Dipilih di panel Kamar.
- **Fasad bermotif**: garis biru, bata ekspos, papan kayu (`FacadePattern`) di samping 9 warna polos.
- **Tampilan dalam**: fasilitas bersama tampak (`SceneCommons`: antena wifi, jemuran atap, CCTV, mesin cuci, dapur, taman), barang khas pekerjaan penghuni (`Belongings`: pakaian kerja di gantungan, helm/tas, berantakan bila jorok, sepatu rapi bila rapi), dan slot perabot kosong "+ AC"/"+ meja" yang bisa diketuk ke toko kamar itu.
- Parameter pengembangan: `?tier=`, `?tema=`, `?fasad=`.
