import { defineEvents } from '../../engine/events/define';

/** Kejadian langka dan lucu: peristiwa aneh yang jarang muncul. */
export default defineEvents([
  {
    id: 'langka_ular_piton_peliharaan',
    cat: 'langka',
    weight: 2,
    cooldown: 400,
    once: true,
    world: { minTenants: 3 },
    subject: { tenant: { noTrait: 'pendiam' } },
    text: '{bu}, {sorry}... ada yang lapor lihat ular besar di kamar {room}. Ternyata itu piton peliharaan {name}, namanya "Bambang". {name} bilang jinak kok.',
    choices: [
      {
        label: 'Larang keras, minta dititipkan ke komunitas reptil',
        cost: 100_000,
        outcomes: [{ result: '{name} sedih tapi menurut. Bambang pindah ke rumah komunitas dan penghuni lain bernapas lega.', fx: [{ t: 'sat', to: 'all', v: 5 }, { t: 'sat', to: 'subject', v: -5 }, { t: 'bond', to: 'subject', v: -3, kind: 'hewan_dilarang' }] }],
      },
      {
        label: 'Izinkan asal kandang dikunci dan ada jaminan',
        outcomes: [
          { w: 2, result: '{name} menandatangani surat jaminan. Bambang tetap di kamar dan jadi kebanggaan {name}. Penghuni lain was-was.', fx: [{ t: 'money', v: 300_000 }, { t: 'sat', to: 'neighbors', v: -5 }, { t: 'bond', to: 'subject', v: 5, kind: 'hewan_diizinkan' }] },
          { w: 1, result: 'Bambang kabur lewat ventilasi dan ketemu nyangkut di jemuran. Satu kost heboh.', fx: [{ t: 'stress', to: 'all', v: 8 }, { t: 'rep', v: -1 }, { t: 'chain', id: 'langka_ular_piton_kabur', days: 2 }] },
        ],
      },
      {
        label: 'Biarkan, tapi pura-pura nggak tahu',
        outcomes: [{ result: 'Kamu memilih nggak mau tahu. Seminggu kemudian, ada yang pindah karena ketakutan.', fx: [{ t: 'chain', id: 'langka_ular_piton_kabur', days: 5 }, { t: 'sat', to: 'neighbors', v: -4 }] }],
      },
    ],
    ignore: { result: 'Kabar soal ular menyebar ke seluruh kost. Penghuni makin was-was.', fx: [{ t: 'stress', to: 'all', v: 6 }, { t: 'sat', to: 'all', v: -4 }] },
  },
  {
    id: 'langka_ular_piton_kabur',
    cat: 'langka',
    chain: true,
    weight: 1,
    expire: 1,
    from: 'system',
    text: 'Teriakan terdengar dari lantai dua! Bambang si piton lagi melingkar di atas plafon lorong dan nggak mau turun. Semua penghuni mengungsi ke teras.',
    choices: [
      {
        label: 'Panggil damkar atau pawang ular',
        cost: 300_000,
        outcomes: [{ result: 'Petugas datang, ular diturunkan dengan aman. Warga yang menonton ramai-ramai, kost jadi viral sebentar.', fx: [{ t: 'stress', to: 'all', v: -4 }, { t: 'rep', v: 1 }, { t: 'flag', key: 'viral', days: 3 }] }],
      },
      {
        label: 'Biar {name} yang bujuk turun',
        outcomes: [
          { w: 2, result: '{name} memanggil Bambang pakai tikus mainan. Ular turun dengan sendirinya. Semua tepuk tangan, setengah takut.', fx: [{ t: 'stress', to: 'all', v: -2 }, { t: 'bond', to: 'subject', v: 3, kind: 'ular_pulang' }] },
          { w: 1, result: 'Ular malah masuk ke kamar penghuni lain. Jeritan makin kencang dan satu orang pingsan.', fx: [{ t: 'sat', to: 'all', v: -8 }, { t: 'rep', v: -2 }] },
        ],
      },
    ],
    ignore: { result: 'Ular menghilang dan nggak ada yang tahu ke mana. Seisi kost tidur tak nyenyak berminggu-minggu.', fx: [{ t: 'stress', to: 'all', v: 8 }, { t: 'sat', to: 'all', v: -6 }] },
  },
  {
    id: 'langka_paket_menumpuk_usaha_online',
    cat: 'langka',
    weight: 3,
    cooldown: 240,
    world: { minTenants: 3 },
    subject: { tenant: { habit: 'kerja_online' } },
    text: '{bu}, {sorry}, ketahuan nih: paket di depan kamar {room} numpuk setinggi pinggang. Ternyata {name} lagi dropship dan thrifting baju. Kurir keluar-masuk tiap jam.',
    choices: [
      {
        label: 'Izinkan asal paket nggak menutup lorong, tarif tambahan Rp100 ribu',
        outcomes: [{ result: '{name} setuju bayar tambahan dan nata paket di rak. Kost kamu mulai terkenal sebagai tempat para pebisnis kecil.', fx: [{ t: 'money', v: 100_000 }, { t: 'bond', to: 'subject', v: 4, kind: 'usaha_diizinkan' }, { t: 'chain', id: 'langka_paket_menumpuk_laris', days: 14 }] }],
      },
      {
        label: 'Larang usaha di kamar, boleh asal di tempat lain',
        outcomes: [{ result: '{name} menurut dan menyewa gudang kecil. Lorong bersih lagi, tapi dia cuek seminggu.', fx: [{ t: 'sat', to: 'subject', v: -5 }, { t: 'room', to: 'all', field: 'cleanliness', v: 8 }] }],
      },
      {
        label: 'Bantu terima paket dan minta fee per paket',
        outcomes: [
          { w: 2, result: 'Kamu dan penjaga kebanjiran paket, tapi fee Rp1.000 per paket lumayan. Penjaga sampai minta bonus.', fx: [{ t: 'money', v: 250_000 }, { t: 'sat', to: 'subject', v: 3 }] },
          { w: 1, result: 'Ada paket hilang dan {name} menuduh kost lalai. Ribut kecil.', fx: [{ t: 'money', v: -150_000 }, { t: 'rep', v: -1 }] },
        ],
      },
    ],
    ignore: { result: 'Paket makin menumpuk dan menutup tangga. Penghuni lain nyenggol-nyenggol dan ngomel.', fx: [{ t: 'sat', to: 'all', v: -5 }, { t: 'room', to: 'all', field: 'cleanliness', v: -8 }] },
  },
  {
    id: 'langka_paket_menumpuk_laris',
    cat: 'langka',
    chain: true,
    weight: 1,
    expire: 3,
    text: '{name} datang girang: usahanya laris manis! Bahkan dia mau ngontrak satu kamar lagi buat gudang. Tapi lorong makin penuh dan kurir makin sering lalu-lalang.',
    choices: [
      {
        label: 'Sewakan satu kamar kosong buat gudang',
        outcomes: [{ result: 'Kas bertambah, {name} makin loyal. Tapi kost jadi seperti ruko kecil dan beberapa penghuni mengeluh.', fx: [{ t: 'money', v: 800_000 }, { t: 'sat', to: 'all', v: -3 }, { t: 'bond', to: 'subject', v: 5, kind: 'gudang_disewa' }] }],
      },
      {
        label: 'Tolak, kost bukan tempat usaha',
        outcomes: [{ result: '{name} akhirnya pindah ke ruko. Lorong bersih lagi dan penghuni lain lega.', fx: [{ t: 'leave', to: 'subject', reason: 'pindah_kerja' }, { t: 'sat', to: 'all', v: 4 }] }],
      },
    ],
    ignore: { result: 'Paket numpuk tanpa aturan. Kurir sampai nyasar ke kamar orang.', fx: [{ t: 'sat', to: 'all', v: -4 }, { t: 'room', to: 'all', field: 'cleanliness', v: -6 }] },
  },
  {
    id: 'langka_tamu_menginap_berminggu',
    cat: 'langka',
    weight: 3,
    cooldown: 240,
    world: { minTenants: 3 },
    subject: { tenant: { habit: 'bawa_tamu' } },
    text: '{bu}, {sorry}, ada yang laporan: teman {name} udah nginep tiga minggu di kamar {room}. Pagi-pagi sering mondar-mandir berisik di lorong, dan pemakaian listrik serta air jadi boros. Gimana, {bu}?',
    choices: [
      {
        label: 'Tegur halus, minta tamu bayar kontribusi',
        outcomes: [
          { w: 2, result: 'Tamu patungan Rp300 ribu dan {name} lega nggak ketahuan menolak. Kamu juga tenang.', fx: [{ t: 'money', v: 300_000 }, { t: 'sat', to: 'subject', v: 1 }] },
          { w: 1, result: 'Tamu tersinggung dan pergi dengan nada sinis. {name} jadi dingin ke kamu.', fx: [{ t: 'sat', to: 'subject', v: -4 }] },
        ],
      },
      {
        label: 'Suruh tamu pulang hari ini juga',
        outcomes: [{ result: 'Tamu pergi ngomel-ngomel. {name} marah tapi nggak bisa berkelit, dan lorong kembali tenang.', fx: [{ t: 'sat', to: 'subject', v: -6 }, { t: 'sat', to: 'neighbors', v: 4 }, { t: 'bond', to: 'subject', v: -4, kind: 'tamu_diusir' }] }],
      },
      {
        label: 'Biarkan, kasihan mungkin lagi kesulitan',
        outcomes: [{ result: 'Tamu betah dan makin tahu isi kulkas penghuni lain. Dua minggu kemudian, makin banyak yang protes.', fx: [{ t: 'sat', to: 'neighbors', v: -6 }, { t: 'stress', to: 'neighbors', v: 4 }] }],
      },
    ],
    ignore: { result: 'Tamu menginap sebulan lebih. Token listrik dan air jadi boros dan penghuni mulai mogok bicara.', fx: [{ t: 'money', v: -250_000 }, { t: 'sat', to: 'neighbors', v: -6 }] },
  },
  {
    id: 'langka_kost_viral_tiktok',
    cat: 'langka',
    weight: 1,
    cooldown: 400,
    once: true,
    world: { minTenants: 3, noFlag: 'viral', minDay: 30 },
    subject: { tenant: { maxAge: 28 } },
    text: '{bu}! Video {name} lagi curhat soal "kost paling hangat di gang" masuk FYP TikTok! Udah ratusan ribu views dan DM penuh orang nanya kamar kosong.',
    choices: [
      {
        label: 'Manfaatkan: pasang promo dan balas semua DM',
        cost: 100_000,
        outcomes: [{ result: 'Kost dibanjiri calon penghuni. Telepon nggak berhenti bunyi, dan beberapa komentar nyinyir ikut muncul.', fx: [{ t: 'flag', key: 'viral', days: 14 }, { t: 'rep', v: 3 }, { t: 'stress', to: 'subject', v: 4 }] }],
      },
      {
        label: 'Biarkan mengalir tanpa campur tangan',
        outcomes: [{ result: 'Viral beberapa hari, lalu tenggelam. Kamu tetap tenang.', fx: [{ t: 'flag', key: 'viral', days: 6 }, { t: 'rep', v: 1 }] }],
      },
      {
        label: 'Minta {name} turunkan video, privasi dulu',
        outcomes: [{ result: '{name} menurut tapi kecewa karena sempat senang jadi pusat perhatian.', fx: [{ t: 'sat', to: 'subject', v: -4 }, { t: 'bond', to: 'subject', v: -3, kind: 'video_diturunkan' }] }],
      },
    ],
    ignore: { result: 'Viral dengan sendirinya, sayang kamu telat memanfaatkan. Pendaftar sempat ramai lalu hilang.', fx: [{ t: 'flag', key: 'viral', days: 3 }, { t: 'rep', v: 1 }] },
  },
  {
    id: 'langka_youtuber_liputan_kost',
    cat: 'langka',
    weight: 2,
    cooldown: 300,
    world: { minRep: 40, minTenants: 3 },
    from: 'Mas Dion (YouTuber)',
    text: 'Halo {bu}, saya Dion dari kanal "Jalan-jalan Kost". Boleh liputan 20 menit di kost Bapak/Ibu? Nanti tur kamar dan wawancara penghuni.',
    choices: [
      {
        label: 'Boleh, rapikan semua dan siapkan penghuni',
        cost: 150_000,
        outcomes: [
          { w: 3, result: 'Video tayang dan dapat puluhan ribu views. Pujian ke kost kamu banyak, DM penuh pertanyaan.', fx: [{ t: 'rep', v: 3 }, { t: 'flag', key: 'promo', days: 10 }] },
          { w: 1, result: 'Dion nanya hal-hal julid soal kamar mandi. Videonya bikin kost kamu agak malu.', fx: [{ t: 'rep', v: -2 }] },
        ],
      },
      {
        label: 'Boleh asal wajah penghuni disensor',
        outcomes: [{ result: 'Video tayang dengan sensor di sana-sini. Aman, tapi kurang menarik.', fx: [{ t: 'rep', v: 1 }, { t: 'sat', to: 'all', v: 2 }] }],
      },
      {
        label: 'Tolak, nggak mau ribet',
        outcomes: [{ result: 'Dion berterima kasih dan pergi cari kost lain. Penghuni lega.', fx: [{ t: 'sat', to: 'all', v: 2 }] }],
      },
    ],
    ignore: { result: 'Dion nggak dibalas dan meliput kost tetangga yang lebih ramah.', fx: [{ t: 'rep', v: -1 }] },
  },
  {
    id: 'langka_kucing_beranak_kolong',
    cat: 'langka',
    weight: 3,
    cooldown: 240,
    world: { minTenants: 2 },
    subject: { tenant: true },
    text: '{bu}, ada kucing kampung beranak di kolong tangga! Empat anak kecil, imut banget. {name} udah kasih susu tiap pagi. Boleh dipelihara?',
    choices: [
      {
        label: 'Boleh, jadi maskot kost, beli pasir dan makanan',
        cost: 120_000,
        outcomes: [{ result: 'Anak kucing jadi bintang gang. Anak-anak kost berebut mainin dan stres turun drastis.', fx: [{ t: 'sat', to: 'all', v: 5 }, { t: 'stress', to: 'all', v: -5 }, { t: 'bond', to: 'subject', v: 4, kind: 'kucing_maskot' }, { t: 'chain', id: 'langka_kucing_beranak_adopsi', days: 14 }] }],
      },
      {
        label: 'Cari yang mau adopsi lewat grup',
        outcomes: [
          { w: 2, result: 'Tiga ekor diadopsi mahasiswa kampus sebelah dan satu ikut {name}. Selesai dengan bahagia.', fx: [{ t: 'bond', to: 'subject', v: 4, kind: 'adopsi_kucing' }, { t: 'rep', v: 1 }] },
          { w: 1, result: 'Nggak ada yang mau. Induk dan anaknya masih berkeliaran di teras.', fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: -6 }] },
        ],
      },
      {
        label: 'Suruh pindahkan, bulunya bikin alergi',
        outcomes: [{ result: '{name} memindahkan kucing ke depan gang sambil menangis. Suasana hening.', fx: [{ t: 'sat', to: 'subject', v: -7 }, { t: 'bond', to: 'subject', v: -4, kind: 'kucing_diusir' }] }],
      },
    ],
    ignore: { result: 'Anak kucing mengeong siang malam. Penghuni lain bingung harus ngapain.', fx: [{ t: 'sat', to: 'neighbors', v: -4 }, { t: 'room', to: 'all', field: 'cleanliness', v: -5 }] },
  },
  {
    id: 'langka_kucing_beranak_adopsi',
    cat: 'langka',
    chain: true,
    weight: 1,
    expire: 4,
    text: 'Anak-anak kucing sudah besar dan lincah. {name} bilang: "Tinggal satu ekor yang belum punya majikan, {bu}. Dia nempel banget sama kamu."',
    choices: [
      {
        label: 'Adopsi sendiri jadi kucing kost',
        cost: 80_000,
        outcomes: [{ result: 'Si belang kini tidur di meja penjaga. Penghuni sering mampir sekadar ngelus-ngelus.', fx: [{ t: 'sat', to: 'all', v: 4 }, { t: 'bond', to: 'all', v: 3, kind: 'kucing_kost' }] }],
      },
      {
        label: 'Titipkan ke teman {name}',
        outcomes: [{ result: 'Kucing dapat rumah baru. {name} sedih sebentar, tapi lega.', fx: [{ t: 'sat', to: 'subject', v: 2 }, { t: 'stress', to: 'subject', v: -3 }] }],
      },
    ],
    ignore: { result: 'Si kucing dibiarkan keliaran, kadang masuk kamar orang dan bikin kaget.', fx: [{ t: 'sat', to: 'all', v: -3 }] },
  },
  {
    id: 'langka_penampakan_kost_angker',
    cat: 'langka',
    weight: 2,
    cooldown: 300,
    world: { minTenants: 3 },
    subject: { tenant: { noTrait: 'pemarah' } },
    text: '{bu}, semalam jam 2 saya lihat bayangan putih di ujung lorong lantai dua. Terus ada suara ketukan di kamar {room}. {name} sampai nggak berani tidur. Apa kost ini angker?',
    choices: [
      {
        label: 'Undang ustadz atau pemuka agama untuk doa bersama',
        cost: 200_000,
        outcomes: [{ result: 'Doa dipimpin bersama penghuni lintas agama. Lorong terasa lebih tenang dan {name} bisa tidur lagi.', fx: [{ t: 'stress', to: 'all', v: -6 }, { t: 'sat', to: 'all', v: 4 }, { t: 'bond', to: 'all', v: 4, kind: 'doa_bersama' }] }],
      },
      {
        label: 'Cek dulu rasional: kabel, tikus, pipa bocor',
        cost: 60_000,
        outcomes: [
          { w: 2, result: 'Ternyata ada tikus di plafon dan bendera putih jatuh kena angin. Misteri selesai, semua tertawa.', fx: [{ t: 'stress', to: 'all', v: -4 }, { t: 'room', to: 'subject', field: 'condition', v: 4 }] },
          { w: 1, result: 'Nggak ketemu apa-apa dan ketukan masih muncul malam berikutnya. Penghuni makin merinding.', fx: [{ t: 'stress', to: 'all', v: 5 }, { t: 'chain', id: 'langka_penampakan_lanjutan', days: 4 }] },
        ],
      },
      {
        label: 'Santai aja, itu cuma halusinasi',
        outcomes: [{ result: '{name} merasa nggak dipercaya dan cerita ke teman sekampus. Kabar kost angker mulai tersebar.', fx: [{ t: 'rep', v: -2 }, { t: 'sat', to: 'subject', v: -5 }, { t: 'chain', id: 'langka_penampakan_lanjutan', days: 5 }] }],
      },
    ],
    ignore: { result: 'Gosip penampakan menyebar dan beberapa penghuni mulai tidur bersama di satu kamar.', fx: [{ t: 'stress', to: 'all', v: 6 }, { t: 'rep', v: -1 }] },
  },
  {
    id: 'langka_penampakan_lanjutan',
    cat: 'langka',
    chain: true,
    weight: 1,
    expire: 2,
    from: 'system',
    text: 'Gosip kost angker sudah sampai ke grup WA RT. Ada pendaftar yang batal survei dan penghuni lain minta kejelasan. Beberapa malah bikin konten horor di teras.',
    choices: [
      {
        label: 'Bikin klarifikasi di grup RT dan jemput warga untuk ronda bareng',
        outcomes: [{ result: 'Warga ikut ronda dan malah akrab sama penghuni. Gosip mereda, reputasi pulih pelan-pelan.', fx: [{ t: 'rep', v: 2 }, { t: 'bond', to: 'all', v: 3, kind: 'ronda_bareng' }, { t: 'stress', to: 'all', v: -3 }] }],
      },
      {
        label: 'Manfaatkan, bikin tur horor berbayar',
        outcomes: [
          { w: 2, result: 'Tur dikunjungi puluhan orang dan kost jadi tontonan. Duitnya lumayan tapi penghuni risih.', fx: [{ t: 'money', v: 1_000_000 }, { t: 'sat', to: 'all', v: -5 }, { t: 'flag', key: 'viral', days: 5 }] },
          { w: 1, result: 'Warga marah dan melaporkan ke RT karena rame sampai tengah malam.', fx: [{ t: 'rep', v: -3 }, { t: 'sat', to: 'all', v: -4 }] },
        ],
      },
    ],
    ignore: { result: 'Beberapa penghuni menyerah dan memilih cari kost baru yang katanya lebih adem.', fx: [{ t: 'rep', v: -2 }, { t: 'sat', to: 'all', v: -5 }] },
  },
  {
    id: 'langka_tukang_bakso_ngutang',
    cat: 'langka',
    weight: 3,
    cooldown: 240,
    world: { minTenants: 3 },
    from: 'Mang Ujang (tukang bakso)',
    text: '{bu}, {sorry}, anak-anak kost langganan bakso saya tiap malam tapi catatan kasbonnya udah Rp480 ribu. Saya bukan nagih, tapi anak saya lagi mau bayar SPP. Boleh dibantu?',
    choices: [
      {
        label: 'Lunasi dulu dari kas, tagih pelan-pelan ke penghuni',
        cost: 480_000,
        outcomes: [{ result: 'Mang Ujang terharu dan janji kasih porsi ekstra. Penghuni mengganti pelan-pelan.', fx: [{ t: 'rep', v: 1 }, { t: 'sat', to: 'all', v: 2 }] }],
      },
      {
        label: 'Umumkan ke penghuni agar bayar sendiri',
        outcomes: [
          { w: 2, result: 'Semua nyicil dan utang lunas dalam seminggu. Mang Ujang senang dan kost bebas malu.', fx: [{ t: 'sat', to: 'all', v: 1 }, { t: 'stress', to: 'all', v: 2 }] },
          { w: 1, result: 'Ada yang tersinggung diumumkan di grup dan merasa dipermalukan.', fx: [{ t: 'sat', to: 'all', v: -4 }, { t: 'rep', v: -1 }] },
        ],
      },
      {
        label: 'Bilang itu urusan anak kost, bukan urusan kost',
        outcomes: [{ result: 'Mang Ujang pamit dengan wajah murung. Besoknya dia nggak lewat gang kost lagi.', fx: [{ t: 'rep', v: -1 }, { t: 'sat', to: 'all', v: -3 }] }],
      },
    ],
    ignore: { result: 'Mang Ujang menyerah dan berhenti jualan lewat gang kost. Anak-anak ngomel nggak ada bakso malam-malam.', fx: [{ t: 'sat', to: 'all', v: -4 }] },
  },
  {
    id: 'langka_lomba_kost_terbersih_rw',
    cat: 'langka',
    weight: 2,
    cooldown: 360,
    world: { minTenants: 3 },
    boost: [{ world: { minRep: 60 }, mult: 1.5 }],
    from: 'Pak RW',
    text: 'Pak/Bu, RW lagi adakan lomba kost terbersih tingkat RW. Juri keliling hari Minggu. Hadiah Rp1 juta plus piala. Mau ikutan?',
    choices: [
      {
        label: 'Ikut, kerja bakti bersih-bersih total',
        cost: 150_000,
        outcomes: [
          { w: 2, result: 'Kost jadi kinclong dan menang juara dua! Piala dipajang di ruang tamu dan semua bangga.', fx: [{ t: 'money', v: 1_000_000 }, { t: 'rep', v: 3 }, { t: 'room', to: 'all', field: 'cleanliness', v: 25 }, { t: 'bond', to: 'all', v: 5, kind: 'juara_rw' }] },
          { w: 1, result: 'Kalah karena dapur dianggap kurang rapi, tapi kost tetap bersih dan penghuni senang.', fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: 20 }, { t: 'sat', to: 'all', v: 3 }] },
        ],
      },
      {
        label: 'Ikut seadanya aja, tanpa persiapan khusus',
        outcomes: [{ result: 'Kost kebagian nilai biasa-biasa saja. Nggak menang tapi juga nggak malu.', fx: [{ t: 'rep', v: 1 }] }],
      },
      {
        label: 'Nggak ikut, waktu lebih berharga',
        outcomes: [{ result: 'Pak RW kecewa dan menyebut kost tetangga lebih kompak.', fx: [{ t: 'rep', v: -1 }] }],
      },
    ],
    ignore: { result: 'Pendaftaran terlewat dan kost nggak masuk daftar peserta.', fx: [{ t: 'rep', v: -1 }] },
  },
  {
    id: 'langka_selebgram_ngekos_sebentar',
    cat: 'langka',
    weight: 1,
    cooldown: 400,
    once: true,
    world: { minVacant: 1, minRep: 50 },
    from: 'Nadya (selebgram)',
    text: 'Halo {bu}, aku Nadya. Boleh ngekos seminggu? Lagi syuting konten di kota ini dan butuh tempat tenang. Aku bayar cash dua kali lipat, tapi mungkin ada beberapa yang ngintip.',
    choices: [
      {
        label: 'Terima, siapkan kamar rapi dan jelaskan aturan',
        outcomes: [
          { w: 3, result: 'Nadya ramah dan sopan. Dia tag kost kamu di story dan pengikutnya melonjak.', fx: [{ t: 'money', v: 1_200_000 }, { t: 'rep', v: 3 }, { t: 'flag', key: 'promo', days: 10 }] },
          { w: 1, result: 'Fans nongkrong di depan gerbang sampai larut dan bikin berisik. Penghuni lain kesal.', fx: [{ t: 'money', v: 1_200_000 }, { t: 'sat', to: 'all', v: -6 }, { t: 'rep', v: 1 }] },
        ],
      },
      {
        label: 'Terima, tapi minta privasi penghuni dijaga',
        outcomes: [{ result: 'Nadya setuju. Seminggu berlalu tenang dan dia menulis ulasan manis.', fx: [{ t: 'money', v: 900_000 }, { t: 'rep', v: 2 }] }],
      },
      {
        label: 'Tolak halus, takut ribet',
        outcomes: [{ result: 'Nadya mengangguk dan pergi mencari tempat lain. Kost tetap tenang.', fx: [{ t: 'sat', to: 'all', v: 2 }] }],
      },
    ],
    ignore: { result: 'Chat Nadya tenggelam dan dia menginap di kost sebelah. Ada yang bilang kamu melewatkan kesempatan.', fx: [{ t: 'rep', v: -1 }] },
  },
  {
    id: 'langka_ayam_tetangga_masuk_kamar',
    cat: 'langka',
    weight: 3,
    cooldown: 200,
    world: { minTenants: 2 },
    subject: { tenant: true, room: { floor: 1 } },
    text: '{bu}, ada ayam jago tetangga masuk kamar {room}! Naik ke kasur {name} terus berkokok jam 4 pagi. {name} lompat kaget.',
    choices: [
      {
        label: 'Antar ayam balik ke tetangga dengan sopan',
        outcomes: [{ result: 'Tetangga minta maaf sambil kasih telur sebagai oleh-oleh. {name} masih agak syok tapi akhirnya ketawa.', fx: [{ t: 'sat', to: 'subject', v: 3 }, { t: 'rep', v: 1 }] }],
      },
      {
        label: 'Tegur tetangga biar kandangnya diperbaiki',
        outcomes: [
          { w: 2, result: 'Tetangga mengerti dan memperbaiki kandang. Ayam nggak muncul lagi.', fx: [{ t: 'room', to: 'subject', field: 'cleanliness', v: 5 }, { t: 'sat', to: 'subject', v: 4 }] },
          { w: 1, result: 'Tetangga tersinggung dan kamu dicap sombong. Ayam tetap datang.', fx: [{ t: 'rep', v: -1 }] },
        ],
      },
      {
        label: 'Tertawain aja, itu rezeki alarm gratis',
        outcomes: [{ result: '{name} nggak terima dijadiin bahan lelucon, apalagi bulu ayam bertebaran di kasur.', fx: [{ t: 'sat', to: 'subject', v: -5 }, { t: 'room', to: 'subject', field: 'cleanliness', v: -10 }] }],
      },
    ],
    ignore: { result: 'Ayam tetap kembali tiap pagi dan {name} terpaksa bangun sebelum subuh.', fx: [{ t: 'sat', to: 'subject', v: -4 }, { t: 'stress', to: 'subject', v: 4 }] },
  },
  {
    id: 'langka_penghuni_menemukan_dompet',
    cat: 'langka',
    weight: 3,
    cooldown: 200,
    world: { minTenants: 2 },
    subject: { tenant: { minReliability: 50 } },
    text: '{bu}, tadi {name} nemu dompet tebal di depan gerbang. Isinya KTP, kartu ATM, dan uang Rp2 juta. {name} bingung mau diapain.',
    choices: [
      {
        label: 'Kembalikan lewat alamat di KTP, ajak {name} ikut',
        outcomes: [
          { w: 3, result: 'Pemiliknya terharu dan memberi uang terima kasih ke {name}. Kost dipuji seantero RT.', fx: [{ t: 'tenantCash', to: 'subject', v: 200_000 }, { t: 'rep', v: 2 }, { t: 'bond', to: 'subject', v: 6, kind: 'kejujuran_dompet' }] },
          { w: 1, result: 'Alamat di KTP sudah nggak berlaku. Butuh waktu lama sampai akhirnya ketemu pemiliknya.', fx: [{ t: 'rep', v: 1 }, { t: 'stress', to: 'subject', v: 3 }] },
        ],
      },
      {
        label: 'Titip ke Pak RT untuk diumumkan',
        outcomes: [{ result: 'Pak RT mengumumkan lewat toa musala. Besok pemiliknya datang menjemput dan mengucap terima kasih.', fx: [{ t: 'rep', v: 1 }, { t: 'sat', to: 'subject', v: 2 }] }],
      },
      {
        label: 'Bilang ambil saja uangnya, KTP dibuang',
        outcomes: [{ result: '{name} ragu dan memutuskan tetap mengembalikan diam-diam. Kamu dianggap agak kurang bermoral.', fx: [{ t: 'bond', to: 'subject', v: -5, kind: 'saran_tidak_jujur' }, { t: 'rep', v: -1 }] }],
      },
    ],
    ignore: { result: 'Dompet dibiarkan di meja dan nggak ada yang urus. Entah ke mana akhirnya.', fx: [{ t: 'bond', to: 'subject', v: -3, kind: 'dompet_dicuekin' }] },
  },
]);
