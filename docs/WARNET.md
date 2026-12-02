# Nge-Warnet — Rancangan Inti (draf untuk ditinjau)

Status: **hanya rancangan, belum ada kode game.** Kode akan hidup di `src/warnet/` dan tidak boleh mengimpor kode khusus Nge-Kost (dijaga `tests/separation.test.ts`). Pemisahan kode bersama ke `src/shared/` dilakukan nanti, saat Nge-Warnet benar-benar membutuhkannya.

Acuan visual: mockup "WARNET JAYA" (tema gelap, kuning-oranye `#FFC176`, cyan `#5DEAFF`, font Chivo/Outfit/Geist Mono). Layar: Mulai, HUD gameplay, Upgrade Bilik & PC.

## 1. Inti permainan

Pemain mengelola satu warnet gaming dari siang sampai dini hari. Pendapatan datang dari **banyak pelanggan singkat tiap hari** (bukan sewa bulanan seperti kost). Keseruan datang dari tiga hal:

1. **Kapasitas vs keramaian:** jumlah PC dan jam ramai menentukan berapa pelanggan yang terlayani atau pulang.
2. **Pelayanan langsung:** pelanggan memesan (mie, kopi, es teh), pemain mengantarnya tepat waktu.
3. **Siklus upgrade:** PC menua, game baru butuh spek lebih tinggi, jadi uang harus terus diinvestasikan.

## 2. Waktu

- Satu hari permainan punya **24 jam permainan**; warnet buka 10.00–03.00 (jam buka bisa diatur, mempengaruhi listrik dan gaji).
- Kecepatan awal: **1 hari ≈ 5 menit nyata** (1 jam permainan ≈ 12 detik), dengan pilihan 2×, 8×, 24× seperti Nge-Kost.
- Simulasi pelanggan berjalan **per jam permainan**, sisanya (harga, biaya, kejadian) per hari dan per bulan. Tetap deterministik dengan RNG bersemai agar peringkat bisa diverifikasi ulang.

## 3. Entitas

**Bilik/PC (`Station`)**: jenis (`reguler`, `vip`, `konsol`), tingkat tiap komponen (PC, monitor, keyboard/mouse, kursi, meja), kondisi 0–100 (aus tiap jam terpakai), status (`kosong`, `dipakai`, `rusak`, `dibersihkan`).

**Pelanggan (`Customer`)**: tipe, anggaran, kesabaran, game favorit, kepuasan, status member.
- Tipe: pelajar (siang, hemat), mahasiswa (sore, tugas dan game), gamer (malam, spek tinggi), ojol (singkat, charge/wifi), freelancer (tenang, lama), bocil (ramai, hati-hati kerusakan).
- Pelanggan tidak disimulasikan satu per satu tanpa batas: yang **hadir di dalam** (maks. jumlah bilik + antrean) adalah objek nyata; arus yang datang dihitung dari kurva permintaan.

**Pesanan (`Order`)**: bilik, item, waktu pesan, batas sabar. Pelanggan yang dilayani cepat memberi kepuasan dan tip; yang lupa dikecewakan.

**Karyawan**: operator (billing, antrean, melayani), teknisi (merawat dan memperbaiki PC), keamanan (cegah keributan dan kehilangan). Dibuka bertahap.

## 4. Permintaan dan pendapatan

```
permintaan per jam = dasar(jam, hari, musim, lokasi)
                   × daya tarik(reputasi bintang, spek, harga vs pasar, promo)
                   × pengaruh saingan × pengaruh acara (game rilis, ujian, libur)

terlayani = min(permintaan, bilik kosong + sedikit antrean)
pendapatan = Σ sesi × tarif per jam × lama sesi  + penjualan pesanan
```

Kurva dasar: sepi pagi, sedang siang (pelajar pulang), ramai sore dan malam, puncak 20.00–01.00, akhir pekan lebih tinggi. Angka final dituning lewat tes simulasi.

**Tarif (diatur pemain):** reguler ± Rp 4.000–7.000/jam, VIP ± Rp 8.000–15.000/jam, paket (3 jam, paket begadang malam, member). Harga di atas pasar menekan permintaan, harga di bawah pasar menarik tetapi mengurangi laba.

**Biaya:** listrik (per PC per jam, naik dengan spek dan AC), internet (paket bandwidth bulanan, naik bila PC banyak), sewa ruko, gaji, bahan kantin, perawatan/penggantian komponen, pajak/izin kecil. Biaya listrik dan internet menjadi tekanan utama agar pemain tidak sekadar menambah PC.

**Reputasi:** bintang 1,0–5,0 (di mockup 4,8). Naik dari kepuasan, kecepatan layanan, kebersihan, jaringan stabil; turun dari antrean panjang, PC rusak, pesanan terlupa. Reputasi membuka item (contoh "AC 1 PK Dingin: butuh reputasi 4,5").

## 5. Aksi pemain

