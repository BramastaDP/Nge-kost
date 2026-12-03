# Nge-Warnet — Rancangan (v2, berdasarkan paket desain "nge-warnet design")

Status: **sudah bisa dimainkan** (mesin + tampilan + suara; lihat catatan 'Status build' di bawah). Dokumen ini awalnya rancangan. Kode hidup di `src/warnet/` dan tidak boleh mengimpor kode khusus Nge-Kost (dijaga `tests/separation.test.ts`). Pemisahan kode bersama ke `src/shared/` dilakukan nanti, hanya bila ada pemakai kedua yang nyata.

Sumber: `~/Downloads/nge-warnet design/` = panduan desain "Nge-Warnet Cerah" + 21 layar (HTML) + 5 gambar aset. Versi ini **menggantikan draf v1** (tema gelap neon) karena desain akhir bertema cerah.

## 1. Gaya visual ("Nge-Warnet Cerah")

- Siang yang cerah, bukan neon gelap: kanvas langit `#DDF1FF`, kartu krem `#FFFDF7`, garis tinta `#1E293B` 2 px, bayangan keras `0 4px 0`, tombol bertepi tebal yang menekan saat disentuh (100 ms).
- Aksi: kuning `#FBBF24` (utama), cyan `#38BDF8` (tab aktif), hijau `#22C55E` (beli/untung), merah `#DC2626` (tutup/darurat).
- Font: **Fredoka** (judul, tombol), **Plus Jakarta Sans** (teks), **JetBrains Mono** (angka). Sudut 14–24 px, pil penuh.
- Tata letak 390 px potret, margin 16–20 px, skala 8 px. HUD web sudah responsif (`max-w-6xl`).
- Bahasa: Indonesia santai ("Juragan Warnet").
- Dibuat dengan Tailwind di desain; proyek ini tidak memakai Tailwind, jadi token di atas dipindah ke CSS variabel `src/warnet/`.

## 2. Inti permainan

Juragan mengelola satu warnet dari satu ruangan 2D tampak atas/miring. Pendapatan dari **billing per jam, paket, dan kantin**. Seru dari: kapasitas bilik vs jam ramai, melayani pesanan (Indomie, es teh), merawat PC dan kebersihan, mengambil keputusan saat kejadian darurat, serta terus upgrade dan ekspansi (termasuk VIP lantai 2).

Tanpa peta kota. Kota hanya label di peringkat (Jakarta, Bandung, Yogyakarta).

## 3. Layar dan fungsinya (21 layar)

