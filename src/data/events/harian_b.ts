import { defineEvents } from '../../engine/events/define';

export default defineEvents([
  // =========================================================================
  // PENGHUNI (18 acak + 3 lanjutan)
  // =========================================================================
  {
    id: 'hb_kiriman_paket_makanan',
    cat: 'penghuni',
    weight: 4,
    world: { minTenants: 2 },
    subject: { tenant: true },
    text: '{bu}, {name} baru dapat kiriman oleh-oleh keripik dan sambal dari kampung halaman dan mau berbagi ke anak kost serta {bu}!',
    choices: [
      {
        label: 'Ajak kumpul sebentar di ruang tengah sambil bikin teh manis',
        cost: 35_000,
        outcomes: [{ result: 'Penghuni ngobrol santai menikmati oleh-oleh. Kost terasa makin hangat.', fx: [{ t: 'sat', to: 'all', v: 4 }, { t: 'bond', to: 'subject', v: 5, kind: 'berbagi_oleh_oleh' }] }],
      },
      {
        label: 'Ucapkan terima kasih dan simpan sebagian untuk yang pulang malam',
        outcomes: [{ result: 'Semua kebagian bagian oleh-oleh meski tak bertemu langsung.', fx: [{ t: 'sat', to: 'all', v: 2 }, { t: 'bond', to: 'subject', v: 3, kind: 'terima_oleh_oleh' }] }],
      },
    ],
    ignore: { result: 'Sebagian makanan tetap dibagikan {name} ke tetangga kamar terdekat.', fx: [{ t: 'sat', to: 'neighbors', v: 2 }] },
  },
  {
    id: 'hb_kunci_tertinggal_dalam',
    cat: 'penghuni',
    weight: 4,
    subject: { tenant: true },
    text: '{bu}, {sorry}! {name} habis ambil handuk di jemuran dan pintu {room} kebanting ketutup angin, sementara kunci tertinggal di dalam!',
    choices: [
      {
        label: 'Ambilkan kunci cadangan dan bantu buka pintunya',
        outcomes: [{ result: 'Pintu langsung terbuka. {name} lega sekali tak perlu panggil tukang.', fx: [{ t: 'bond', to: 'subject', v: 5, kind: 'kunci_cadangan' }, { t: 'sat', to: 'subject', v: 4 }] }],
      },
      {
        label: 'Panggil tukang kunci keliling karena kunci cadangan terselip',
        cost: 80_000,
        outcomes: [{ result: 'Tukang kunci membuka pintu dalam sepuluh menit tanpa merusak daun pintu.', fx: [{ t: 'sat', to: 'subject', v: 2 }, { t: 'room', to: 'subject', field: 'condition', v: -1 }] }],
      },
    ],
    ignore: { result: '{name} terpaksa mencongkel jendela dengan penggaris dan hampir terlambat.', fx: [{ t: 'stress', to: 'subject', v: 6 }, { t: 'sat', to: 'subject', v: -4 }] },
  },
  {
    id: 'hb_alarm_pagi_bunyi_terus',
    cat: 'penghuni',
    weight: 4,
    world: { minTenants: 2 },
    subject: { tenant: true, neighbor: true },
    text: '{bu}, HP {name} berbunyi alarm keras sejak jam lima pagi tapi orangnya sudah berangkat lebih dulu! {other} di kamar sebelah pusing mendengarnya.',
    choices: [
      {
        label: 'Hubungi {name} minta izin masuk matikan alarmnya',
        outcomes: [{ result: '{name} mengizinkan lewat chat dan alarm langsung dimatikan. {other} lega.', fx: [{ t: 'sat', to: 'neighbors', v: 4 }, { t: 'rift', v: 2 }] }],
      },
      {
        label: 'Tunggu sampai alarm berhenti sendiri sambil minta {other} sabar',
        outcomes: [{ result: 'Alarm akhirnya mati setelah setengah jam, meski {other} sudah keburu bangun.', fx: [{ t: 'sat', to: 'neighbors', v: -3 }, { t: 'stress', to: 'neighbors', v: 3 }] }],
      },
    ],
    ignore: { result: 'Suara alarm berulang sampai baterai HP habis dan bikin lorong ribut.', fx: [{ t: 'rift', v: -6 }, { t: 'sat', to: 'neighbors', v: -5 }] },
  },
  {
    id: 'hb_motor_mogok_pagi',
    cat: 'penghuni',
    weight: 4,
    subject: { tenant: { occupation: ['ojol', 'karyawan', 'pekerja_pabrik'] } },
    text: '{bu}, motor {name} tidak mau distarter pagi ini padahal dia harus kejar absen. Wajahnya panik di parkiran.',
    choices: [
      {
        label: 'Bantu dorong bersama atau talangi ongkos ojek darurat',
        cost: 50_000,
        outcomes: [{ result: '{name} berhasil sampai tepat waktu dan berterima kasih tak henti-henti.', fx: [{ t: 'bond', to: 'subject', v: 8, kind: 'tolong_berangkat' }, { t: 'sat', to: 'subject', v: 5 }] }],
      },
      {
        label: 'Pinjami kabel jumper atau obeng dari kotak perkakas',
        outcomes: [{ result: 'Setelah utak-atik sepuluh menit, motor mau menyala pelan.', fx: [{ t: 'bond', to: 'subject', v: 4, kind: 'pinjam_alat' }, { t: 'sat', to: 'subject', v: 3 }] }],
      },
    ],
    ignore: { result: '{name} terlambat kerja dan kena tegur atasan karena bingung cari tumpangan.', fx: [{ t: 'stress', to: 'subject', v: 6 }, { t: 'sat', to: 'subject', v: -4 }] },
  },
  {
    id: 'hb_pinjam_setrika_rusak',
    cat: 'penghuni',
    weight: 4,
    subject: { tenant: true },
    text: '{bu}, {sorry}... setrika bersama di {kost} kabelnya terkelupas saat dipakai {name} pagi ini.',
    choices: [
      {
        label: 'Beli setrika baru yang aman dengan pemutus otomatis',
        cost: 160_000,
        outcomes: [{ result: 'Anak kost senang pakai setrika baru yang cepat panas dan aman.', fx: [{ t: 'sat', to: 'all', v: 4 }, { t: 'bond', to: 'subject', v: 3, kind: 'setrika_baru' }] }],
      },
      {
        label: 'Ganti kabelnya di tukang servis elektronik dekat gang',
        cost: 45_000,
        outcomes: [{ result: 'Setrika kembali berfungsi aman tanpa keluar banyak biaya.', fx: [{ t: 'sat', to: 'all', v: 2 }] }],
      },
    ],
    ignore: { result: 'Setrika tak bisa dipakai dan anak kost berangkat dengan baju agak kusut.', fx: [{ t: 'sat', to: 'all', v: -3 }] },
  },
  {
    id: 'hb_lembur_shift_malam_lelah',
    cat: 'penghuni',
    weight: 4,
    subject: { tenant: { occupation: ['perawat', 'pekerja_pabrik'] } },
    text: '{name} baru pulang shift malam dengan muka pucat dan hampir ketiduran di kursi teras {kost}.',
    choices: [
      {
        label: 'Buatkan teh manis hangat dan ingatkan istirahat di kamar',
        cost: 20_000,
        outcomes: [{ result: '{name} tersenyum tulus lalu masuk kamar untuk istirahat nyenyak.', fx: [{ t: 'bond', to: 'subject', v: 6, kind: 'perhatian_shift' }, { t: 'stress', to: 'subject', v: -5 }] }],
      },
      {
        label: 'Tepuk bahunya pelan agar tidak masuk angin di teras',
        outcomes: [{ result: '{name} terbangun, mengucap terima kasih, lalu langsung ke kamar.', fx: [{ t: 'bond', to: 'subject', v: 3, kind: 'sapa_shift' }, { t: 'sat', to: 'subject', v: 2 }] }],
      },
    ],
    ignore: { result: '{name} tertidur sejam di teras yang dingin dan bangun dengan badan pegal.', fx: [{ t: 'stress', to: 'subject', v: 4 }, { t: 'sick', to: 'subject', days: 2 }] },
  },
  {
    id: 'hb_kamar_bau_apek_lembap',
    cat: 'penghuni',
    weight: 4,
    world: { minTenants: 1 },
    subject: { tenant: true, room: { cleanBelow: 65 } },
    text: '{bu}, dari {room} milik {name} tercium bau lembap apek karena handuk basah sering digantung di dalam kamar tanpa dijemur.',
    choices: [
      {
        label: 'Berikan kapur serap lembap dan ingatkan jemur di luar',
        cost: 40_000,
        outcomes: [{ result: '{room} langsung lebih segar dan {name} mulai rajin menjemur handuk.', fx: [{ t: 'room', to: 'subject', field: 'cleanliness', v: 12 }, { t: 'sat', to: 'subject', v: 3 }] }],
      },
      {
        label: 'Minta {name} buka jendela kamar setiap pagi selama dua jam',
        outcomes: [{ result: 'Udara kamar bertukar dan bau apek berangsur hilang.', fx: [{ t: 'room', to: 'subject', field: 'cleanliness', v: 6 }] }],
      },
    ],
    ignore: { result: 'Jamur tipis mulai muncul di sudut dinding {room}.', fx: [{ t: 'room', to: 'subject', field: 'cleanliness', v: -8 }, { t: 'room', to: 'subject', field: 'condition', v: -3 }] },
  },
  {
    id: 'hb_naksir_baru_awal',
    cat: 'penghuni',
    weight: 3,
    world: { minTenants: 2 },
    subject: { tenant: true, other: true, relation: { min: 15 } },
    text: 'Belakangan {name} dan {other} sering kelihatan ngobrol lama di teras sambil tertawa kecil. Anak kost lain mulai goda-godain.',
    choices: [
      {
        label: 'Senyum saja dan biarkan mereka akrab secara wajar',
        outcomes: [{ result: 'Suasana di {kost} jadi ceria melihat keduanya makin dekat.', fx: [{ t: 'rift', v: 8 }, { t: 'sat', to: 'subject', v: 3 }, { t: 'chain', id: 'hb_naksir_lanjut', days: 12 }] }],
      },
      {
        label: 'Ingatkan halus agar tetap menjaga batas ruang tamu dan jam malam',
        outcomes: [{ result: 'Keduanya mengangguk sopan dan tetap akrab tanpa melanggar aturan.', fx: [{ t: 'rift', v: 4 }, { t: 'rep', v: 1 }] }],
      },
    ],
    ignore: { result: 'Mereka tetap sering mengobrol berdua setiap sore di bangku teras.', fx: [{ t: 'rift', v: 5 }] },
  },
  {
    id: 'hb_naksir_lanjut',
    cat: 'sosial',
    weight: 1,
    chain: true,
    subject: { tenant: true, other: true },
    text: '{bu}, {name} dan {other} rupanya resmi jadian! Mereka bawa martabak manis buat syukuran kecil ke ruang tengah.',
    choices: [
      {
        label: 'Doakan langgeng dan nikmati martabak bareng anak kost',
        outcomes: [{ result: 'Semua makan martabak gembira, suasana kost hangat sekali.', fx: [{ t: 'sat', to: 'all', v: 5 }, { t: 'rift', v: 6 }] }],
      },
      {
        label: 'Ucapkan selamat sambil titip pesan jaga ketertiban kost',
        outcomes: [{ result: 'Keduanya tersipu dan berjanji selalu jaga sikap di lingkungan kost.', fx: [{ t: 'sat', to: 'subject', v: 3 }, { t: 'rep', v: 1 }] }],
      },
    ],
    ignore: { result: 'Martabak dimakan ramai-ramai penghuni lain dengan penuh canda.', fx: [{ t: 'sat', to: 'all', v: 3 }] },
  },
  {
    id: 'hb_freelancer_deadline_listrik',
    cat: 'penghuni',
    weight: 4,
    subject: { tenant: { occupation: ['freelancer'] } },
    text: '{bu}, {name} lagi kejar deadline klien luar negeri dan khawatir koneksi Wi-Fi putus atau colokan tidak stabil.',
    choices: [
      {
        label: 'Restart router supaya segar dan beri perpanjangan kabel bagus',
        cost: 65_000,
        outcomes: [{ result: 'Koneksi lancar jaya sampai presentasi selesai. {name} sangat berterima kasih.', fx: [{ t: 'bond', to: 'subject', v: 6, kind: 'dukung_kerja' }, { t: 'sat', to: 'subject', v: 5 }] }],
      },
      {
        label: 'Tawarkan duduk di dekat router di ruang tengah sementara',
        outcomes: [{ result: 'Sinyal penuh! Pekerjaan {name} selesai tepat waktu.', fx: [{ t: 'bond', to: 'subject', v: 3, kind: 'pinjam_ruang' }, { t: 'sat', to: 'subject', v: 3 }] }],
      },
    ],
    ignore: { result: 'Koneksi sempat melambat saat rapat online dan bikin {name} stres.', fx: [{ t: 'stress', to: 'subject', v: 5 }, { t: 'sat', to: 'subject', v: -3 }] },
  },
  {
    id: 'hb_anak_kost_ultah_sederhana',
    cat: 'penghuni',
    weight: 4,
    world: { minTenants: 2 },
    subject: { tenant: true },
    text: 'Hari ini ternyata ulang tahun {name}, tapi dia jauh dari keluarga dan hanya beli roti tawar di kamar.',
    choices: [
      {
        label: 'Belikan kue sederhana dan ajak penghuni ucapkan selamat',
        cost: 90_000,
        outcomes: [{ result: '{name} terharu sampai lupa rasa rindu kampungnya malam ini.', fx: [{ t: 'bond', to: 'subject', v: 9, kind: 'ultah_kost' }, { t: 'sat', to: 'all', v: 4 }] }],
      },
      {
        label: 'Kirim pesan selamat hangat dan sebut di grup kost',
        outcomes: [{ result: 'Anak kost ramai mengucapkan selamat di grup dan {name} tersenyum senang.', fx: [{ t: 'bond', to: 'subject', v: 4, kind: 'ucap_ultah' }, { t: 'sat', to: 'subject', v: 3 }] }],
      },
    ],
    ignore: { result: '{name} merayakan ulang tahunnya dalam diam sambil menelepon ibu di kampung.', fx: [{ t: 'stress', to: 'subject', v: 3 }] },
  },
  {
    id: 'hb_lupa_matikan_kran_bak',
    cat: 'penghuni',
    weight: 4,
    subject: { tenant: true },
    text: '{bu}, {name} lupa menutup keran bak mandi sebelum keluar, air meluap membasahi lantai hingga meluber ke lorong!',
    choices: [
      {
        label: 'Segera tutup keran, pel bareng, dan ingatkan pakai nada ramah',
        outcomes: [{ result: '{name} langsung minta maaf dan ikut mengepel sampai kering.', fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: 2 }, { t: 'sat', to: 'subject', v: 1 }] }],
      },
      {
        label: 'Pasang pelampung otomatis di bak mandi biar tak luber lagi',
        cost: 120_000,
        outcomes: [{ result: 'Bak mandi kini otomatis berhenti kalau penuh, aman dari lupa.', fx: [{ t: 'room', to: 'all', field: 'condition', v: 3 }, { t: 'sat', to: 'all', v: 3 }] }],
      },
    ],
    ignore: { result: 'Air menggenang luas hingga merembes ke depan dua kamar lain.', fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: -7 }, { t: 'sat', to: 'neighbors', v: -4 }] },
  },
  {
    id: 'hb_pinjam_uang_pulang_kampung',
    cat: 'penghuni',
    weight: 3,
    world: { minCash: 400_000 },
    subject: { tenant: { minLivedMonths: 2 } },
    text: '{bu}, {sorry}... ada urusan keluarga mendadak di kampung. {name} butuh pinjam ongkos tiket Rp300 ribu dan janji ganti pas gajian.',
    choices: [
      {
        label: 'Pinjami Rp300 ribu tanpa bunga, doakan urusan keluarga lancar',
        cost: 300_000,
        outcomes: [{ result: '{name} sangat berterima kasih dan berjanji tak akan lupa kebaikan {bu}.', fx: [{ t: 'bond', to: 'subject', v: 10, kind: 'pinjam_tiket' }, { t: 'chain', id: 'hb_bayar_tiket_lanjut', days: 15 }] }],
      },
      {
        label: 'Tolak halus karena kas kost juga pas-pasan',
        outcomes: [{ result: '{name} mengerti dan mencoba cari pinjaman ke kerabatnya.', fx: [{ t: 'sat', to: 'subject', v: -2 }] }],
      },
    ],
    ignore: { result: '{name} terpaksa meminjam lewat aplikasi daring dengan bunga tinggi.', fx: [{ t: 'stress', to: 'subject', v: 6 }] },
  },
  {
    id: 'hb_bayar_tiket_lanjut',
    cat: 'penghuni',
    weight: 1,
    chain: true,
    subject: { tenant: true },
    text: '{bu}, {name} baru kembali dari kampung dan langsung menyerahkan uang pinjaman Rp300 ribu kemarin beserta sekotak kue oleh-oleh.',
    choices: [
      {
        label: 'Terima uangnya dan bagikan kuenya ke anak kost',
        outcomes: [{ result: 'Kepercayaan antara {bu} dan {name} makin kuat. Anak kost ikut ceria.', fx: [{ t: 'money', v: 300_000 }, { t: 'bond', to: 'subject', v: 5, kind: 'tepati_janji' }, { t: 'sat', to: 'all', v: 3 }] }],
      },
      {
        label: 'Terima pelunasannya dan tanyakan kabar keluarga di kampung',
        outcomes: [{ result: '{name} senang bercerita bahwa keluarganya sudah baik-baik saja.', fx: [{ t: 'money', v: 300_000 }, { t: 'sat', to: 'subject', v: 4 }] }],
      },
    ],
    ignore: { result: '{name} menitipkan amplop pelunasan di bawah pintu meja depan.', fx: [{ t: 'money', v: 300_000 }] },
  },
  {
    id: 'hb_ketinggalan_dompet_ojol',
    cat: 'penghuni',
    weight: 4,
    subject: { tenant: true },
    text: '{bu}, pesanan makanan {name} sudah tiba di depan gerbang, tapi dia lagi di kamar mandi dan belum bayar tunai!',
    choices: [
      {
        label: 'Talangi dulu ke abang ojolnya supaya makanan tidak dingin',
        cost: 40_000,
        outcomes: [{ result: 'Sepuluh menit kemudian {name} mengganti uangnya sambil tertawa malu.', fx: [{ t: 'money', v: 40_000 }, { t: 'bond', to: 'subject', v: 4, kind: 'talangi_ojol' }, { t: 'sat', to: 'subject', v: 3 }] }],
      },
      {
        label: 'Minta abang ojol tunggu lima menit di kursi teras',
        outcomes: [{ result: '{name} keluar buru-buru membayar sendiri, abang ojol mengerti.', fx: [{ t: 'sat', to: 'subject', v: 1 }] }],
      },
    ],
    ignore: { result: 'Abang ojol menunggu lama dan kesal memberi rating rendah ke alamat kost.', fx: [{ t: 'sat', to: 'subject', v: -3 }, { t: 'rep', v: -1 }] },
  },
  {
    id: 'hb_gitar_sore_akrab',
    cat: 'penghuni',
    weight: 4,
    world: { minTenants: 2 },
    subject: { tenant: { habit: 'main_gitar_malam' } },
    text: 'Sore cerah ini {name} main gitar akustik pelan di teras. Beberapa penghuni malah ikut duduk menyanyi santai.',
    choices: [
      {
        label: 'Sajikan teh hangat dan kacang rebus biar makin akrab',
        cost: 45_000,
        outcomes: [{ result: 'Sore yang syahdu! Anak kost bercanda dan hubungan antar penghuni makin dekat.', fx: [{ t: 'sat', to: 'all', v: 4 }, { t: 'bond', to: 'all', v: 3, kind: 'gitaran_sore' }] }],
      },
      {
        label: 'Nikmati dari teras sambil ingatkan berhenti sebelum magrib',
        outcomes: [{ result: 'Mereka patuh berhenti saat azan magrib berkumandang.', fx: [{ t: 'sat', to: 'all', v: 2 }, { t: 'rep', v: 1 }] }],
      },
    ],
    ignore: { result: 'Mereka bernyanyi sampai senja lalu masuk kamar masing-masing.', fx: [{ t: 'sat', to: 'all', v: 2 }] },
  },
  {
    id: 'hb_sepatu_hujan_basah_lorong',
    cat: 'penghuni',
    weight: 4,
    world: { season: 'hujan', minTenants: 2 },
    subject: { tenant: true },
    text: '{bu}, sepatu basah {name} ditinggal di depan pintu lorong sampai air lumpurnya mengotori keset bersama.',
    choices: [
      {
        label: 'Sediakan rak sepatu bertingkat dengan tatakan air di teras',
        cost: 110_000,
        outcomes: [{ result: 'Semua sepatu basah tertata rapi di rak dan lorong tetap bersih.', fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: 5 }, { t: 'sat', to: 'all', v: 3 }] }],
      },
      {
        label: 'Minta {name} taruh sepatunya di koran bekas di sudut luar',
        outcomes: [{ result: '{name} langsung memindahkan sepatunya dan mengepel noda lumpur.', fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: 2 }] }],
      },
    ],
    ignore: { result: 'Jejak lumpur terbawa ke sepanjang lorong dan kamar mandi.', fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: -6 }] },
  },
  {
    id: 'hb_laptop_tertinggal_ruang_tengah',
    cat: 'penghuni',
    weight: 3,
    subject: { tenant: true },
    text: 'Malam sudah larut, tapi laptop dan dompet {name} tertinggal di meja ruang tengah tanpa ada orang di sana.',
    choices: [
      {
        label: 'Amankan ke dalam rumah dan kirim pesan ke {name}',
        outcomes: [{ result: 'Paginya {name} datang gugup dan lega barangnya aman di tangan {bu}.', fx: [{ t: 'bond', to: 'subject', v: 7, kind: 'amankan_laptop' }, { t: 'rep', v: 1 }] }],
      },
      {
        label: 'Ketuk {room} sekarang juga untuk mengembalikannya langsung',
        outcomes: [{ result: '{name} kaget baru sadar ketiduran dan sangat berterima kasih.', fx: [{ t: 'bond', to: 'subject', v: 6, kind: 'ketuk_laptop' }, { t: 'sat', to: 'subject', v: 3 }] }],
      },
    ],
    ignore: { result: 'Untungnya tak ada orang luar masuk, tapi {name} panik setengah mati waktu bangun.', fx: [{ t: 'stress', to: 'subject', v: 6 }] },
  },
  {
    id: 'hb_kulkas_penuh_makanan_basi',
    cat: 'penghuni',
    weight: 4,
    world: { minTenants: 2 },
    subject: { tenant: true },
    text: '{bu}, rak dapur atau kotak simpan di ruang tengah berbau asam. Ternyata ada sisa sayur milik {name} yang lupa dibuang berminggu-minggu.',
    choices: [
      {
        label: 'Ajak kerja bakti bersihkan area makan sambil beri label tanggal',
        cost: 30_000,
        outcomes: [{ result: 'Area makan kembali wangi dan anak kost sepakat rutin cek makanan tiap minggu.', fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: 7 }, { t: 'sat', to: 'all', v: 3 }] }],
      },
      {
        label: 'Minta {name} langsung membuang wadahnya dan mencuci bersih',
        outcomes: [{ result: '{name} malu dan langsung membereskannya dalam sepuluh menit.', fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: 4 }, { t: 'sat', to: 'subject', v: -2 }] }],
      },
    ],
    ignore: { result: 'Bau asam bertahan berhari-hari sampai lalat buah berdatangan.', fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: -8 }, { t: 'sat', to: 'all', v: -3 }] },
  },
  {
    id: 'hb_penghuni_demam_sendirian',
    cat: 'penghuni',
    weight: 4,
    subject: { tenant: true },
    text: '{bu}, {name} tidak keluar kamar seharian. Waktu dicek, badannya demam tinggi dan dia kehabisan obat serta makan.',
    choices: [
      {
        label: 'Belikan bubur hangat, parasetamol, dan air minum',
        cost: 60_000,
        outcomes: [{ result: '{name} terharu sampai bilang {bu} sudah seperti orang tuanya sendiri.', fx: [{ t: 'bond', to: 'subject', v: 10, kind: 'rawat_demam' }, { t: 'sat', to: 'subject', v: 6 }, { t: 'sick', to: 'subject', days: 2 }] }],
      },
      {
        label: 'Antarkan air hangat dan minta tetangga kamar ikut memantau',
        outcomes: [{ result: 'Teman sebelah ikut menengok sehingga {name} tak merasa sendirian.', fx: [{ t: 'bond', to: 'subject', v: 5, kind: 'pantau_sakit' }, { t: 'sick', to: 'subject', days: 3 }] }],
      },
    ],
    ignore: { result: '{name} menggigil sendirian sampai besok pagi sebelum sempat ke klinik.', fx: [{ t: 'sick', to: 'subject', days: 5 }, { t: 'sat', to: 'subject', v: -6 }] },
  },
  {
    id: 'hb_lomba_masak_mie_tengah_malam',
    cat: 'penghuni',
    weight: 1,
    chain: true,
    subject: { tenant: true, other: true },
    text: 'Gara-gara kerja bakti beres-beres kemarin, {name} dan {other} malah jadi akrab dan bikin "kompetisi mi instan paling enak" di dapur!',
    choices: [
      {
        label: 'Jadi juri dan traktir telur serta sawi buat semua peserta',
        cost: 50_000,
        outcomes: [{ result: 'Semua ketawa ngakak mencicipi kreasi mi masing-masing. Akrab sekali!', fx: [{ t: 'sat', to: 'all', v: 5 }, { t: 'rift', v: 8 }] }],
      },
      {
        label: 'Ikut mencicipi sedikit dan ingatkan cuci wajan setelah selesai',
        outcomes: [{ result: 'Keduanya semangat memasak lalu mencuci bersih semua alat dapur.', fx: [{ t: 'sat', to: 'all', v: 3 }, { t: 'rift', v: 5 }] }],
      },
    ],
    ignore: { result: 'Mereka seru sendiri sambil makan mi berdua dan tertawa pelan.', fx: [{ t: 'rift', v: 4 }, { t: 'sat', to: 'subject', v: 2 }] },
  },

  // =========================================================================
  // SOSIAL (10 acak + 2 lanjutan)
  // =========================================================================
  {
    id: 'hb_konflik_parkir_mepet',
    cat: 'sosial',
    weight: 4,
    world: { minTenants: 2 },
    subject: { tenant: true, other: true, relation: { max: -15 } },
    text: '{bu}, {name} dan {other} adu mulut di parkiran! Motor {other} katanya selalu diparkir mepet sampai spion {name} tergores.',
    choices: [
      {
        label: 'Buat garis cat batas parkir tiap motor biar adil dan rapi',
        cost: 70_000,
        outcomes: [{ result: 'Garis parkir rapi sekali, keduanya berhenti bertengkar soal ruang motor.', fx: [{ t: 'rift', v: 8 }, { t: 'sat', to: 'all', v: 3 }] }],
      },
      {
        label: 'Tukar posisi parkir mereka dan ingatkan saling tenggang rasa',
        outcomes: [{ result: 'Keduanya menurut meski masih agak dingin satu sama lain.', fx: [{ t: 'rift', v: 3 }, { t: 'sat', to: 'subject', v: 1 }] }],
      },
    ],
    ignore: { result: 'Motor mereka saling berhimpitan lagi besoknya dan cekcok makin panas.', fx: [{ t: 'rift', v: -8 }, { t: 'stress', to: 'subject', v: 4 }] },
  },
  {
    id: 'hb_arisan_ibu_rt_di_kost',
    cat: 'sosial',
    weight: 4,
    world: { minTenants: 2 },
    from: 'Bu Sri (tetangga)',
    text: 'Permisi {bu}, arisan ibu-ibu RT minggu ini kebagian giliran rumah dekat sini. Boleh numpang pakai teras depan {kost}?',
    choices: [
      {
        label: 'Boleh banget! Siapkan teh dan kue pasar buat ibu-ibu',
        cost: 120_000,
        outcomes: [{ result: 'Ibu-ibu RT senang melihat {kost} bersih dan asri. Banyak yang memuji!', fx: [{ t: 'rep', v: 3 }, { t: 'flag', key: 'promo', days: 14 }] }],
      },
      {
        label: 'Boleh pakai teras, cukup sediakan kursi dan air minum',
        outcomes: [{ result: 'Arisan berjalan lancar dan hubungan dengan warga makin baik.', fx: [{ t: 'rep', v: 2 }] }],
      },
    ],
    ignore: { result: 'Arisan dipindah ke balai RT karena tidak ada jawaban.', fx: [{ t: 'rep', v: -1 }] },
  },
  {
    id: 'hb_gosip_grup_wa_panas',
    cat: 'sosial',
    weight: 4,
    world: { minTenants: 3 },
    subject: { tenant: true, other: true, relation: { max: -15 } },
    text: '{bu}, grup WhatsApp anak {kost} lagi memanas karena sindiran soal jadwal piket antara {name} dan {other}.',
    choices: [
      {
        label: 'Tengahi di grup dan ajak bahas santai sambil ngopi sore',
        cost: 55_000,
        outcomes: [{ result: 'Salah paham terurai saat ketemu langsung. Piket kembali berjalan.', fx: [{ t: 'rift', v: 7 }, { t: 'sat', to: 'all', v: 3 }] }],
      },
      {
        label: 'Ambil alih penjadwalan piket mingguan agar adil untuk semua',
        outcomes: [{ result: 'Jadwal jelas membuat perdebatan di grup langsung berhenti.', fx: [{ t: 'sat', to: 'all', v: 2 }, { t: 'rift', v: 3 }] }],
      },
    ],
    ignore: { result: 'Grup chat jadi sepi canggung dan penghuni terpecah dua kubu.', fx: [{ t: 'flag', key: 'kost_tegang', days: 10 }, { t: 'rift', v: -6 }] },
  },
  {
    id: 'hb_akrab_kerja_bakti_kecil',
    cat: 'sosial',
    weight: 4,
    world: { minTenants: 2 },
    subject: { tenant: true, other: true, relation: { min: 10 } },
    text: '{bu}, mumpung libur, {name} dan {other} berinisiatif menyapu halaman dan merapikan pot tanaman depan {kost}.',
    choices: [
      {
        label: 'Ikut bantu dan belikan es kelapa muda buat mereka',
        cost: 50_000,
        outcomes: [{ result: 'Halaman mengilap bersih dan semuanya tertawa senang.', fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: 8 }, { t: 'sat', to: 'all', v: 4 }, { t: 'chain', id: 'hb_lomba_masak_mie_tengah_malam', days: 5 }] }],
      },
      {
        label: 'Apresiasi penuh dan sediakan sapu lidi baru',
        cost: 25_000,
        outcomes: [{ result: 'Halaman cepat bersih dan mereka senang inisiatifnya dihargai.', fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: 6 }, { t: 'rift', v: 5 }] }],
      },
    ],
    ignore: { result: 'Mereka tetap merapikan halaman berdua sambil ngobrol santai.', fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: 4 }, { t: 'rift', v: 3 }] },
  },
  {
    id: 'hb_buka_puasa_bersama_warga',
    cat: 'sosial',
    weight: 3,
    world: { season: 'ramadan', minTenants: 2 },
    from: 'Pak RT',
    text: 'Assalamualaikum {bu}, pengurus masjid dan warga gang mau mengadakan buka bersama di jalan gang. Anak {kost} diundang ikut!',
    choices: [
      {
        label: 'Sumbang dua dus gorengan dan ajak anak kost hadir',
        cost: 130_000,
        outcomes: [{ result: 'Suasana buka bersama akrab sekali antara warga gang dan penghuni {kost}.', fx: [{ t: 'rep', v: 3 }, { t: 'sat', to: 'all', v: 5 }, { t: 'flag', key: 'kost_akrab', days: 14 }] }],
      },
      {
        label: 'Teruskan undangannya ke semua penghuni yang mau datang',
        outcomes: [{ result: 'Beberapa anak kost hadir dan berkenalan akrab dengan tetangga gang.', fx: [{ t: 'rep', v: 1 }, { t: 'sat', to: 'all', v: 3 }] }],
      },
    ],
    ignore: { result: 'Hanya satu dua penghuni yang sempat mampir ke acara gang.', fx: [{ t: 'rep', v: -1 }] },
  },
  {
    id: 'hb_tukang_bakso_langganan',
    cat: 'sosial',
    weight: 4,
    world: { minTenants: 2 },
    subject: { tenant: true },
    text: 'Mang Bakso langganan lewat sore-sore sambil membunyikan mangkuk. {name} dan penghuni lain keluar teras pengin jajan!',
    choices: [
      {
        label: 'Traktir anak kost semangkuk seorang biar makin betah!',
        cost: 120_000,
        outcomes: [{ result: 'Anak kost bersorak girang! Momen sederhana tapi bikin mereka betah sekali.', fx: [{ t: 'sat', to: 'all', v: 6 }, { t: 'bond', to: 'all', v: 5, kind: 'traktir_bakso' }] }],
      },
      {
        label: 'Ikut pesan semangkuk dan ngobrol bareng anak kost di teras',
        cost: 20_000,
        outcomes: [{ result: 'Obrolan sore mengalir santai, {name} senang {bu} mau membaur.', fx: [{ t: 'sat', to: 'all', v: 3 }, { t: 'bond', to: 'subject', v: 3, kind: 'ngobrol_bakso' }] }],
      },
    ],
    ignore: { result: 'Penghuni jajan masing-masing lalu masuk kembali ke kamar.', fx: [{ t: 'sat', to: 'all', v: 1 }] },
  },
  {
    id: 'hb_sumbangan_pernikahan_tetangga',
    cat: 'sosial',
    weight: 3,
    world: { minDay: 40 },
    from: 'Bu Sri (tetangga)',
    text: '{bu}, minggu depan anak tetangga sebelah di gang mau menikah dan mengundang keluarga {kost} ke syukuran.',
    choices: [
      {
        label: 'Kirim bingkisan dan amplop atas nama {kost}',
        cost: 150_000,
        outcomes: [{ result: 'Tetangga sangat menghargai perhatian {kost}, hubungan warga makin erat.', fx: [{ t: 'rep', v: 3 }, { t: 'sat', to: 'all', v: 2 }] }],
      },
      {
        label: 'Titipkan ucapan selamat dan hadir sebentar di pagi hari',
        cost: 50_000,
        outcomes: [{ result: 'Silaturahmi tetap terjaga dengan baik tanpa keluar biaya besar.', fx: [{ t: 'rep', v: 1 }] }],
      },
    ],
    ignore: { result: 'Tetangga sempat menanyakan apakah {bu} sedang ke luar kota.', fx: [{ t: 'rep', v: -1 }] },
  },
  {
    id: 'hb_bantuan_pindahan_teman',
    cat: 'sosial',
    weight: 4,
    world: { minTenants: 2 },
    subject: { tenant: true, other: true, relation: { min: 20 } },
    text: '{name} mau memindahkan lemari kecil di kamarnya dan {other} langsung turun tangan ikut membantu angkat barang.',
    choices: [
      {
        label: 'Sajikan minuman dingin dan cemilan buat keduanya',
        cost: 30_000,
        outcomes: [{ result: 'Kamar tertata rapi dan persahabatan mereka makin solid.', fx: [{ t: 'rift', v: 6 }, { t: 'sat', to: 'subject', v: 3 }, { t: 'sat', to: 'other', v: 3 }] }],
      },
      {
        label: 'Pinjami troli kecil agar lantai tidak tergores',
        outcomes: [{ result: 'Lemari bergeser mulus tanpa goresan di lantai keramik.', fx: [{ t: 'room', to: 'subject', field: 'condition', v: 2 }, { t: 'rift', v: 4 }] }],
      },
    ],
    ignore: { result: 'Mereka berhasil menggeser lemari berdua sambil tertawa kelelahan.', fx: [{ t: 'rift', v: 3 }] },
  },
  {
    id: 'hb_pinjam_charger_hilang',
    cat: 'sosial',
    weight: 4,
    world: { minTenants: 2 },
    subject: { tenant: true, other: true },
    text: '{bu}, {name} panik mencari charger laptopnya yang sempat dipinjamkan ke {other}, tapi {other} lupa menaruhnya di mana.',
    choices: [
      {
        label: 'Bantu cari bersama di ruang tengah dan rak meja',
        outcomes: [{ result: 'Ketemu terselip di tas ransel dekat sofa! Keduanya lega dan tertawa.', fx: [{ t: 'rift', v: 4 }, { t: 'stress', to: 'subject', v: -3 }] }],
      },
      {
        label: 'Minta {other} tanggung jawab pinjami charger cadangan sementara',
        outcomes: [{ result: '{other} meminjamkan cadangannya sampai ketemu besoknya.', fx: [{ t: 'sat', to: 'subject', v: 1 }, { t: 'rift', v: -2 }] }],
      },
    ],
    ignore: { result: 'Charger baru ketemu lusa dan {name} sempat tidak bisa pakai laptop.', fx: [{ t: 'rift', v: -6 }, { t: 'stress', to: 'subject', v: 5 }] },
  },
  {
    id: 'hb_acara_nonton_timnas',
    cat: 'sosial',
    weight: 4,
    world: { minTenants: 2 },
    subject: { tenant: true },
    text: 'Malam ini ada pertandingan timnas! {name} dan beberapa penghuni pengin nonton bareng di ruang tengah {kost}.',
    choices: [
      {
        label: 'Pasang layar lebih besar dan belikan kacang serta teh hangat',
        cost: 80_000,
        outcomes: [{ result: 'Gol penentu bikin seisi kost bersorak bareng! Momen kebersamaan luar biasa.', fx: [{ t: 'sat', to: 'all', v: 5 }, { t: 'flag', key: 'kost_akrab', days: 10 }, { t: 'chain', id: 'hb_nobar_lanjut', days: 7 }] }],
      },
      {
        label: 'Izinkan nobar asal volume TV dijaga setelah jam 10',
        outcomes: [{ result: 'Anak kost tetap seru menonton dengan suara teriakan ditahan bantal.', fx: [{ t: 'sat', to: 'all', v: 3 }] }],
      },
    ],
    ignore: { result: 'Penghuni menonton sendiri-sendiri dari HP di kamar masing-masing.', fx: [{ t: 'sat', to: 'all', v: -1 }] },
  },
  {
    id: 'hb_nobar_lanjut',
    cat: 'sosial',
    weight: 1,
    chain: true,
    subject: { tenant: true },
    text: 'Sejak acara nobar kemarin, {name} mengusulkan bikin daftar putar film akhir pekan sebulan sekali di ruang tengah.',
    choices: [
      {
        label: 'Setuju, jadikan agenda santai kost setiap akhir bulan',
        outcomes: [{ result: 'Anak kost semangat menulis daftar film pilihan mereka di papan tulis.', fx: [{ t: 'sat', to: 'all', v: 4 }, { t: 'bond', to: 'subject', v: 4, kind: 'usul_film' }] }],
      },
      {
        label: 'Boleh sesekali kalau tidak bentrok dengan pekan ujian',
        outcomes: [{ result: 'Penghuni setuju mengatur jadwal agar tetap seimbang antara belajar dan santai.', fx: [{ t: 'sat', to: 'all', v: 2 }, { t: 'rep', v: 1 }] }],
      },
    ],
    ignore: { result: 'Usulan daftar film tenggelam oleh kesibukan kerja dan kuliah.', fx: [{ t: 'sat', to: 'subject', v: -1 }] },
  },
  {
    id: 'hb_surat_domisili_rt',
    cat: 'sosial',
    weight: 3,
    subject: { tenant: true },
    text: '{bu}, {name} butuh surat pengantar domisili dari Pak RT untuk mengurus perpanjangan SIM atau rekening bank.',
    choices: [
      {
        label: 'Bantu antar fotokopi KTP ke rumah Pak RT sore ini',
        outcomes: [{ result: 'Surat beres dalam sehari! {name} senang mengurus administrasi tanpa ribet.', fx: [{ t: 'bond', to: 'subject', v: 6, kind: 'bantu_domisili' }, { t: 'rep', v: 1 }] }],
      },
      {
        label: 'Berikan surat keterangan tinggal kost untuk dibawa sendiri ke Pak RT',
        outcomes: [{ result: '{name} mengurus sendiri dengan lancar bermodal surat dari {bu}.', fx: [{ t: 'bond', to: 'subject', v: 3, kind: 'surat_kost' }] }],
      },
    ],
    ignore: { result: '{name} kebingungan menanyakan alamat rumah Pak RT ke tetangga.', fx: [{ t: 'sat', to: 'subject', v: -3 }] },
  },

  // =========================================================================
  // LANGKA (6 acak + 1 lanjutan)
  // =========================================================================
  {
    id: 'hb_syuting_iklan_gang',
    cat: 'langka',
    weight: 2,
    world: { minDay: 60, minRep: 55 },
    from: 'system',
    text: 'Kru iklan kopi keliling tertarik memakai teras depan {kost} yang asri untuk pengambilan gambar selama dua jam pagi ini!',
    choices: [
      {
        label: 'Izinkan dengan biaya sewa lokasi dan pastikan tidak ganggu kamar',
        outcomes: [{ result: 'Syuting berjalan cepat dan tertib. Anak kost dapat suguhan kopi gratis pula!', fx: [{ t: 'money', v: 600_000 }, { t: 'sat', to: 'all', v: 3 }, { t: 'rep', v: 2 }] }],
      },
      {
        label: 'Tolak halus demi ketenangan penghuni yang kerja shift malam',
        outcomes: [{ result: 'Penghuni yang istirahat di siang hari sangat berterima kasih atas pengertiannya.', fx: [{ t: 'sat', to: 'all', v: 4 }] }],
      },
    ],
    ignore: { result: 'Kru iklan pindah mencari lokasi sudut gang lain.', fx: [{ t: 'rep', v: -1 }] },
  },
  {
    id: 'hb_kucing_kampung_melahirkan',
    cat: 'langka',
    weight: 2,
    world: { minTenants: 1 },
    subject: { tenant: true },
    text: '{bu}! Ada kucing belang melahirkan empat anak di gudang belakang dekat jemuran. {name} nemu mereka meringkuk di kardus bekas.',
    choices: [
      {
        label: 'Siapkan selimut bekas dan makanan induknya selama menyusui',
        cost: 80_000,
        outcomes: [{ result: 'Anak-anak kucing tumbuh sehat dan anak kost sering menengok gemas.', fx: [{ t: 'sat', to: 'all', v: 5 }, { t: 'bond', to: 'subject', v: 5, kind: 'rawat_kucing' }, { t: 'chain', id: 'hb_kucing_melahirkan_lanjut', days: 21 }] }],
      },
      {
        label: 'Pindahkan ke kotak aman di taman depan supaya tak mengotori jemuran',
        cost: 35_000,
        outcomes: [{ result: 'Jemuran bersih dan induk kucing tenang merawat anak-anaknya di sudut taman.', fx: [{ t: 'sat', to: 'all', v: 2 }, { t: 'room', to: 'all', field: 'cleanliness', v: 2 }] }],
      },
    ],
    ignore: { result: 'Induk kucing memindahkan sendiri anak-anaknya ke kolong rumah tetangga.', fx: [{ t: 'sat', to: 'subject', v: -2 }] },
  },
  {
    id: 'hb_kucing_melahirkan_lanjut',
    cat: 'langka',
    weight: 1,
    chain: true,
    subject: { tenant: true },
    text: 'Anak-anak kucing di taman sudah mulai lincah bermain! Tetangga sekitar banyak yang datang melirik ingin mengadopsi.',
    choices: [
      {
        label: 'Carikan pengadopsi penyayang lewat warga dan penghuni',
        outcomes: [{ result: 'Keempat anak kucing mendapat rumah baru yang hangat, satu tetap main di halaman.', fx: [{ t: 'sat', to: 'all', v: 4 }, { t: 'rep', v: 2 }] }],
      },
      {
        label: 'Biarkan jadi maskot halaman {kost} dan patungan pakan ringan',
        cost: 100_000,
        outcomes: [{ result: 'Halaman {kost} makin hidup dan bebas tikus!', fx: [{ t: 'sat', to: 'all', v: 5 }, { t: 'room', to: 'all', field: 'condition', v: 2 }] }],
      },
    ],
    ignore: { result: 'Sebagian anak kucing diadopsi sendiri oleh anak-anak warga gang.', fx: [{ t: 'sat', to: 'all', v: 2 }] },
  },
  {
    id: 'hb_alumni_sukses_kirim_bingkisan',
    cat: 'langka',
    weight: 2,
    world: { minDay: 90, minRep: 60 },
    from: 'system',
    text: 'Paket besar datang ke {kost}! Ternyata dari mantan penghuni tahun lalu yang sekarang sudah sukses bekerja dan mengirim pembuat kopi untuk ruang tengah.',
    choices: [
      {
        label: 'Pasang di dapur bersama dan kirim foto terima kasih ke alumni itu',
        outcomes: [{ result: 'Penghuni sekarang senang menikmati kopi pagi gratis dan bangga tinggal di {kost}.', fx: [{ t: 'sat', to: 'all', v: 6 }, { t: 'rep', v: 3 }] }],
      },
      {
        label: 'Simpan di meja depan untuk dipakai saat acara kumpul kost',
        outcomes: [{ result: 'Alat kopi jadi kebanggaan baru saat menjamu tamu dan acara bersama.', fx: [{ t: 'rep', v: 2 }, { t: 'sat', to: 'all', v: 3 }] }],
      },
    ],
    ignore: { result: 'Kardus paket baru dibuka beberapa hari kemudian oleh penghuni.', fx: [{ t: 'sat', to: 'all', v: 2 }] },
  },
  {
    id: 'hb_kesasar_turis_tanya_jalan',
    cat: 'langka',
    weight: 2,
    world: { minTenants: 1 },
    subject: { tenant: true },
    text: 'Dua pelancong bersepeda kesasar masuk gang {kost} karena salah baca peta digital. {name} bantu menerjemahkan tapi mereka kehabisan air.',
    choices: [
      {
        label: 'Isikan botol minum mereka, tunjukkan rute keluar, dan beri pisang',
        cost: 25_000,
        outcomes: [{ result: 'Mereka sangat terkesan dengan keramahan warga dan mengunggah ulasan positif tentang gang ini!', fx: [{ t: 'rep', v: 3 }, { t: 'sat', to: 'subject', v: 3 }] }],
      },
      {
        label: 'Tunjukkan arah jalan raya terdekat lewat peta',
        outcomes: [{ result: 'Pelancong mengucap terima kasih dan melanjutkan perjalanan.', fx: [{ t: 'rep', v: 1 }] }],
      },
    ],
    ignore: { result: 'Mereka memutar balik sendiri setelah bertanya di ujung gang.', fx: [{ t: 'sat', to: 'subject', v: -1 }] },
  },
  {
    id: 'hb_penemuan_uang_di_mesin_cuci',
    cat: 'langka',
    weight: 2,
    world: { minTenants: 2 },
    subject: { tenant: true },
    text: '{bu}, waktu membersihkan saringan area cuci, ditemukan uang Rp200 ribu terlipat rapi tanpa ada yang mengaku punya siapa.',
    choices: [
      {
        label: 'Umumkan di grup kost dan tunggu pemiliknya menyebutkan ciri lipatan',
        outcomes: [{ result: 'Ternyata milik {name} yang lupa dikeluarkan dari saku celana! Kejujuran {bu} dipuji semua.', fx: [{ t: 'bond', to: 'subject', v: 8, kind: 'kembalikan_uang' }, { t: 'rep', v: 3 }] }],
      },
      {
        label: 'Masukkan ke kas kebersihan kost setelah seminggu tak ada yang klaim',
        outcomes: [{ result: 'Seminggu berlalu tanpa klaim, uang dipakai beli sabun dan pewangi bersama.', fx: [{ t: 'money', v: 200_000 }, { t: 'room', to: 'all', field: 'cleanliness', v: 4 }] }],
      },
    ],
    ignore: { result: 'Uang ditaruh di stoples meja depan sampai akhirnya diambil pemiliknya.', fx: [{ t: 'sat', to: 'all', v: 1 }] },
  },
  {
    id: 'hb_listrik_token_bonus_pln',
    cat: 'langka',
    weight: 2,
    world: { minDay: 60 },
    from: 'system',
    text: 'Ada program promo isi ulang token listrik dari aplikasi bank dengan potongan biaya admin dan cashback lumayan.',
    choices: [
      {
        label: 'Isi stok token lebih awal untuk menghemat tagihan bulan ini',
        cost: 200_000,
        outcomes: [{ result: 'Dapat potongan tagihan dan cashback langsung masuk saldo kas!', fx: [{ t: 'money', v: 280_000 }, { t: 'sat', to: 'all', v: 2 }] }],
      },
      {
        label: 'Bagikan info promonya ke anak kost yang pakai token pribadi',
        outcomes: [{ result: 'Anak kost berterima kasih atas info hematnya.', fx: [{ t: 'sat', to: 'all', v: 3 }, { t: 'rep', v: 1 }] }],
      },
    ],
    ignore: { result: 'Masa promo berakhir sore ini tanpa sempat dipakai.', fx: [{ t: 'rep', v: -1 }] },
  },
]);
