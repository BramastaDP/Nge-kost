import { defineEvents } from '../../engine/events/define';

export default defineEvents([
  // =========================================================================
  // 1. SKRIPSI LARUT (3 bab)
  // =========================================================================
  {
    id: 'cerita_skripsi_1',
    cat: 'penghuni',
    weight: 6,
    once: true,
    world: { minDay: 40 },
    subject: { tenant: { occupation: ['mahasiswa'] } },
    text: '{bu}, {sorry}... akhir-akhir ini lampu kamar {name} nyala sampai jam tiga pagi terus. Katanya lagi kejar revisi skripsi, tapi kelihatan stres berat dan sering telat makan.',
    choices: [
      {
        label: 'Antarkan kopi dan mi hangat sambil dengarkan keluhannya',
        cost: 35_000,
        outcomes: [
          {
            result: '{name} terharu sampai matanya berkaca-kaca. Dia cerita dosen pembimbingnya galak tapi janji bakal berjuang.',
            fx: [
              { t: 'bond', to: 'subject', v: 8, kind: 'cerita_skripsi_hibur' },
              { t: 'stress', to: 'subject', v: -6 },
              { t: 'sat', to: 'subject', v: 4 },
              { t: 'flag', key: 'x_story_skripsi_hangat', days: 60 },
              { t: 'chain', id: 'cerita_skripsi_2', days: 14 },
            ],
          },
        ],
      },
      {
        label: 'Pinjami meja lipat dan beri pesan penyemangat',
        outcomes: [
          {
            result: '{name} berterima kasih atas perhatian {bu} dan langsung menata bahan skripsinya dengan rapi.',
            fx: [
              { t: 'bond', to: 'subject', v: 4, kind: 'cerita_skripsi_semangat' },
              { t: 'sat', to: 'subject', v: 3 },
              { t: 'chain', id: 'cerita_skripsi_2', days: 14 },
            ],
          },
        ],
      },
      {
        label: 'Ingatkan aturan jam istirahat dan hemat listrik',
        outcomes: [
          {
            result: '{name} mengangguk pelan dan mengecilkan lampu meja. Dia tetap lanjut begadang dengan tenang.',
            fx: [
              { t: 'stress', to: 'subject', v: 3 },
              { t: 'sat', to: 'subject', v: -2 },
              { t: 'chain', id: 'cerita_skripsi_2', days: 14 },
            ],
          },
        ],
      },
    ],
    ignore: {
      result: '{name} berjuang sendirian di kamar sampai laptopnya nyaris tak pernah mati.',
      fx: [
        { t: 'stress', to: 'subject', v: 4 },
        { t: 'chain', id: 'cerita_skripsi_2', days: 14 },
      ],
    },
  },
  {
    id: 'cerita_skripsi_2',
    cat: 'penghuni',
    weight: 5,
    chain: true,
    subject: { tenant: true },
    text: '{bu}, {name} mengetuk pintu dengan wajah pucat. Besok jadwal sidang skripsinya, tapi print-an draft-nya berantakan dan dia panik kehabisan ongkos jilid.',
    choices: [
      {
        label: 'Bantu ongkos cetak dan jilid, lalu doakan lancar',
        cost: 120_000,
        outcomes: [
          {
            result: '{name} langsung berangkat ke fotokopian. Malamnya dia tidur lebih tenang sebelum sidang.',
            fx: [
              { t: 'bond', to: 'subject', v: 10, kind: 'cerita_skripsi_bantu' },
              { t: 'stress', to: 'subject', v: -8 },
              { t: 'sat', to: 'subject', v: 5 },
              { t: 'chain', id: 'cerita_skripsi_3', days: 14 },
            ],
          },
        ],
      },
      {
        label: 'Ajak penghuni lain memberi tepuk tangan penyemangat',
        outcomes: [
          {
            result: 'Anak kost ikut menyemangati {name} di ruang tengah. Suasana jadi hangat dan penuh tawa.',
            fx: [
              { t: 'sat', to: 'all', v: 3 },
              { t: 'stress', to: 'subject', v: -4 },
              { t: 'chain', id: 'cerita_skripsi_3', days: 14 },
            ],
          },
        ],
      },
      {
        label: 'Beri nasihat singkat agar tetap tenang besok pagi',
        outcomes: [
          {
            result: '{name} menarik napas panjang dan kembali ke kamar untuk berlatih presentasi.',
            fx: [
              { t: 'bond', to: 'subject', v: 2, kind: 'cerita_skripsi_nasihat' },
              { t: 'chain', id: 'cerita_skripsi_3', days: 14 },
            ],
          },
        ],
      },
    ],
    ignore: {
      result: '{name} kelabakan cari pinjaman tengah malam sebelum akhirnya pasrah mencetak seadanya.',
      fx: [
        { t: 'stress', to: 'subject', v: 5 },
        { t: 'flag', key: 'x_story_skripsi_end_lewat', days: -1 },
      ],
    },
  },
  {
    id: 'cerita_skripsi_3',
    cat: 'penghuni',
    weight: 5,
    chain: true,
    subject: { tenant: true },
    text: '{bu}, kabar gembira! {name} baru saja lulus sidang dengan nilai memuaskan. Dia membawa bingkisan kecil sebagai ucapan terima kasih selama tinggal di {kost}.',
    choices: [
      {
        label: 'Adakan syukuran kecil bersama anak kost',
        cost: 200_000,
        outcomes: [
          {
            result: 'Tumpeng mini dan gorengan dinikmati ramai-ramai. {name} berjanji merekomendasikan {kost} ke adik tingkatnya.',
            fx: [
              { t: 'rep', v: 3 },
              { t: 'sat', to: 'all', v: 6 },
              { t: 'bond', to: 'subject', v: 10, kind: 'cerita_skripsi_syukuran' },
              { t: 'flag', key: 'x_story_skripsi_end_syukuran', days: -1 },
            ],
          },
        ],
      },
      {
        label: 'Terima bingkisan dan beri pelukan hangat',
        outcomes: [
          {
            result: '{name} tersenyum lega. Hubungan baik dengannya meninggalkan kenangan manis di {kost}.',
            fx: [
              { t: 'rep', v: 2 },
              { t: 'sat', to: 'subject', v: 6 },
              { t: 'bond', to: 'subject', v: 6, kind: 'cerita_skripsi_lulus' },
              { t: 'flag', key: 'x_story_skripsi_end_hangat', days: -1 },
            ],
          },
        ],
      },
      {
        label: 'Ucapkan selamat dan ingatkan urusan administrasi',
        outcomes: [
          {
            result: '{name} berterima kasih dengan sopan lalu mulai merapikan berkas kelulusannya.',
            fx: [
              { t: 'rep', v: 1 },
              { t: 'flag', key: 'x_story_skripsi_end_formal', days: -1 },
            ],
          },
        ],
      },
    ],
    ignore: {
      result: 'Bingkisan diletakkan di meja depan dengan kartu ucapan singkat dari {name}.',
      fx: [
        { t: 'sat', to: 'subject', v: -2 },
        { t: 'flag', key: 'x_story_skripsi_end_lewat', days: -1 },
      ],
    },
  },

  // =========================================================================
  // 2. PENGGUSURAN / PROYEK GANG (3 bab)
  // =========================================================================
  {
    id: 'cerita_pengembang_1',
    cat: 'sosial',
    weight: 6,
    once: true,
    world: { minDay: 90, minTenants: 2 },
    from: 'Pak RT',
    text: 'Selamat sore {bu}. Di ujung gang sebelah ada rencana pembebasan lahan untuk proyek ruko bertingkat. Warga mulai resah soal bising dan akses jalan ke {kost}.',
    choices: [
      {
        label: 'Hadir rapat warga dan usulkan jam kerja proyek',
        cost: 150_000,
        outcomes: [
          {
            result: 'Usulan {bu} disambut baik warga. Panitia warga terbentuk untuk mengawal proyek.',
            fx: [
              { t: 'rep', v: 2 },
              { t: 'sat', to: 'all', v: 2 },
              { t: 'flag', key: 'x_story_gang_aktif', days: 60 },
              { t: 'chain', id: 'cerita_pengembang_2', days: 20 },
            ],
          },
        ],
      },
      {
        label: 'Pantau dulu bersama pengurus RT',
        outcomes: [
          {
            result: 'Pak RT mencatat masukan {bu}. Warga masih menunggu kejelasan dari pihak pengembang.',
            fx: [
              { t: 'rep', v: 1 },
              { t: 'chain', id: 'cerita_pengembang_2', days: 20 },
            ],
          },
        ],
      },
    ],
    ignore: {
      result: 'Warga mengeluhkan kurangnya suara pemilik usaha di gang saat rapat perdana.',
      fx: [
        { t: 'rep', v: -1 },
        { t: 'chain', id: 'cerita_pengembang_2', days: 20 },
      ],
    },
  },
  {
    id: 'cerita_pengembang_2',
    cat: 'sosial',
    weight: 5,
    chain: true,
    from: 'Warga Gang',
    text: '{bu}, alat berat mulai masuk gang. Debu beterbangan dan truk material sempat menutup jalan keluar {kost} pagi tadi. Anak kost mulai mengeluh.',
    choices: [
      {
        label: 'Pasang tirai penahan debu dan tuntut kompensasi jalan',
        cost: 400_000,
        outcomes: [
          {
            result: 'Tirai terpasang dan mandor proyek berjanji menyiram jalan dua kali sehari. Penghuni lega.',
            fx: [
              { t: 'sat', to: 'all', v: 3 },
              { t: 'room', to: 'all', field: 'cleanliness', v: 4 },
              { t: 'chain', id: 'cerita_pengembang_3', days: 20 },
            ],
          },
        ],
      },
      {
        label: 'Beri masker gratis dan minta penghuni bersabar',
        cost: 100_000,
        outcomes: [
          {
            result: 'Anak kost menghargai perhatian {bu} meski debu masih sesekali masuk ke teras.',
            fx: [
              { t: 'sat', to: 'all', v: 1 },
              { t: 'stress', to: 'all', v: 2 },
              { t: 'chain', id: 'cerita_pengembang_3', days: 20 },
            ],
          },
        ],
      },
      {
        label: 'Laporkan langsung ke kelurahan agar akses gang dibuka',
        outcomes: [
          {
            result: 'Petugas kelurahan turun menegur proyek. Jalan kembali terbuka, meski mandor agak cemberut.',
            fx: [
              { t: 'rep', v: 2 },
              { t: 'stress', to: 'all', v: -2 },
              { t: 'chain', id: 'cerita_pengembang_3', days: 20 },
            ],
          },
        ],
      },
    ],
    ignore: {
      result: 'Debu proyek menumpuk di lorong {kost} dan membuat beberapa penghuni kesal.',
      fx: [
        { t: 'room', to: 'all', field: 'cleanliness', v: -8 },
        { t: 'sat', to: 'all', v: -4 },
        { t: 'flag', key: 'x_story_gang_end_lewat', days: -1 },
      ],
    },
  },
  {
    id: 'cerita_pengembang_3',
    cat: 'sosial',
    weight: 5,
    chain: true,
    from: 'Pak RT',
    text: '{bu}, proyek ruko akhirnya rampung dan jalan gang mau diaspal ulang! Pengembang menawarkan kerja sama penataan gang dengan warga sekitar.',
    choices: [
      {
        label: 'Ikut patungan penghijauan dan lampu gang baru',
        cost: 500_000,
        outcomes: [
          {
            result: 'Gang {kost} kini terang, bersih, dan ramai pekerja ruko yang butuh tempat tinggal dekat!',
            fx: [
              { t: 'rep', v: 4 },
              { t: 'sat', to: 'all', v: 5 },
              { t: 'flag', key: 'promo', days: 30 },
              { t: 'flag', key: 'x_story_gang_end_bangkit', days: -1 },
            ],
          },
        ],
      },
      {
        label: 'Cukup pastikan saluran air depan {kost} beres',
        outcomes: [
          {
            result: 'Saluran air lancar tanpa biaya besar. Gang kembali nyaman bagi penghuni {kost}.',
            fx: [
              { t: 'rep', v: 2 },
              { t: 'sat', to: 'all', v: 3 },
              { t: 'flag', key: 'x_story_gang_end_mandiri', days: -1 },
            ],
          },
        ],
      },
    ],
    ignore: {
      result: 'Pengaspalan gang selesai tanpa keterlibatan {kost}, suasana berangsur normal.',
      fx: [
        { t: 'rep', v: 1 },
        { t: 'flag', key: 'x_story_gang_end_tenang', days: -1 },
      ],
    },
  },

  // =========================================================================
  // 3. LIPUTAN MEDIA LOKAL (3 bab)
  // =========================================================================
  {
    id: 'cerita_liputan_1',
    cat: 'sosial',
    weight: 6,
    once: true,
    world: { minDay: 150, minRep: 55, minTenants: 2 },
    from: 'Wartawan Lokal',
    text: 'Permisi {bu}, saya dari media kota. Banyak pembaca penasaran soal kehidupan anak kost di gang ramah seperti {kost}. Boleh kami buat liputan berseri?',
    choices: [
      {
        label: 'Boleh, silakan wawancarai saya dan penghuni yang bersedia',
        outcomes: [
          {
            result: 'Wartawan senang dan langsung membuat janji pemotretan minggu depan.',
            fx: [
              { t: 'rep', v: 1 },
              { t: 'flag', key: 'x_story_liputan_setuju', days: 45 },
              { t: 'chain', id: 'cerita_liputan_2', days: 16 },
            ],
          },
        ],
      },
      {
        label: 'Boleh, asal fokus ke kisah kebersamaan tanpa sebut nama',
        outcomes: [
          {
            result: 'Wartawan menghormati privasi penghuni {kost} dan menjadwalkan kunjungan singkat.',
            fx: [
              { t: 'sat', to: 'all', v: 2 },
              { t: 'chain', id: 'cerita_liputan_2', days: 16 },
            ],
          },
        ],
      },
      {
        label: 'Maaf, kami lebih suka menjaga ketenangan dan privasi',
        outcomes: [
          {
            result: 'Wartawan pamit sopan. Anak kost merasa tenang karena privasi mereka dijaga.',
            fx: [
              { t: 'sat', to: 'all', v: 3 },
              { t: 'flag', key: 'x_story_liputan_end_privat', days: -1 },
            ],
          },
        ],
      },
    ],
    ignore: {
      result: 'Wartawan tidak mendapat balasan dan pindah meliput tempat lain.',
      fx: [
        { t: 'rep', v: -1 },
        { t: 'flag', key: 'x_story_liputan_end_lewat', days: -1 },
      ],
    },
  },
  {
    id: 'cerita_liputan_2',
    cat: 'sosial',
    weight: 5,
    chain: true,
    from: 'Wartawan Lokal',
    text: 'Artikel pertama tentang {kost} ramai dibaca warganet! Sekarang tim video mereka ingin menyorot kegiatan sore di {kost} untuk edisi akhir pekan.',
    choices: [
      {
        label: 'Siapkan suguhan sederhana dan rapikan teras untuk syuting',
        cost: 250_000,
        outcomes: [
          {
            result: 'Syuting berjalan lancar! Suasana {kost} yang bersih dan akrab terlihat sangat memikat di kamera.',
            fx: [
              { t: 'rep', v: 3 },
              { t: 'sat', to: 'all', v: 3 },
              { t: 'flag', key: 'viral', days: 14 },
              { t: 'chain', id: 'cerita_liputan_3', days: 16 },
            ],
          },
        ],
      },
      {
        label: 'Biarkan terekam apa adanya sesuai keseharian anak kost',
        outcomes: [
          {
            result: 'Video dokumenter singkat terasa jujur dan hangat. Penghuni ikut bangga.',
            fx: [
              { t: 'rep', v: 2 },
              { t: 'sat', to: 'all', v: 2 },
              { t: 'chain', id: 'cerita_liputan_3', days: 16 },
            ],
          },
        ],
      },
    ],
    ignore: {
      result: 'Jadwal syuting batal karena tak ada konfirmasi, liputan berhenti di artikel pertama.',
      fx: [
        { t: 'rep', v: -1 },
        { t: 'flag', key: 'x_story_liputan_end_lewat', days: -1 },
      ],
    },
  },
  {
    id: 'cerita_liputan_3',
    cat: 'sosial',
    weight: 5,
    chain: true,
    from: 'Wartawan Lokal',
    text: 'Liputan {kost} masuk daftar kisah inspiratif bulan ini! Banyak mantan penghuni ikut berkomentar hangat, dan ada tawaran acara temu alumni.',
    choices: [
      {
        label: 'Sambut dengan acara temu hangat dan buka pintu untuk alumni',
        cost: 300_000,
        outcomes: [
          {
            result: 'Reuni kecil penuh cerita lama dan tawa. Nama {kost} kian harum di kota.',
            fx: [
              { t: 'rep', v: 4 },
              { t: 'sat', to: 'all', v: 6 },
              { t: 'flag', key: 'promo', days: 30 },
              { t: 'flag', key: 'x_story_liputan_end_reuni', days: -1 },
            ],
          },
        ],
      },
      {
        label: 'Ucapkan terima kasih lewat balasan resmi di media',
        outcomes: [
          {
            result: 'Artikel ditutup dengan kesan positif. Banyak calon penghuni baru melirik {kost}.',
            fx: [
              { t: 'rep', v: 3 },
              { t: 'flag', key: 'promo', days: 20 },
              { t: 'flag', key: 'x_story_liputan_end_terkenal', days: -1 },
            ],
          },
        ],
      },
    ],
    ignore: {
      result: 'Sorotan media perlahan mereda dan {kost} kembali berjalan tenang seperti biasa.',
      fx: [
        { t: 'rep', v: 1 },
        { t: 'flag', key: 'x_story_liputan_end_sederhana', days: -1 },
      ],
    },
  },

  // =========================================================================
  // 4. PAGUYUBAN JURAGAN KOST (3 bab)
  // =========================================================================
  {
    id: 'cerita_paguyuban_1',
    cat: 'ekonomi',
    weight: 6,
    once: true,
    world: { minDay: 220, minTenants: 2 },
    from: 'Pak Joko (Kost Sebelah)',
    text: 'Selamat pagi {bu}. Saya dan beberapa pemilik kost di kawasan mau membentuk paguyuban untuk berbagi info tukang, keamanan, dan standar harga. Minat gabung?',
    choices: [
      {
        label: 'Gabung dan ikut iuran awal pembentukan paguyuban',
        cost: 200_000,
        outcomes: [
          {
            result: 'Pak Joko menyambut antusias. Hubungan antar pemilik kost di kawasan jadi lebih cair.',
            fx: [
              { t: 'rep', v: 2 },
              { t: 'flag', key: 'x_story_paguyuban_aktif', days: 60 },
              { t: 'chain', id: 'cerita_paguyuban_2', days: 20 },
            ],
          },
        ],
      },
      {
        label: 'Ikut hadir pertemuan dulu sebelum memutuskan',
        outcomes: [
          {
            result: 'Pertemuan berlangsung akrab, banyak keluhan dan tips pengelolaan kost saling dibagikan.',
            fx: [
              { t: 'rep', v: 1 },
              { t: 'chain', id: 'cerita_paguyuban_2', days: 20 },
            ],
          },
        ],
      },
      {
        label: 'Tolak halus, pilih mengelola {kost} secara mandiri',
        outcomes: [
          {
            result: 'Pak Joko menghargai keputusan {bu}. {kost} tetap berjalan dengan prinsip sendiri.',
            fx: [
              { t: 'sat', to: 'all', v: 1 },
              { t: 'flag', key: 'x_story_paguyuban_end_mandiri', days: -1 },
            ],
          },
        ],
      },
    ],
    ignore: {
      result: 'Undangan paguyuban terlewat begitu saja, pemilik kost lain berjalan tanpa {kost}.',
      fx: [
        { t: 'rep', v: -1 },
        { t: 'flag', key: 'x_story_paguyuban_end_lewat', days: -1 },
      ],
    },
  },
  {
    id: 'cerita_paguyuban_2',
    cat: 'ekonomi',
    weight: 5,
    chain: true,
    from: 'Paguyuban Juragan',
    text: '{bu}, di rapat paguyuban ada usul kontroversial: menaikkan harga sewa serentak dan saling lempar calon yang rewel. Bagaimana sikap {bu}?',
    choices: [
      {
        label: 'Tolak kartel harga, usulkan fokus ke kualitas dan keamanan bersama',
        outcomes: [
          {
            result: 'Usulan {bu} membuka mata banyak juragan. Fokus rapat beralih ke ronda dan tukang bersama.',
            fx: [
              { t: 'rep', v: 3 },
              { t: 'sat', to: 'all', v: 3 },
              { t: 'flag', key: 'x_story_paguyuban_prinsip', days: 60 },
              { t: 'chain', id: 'cerita_paguyuban_3', days: 20 },
            ],
          },
        ],
      },
      {
        label: 'Dukung kerja sama tukang langganan dan info keamanan saja',
        cost: 150_000,
        outcomes: [
          {
            result: 'Daftar tukang andal dan pos ronda gabungan disepakati bersama.',
            fx: [
              { t: 'rep', v: 2 },
              { t: 'room', to: 'all', field: 'condition', v: 4 },
              { t: 'chain', id: 'cerita_paguyuban_3', days: 20 },
            ],
          },
        ],
      },
    ],
    ignore: {
      result: 'Rapat paguyuban berlangsung tanpa suara {bu}, sebagian anggota memilih jalan masing-masing.',
      fx: [
        { t: 'rep', v: -1 },
        { t: 'flag', key: 'x_story_paguyuban_end_lewat', days: -1 },
      ],
    },
  },
  {
    id: 'cerita_paguyuban_3',
    cat: 'ekonomi',
    weight: 5,
    chain: true,
    from: 'Paguyuban Juragan',
    text: 'Paguyuban juragan resmi berjalan mantap! Berkat sikap {bu} selama ini, para anggota memercayakan peran penting di kawasan.',
    choices: [
      {
        label: 'Terima amanah menjadi koordinator paguyuban',
        cost: 300_000,
        outcomes: [
          {
            result: '{kost} jadi rujukan di kawasan! Calon penghuni dari kost penuh sering diarahkan ke sini.',
            fx: [
              { t: 'rep', v: 5 },
              { t: 'flag', key: 'promo', days: 45 },
              { t: 'flag', key: 'x_story_paguyuban_end_ketua', days: -1 },
            ],
          },
        ],
      },
      {
        label: 'Cukup jadi anggota aktif dan jaga silaturahmi',
        outcomes: [
          {
            result: 'Komunikasi antar pemilik kost berjalan sehat tanpa membebani waktu mengurus {kost}.',
            fx: [
              { t: 'rep', v: 3 },
              { t: 'sat', to: 'all', v: 3 },
              { t: 'flag', key: 'x_story_paguyuban_end_aktif', days: -1 },
            ],
          },
        ],
      },
    ],
    ignore: {
      result: 'Paguyuban tetap berdiri dengan pengurus lain sementara {kost} menjaga hubungan secukupnya.',
      fx: [
        { t: 'rep', v: 1 },
        { t: 'flag', key: 'x_story_paguyuban_end_ringan', days: -1 },
      ],
    },
  },
]);