| Layar | Isi dan aturan yang tersirat |
|---|---|
| **Mulai/Login** | "Main Sekarang" (progres lokal di browser) dan "Masuk dengan Google (Simpan Progres)". Jadi **boleh main tanpa login**, login untuk simpan ke awan. |
| **HUD** | Kas (+ tombol tambah), "Hari N • jam", kecepatan (1x…), rating bintang, tombol peringkat dan pengaturan, strip peringatan kuning (mis. "Bilik 3: Pesan Indomie Telor!"), aksi cepat di kanan (**Bersihkan, Promo, Mabar**), dok bawah 5 menu (**Bilik, Kantin, OP, Misi [lencana], Toko**). |
| **Upgrade Bilik & PC** | Tab: PC & Monitor, Kursi & Meja, Fasilitas, Ekspansi. Kartu item: level, efek angka (+Rp 2.000/jam, +10% nyaman, "Tahan Banting Bocil +50%"), harga, kunci reputasi (AC butuh 4,5★). |
| **Detail Bilik PC** | Pelanggan, game, paket, sisa waktu, kondisi PC %, kebersihan meja %, pesanan (antar → +Rp 12.000 & kepuasan), +1 jam billing, bersihkan, akhiri sesi. |
| **Kantin** | Menu dengan stok dan restok: Mi Telor Kornet (Rp 12.000), Es Teh Jumbo (5.000), Kopi Saset (4.000), Gorengan (buka Lv 5). Margin %, Auto-Antar oleh OP, Restok Semua. |
| **Tarif & Promo** | Tarif per jam (langkah Rp 500), okupansi, label minat pelanggan. Paket: Begadang (22:00–06:00, Rp 25.000), Pelajar (3 jam, Rp 12.000), Happy Hour pagi (08–11, diskon 25%). |
| **Operator (OP)** | Maksimal 3 OP. Tiap OP: level, shift, stamina, keahlian (masak +30% cepat, auto-perbaiki LAN, tahan begadang). Rekrut dengan biaya sekali bayar + gaji harian (Rp 50–65 rb). |
| **Toko & Ekspansi** | Dekorasi (poster +3% reputasi, dispenser +8% betah, mesin arcade +Rp 45 rb/hari pasif) dan Ruang VIP. |
| **Ruang VIP Lantai 2** | Tarif VIP Rp 15.000/jam, bilik VIP #01…#04, buka dengan biaya, kunci reputasi 5,0★. |
| **Misi Harian** | Misi harian (klaim), tab Pencapaian, peti bonus 2/4 selesai, reset harian. Misi contoh: layani 10 anak paket begadang, jual 15 mi, bersihkan 8 bilik, lolos razia tanpa denda (+0,2★). |
| **Laporan Harian** | Billing PC, penjualan kantin, tagihan listrik & Wi-Fi, gaji OP → profit bersih. "Klaim Cuan" dan "Tonton Iklan (2x Cuan)". |
| **Event Razia Satpol PP** | Pilih: sembunyi di pintu belakang (70% aman) atau bayar denda Rp 150.000. |
| **Event Mati Lampu** | Pilih: genset (−Rp 75.000, semua aman) atau tunggu PLN (gratis, reputasi −0,3★). |
| **CCTV & Keamanan** | 4 kamera. Kejadian: bocil kabur belum bayar (tangkap & tagih), orang mencurigakan membuka casing (tegur lewat speaker). Tombol kunci pintu otomatis dan alarm. |
| **Turnamen Mabar Kampung** | Mingguan, 5v5, tim terdaftar x/8, biaya Rp 300.000, pilih game (Point Blank, Mobile Legends, Valorant), minimal 6 bilik siap. Hasil: tiket & kantin + reputasi +0,5★ + trofi pajangan. |
| **Review Pelanggan** | Rating (jumlah ulasan), proporsi puas/biasa/komplain, tren reputasi mingguan, ulasan dengan aksi (mis. bersihkan bilik karena mouse lengket). |
| **Profil & Statistik** | Level, nama warnet, total cuan, mi terjual, pelanggan, lolos razia, lencana (Raja Indomie, Jagoan Begadang, Warnet Bintang). |
| **Peringkat Juragan** | Peringkat nasional: nama, kota, jumlah bilik, rating, kekayaan. Baris pemain disorot. |
| **Top-Up Saldo** | Iklan +Rp 150.000 dan paket uang sungguhan (Rp 10.000 → +500 rb, Rp 29.000 → +2 jt, Rp 99.000 → +10 jt). Lihat bagian 9. |
| **Pengaturan** | SFX, musik, notifikasi pesanan, panduan, keluar ke Start, reset progres. |
| **Panduan** | 3 langkah: upgrade, kantin & OP, hadapi event darurat. |

## 4. Aset yang sudah ada

- **Ruang warnet 2D malam** (1 ilustrasi utuh): rak kantin, kasir, bilik kayu berderet, jendela malam, poster, papan "Paket Begadang". Ini gambar jadi, **bukan** bagian-bagian terpisah.
- **Sprite bilik (4 tingkat):** meja kayu + monitor CRT; meja gelap + monitor datar + kursi gaming biru; setup RGB 2 monitor; VIP lengkung + sofa. Latar putih, 1 lembar 4 gambar.
- **Sprite pelanggan (4):** pelajar SMA, mahasiswa berhoodie, gamer berheadset, bocil begadang yang menguap.
- **Ikon balon status (4):** pesan mi, bersihkan, Wi-Fi putus, bintang/senang.
- **Ikon item kantin/toko (6):** mi telor, es teh, kopi, gorengan, AC, mesin arcade.

Semuanya gambar JPEG berlatar putih dalam lembar 2×2 atau 3×2. Perlu dipotong dan dihapus latarnya jadi PNG/WebP transparan sebelum dipakai.

## 5. Waktu, ekonomi, dan sistem (turunan dari desain)

