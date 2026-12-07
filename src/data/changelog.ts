/** Catatan pembaruan yang tampil ke pemain ("Yang Baru"). Tambahkan entri baru di paling atas dan naikkan APP_VERSION. */
export interface ChangelogEntry {
  version: string;
  date: string;
  title: string;
  items: string[];
}

export const CHANGELOG: ChangelogEntry[] = [
  {
    version: '1.19',
    date: '2026-12-07',
    title: 'Liga, seri misi, dan kota Surabaya',
    items: [
      'Liga Juragan: musim 90 hari. Bersaing dengan juragan lain berdasarkan pertumbuhan kekayaan bersih; tiga besar mendapat uang, berlian, dan XP. Lihat tab Liga di Misi.',
      'Seri Misi bercerita (rangkaian 5 langkah) dan Tantangan Sukarela seperti Bebas Utang 180 hari dan Kamar Selalu Penuh. Lihat tab Seri di Misi.',
      'Tema Pekan: tiap 7 hari, tindakan tertentu (kebersihan, keakraban, bisnis, bertumbuh) memberi XP tambahan.',
      'Tiga proyek raksasa untuk juragan kelas atas: Yayasan Beasiswa, Klinik Warga, dan Menara Kost Nusantara.',
      'Peta Surabaya terbuka: pelabuhan Tanjung Perak, Tugu Pahlawan, Tunjungan Plaza, dan Kali Mas.',
      'Empat hiasan kost baru (bonsai, taman vertikal, gazebo, gapura batik) dan empat warna fasad baru.',
      'Kost cabang Bandung (vila Dago berdinding kayu dan kaca) dan Surabaya (gedung art deco kolonial) kini punya bangunan khas sendiri.',
      'Kartu "Target berikutnya" muncul setelah langkah awal selesai, menunjukkan tujuan yang sebaiknya dikejar.',
    ],
  },
  {
    version: '1.18',
    date: '2026-12-07',
    title: 'Untuk juragan kelas atas',
    items: [
      'Dana Kampung: salurkan kekayaan besar ke lingkungan (Rp 50 juta, Rp 500 juta, atau Rp 5 miliar) untuk menaikkan reputasi lingkungan dan nama baik. Ada di lembar Momen Kota, dengan jeda 30 hari.',
      'Peringkat: game yang lebih panjang (sampai 10 tahun game) kini bisa mendapat tanda ✓ terverifikasi.',
      'Notifikasi pengingat kini aktif untuk perangkat yang mengizinkannya.',
    ],
  },
  {
    version: '1.17',
    date: '2026-12-07',
    title: 'Manajer pondok lebih berguna',
    items: [
      'Manajer cabang kini menjaga harga sewa pondok tetap wajar: sewa yang terlalu mahal atau terlalu murah dikembalikan ke sekitar harga pasar tiap bulan.',
      'Animasi baru di peta ikut berhenti bila perangkat meminta mengurangi gerakan.',
    ],
  },
  {
    version: '1.16',
    date: '2026-12-07',
    title: 'Peta Bandung dan proyek kota baru',
    items: [
      'Peta Bandung kini terbuka: kampus ITB, Gedung Sate, Paris Van Java, Cihampelas Walk, dan Sungai Cikapundung. Pindah kota lewat tombol di peta.',
      'Ekonomi Bandung punya musim sendiri (mahasiswa baru, ujian, libur panjang) dan persaingan kafe yang lebih ketat.',
      'Dua proyek kota baru di Jakarta: Taman Warga SCBD Timur dan Lapangan Futsal Warga Tebet. Menaikkan reputasi lingkungan dan memberi pendapatan pasif.',
      'Jenjang karier baru setelah Legenda: Maharaja Kost Nusantara.',
      'Hujan abu Merapi kini terlihat di peta Yogyakarta saat terjadi.',
      'Penghuni pondok punya cerita kecil: sibuk skripsi, dapat promosi, hingga menjelang wisuda.',
    ],
  },
  {
    version: '1.15',
    date: '2026-12-07',
    title: 'Alasan untuk kembali tiap hari',
    items: [
      'Misi Harian: tiga tugas ringan yang berganti tiap hari (tagih sewa, terima penghuni, momen kota, kegiatan pondok, dan lainnya). Selesaikan ketiganya untuk bonus.',
      'Jendela "Selamat datang kembali": ringkasan kas, penghuni baru, pesan, dan hal yang menunggu setelah kamu pergi beberapa hari.',
      'Momen kota bercabang: beberapa momen Jakarta kini memberi dua pilihan, misalnya ikut jaga siaga banjir atau cukup kirim karung pasir, dengan imbalan berbeda.',
    ],
  },
  {
    version: '1.14',
    date: '2026-12-07',
    title: 'Pondok teladan dan alumni',
    items: [
      'Pondok teladan: terisi hampir penuh dan penghuni betah berbulan-bulan memberi bonus tiap 3 bulan. Lihat lencana 🏅 di kartu pondok.',
      'Mantan penghuni yang lulus atau pindah kerja kadang mampir membawa oleh-oleh dan sumbangan untuk pondok.',
    ],
  },
  {
    version: '1.13',
    date: '2026-12-07',
    title: 'Pondok lebih seimbang dan lebih hidup',
    items: [
      'Harga sewa pondok kini berpengaruh nyata: terlalu mahal membuat peminat berkurang dan penghuni pindah, sedikit di bawah pasaran membuat bilik cepat terisi. Gaji manajer cabang diturunkan menjadi sekitar Rp 1,6 juta.',
      'Kabar dari penghuni: lulus kuliah, pindah kerja, tidak betah, menunggak, atau pindah ke kost yang lebih murah.',
      'Dua medali baru: Pondok Penuh dan Pondok Betah.',
      'Petunjuk singkat sekali-lihat saat pertama kali membuka Kelola pondok dan Reputasi Lingkungan.',
    ],
  },
  {
    version: '1.12',
    date: '2026-12-07',
    title: 'Jakarta makin hidup',
    items: [
      'Festival kampung di Lapangan Gang Mawar: Lomba 17-an (panjat pinang), Bazar Takjil Ramadan, Lampion & Barongsai Imlek, dan Pohon Natal. Ambil hadiah festivalnya sekali per tahun lewat tombol Momen.',
      '10 momen kota baru di Jakarta: tukang sayur, kerja bakti, arisan RT, pengajian, futsal warga, siaga banjir, dan lainnya.',
      'Reputasi Lingkungan baru: ikut momen dan festival menaikkan kepercayaan warga RT, dari Warga Baru sampai Sesepuh Lingkungan, dan menambah minat calon penghuni hingga +8%.',
      'Tiga medali baru: Warga Aktif, Tokoh Kampung, dan Pemburu Momen.',
    ],
  },
  {
    version: '1.11',
    date: '2026-12-07',
    title: 'Kost cabang jadi pondok sungguhan',
    items: [
      'Kost cabang kini punya 8 bilik, penghuni, dan lamaran calon penghuni sungguhan. Ketuk bangunan joglo di peta Yogyakarta, atau tombol "Kelola pondok" di Cabang.',
      'Atur sewa tiap bilik, terima atau tolak lamaran, bersihkan bilik, dan adakan kegiatan pondok: ngangkring bareng, kerja bakti, atau selamatan.',
      'Manajer cabang merapikan bilik dan menerima lamaran yang cocok secara otomatis. Pendapatan cabang kini berasal dari sewa penghuni yang nyata.',
      'Tampilan pondok bernuansa joglo dan batik, berbeda dari kost Jakarta.',
    ],
  },
  {
    version: '1.10',
    date: '2026-12-07',
    title: 'Yogyakarta makin hidup',
    items: [
      'Kost cabang Yogyakarta kini berbentuk rumah joglo dengan pendopo, kolam koi, dan atap genteng tanah liat.',
      'Suasana wisuda di depan Rektorat UGM saat musim wisuda (Februari, Mei, Agustus, November).',
      'Tiga medali baru: Juragan Jogja, Raja Angkringan, dan Juragan Kampus.',
      'Kartu kota di Cabang kini menampilkan musim kampus dan bonus usaha sekitar.',
      'Tombol pindah kota tidak lagi menutupi kontrol kecepatan, dan glow lampu malam di HP lebih halus.',
      'Kecepatan 24× dihapus; pilihan kecepatan kini 1×, 2×, dan 8×.',
    ],
  },
  {
    version: '1.9',
    date: '2026-12-07',
    title: 'Peta Yogyakarta resmi dibuka',
    items: [
      'Kost cabang Yogyakarta punya peta sendiri: kawasan kampus UGM, kampung kos, sawah, Selokan Mataram, dan Monjali. Pindah kota lewat tombol Jakarta / Yogyakarta di peta.',
      'Usaha khas Yogya: angkringan, burjo, fotokopi, rental motor, dan homestay. Kavling di Yogyakarta hanya bisa dibeli setelah kost cabangnya dibuka.',
      'Ekonomi mengikuti musim kampus dan wisata: penerimaan mahasiswa baru, ujian, libur panjang, plus kejadian seperti wisuda UGM, Sekaten, dan abu Merapi.',
      'Usaha di dekat kost cabang ikut mengangkat pendapatannya.',
    ],
  },
  {
    version: '1.8',
    date: '2026-12-07',
    title: 'Membuka kota baru kini jadi pencapaian besar',
    items: [
      'Membuka kost cabang di kota lain lebih mahal dan butuh level lebih tinggi. Urutannya setelah Jakarta: Yogyakarta (Lv 10), lalu Bandung (Lv 12), lalu Surabaya (Lv 14).',
      'Cabang yang sudah kamu buka sebelumnya tidak berubah nilainya.',
      'Peta tiap kota akan datang bertahap, dimulai dari Yogyakarta.',
    ],
  },
  {
    version: '1.7',
    date: '2026-12-07',
    title: 'Kota makin hidup: usahamu punya pesaing',
    items: [
      'Usaha kavling (kontrakan, laundry, minimarket, kafe) dan kost cabang kini bersaing dengan usaha lain. Pesaing bisa membuka usaha di dekatmu, gencar promo, atau tutup, dan kamu mendapat kabarnya di Pesan.',
      'Persaingan memengaruhi pendapatan (×0,60 sampai ×1,00). Lawan dengan menjaga stok, menaikkan tingkat bangunan, menjaga reputasi kost, dan menjalankan Promo 30 hari. Lihat kartu "Persaingan" di lembar Usaha dan Kavling.',
      'Perbaikan: perahu, label promo, burung, dan lampion di peta tidak lagi "terbang" ke pojok layar.',
      'Perbaikan: skor tetap bisa dikirim ke peringkat setelah game diperbarui. Skor dari permainan yang dimulai sebelum pembaruan tampil tanpa tanda ✓; mulai permainan baru agar terverifikasi.',
    ],
  },
  {
    version: '1.6',
    date: '2026-12-05',
    title: 'Target Legenda, cari teman, dan akunmu di tanganmu',
    items: [
      '7 medali Legenda baru sebagai tujuan jangka panjang setelah Juragan Legenda: Miliarder Kost, Taipan Properti, Lima Tahun Setia, Raja Cabang, Gedung Penuh Sesak, Kost Sempurna, dan Kaya Tanpa Utang (+150 XP tiap medali).',
      'Kunjungi kost teman lewat username: buka Peringkat, ketik username di kotak "Kunjungi kost teman". Lima kunjungan terakhir tersimpan.',
      'Skor terverifikasi (✓) kini tetap sah setelah kamu menutup game atau pindah perangkat, dan absen harian, hadiah admin, serta kode redeem tidak lagi membatalkannya. Mulai permainan baru agar skormu bisa terverifikasi.',
      'Akunmu milikmu: di tab Akun ada tombol "Unduh data saya" dan "Hapus akun saya".',
      'Fasilitas baru kini terlihat di kostmu: ruang tamu, pojok gym, mushola, lift, dan rooftop, baik di tampilan dalam maupun di peta.',
      'Pengingat hadiah harian (opsional): aktifkan di HP juragan → Pengaturan → Pengingat hadiah harian.',
      'Perbaikan: klaim absen harian tidak lagi menghapus buku tamu dan jempol di kostmu.',
    ],
  },
  {
    version: '1.5',
    date: '2026-12-04',
    title: 'Berkunjung, kode hadiah, dan banyak perbaikan',
    items: [
      'Berkunjung ke kost teman: buka Peringkat, ketuk kost mana saja, lalu tekan "Masuk & Kunjungi". Lihat interiornya, isi buku tamu, beri jempol, dan ambil bonus kunjungan harian.',
      'Kode Redeem: ada ikon "Kode" di HP juragan untuk menukar kode hadiah dari event dan giveaway.',
      'Event Global: bonus sewa, bonus XP, dan diskon bangun bisa aktif sewaktu-waktu. Cek chip emas di layar atas.',
      'Pengumuman kini berjalan sebagai teks bergulir dan muncul langsung tanpa perlu memuat ulang.',
      'Kabar baru tidak lagi menutup panel yang sedang kamu buka. Kabarnya menunggu di Pesan.',
      'Sewa naik otomatis saat fasilitas ditingkatkan, dan menu Aset & Fasilitas menyatukan semua perawatan serta upgrade.',
      'Peringkat Paling Kaya lebih rinci dan skor terkirim otomatis.',
      'Perbaikan: mengetuk kamar saat berkunjung tidak lagi mengembalikanmu ke kost sendiri.',
    ],
  },
];

