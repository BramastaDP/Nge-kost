import { defineEvents } from '../../engine/events/define';

export default defineEvents([
  // 1-10: Stok Operasional & Token Listrik PLN
  {
    id: 'ekp_token_bunyi_malam',
    cat: 'ekonomi',
    weight: 5,
    world: { lowSupply: true, minTenants: 1 },
    subject: { tenant: true },
    text: 'Jam dua pagi, {bu}! {name} kirim pesan gara-gara meteran token koridor bunyi "tit-tit-tit" terus sampai susah tidur di {room}.',
    choices: [
      {
        label: 'Langsung belikan pulsa token listrik malam ini',
        cost: 100_000,
        outcomes: [{ result: 'Alarm meteran langsung diam. {name} berterima kasih dan bisa tidur nyenyak.', fx: [{ t: 'sat', to: 'all', v: 4 }, { t: 'bond', to: 'subject', v: 4, kind: 'sigap_token' }] }],
      },
      {
        label: 'Minta {name} tekan tombol senyap dulu sampai pagi',
        outcomes: [{ result: 'Bunyi berhenti sementara, meski penghuni sempat khawatir listrik padam.', fx: [{ t: 'sat', to: 'subject', v: -3 }, { t: 'stress', to: 'all', v: 2 }] }],
      },
    ],
    ignore: { result: 'Meteran terus berbunyi sampai subuh dan membangunkan penghuni lain.', fx: [{ t: 'sat', to: 'all', v: -5 }, { t: 'stress', to: 'all', v: 4 }] },
  },
  {
    id: 'ekp_token_darurat_patungan',
    cat: 'ekonomi',
    weight: 4,
    world: { lowSupply: true, minTenants: 2 },
    subject: { tenant: true },
    text: '{bu}, listrik pompa air mendadak melemah karena token utama menipis. {name} mengusulkan pakai promo e-wallet yang lagi diskon.',
    choices: [
      {
        label: 'Transfer uang ke {name} biar sekalian isi nominal besar',
        cost: 180_000,
        outcomes: [{ result: 'Token masuk cepat ditambah cashback kecil yang bikin semua senang.', fx: [{ t: 'sat', to: 'all', v: 5 }, { t: 'bond', to: 'subject', v: 5, kind: 'bantu_token' }] }],
      },
      {
        label: 'Pakai cara biasa lewat minimarket besok pagi',
        outcomes: [{ result: 'Pompa air agak pelan malam ini tapi besok kembali normal.', fx: [{ t: 'sat', to: 'all', v: -2 }] }],
      },
    ],
    ignore: { result: 'Pompa air sempat mati dan penghuni mengeluh bak mandi kosong.', fx: [{ t: 'sat', to: 'all', v: -6 }, { t: 'rep', v: -1 }] },
  },
  {
    id: 'ekp_galon_habis_tengah_malam',
    cat: 'penghuni',
    weight: 5,
    world: { lowSupply: true, minTenants: 1 },
    subject: { tenant: true },
    text: '{bu}, {sorry} banget, {name} baru pulang lembur dan dispenser air minum sudah kosong total. Warung langganan sudah tutup.',
    choices: [
      {
        label: 'Kirim air kemasan botolan dari stok pribadi sementara',
        cost: 40_000,
        outcomes: [{ result: '{name} lega bisa minum hangat sebelum tidur.', fx: [{ t: 'sat', to: 'subject', v: 5 }, { t: 'bond', to: 'subject', v: 6, kind: 'kirim_air' }] }],
      },
      {
        label: 'Arahkan beli di minimarket 24 jam ujung jalan',
        outcomes: [{ result: '{name} agak capek jalan lagi keluar kost tengah malam.', fx: [{ t: 'sat', to: 'subject', v: -4 }, { t: 'stress', to: 'subject', v: 3 }] }],
      },
    ],
    ignore: { result: '{name} harus merebus air keran tengah malam dan merasa kost kurang terurus.', fx: [{ t: 'sat', to: 'subject', v: -5 }, { t: 'rep', v: -1 }] },
  },
  {
    id: 'ekp_galon_borongan_murah',
    cat: 'ekonomi',
    weight: 4,
    world: { minTenants: 2 },
    from: 'Depo Air Bersih',
    text: 'Depo air dekat {kost} menawarkan paket isi ulang 6 galon sekaligus dengan harga miring plus gratis cuci dispenser.',
    choices: [
      {
        label: 'Ambil paket borongan sekalian bersihkan dispenser',
        cost: 90_000,
        outcomes: [{ result: 'Air terasa lebih segar dan area pantry jadi lebih bersih.', fx: [{ t: 'sat', to: 'all', v: 4 }, { t: 'room', to: 'all', field: 'cleanliness', v: 4 }] }],
      },
      {
        label: 'Cukup pesan rutin seperti biasa',
        outcomes: [{ result: 'Pengiriman berjalan normal tanpa tambahan biaya.', fx: [{ t: 'rep', v: 1 }] }],
      },
    ],
    ignore: { result: 'Penawaran lewat begitu saja dan harga depo kembali normal.', fx: [{ t: 'stress', to: 'all', v: -1 }] },
  },
  {
    id: 'ekp_gas_elpiji_langka',
    cat: 'ekonomi',
    weight: 4,
    world: { minTenants: 2 },
    subject: { tenant: true },
    text: '{bu}, pangkalan gas sekitar lagi antre panjang sampai siang. {name} bilang kompor dapur bersama hampir kehabisan gas.',
    choices: [
      {
        label: 'Beli tabung cadangan di agen agak jauh walau selisih sedikit',
        cost: 75_000,
        outcomes: [{ result: 'Dapur tetap menyala dan anak kost bisa sarapan hangat seperti biasa.', fx: [{ t: 'sat', to: 'all', v: 4 }, { t: 'rep', v: 1 }] }],
      },
      {
        label: 'Sediakan sarapan nasi bungkus pagi ini sambil tunggu kiriman',
        cost: 60_000,
        outcomes: [{ result: 'Penghuni malah senang dapat traktiran sarapan dari {bu}.', fx: [{ t: 'sat', to: 'all', v: 6 }, { t: 'bond', to: 'all', v: 4, kind: 'sarapan_gratis' }] }],
      },
    ],
    ignore: { result: 'Pagi hari penghuni tidak bisa masak air dan memilih jajan di luar.', fx: [{ t: 'sat', to: 'all', v: -4 }] },
  },
  {
    id: 'ekp_regulator_gas_bocor',
    cat: 'perbaikan',
    weight: 4,
    world: { minTenants: 1 },
    subject: { tenant: true },
    text: '{bu}, {name} mencium bau gas samar dekat kompor dapur bersama. Karet selang regulatornya kelihatan sudah getas.',
    choices: [
      {
        label: 'Segera ganti regulator SNI dan selang baru hari ini',
        cost: 120_000,
        outcomes: [{ result: 'Bau gas hilang tuntas. Penghuni merasa aman tinggal di {kost}.', fx: [{ t: 'sat', to: 'all', v: 5 }, { t: 'rep', v: 2 }] }],
      },
      {
        label: 'Ganti karet seal-nya saja dan pantau semalaman',
        cost: 25_000,
        outcomes: [{ result: 'Bau berkurang, meski sebagian penghuni tetap waswas.', fx: [{ t: 'stress', to: 'all', v: 2 }] }],
      },
    ],
    ignore: { result: 'Dapur terpaksa dimatikan seharian karena tidak ada yang berani menyalakan kompor.', fx: [{ t: 'sat', to: 'all', v: -6 }, { t: 'stress', to: 'all', v: 6 }] },
  },
  {
    id: 'ekp_kurir_galon_salah',
    cat: 'sosial',
    weight: 4,
    world: { minTenants: 1 },
    subject: { tenant: true },
    text: 'Kurir galon baru salah taruh 3 galon penuh di depan {room}. {name} bingung menanyakan apakah {bu} memang pesan tambahan.',
    choices: [
      {
        label: 'Beli sekalian sebagai stok ekstra mumpung sudah diantar',
        cost: 60_000,
        outcomes: [{ result: 'Kurir lega tidak kena tegur, stok air kost jadi makin aman.', fx: [{ t: 'sat', to: 'all', v: 3 }, { t: 'rep', v: 1 }] }],
      },
      {
        label: 'Kembalikan baik-baik karena alamatnya keliru ke gang sebelah',
        outcomes: [{ result: 'Kurir mengucap terima kasih atas kejujuran {bu} dan {name}.', fx: [{ t: 'bond', to: 'subject', v: 3, kind: 'jujur_galon' }, { t: 'rep', v: 2 }] }],
      },
    ],
    ignore: { result: 'Galon dibiarkan di teras sampai kurir balik mencarinya sore hari.', fx: [{ t: 'sat', to: 'subject', v: -2 }] },
  },
  {
    id: 'ekp_lampu_koridor_kedip',
    cat: 'perbaikan',
    weight: 5,
    world: { minTenants: 1 },
    subject: { tenant: true },
    text: '{bu}, lampu koridor dekat tangga mulai berkedip-kedip seperti film horor. {name} bilang jadi agak ngeri lewat malam-malam.',
    choices: [
      {
        label: 'Ganti dengan lampu LED terang dan cek saklarnya',
        cost: 65_000,
        outcomes: [{ result: 'Koridor kembali terang benderang dan hemat listrik.', fx: [{ t: 'sat', to: 'all', v: 4 }, { t: 'room', to: 'all', field: 'condition', v: 2 }] }],
      },
      {
        label: 'Kencangkan fiting lampunya dulu sementara',
        outcomes: [{ result: 'Kedipan sempat reda beberapa hari sebelum perlu diganti lagi.', fx: [{ t: 'sat', to: 'subject', v: -1 }] }],
      },
    ],
    ignore: { result: 'Lampu akhirnya mati total dan selasar menjadi gelap.', fx: [{ t: 'sat', to: 'all', v: -4 }, { t: 'stress', to: 'all', v: 3 }] },
  },
  {
    id: 'ekp_dispenser_kerak',
    cat: 'perbaikan',
    weight: 4,
    world: { minTenants: 2 },
    subject: { tenant: true },
    text: '{bu}, {name} melihat penampung air di dispenser bersama mulai berlumut tipis karena jarang dikuras menyeluruh.',
    choices: [
      {
        label: 'Kuras, sikat bersih, dan sterilkan dispenser hari ini',
        cost: 35_000,
        outcomes: [{ result: 'Air minum kembali higienis. Anak kost tenang menggunakannya.', fx: [{ t: 'sat', to: 'all', v: 4 }, { t: 'room', to: 'all', field: 'cleanliness', v: 3 }] }],
      },
      {
        label: 'Ajak penghuni bersih-bersih bareng akhir pekan ini',
        outcomes: [{ result: 'Pekerjaan cepat beres sambil ngobrol santai di teras.', fx: [{ t: 'bond', to: 'all', v: 3, kind: 'gotong_royong_dispenser' }, { t: 'sat', to: 'all', v: 3 }] }],
      },
    ],
    ignore: { result: 'Penghuni enggan memakai air dispenser dan memilih beli air sendiri.', fx: [{ t: 'sat', to: 'all', v: -4 }] },
  },
  {
    id: 'ekp_kompor_meletup',
    cat: 'perbaikan',
    weight: 3,
    world: { minTenants: 1 },
    subject: { tenant: true },
    text: '{bu}, tungku kiri kompor dapur susah menyala dan sempat meletup kecil saat {name} mau goreng telur.',
    choices: [
      {
        label: 'Panggil teknisi servis kompor bersihkan spuyernya',
        cost: 85_000,
        outcomes: [{ result: 'Api kompor kembali biru merata dan aman dipakai.', fx: [{ t: 'sat', to: 'all', v: 5 }, { t: 'room', to: 'all', field: 'condition', v: 3 }] }],
      },
      {
        label: 'Pasang catatan pakai tungku kanan dulu untuk sementara',
        outcomes: [{ result: 'Penghuni harus bergantian lebih lama saat jam makan.', fx: [{ t: 'sat', to: 'all', v: -3 }, { t: 'stress', to: 'subject', v: 3 }] }],
      },
    ],
    ignore: { result: 'Tungku kanan ikut tersumbat jelaga karena dipakai terus-menerus.', fx: [{ t: 'sat', to: 'all', v: -5 }, { t: 'rep', v: -1 }] },
  },

  // 11-20: Ekspansi Kamar & Lantai 3
  {
    id: 'ekp_proyek_debu_tetangga',
    cat: 'sosial',
    weight: 4,
    world: { minRooms: 7, minTenants: 2 },
    subject: { tenant: true },
    text: 'Sejak kamar tambahan di {kost} dibangun, tetangga sebelah menyapa soal debu semen tipis yang sempat terbang ke halaman mereka.',
    choices: [
      {
        label: 'Kirim bingkisan kue dan suruh tukang sapu halaman mereka',
        cost: 120_000,
        outcomes: [{ result: 'Tetangga tersenyum lebar dan ikut memuji keramahan {bu}.', fx: [{ t: 'rep', v: 3 }, { t: 'sat', to: 'all', v: 2 }] }],
      },
      {
        label: 'Pasang jaring penahan debu tambahan di sisi kost',
        cost: 160_000,
        outcomes: [{ result: 'Debu berkurang drastis dan halaman kost ikut rapi.', fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: 5 }, { t: 'rep', v: 2 }] }],
      },
    ],
    ignore: { result: 'Tetangga agak cemberut melihat debu semen di pot tanaman mereka.', fx: [{ t: 'rep', v: -2 }] },
  },
  {
    id: 'ekp_pasir_tumpah_gang',
    cat: 'perbaikan',
    weight: 4,
    world: { minRooms: 7, minTenants: 1 },
    subject: { tenant: true },
    text: 'Sisa material kerikil proyek kamar kemarin masih agak memakan bahu jalan gang, {name} hampir terpeleset saat keluar bawa motor.',
    choices: [
      {
        label: 'Bayar tenaga harian angkut bersih semua sisa material',
        cost: 110_000,
        outcomes: [{ result: 'Jalan depan {kost} kembali mulus dan aman dilalui motor.', fx: [{ t: 'sat', to: 'all', v: 4 }, { t: 'rep', v: 2 }] }],
      },
      {
        label: 'Ratakan dulu ke sudut lahan parkir supaya tidak menghalangi',
        outcomes: [{ result: 'Akses jalan aman, meski sudut halaman agak berpasir.', fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: -2 }, { t: 'sat', to: 'subject', v: 2 }] }],
      },
    ],
    ignore: { result: 'Ketua RT menegur soal sisa pasir di pinggir saluran air.', fx: [{ t: 'rep', v: -2 }, { t: 'sat', to: 'all', v: -2 }] },
  },
  {
    id: 'ekp_sisa_keramik_diskon',
    cat: 'ekonomi',
    weight: 4,
    world: { minRooms: 7, minTenants: 1 },
    from: 'Toko Bangunan',
    text: 'Toko bangunan langganan menawarkan sisa cat pelapis anti-bocor dan keramik cadangan dengan diskon 40% buat perawatan kamar baru.',
    choices: [
      {
        label: 'Borong cat anti-bocor dan lapisi dinding kost',
        cost: 350_000,
        outcomes: [{ result: 'Semua kamar jadi lebih tahan lembap dan kondisinya naik.', fx: [{ t: 'room', to: 'all', field: 'condition', v: 8 }, { t: 'rep', v: 1 }] }],
      },
      {
        label: 'Simpan saja kontaknya untuk perbaikan mendatang',
        outcomes: [{ result: 'Kas kost tetap utuh untuk kebutuhan bulanan.', fx: [{ t: 'stress', to: 'all', v: -1 }] }],
      },
    ],
    ignore: { result: 'Promo habis diambil kontraktor perumahan lain.', fx: [{ t: 'rep', v: 0 }] },
  },
  {
    id: 'ekp_rebutan_kamar_baru',
    cat: 'penghuni',
    weight: 5,
    world: { minRooms: 7, minTenants: 2 },
    subject: { tenant: true, other: true },
    text: '{bu}, kamar baru yang catnya masih segar bikin {name} dan {other} sama-sama nanya apakah mereka boleh pindah ke sana duluan.',
    choices: [
      {
        label: 'Dahulukan {name} karena sudah lebih lama nge-kost di sini',
        outcomes: [{ result: '{name} senang dihargai kesetiaannya, {other} mengerti meski agak iri.', fx: [{ t: 'bond', to: 'subject', v: 6, kind: 'prioritas_kamar' }, { t: 'sat', to: 'other', v: -3 }] }],
      },
      {
        label: 'Adakan undian adil di depan semua penghuni',
        outcomes: [{ result: 'Keduanya menerima hasil undian dengan sportif.', fx: [{ t: 'rift', v: 4 }, { t: 'rep', v: 1 }] }],
      },
    ],
    ignore: { result: 'Kamar baru akhirnya diisi pendaftar baru dan keduanya sama-sama diam.', fx: [{ t: 'sat', to: 'subject', v: -2 }, { t: 'sat', to: 'other', v: -2 }] },
  },
  {
    id: 'ekp_tumpengan_kamar_anyar',
    cat: 'sosial',
    weight: 4,
    world: { minRooms: 9, minTenants: 3 },
    from: 'Warga Gang',
    text: 'Kamar kost kini makin banyak dan megah! Beberapa penghuni lama mengusulkan bikin selamatan kecil potong tumpeng untuk lantai baru.',
    choices: [
      {
        label: 'Sponsori tumpengan bareng anak kost dan tetangga dekat',
        cost: 250_000,
        outcomes: [{ result: 'Suasana kost hangat sekali! Tetangga ikut mendoakan kost makin berkah.', fx: [{ t: 'sat', to: 'all', v: 8 }, { t: 'rep', v: 4 }, { t: 'flag', key: 'kost_akrab', days: 14 }] }],
      },
      {
        label: 'Bagikan nasi kotak praktis saja ke seluruh penghuni',
        cost: 120_000,
        outcomes: [{ result: 'Semua penghuni senang menikmati makan malam gratis.', fx: [{ t: 'sat', to: 'all', v: 5 }, { t: 'bond', to: 'all', v: 3, kind: 'selamatan_kecil' }] }],
      },
    ],
    ignore: { result: 'Pembangunan selesai tanpa acara, berjalan seperti hari biasa.', fx: [{ t: 'rep', v: 0 }] },
  },
  {
    id: 'ekp_tangga_lantai3_licin',
    cat: 'perbaikan',
    weight: 5,
    world: { minRooms: 10, minTenants: 2 },
    subject: { tenant: true },
    text: '{bu}, setelah musim lembap, anak tangga menuju lantai atas terasa agak licin saat dipakai sandal karet. {name} hampir kepleset tadi pagi.',
    choices: [
      {
        label: 'Pasang karet anti-selip di setiap anak tangga',
        cost: 180_000,
        outcomes: [{ result: 'Tangga kini kesat dan aman naik-turun bahkan saat hujan.', fx: [{ t: 'sat', to: 'all', v: 6 }, { t: 'rep', v: 2 }] }],
      },
      {
        label: 'Sikat bersih lumut dan beri keset di ujung tangga',
        cost: 50_000,
        outcomes: [{ result: 'Tangga lebih aman, meski tetap perlu berhati-hati saat basah.', fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: 4 }, { t: 'sat', to: 'subject', v: 2 }] }],
      },
    ],
    ignore: { result: 'Penghuni lantai atas harus jalan ekstra pelan setiap turun tangga.', fx: [{ t: 'sat', to: 'all', v: -4 }, { t: 'stress', to: 'all', v: 4 }] },
  },
  {
    id: 'ekp_tekanan_air_atas',
    cat: 'perbaikan',
    weight: 5,
    world: { minRooms: 10, minTenants: 2 },
    subject: { tenant: true },
    text: '{bu}, saat jam mandi pagi bareng-bareng, kucuran keran di lantai atas agak mengecil kata {name}.',
    choices: [
      {
        label: 'Tambah pompa pendorong (booster) khusus lantai atas',
        cost: 650_000,
        outcomes: [{ result: 'Air langsung deras di semua lantai! Penghuni lantai atas puas.', fx: [{ t: 'sat', to: 'all', v: 8 }, { t: 'room', to: 'all', field: 'condition', v: 5 }] }],
      },
      {
        label: 'Bersihkan saringan keran dan cek pipa tandon atas',
        cost: 90_000,
        outcomes: [{ result: 'Aliran air lumayan membaik untuk kebutuhan harian.', fx: [{ t: 'sat', to: 'subject', v: 3 }] }],
      },
    ],
    ignore: { result: 'Air tetap kecil di jam sibuk dan memicu keluhan penghuni lantai atas.', fx: [{ t: 'sat', to: 'all', v: -5 }, { t: 'rep', v: -1 }] },
  },
  {
    id: 'ekp_salah_cat_tukang',
    cat: 'perbaikan',
    weight: 3,
    world: { minRooms: 7, minTenants: 1 },
    from: 'Mandor Tukang',
    text: '{bu}, tukang baru salah campur kaleng cat sentuhan koridor sehingga ada satu sudut tembok yang belang sedikit.',
    choices: [
      {
        label: 'Beli satu kaleng cat baru yang persis sama biar mulus',
        cost: 140_000,
        outcomes: [{ result: 'Koridor kembali seragam mulus tanpa belang sama sekali.', fx: [{ t: 'room', to: 'all', field: 'condition', v: 4 }, { t: 'rep', v: 1 }] }],
      },
      {
        label: 'Tutup saja dengan papan mading pengumuman yang estetik',
        cost: 60_000,
        outcomes: [{ result: 'Malah jadi sudut informasi kost yang rapi dan berguna.', fx: [{ t: 'sat', to: 'all', v: 3 }] }],
      },
    ],
    ignore: { result: 'Sudut belang itu dibiarkan begitu saja dan sering dikomentari tamu.', fx: [{ t: 'rep', v: -1 }] },
  },
  {
    id: 'ekp_tukang_lembur_malam',
    cat: 'sosial',
    weight: 4,
    world: { minRooms: 7, minTenants: 2 },
    subject: { tenant: true },
    text: '{bu}, suara bor pengerjaan kamar masih terdengar sampai lewat magrib. {name} butuh ketenangan buat rapat daring.',
    choices: [
      {
        label: 'Hentikan kerja berisik tepat pukul lima sore',
        outcomes: [{ result: 'Rapat {name} berjalan mulus tanpa gangguan suara bor.', fx: [{ t: 'sat', to: 'all', v: 4 }, { t: 'bond', to: 'subject', v: 5, kind: 'stop_lembur' }] }],
      },
      {
        label: 'Pinjamkan kafe sekitar dengan voucher kopi buat {name}',
        cost: 50_000,
        outcomes: [{ result: 'Tukang tetap kelar target dan {name} tetap senang kerja di kafe.', fx: [{ t: 'sat', to: 'subject', v: 4 }, { t: 'stress', to: 'subject', v: -3 }] }],
      },
    ],
    ignore: { result: 'Suara bor baru selesai jam sembilan malam dan bikin penghuni jengkel.', fx: [{ t: 'sat', to: 'all', v: -5 }, { t: 'stress', to: 'all', v: 5 }] },
  },
  {
    id: 'ekp_pemandangan_lantai3',
    cat: 'penghuni',
    weight: 4,
    world: { minRooms: 10, minTenants: 2 },
    subject: { tenant: true },
    text: '{bu}, sejak lantai 3 berdiri, balkon atas jadi tempat favorit {name} buat lihat matahari terbenam sambil minum teh sore.',
    choices: [
      {
        label: 'Taruh dua kursi lipat nyaman dan pot tanaman di balkon atas',
        cost: 175_000,
        outcomes: [{ result: 'Balkon lantai 3 jadi spot santai idaman seluruh penghuni!', fx: [{ t: 'sat', to: 'all', v: 6 }, { t: 'rep', v: 2 }] }],
      },
      {
        label: 'Pasang tali jemuran lipat yang rapi biar tidak menghalangi pemandangan',
        cost: 70_000,
        outcomes: [{ result: 'Balkon tetap lega, bersih, dan fungsional.', fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: 4 }, { t: 'sat', to: 'all', v: 3 }] }],
      },
    ],
    ignore: { result: 'Penghuni tetap suka duduk santai dengan alas seadanya.', fx: [{ t: 'sat', to: 'subject', v: 1 }] },
  },

  // 21-28: Kawasan Baru Utara Terbuka
  {
    id: 'ekp_rombongan_kantor_utara',
    cat: 'ekonomi',
    weight: 5,
    world: { unlockedNorth: true, minTenants: 1 },
    from: 'HRD Perusahaan Utara',
    text: 'Sejak akses kawasan utara terbuka, kantor konsultan di sana mencari rekomendasi kost nyaman untuk pegawai barunya bulan depan.',
    choices: [
      {
        label: 'Kirim brosur profil {kost} lengkap plus promo bulan pertama',
        cost: 150_000,
        outcomes: [{ result: 'Kantor langsung menempel brosur {kost} di papan info pegawai baru!', fx: [{ t: 'flag', key: 'promo', days: 20 }, { t: 'rep', v: 3 }] }],
      },
      {
        label: 'Cukup titip kartu nama dan info kamar kosong',
        outcomes: [{ result: 'HRD mencatat kontak {kost} di daftar rujukan mereka.', fx: [{ t: 'rep', v: 1 }] }],
      },
    ],
    ignore: { result: 'Kesempatan promosi ke kantor utara terlewat begitu saja.', fx: [{ t: 'rep', v: 0 }] },
  },
  {
    id: 'ekp_kafe_hits_utara',
    cat: 'sosial',
    weight: 4,
    world: { unlockedNorth: true, minTenants: 2 },
    subject: { tenant: true },
    text: 'Ada kedai kopi baru buka di perbatasan kawasan utara! {name} dan penghuni lain bilang penghuni yang kerja remote jadi makin betah di sini.',
    choices: [
      {
        label: 'Ajak kerja sama voucher diskon minuman khusus anak {kost}',
        cost: 100_000,
        outcomes: [{ result: 'Penghuni bangga tinggal di {kost} dan betah makin lama.', fx: [{ t: 'sat', to: 'all', v: 6 }, { t: 'rep', v: 2 }] }],
      },
      {
        label: 'Ikut mampir ngopi bareng anak kost sore ini',
        cost: 80_000,
        outcomes: [{ result: 'Suasana makin akrab dan santai antara {bu} dan penghuni.', fx: [{ t: 'bond', to: 'all', v: 4, kind: 'ngopi_utara' }, { t: 'sat', to: 'all', v: 4 }] }],
      },
    ],
    ignore: { result: 'Penghuni nongkrong sendiri-sendiri di kedai baru itu.', fx: [{ t: 'sat', to: 'subject', v: 2 }] },
  },
  {
    id: 'ekp_jalan_pintas_ojol',
    cat: 'penghuni',
    weight: 4,
    world: { unlockedNorth: true, minTenants: 1 },
    subject: { tenant: true },
    text: '{bu}, gara-gara jalan tembus kawasan utara dibuka, pesan-antar makanan dan ojol masuk gang jauh lebih cepat kata {name}.',
    choices: [
      {
        label: 'Sediakan meja kecil khusus titip paket & makanan di teras depan',
        cost: 95_000,
        outcomes: [{ result: 'Paket tak lagi tercecer dan gerbang kost tertata rapi.', fx: [{ t: 'sat', to: 'all', v: 5 }, { t: 'room', to: 'all', field: 'cleanliness', v: 4 }] }],
      },
      {
        label: 'Pasang papan penunjuk nomor kost yang lebih jelas dari jalan utara',
        cost: 55_000,
        outcomes: [{ result: 'Kurir tidak bingung cari alamat lagi.', fx: [{ t: 'rep', v: 2 }, { t: 'sat', to: 'all', v: 2 }] }],
      },
    ],
    ignore: { result: 'Kurir masih sering menelpon penghuni untuk menanyakan patokan pagar.', fx: [{ t: 'stress', to: 'all', v: 1 }] },
  },
  {
    id: 'ekp_magang_perusahaan_utara',
    cat: 'ekonomi',
    weight: 4,
    world: { unlockedNorth: true, minTenants: 1 },
    from: 'Koordinator Magang',
    text: 'Sekelompok peserta magang jangka pendek di kawasan utara mencari tempat tinggal sementara atau titipan referensi sekitar sini.',
    choices: [
      {
        label: 'Bantu promosikan lewat jaringan alumni dan jaga kualitas kamar',
        cost: 120_000,
        outcomes: [{ result: 'Nama {kost} jadi buah bibir positif di kalangan anak magang utara.', fx: [{ t: 'flag', key: 'viral', days: 10 }, { t: 'rep', v: 3 }] }],
      },
      {
        label: 'Terima secara reguler lewat proses pendaftaran biasa',
        outcomes: [{ result: 'Pendaftar baru tetap datang mengalir lewat saluran biasa.', fx: [{ t: 'rep', v: 1 }] }],
      },
    ],
    ignore: { result: 'Peserta magang memilih kost lain di blok seberang.', fx: [{ t: 'rep', v: 0 }] },
  },
  {
    id: 'ekp_macet_perempatan_utara',
    cat: 'alam',
    weight: 4,
    world: { unlockedNorth: true, minTenants: 2 },
    subject: { tenant: true },
    text: '{bu}, sejak distrik utara ramai, suara klakson dari perempatan jam pulang kantor kadang terdengar sampai kamar depan {name}.',
    choices: [
      {
        label: 'Tambahkan tanaman rimbun dan karet peredam di jendela depan',
        cost: 220_000,
        outcomes: [{ result: 'Suara klakson jauh lebih teredam dan teras tampak hijau.', fx: [{ t: 'sat', to: 'all', v: 5 }, { t: 'stress', to: 'all', v: -4 }] }],
      },
      {
        label: 'Bagikan penutup telinga busa untuk penghuni yang peka suara',
        cost: 45_000,
        outcomes: [{ result: 'Perhatian kecil {bu} bikin {name} tersenyum.', fx: [{ t: 'bond', to: 'subject', v: 5, kind: 'peredam_suara' }, { t: 'sat', to: 'subject', v: 3 }] }],
      },
    ],
    ignore: { result: 'Klakson sore hari membuat penghuni kamar depan sedikit lebih tegang.', fx: [{ t: 'stress', to: 'all', v: 4 }, { t: 'sat', to: 'subject', v: -3 }] },
  },
  {
    id: 'ekp_bazar_umkm_utara',
    cat: 'sosial',
    weight: 4,
    world: { unlockedNorth: true, minTenants: 2 },
    from: 'Panitia Bazar Utara',
    text: 'Taman perbatasan kawasan utara mengadakan bazar kuliner UMKM akhir pekan ini dan mengajak warga Gang Mawar ikut meramaikan.',
    choices: [
      {
        label: 'Ikut buka stan kecil & bagi kupon jajan ke penghuni',
        cost: 180_000,
        outcomes: [{ result: 'Stan laris manis! Kost makin dikenal hangat di kawasan.', fx: [{ t: 'money', v: 260_000 }, { t: 'sat', to: 'all', v: 5 }, { t: 'rep', v: 3 }] }],
      },
      {
        label: 'Datang meramaikan dan dukung acara warga',
        outcomes: [{ result: 'Silaturahmi dengan warga distrik utara terjalin akrab.', fx: [{ t: 'rep', v: 2 }] }],
      },
    ],
    ignore: { result: 'Bazar berlalu meriah tanpa partisipasi dari {kost}.', fx: [{ t: 'sat', to: 'all', v: 1 }] },
  },
  {
    id: 'ekp_harga_tanah_naik',
    cat: 'ekonomi',
    weight: 4,
    world: { unlockedNorth: true, minTenants: 1 },
    from: 'Notaris Kawasan',
    text: 'Seiring terbukanya kawasan utara, taksiran nilai sewa komersial dan properti sekitar Gang Mawar ikut terkerek naik.',
    choices: [
      {
        label: 'Rapikan papan nama depan & cat pagar biar makin berkelas',
        cost: 240_000,
        outcomes: [{ result: 'Penampilan {kost} langsung setara dengan gedung modern utara.', fx: [{ t: 'rep', v: 4 }, { t: 'room', to: 'all', field: 'condition', v: 4 }] }],
      },
      {
        label: 'Fokus jaga kenyamanan penghuni lama agar tidak pindah',
        outcomes: [{ result: 'Penghuni merasa aman tak takut digusur harga mahal.', fx: [{ t: 'sat', to: 'all', v: 4 }, { t: 'bond', to: 'all', v: 3, kind: 'jaga_harga' }] }],
      },
    ],
    ignore: { result: 'Kabar pasar berlalu begitu saja tanpa langkah khusus.', fx: [{ t: 'rep', v: 1 }] },
  },
  {
    id: 'ekp_pekerja_proyek_utara',
    cat: 'keamanan',
    weight: 3,
    world: { unlockedNorth: true, minTenants: 1 },
    subject: { tenant: true },
    text: 'Malam hari mulai banyak lalu-lalang pekerja shift dari kawasan utara lewat gang. {name} merasa gerbang perlu penerangan ekstra.',
    choices: [
      {
        label: 'Pasang lampu sensor gerak di atas gerbang utama',
        cost: 160_000,
        outcomes: [{ result: 'Setiap ada yang mendekat, teras langsung terang otomatis.', fx: [{ t: 'sat', to: 'all', v: 6 }, { t: 'rep', v: 2 }] }],
      },
      {
        label: 'Nyalakan terus lampu teras sepanjang malam',
        outcomes: [{ result: 'Gerbang tetap terang dengan sedikit tambahan beban listrik.', fx: [{ t: 'sat', to: 'all', v: 3 }, { t: 'flag', key: 'listrik_naik', days: 10 }] }],
      },
    ],
    ignore: { result: 'Bagian depan gerbang agak temaram dan bikin penghuni pulang malam waspada.', fx: [{ t: 'stress', to: 'all', v: 4 }, { t: 'sat', to: 'all', v: -3 }] },
  },

  // 29-36: Karyawan, Pelatihan & Momen THR
  {
    id: 'ekp_staf_usul_kursus',
    cat: 'ekonomi',
    weight: 5,
    world: { minStaff: 1, minTenants: 1 },
    from: 'Karyawan Kost',
    text: 'Karyawanmu mengusulkan ikut bengkel singkat manajemen kebersihan & layanan penghuni supaya kerja di {kost} makin cekatan.',
    choices: [
      {
        label: 'Biayai pelatihan singkat akhir pekan ini',
        cost: 220_000,
        outcomes: [{ result: 'Karyawan pulang dengan teknik kerja baru dan semangat tinggi.', fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: 8 }, { t: 'sat', to: 'all', v: 4 }, { t: 'rep', v: 2 }] }],
      },
      {
        label: 'Ajak diskusi santai sambil berbagi tips langsung dari {bu}',
        cost: 40_000,
        outcomes: [{ result: 'Karyawan merasa dibimbing langsung dengan akrab.', fx: [{ t: 'sat', to: 'all', v: 2 }, { t: 'rep', v: 1 }] }],
      },
    ],
    ignore: { result: 'Pekerjaan berjalan dengan pola lama seperti biasa.', fx: [{ t: 'rep', v: 0 }] },
  },
  {
    id: 'ekp_bagi_kue_lebaran',
    cat: 'musiman',
    weight: 6,
    world: { season: ['ramadan', 'lebaran'], minStaff: 1, minTenants: 1 },
    from: 'Karyawan Kost',
    text: 'Menjelang Lebaran, karyawanmu membawa dua toples nastar buatan keluarganya untuk ditaruh di meja ruang tamu bagi semua penghuni yang belum mudik.',
    choices: [
      {
        label: 'Balas dengan bingkisan sembako kecil untuk keluarga karyawan',
        cost: 150_000,
        outcomes: [{ result: 'Karyawan terharu dan anak kost riang menyantap nastar bareng.', fx: [{ t: 'sat', to: 'all', v: 6 }, { t: 'rep', v: 3 }] }],
      },
      {
        label: 'Ucapkan terima kasih hangat dan nikmati bareng sore ini',
        outcomes: [{ result: 'Ruang tamu terasa hangat penuh kekeluargaan.', fx: [{ t: 'sat', to: 'all', v: 4 }, { t: 'bond', to: 'all', v: 4, kind: 'kue_lebaran' }] }],
      },
    ],
    ignore: { result: 'Kue diletakkan di meja dan pelan-pelan habis dimakan penghuni.', fx: [{ t: 'sat', to: 'all', v: 2 }] },
  },
  {
    id: 'ekp_satpam_tangkap_maling',
    cat: 'keamanan',
    weight: 4,
    world: { minStaff: 1, minTenants: 1 },
    from: 'Penjaga Malam',
    text: 'Dini hari tadi karyawan kost memergoki orang mencurigakan mengintip deretan motor di teras dan langsung mengusirnya sebelum sempat beraksi!',
    choices: [
      {
        label: 'Beri uang apresiasi ekstra atas kesigapan malam itu',
        cost: 150_000,
        outcomes: [{ result: 'Karyawan makin waspada dan seluruh penghuni merasa sangat terlindungi.', fx: [{ t: 'sat', to: 'all', v: 7 }, { t: 'rep', v: 3 }] }],
      },
      {
        label: 'Tambahkan gembok rantai cadangan di teras motor',
        cost: 80_000,
        outcomes: [{ result: 'Keamanan kendaraan penghuni meningkat signifikan.', fx: [{ t: 'sat', to: 'all', v: 4 }, { t: 'rep', v: 2 }] }],
      },
    ],
    ignore: { result: 'Berita sempat bikin penghuni deg-degan dan mengunci pintu ganda.', fx: [{ t: 'stress', to: 'all', v: 4 }] },
  },
  {
    id: 'ekp_tukang_sigap_bocor',
    cat: 'perbaikan',
    weight: 4,
    world: { minStaff: 1, minTenants: 1 },
    from: 'Petugas Perawatan',
    text: 'Saat cek rutin pagi ini, karyawanmu langsung mendeteksi rembesan halus di sambungan pipa tandon sebelum sempat menetes ke plafon.',
    choices: [
      {
        label: 'Sediakan lem pipa dan seal berkualitas agar langsung tuntas',
        cost: 70_000,
        outcomes: [{ result: 'Plafon selamat dari rembesan dan kondisi kost tetap prima.', fx: [{ t: 'room', to: 'all', field: 'condition', v: 6 }, { t: 'rep', v: 1 }] }],
      },
      {
        label: 'Minta ditambal darurat dulu dan dipantau minggu ini',
        outcomes: [{ result: 'Kebocoran tertahan sementara waktu.', fx: [{ t: 'room', to: 'all', field: 'condition', v: 2 }] }],
      },
    ],
    ignore: { result: 'Rembesan dibiarkan dan mulai meninggalkan bercak tipis di plafon.', fx: [{ t: 'room', to: 'all', field: 'condition', v: -5 }] },
  },
  {
    id: 'ekp_kebersihan_vakum',
    cat: 'perbaikan',
    weight: 4,
    world: { minStaff: 1, minTenants: 1 },
    from: 'Petugas Kebersihan',
    text: 'Petugas di {kost} mengusulkan beli penyedot debu portabel kecil biar bersih-bersih kolong kasur dan tirai jauh lebih cepat.',
    choices: [
      {
        label: 'Belikan penyedot debu portabel untuk operasional kost',
        cost: 320_000,
        outcomes: [{ result: 'Semua sudut kamar bebas debu! Penghuni alergi debu sangat terbantu.', fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: 10 }, { t: 'sat', to: 'all', v: 5 }] }],
      },
      {
        label: 'Belikan kemoceng panjang dan sapu baru dulu',
        cost: 55_000,
        outcomes: [{ result: 'Alat kebersihan lebih segar dengan biaya ringan.', fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: 4 }] }],
      },
    ],
    ignore: { result: 'Pembersihan tetap dilakukan dengan sapu lama yang sudah agak tipis.', fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: -2 }] },
  },
  {
    id: 'ekp_pengelola_hemat_stok',
    cat: 'ekonomi',
    weight: 4,
    world: { minStaff: 1, minTenants: 1 },
    from: 'Staf Administrasi',
    text: 'Karyawan kost rajin mencatat pemasok paling hemat untuk kebutuhan bulanan {kost} sehingga ada selisih anggaran belanja.',
    choices: [
      {
        label: 'Catat sebagai efisiensi kas dan traktir es teh bareng tim',
        cost: 30_000,
        outcomes: [{ result: 'Kas kost tertolong efisiensi belanja dan tim makin kompak.', fx: [{ t: 'money', v: 180_000 }, { t: 'rep', v: 2 }] }],
      },
      {
        label: 'Alokasikan selisihnya untuk menambah cadangan perawatan',
        outcomes: [{ result: 'Kamar mendapat sentuhan perawatan ekstra tanpa menguras kas.', fx: [{ t: 'room', to: 'all', field: 'condition', v: 4 }, { t: 'rep', v: 1 }] }],
      },
    ],
    ignore: { result: 'Catatan tersimpan di meja tanpa tindak lanjut berarti.', fx: [{ t: 'rep', v: 1 }] },
  },
  {
    id: 'ekp_staf_minta_cuti_mudik',
    cat: 'musiman',
    weight: 5,
    world: { season: 'lebaran', minStaff: 1, minTenants: 1 },
    from: 'Karyawan Kost',
    text: '{bu}, karyawanmu izin pulang kampung tiga hari saat Lebaran. Ia sudah menyiapkan jadwal beres-beres lebih dulu sebelum berangkat.',
    choices: [
      {
        label: 'Izinkan mudik dengan tenang dan titip salam untuk keluarga',
        outcomes: [{ result: 'Karyawan berangkat senang dan penghuni mengerti suasana Lebaran.', fx: [{ t: 'rep', v: 2 }, { t: 'sat', to: 'all', v: 2 }] }],
      },
      {
        label: 'Minta tetap siaga 1 hari lagi dengan tambahan uang lembur',
        cost: 150_000,
        outcomes: [{ result: 'Kost tetap terjaga penuh di puncak arus mudik.', fx: [{ t: 'sat', to: 'all', v: 5 }, { t: 'room', to: 'all', field: 'cleanliness', v: 4 }] }],
      },
    ],
    ignore: { result: 'Karyawan tetap berangkat mudik sesuai jadwal kampungnya dengan perasaan canggung.', fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: -3 }] },
  },
  {
    id: 'ekp_pujian_tetangga_staf',
    cat: 'sosial',
    weight: 4,
    world: { minStaff: 1, minTenants: 1 },
    from: 'Ketua RT',
    text: 'Ketua RT mampir dan memuji karyawan {kost} yang ramah serta ikut menjaga selokan depan gang tetap bersih tiap pagi.',
    choices: [
      {
        label: 'Sampaikan pujian itu dan beri bonus makan siang spesial',
        cost: 60_000,
        outcomes: [{ result: 'Karyawan tersenyum bangga dan nama {kost} makin harum di kampung.', fx: [{ t: 'rep', v: 4 }, { t: 'sat', to: 'all', v: 3 }] }],
      },
      {
        label: 'Ucapkan terima kasih ke Pak RT dan pertahankan kebiasaan baik',
        outcomes: [{ result: 'Hubungan baik dengan warga kampung tetap terjaga erat.', fx: [{ t: 'rep', v: 2 }] }],
      },
    ],
    ignore: { result: 'Ketua RT berlalu setelah menitipkan salam untuk seluruh warga kost.', fx: [{ t: 'rep', v: 1 }] },
  },
]);
