import { defineEvents } from '../../engine/events/define';

export default defineEvents([
  // 1-4: Aturan tamu
  {
    id: 'atr_tamu_keluarga_menginap',
    cat: 'sosial',
    weight: 4,
    world: { rule: { id: 'tamu', minLevel: 2 }, minTenants: 1 },
    subject: { tenant: true },
    text: '{bu}, {sorry}... sepupu {name} baru turun dari kereta malam dan pengin numpang tidur semalam di {room}, tapi aturan tamu kita melarang menginap.',
    choices: [
      {
        label: 'Beri izin khusus semalam asal lapor KTP',
        outcomes: [{ result: '{name} lega dan mencatat data sepupunya di buku tamu.', fx: [{ t: 'bond', to: 'subject', v: 6, kind: 'izin_tamu_darurat' }, { t: 'sat', to: 'subject', v: 4 }] }],
      },
      {
        label: 'Tolak sesuai aturan, sarankan penginapan dekat stasiun',
        outcomes: [{ result: '{name} agak kecewa tapi menerima keputusan {bu} demi ketertiban.', fx: [{ t: 'sat', to: 'subject', v: -4 }, { t: 'rep', v: 1 }] }],
      },
    ],
    ignore: { result: 'Sepupu {name} menunggu di teras sampai subuh karena tak ada kepastian.', fx: [{ t: 'sat', to: 'subject', v: -5 }, { t: 'stress', to: 'subject', v: 4 }] },
  },
  {
    id: 'atr_tamu_ramai_teras',
    cat: 'penghuni',
    weight: 4,
    world: { rule: { id: 'tamu', maxLevel: 0 }, minTenants: 2 },
    subject: { tenant: { habit: 'bawa_tamu' }, neighbor: true },
    text: '{bu}, {other} mengeluh ruang depan penuh teman-teman {name} sampai malam karena aturan tamu bebas. Suara ketawa masuk ke kamar.',
    choices: [
      {
        label: 'Minta {name} membatasi jumlah tamu malam ini',
        outcomes: [{ result: 'Sebagian tamu pulang lebih awal. {other} berterima kasih.', fx: [{ t: 'sat', to: 'neighbors', v: 4 }, { t: 'sat', to: 'subject', v: -2 }] }],
      },
      {
        label: 'Biarkan selama masih wajar dan sopan',
        outcomes: [{ result: '{name} senang bebas menerima kawan, tapi {other} makin kesal.', fx: [{ t: 'sat', to: 'subject', v: 3 }, { t: 'rift', v: -6 }, { t: 'chain', id: 'atr_tamu_ramai_lanjut', days: 5 }] }],
      },
    ],
    ignore: { result: 'Tamu bubar sendiri tengah malam, meninggalkan sampah gelas plastik di teras.', fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: -4 }, { t: 'rift', v: -5 }] },
  },
  {
    id: 'atr_tamu_ramai_lanjut',
    cat: 'sosial',
    weight: 1,
    chain: true,
    subject: { tenant: true, other: true },
    text: '{bu}, soal tamu kemarin, {other} merasa {name} keterlaluan karena sandal tamu berserakan di depan pintunya lagi.',
    choices: [
      {
        label: 'Pasang rak sandal bersama dan ajak keduanya bereskan',
        cost: 75_000,
        outcomes: [{ result: 'Teras jadi rapi dan keduanya berhenti saling sindir.', fx: [{ t: 'rift', v: 6 }, { t: 'sat', to: 'all', v: 3 }] }],
      },
      {
        label: 'Tegur {name} agar tamunya menaruh sandal di dalam',
        outcomes: [{ result: '{name} menurut meski agak cemberut.', fx: [{ t: 'sat', to: 'subject', v: -3 }, { t: 'sat', to: 'other', v: 4 }] }],
      },
    ],
    ignore: { result: 'Sandal makin menumpuk dan hubungan keduanya tetap dingin.', fx: [{ t: 'rift', v: -6 }, { t: 'sat', to: 'other', v: -3 }] },
  },
  {
    id: 'atr_tamu_kerja_kelompok',
    cat: 'penghuni',
    weight: 4,
    world: { rule: { id: 'tamu', minLevel: 1 }, minTenants: 1 },
    subject: { tenant: { occupation: ['mahasiswa'] } },
    text: '{bu}, {name} minta izin bawa tiga teman kuliah untuk kerja kelompok di ruang tengah sore ini.',
    choices: [
      {
        label: 'Izinkan sampai jam 8 malam dengan batas suara wajar',
        outcomes: [{ result: 'Kerja kelompok berjalan tertib, {name} mengucap terima kasih.', fx: [{ t: 'bond', to: 'subject', v: 4, kind: 'izin_belajar' }, { t: 'sat', to: 'subject', v: 3 }] }],
      },
      {
        label: 'Arahkan mereka ke kafe terdekat saja',
        outcomes: [{ result: '{name} harus keluar biaya tambahan di luar tapi aturan tetap utuh.', fx: [{ t: 'sat', to: 'subject', v: -3 }, { t: 'rep', v: 1 }] }],
      },
    ],
    ignore: { result: '{name} batal mengajak temannya dan mengerjakan tugas sendirian.', fx: [{ t: 'stress', to: 'subject', v: 3 }] },
  },

  // 5-8: Aturan jam malam
  {
    id: 'atr_jam_malam_lembur',
    cat: 'penghuni',
    weight: 4,
    world: { rule: { id: 'jam_malam', minLevel: 2 }, minTenants: 1 },
    subject: { tenant: { occupation: ['karyawan', 'pekerja_pabrik', 'perawat'] } },
    text: '{bu}, {sorry}... {name} kena lembur mendadak dan baru bisa sampai {kost} lewat jam malam. Pintu gerbang sudah dikunci.',
    choices: [
      {
        label: 'Bangun bukakan gerbang dan titip kunci duplikat sementara',
        outcomes: [{ result: '{name} sangat berterima kasih tidak harus tidur di kantor.', fx: [{ t: 'bond', to: 'subject', v: 7, kind: 'buka_gerbang' }, { t: 'sat', to: 'subject', v: 5 }] }],
      },
      {
        label: 'Buka sekali ini tapi beri peringatan keras',
        outcomes: [{ result: '{name} masuk dengan terburu-buru dan agak tertekan.', fx: [{ t: 'stress', to: 'subject', v: 4 }, { t: 'sat', to: 'subject', v: -2 }] }],
      },
    ],
    ignore: { result: '{name} terpaksa menunggu di pos ronda sampai pagi dengan kondisi lelah.', fx: [{ t: 'sat', to: 'subject', v: -9 }, { t: 'stress', to: 'subject', v: 7 }] },
  },
  {
    id: 'atr_jam_malam_ketat_protes',
    cat: 'sosial',
    weight: 4,
    world: { rule: { id: 'jam_malam', minLevel: 2 }, minTenants: 2 },
    subject: { tenant: true },
    text: 'Beberapa penghuni termasuk {name} merasa jam malam terlalu kaku untuk akhir pekan. Mereka minta kelonggaran satu jam di malam Minggu.',
    choices: [
      {
        label: 'Longgarkan khusus malam Minggu asal tidak berisik',
        outcomes: [{ result: 'Anak kost bersorak senang dan berjanji tetap menjaga ketenangan.', fx: [{ t: 'sat', to: 'all', v: 5 }, { t: 'bond', to: 'subject', v: 4, kind: 'kompromi_aturan' }] }],
      },
      {
        label: 'Pertahankan aturan demi keamanan semua penghuni',
        outcomes: [{ result: 'Penghuni yang pendiam setuju, tapi yang sering keluar agak kecewa.', fx: [{ t: 'rep', v: 1 }, { t: 'sat', to: 'subject', v: -4 }] }],
      },
    ],
    ignore: { result: 'Permintaan tak terjawab, suasana kost agak kaku beberapa hari.', fx: [{ t: 'sat', to: 'all', v: -2 }] },
  },
  {
    id: 'atr_jam_malam_longgar_knalpot',
    cat: 'keamanan',
    weight: 4,
    world: { rule: { id: 'jam_malam', maxLevel: 0 }, minTenants: 2 },
    subject: { tenant: true, neighbor: true },
    text: '{bu}, karena tak ada jam malam, hampir tiap dini hari ada motor pulang dengan suara knalpot keras membangunkan {other}.',
    choices: [
      {
        label: 'Wajibkan tuntun motor dari depan gang setelah jam 10 malam',
        outcomes: [{ result: 'Semua sepakat menuntun motor saat larut. Tidur malam jauh lebih nyenyak.', fx: [{ t: 'sat', to: 'all', v: 4 }, { t: 'stress', to: 'neighbors', v: -3 }] }],
      },
      {
        label: 'Pasang papan imbauan di gerbang saja',
        outcomes: [{ result: 'Sebagian patuh, sebagian masih lupa kalau sedang buru-buru.', fx: [{ t: 'sat', to: 'neighbors', v: 1 }, { t: 'chain', id: 'atr_jam_malam_lanjut', days: 7 }] }],
      },
    ],
    ignore: { result: 'Suara knalpot dini hari terus berulang, {other} mulai kurang tidur.', fx: [{ t: 'stress', to: 'neighbors', v: 5 }, { t: 'sat', to: 'neighbors', v: -4 }] },
  },
  {
    id: 'atr_jam_malam_lanjut',
    cat: 'sosial',
    weight: 1,
    chain: true,
    subject: { tenant: true, other: true },
    text: '{bu}, malam tadi motor {name} digeber lagi waktu masuk gerbang. {other} keluar kamar dan hampir cekcok.',
    choices: [
      {
        label: 'Mediasi keduanya dan wajibkan parkir di luar kalau pulang lewat tengah malam',
        outcomes: [{ result: '{name} minta maaf dan berjanji lebih hati-hati.', fx: [{ t: 'rift', v: 5 }, { t: 'sat', to: 'other', v: 3 }] }],
      },
      {
        label: 'Pasang peredam karet di gerbang biar tak berisik',
        cost: 90_000,
        outcomes: [{ result: 'Gerbang tak lagi berderit keras dan suasana mereda.', fx: [{ t: 'sat', to: 'all', v: 3 }] }],
      },
    ],
    ignore: { result: 'Keduanya saling buang muka di lorong setiap pagi.', fx: [{ t: 'rift', v: -8 }, { t: 'sat', to: 'other', v: -4 }] },
  },

  // 9-12: Aturan rokok
  {
    id: 'atr_rokok_ketat_balkon',
    cat: 'penghuni',
    weight: 4,
    world: { rule: { id: 'rokok', minLevel: 2 }, minTenants: 1 },
    subject: { tenant: { habit: 'merokok' } },
    text: '{bu}, tetangga mencium bau asap rokok dari area jemuran malam tadi. Diduga {name} merokok diam-diam di sana.',
    choices: [
      {
        label: 'Panggil {name} baik-baik dan ingatkan larangan merokok',
        outcomes: [{ result: '{name} mengakui dan berjanji merokok di luar area kost saja.', fx: [{ t: 'habit', to: 'subject', habit: 'merokok' }, { t: 'sat', to: 'subject', v: -3 }, { t: 'rep', v: 1 }] }],
      },
      {
        label: 'Pasang detektor asap mini di lorong',
        cost: 220_000,
        outcomes: [{ result: 'Lorong makin aman dan tidak ada lagi asap sembunyi-sembunyi.', fx: [{ t: 'habit', to: 'subject', habit: 'merokok' }, { t: 'sat', to: 'all', v: 3 }] }],
      },
    ],
    ignore: { result: 'Bau asap rokok masih sesekali tercium di dekat jemuran pakaian.', fx: [{ t: 'sat', to: 'neighbors', v: -4 }, { t: 'rep', v: -1 }] },
  },
  {
    id: 'atr_rokok_longgar_asbak',
    cat: 'perbaikan',
    weight: 4,
    world: { rule: { id: 'rokok', maxLevel: 0 }, minTenants: 2 },
    subject: { tenant: true },
    text: '{bu}, karena merokok dibebaskan, banyak puntung berserakan di pot tanaman dan selokan depan kamar {name}.',
    choices: [
      {
        label: 'Sediakan asbak pasir khusus di sudut teras',
        cost: 60_000,
        outcomes: [{ result: 'Teras jauh lebih bersih dari puntung rokok.', fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: 5 }, { t: 'sat', to: 'all', v: 2 }] }],
      },
      {
        label: 'Minta perokok bergiliran menyapu teras tiap pagi',
        outcomes: [{ result: 'Penghuni sepakat ikut menjaga kebersihan teras bersama.', fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: 3 }, { t: 'sat', to: 'subject', v: -1 }] }],
      },
    ],
    ignore: { result: 'Selokan mampet sedikit oleh puntung rokok dan tisu.', fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: -6 }] },
  },
  {
    id: 'atr_rokok_area_khusus',
    cat: 'sosial',
    weight: 4,
    world: { rule: { id: 'rokok', minLevel: 1, maxLevel: 1 }, minTenants: 2 },
    subject: { tenant: { habit: 'merokok' } },
    text: '{bu}, {name} mengusulkan sudut kecil dekat parkiran diberi bangku agar area merokok tidak mengganggu jemuran.',
    choices: [
      {
        label: 'Setuju, pasang bangku kayu kecil di dekat parkiran',
        cost: 150_000,
        outcomes: [{ result: 'Area merokok rapi dan asap tak lagi masuk ke jemuran atau kamar.', fx: [{ t: 'sat', to: 'all', v: 4 }, { t: 'bond', to: 'subject', v: 4, kind: 'area_rokok' }] }],
      },
      {
        label: 'Tetap pakai area yang sekarang, cukup geser sedikit',
        outcomes: [{ result: '{name} menurut dan berusaha berdiri agak jauh dari jemuran.', fx: [{ t: 'sat', to: 'subject', v: 1 }] }],
      },
    ],
    ignore: { result: 'Kadang asap masih terbawa angin ke arah kamar depan.', fx: [{ t: 'sat', to: 'neighbors', v: -2 }] },
  },

  // 12-15: Aturan hewan
  {
    id: 'atr_hewan_kucing_nyasar',
    cat: 'langka',
    weight: 4,
    world: { rule: { id: 'hewan', minLevel: 2 }, minTenants: 1 },
    subject: { tenant: true },
    text: '{bu}, {name} menemukan anak kucing kehujanan di depan gerbang dan memohon izin merawatnya sementara walau kost melarang hewan.',
    choices: [
      {
        label: 'Beri waktu 3 hari di kotak kardus teras sambil cari pengadopsi',
        cost: 40_000,
        outcomes: [{ result: 'Anak kucing hangat dan akhirnya diadopsi tetangga sebelah.', fx: [{ t: 'bond', to: 'subject', v: 7, kind: 'tolong_kucing' }, { t: 'sat', to: 'all', v: 3 }] }],
      },
      {
        label: 'Tolak tegas dan antar ke shelter hewan terdekat',
        outcomes: [{ result: 'Aturan kost tetap terjaga dan kucing mendapat tempat layak.', fx: [{ t: 'rep', v: 1 }, { t: 'sat', to: 'subject', v: -2 }] }],
      },
    ],
    ignore: { result: 'Anak kucing terus mengeong di luar gerbang sampai malam sebelum pergi sendiri.', fx: [{ t: 'sat', to: 'subject', v: -4 }, { t: 'stress', to: 'subject', v: 3 }] },
  },
  {
    id: 'atr_hewan_longgar_bulu',
    cat: 'perbaikan',
    weight: 4,
    world: { rule: { id: 'hewan', maxLevel: 0 }, minTenants: 2 },
    subject: { tenant: { habit: 'kucing_diam_diam' }, neighbor: true },
    text: '{bu}, karena boleh pelihara hewan, kucing {name} sering masuk ke teras kamar {other} dan meninggalkan bulu di keset.',
    choices: [
      {
        label: 'Minta {name} memandikan dan menyisir kucing lebih rutin',
        outcomes: [{ result: '{name} menurut dan membelikan keset baru untuk {other}.', fx: [{ t: 'rift', v: 3 }, { t: 'room', to: 'all', field: 'cleanliness', v: 2 }] }],
      },
      {
        label: 'Pasang pembatas kawat kecil di lorong',
        cost: 120_000,
        outcomes: [{ result: 'Kucing tetap bisa bermain di area {name} tanpa masuk kamar tetangga.', fx: [{ t: 'sat', to: 'neighbors', v: 4 }, { t: 'sat', to: 'subject', v: 2 }] }],
      },
    ],
    ignore: { result: 'Bulu kucing menumpuk dan {other} mulai bersin-bersin.', fx: [{ t: 'rift', v: -6 }, { t: 'sat', to: 'neighbors', v: -4 }] },
  },
  {
    id: 'atr_hewan_kandang_bau',
    cat: 'penghuni',
    weight: 4,
    world: { rule: { id: 'hewan', maxLevel: 1 }, minTenants: 1 },
    subject: { tenant: { habit: 'kucing_diam_diam' } },
    text: '{bu}, pasir kotak kucing milik {name} sudah tiga hari belum diganti dan baunya mulai tercium dari koridor.',
    choices: [
      {
        label: 'Tegur lembut dan bantu belikan pasir wangi sekali ini',
        cost: 45_000,
        outcomes: [{ result: '{name} langsung membersihkan kotak pasirnya dan merasa tertolong.', fx: [{ t: 'room', to: 'subject', field: 'cleanliness', v: 10 }, { t: 'bond', to: 'subject', v: 3, kind: 'pasir_kucing' }] }],
      },
      {
        label: 'Beri batas waktu 2 jam untuk membersihkan',
        outcomes: [{ result: 'Kotak pasir langsung dibersihkan dengan cepat.', fx: [{ t: 'room', to: 'subject', field: 'cleanliness', v: 8 }, { t: 'sat', to: 'subject', v: -2 }] }],
      },
    ],
    ignore: { result: 'Bau menyengat bertahan dua hari dan tetangga mengomel.', fx: [{ t: 'room', to: 'subject', field: 'cleanliness', v: -10 }, { t: 'sat', to: 'neighbors', v: -5 }] },
  },

  // 15-20: Aturan masak
  {
    id: 'atr_masak_dilarang_ricecooker',
    cat: 'penghuni',
    weight: 4,
    world: { rule: { id: 'masak', minLevel: 1 }, minTenants: 1 },
    subject: { tenant: { habit: 'masak_di_kamar' } },
    text: '{bu}, tercium aroma tumis bawang dari {room} milik {name}, padahal memasak di kamar dilarang keras.',
    choices: [
      {
        label: 'Ingatkan aturan dan tawarkan piring kalau mau makan di ruang tengah',
        outcomes: [{ result: '{name} agak malu dan berjanji memakai dapur umum atau beli di luar.', fx: [{ t: 'habit', to: 'subject', habit: 'masak_di_kamar' }, { t: 'sat', to: 'subject', v: -2 }, { t: 'rep', v: 1 }] }],
      },
      {
        label: 'Cek colokan listrik {room} supaya aman dari korsleting',
        outcomes: [{ result: 'Colokan aman, {name} mengerti risiko kebakaran kalau masak di kamar.', fx: [{ t: 'habit', to: 'subject', habit: 'masak_di_kamar' }, { t: 'room', to: 'subject', field: 'condition', v: 2 }] }],
      },
    ],
    ignore: { result: 'Dinding dekat colokan {room} mulai agak menghitam oleh uap minyak.', fx: [{ t: 'room', to: 'subject', field: 'cleanliness', v: -6 }, { t: 'room', to: 'subject', field: 'condition', v: -3 }] },
  },
  {
    id: 'atr_masak_bebas_tagihan_gas',
    cat: 'ekonomi',
    weight: 4,
    world: { rule: { id: 'masak', maxLevel: 0 }, minTenants: 2 },
    subject: { tenant: { habit: 'masak_di_kamar' } },
    text: '{bu}, karena boleh masak bebas, pemakaian kompor listrik di kamar {name} dan lainnya bikin token bulan ini boros sekali.',
    choices: [
      {
        label: 'Ajak patungan ringan atau dorong masak bersama di dapur',
        outcomes: [{ result: 'Penghuni setuju berbagi lauk supaya tidak semua menyalakan kompor sendiri.', fx: [{ t: 'sat', to: 'all', v: 3 }, { t: 'chain', id: 'atr_masak_lanjut', days: 8 }] }],
      },
      {
        label: 'Pasang poster hemat listrik di tiap pintu kamar',
        cost: 50_000,
        outcomes: [{ result: 'Pemakaian kompor listrik agak berkurang minggu ini.', fx: [{ t: 'money', v: 80_000 }, { t: 'sat', to: 'all', v: -1 }] }],
      },
    ],
    ignore: { result: 'Tagihan listrik membengkak tanpa penghematan berarti.', fx: [{ t: 'flag', key: 'listrik_naik', days: 15 }] },
  },
  {
    id: 'atr_masak_lanjut',
    cat: 'sosial',
    weight: 1,
    chain: true,
    subject: { tenant: true },
    text: '{bu}, ide masak bareng yang {bu} bilang kemarin ternyata seru! {name} dan penghuni lain mau bikin acara masak sayur lodeh sore ini.',
    choices: [
      {
        label: 'Sumbang kerupuk dan sambal biar makin meriah',
        cost: 60_000,
        outcomes: [{ result: 'Semua makan lahap di teras, suasana kost terasa seperti keluarga.', fx: [{ t: 'sat', to: 'all', v: 5 }, { t: 'bond', to: 'all', v: 4, kind: 'masak_bareng' }] }],
      },
      {
        label: 'Titip pesan agar dapur dibersihkan setelah selesai',
        outcomes: [{ result: 'Acara berjalan lancar dan dapur kembali kinclong sebelum malam.', fx: [{ t: 'sat', to: 'all', v: 3 }, { t: 'room', to: 'all', field: 'cleanliness', v: 3 }] }],
      },
    ],
    ignore: { result: 'Mereka tetap masak bareng dengan heboh dan sisa minyak agak belepotan.', fx: [{ t: 'sat', to: 'all', v: 2 }, { t: 'room', to: 'all', field: 'cleanliness', v: -3 }] },
  },
  {
    id: 'atr_masak_asap_goreng_ikan',
    cat: 'penghuni',
    weight: 4,
    world: { rule: { id: 'masak', maxLevel: 1 }, minTenants: 2 },
    subject: { tenant: { habit: 'masak_di_kamar' }, neighbor: true },
    text: '{bu}, {name} menggoreng ikan asin di kamar dan asapnya masuk ke {room} sebelah. {other} protes bajunya yang dijemur jadi bau!',
    choices: [
      {
        label: 'Minta {name} buka jendela dan nyalakan kipas ke arah luar',
        outcomes: [{ result: 'Asap cepat hilang dan {name} minta maaf ke {other}.', fx: [{ t: 'rift', v: 2 }, { t: 'sat', to: 'neighbors', v: 2 }] }],
      },
      {
        label: 'Pasang exhaust fan kecil di lorong',
        cost: 280_000,
        outcomes: [{ result: 'Sirkulasi udara jauh lebih baik, bau masakan cepat terbuang.', fx: [{ t: 'sat', to: 'all', v: 4 }, { t: 'room', to: 'all', field: 'condition', v: 2 }] }],
      },
    ],
    ignore: { result: 'Bau ikan asin menempel di tirai koridor sampai besok.', fx: [{ t: 'rift', v: -6 }, { t: 'room', to: 'all', field: 'cleanliness', v: -4 }] },
  },
  {
    id: 'atr_aturan_rapat_evaluasi',
    cat: 'sosial',
    weight: 4,
    world: { minTenants: 3, minDay: 30 },
    subject: { tenant: true },
    text: '{bu}, penghuni mengusulkan rapat singkat evaluasi aturan {kost} bulan ini supaya semuanya merasa adil dan nyaman.',
    choices: [
      {
        label: 'Dengarkan masukan mereka sambil suguhkan teh hangat',
        cost: 70_000,
        outcomes: [{ result: 'Diskusi berjalan hangat dan semua lebih memahami alasan tiap aturan.', fx: [{ t: 'sat', to: 'all', v: 4 }, { t: 'rep', v: 2 }, { t: 'chain', id: 'atr_aturan_rapat_lanjut', days: 10 }] }],
      },
      {
        label: 'Jelaskan aturan berlaku demi kebaikan bersama lewat pesan grup',
        outcomes: [{ result: 'Penghuni membaca penjelasan {bu} dan diskusi selesai cepat.', fx: [{ t: 'sat', to: 'all', v: 1 }] }],
      },
    ],
    ignore: { result: 'Rencana rapat tertunda, sebagian penghuni menganggap masukan mereka diabaikan.', fx: [{ t: 'sat', to: 'all', v: -3 }] },
  },
  {
    id: 'atr_aturan_rapat_lanjut',
    cat: 'sosial',
    weight: 1,
    chain: true,
    subject: { tenant: true },
    text: 'Setelah rapat kemarin, {name} sukarela merapikan papan tata tertib di depan agar terlihat lebih rapi dan ramah.',
    choices: [
      {
        label: 'Berikan apresiasi kecil dan pasang papan di dekat pintu masuk',
        cost: 50_000,
        outcomes: [{ result: 'Papan tata tertib baru terlihat cantik dan dipatuhi anak kost.', fx: [{ t: 'rep', v: 2 }, { t: 'bond', to: 'subject', v: 5, kind: 'apresiasi_aturan' }] }],
      },
      {
        label: 'Ucapkan terima kasih di depan penghuni lain',
        outcomes: [{ result: '{name} tersenyum bangga dan suasana kost terasa makin guyub.', fx: [{ t: 'sat', to: 'all', v: 3 }] }],
      },
    ],
    ignore: { result: 'Kertas tata tertib masih tersimpan di meja depan.', fx: [{ t: 'sat', to: 'subject', v: -1 }] },
  },
]);