- **Waktu:** hari = 24 jam permainan, ditampilkan "Hari N • HH:MM" dengan tombol kecepatan. Warnet buka sepanjang hari/malam; paket begadang 22:00–06:00. 1 hari ≈ 5 menit nyata pada 1x (dituning).
- **Pendapatan:** permintaan per jam (kurva jam, hari, acara, reputasi, spek, harga vs pasar) → pelanggan mengisi bilik kosong → billing tarif/jam atau paket; pesanan kantin. Contoh dari desain: 8 bilik, tarif Rp 5.000, okupansi 88%, billing harian ± Rp 420 rb.
- **Biaya:** listrik & Wi-Fi harian, gaji OP, restok kantin, perawatan, denda/genset saat event.
- **Reputasi:** bintang 1–5 dari ulasan; membuka item (AC 4,5★, VIP 5,0★) dan memengaruhi permintaan.
- **Level juragan:** membuka menu (gorengan Lv 5) dan memberi lencana.
- **Pelanggan:** pelajar (siang, hemat), mahasiswa (tugas, Wi-Fi), gamer (malam, spek), bocil (begadang, merusak, bisa kabur tanpa bayar). Sabar terbatas, pesan makanan, mengulas.
- **Kejadian:** razia, mati lampu, bocil kabur, orang membuka casing, turnamen. Tiap kejadian punya pilihan dengan risiko berbeda.
- **Misi dan pencapaian:** harian + pencapaian + peti bonus.
- **Peringkat online:** kekayaan/rating/jumlah bilik. Memakai pola replay seperti Nge-Kost bila memungkinkan.

## 6. Arsitektur yang diusulkan

```
src/warnet/
  engine/   state, jam per jam, kedatangan, billing, kantin, OP, reputasi, kejadian, misi  (murni, deterministik, tanpa UI)
  data/     item upgrade, menu kantin, paket, misi, kejadian, lencana
  ui/       HUD, dok, lembar (sheet) tiap layar, adegan ruang
  scene/    ruang 2D disusun dari sprite (bilik, pelanggan, ikon balon)
  assets/   hasil potong sprite (di public/warnet/)
  styles    token "Nge-Warnet Cerah"
```

Mesin dibuat dulu dan diuji tanpa tampilan (aturan: bangun mesin, tuning lewat tes simulasi, baru UI).

## 7. Tahapan

1. **Mesin inti + tes:** bilik, pelanggan per jam, tarif/paket, kantin, biaya, reputasi, laporan harian. Tuning angka lewat simulasi.
2. **Aset:** potong sprite dari lembar, hapus latar, simpan sebagai WebP transparan.
3. **Adegan ruang + HUD + dok + Detail Bilik.**
4. **Lembar-lembar:** Upgrade, Kantin, Tarif & Promo, Toko, OP, Laporan Harian.
5. **Kejadian & keamanan:** razia, mati lampu, CCTV, bocil kabur.
6. **Meta:** misi, review, profil, lencana, turnamen, VIP lantai 2.
7. **Online:** login Google, simpan awan, peringkat, pengaturan, suara.

## 8. Hal yang berbeda dari rancangan v1

- Tema **cerah**, bukan gelap neon. Font Fredoka/Plus Jakarta Sans/JetBrains Mono, bukan Chivo/Outfit/Geist Mono.
- **Tanpa peta kota** dan **tanpa mode wajib login** (main lokal dulu).
- Ada **OP (operator)** bergaji dan berkeahlian, bukan sekadar "karyawan".
- Ada **CCTV** sebagai minigame keamanan, **turnamen** mingguan, **VIP lantai 2**, **laporan harian** dengan klaim.
- Reputasi 1–5★ memang menjadi pintu kunci semua item penting.

## 9. Keputusan yang perlu dari Anda

1. **Top-up uang sungguhan & iklan berhadiah.** Desain memuat paket Rp 10.000–99.000 dan "tonton iklan". Membuatnya nyata butuh payment gateway, iklan, dan kebijakan; selain itu top-up uang bisa merusak keadilan peringkat. Usulan: tampilkan layarnya tetapi **dinonaktifkan** ("segera"), dan beri "bantuan modal" gratis terbatas (mis. sekali sehari) agar pemain tidak buntu.
2. **Bisa bangkrut?** Desain mengisyaratkan tidak ada game over (ada bantuan modal). Usulan: tidak ada game over; kas boleh menipis, pemain dibantu modal darurat.
3. **Aset gambar:** setuju saya potong dan hapus latarnya dari JPEG yang ada? Hasilnya cukup untuk bilik, pelanggan, ikon, dan item. Untuk animasi (berjalan, mengetik) atau banyak variasi pelanggan, gambar tambahan perlu dibuat.
4. **Ikon UI:** desain memakai Google Material Symbols. Usulan: pakai SVG inline untuk ikon yang dipakai saja (lebih ringan dari memuat seluruh font ikon).


