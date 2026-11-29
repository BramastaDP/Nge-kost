import { defineEvents } from '../../engine/events/define';

export default defineEvents([
  // =========================================================================
  // PERBAIKAN (10 acak + 2 lanjutan)
  // =========================================================================
  {
    id: 'ha_engsel_gerbang_seret',
    cat: 'perbaikan',
    weight: 4,
    world: { minTenants: 1 },
    from: 'system',
    text: '{bu}, engsel gerbang depan {kost} mulai berkarat dan bunyi berderit keras tiap kali dibuka pagi atau malam.',
    choices: [
      {
        label: 'Panggil tukang las untuk bersihkan dan beri pelumas',
        cost: 120_000,
        outcomes: [{ result: 'Gerbang kembali mulus dan senyap saat dibuka tutup.', fx: [{ t: 'room', to: 'all', field: 'condition', v: 2 }, { t: 'sat', to: 'all', v: 2 }] }],
      },
      {
        label: 'Oleskan oli bekas seadanya dulu',
        outcomes: [{ result: 'Bunyi agak berkurang meski sesekali masih terasa seret.', fx: [{ t: 'sat', to: 'all', v: 1 }, { t: 'chain', id: 'ha_engsel_gerbang_lanjut', days: 12 }] }],
      },
    ],
    ignore: { result: 'Engsel makin seret sampai penghuni harus mengangkat gerbang saat mengunci.', fx: [{ t: 'sat', to: 'all', v: -3 }, { t: 'room', to: 'all', field: 'condition', v: -2 }] },
  },
  {
    id: 'ha_engsel_gerbang_lanjut',
    cat: 'perbaikan',
    weight: 1,
    chain: true,
    from: 'system',
    text: 'Gerbang depan {kost} akhirnya macet total di rel bawah dan susah digeser keluar masuk motor.',
    choices: [
      {
        label: 'Ganti roda rel gerbang sekalian biar awet',
        cost: 250_000,
        outcomes: [{ result: 'Roda rel baru terpasang kuat. Motor keluar masuk tanpa hambatan.', fx: [{ t: 'sat', to: 'all', v: 3 }, { t: 'room', to: 'all', field: 'condition', v: 3 }] }],
      },
      {
        label: 'Paksa betulkan dengan palu bersama warga',
        outcomes: [{ result: 'Gerbang bisa bergerak lagi meski agak miring sedikit.', fx: [{ t: 'sat', to: 'all', v: -1 }] }],
      },
    ],
    ignore: { result: 'Gerbang dibiarkan terbuka separuh karena tak bisa ditutup rapat.', fx: [{ t: 'rep', v: -2 }, { t: 'sat', to: 'all', v: -4 }] },
  },
  {
    id: 'ha_keran_teras_netes',
    cat: 'perbaikan',
    weight: 4,
    world: { minTenants: 1 },
    from: 'system',
    text: '{bu}, keran cuci tangan di teras {kost} menetes terus dari kemarin malam. Kalau dibiarkan, tagihan PDAM bisa bengkak.',
    choices: [
      {
        label: 'Beli keran kuningan baru dan ganti langsung',
        cost: 85_000,
        outcomes: [{ result: 'Keran baru terpasang rapat, tak ada lagi air terbuang.', fx: [{ t: 'room', to: 'all', field: 'condition', v: 2 }, { t: 'sat', to: 'all', v: 2 }] }],
      },
      {
        label: 'Lilit drat pakai seal tape seadanya',
        outcomes: [
          { w: 2, result: 'Tetesan berhenti sementara.', fx: [{ t: 'room', to: 'all', field: 'condition', v: 1 }] },
          { w: 1, result: 'Masih merembes pelan dan membasahi lantai teras.', fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: -2 }] },
        ],
      },
    ],
    ignore: { result: 'Air terus menetes sepanjang minggu dan lantai teras jadi licin berlumut.', fx: [{ t: 'money', v: -60_000 }, { t: 'room', to: 'all', field: 'cleanliness', v: -4 }] },
  },
  {
    id: 'ha_lampu_lorong_kedip',
    cat: 'perbaikan',
    weight: 4,
    world: { minTenants: 1 },
    subject: { tenant: true },
    text: '{bu}, lampu lorong lantai dua depan {room} berkedip-kedip seperti film horor kata {name}. Penghuni agak risi keluar kamar malam.',
    choices: [
      {
        label: 'Ganti dengan lampu LED terang dan cek sakelarnya',
        cost: 75_000,
        outcomes: [{ result: 'Lorong kembali terang benderang dan nyaman dilewati malam hari.', fx: [{ t: 'sat', to: 'all', v: 3 }, { t: 'bond', to: 'subject', v: 3, kind: 'ganti_lampu' }] }],
      },
      {
        label: 'Coba kencangkan fitting lampunya dulu',
        outcomes: [{ result: 'Kedipan sempat berhenti, meski cahayanya agak redup.', fx: [{ t: 'sat', to: 'subject', v: 1 }] }],
      },
    ],
    ignore: { result: 'Lampu akhirnya mati total dan lorong lantai dua gelap gulita.', fx: [{ t: 'sat', to: 'all', v: -4 }, { t: 'stress', to: 'subject', v: 3 }] },
  },
  {
    id: 'ha_talang_mampet_daun',
    cat: 'perbaikan',
    weight: 4,
    world: { minDay: 15 },
    from: 'system',
    text: 'Talang air di atas teras {kost} penuh daun kering dan mulai meluap ke dinding setiap disiram atau hujan turun.',
    choices: [
      {
        label: 'Panggil orang bersih-bersih untuk kuras talang atap',
        cost: 130_000,
        outcomes: [{ result: 'Talang bersih tuntas dan dinding tak lagi lembap.', fx: [{ t: 'room', to: 'all', field: 'condition', v: 3 }, { t: 'room', to: 'all', field: 'cleanliness', v: 3 }] }],
      },
      {
        label: 'Sodok pakai galah panjang dari bawah',
        outcomes: [{ result: 'Sebagian daun jatuh ke teras, aliran talang agak membaik.', fx: [{ t: 'room', to: 'all', field: 'condition', v: 1 }] }],
      },
    ],
    ignore: { result: 'Air meluap merembes ke plafon teras dan meninggalkan bercak kuning.', fx: [{ t: 'room', to: 'all', field: 'condition', v: -4 }] },
  },
  {
    id: 'ha_kunci_kamar_nyangkut',
    cat: 'perbaikan',
    weight: 4,
    subject: { tenant: true },
    text: '{bu}, kunci pintu {room} nyangkut dan hampir patah di dalam! {name} buru-buru mau berangkat tapi pintu belum bisa dikunci.',
    choices: [
      {
        label: 'Panggil tukang kunci ganti silinder kunci baru',
        cost: 160_000,
        outcomes: [{ result: 'Kunci baru mulus sekali putar. {name} berangkat dengan tenang.', fx: [{ t: 'room', to: 'subject', field: 'condition', v: 5 }, { t: 'bond', to: 'subject', v: 5, kind: 'ganti_kunci' }] }],
      },
      {
        label: 'Semprot pelumas dan beri gembok cadangan sementara',
        cost: 40_000,
        outcomes: [{ result: 'Pintu bisa dikunci dengan gembok luar untuk sementara.', fx: [{ t: 'sat', to: 'subject', v: -1 }, { t: 'promise', days: 7 }] }],
      },
    ],
    ignore: { result: '{name} terpaksa membiarkan kamar tidak terkunci rapat dan cemas seharian.', fx: [{ t: 'stress', to: 'subject', v: 6 }, { t: 'sat', to: 'subject', v: -5 }] },
  },
  {
    id: 'ha_saluran_jemuran_bocor',
    cat: 'perbaikan',
    weight: 4,
    subject: { tenant: true },
    text: '{bu}, pipa pembuangan dari mesin cuci atau bak cuci di belakang merembes ke jalan setapak dekat {room}. {name} hampir terpeleset.',
    choices: [
      {
        label: 'Panggil tukang tambal sambungan pipa dengan lem PVC',
        cost: 140_000,
        outcomes: [{ result: 'Sambungan pipa kering dan jalan setapak kembali aman.', fx: [{ t: 'room', to: 'all', field: 'condition', v: 2 }, { t: 'sat', to: 'all', v: 3 }] }],
      },
      {
        label: 'Letakkan keset karet tebal sambil tunggu tukang akhir pekan',
        cost: 55_000,
        outcomes: [{ result: 'Tak ada yang terpeleset meski rembesan masih perlu dibereskan.', fx: [{ t: 'sat', to: 'subject', v: 1 }, { t: 'promise', days: 7 }] }],
      },
    ],
    ignore: { result: 'Genangan air sabun bikin lumut tumbuh di jalan setapak.', fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: -5 }, { t: 'sat', to: 'all', v: -3 }] },
  },
  {
    id: 'ha_cat_koridor_mengelupas',
    cat: 'perbaikan',
    weight: 3,
    world: { roomCondBelow: 75 },
    from: 'system',
    text: 'Cat tembok di koridor utama {kost} mulai mengelupas terkena gesekan tas dan setang sepeda penghuni.',
    choices: [
      {
        label: 'Cat ulang bagian bawah dengan cat tembok tahan kotor',
        cost: 350_000,
        outcomes: [{ result: 'Koridor tampak segar kembali dan lebih mudah dilap.', fx: [{ t: 'room', to: 'all', field: 'condition', v: 6 }, { t: 'rep', v: 2 }] }],
      },
      {
        label: 'Tempel pelindung sudut karet saja biar tak makin parah',
        cost: 95_000,
        outcomes: [{ result: 'Gesekan berkurang dan tampilan cukup rapi.', fx: [{ t: 'room', to: 'all', field: 'condition', v: 2 }] }],
      },
    ],
    ignore: { result: 'Tembok makin belang dan meninggalkan kesan kurang terawat bagi tamu.', fx: [{ t: 'rep', v: -1 }, { t: 'room', to: 'all', field: 'condition', v: -2 }] },
  },
  {
    id: 'ha_tandon_kotor_berpasir',
    cat: 'perbaikan',
    weight: 4,
    world: { minTenants: 2 },
    subject: { tenant: true },
    text: '{bu}, air keran di {room} keluar agak keruh dan berpasir pagi ini. Sepertinya tandon atas sudah waktunya dikuras.',
    choices: [
      {
        label: 'Sewa jasa kuras tandon profesional sekalian cek filter',
        cost: 220_000,
        outcomes: [{ result: 'Tandon bersih mengilap dan air kembali jernih untuk semua kamar.', fx: [{ t: 'sat', to: 'all', v: 5 }, { t: 'room', to: 'all', field: 'condition', v: 3 }] }],
      },
      {
        label: 'Pasang saringan kain di keran dan kuras akhir bulan',
        outcomes: [{ result: 'Air agak lebih jernih meski alirannya melambat sedikit.', fx: [{ t: 'sat', to: 'subject', v: -1 }, { t: 'chain', id: 'ha_tandon_lanjut', days: 10 }] }],
      },
    ],
    ignore: { result: 'Endapan lumpur masuk ke bak mandi kamar dan bikin penghuni kesal.', fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: -7 }, { t: 'sat', to: 'all', v: -4 }] },
  },
  {
    id: 'ha_tandon_lanjut',
    cat: 'perbaikan',
    weight: 1,
    chain: true,
    subject: { tenant: true },
    text: '{bu}, saringan keran di {room} sudah penuh lumpur halus dari tandon. {name} minta tandonnya benar-benar dikuras hari ini.',
    choices: [
      {
        label: 'Kuras tandon tuntas sekarang juga',
        cost: 200_000,
        outcomes: [{ result: 'Air kembali jernih dan {name} lega bisa mencuci baju putih lagi.', fx: [{ t: 'sat', to: 'all', v: 4 }, { t: 'room', to: 'all', field: 'cleanliness', v: 4 }] }],
      },
      {
        label: 'Beri diskon air galon sementara ke {name}',
        cost: 60_000,
        outcomes: [{ result: '{name} agak terbantu tapi tetap berharap tandon segera dikuras.', fx: [{ t: 'sat', to: 'subject', v: -2 }] }],
      },
    ],
    ignore: { result: 'Beberapa penghuni terpaksa mandi memakai air galon karena air keran keruh.', fx: [{ t: 'sat', to: 'all', v: -5 }, { t: 'stress', to: 'all', v: 3 }] },
  },
  {
    id: 'ha_sakelar_longgar_percik',
    cat: 'perbaikan',
    weight: 4,
    subject: { tenant: true, room: { occupied: true } },
    text: '{bu}, sakelar lampu di {room} agak longgar dan sempat keluar bunyi kecil saat ditekan {name}.',
    choices: [
      {
        label: 'Panggil tukang listrik ganti sakelar baru yang berstandar SNI',
        cost: 110_000,
        outcomes: [{ result: 'Sakelar diganti aman, {name} tidak lagi khawatir soal listrik.', fx: [{ t: 'room', to: 'subject', field: 'condition', v: 5 }, { t: 'bond', to: 'subject', v: 4, kind: 'sakelar_aman' }] }],
      },
      {
        label: 'Matikan MCB sebentar dan kencangkan sekrupnya',
        outcomes: [{ result: 'Sakelar kembali rapat, meski model lamanya agak keras ditekan.', fx: [{ t: 'room', to: 'subject', field: 'condition', v: 2 }] }],
      },
    ],
    ignore: { result: 'Sakelar mati total dan kamar harus memakai lampu meja colokan.', fx: [{ t: 'room', to: 'subject', field: 'condition', v: -5 }, { t: 'sat', to: 'subject', v: -4 }] },
  },
  {
    id: 'ha_pintu_kamar_mandi_rapuh',
    cat: 'perbaikan',
    weight: 4,
    subject: { tenant: true },
    text: '{bu}, bagian bawah pintu kamar mandi di dekat {room} mulai keropos kena cipratan air setiap hari.',
    choices: [
      {
        label: 'Ganti dengan pintu PVC tahan air',
        cost: 380_000,
        outcomes: [{ result: 'Pintu PVC rapi, ringan, dan bebas lapuk.', fx: [{ t: 'room', to: 'subject', field: 'condition', v: 8 }, { t: 'sat', to: 'all', v: 3 }] }],
      },
      {
        label: 'Tambal dengan pelat aluminium tipis di bagian bawah',
        cost: 90_000,
        outcomes: [{ result: 'Bagian bawah terlindungi cukup baik untuk beberapa bulan ke depan.', fx: [{ t: 'room', to: 'subject', field: 'condition', v: 3 }] }],
      },
    ],
    ignore: { result: 'Pintu makin susah ditutup rapat karena engsel bawah ikut miring.', fx: [{ t: 'room', to: 'subject', field: 'condition', v: -4 }, { t: 'sat', to: 'subject', v: -3 }] },
  },

  // =========================================================================
  // ALAM (7 acak + 1 lanjutan)
  // =========================================================================
  {
    id: 'ha_angin_kencang_jemuran',
    cat: 'alam',
    weight: 4,
    world: { minTenants: 1 },
    subject: { tenant: true },
    text: 'Angin sore bertiup kencang sekali! Jemuran baju milik {name} dan penghuni lain beterbangan dari tali di halaman.',
    choices: [
      {
        label: 'Segera bantu punguti dan pasang penjepit baju tambahan',
        cost: 40_000,
        outcomes: [{ result: 'Semua pakaian selamat sebelum kotor ke tanah. Anak kost berterima kasih.', fx: [{ t: 'sat', to: 'all', v: 4 }, { t: 'bond', to: 'subject', v: 4, kind: 'selamat_jemuran' }] }],
      },
      {
        label: 'Teriak mengingatkan penghuni dari teras bawah',
        outcomes: [{ result: 'Beberapa penghuni keluar cepat memunguti baju masing-masing.', fx: [{ t: 'sat', to: 'all', v: 1 }] }],
      },
    ],
    ignore: { result: 'Sebagian pakaian jatuh ke tanah becek dan harus dicuci ulang.', fx: [{ t: 'sat', to: 'all', v: -3 }, { t: 'stress', to: 'subject', v: 3 }] },
  },
  {
    id: 'ha_nyamuk_musim_hujan',
    cat: 'alam',
    weight: 5,
    world: { season: 'hujan', minTenants: 2 },
    subject: { tenant: true },
    text: '{bu}, nyamuk makin banyak di {kost} sejak hujan tiap sore. {name} dan penghuni lain khawatir demam berdarah.',
    choices: [
      {
        label: 'Ikut fogging bersama RT dan bagikan bubuk abate ke bak mandi',
        cost: 160_000,
        outcomes: [{ result: 'Nyamuk berkurang drastis dan warga memuji kepedulian {kost}.', fx: [{ t: 'rep', v: 2 }, { t: 'sat', to: 'all', v: 5 }] }],
      },
      {
        label: 'Beli obat nyamuk semprot untuk koridor dan teras',
        cost: 65_000,
        outcomes: [{ result: 'Teras cukup nyaman di sore hari meski di luar masih ada nyamuk.', fx: [{ t: 'sat', to: 'all', v: 2 }] }],
      },
    ],
    ignore: { result: 'Banyak penghuni terganggu tidurnya oleh dengung nyamuk semalaman.', fx: [{ t: 'stress', to: 'all', v: 4 }, { t: 'sick', to: 'subject', days: 3 }] },
  },
  {
    id: 'ha_hujan_deras_rembes',
    cat: 'alam',
    weight: 4,
    world: { season: 'hujan', minTenants: 1 },
    subject: { tenant: true },
    text: '{bu}, hujan deras disertai angin malam ini bikin air tampias masuk lewat celah jendela {room}. Kasur {name} hampir basah!',
    choices: [
      {
        label: 'Pasang karet penahan tampias dan berikan lap pel ekstra',
        cost: 95_000,
        outcomes: [{ result: 'Celah jendela tertutup rapat, {name} bisa tidur tenang lagi.', fx: [{ t: 'room', to: 'subject', field: 'condition', v: 4 }, { t: 'sat', to: 'subject', v: 4 }] }],
      },
      {
        label: 'Geser kasur {name} menjauh dari jendela malam ini',
        outcomes: [{ result: 'Kasur selamat, tinggal mengelap genangan kecil dekat kusen.', fx: [{ t: 'room', to: 'subject', field: 'cleanliness', v: -2 }, { t: 'promise', days: 7 }] }],
      },
    ],
    ignore: { result: 'Air menggenang di lantai {room} sampai pagi dan bikin lembap.', fx: [{ t: 'room', to: 'subject', field: 'cleanliness', v: -8 }, { t: 'sat', to: 'subject', v: -5 }] },
  },
  {
    id: 'ha_kemarau_debu_jalanan',
    cat: 'alam',
    weight: 4,
    world: { season: 'kemarau', minTenants: 1 },
    from: 'system',
    text: 'Musim kemarau panjang bikin debu dari jalan depan mudah sekali masuk ke teras dan lantai kamar depan {kost}.',
    choices: [
      {
        label: 'Siram halaman pagi-sore dan tambah keset serap debu',
        cost: 80_000,
        outcomes: [{ result: 'Teras tetap sejuk dan debu tak banyak terbawa ke dalam.', fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: 4 }, { t: 'sat', to: 'all', v: 3 }] }],
      },
      {
        label: 'Tutup tirai bambu depan di siang hari',
        outcomes: [{ result: 'Debu tertahan lumayan baik, teras juga lebih teduh.', fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: 2 }] }],
      },
    ],
    ignore: { result: 'Lantai kamar cepat berpasir dan penghuni harus menyapu berkali-kali.', fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: -5 }] },
  },
  {
    id: 'ha_listrik_drop_senja',
    cat: 'alam',
    weight: 4,
    world: { minTenants: 2 },
    from: 'system',
    text: 'Tegangan listrik komplek turun drastis jam 6 sore saat semua AC dan pompa air menyala. Lampu di {kost} meredup.',
    choices: [
      {
        label: 'Matikan pompa air sebentar dan imbau hemat beban puncak',
        outcomes: [{ result: 'Tegangan stabil kembali dalam setengah jam tanpa MCB turun.', fx: [{ t: 'sat', to: 'all', v: 2 }] }],
      },
      {
        label: 'Panggil teknisi cek pembagian daya per lantai',
        cost: 180_000,
        outcomes: [{ result: 'Pembagian fase listrik dirapikan, tak lagi gampang turun.', fx: [{ t: 'room', to: 'all', field: 'condition', v: 3 }, { t: 'sat', to: 'all', v: 3 }] }],
      },
    ],
    ignore: { result: 'MCB utama jeglek tengah makan malam dan seluruh kost gelap 20 menit.', fx: [{ t: 'sat', to: 'all', v: -4 }, { t: 'stress', to: 'all', v: 3 }] },
  },
  {
    id: 'ha_semut_gula_dapur',
    cat: 'alam',
    weight: 4,
    world: { minTenants: 1 },
    from: 'system',
    text: 'Gerombolan semut merah menyerbu rak bumbu dan meja makan bersama setelah ada sisa sirup tumpah semalam.',
    choices: [
      {
        label: 'Bersihkan tuntas dan pasang kapur serta wadah tertutup',
        cost: 55_000,
        outcomes: [{ result: 'Meja makan kinclong kembali dan semut hilang tanpa sisa.', fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: 5 }, { t: 'sat', to: 'all', v: 2 }] }],
      },
      {
        label: 'Lap meja pakai air sabun dan ingatkan tutup toples',
        outcomes: [{ result: 'Semut berkurang banyak meski beberapa masih muncul di sudut.', fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: 2 }] }],
      },
    ],
    ignore: { result: 'Semut makin ramai sampai penghuni takut menaruh makanan di meja.', fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: -6 }, { t: 'sat', to: 'all', v: -3 }] },
  },
  {
    id: 'ha_pohon_tetangga_ranting',
    cat: 'alam',
    weight: 3,
    world: { minTenants: 1 },
    from: 'Bu Sri (tetangga)',
    text: 'Permisi {bu}, dahan pohon mangga di perbatasan halaman sudah menjulur dekat kabel listrik dan atap {kost}. Mau dirapikan bareng?',
    choices: [
      {
        label: 'Patungan tukang pangkas dahan demi keamanan kabel',
        cost: 150_000,
        outcomes: [{ result: 'Dahan rapi, atap aman dari daun gugur, dan Bu Sri sangat senang.', fx: [{ t: 'rep', v: 2 }, { t: 'room', to: 'all', field: 'condition', v: 2 }, { t: 'chain', id: 'ha_pohon_mangga_lanjut', days: 14 }] }],
      },
      {
        label: 'Bantu potong ranting kecil yang dekat atap saja',
        outcomes: [{ result: 'Kabel listrik cukup aman dan hubungan bertetangga tetap baik.', fx: [{ t: 'rep', v: 1 }] }],
      },
    ],
    ignore: { result: 'Daun mangga terus menumpuk di talang dan ranting menggesek seng saat angin.', fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: -3 }, { t: 'rep', v: -1 }] },
  },
  {
    id: 'ha_pohon_mangga_lanjut',
    cat: 'alam',
    weight: 1,
    chain: true,
    from: 'Bu Sri (tetangga)',
    text: '{bu}, pohon mangga yang dipangkas kemarin berbuah lebat! Saya kirim sekantong mangga muda buat anak-anak {kost}.',
    choices: [
      {
        label: 'Bikin rujak bareng anak kost sore ini',
        cost: 45_000,
        outcomes: [{ result: 'Semua lahap makan rujak di teras. Suasana kost makin ceria.', fx: [{ t: 'sat', to: 'all', v: 5 }, { t: 'bond', to: 'all', v: 4, kind: 'rujak_mangga' }] }],
      },
      {
        label: 'Bagikan rata ke tiap kamar dengan ucapan terima kasih ke Bu Sri',
        outcomes: [{ result: 'Anak kost senang dapat buah segar gratis dan Bu Sri merasa dihargai.', fx: [{ t: 'sat', to: 'all', v: 3 }, { t: 'rep', v: 1 }] }],
      },
    ],
    ignore: { result: 'Mangga dibiarkan di meja depan sampai sebagian mulai terlalu matang.', fx: [{ t: 'sat', to: 'all', v: 1 }] },
  },

  // =========================================================================
  // KEAMANAN (6 acak + 1 lanjutan)
  // =========================================================================
  {
    id: 'ha_paket_kurir_nyasar',
    cat: 'keamanan',
    weight: 4,
    world: { minTenants: 2 },
    subject: { tenant: true },
    text: '{bu}, ada orang tak dikenal mengaku kurir mencari {name} sambil mengintip deretan motor di teras tanpa membawa paket jelas.',
    choices: [
      {
        label: 'Temui di depan gerbang dan minta tunggu di luar sambil panggil {name}',
        outcomes: [{ result: 'Orang itu buru-buru pergi saat ditanya resinya. Anak kost merasa aman.', fx: [{ t: 'rep', v: 2 }, { t: 'sat', to: 'all', v: 4 }] }],
      },
      {
        label: 'Pasang papan titik taruh paket di dekat gerbang saja',
        cost: 80_000,
        outcomes: [{ result: 'Kurir resmi maupun orang luar tak perlu lagi masuk ke area parkiran.', fx: [{ t: 'sat', to: 'all', v: 3 }, { t: 'stress', to: 'all', v: -2 }] }],
      },
    ],
    ignore: { result: 'Orang itu sempat mondar-mandir di parkiran sebelum pergi, bikin penghuni was-was.', fx: [{ t: 'stress', to: 'all', v: 4 }, { t: 'sat', to: 'all', v: -2 }] },
  },
  {
    id: 'ha_kunci_gerbang_lupa',
    cat: 'keamanan',
    weight: 4,
    world: { minTenants: 2 },
    subject: { tenant: true },
    text: 'Pagi tadi gerbang {kost} ditemukan tidak digembok sama sekali! Sepertinya {name} yang terakhir pulang lupa mengunci.',
    choices: [
      {
        label: 'Ingatkan baik-baik dan pasang stiker pengingat di gerbang',
        cost: 25_000,
        outcomes: [{ result: '{name} minta maaf dan anak kost lebih rajin mengecek gembok malam.', fx: [{ t: 'sat', to: 'all', v: 2 }, { t: 'rep', v: 1 }] }],
      },
      {
        label: 'Ganti gembok model otomatis klik biar lebih praktis dikunci',
        cost: 120_000,
        outcomes: [{ result: 'Sekarang mengunci gerbang cukup ditekan tanpa repot memutar anak kunci.', fx: [{ t: 'sat', to: 'all', v: 4 }] }],
      },
    ],
    ignore: { result: 'Penghuni saling tuduh siapa yang lupa mengunci gerbang semalam.', fx: [{ t: 'stress', to: 'all', v: 3 }, { t: 'sat', to: 'all', v: -3 }] },
  },
  {
    id: 'ha_helm_tertukar_hilang',
    cat: 'keamanan',
    weight: 4,
    world: { minTenants: 2 },
    subject: { tenant: true },
    text: '{bu}, helm full-face milik {name} yang ditaruh di spion motor semalam hilang dari parkiran!',
    choices: [
      {
        label: 'Pasang rak helm di dalam teras dan ingatkan selalu bawa masuk',
        cost: 140_000,
        outcomes: [{ result: '{name} masih sedih tapi menghargai langkah cepat {bu} amankan parkiran.', fx: [{ t: 'sat', to: 'all', v: 3 }, { t: 'bond', to: 'subject', v: 4, kind: 'rak_helm' }] }],
      },
      {
        label: 'Bantu patungan beli helm standar buat {name} berangkat kerja',
        cost: 180_000,
        outcomes: [{ result: '{name} terharu sekali dengan kebaikan {bu}.', fx: [{ t: 'bond', to: 'subject', v: 8, kind: 'bantu_helm' }, { t: 'sat', to: 'subject', v: 4 }] }],
      },
    ],
    ignore: { result: '{name} kesal dan penghuni lain ikut memindahkan barang mereka ke dalam kamar.', fx: [{ t: 'sat', to: 'subject', v: -6 }, { t: 'stress', to: 'all', v: 4 }] },
  },
  {
    id: 'ha_lampu_teras_mati_gelap',
    cat: 'keamanan',
    weight: 4,
    world: { minTenants: 1 },
    from: 'system',
    text: 'Lampu sorot halaman depan {kost} mati malam ini. Area parkir motor jadi gelap dan susah terlihat dari dalam.',
    choices: [
      {
        label: 'Pasang lampu sensor gerak otomatis yang terang',
        cost: 175_000,
        outcomes: [{ result: 'Setiap ada langkah di halaman, lampu langsung menyala terang.', fx: [{ t: 'sat', to: 'all', v: 4 }, { t: 'rep', v: 1 }] }],
      },
      {
        label: 'Ganti bohlam biasa dulu dari stok rumah',
        cost: 40_000,
        outcomes: [{ result: 'Halaman kembali terang seperti semula.', fx: [{ t: 'sat', to: 'all', v: 2 }] }],
      },
    ],
    ignore: { result: 'Parkiran gelap selama beberapa malam dan bikin penghuni ragu pulang malam.', fx: [{ t: 'stress', to: 'all', v: 4 }, { t: 'sat', to: 'all', v: -3 }] },
  },
  {
    id: 'ha_orang_asing_tanya_kamar',
    cat: 'keamanan',
    weight: 4,
    world: { minTenants: 2 },
    from: 'Pak RT',
    text: 'Malam {bu}, tadi ada dua orang asing mondar-mandir di ujung gang mengaku cari alamat teman di {kost}, tapi gerak-geriknya mencurigakan.',
    choices: [
      {
        label: 'Ikut ronda sebentar dan cek gerbang serta jendela depan',
        cost: 50_000,
        outcomes: [{ result: 'Lingkungan aman terkendali, Pak RT mengapresiasi kesigapan {bu}.', fx: [{ t: 'rep', v: 2 }, { t: 'sat', to: 'all', v: 3 }, { t: 'chain', id: 'ha_ronda_apresiasi', days: 10 }] }],
      },
      {
        label: 'Kunci gerbang lebih awal dan beri tahu grup penghuni',
        outcomes: [{ result: 'Penghuni waspada dan semuanya berada di kamar dengan aman.', fx: [{ t: 'sat', to: 'all', v: 2 }] }],
      },
    ],
    ignore: { result: 'Kabar orang mencurigakan beredar di grup warga dan bikin anak kost cemas.', fx: [{ t: 'stress', to: 'all', v: 5 }] },
  },
  {
    id: 'ha_ronda_apresiasi',
    cat: 'keamanan',
    weight: 1,
    chain: true,
    from: 'Pak RT',
    text: '{bu}, warga berterima kasih kemarin ikut bantu awasi gang. Pengurus RT mau menyumbang satu cermin cembung di tikungan depan {kost}.',
    choices: [
      {
        label: 'Bantu pasang cermin dan suguhkan kopi untuk petugas ronda',
        cost: 65_000,
        outcomes: [{ result: 'Tikungan gang kini lebih aman bagi motor keluar masuk {kost}.', fx: [{ t: 'rep', v: 3 }, { t: 'sat', to: 'all', v: 3 }] }],
      },
      {
        label: 'Izinkan pasang tiang cermin di pagar sudut {kost}',
        outcomes: [{ result: 'Pemasangan lancar dan jarak pandang keluar gang jadi luas.', fx: [{ t: 'rep', v: 2 }, { t: 'sat', to: 'all', v: 2 }] }],
      },
    ],
    ignore: { result: 'Cermin cembung akhirnya dipasang di tiang agak jauh dari tikungan.', fx: [{ t: 'rep', v: 1 }] },
  },
  {
    id: 'ha_bau_gas_dapur_luar',
    cat: 'keamanan',
    weight: 4,
    world: { minTenants: 1 },
    subject: { tenant: true },
    text: '{bu}! {name} mencium bau gas elpiji agak menyengat dari dekat meja kompor umum.',
    choices: [
      {
        label: 'Buka semua ventilasi, lepas regulator, dan ganti karet seal baru',
        cost: 60_000,
        outcomes: [{ result: 'Kebocoran kecil di seal regulator langsung teratasi dengan aman.', fx: [{ t: 'sat', to: 'all', v: 4 }, { t: 'bond', to: 'subject', v: 5, kind: 'cek_gas' }] }],
      },
      {
        label: 'Panggil tukang antar galon-gas untuk periksa selang sekalian',
        cost: 120_000,
        outcomes: [{ result: 'Selang dan regulator diganti baru, dapur kembali aman dipakai.', fx: [{ t: 'room', to: 'all', field: 'condition', v: 3 }, { t: 'sat', to: 'all', v: 5 }] }],
      },
    ],
    ignore: { result: 'Bau gas baru hilang setelah tabung dikosongkan dan kompor tak dipakai dua hari.', fx: [{ t: 'stress', to: 'all', v: 7 }, { t: 'sat', to: 'all', v: -5 }] },
  },

  // =========================================================================
  // EKONOMI (6 acak + 1 lanjutan)
  // =========================================================================
  {
    id: 'ha_promo_internet_fiber',
    cat: 'ekonomi',
    weight: 4,
    world: { minDay: 20 },
    from: 'system',
    text: 'Sales provider internet datang menawarkan peningkatan kecepatan Wi-Fi {kost} dengan diskon pemasangan awal.',
    choices: [
      {
        label: 'Ambil paket lebih kencang buat tarik peminat kerja online',
        cost: 280_000,
        outcomes: [{ result: 'Wi-Fi {kost} makin ngebut! Penghuni yang kerja dan kuliah online senang.', fx: [{ t: 'sat', to: 'all', v: 4 }, { t: 'flag', key: 'promo', days: 21 }] }],
      },
      {
        label: 'Minta cek router lama saja biar sinyal merata tanpa naik paket',
        outcomes: [{ result: 'Router dipindahkan ke tengah lorong, sinyal lantai atas membaik.', fx: [{ t: 'sat', to: 'all', v: 2 }] }],
      },
    ],
    ignore: { result: 'Sales pulang, kecepatan Wi-Fi tetap seperti biasa.', fx: [{ t: 'sat', to: 'all', v: -1 }] },
  },
  {
    id: 'ha_iuran_sampah_naik',
    cat: 'ekonomi',
    weight: 4,
    world: { minDay: 30 },
    from: 'Pak RT',
    text: 'Selamat pagi {bu}. Karena harga solar dan biaya TPA naik, iuran angkut sampah RT bulan ini minta tambahan sementara.',
    choices: [
      {
        label: 'Bayar penuh sesuai kesepakatan warga',
        cost: 100_000,
        outcomes: [{ result: 'Pengangkutan sampah tetap rutin tiap dua hari dan warga rukun.', fx: [{ t: 'rep', v: 2 }, { t: 'room', to: 'all', field: 'cleanliness', v: 3 }] }],
      },
      {
        label: 'Usulkan pemilahan botol plastik agar mengurangi biaya angkut',
        cost: 40_000,
        outcomes: [{ result: 'Botol plastik dikumpulkan di karung terpisah dan laku dijual ke pengepul.', fx: [{ t: 'money', v: 60_000 }, { t: 'rep', v: 1 }] }],
      },
    ],
    ignore: { result: 'Gerobak sampah sempat melewatkan {kost} dua hari sampai iuran disusulkan.', fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: -5 }, { t: 'rep', v: -2 }] },
  },
  {
    id: 'ha_diskon_cat_toko_bangunan',
    cat: 'ekonomi',
    weight: 4,
    world: { minCash: 500_000 },
    from: 'system',
    text: 'Toko bangunan langganan di jalan besar lagi cuci gudang cat tembok dan perlengkapan kamar mandi dengan diskon 40%.',
    choices: [
      {
        label: 'Borong cat dan keran cadangan untuk stok perawatan',
        cost: 350_000,
        outcomes: [{ result: 'Beberapa bagian kost langsung dirapikan dengan bahan baru.', fx: [{ t: 'room', to: 'all', field: 'condition', v: 7 }, { t: 'sat', to: 'all', v: 2 }] }],
      },
      {
        label: 'Beli secukupnya untuk tambal dinding lorong',
        cost: 120_000,
        outcomes: [{ result: 'Bagian dinding yang lecet kembali rapi dengan biaya hemat.', fx: [{ t: 'room', to: 'all', field: 'condition', v: 3 }] }],
      },
    ],
    ignore: { result: 'Promo berakhir akhir pekan tanpa sempat ke toko bangunan.', fx: [{ t: 'room', to: 'all', field: 'condition', v: -1 }] },
  },
  {
    id: 'ha_penawaran_loker_paket',
    cat: 'ekonomi',
    weight: 4,
    world: { minTenants: 2, minDay: 45 },
    from: 'system',
    text: 'Perusahaan kurir menawarkan pemasangan rak loker paket kecil di teras depan {kost} dengan komisi sewa tempat per bulan.',
    choices: [
      {
        label: 'Terima kerja sama di sudut pagar depan',
        outcomes: [{ result: 'Kurir tak lagi bingung titip paket, dan {kost} dapat pemasukan tambahan.', fx: [{ t: 'money', v: 250_000 }, { t: 'sat', to: 'all', v: 2 }, { t: 'chain', id: 'ha_loker_paket_lanjut', days: 18 }] }],
      },
      {
        label: 'Tolak halus, halaman depan lebih nyaman untuk parkir motor',
        outcomes: [{ result: 'Parkiran tetap lega dan penghuni puas dengan ruang gerak motor.', fx: [{ t: 'sat', to: 'all', v: 2 }] }],
      },
    ],
    ignore: { result: 'Penawaran lewat begitu saja dan pihak kurir memasangnya di gang sebelah.', fx: [{ t: 'rep', v: -1 }] },
  },
  {
    id: 'ha_loker_paket_lanjut',
    cat: 'ekonomi',
    weight: 1,
    chain: true,
    from: 'system',
    text: 'Loker paket di depan {kost} ramai dipakai warga sekitar. Pihak kurir mau memperpanjang dan menambah stiker penanda lokasi kost.',
    choices: [
      {
        label: 'Perpanjang kerja sama dan pasang sekalian info kamar kosong',
        outcomes: [{ result: 'Orang lewat jadi sering melihat papan nama {kost} saat ambil paket.', fx: [{ t: 'money', v: 300_000 }, { t: 'flag', key: 'promo', days: 20 }] }],
      },
      {
        label: 'Perpanjang tanpa pasang iklan tambahan agar teras tetap tenang',
        outcomes: [{ result: 'Pemasukan tambahan lancar tanpa ramai pengunjung luar.', fx: [{ t: 'money', v: 300_000 }, { t: 'sat', to: 'all', v: 2 }] }],
      },
    ],
    ignore: { result: 'Loker tetap berjalan dengan kontrak standar bulan ke bulan.', fx: [{ t: 'money', v: 150_000 }] },
  },
  {
    id: 'ha_vendor_laundry_promo',
    cat: 'ekonomi',
    weight: 4,
    world: { minTenants: 2 },
    from: 'system',
    text: 'Usaha laundry kiloan di depan gang menawarkan sistem antar-jemput khusus penghuni {kost} dengan komisi untuk pengelola.',
    choices: [
      {
        label: 'Sediakan keranjang titipan di teras dan ambil komisi kecil',
        outcomes: [{ result: 'Anak kost yang sibuk kerja terbantu sekali, {kost} dapat komisi rutin.', fx: [{ t: 'money', v: 150_000 }, { t: 'sat', to: 'all', v: 3 }] }],
      },
      {
        label: 'Izinkan taruh brosur di papan pengumuman saja tanpa komisi',
        outcomes: [{ result: 'Laundry beri tarif lebih murah ke penghuni {kost}.', fx: [{ t: 'sat', to: 'all', v: 4 }, { t: 'rep', v: 1 }] }],
      },
    ],
    ignore: { result: 'Penawaran laundry ditolak, anak kost mencuci seperti biasa.', fx: [{ t: 'sat', to: 'all', v: -1 }] },
  },
  {
    id: 'ha_tagihan_sampah_tambahan',
    cat: 'ekonomi',
    weight: 3,
    world: { minTenants: 3 },
    from: 'system',
    text: 'Banyak kardus belanja daring menumpuk di pojok teras {kost} hingga petugas sampah meminta ongkos angkut tambahan.',
    choices: [
      {
        label: 'Ikat rapi dan jual kardus bekas ke tukang rongsok keliling',
        outcomes: [{ result: 'Teras bersih lagi dan malah dapat uang jajan dari kardus bekas!', fx: [{ t: 'money', v: 75_000 }, { t: 'room', to: 'all', field: 'cleanliness', v: 4 }] }],
      },
      {
        label: 'Beri tip petugas sampah supaya langsung diangkut bersih',
        cost: 50_000,
        outcomes: [{ result: 'Pojok teras langsung lapang kembali dan petugas senang.', fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: 5 }, { t: 'rep', v: 1 }] }],
      },
    ],
    ignore: { result: 'Tumpukan kardus basah kena tampias hujan dan jadi sarang kecoak.', fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: -6 }] },
  },

  // =========================================================================
  // MUSIMAN (5 acak + 1 lanjutan)
  // =========================================================================
  {
    id: 'ha_ramadan_sahur_bangun',
    cat: 'musiman',
    weight: 5,
    world: { season: 'ramadan', minTenants: 2 },
    subject: { tenant: { religion: ['islam'] } },
    text: '{bu}, di bulan Ramadan ini {name} dan beberapa teman sempat telat bangun sahur. Mereka usul ada alarm ketok pintu pelan jam setengah empat.',
    choices: [
      {
        label: 'Bantu bangunkan lewat ketokan ramah dan sediakan teh hangat',
        cost: 60_000,
        outcomes: [{ result: 'Penghuni yang puasa sangat terbantu, suasana sahur penuh kehangatan.', fx: [{ t: 'bond', to: 'subject', v: 7, kind: 'bangun_sahur' }, { t: 'sat', to: 'all', v: 4 }] }],
      },
      {
        label: 'Pinjami jam weker meja untuk ruang tengah',
        outcomes: [{ result: 'Alarm ruang tengah membantu mereka bangun tepat waktu tanpa mengganggu yang lain.', fx: [{ t: 'sat', to: 'subject', v: 3 }] }],
      },
    ],
    ignore: { result: 'Beberapa kali {name} kesiangan sahur dan hanya sempat minum air putih.', fx: [{ t: 'sat', to: 'subject', v: -3 }, { t: 'stress', to: 'subject', v: 3 }] },
  },
  {
    id: 'ha_tahun_ajaran_maba_titip',
    cat: 'musiman',
    weight: 5,
    world: { season: 'tahun_ajaran', minVacant: 1 },
    from: 'Pak RT',
    text: '{bu}, mahasiswa baru lagi ramai cari kamar minggu ini. Ada kenalan keluarga Pak RT menanyakan kamar di {kost} untuk keponakannya.',
    choices: [
      {
        label: 'Sambut ramah dan bersihkan kamar kosong biar siap dilihat',
        cost: 50_000,
        outcomes: [{ result: 'Calon penghuni terkesan melihat kamar rapi dan kabar baik menyebar.', fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: 4 }, { t: 'flag', key: 'promo', days: 14 }, { t: 'rep', v: 2 }] }],
      },
      {
        label: 'Kirim foto kamar dan daftar aturan lewat pesan saja',
        outcomes: [{ result: 'Keluarga calon penghuni mengerti kondisinya dan berminat mampir.', fx: [{ t: 'flag', key: 'promo', days: 10 }, { t: 'rep', v: 1 }] }],
      },
    ],
    ignore: { result: 'Keluarga itu memilih kost di gang sebelah karena responnya lebih cepat.', fx: [{ t: 'rep', v: -1 }] },
  },
  {
    id: 'ha_ujian_tenang_malam',
    cat: 'musiman',
    weight: 5,
    world: { season: 'ujian', minTenants: 2 },
    subject: { tenant: { occupation: ['mahasiswa'] } },
    text: '{bu}, minggu ujian kampus dimulai! {name} minta ruang tengah dijaga tenang terutama malam hari untuk belajar.',
    choices: [
      {
        label: 'Buat pengumuman pekan tenang dan suguhkan kacang hijau hangat',
        cost: 70_000,
        outcomes: [{ result: 'Penghuni lain kompak menjaga suara dan mahasiswa makin semangat belajar.', fx: [{ t: 'sat', to: 'all', v: 4 }, { t: 'stress', to: 'subject', v: -5 }] }],
      },
      {
        label: 'Pasang tulisan pekan tenang di ruang tengah',
        outcomes: [{ result: 'Penghuni menghormati pekan ujian dan suara di lorong lebih pelan.', fx: [{ t: 'sat', to: 'subject', v: 3 }, { t: 'stress', to: 'subject', v: -2 }] }],
      },
    ],
    ignore: { result: 'Suara obrolan dari teras bikin {name} susah konsentrasi menghafal.', fx: [{ t: 'stress', to: 'subject', v: 5 }, { t: 'sat', to: 'subject', v: -3 }] },
  },
  {
    id: 'ha_agustusan_bendera_gang',
    cat: 'musiman',
    weight: 5,
    world: { season: 'agustusan', minTenants: 1 },
    from: 'Pak RT',
    text: 'Merdeka {bu}! Menjelang 17 Agustus, tiap rumah di gang diminta pasang bendera merah putih dan umbul-umbul.',
    choices: [
      {
        label: 'Pasang bendera baru dan hias pagar dengan lampu kecil',
        cost: 110_000,
        outcomes: [{ result: '{kost} tampak semarak merah putih dan dipuji warga gang!', fx: [{ t: 'rep', v: 2 }, { t: 'sat', to: 'all', v: 4 }, { t: 'chain', id: 'ha_agustusan_lanjut', days: 6 }] }],
      },
      {
        label: 'Pasang bendera yang sudah ada dengan tiang rapi',
        outcomes: [{ result: 'Bendera berkibar rapi di depan {kost} menyambut kemerdekaan.', fx: [{ t: 'rep', v: 1 }, { t: 'sat', to: 'all', v: 2 }] }],
      },
    ],
    ignore: { result: 'Hanya {kost} yang belum pasang bendera sampai ditegur halus pengurus RT.', fx: [{ t: 'rep', v: -2 }] },
  },
  {
    id: 'ha_agustusan_lanjut',
    cat: 'musiman',
    weight: 1,
    chain: true,
    from: 'Pak RT',
    text: '{bu}, panitia lomba 17-an gang mengajak penghuni {kost} ikut lomba tarik tambang dan balap karung melawan gang sebelah!',
    choices: [
      {
        label: 'Dukung penuh dan belikan kaus seragam sederhana',
        cost: 150_000,
        outcomes: [{ result: 'Tim {kost} menang juara dua! Suasana gang dan kost akrab sekali.', fx: [{ t: 'rep', v: 3 }, { t: 'sat', to: 'all', v: 6 }, { t: 'flag', key: 'kost_akrab', days: 14 }] }],
      },
      {
        label: 'Datang meramaikan dan jadi suporter di pinggir lapangan',
        outcomes: [{ result: 'Anak kost semangat berlomba meski kalah tipis di final.', fx: [{ t: 'rep', v: 1 }, { t: 'sat', to: 'all', v: 4 }] }],
      },
    ],
    ignore: { result: 'Anak kost hanya menonton sebentar dari teras depan.', fx: [{ t: 'sat', to: 'all', v: 1 }] },
  },
  {
    id: 'ha_natal_tukar_kado',
    cat: 'musiman',
    weight: 5,
    world: { season: 'natal', minTenants: 2 },
    subject: { tenant: { religion: ['kristen', 'katolik'] } },
    text: '{bu}, menjelang Natal, {name} mengajak penghuni yang ingin ikut acara tukar kado kecil di ruang tengah.',
    choices: [
      {
        label: 'Ikut meriahkan dengan kue kering dan hadiah kecil',
        cost: 120_000,
        outcomes: [{ result: 'Acara tukar kado berlangsung hangat dan penuh tawa lintas daerah.', fx: [{ t: 'sat', to: 'all', v: 5 }, { t: 'bond', to: 'subject', v: 6, kind: 'tukar_kado_natal' }] }],
      },
      {
        label: 'Izinkan pakai ruang tengah sampai jam 9 malam',
        outcomes: [{ result: '{name} dan teman-teman merayakan dengan tertib dan penuh sukacita.', fx: [{ t: 'sat', to: 'all', v: 3 }] }],
      },
    ],
    ignore: { result: '{name} merayakan Natal sederhana di gereja lalu istirahat di kamar.', fx: [{ t: 'sat', to: 'subject', v: -2 }] },
  },
]);