export const LATEST_VERSION = CHANGELOG[0]!.version;

const KEY = 'nge-kost:seen-version';

export function seenVersion(ls: Pick<Storage, 'getItem'> | null): string | null {
  try { return ls?.getItem(KEY) ?? null; } catch { return null; }
}

export function markVersionSeen(ls: Pick<Storage, 'setItem'> | null, v: string = LATEST_VERSION): void {
  try { ls?.setItem(KEY, v); } catch { /* penyimpanan tidak tersedia */ }
}

/**
 * Perlu menampilkan "Yang Baru"? Permainan baru (hari 0, belum pernah melihat apa pun) dianggap sudah paling baru;
 * pemain lama yang belum punya catatan versi tetap diberi tahu.
 */
export function shouldShowWhatsNew(seen: string | null, elapsedDays: number): boolean {
  if (seen === LATEST_VERSION) return false;
  if (seen === null && elapsedDays === 0) return false;
  return true;
}

/** Entri yang belum dilihat (terbaru dulu); tanpa catatan, hanya entri terbaru. */
export function unseenEntries(seen: string | null): ChangelogEntry[] {
  if (!seen) return CHANGELOG.slice(0, 1);
  const i = CHANGELOG.findIndex((e) => e.version === seen);
  return i === -1 ? CHANGELOG.slice(0, 1) : CHANGELOG.slice(0, i);
}