## 10. Status build (Desember 2026)

Sudah ada: mesin per jam (pelanggan, billing, paket, kantin, OP, kejadian, CCTV, turnamen, misi harian + mingguan, pencapaian, gelar "Perjalanan Juragan", musim, pelanggan langganan), 16 lembar UI, animasi (pelanggan berjalan masuk/keluar, angka uang melayang, penghitung waktu pesanan, asap PC rusak, OP tampil di ruangan, rak kantin), suara buatan kode (efek, musik lo-fi, derik keyboard), panduan interaktif (Coach), panel samping desktop, dialog konfirmasi bergaya game, ringkasan saat kembali, dan migrasi save lewat `normalize`.

Perubahan dari desain asli yang disengaja:
- Reputasi untuk Lantai 2 VIP = 4,8★ (bukan 5,0★) dan VIP #4 = 4,9★: 5,0★ murni nyaris mustahil dengan rata-rata bintang bergerak.
- Tombol "Bersihkan" membersihkan maksimal 3 bilik terkotor, berbayar Rp 3.000 per bilik, dengan jeda 1 jam.
- Batas waktu pesanan ikut kecepatan (3 jam permainan × kecepatan) agar tidak mustahil di 4×.
- Top-up uang dan iklan berhadiah dihapus; tidak ada bangkrut (modal darurat Rp 100.000 saat kas < 100 rb).

Belum ada: login Google/Cloud Save/peringkat online untuk Nge-Warnet (butuh lapisan auth bersama `src/shared` + tabel Supabase per game), dashboard admin untuk Warnet (presence butuh login), animasi sprite pelanggan sungguhan (butuh gambar tambahan), pengujian di HP asli.

## 11. Perbandingan dengan Nge-Kost (jujur)

Warnet lebih unggul: tampilan cerah yang konsisten dengan sprite sungguhan, animasi (pelanggan berjalan, angka melayang, penghitung waktu pesanan), pelayanan langsung lewat ketukan, panduan interaktif per situasi, layout desktop dengan panel samping, kode simpan, hadiah harian berseri, ending + warisan, pengaturan ukuran teks/kontras/mode hemat (termasuk otomatis saat baterai rendah), grafik keuangan, ringkasan saat kembali, kecepatan 1–8×, dan struktur kode yang terpisah.

Setara: akun (satu akun untuk kedua game), Cloud Save dengan deteksi bentrok, peringkat online terverifikasi replay, admin membedakan game, pinjaman, usaha sampingan.

Kost masih unggul: kedalaman isi (sekitar 460 kejadian vs 39 di Warnet, termasuk 5 cerita pelanggan langganan), investasi lahan dan cabang, hubungan dan cerita penghuni yang panjang, peta kota hidup, laporan masalah ke server, pengumuman, dan jumlah tes.

## 12. Online Nge-Warnet

- **Akun:** memakai sesi Supabase yang sama dengan Nge-Kost (kunci penyimpanan yang sama), jadi masuk sekali berlaku untuk keduanya. Google, email/sandi, dan daftar tersedia di menu Pengaturan > Akun & Cloud Save.
- **Cloud Save:** tabel baru `warnet_saves` (jalankan `supabase/warnet.sql` di SQL Editor). Tanpa tabel itu, Cloud Save menampilkan "belum diaktifkan di server" dan game tetap jalan lokal.
- **Peringkat:** memakai tabel `leaderboard_entries` yang sudah ada (category `challenge`, scope `warnet:all`), tanpa SQL tambahan. Skor = total cuan hasil **pemutaran ulang** rekaman aksi di server (`api/warnet/submit.ts`, mesin dibundel ke `api/_lib/warnetReplay.js` oleh `npm run build`).
- **Kehadiran:** `presence/ping` dengan versi `w1.0`; dashboard admin menampilkannya sebagai "Warnet 1.0".
- **Batas verifikasi:** bonus hadiah harian (kelipatan Rp 100 rb sampai Rp 700 rb) dan warisan (maks. Rp 3 juta) dicatat dalam rekaman tetapi tidak bisa dibuktikan server; efeknya hanya pada kas awal, bukan pada total cuan.