- **Pelayanan:** ketuk pesanan di bilik, antar tepat waktu.
- **Operasional:** reset PC setelah sesi, bersihkan bilik, perbaiki PC rusak (sendiri atau lewat teknisi).
- **Pengaturan:** tarif, jam buka, promo, paket, jam happy hour.
- **Investasi:** upgrade PC/monitor/keyboard/kursi/fasilitas (tab di mockup: PC & Monitor, Kursi & Meja, Fasilitas, Ekspansi), tambah bilik, sewa ruko lebih besar.

## 6. Kejadian

Listrik padam (genset?), jaringan lemot (ISP), virus/PC hang, pelanggan berisik atau berantem, kehilangan barang, razia, turnamen kecil (pemasukan besar, butuh persiapan), rilis game baru (permintaan spek tinggi), libur sekolah, ujian (permintaan turun), saingan membuka warnet baru atau promo, kunjungan inspeksi.

## 7. Progres dan ekspansi

- Level dan misi (harian/mingguan) seperti Nge-Kost, dengan tujuan jangka panjang yang berbeda (warnet legendaris, juara kota).
- Ekspansi bertahap: 8 → 12 → 20 → 30 PC; lantai 2; ruang VIP; area konsol (PS); pojok kafe; cabang kedua.
- Peta kota untuk cabang dan saingan **belum diputuskan** (lihat pertanyaan terbuka).

## 8. Model data (sketsa TypeScript)

```ts
type StationKind = 'reguler' | 'vip' | 'konsol';
interface Station {
  id: string; kind: StationKind;
  gear: { pc: number; monitor: number; input: number; chair: number; desk: number }; // tingkat 1..5
  condition: number; status: 'kosong' | 'dipakai' | 'rusak' | 'dibersihkan';
  customerId: string | null;
}
interface Customer {
  id: string; kind: 'pelajar' | 'mahasiswa' | 'gamer' | 'ojol' | 'freelancer' | 'bocil';
  budget: number; patience: number; satisfaction: number; member: boolean;
  stationId: string | null; sessionEndsHour: number; favoriteGame: string;
}
interface Order { id: string; stationId: string; item: string; placedAt: number; patienceUntil: number }
interface WarnetState {
  clock: { day: number; hour: number }; finance: { cash: number; /* buku kas */ };
  rating: number; tariff: { reguler: number; vip: number }; openHours: [number, number];
  stations: Station[]; customers: Customer[]; orders: Order[]; staff: unknown[];
  market: { demandIndex: number; rivals: unknown[] }; progress: { xp: number; missions: unknown[] };
}
```

Urutan sistem per jam: `kedatangan → pemilihan bilik → sesi berjalan → pesanan → keausan → kepuasan`. Per hari: `biaya harian → reputasi → kejadian`. Per bulan: `tagihan internet/sewa/gaji`.

## 9. Layar (dari mockup)

1. **Mulai:** logo, "Main Sekarang", "Masuk dengan Google (Simpan Progres)".
2. **HUD:** kas, hari dan jam, rating bintang; banner kejadian/pesanan; deretan bilik dengan pelanggan; bilah bawah 5 menu (label di gambar kurang terbaca, usulan: Bilik, Pelanggan, Staf, Misi, Toko).
3. **Lembar upgrade:** tab kategori, kartu item dengan level, efek angka, harga, dan kunci reputasi.
4. **Versi web/desktop:** panel samping menggantikan lembar bawah; deretan bilik memakai lebar penuh.

## 10. Kode bersama (ditunda)

Kandidat yang nanti dipindah ke `src/shared/` setelah Nge-Warnet berjalan dan kebutuhannya jelas: RNG bersemai, kalender, buku kas dan pinjaman, XP/level/misi, login dan peringkat, mesin audio, pola `store` dan `Gate`, mode kualitas grafis, penyimpanan dan migrasi. Aturan: jangan memindahkan apa pun sebelum ada pemakai kedua yang nyata.

## 11. Tahapan pembangunan

1. **Mesin inti tanpa tampilan** + tes simulasi: bilik, pelanggan per jam, tarif, biaya, reputasi. Tuning ekonomi lewat tes sebelum UI.
2. **Tampilan bilik** (HUD + deretan bilik + lembar upgrade) mengikuti mockup.
3. **Pesanan dan pelayanan**, kejadian, keausan dan perbaikan.
4. **Karyawan, kantin, ekspansi, misi, peringkat online.**
5. **Suara, seni aset, layout desktop, uji di HP.**

## 12. Pertanyaan terbuka (perlu keputusan Anda)

1. **Peta kota:** dibuang, atau dipakai untuk cabang dan saingan?
2. **Tekanan kegagalan:** bisa bangkrut (kas habis berkepanjangan → game over), atau selalu ada jalan pulih (pinjaman darurat)? Di Nge-Kost tidak ada kegagalan.
3. **Login:** main tanpa login dulu (progres lokal) lalu login Google untuk menyimpan, atau wajib login?
4. **Skala waktu:** 1 hari ≈ 5 menit nyata cukup, atau lebih cepat?
5. **Seni:** gambar dibuat dengan kode (seperti Nge-Kost) atau Anda menyediakan aset pixel-art seperti di mockup?
