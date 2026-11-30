import { defineEvents } from '../../engine/events/define';

/**
 * Kisah individu penghuni: sakit, kehilangan, patah hati, uang, karier, keluarga.
 * Beberapa kejadian punya lanjutan (chain) yang bergantung pada keputusan awal.
 */
export default defineEvents([
  // ---------------------------------------------------------------- sakit
  {
    id: 'penghuni_sakit_demam_minta_obat',
    cat: 'penghuni',
    weight: 6,
    cooldown: 50,
    world: { minTenants: 1 },
    subject: { tenant: true },
    boost: [
      { world: { season: 'hujan' }, mult: 2 },
      { tenant: { minStress: 60 }, mult: 1.8 },
    ],
    text: '{bu}, {sorry}, saya demam dari semalam, badan menggigil terus. Mau keluar beli obat kok lemes banget. Ada obat atau tukang bubur lewat nggak ya?',
    choices: [
      {
        label: 'Antar obat dan bubur ke kamar',
        cost: 45_000,
        outcomes: [
          {
            result: '{name} makan bubur pelan-pelan sambil bilang makasih berkali-kali. Besoknya demamnya turun.',
            fx: [
              { t: 'sick', to: 'subject', days: 2 },
              { t: 'sat', to: 'subject', v: 6 },
              { t: 'bond', to: 'subject', v: 8, kind: 'dirawat_saat_sakit' },
            ],
          },
        ],
      },
      {
        label: 'Suruh ke klinik terdekat, ongkos ojek ditanggung',
        cost: 30_000,
        outcomes: [
          {
            w: 3,
            result: 'Kata dokter cuma radang biasa. {name} pulang bawa obat dan istirahat tiga hari.',
            fx: [{ t: 'sick', to: 'subject', days: 3 }, { t: 'sat', to: 'subject', v: 3 }],
          },
          {
            w: 1,
            result: 'Ternyata tipus, harus rawat jalan seminggu. {name} sempat down tapi tetap berterima kasih sudah diantar.',
            fx: [{ t: 'sick', to: 'subject', days: 6 }, { t: 'stress', to: 'subject', v: 6 }, { t: 'chain', id: 'penghuni_sakit_demam_kambuh', days: 5 }],
          },
        ],
      },
      {
        label: 'Bilang minum paracetamol dan tidur aja dulu',
        outcomes: [
          {
            result: '{name} menuruti, tapi malamnya demam makin tinggi dan sendirian di kamar. Pagi-pagi dia pucat banget.',
            fx: [{ t: 'sick', to: 'subject', days: 5 }, { t: 'sat', to: 'subject', v: -7 }, { t: 'bond', to: 'subject', v: -6, kind: 'dibiarkan_sakit' }],
          },
        ],
      },
    ],
    ignore: {
      result: '{name} akhirnya merangkak ke warung sendiri. Pulang-pulang muka pucat, dan jelas kecewa nggak ada yang nengok.',
      fx: [{ t: 'sick', to: 'subject', days: 5 }, { t: 'sat', to: 'subject', v: -8 }, { t: 'bond', to: 'subject', v: -5, kind: 'dibiarkan_sakit' }],
    },
  },
  {
    id: 'penghuni_sakit_demam_kambuh',
    cat: 'penghuni',
    chain: true,
    weight: 1,
    expire: 2,
    text: '{bu}, badan saya panas lagi, padahal obat dari klinik belum habis. Kata dokter harus kontrol, tapi uang saya nipis banget minggu ini...',
    choices: [
      {
        label: 'Bayari kontrol dan tebus obat',
        cost: 180_000,
        outcomes: [
          {
            result: '{name} kontrol, obat diganti, dan seminggu kemudian sudah segar. Dia bilang {bu} sudah kayak orang tua kedua.',
            fx: [{ t: 'sat', to: 'subject', v: 7 }, { t: 'stress', to: 'subject', v: -6 }, { t: 'bond', to: 'subject', v: 12, kind: 'dibayari_berobat' }],
          },
        ],
      },
      {
        label: 'Kasih pinjaman kecil, boleh dicicil',
        cost: 100_000,
        outcomes: [
          {
            result: '{name} berangkat kontrol dengan lega. Dia janji nyicil begitu gajian.',
            fx: [{ t: 'sat', to: 'subject', v: 3 }, { t: 'bond', to: 'subject', v: 4, kind: 'dipinjami_uang' }, { t: 'tenantCash', to: 'subject', v: -60_000 }],
          },
        ],
      },
    ],
    ignore: {
      result: '{name} nggak jadi kontrol, cuma minum jamu dari warung. Sakitnya berkepanjangan dan semangatnya turun.',
      fx: [{ t: 'sick', to: 'subject', days: 6 }, { t: 'sat', to: 'subject', v: -8 }, { t: 'stress', to: 'subject', v: 6 }],
    },
  },

  // ---------------------------------------------------------------- kehilangan
  {
    id: 'penghuni_dompet_hilang_di_angkot',
    cat: 'penghuni',
    weight: 5,
    cooldown: 80,
    subject: { tenant: true },
    boost: [{ tenant: { maxCash: 500_000 }, mult: 1.5 }],
    text: '{bu}, dompet saya hilang di angkot tadi sore. KTP, ATM, sama uang makan seminggu ada di situ. Saya lemes banget...',
    choices: [
      {
        label: 'Pinjami uang makan dulu Rp200.000',
        cost: 200_000,
        outcomes: [
          {
            result: '{name} hampir nangis saking leganya. Dia janji ganti begitu ATM-nya jadi.',
            fx: [{ t: 'stress', to: 'subject', v: -6 }, { t: 'bond', to: 'subject', v: 9, kind: 'dipinjami_uang' }, { t: 'sat', to: 'subject', v: 4 }],
          },
        ],
      },
      {
        label: 'Temani lapor polisi dan blokir kartu',
        outcomes: [
          {
            w: 2,
            result: 'Kartu sempat diblokir sebelum ada transaksi aneh. Capek seharian, tapi {name} merasa ditemani.',
            fx: [{ t: 'stress', to: 'subject', v: -3 }, { t: 'bond', to: 'subject', v: 6, kind: 'ditemani_lapor' }],
          },
          {
            w: 1,
            result: 'Terlambat, saldo sudah ditarik sebagian. {name} lunglai, tapi tetap berterima kasih sudah diurusin.',
            fx: [{ t: 'tenantCash', to: 'subject', v: -300_000 }, { t: 'bond', to: 'subject', v: 4, kind: 'ditemani_lapor' }, { t: 'stress', to: 'subject', v: 4 }],
          },
        ],
      },
      {
        label: 'Bilang, "Yang sabar ya, namanya musibah."',
        outcomes: [
          {
            result: '{name} mengangguk lesu. Jelas butuh lebih dari sekadar kata-kata, tapi dia nggak berani minta.',
            fx: [{ t: 'stress', to: 'subject', v: 6 }, { t: 'sat', to: 'subject', v: -4 }],
          },
        ],
      },
    ],
    ignore: {
      result: '{name} makan mi instan tiga hari dan nggak enak minta tolong lagi. Wajahnya makin kuyu.',
      fx: [{ t: 'stress', to: 'subject', v: 8 }, { t: 'sat', to: 'subject', v: -6 }],
    },
  },
  {
    id: 'penghuni_hp_dicopet_ojol_kerja',
    cat: 'penghuni',
    weight: 3,
    cooldown: 100,
    subject: { tenant: { occupation: ['ojol', 'freelancer'] } },
    text: '{bu}, HP saya diambil orang pas lagi istirahat di warung. Padahal itu alat kerja saya, order masuk semua dari situ. Mau nangis rasanya, {bu}.',
    choices: [
      {
        label: 'Pinjamkan HP lama untuk sementara',
        outcomes: [
          {
            result: 'HP lamamu dipakai {name} buat narik lagi. Dia bilang pelan, "Utang budi saya, {bu}."',
            fx: [{ t: 'bond', to: 'subject', v: 10, kind: 'dipinjami_hp' }, { t: 'stress', to: 'subject', v: -5 }, { t: 'sat', to: 'subject', v: 4 }],
          },
        ],
      },
      {
        label: 'Bantu cicil HP baru Rp1.200.000',
        cost: 1_200_000,
        outcomes: [
          {
            result: '{name} langsung kerja lagi besoknya. Tiap bulan dia janji nyicil lewat potongan sewa.',
            fx: [{ t: 'sat', to: 'subject', v: 9 }, { t: 'bond', to: 'subject', v: 14, kind: 'dibantu_beli_hp' }, { t: 'stress', to: 'subject', v: -8 }],
          },
        ],
      },
      {
        label: 'Sarankan lapor polisi dan tunggu klaim',
        outcomes: [
          {
            result: 'Laporan dibuat, tapi tanpa HP {name} susah cari rejeki. Minggu itu penghasilannya anjlok.',
            fx: [{ t: 'tenantCash', to: 'subject', v: -400_000 }, { t: 'stress', to: 'subject', v: 7 }, { t: 'bond', to: 'subject', v: -3, kind: 'dibiarkan_susah' }],
          },
        ],
      },
    ],
    ignore: {
      result: '{name} pinjam HP teman satu-satu buat narik. Seminggu kemudian dia terlihat makin capek dan menjauh.',
      fx: [{ t: 'stress', to: 'subject', v: 8 }, { t: 'sat', to: 'subject', v: -6 }],
    },
  },
  {
    id: 'penghuni_kunci_kamar_hilang',
    cat: 'penghuni',
    weight: 7,
    cooldown: 45,
    expire: 1,
    subject: { tenant: true },
    boost: [{ tenant: { trait: 'boros' }, mult: 1.3 }, { tenant: { trait: 'jorok' }, mult: 1.3 }],
    text: 'Aduh {bu}, kunci kamar {room} nggak ketemu! Udah bongkar tas, kantong celana, sampai cek motor. Padahal harus berangkat sekarang...',
    choices: [
      {
        label: 'Panggil tukang kunci, ganti gembok',
        cost: 150_000,
        outcomes: [
          {
            result: 'Gembok diganti dan kunci cadangan diserahkan. {name} lega, kamarnya jadi lebih aman.',
            fx: [{ t: 'sat', to: 'subject', v: 4 }, { t: 'room', to: 'subject', field: 'condition', v: 3 }],
          },
        ],
      },
      {
        label: 'Pakai kunci cadangan, tapi pasang denda Rp25.000',
        outcomes: [
          {
            result: '{name} mencibir sedikit lalu membayar denda. Besoknya kunci lama ditemukan di saku jaket.',
            fx: [{ t: 'money', v: 25_000 }, { t: 'sat', to: 'subject', v: -3 }, { t: 'tenantCash', to: 'subject', v: -25_000 }],
          },
        ],
      },
      {
        label: 'Pakai kunci cadangan, nggak usah dipikirin',
        outcomes: [
          {
            result: 'Kunci lama nggak pernah ketemu, mungkin jatuh di jalan. Ada risiko disalahgunakan, tapi {name} merasa dimudahkan.',
            fx: [{ t: 'bond', to: 'subject', v: 5, kind: 'dimaklumi' }, { t: 'sat', to: 'subject', v: 3 }, { t: 'rep', v: -1 }],
          },
        ],
      },
    ],
    ignore: {
      result: '{name} bongkar jendela pakai kawat dan merusak engselnya. Kamar jadi lebih rawan.',
      fx: [{ t: 'room', to: 'subject', field: 'condition', v: -8 }, { t: 'sat', to: 'subject', v: -4 }],
    },
  },

  // ---------------------------------------------------------------- hati
  {
    id: 'penghuni_putus_cinta_curhat',
    cat: 'penghuni',
    weight: 5,
    cooldown: 80,
    subject: { tenant: { maxAge: 32, minLivedMonths: 1 } },
    boost: [{ tenant: { trait: 'ramah' }, mult: 1.5 }, { tenant: { maxAge: 25 }, mult: 1.3 }],
    text: '{bu}, boleh curhat nggak? Saya baru diputusin pacar... lewat chat doang, {bu}. Tiga tahun, lho. Saya nggak tahu mesti ngapain malam ini.',
    choices: [
      {
        label: 'Ajak ngobrol di teras, sambil teh hangat',
        outcomes: [
          {
            result: '{name} cerita panjang lebar sampai matanya sembab. Pulang ke kamar dengan napas lebih lega.',
            fx: [{ t: 'stress', to: 'subject', v: -8 }, { t: 'bond', to: 'subject', v: 10, kind: 'diterima_curhat' }, { t: 'chain', id: 'penghuni_putus_cinta_membaik', days: 6 }],
          },
        ],
      },
      {
        label: 'Bilang, "Udah, move on aja. Banyak yang lain."',
        outcomes: [
          {
            result: '{name} tersenyum kaku. "Iya, {bu}," katanya, tapi jelas dia merasa nggak didengar.',
            fx: [{ t: 'bond', to: 'subject', v: -4, kind: 'curhat_diremehkan' }, { t: 'stress', to: 'subject', v: 4 }, { t: 'chain', id: 'penghuni_putus_cinta_terpuruk', days: 5 }],
          },
        ],
      },
      {
        label: 'Titip pesan lewat anak kost lain buat ngajak jalan',
        outcomes: [
          {
            result: 'Anak-anak kost ngajak {name} makan mie ayam bareng. Lumayan terhibur, meski sorenya dia murung lagi.',
            fx: [{ t: 'stress', to: 'subject', v: -4 }, { t: 'sat', to: 'subject', v: 3 }, { t: 'bond', to: 'all', v: 2, kind: 'solidaritas_penghuni' }],
          },
        ],
      },
    ],
    ignore: {
      result: '{name} mengurung diri dua hari dan nggak turun makan. Teman sekamar lorong sampai mengetuk pintunya.',
      fx: [{ t: 'stress', to: 'subject', v: 10 }, { t: 'sat', to: 'subject', v: -6 }, { t: 'bond', to: 'subject', v: -3, kind: 'curhat_tidak_dijawab' }],
    },
  },
  {
    id: 'penghuni_putus_cinta_membaik',
    cat: 'penghuni',
    chain: true,
    weight: 1,
    text: '{bu}, saya mau bilang makasih ya soal malam itu. Sekarang udah mendingan, kemarin malah ketawa lagi sama anak-anak. Saya bawa gorengan nih buat {bu}.',
    choices: [
      {
        label: 'Terima gorengannya, ajak makan bareng penghuni lain',
        outcomes: [
          {
            result: 'Gorengan habis dalam lima menit. {name} kelihatan jauh lebih segar dan kost jadi hangat.',
            fx: [{ t: 'stress', to: 'subject', v: -8 }, { t: 'sat', to: 'subject', v: 6 }, { t: 'bond', to: 'all', v: 3, kind: 'makan_bareng_gorengan' }],
          },
        ],
      },
      {
        label: 'Terima aja, bilang bersyukur dia udah baik-baik',
        outcomes: [
          {
            result: '{name} tersenyum lebar. Hubungan kalian terasa lebih akrab.',
            fx: [{ t: 'sat', to: 'subject', v: 4 }, { t: 'bond', to: 'subject', v: 6, kind: 'curhat_membuahkan_hasil' }],
          },
        ],
      },
    ],
    ignore: {
      result: 'Gorengan ditaruh di meja depan dan nggak ada yang sempat membalas. {name} tetap baik-baik aja, cuma sedikit kecewa.',
      fx: [{ t: 'sat', to: 'subject', v: -2 }, { t: 'bond', to: 'subject', v: -2, kind: 'terima_kasih_diabaikan' }],
    },
  },
  {
    id: 'penghuni_putus_cinta_terpuruk',
    cat: 'penghuni',
    chain: true,
    weight: 1,
    text: '{bu}... saya masih nggak bisa tidur. Tiap lihat foto dia rasanya sesak. Nilai/kerjaan saya mulai berantakan. Kayaknya saya mau pulang kampung aja dulu.',
    choices: [
      {
        label: 'Tahan dia, tawarkan diskon sewa sebulan penuh',
        cost: 400_000,
        outcomes: [
          {
            result: '{name} terharu, kali ini benar-benar mau bertahan. Pelan-pelan dia kembali ke rutinitasnya.',
            fx: [{ t: 'sat', to: 'subject', v: 7 }, { t: 'stress', to: 'subject', v: -6 }, { t: 'bond', to: 'subject', v: 9, kind: 'dibantu_saat_terpuruk' }],
          },
        ],
      },
      {
        label: 'Izinkan pulang kampung dulu, kamar tetap dijaga',
        outcomes: [
          {
            result: '{name} pamit, berjanji kembali setelah pikirannya jernih. Kamar kosong sementara.',
            fx: [{ t: 'leave', to: 'subject', reason: 'pulang_kampung' }, { t: 'bond', to: 'subject', v: 5, kind: 'dipahami' }],
          },
        ],
      },
      {
        label: 'Bilang, "Jangan begitu terus, ayo hadapi."',
        outcomes: [
          {
            result: '{name} diam lama. Besoknya dia pergi tanpa banyak bicara, merasa nggak dipahami.',
            fx: [{ t: 'leave', to: 'subject', reason: 'tidak_betah' }, { t: 'bond', to: 'subject', v: -8, kind: 'tidak_dipahami' }],
          },
        ],
      },
    ],
    ignore: {
      result: '{name} makin terpuruk. Sampai seminggu kemudian dia muram tiap pagi dan jarang keluar kamar.',
      fx: [{ t: 'stress', to: 'subject', v: 10 }, { t: 'sat', to: 'subject', v: -8 }],
    },
  },

  // ---------------------------------------------------------------- hewan
  {
    id: 'penghuni_kucing_ketahuan_dibawa',
    cat: 'penghuni',
    weight: 4,
    cooldown: 90,
    subject: { tenant: { habit: 'kucing_diam_diam' } },
    text: '{bu}, {sorry}, saya ngaku... kucing yang suka mengeong di lorong itu punya saya. Dia ditinggal ibunya di got, saya nggak tega. Boleh dipelihara nggak?',
    choices: [
      {
        label: 'Boleh, tapi tambah uang kebersihan Rp50.000/bulan',
        outcomes: [
          {
            result: '{name} lega dan langsung sepakat. Kucing itu bahkan sempat dielus penghuni lain.',
            fx: [{ t: 'sat', to: 'subject', v: 8 }, { t: 'bond', to: 'subject', v: 8, kind: 'kucing_dibolehkan' }, { t: 'money', v: 50_000 }, { t: 'sat', to: 'neighbors', v: -2 }],
          },
        ],
      },
      {
        label: 'Nggak boleh, harus dititipkan ke teman',
        outcomes: [
          {
            result: '{name} menahan air mata dan membawa kucingnya ke rumah temannya. Dia jadi lebih pendiam.',
            fx: [{ t: 'sat', to: 'subject', v: -9 }, { t: 'bond', to: 'subject', v: -6, kind: 'kucing_ditolak' }, { t: 'stress', to: 'subject', v: 5 }],
          },
        ],
      },
      {
        label: 'Pura-pura nggak tahu, asal nggak berisik',
        outcomes: [
          {
            w: 2,
            result: 'Kucingnya tenang dan {name} makin sayang. Sayangnya bulu mulai bertebaran di lorong.',
            fx: [{ t: 'sat', to: 'subject', v: 5 }, { t: 'room', to: 'all', field: 'cleanliness', v: -6 }],
          },
          {
            w: 1,
            result: 'Pagi-pagi kucing masuk kamar tetangga dan bikin kaget. Tetangga komplain dan {name} merasa bersalah.',
            fx: [{ t: 'sat', to: 'neighbors', v: -6 }, { t: 'stress', to: 'subject', v: 4 }, { t: 'rep', v: -1 }],
          },
        ],
      },
    ],
    ignore: {
      result: 'Kucing itu terus mengeong tiap malam dan para tetangga mulai berbisik-bisik curiga.',
      fx: [{ t: 'sat', to: 'neighbors', v: -5 }, { t: 'stress', to: 'subject', v: 4 }],
    },
  },

  // ---------------------------------------------------------------- uang
  {
    id: 'penghuni_nunggak_curhat_uang',
    cat: 'penghuni',
    weight: 6,
    cooldown: 50,
    subject: { tenant: { overdue: true } },
    boost: [{ tenant: { maxReliability: 0.45 }, mult: 1.7 }],
    text: '{bu}, {sorry}, saya tahu sewa saya telat lagi. Kemarin kena potong, adik juga minta uang sekolah. Saya malu banget sebenarnya mau ngomong...',
    choices: [
      {
        label: 'Beri tenggat seminggu tanpa denda',
        outcomes: [
          {
            w: 3,
            result: '{name} mengangguk haru dan benar-benar melunasi di hari kelima.',
            fx: [{ t: 'bond', to: 'subject', v: 8, kind: 'dikasih_tenggat' }, { t: 'stress', to: 'subject', v: -5 }, { t: 'settle', to: 'subject' }],
          },
          {
            w: 1,
            result: 'Seminggu lewat, {name} minta tambah waktu lagi. Kamu mulai ragu apa kelonggaran ini ada batasnya.',
            fx: [{ t: 'bond', to: 'subject', v: 2, kind: 'dikasih_tenggat' }, { t: 'stress', to: 'subject', v: -2 }],
          },
        ],
      },
      {
        label: 'Tegas: bayar besok, atau kena denda 5%',
        outcomes: [
          {
            result: '{name} pinjam sana-sini dan menyetor besoknya. Bibirnya terkatup rapat.',
            fx: [{ t: 'settle', to: 'subject' }, { t: 'money', v: 35_000 }, { t: 'sat', to: 'subject', v: -7 }, { t: 'bond', to: 'subject', v: -5, kind: 'ditagih_keras' }, { t: 'stress', to: 'subject', v: 5 }],
          },
        ],
      },
      {
        label: 'Tawarkan bantu kerja: bersihkan lorong tiap pagi',
        outcomes: [
          {
            result: '{name} setuju dan seminggu ini lorong kinclong. Hitungan tenaga dan sewa pun impas.',
            fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: 15 }, { t: 'bond', to: 'subject', v: 6, kind: 'bantu_kerja_ganti_sewa' }, { t: 'stress', to: 'subject', v: 2 }],
          },
        ],
      },
    ],
    ignore: {
      result: 'Tunggakan {name} menggantung dan canggung tiap berpapasan. Dia mulai menghindari {bu} di lorong.',
      fx: [{ t: 'stress', to: 'subject', v: 6 }, { t: 'bond', to: 'subject', v: -4, kind: 'tunggakan_dibiarkan' }],
    },
  },
  {
    id: 'penghuni_pinjam_uang_darurat',
    cat: 'penghuni',
    weight: 5,
    cooldown: 60,
    subject: { tenant: { maxCash: 300_000, minLivedMonths: 2 } },
    boost: [{ tenant: { trait: 'boros' }, mult: 1.6 }],
    text: '{bu}, maaf ngerepotin... boleh pinjam uang Rp500.000? Buat bayar kontrakan keluarga di kampung, mereka kepepet. Saya ganti begitu gajian, janji.',
    choices: [
      {
        label: 'Pinjamkan Rp500.000, tanpa bunga',
        cost: 500_000,
        outcomes: [
          {
            result: '{name} menjabat tanganmu erat. "Insya Allah dua minggu lagi, {bu}."',
            fx: [{ t: 'bond', to: 'subject', v: 9, kind: 'dipinjami_uang' }, { t: 'stress', to: 'subject', v: -7 }, { t: 'chain', id: 'penghuni_pinjam_uang_menagih', days: 12 }],
          },
        ],
      },
      {
        label: 'Pinjamkan Rp250.000 saja, sisanya cari sendiri',
        cost: 250_000,
        outcomes: [
          {
            result: '{name} agak kecewa tapi tetap terima. "Lumayan, {bu}. Terima kasih."',
            fx: [{ t: 'bond', to: 'subject', v: 4, kind: 'dipinjami_uang' }, { t: 'stress', to: 'subject', v: -2 }],
          },
        ],
      },
      {
        label: 'Tolak halus, aturan nggak minjemin uang',
        outcomes: [
          {
            result: '{name} mengangguk, tersenyum dipaksakan. "Nggak apa-apa, {bu}, ngerti kok."',
            fx: [{ t: 'bond', to: 'subject', v: -5, kind: 'permintaan_ditolak' }, { t: 'stress', to: 'subject', v: 4 }],
          },
        ],
      },
    ],
    ignore: {
      result: '{name} nggak menunggu jawabanmu dan cari pinjaman online. Beberapa hari kemudian terdengar kesulitan bayar bunga.',
      fx: [{ t: 'stress', to: 'subject', v: 8 }, { t: 'bond', to: 'subject', v: -3, kind: 'pinjaman_tidak_dijawab' }],
    },
  },
  {
    id: 'penghuni_pinjam_uang_menagih',
    cat: 'penghuni',
    chain: true,
    weight: 1,
    text: 'Sore, {bu}. Soal pinjaman Rp500.000 kemarin... gaji saya belum cair. Boleh mundur dua minggu lagi? Saya nggak enak banget, {bu}.',
    choices: [
      {
        label: 'Boleh, tapi kasih kabar tiap minggu',
        outcomes: [
          {
            w: 3,
            result: 'Dua minggu kemudian {name} melunasi dan menyisipkan sebungkus oleh-oleh. Beres.',
            fx: [{ t: 'money', v: 500_000 }, { t: 'bond', to: 'subject', v: 8, kind: 'melunasi_pinjaman' }],
          },
          {
            w: 1,
            result: 'Dua minggu berlalu, {name} menghilang sebentar lalu mencicil seratus ribu. Sisanya belum jelas.',
            fx: [{ t: 'money', v: 100_000 }, { t: 'bond', to: 'subject', v: -3, kind: 'pinjaman_macet' }, { t: 'stress', to: 'subject', v: 5 }],
          },
        ],
      },
      {
        label: 'Potong dari sewa bulan depan',
        outcomes: [
          {
            result: 'Rapi dan jelas. {name} nggak enak, tapi merasa tenang tanpa utang menggantung.',
            fx: [{ t: 'money', v: 500_000 }, { t: 'sat', to: 'subject', v: -2 }, { t: 'bond', to: 'subject', v: 2, kind: 'pinjaman_dipotong_sewa' }],
          },
        ],
      },
      {
        label: 'Ikhlaskan aja, anggap bantuan',
        outcomes: [
          {
            result: '{name} menunduk lama, lalu bilang, "Saya nggak akan lupa kebaikan {bu}."',
            fx: [{ t: 'bond', to: 'subject', v: 14, kind: 'utang_diikhlaskan' }, { t: 'sat', to: 'subject', v: 6 }],
          },
        ],
      },
    ],
    ignore: {
      result: 'Soal utang itu dilupakan begitu saja. {name} lega, tapi kini sungkan menatap mata {bu}.',
      fx: [{ t: 'bond', to: 'subject', v: -3, kind: 'pinjaman_terlupakan' }, { t: 'stress', to: 'subject', v: 3 }],
    },
  },
  {
    id: 'penghuni_dispensasi_kiriman_telat',
    cat: 'penghuni',
    weight: 7,
    cooldown: 40,
    subject: { tenant: { occupation: ['mahasiswa', 'freelancer'] } },
    boost: [{ world: { hasUnpaid: true }, mult: 1.5 }, { tenant: { maxReliability: 0.5 }, mult: 1.3 }],
    text: '{bu}, {sorry}, kiriman dari orang tua belum masuk. Biasanya tanggal segini udah ada. Boleh nggak sewa saya mundur beberapa hari? Janji deh langsung bayar.',
    choices: [
      {
        label: 'Boleh mundur 5 hari',
        outcomes: [
          {
            w: 3,
            result: 'Kiriman datang di hari ketiga dan {name} langsung bayar. Hatinya lebih tenang.',
            fx: [{ t: 'settle', to: 'subject' }, { t: 'bond', to: 'subject', v: 5, kind: 'dispensasi_sewa' }, { t: 'sat', to: 'subject', v: 3 }],
          },
          {
            w: 1,
            result: 'Lima hari lewat, kiriman masih macet. {name} minta tambahan lagi dengan wajah memelas.',
            fx: [{ t: 'bond', to: 'subject', v: 1, kind: 'dispensasi_sewa' }, { t: 'stress', to: 'subject', v: 4 }],
          },
        ],
      },
      {
        label: 'Boleh, tapi ada denda ringan Rp30.000',
        outcomes: [
          {
            result: '{name} menerima, agak cemberut. Sewa masuk beberapa hari kemudian lengkap dengan denda.',
            fx: [{ t: 'settle', to: 'subject' }, { t: 'money', v: 30_000 }, { t: 'sat', to: 'subject', v: -3 }, { t: 'bond', to: 'subject', v: -1, kind: 'dispensasi_berdenda' }],
          },
        ],
      },
      {
        label: 'Nggak bisa, sewa harus tepat waktu',
        outcomes: [
          {
            result: '{name} pinjam ke teman sana-sini dan akhirnya membayar. Raut mukanya masam seminggu penuh.',
            fx: [{ t: 'settle', to: 'subject' }, { t: 'sat', to: 'subject', v: -7 }, { t: 'bond', to: 'subject', v: -6, kind: 'tidak_dipercaya' }],
          },
        ],
      },
    ],
    ignore: {
      result: '{name} jadi menghindarimu dan sewa menggantung tanpa kabar. Ketegangan kecil menyelinap ke tiap sapaan.',
      fx: [{ t: 'stress', to: 'subject', v: 6 }, { t: 'bond', to: 'subject', v: -4, kind: 'dispensasi_tidak_dijawab' }],
    },
  },
  {
    id: 'penghuni_minta_diskon_sewa',
    cat: 'penghuni',
    weight: 4,
    cooldown: 90,
    world: { minDay: 40 },
    subject: { tenant: { minLivedMonths: 4 } },
    boost: [{ tenant: { trait: 'hemat' }, mult: 1.7 }, { world: { flag: 'saingan_diskon' }, mult: 1.6 }],
    text: '{bu}, saya udah hampir setahun ngekost di sini, tertib bayar. Boleh nggak minta keringanan harga? Di seberang ada kost baru lebih murah, tapi saya lebih betah di sini.',
    choices: [
      {
        label: 'Turunkan Rp100.000 per bulan buat langganan lama',
        outcomes: [
          {
            result: '{name} sumringah dan janji lama di sini. Kas sedikit menyusut, tapi penghuni awet.',
            fx: [{ t: 'sat', to: 'subject', v: 8 }, { t: 'bond', to: 'subject', v: 9, kind: 'dikasih_diskon' }, { t: 'money', v: -100_000 }],
          },
        ],
      },
      {
        label: 'Kasih bonus: gratis galon sebulan',
        cost: 60_000,
        outcomes: [
          {
            result: '{name} senang kebagian gratisan dan nggak menawar lagi.',
            fx: [{ t: 'sat', to: 'subject', v: 4 }, { t: 'bond', to: 'subject', v: 4, kind: 'dikasih_bonus' }],
          },
        ],
      },
      {
        label: 'Tolak, fasilitas di sini lebih lengkap',
        outcomes: [
          {
            w: 2,
            result: '{name} terdiam, lalu bilang, "Ya sudah, {bu}." Dia tetap tinggal, hanya agak dingin.',
            fx: [{ t: 'sat', to: 'subject', v: -4 }, { t: 'bond', to: 'subject', v: -3, kind: 'diskon_ditolak' }],
          },
          {
            w: 1,
            result: 'Seminggu kemudian {name} pamit karena menemukan yang lebih murah.',
            fx: [{ t: 'leave', to: 'subject', reason: 'tidak_betah' }, { t: 'bond', to: 'subject', v: -5, kind: 'diskon_ditolak' }],
          },
        ],
      },
    ],
    ignore: {
      result: '{name} menunggu jawaban sampai sore, lalu mengangkat bahu. Nggak ada obrolan lagi, tapi dia mulai cek harga kost lain.',
      fx: [{ t: 'sat', to: 'subject', v: -5 }, { t: 'bond', to: 'subject', v: -2, kind: 'diskon_diabaikan' }],
    },
  },
  {
    id: 'penghuni_usaha_kecil_di_kamar',
    cat: 'penghuni',
    weight: 4,
    cooldown: 100,
    subject: { tenant: { minLivedMonths: 2 } },
    boost: [{ tenant: { occupation: ['mahasiswa', 'freelancer'] }, mult: 1.5 }, { tenant: { habit: 'masak_di_kamar' }, mult: 1.5 }],
    text: '{bu}, saya mau coba jualan kecil-kecilan dari kamar: kue kering sama es kopi susu botolan. Boleh nggak? Nanti packing-nya rapi, kok. Pembeli lewat ojol aja.',
    choices: [
      {
        label: 'Boleh, asal rutin bersihkan dapur bersama',
        outcomes: [
          {
            result: '{name} langsung semangat bikin akun jualan. Aroma kue mulai menyebar ke lorong, bikin penghuni lain ngiler.',
            fx: [{ t: 'sat', to: 'subject', v: 7 }, { t: 'bond', to: 'subject', v: 6, kind: 'usaha_dibolehkan' }, { t: 'chain', id: 'penghuni_usaha_kecil_berkembang', days: 14 }],
          },
        ],
      },
      {
        label: 'Boleh, tapi bagi hasil Rp100.000 per bulan',
        outcomes: [
          {
            result: '{name} setuju meski agak berat. Biar bagaimanapun, ruang tetap dipakai komersial.',
            fx: [{ t: 'money', v: 100_000 }, { t: 'sat', to: 'subject', v: 2 }, { t: 'bond', to: 'subject', v: 1, kind: 'usaha_bagi_hasil' }],
          },
        ],
      },
      {
        label: 'Nggak boleh, kost bukan tempat usaha',
        outcomes: [
          {
            result: '{name} menghela napas dan menyimpan semua bahan di lemari. Semangatnya redup.',
            fx: [{ t: 'sat', to: 'subject', v: -6 }, { t: 'bond', to: 'subject', v: -4, kind: 'usaha_ditolak' }],
          },
        ],
      },
    ],
    ignore: {
      result: '{name} jualan diam-diam tanpa izin. Beberapa hari kemudian bau gosong tercium dan ada keluhan dari tetangga.',
      fx: [{ t: 'sat', to: 'neighbors', v: -4 }, { t: 'rep', v: -1 }, { t: 'bond', to: 'subject', v: -2, kind: 'usaha_tanpa_izin' }],
    },
  },
  {
    id: 'penghuni_usaha_kecil_berkembang',
    cat: 'penghuni',
    chain: true,
    weight: 1,
    text: '{bu}! Pesanan kue saya lagi banyak banget, sampai harus pakai dua oven. Listrik kamar jadi boros, tapi omzet naik. Kamu nggak keberatan kan?',
    choices: [
      {
        label: 'Dukung, tambah iuran listrik Rp75.000 saja',
        outcomes: [
          {
            result: '{name} setuju dan bangga usahanya dihargai. Katanya bakal kasih kue ke seluruh penghuni.',
            fx: [{ t: 'money', v: 75_000 }, { t: 'sat', to: 'all', v: 3 }, { t: 'bond', to: 'subject', v: 8, kind: 'usaha_didukung' }],
          },
        ],
      },
      {
        label: 'Minta berhenti dulu, MCB sering turun',
        outcomes: [
          {
            result: '{name} sedikit kesal tapi paham. Dia mengurangi produksi dan menjual lewat dapur teman.',
            fx: [{ t: 'sat', to: 'subject', v: -5 }, { t: 'bond', to: 'subject', v: -3, kind: 'usaha_dibatasi' }, { t: 'stress', to: 'subject', v: 3 }],
          },
        ],
      },
      {
        label: 'Bantu promosi ke kenalan di sekitar kost',
        outcomes: [
          {
            result: 'Pesanan makin deras, dan sebagian pelanggan baru malah tertarik tanya kamar kosong.',
            fx: [{ t: 'rep', v: 2 }, { t: 'bond', to: 'subject', v: 10, kind: 'usaha_dipromosikan' }, { t: 'sat', to: 'subject', v: 6 }],
          },
        ],
      },
    ],
    ignore: {
      result: 'Pesanan menumpuk, listrik sempat jeglek dua kali. Tetangga mengeluh dan {name} jadi gelisah.',
      fx: [{ t: 'sat', to: 'neighbors', v: -4 }, { t: 'stress', to: 'subject', v: 5 }],
    },
  },

  // ---------------------------------------------------------------- batin
  {
    id: 'penghuni_curhat_rindu_rumah',
    cat: 'penghuni',
    weight: 7,
    cooldown: 40,
    subject: { tenant: { maxLivedMonths: 8 } },
    boost: [{ tenant: { minStress: 55 }, mult: 1.6 }, { world: { season: ['ramadan', 'lebaran'] }, mult: 1.5 }],
    text: '{bu}, lagi ada waktu nggak? Saya tiba-tiba kangen rumah banget. Mama nelpon tadi dan saya nahan nangis. Rasanya sepi di kamar sendirian.',
    choices: [
      {
        label: 'Ajak makan malam bareng di ruang tamu',
        cost: 60_000,
        outcomes: [
          {
            result: '{name} makan lahap dan cerita masa kecilnya. Makan malam berubah jadi acara kecil bersama penghuni lain.',
            fx: [{ t: 'stress', to: 'subject', v: -9 }, { t: 'bond', to: 'subject', v: 9, kind: 'ditemani_rindu_rumah' }, { t: 'bond', to: 'all', v: 2, kind: 'makan_bersama' }],
          },
        ],
      },
      {
        label: 'Dengarkan lewat chat saja, kamu sedang sibuk',
        outcomes: [
          {
            result: '{name} membalas, "Iya, makasih ya {bu}," dengan emoji senyum yang terasa datar.',
            fx: [{ t: 'stress', to: 'subject', v: -2 }, { t: 'bond', to: 'subject', v: 2, kind: 'curhat_lewat_chat' }],
          },
        ],
      },
      {
        label: 'Saranin pulang dulu akhir pekan ini',
        outcomes: [
          {
            result: '{name} pulang naik bus malam. Dua hari kemudian dia kembali dengan wajah cerah dan oleh-oleh.',
            fx: [{ t: 'stress', to: 'subject', v: -10 }, { t: 'sat', to: 'subject', v: 5 }, { t: 'bond', to: 'subject', v: 4, kind: 'disarankan_pulang' }],
          },
        ],
      },
    ],
    ignore: {
      result: '{name} makan sendirian di kamar dan nonton video rumah. Nggak ada yang tahu matanya sembab.',
      fx: [{ t: 'stress', to: 'subject', v: 7 }, { t: 'sat', to: 'subject', v: -4 }],
    },
  },
  {
    id: 'penghuni_ulang_tahun_diam_diam',
    cat: 'penghuni',
    weight: 6,
    cooldown: 60,
    subject: { tenant: { minLivedMonths: 2 } },
    boost: [{ tenant: { trait: 'pendiam' }, mult: 1.4 }],
    text: '{bu}, hari ini ulang tahun {name}... tapi dia nggak ngomong ke siapa-siapa. Saya tahu dari status WA-nya. Kayaknya dia sendirian banget hari ini.',
    from: 'system',
    choices: [
      {
        label: 'Beli kue kecil dan nyanyi bareng penghuni',
        cost: 85_000,
        outcomes: [
          {
            result: '{name} kaget, lalu ketawa sambil tutup muka. Lilin ditiup dan malam itu kost riuh oleh nyanyian.',
            fx: [{ t: 'sat', to: 'subject', v: 11 }, { t: 'bond', to: 'subject', v: 12, kind: 'kejutan_ulang_tahun' }, { t: 'bond', to: 'all', v: 3, kind: 'pesta_kecil_bareng' }],
          },
        ],
      },
      {
        label: 'Kirim ucapan lewat chat dan sebungkus mie goreng',
        cost: 20_000,
        outcomes: [
          {
            result: '{name} tersenyum membaca chatmu. Sederhana tapi cukup menghangatkan.',
            fx: [{ t: 'sat', to: 'subject', v: 5 }, { t: 'bond', to: 'subject', v: 5, kind: 'ucapan_ulang_tahun' }],
          },
        ],
      },
      {
        label: 'Biarkan, mungkin dia memang ingin tenang',
        outcomes: [
          {
            result: '{name} menghabiskan hari di kamar. Besok dia kelihatan biasa saja, hanya sedikit murung.',
            fx: [{ t: 'sat', to: 'subject', v: -3 }, { t: 'stress', to: 'subject', v: 3 }],
          },
        ],
      },
    ],
    ignore: {
      result: 'Hari berlalu tanpa ada yang menyapa {name}. Besoknya ia hanya menulis di status, "Makasih buat yang ingat."',
      fx: [{ t: 'sat', to: 'subject', v: -6 }, { t: 'bond', to: 'subject', v: -4, kind: 'ulang_tahun_terlupa' }],
    },
  },
  {
    id: 'penghuni_wisuda_lulus_pamit',
    cat: 'penghuni',
    weight: 5,
    cooldown: 90,
    world: { season: ['tahun_ajaran', 'ujian', 'akhir_tahun'] },
    subject: { tenant: { occupation: ['mahasiswa'], minLivedMonths: 10 } },
    text: '{bu}, alhamdulillah saya udah dinyatakan lulus! Wisuda bulan depan. Saya belum tahu mau lanjut kerja di mana, tapi saya mau pamit baik-baik sama {bu}.',
    choices: [
      {
        label: 'Selamat, bikin syukuran kecil di kost',
        cost: 150_000,
        outcomes: [
          {
            result: 'Tumpeng mini, es buah, dan foto bareng seisi kost. {name} menitikkan air mata sebelum pamit.',
            fx: [{ t: 'leave', to: 'subject', reason: 'lulus' }, { t: 'bond', to: 'subject', v: 14, kind: 'dirayakan_lulus' }, { t: 'bond', to: 'all', v: 4, kind: 'syukuran_kelulusan' }, { t: 'rep', v: 2 }],
          },
        ],
      },
      {
        label: 'Ucapkan selamat, minta bantu cari penghuni pengganti',
        outcomes: [
          {
            result: '{name} mengangguk antusias, janji nawarin kamar ke adik tingkat. Pamitnya tenang dan lancar.',
            fx: [{ t: 'leave', to: 'subject', reason: 'lulus' }, { t: 'rep', v: 1 }, { t: 'bond', to: 'subject', v: 6, kind: 'kelulusan_dicatat' }],
          },
        ],
      },
      {
        label: 'Ajak tinggal sampai dapat kerja, sewa dikurangi',
        outcomes: [
          {
            result: '{name} kaget dan senang. Dia setuju menetap sementara sambil melamar kerja, dan beban hatinya mereda.',
            fx: [{ t: 'sat', to: 'subject', v: 8 }, { t: 'stress', to: 'subject', v: -6 }, { t: 'money', v: -150_000 }, { t: 'bond', to: 'subject', v: 10, kind: 'ditahan_dengan_kebaikan' }],
          },
        ],
      },
    ],
    ignore: {
      result: '{name} menunggu respons, akhirnya pamit lewat chat singkat tanpa ada acara apa-apa.',
      fx: [{ t: 'leave', to: 'subject', reason: 'lulus' }, { t: 'bond', to: 'subject', v: -4, kind: 'kelulusan_terabaikan' }],
    },
  },
  {
    id: 'penghuni_skripsi_stres_sidang',
    cat: 'penghuni',
    weight: 6,
    cooldown: 80,
    subject: { tenant: { occupation: ['mahasiswa'], minStress: 40 } },
    boost: [{ world: { season: 'ujian' }, mult: 2 }, { tenant: { trait: 'nokturnal' }, mult: 1.3 }],
    text: '{bu}, besok saya sidang skripsi. Udah tiga hari nggak tidur nyenyak, dosen penguji katanya killer. Saya takut banget... Boleh minta doa, {bu}?',
    choices: [
      {
        label: 'Doa bareng, kasih semangat, siapkan sarapan pagi',
        cost: 30_000,
        outcomes: [
          {
            result: '{name} berangkat sidang dengan perut kenyang dan hati lebih ringan. Sorenya dia kirim foto toga mini sambil jejingkrakan.',
            fx: [{ t: 'stress', to: 'subject', v: -9 }, { t: 'bond', to: 'subject', v: 10, kind: 'didoakan_sidang' }, { t: 'chain', id: 'penghuni_skripsi_hasil_sidang', days: 2 }],
          },
        ],
      },
      {
        label: 'Bilang, "Santai aja, pasti lulus kok."',
        outcomes: [
          {
            result: '{name} tertawa canggung. Santai bagi {bu}, nggak sesantai buat dia.',
            fx: [{ t: 'stress', to: 'subject', v: -2 }, { t: 'bond', to: 'subject', v: 2, kind: 'disemangati_sekadarnya' }, { t: 'chain', id: 'penghuni_skripsi_hasil_sidang', days: 2 }],
          },
        ],
      },
      {
        label: 'Minta penghuni lain jangan berisik malam ini',
        outcomes: [
          {
            result: 'Kost hening, {name} bisa tidur cukup. Cuma ada penghuni lain yang menggerutu soal aturan dadakan.',
            fx: [{ t: 'stress', to: 'subject', v: -6 }, { t: 'sat', to: 'neighbors', v: -3 }, { t: 'bond', to: 'subject', v: 6, kind: 'dijaga_jam_tenang' }],
          },
        ],
      },
    ],
    ignore: {
      result: '{name} begadang sampai subuh sambil makan mi gelas. Pagi-pagi dia berangkat dengan mata merah.',
      fx: [{ t: 'stress', to: 'subject', v: 8 }, { t: 'sat', to: 'subject', v: -4 }],
    },
  },
  {
    id: 'penghuni_skripsi_hasil_sidang',
    cat: 'penghuni',
    chain: true,
    weight: 1,
    text: '{bu}, hasil sidang keluar... saya lulus dengan revisi! Revisinya banyak sih, tapi lega banget. Mohon doa lagi ya buat tahap terakhirnya.',
    choices: [
      {
        label: 'Traktir makan malam sebagai tanda syukur',
        cost: 120_000,
        outcomes: [
          {
            result: 'Satu meja penuh nasi uduk dan ayam goreng. {name} dikelilingi tawa dan ucapan selamat.',
            fx: [{ t: 'sat', to: 'subject', v: 9 }, { t: 'stress', to: 'subject', v: -9 }, { t: 'bond', to: 'all', v: 3, kind: 'merayakan_sidang' }, { t: 'bond', to: 'subject', v: 8, kind: 'dirayakan_sidang' }],
          },
        ],
      },
      {
        label: 'Ucapkan selamat singkat, kamu sedang sibuk',
        outcomes: [
          {
            result: '{name} tersenyum sopan. Nggak ada pesta, tapi dia tetap berbunga-bunga.',
            fx: [{ t: 'sat', to: 'subject', v: 3 }, { t: 'stress', to: 'subject', v: -5 }],
          },
        ],
      },
    ],
    ignore: {
      result: 'Pesan {name} nggak sempat terbalas. Dia tetap lulus, tapi merayakan sendirian dengan nasi bungkus.',
      fx: [{ t: 'sat', to: 'subject', v: -2 }, { t: 'bond', to: 'subject', v: -2, kind: 'kabar_baik_terabaikan' }],
    },
  },

  // ---------------------------------------------------------------- kerja
  {
    id: 'penghuni_diterima_kerja_pindah_kota',
    cat: 'penghuni',
    weight: 4,
    cooldown: 90,
    subject: { tenant: { occupation: ['freelancer', 'ojol', 'guru_honorer', 'mahasiswa'], minLivedMonths: 4 } },
    text: '{bu}, kabar bagus! Saya diterima kerja di perusahaan di luar kota, gaji tetap. Tapi harus mulai bulan depan. Saya senang tapi berat ninggalin kost ini...',
    choices: [
      {
        label: 'Beri selamat, lepas dengan baik, kembalikan deposit',
        cost: 300_000,
        outcomes: [
          {
            result: '{name} memeluk erat dan janji main ke kost kalau pulang. Reputasi baikmu ikut menyebar.',
            fx: [{ t: 'leave', to: 'subject', reason: 'pindah_kerja' }, { t: 'bond', to: 'subject', v: 12, kind: 'dilepas_dengan_baik' }, { t: 'rep', v: 2 }],
          },
        ],
      },
      {
        label: 'Beri selamat, tapi deposit hangus karena mendadak',
        outcomes: [
          {
            result: '{name} menerimanya tanpa debat, namun wajahnya kecewa. Kost kembali kosong satu kamar.',
            fx: [{ t: 'leave', to: 'subject', reason: 'pindah_kerja' }, { t: 'money', v: 300_000 }, { t: 'bond', to: 'subject', v: -6, kind: 'deposit_hangus' }, { t: 'rep', v: -1 }],
          },
        ],
      },
      {
        label: 'Tawarkan kamar dipertahankan, bayar setengah sewa',
        outcomes: [
          {
            result: '{name} tersentuh tapi menolak halus. Pamit tetap jalan, tapi ia mengenang kebaikanmu.',
            fx: [{ t: 'leave', to: 'subject', reason: 'pindah_kerja' }, { t: 'bond', to: 'subject', v: 5, kind: 'ditawari_pertahankan_kamar' }, { t: 'rep', v: 1 }],
          },
        ],
      },
    ],
    ignore: {
      result: '{name} mengurus kepindahan sendiri dan pergi diam-diam di akhir bulan. Cuma meninggalkan kunci di meja.',
      fx: [{ t: 'leave', to: 'subject', reason: 'pindah_kerja' }, { t: 'bond', to: 'subject', v: -3, kind: 'pamit_tanpa_sambutan' }],
    },
  },
  {
    id: 'penghuni_dipecat_dari_pabrik',
    cat: 'penghuni',
    weight: 3,
    cooldown: 120,
    subject: { tenant: { occupation: ['karyawan', 'pekerja_pabrik'], minLivedMonths: 2 } },
    boost: [{ tenant: { minStress: 60 }, mult: 1.5 }],
    text: '{bu}, saya... baru dipecat. Perusahaan efisiensi, saya kena. Pesangon cuma sebulan. Saya nggak tahu bisa bayar sewa sampai kapan. Maaf banget, {bu}.',
    choices: [
      {
        label: 'Kasih keringanan: sewa setengah selama dua bulan',
        outcomes: [
          {
            result: '{name} menunduk lama, lalu bilang, "Saya janji cari kerja secepatnya, {bu}." Dia mulai sebar lamaran tiap hari.',
            fx: [{ t: 'money', v: -400_000 }, { t: 'sat', to: 'subject', v: 7 }, { t: 'stress', to: 'subject', v: -6 }, { t: 'bond', to: 'subject', v: 13, kind: 'dibantu_saat_dipecat' }],
          },
        ],
      },
      {
        label: 'Beri waktu sebulan, setelah itu bayar penuh',
        outcomes: [
          {
            w: 2,
            result: '{name} berhasil dapat kerja baru di akhir bulan dan melunasi semuanya. Hormatnya padamu bertambah.',
            fx: [{ t: 'bond', to: 'subject', v: 7, kind: 'diberi_waktu' }, { t: 'stress', to: 'subject', v: -3 }],
          },
          {
            w: 1,
            result: 'Sebulan lewat dan {name} belum dapat kerja. Dia menunggak, makin tertekan.',
            fx: [{ t: 'stress', to: 'subject', v: 8 }, { t: 'tenantCash', to: 'subject', v: -300_000 }, { t: 'sat', to: 'subject', v: -4 }],
          },
        ],
      },
      {
        label: 'Bilang harus pindah kalau tidak bisa bayar',
        outcomes: [
          {
            result: '{name} mengangguk pasrah dan mulai mengemas barang dengan mata berkaca-kaca.',
            fx: [{ t: 'leave', to: 'subject', reason: 'pulang_kampung' }, { t: 'bond', to: 'subject', v: -7, kind: 'diusir_halus' }, { t: 'rep', v: -1 }],
          },
        ],
      },
    ],
    ignore: {
      result: '{name} diam-diam menjual barang-barangnya demi menyambung hidup. Dia nggak berani bicara lagi.',
      fx: [{ t: 'stress', to: 'subject', v: 10 }, { t: 'sat', to: 'subject', v: -7 }, { t: 'bond', to: 'subject', v: -4, kind: 'kesulitan_dibiarkan' }],
    },
  },
  {
    id: 'penghuni_ingin_menikah_pamit',
    cat: 'penghuni',
    weight: 3,
    cooldown: 120,
    subject: { tenant: { occupation: ['karyawan', 'guru_honorer', 'perawat', 'pekerja_pabrik'], minAge: 24, minLivedMonths: 6 } },
    text: '{bu}, saya mau menikah bulan depan! Calon udah ketemu keluarga, tinggal akad. Saya mau pamit, tapi juga mau ngundang {bu} ke acaranya, kalau berkenan.',
    choices: [
      {
        label: 'Datang ke akad, bawa amplop dan doa',
        cost: 200_000,
        outcomes: [
          {
            result: 'Kamu duduk di barisan keluarga. {name} terharu sampai matanya basah. Kamu pulang dengan oleh-oleh besek.',
            fx: [{ t: 'leave', to: 'subject', reason: 'menikah' }, { t: 'bond', to: 'subject', v: 14, kind: 'hadir_di_pernikahan' }, { t: 'rep', v: 2 }],
          },
        ],
      },
      {
        label: 'Titip amplop lewat penghuni lain, kamu berhalangan',
        cost: 100_000,
        outcomes: [
          {
            result: '{name} tetap bersyukur, meski ada sedikit kecewa kamu nggak hadir. Dia pamit dengan senyum.',
            fx: [{ t: 'leave', to: 'subject', reason: 'menikah' }, { t: 'bond', to: 'subject', v: 4, kind: 'titip_amplop' }],
          },
        ],
      },
      {
        label: 'Ucapkan selamat, urus kepindahan sesuai aturan',
        outcomes: [
          {
            result: 'Proses kepindahan lancar. {name} sedikit lesu karena respons yang formal, tapi paham.',
            fx: [{ t: 'leave', to: 'subject', reason: 'menikah' }, { t: 'bond', to: 'subject', v: -1, kind: 'pamit_formal' }],
          },
        ],
      },
    ],
    ignore: {
      result: '{name} menunggu balasan beberapa hari. Akhirnya dia berkemas dan pamit seadanya.',
      fx: [{ t: 'leave', to: 'subject', reason: 'menikah' }, { t: 'bond', to: 'subject', v: -5, kind: 'kabar_bahagia_terabaikan' }],
    },
  },

  // ---------------------------------------------------------------- kejujuran
  {
    id: 'penghuni_ketahuan_bohong_soal_kerja',
    cat: 'penghuni',
    weight: 4,
    cooldown: 90,
    subject: { tenant: { maxReliability: 0.6, minLivedMonths: 2 } },
    text: '{bu}, jujur ya, saya bohong waktu bilang masih kerja di toko. Sebenarnya sudah dua bulan nganggur, takut diusir kalau telat bayar. Maaf banget, {bu}...',
    choices: [
      {
        label: 'Hargai kejujuran, bantu cari info lowongan',
        outcomes: [
          {
            result: '{name} lega bukan kepalang. Besoknya dia membawa map lamaran ke banyak tempat dengan semangat baru.',
            fx: [{ t: 'bond', to: 'subject', v: 12, kind: 'kejujuran_dihargai' }, { t: 'stress', to: 'subject', v: -8 }, { t: 'sat', to: 'subject', v: 5 }],
          },
        ],
      },
      {
        label: 'Marah, dan minta jaminan KTP asli',
        outcomes: [
          {
            result: '{name} menyerahkan KTP sambil menunduk. Suasana kost kaku beberapa hari.',
            fx: [{ t: 'bond', to: 'subject', v: -8, kind: 'dimarahi_karena_bohong' }, { t: 'stress', to: 'subject', v: 6 }, { t: 'sat', to: 'subject', v: -6 }],
          },
        ],
      },
      {
        label: 'Pura-pura nggak ada masalah, tetap pantau pembayaran',
        outcomes: [
          {
            w: 2,
            result: '{name} sedikit bingung tapi lega. Dua minggu kemudian dia dapat kerja serabutan dan sewa kembali lancar.',
            fx: [{ t: 'bond', to: 'subject', v: 4, kind: 'kebohongan_dimaafkan' }, { t: 'stress', to: 'subject', v: -3 }],
          },
          {
            w: 1,
            result: 'Seminggu lewat, {name} kembali telat bayar dan makin ketakutan setiap ketemu kamu.',
            fx: [{ t: 'stress', to: 'subject', v: 7 }, { t: 'bond', to: 'subject', v: -2, kind: 'kebohongan_dibiarkan' }],
          },
        ],
      },
    ],
    ignore: {
      result: '{name} menunggu balasan sampai malam. Pesannya dibaca, tapi nggak dibalas, dan dia makin cemas.',
      fx: [{ t: 'stress', to: 'subject', v: 7 }, { t: 'bond', to: 'subject', v: -3, kind: 'pengakuan_diabaikan' }],
    },
  },

  // ---------------------------------------------------------------- hunian
  {
    id: 'penghuni_minta_ganti_kamar',
    cat: 'penghuni',
    weight: 5,
    cooldown: 60,
    world: { minVacant: 1 },
    subject: { tenant: { minLivedMonths: 2 } },
    boost: [{ world: { roomCondBelow: 50 }, mult: 1.6 }, { tenant: { maxSat: 40 }, mult: 1.6 }],
    text: '{bu}, boleh pindah kamar nggak? {room} panas banget kalau siang, dan jendelanya langsung menghadap tembok. Ada kamar kosong yang lebih adem, kan?',
    choices: [
      {
        label: 'Boleh pindah, bantu angkat barang',
        outcomes: [
          {
            result: '{name} pindah dan langsung betah. Kamar lamanya perlu dibersihkan dulu sebelum disewakan lagi.',
            fx: [{ t: 'sat', to: 'subject', v: 8 }, { t: 'bond', to: 'subject', v: 6, kind: 'dipindahkan_kamar' }, { t: 'room', to: 'subject', field: 'cleanliness', v: -10 }],
          },
        ],
      },
      {
        label: 'Boleh, tapi ada biaya pindah Rp100.000',
        outcomes: [
          {
            result: '{name} membayar dengan berat hati. Kamar baru lumayan, tapi ia agak menggerutu.',
            fx: [{ t: 'money', v: 100_000 }, { t: 'sat', to: 'subject', v: 3 }, { t: 'bond', to: 'subject', v: -1, kind: 'pindah_kamar_berbayar' }],
          },
        ],
      },
      {
        label: 'Tetap di kamar lama, pasang kipas tambahan',
        cost: 120_000,
        outcomes: [
          {
            result: 'Kipas baru bikin kamar lebih nyaman. {name} menerima, meski masih mengincar kamar lain.',
            fx: [{ t: 'sat', to: 'subject', v: 3 }, { t: 'room', to: 'subject', field: 'condition', v: 4 }],
          },
        ],
      },
    ],
    ignore: {
      result: '{name} merasa permintaannya dianggap angin lalu dan mulai membuka-buka iklan kost lain.',
      fx: [{ t: 'sat', to: 'subject', v: -7 }, { t: 'bond', to: 'subject', v: -4, kind: 'permintaan_diabaikan' }],
    },
  },
  {
    id: 'penghuni_mau_pindah_tidak_betah',
    cat: 'penghuni',
    weight: 5,
    cooldown: 70,
    subject: { tenant: { maxSat: 45, minLivedMonths: 3 } },
    boost: [{ tenant: { maxSat: 25 }, mult: 2 }],
    text: '{bu}, jujur ya, saya mulai nggak betah di sini. Banyak hal kecil numpuk, tapi saya sungkan ngomong. Kayaknya saya mau cari kost lain bulan depan.',
    choices: [
      {
        label: 'Ajak ngobrol terbuka, tanya apa yang bikin nggak betah',
        outcomes: [
          {
            w: 3,
            result: 'Setelah ngobrol panjang, ternyata masalahnya beberapa hal sepele yang bisa dibenahi. {name} mengurungkan niatnya.',
            fx: [{ t: 'sat', to: 'subject', v: 10 }, { t: 'bond', to: 'subject', v: 9, kind: 'didengarkan_keluhan' }, { t: 'stress', to: 'subject', v: -5 }],
          },
          {
            w: 1,
            result: 'Obrolan jujur memang membantu, tapi {name} tetap merasa sudah saatnya pindah.',
            fx: [{ t: 'leave', to: 'subject', reason: 'tidak_betah' }, { t: 'bond', to: 'subject', v: 5, kind: 'didengarkan_keluhan' }],
          },
        ],
      },
      {
        label: 'Tawarkan diskon sewa 10% tiga bulan',
        outcomes: [
          {
            result: '{name} menimbang lalu menerima. Dia lanjut tinggal, tapi ketidakpuasannya belum benar-benar hilang.',
            fx: [{ t: 'money', v: -240_000 }, { t: 'sat', to: 'subject', v: 4 }, { t: 'bond', to: 'subject', v: 2, kind: 'dibujuk_diskon' }],
          },
        ],
      },
      {
        label: 'Silakan kalau mau pindah, kamu nggak keberatan',
        outcomes: [
          {
            result: '{name} sedikit terkejut, lalu mengangguk dan mulai berkemas.',
            fx: [{ t: 'leave', to: 'subject', reason: 'tidak_betah' }, { t: 'bond', to: 'subject', v: -5, kind: 'dilepas_begitu_saja' }, { t: 'rep', v: -1 }],
          },
        ],
      },
    ],
    ignore: {
      result: '{name} merasa nggak ada yang peduli. Bulan depan dia pergi tanpa pamit panjang.',
      fx: [{ t: 'leave', to: 'subject', reason: 'tidak_betah' }, { t: 'bond', to: 'subject', v: -6, kind: 'keluhan_diabaikan' }],
    },
  },
  {
    id: 'penghuni_ortu_sakit_pulang_kampung',
    cat: 'penghuni',
    weight: 3,
    cooldown: 120,
    expire: 1,
    subject: { tenant: { minLivedMonths: 2 } },
    text: '{bu}, bapak saya masuk rumah sakit di kampung, kata kakak parah. Saya harus pulang malam ini juga. Kamar saya nanti gimana, {bu}? Saya bingung...',
    choices: [
      {
        label: 'Pulang dulu, kamar dijaga tanpa biaya seminggu',
        outcomes: [
          {
            result: '{name} menangis lega dan berangkat naik travel malam itu. Kamu menyimpan kuncinya baik-baik.',
            fx: [{ t: 'money', v: -200_000 }, { t: 'stress', to: 'subject', v: -4 }, { t: 'bond', to: 'subject', v: 14, kind: 'dibantu_saat_ortu_sakit' }],
          },
        ],
      },
      {
        label: 'Pinjami ongkos pulang Rp400.000',
        cost: 400_000,
        outcomes: [
          {
            result: '{name} berangkat dengan wajah cemas tapi bersyukur. Kabar bapaknya membaik beberapa hari kemudian.',
            fx: [{ t: 'bond', to: 'subject', v: 11, kind: 'dipinjami_ongkos_pulang' }, { t: 'stress', to: 'subject', v: -3 }, { t: 'tenantCash', to: 'subject', v: 300_000 }],
          },
        ],
      },
      {
        label: 'Pulang boleh, tapi sewa jalan terus seperti biasa',
        outcomes: [
          {
            result: '{name} mengiyakan dengan suara lirih. Hatinya makin berat memikirkan biaya.',
            fx: [{ t: 'stress', to: 'subject', v: 6 }, { t: 'bond', to: 'subject', v: -3, kind: 'sewa_jalan_saat_ortu_sakit' }, { t: 'money', v: 100_000 }],
          },
        ],
      },
      {
        label: 'Sarankan ia berhenti ngekost, pulang untuk waktu lama',
        outcomes: [
          {
            result: '{name} menerimanya sambil menangis. Ia mengemas barang malam itu juga.',
            fx: [{ t: 'leave', to: 'subject', reason: 'pulang_kampung' }, { t: 'bond', to: 'subject', v: -2, kind: 'dibiarkan_pergi' }],
          },
        ],
      },
    ],
    ignore: {
      result: '{name} menunggu jawabanmu sambil cemas, lalu pergi naik ojol tanpa kejelasan. Kamar ditinggal berantakan.',
      fx: [{ t: 'stress', to: 'subject', v: 8 }, { t: 'room', to: 'subject', field: 'cleanliness', v: -10 }, { t: 'bond', to: 'subject', v: -5, kind: 'darurat_diabaikan' }],
    },
  },
]);
