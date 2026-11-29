import { defineEvents } from '../../engine/events/define';

/** Kejadian ekonomi: tarif, pajak, tawaran, saingan, dan tagihan. */
export default defineEvents([
  {
    id: 'eko_tarif_listrik_naik',
    cat: 'ekonomi',
    weight: 4,
    cooldown: 120,
    world: { noFlag: 'listrik_naik', minDay: 15 },
    from: 'PLN',
    text: 'Pemberitahuan: tarif dasar listrik golongan rumah tangga mengalami penyesuaian per bulan ini. Token dan tagihan akan terasa lebih mahal.',
    choices: [
      {
        label: 'Naikkan uang sewa Rp50 ribu per kamar',
        outcomes: [
          { w: 2, result: 'Penghuni bersungut tapi paham, tarif listrik memang naik semua. Kas tertolong.', fx: [{ t: 'money', v: 300_000 }, { t: 'sat', to: 'all', v: -6 }, { t: 'flag', key: 'listrik_naik', days: 60 }] },
          { w: 1, result: 'Ada yang protes keras dan mengancam pindah ke kost murah di sebelah.', fx: [{ t: 'money', v: 300_000 }, { t: 'sat', to: 'all', v: -10 }, { t: 'rep', v: -1 }, { t: 'flag', key: 'listrik_naik', days: 60 }] },
        ],
      },
      {
        label: 'Tanggung sendiri dulu, jangan naikkan sewa',
        outcomes: [{ result: 'Penghuni lega dan memuji. Tapi kas bulanan jadi lebih tipis.', fx: [{ t: 'sat', to: 'all', v: 4 }, { t: 'flag', key: 'listrik_naik', days: 60 }] }],
      },
      {
        label: 'Ajak penghuni hemat listrik, pasang lampu LED',
        cost: 250_000,
        outcomes: [{ result: 'Lampu LED terpasang dan anak kost mulai matikan kipas saat keluar. Tagihan sedikit ketolong.', fx: [{ t: 'sat', to: 'all', v: -1 }, { t: 'bond', to: 'all', v: 3, kind: 'hemat_listrik_bareng' }, { t: 'flag', key: 'listrik_naik', days: 45 }] }],
      },
    ],
    ignore: { result: 'Kamu tidak sempat menanggapi. Tagihan bulan itu mengejutkan dan kas tergerus.', fx: [{ t: 'money', v: -250_000 }, { t: 'flag', key: 'listrik_naik', days: 60 }] },
  },
  {
    id: 'eko_pemadaman_bergilir',
    cat: 'ekonomi',
    weight: 3,
    cooldown: 90,
    expire: 1,
    world: { noFlag: 'mati_listrik', season: ['kemarau', 'ramadan', 'lebaran'] },
    from: 'PLN',
    text: 'Pemberitahuan: pemadaman bergilir wilayah gang kalian karena perbaikan gardu. Perkiraan padam 6 jam, mulai pukul 10 pagi.',
    choices: [
      {
        label: 'Sewa genset kecil untuk kost',
        cost: 300_000,
        outcomes: [{ result: 'Genset berdengung seharian tapi lampu dan kipas tetap hidup. Anak kost bersorak.', fx: [{ t: 'sat', to: 'all', v: 4 }, { t: 'rep', v: 1 }] }],
      },
      {
        label: 'Bagikan senter dan lilin, minta anak kost nongkrong di luar',
        cost: 40_000,
        outcomes: [
          { w: 2, result: 'Anak kost nongkrong di teras sambil ngopi dan main kartu. Malah jadi akrab.', fx: [{ t: 'bond', to: 'all', v: 4, kind: 'mati_lampu_akrab' }, { t: 'sat', to: 'all', v: -1 }] },
          { w: 1, result: 'Gerah banget dan lilin hampir bikin kebakaran kecil. Ada yang marah.', fx: [{ t: 'sat', to: 'all', v: -6 }, { t: 'stress', to: 'all', v: 4 }, { t: 'flag', key: 'mati_listrik', days: 1 }] },
        ],
      },
      {
        label: 'Biarkan saja, nanti juga nyala lagi',
        outcomes: [{ result: 'Anak kost kepanasan dan HP lowbatt. Ada yang pindah kerja ke kafe.', fx: [{ t: 'sat', to: 'all', v: -6 }, { t: 'flag', key: 'mati_listrik', days: 1 }] }],
      },
    ],
    ignore: { result: 'Listrik padam seharian dan tak ada yang siap. Penghuni mengeluh keras ke pengurus kost.', fx: [{ t: 'sat', to: 'all', v: -7 }, { t: 'flag', key: 'mati_listrik', days: 2 }, { t: 'rep', v: -1 }] },
  },
  {
    id: 'eko_pajak_pbb_tahunan',
    cat: 'ekonomi',
    weight: 5,
    cooldown: 200,
    world: { months: [8, 9, 10] },
    from: 'Bapenda (via Pak RT)',
    text: 'Surat tagihan PBB tahun ini sudah turun dari kelurahan. Jatuh tempo akhir bulan. Nilainya naik karena NJOP dinilai ulang.',
    choices: [
      {
        label: 'Lunasi sekarang, dapat potongan',
        cost: 2_800_000,
        outcomes: [{ result: 'Lunas di loket, ada potongan kecil. Selembar bukti masuk map, tenang sudah.', fx: [{ t: 'rep', v: 1 }] }],
      },
      {
        label: 'Bayar mepet jatuh tempo, nunggu uang sewa masuk',
        outcomes: [
          { w: 2, result: 'Terbayar dua hari sebelum deadline sambil deg-degan. Kas sempat tipis banget.', fx: [{ t: 'money', v: -3_000_000 }] },
          { w: 1, result: 'Kelewat tanggal dan kena denda Rp200 ribu. Petugas menegur sopan.', fx: [{ t: 'money', v: -3_200_000 }, { t: 'rep', v: -1 }] },
        ],
      },
      {
        label: 'Ajukan keberatan karena dianggap naiknya tak wajar',
        outcomes: [
          { w: 1, result: 'Keberatan diterima dan nilai diturunkan lumayan. Tapi urusan birokrasinya lama.', fx: [{ t: 'money', v: -2_200_000 }, { t: 'stress', to: 'all', v: 3 }] },
          { w: 2, result: 'Keberatan ditolak, kamu tetap membayar penuh plus ongkos ngurus.', fx: [{ t: 'money', v: -3_100_000 }] },
        ],
      },
    ],
    ignore: { result: 'Surat PBB tertimbun di laci. Denda ikut membengkak sebelum kamu sadar.', fx: [{ t: 'money', v: -3_500_000 }, { t: 'rep', v: -1 }] },
  },
  {
    id: 'eko_tagihan_pdam_membengkak',
    cat: 'ekonomi',
    weight: 5,
    cooldown: 60,
    world: { minTenants: 3 },
    boost: [{ world: { season: 'kemarau' }, mult: 1.5 }],
    from: 'PDAM',
    text: 'Tagihan air kost bulan ini membengkak hampir dua kali lipat dari biasanya. Meteran terbaca di atas 60 kubik. Mohon dicek kemungkinan kebocoran.',
    choices: [
      {
        label: 'Panggil tukang cek pipa dan meteran',
        cost: 200_000,
        outcomes: [
          { w: 2, result: 'Ketemu pipa bocor di bawah lantai. Diperbaiki, tagihan bulan depan akan normal.', fx: [{ t: 'room', to: 'all', field: 'condition', v: 4 }, { t: 'money', v: -300_000 }] },
          { w: 1, result: 'Pipa aman. Ternyata anak kost cuci motor dan baju pakai air kost terus. Kamu perlu menegur.', fx: [{ t: 'money', v: -450_000 }, { t: 'sat', to: 'all', v: -3 }] },
        ],
      },
      {
        label: 'Pasang aturan hemat air dan tempel pengumuman',
        outcomes: [{ result: 'Anak kost dengar-dengar saja. Sebagian patuh, sebagian cuek. Tagihan turun sedikit.', fx: [{ t: 'sat', to: 'all', v: -3 }, { t: 'money', v: -350_000 }] }],
      },
      {
        label: 'Bayar saja dan anggap biaya operasional',
        outcomes: [{ result: 'Tagihan dilunasi tanpa banyak tanya. Kas menipis tapi urusan cepat selesai.', fx: [{ t: 'money', v: -700_000 }] }],
      },
    ],
    ignore: { result: 'Tagihan menumpuk dan kena denda. PDAM mengirim surat peringatan.', fx: [{ t: 'money', v: -900_000 }, { t: 'rep', v: -1 }] },
  },
  {
    id: 'eko_investor_tawar_kerjasama',
    cat: 'ekonomi',
    weight: 3,
    cooldown: 120,
    world: { minDay: 30, minRep: 40, minTenants: 3 },
    from: 'Pak Hendra (investor properti)',
    text: 'Selamat siang {bu}. Saya lihat kost Anda kelolaannya bagus. Saya mau ajak kerja sama renovasi lantai atas jadi 3 kamar tambahan, bagi hasil 60:40. Berminat?',
    choices: [
      {
        label: 'Tanda tangan kerja sama, siapkan modal awal Rp5 juta',
        cost: 5_000_000,
        outcomes: [{ result: 'Kontrak diteken. Pak Hendra janji mulai kerja minggu depan, tapi proyek akan mengubah suasana kost.', fx: [{ t: 'stress', to: 'all', v: 4 }, { t: 'chain', id: 'eko_investor_proyek_berjalan', days: 10 }] }],
      },
      {
        label: 'Minta waktu baca kontrak dulu, konsultasi ke kenalan',
        outcomes: [
          { w: 2, result: 'Pak Hendra bersedia menunggu. Kenalanmu menemukan beberapa pasal merugikan dan kontrak direvisi.', fx: [{ t: 'rep', v: 1 }, { t: 'chain', id: 'eko_investor_tawar_ulang', days: 8 }] },
          { w: 1, result: 'Pak Hendra tersinggung dan hilang tanpa kabar.', fx: [{ t: 'rep', v: 1 }] },
        ],
      },
      {
        label: 'Tolak, kost ini mau dikelola sendiri',
        outcomes: [{ result: 'Pak Hendra pamit sopan. Hidup berjalan seperti biasa tanpa risiko.', fx: [{ t: 'rep', v: 1 }, { t: 'sat', to: 'all', v: 2 }] }],
      },
    ],
    ignore: { result: 'Tawaran tak dijawab. Pak Hendra mencatat bahwa kamu bukan orang yang responsif.', fx: [{ t: 'rep', v: -1 }] },
  },
  {
    id: 'eko_investor_proyek_berjalan',
    cat: 'ekonomi',
    chain: true,
    weight: 1,
    from: 'Pak Hendra (investor properti)',
    text: 'Proyek lantai atas sudah berjalan, tapi anggaran meleset: butuh tambahan Rp3 juta untuk plafon dan instalasi listrik. Penghuni juga mulai ngeluh debu.',
    choices: [
      {
        label: 'Tambah modal Rp3 juta supaya rampung cepat',
        cost: 3_000_000,
        outcomes: [{ result: 'Proyek selesai tepat waktu dan tiga kamar baru cakep. Bagi hasil pertama masuk dan penghuni lega.', fx: [{ t: 'money', v: 2_500_000 }, { t: 'rep', v: 2 }, { t: 'sat', to: 'all', v: 3 }] }],
      },
      {
        label: 'Minta pengembangnya menanggung sebagian',
        outcomes: [
          { w: 1, result: 'Pak Hendra setuju menanggung setengah. Proyek jalan, tapi bagi hasilmu dipotong.', fx: [{ t: 'money', v: -1_500_000 }, { t: 'rep', v: 1 }] },
          { w: 1, result: 'Terjadi cekcok dan proyek mandek berminggu-minggu. Debu dan bising bikin penghuni kesal.', fx: [{ t: 'sat', to: 'all', v: -8 }, { t: 'rep', v: -2 }] },
        ],
      },
    ],
    ignore: { result: 'Proyek terhenti dan puing menumpuk di lantai atas. Penghuni protes.', fx: [{ t: 'sat', to: 'all', v: -8 }, { t: 'rep', v: -2 }, { t: 'room', to: 'all', field: 'cleanliness', v: -12 }] },
  },
  {
    id: 'eko_investor_tawar_ulang',
    cat: 'ekonomi',
    chain: true,
    weight: 1,
    from: 'Pak Hendra (investor properti)',
    text: 'Pak Hendra datang lagi dengan tawaran revisi: bagi hasil 50:50, dengan jaminan pembelian ulang kamar. Katanya itu penawaran terakhir.',
    choices: [
      {
        label: 'Terima kontrak revisi, bayar Rp4 juta',
        cost: 4_000_000,
        outcomes: [{ result: 'Kontrak diteken dengan pasal lebih aman. Renovasi dimulai minggu depan.', fx: [{ t: 'rep', v: 1 }, { t: 'stress', to: 'all', v: 3 }] }],
      },
      {
        label: 'Tetap tolak',
        outcomes: [{ result: 'Pak Hendra mengangguk dan pergi. Kamu sedikit ragu apa kesempatan ini terlewat.', fx: [{ t: 'sat', to: 'all', v: 1 }] }],
      },
    ],
    ignore: { result: 'Tawaran basi begitu saja. Pak Hendra mencari kost lain untuk diajak kerja sama.', fx: [{ t: 'rep', v: -1 }] },
  },
  {
    id: 'eko_tawaran_beli_kost_makelar',
    cat: 'ekonomi',
    weight: 2,
    cooldown: 150,
    world: { minDay: 60 },
    from: 'Makelar tanah (Pak Bambang)',
    text: '{bu}, ada klien yang mau beli tanah dan bangunan kost ini. Dia kasih harga Rp1,2 miliar tunai. Jarang-jarang lho tawaran segini di gang sepadat ini.',
    choices: [
      {
        label: 'Minta waktu mikir, tanya tetangga tentang harga pasar',
        outcomes: [
          { w: 2, result: 'Ternyata harga pasar jauh lebih tinggi. Makelar itu hanya ingin untung besar. Kamu tidak jadi jual.', fx: [{ t: 'rep', v: 1 }] },
          { w: 1, result: 'Harga memang wajar, tapi kamu belum siap. Kamu menolak sopan.', fx: [{ t: 'sat', to: 'all', v: 1 }] },
        ],
      },
      {
        label: 'Tolak, kost ini sumber penghasilan utama',
        outcomes: [{ result: 'Makelar menghela napas. Penghuni lega saat tahu kost tidak dijual.', fx: [{ t: 'sat', to: 'all', v: 4 }, { t: 'rep', v: 1 }] }],
      },
      {
        label: 'Sebar kabar kalau kamu menimbang jual, biar ada penawar lain',
        outcomes: [
          { w: 1, result: 'Datang penawar baru dan harga naik sedikit. Tapi penghuni resah mengira kost akan tutup.', fx: [{ t: 'sat', to: 'all', v: -8 }, { t: 'stress', to: 'all', v: 6 }, { t: 'money', v: 500_000 }] },
          { w: 2, result: 'Kabar jual tersebar dan beberapa penghuni langsung cari kost lain.', fx: [{ t: 'sat', to: 'all', v: -10 }, { t: 'rep', v: -2 }] },
        ],
      },
    ],
    ignore: { result: 'Makelar menunggu dan akhirnya menjual penawaran ke kost sebelah. Tak ada akibat langsung.', fx: [{ t: 'rep', v: 1 }] },
  },
  {
    id: 'eko_harga_bahan_bangunan_naik',
    cat: 'ekonomi',
    weight: 5,
    cooldown: 90,
    world: { roomCondBelow: 70 },
    from: 'Toko bangunan Pak Haji',
    text: '{bu}, mohon info: harga semen, cat, dan pipa PVC naik minggu ini. Kalau mau perbaikan kost, mending beli sekarang sebelum naik lagi.',
    choices: [
      {
        label: 'Belanja banyak sekarang buat stok perbaikan',
        cost: 1_200_000,
        outcomes: [{ result: 'Stok semen dan cat ditimbun di gudang. Perbaikan berikutnya jadi lebih murah dan cepat.', fx: [{ t: 'room', to: 'all', field: 'condition', v: 8 }, { t: 'sat', to: 'all', v: 2 }] }],
      },
      {
        label: 'Beli seperlunya saja untuk kerusakan paling parah',
        cost: 350_000,
        outcomes: [{ result: 'Kerusakan terparah ditutup. Sisanya menunggu harga turun.', fx: [{ t: 'room', to: 'all', field: 'condition', v: 4 }] }],
      },
      {
        label: 'Tunda semua perbaikan sampai harga turun',
        outcomes: [
          { w: 1, result: 'Harga memang turun sebulan kemudian. Kamu untung.', fx: [{ t: 'sat', to: 'all', v: -2 }, { t: 'money', v: 200_000 }] },
          { w: 2, result: 'Harga justru naik lagi dan kerusakan makin parah.', fx: [{ t: 'room', to: 'all', field: 'condition', v: -6 }, { t: 'sat', to: 'all', v: -4 }] },
        ],
      },
    ],
    ignore: { result: 'Info tak dibalas. Harga makin naik dan perbaikan nanti lebih mahal.', fx: [{ t: 'money', v: -200_000 }] },
  },
  {
    id: 'eko_saingan_banting_harga',
    cat: 'ekonomi',
    weight: 5,
    cooldown: 90,
    world: { noFlag: 'saingan_diskon', minOccupancy: 0.2 },
    from: 'system',
    text: 'Kost saingan di ujung gang pasang spanduk besar: "Diskon sewa 20% bulan ini, gratis WiFi!". Calon penghuni mulai bertanya apakah kost ini bisa menyamai.',
    choices: [
      {
        label: 'Ikut kasih diskon sewa 10% untuk penghuni baru',
        outcomes: [{ result: 'Calon penghuni tetap ada, tapi pemasukan per kamar turun. Penghuni lama iri dengan harga baru.', fx: [{ t: 'money', v: -400_000 }, { t: 'sat', to: 'all', v: -3 }, { t: 'flag', key: 'x_saingan_diskon_ikut', days: 30 }] }],
      },
      {
        label: 'Pertahankan harga, tonjolkan kualitas dan keamanan kost',
        outcomes: [
          { w: 2, result: 'Penghuni lama setia. Prospek baru sedikit turun, tapi kualitas jadi andalan.', fx: [{ t: 'rep', v: 1 }, { t: 'flag', key: 'saingan_diskon', days: 21 }] },
          { w: 1, result: 'Calon penghuni banyak lari ke saingan. Sepi cukup lama.', fx: [{ t: 'flag', key: 'saingan_diskon', days: 30 }, { t: 'rep', v: -1 }] },
        ],
      },
      {
        label: 'Kirim penghuni terbaik untuk tanya-tanya ke kost saingan',
        outcomes: [{ result: 'Ternyata saingan cuma diskon untuk satu kamar kecil. Kamu tak jadi panik, tapi sedikit malu menyuruh-nyuruh penghuni.', fx: [{ t: 'bond', to: 'all', v: 3, kind: 'jadi_mata_mata' }, { t: 'sat', to: 'all', v: -1 }] }],
      },
    ],
    ignore: { result: 'Kamu terlambat bereaksi dan calon penghuni lari ke saingan.', fx: [{ t: 'flag', key: 'saingan_diskon', days: 30 }, { t: 'rep', v: -1 }] },
  },
  {
    id: 'eko_tukang_galon_naik_harga',
    cat: 'ekonomi',
    weight: 6,
    cooldown: 80,
    world: { minTenants: 2 },
    from: 'Bang Udin (tukang galon)',
    text: 'Maaf {bu}, harga galon naik jadi Rp22 ribu per galon karena agen juga naik. Saya nggak enak, tapi terpaksa. Mau lanjut langganan?',
    choices: [
      {
        label: 'Terima harga baru, tetap langganan Bang Udin',
        outcomes: [{ result: 'Bang Udin berterima kasih dan janji antar tepat waktu. Penghuni kaget harganya, tapi air selalu tersedia.', fx: [{ t: 'money', v: -150_000 }, { t: 'bond', to: 'all', v: 2, kind: 'galon_langganan' }] }],
      },
      {
        label: 'Cari agen galon lain yang lebih murah',
        outcomes: [
          { w: 2, result: 'Dapat agen lain Rp19 ribu. Hemat, tapi antarnya sering telat dan dua kali galon bocor.', fx: [{ t: 'money', v: 100_000 }, { t: 'sat', to: 'all', v: -4 }] },
          { w: 1, result: 'Agen lain ternyata galonnya isi ulang abal-abal. Dua penghuni diare.', fx: [{ t: 'sick', to: 'all', days: 2 }, { t: 'rep', v: -2 }] },
        ],
      },
      {
        label: 'Pasang dispenser besar dan beli air isi ulang bersama',
        cost: 350_000,
        outcomes: [{ result: 'Penghuni patungan beli isi ulang. Hemat jangka panjang, tapi sering ribut siapa yang giliran angkat.', fx: [{ t: 'sat', to: 'all', v: -1 }, { t: 'bond', to: 'all', v: 2, kind: 'patungan_air' }] }],
      },
    ],
    ignore: { result: 'Tak ada jawaban. Bang Udin tetap antar galon dengan harga baru dan kamu baru sadar saat tagihan datang.', fx: [{ t: 'money', v: -200_000 }, { t: 'sat', to: 'all', v: -2 }] },
  },
  {
    id: 'eko_tawaran_kredit_bank_kur',
    cat: 'ekonomi',
    weight: 4,
    cooldown: 120,
    world: { minDay: 45, minTenants: 3, minRep: 30 },
    from: 'Bank (Mbak Dewi, marketing KUR)',
    text: 'Selamat siang {bu}, kami dari bank. Kost Anda layak untuk KUR plafon Rp25 juta, bunga 6% setahun. Bisa dipakai renovasi atau tambah kamar. Mau survei?',
    choices: [
      {
        label: 'Ambil KUR untuk renovasi kamar',
        outcomes: [
          { w: 2, result: 'Pinjaman cair setelah survei. Modal renovasi aman, tapi angsuran bulanan menunggu.', fx: [{ t: 'money', v: 25_000_000 }, { t: 'stress', to: 'all', v: 2 }, { t: 'chain', id: 'eko_kur_survei_lanjutan', days: 12 }] },
          { w: 1, result: 'Survei lama dan syarat bertambah. Cairnya telat sebulan, tapi akhirnya ada.', fx: [{ t: 'money', v: 20_000_000 }, { t: 'chain', id: 'eko_kur_survei_lanjutan', days: 20 }] },
        ],
      },
      {
        label: 'Ambil KUR kecil Rp10 juta saja',
        outcomes: [{ result: 'Cair dalam seminggu dan angsuran ringan. Cukup untuk perbaikan penting.', fx: [{ t: 'money', v: 10_000_000 }, { t: 'rep', v: 1 }] }],
      },
      {
        label: 'Tolak, nggak mau berutang',
        outcomes: [{ result: 'Mbak Dewi pamit sopan. Kamu tenang karena tak ada beban cicilan.', fx: [{ t: 'sat', to: 'all', v: 1 }, { t: 'rep', v: 1 }] }],
      },
    ],
    ignore: { result: 'Tawaran lewat begitu saja. Mbak Dewi menutup berkasmu.', fx: [{ t: 'rep', v: 1 }] },
  },
  {
    id: 'eko_kur_survei_lanjutan',
    cat: 'ekonomi',
    chain: true,
    weight: 1,
    from: 'Bank (Mbak Dewi, marketing KUR)',
    text: 'Info angsuran KUR pertama sudah jatuh tempo: Rp1,2 juta per bulan. Mau bayar tepat waktu atau minta keringanan?',
    choices: [
      {
        label: 'Bayar penuh tepat waktu',
        cost: 1_200_000,
        outcomes: [{ result: 'Rekam jejak bagus. Bank menawarkan limit lebih besar suatu hari nanti.', fx: [{ t: 'rep', v: 1 }, { t: 'sat', to: 'all', v: 1 }] }],
      },
      {
        label: 'Minta keringanan karena kas lagi seret',
        outcomes: [
          { w: 1, result: 'Keringanan diterima, tapi bunga bertambah.', fx: [{ t: 'money', v: -800_000 }, { t: 'stress', to: 'all', v: 2 }] },
          { w: 1, result: 'Ditolak, kena denda keterlambatan.', fx: [{ t: 'money', v: -1_400_000 }, { t: 'rep', v: -1 }] },
        ],
      },
    ],
    ignore: { result: 'Angsuran telat dan petugas bank datang menagih ke kost. Penghuni jadi curiga.', fx: [{ t: 'money', v: -1_500_000 }, { t: 'rep', v: -2 }, { t: 'stress', to: 'all', v: 4 }] },
  },
  {
    id: 'eko_promo_wifi_provider',
    cat: 'ekonomi',
    weight: 6,
    cooldown: 90,
    world: { minTenants: 3 },
    from: 'Sales provider WiFi (Mas Rendi)',
    text: 'Permisi {bu}, kami lagi promo pasang WiFi fiber 50 Mbps khusus kost: Rp300 ribu per bulan, gratis instalasi bulan ini. Penghuni pasti suka.',
    choices: [
      {
        label: 'Pasang WiFi fiber untuk seluruh kost',
        cost: 300_000,
        outcomes: [
          { w: 3, result: 'Internet ngebut dan penghuni senang. Prospek kamar kosong naik karena WiFi jadi nilai jual.', fx: [{ t: 'sat', to: 'all', v: 7 }, { t: 'rep', v: 1 }, { t: 'flag', key: 'promo', days: 14 }] },
          { w: 1, result: 'Pasangnya molor dan sinyal ujung kamar putus-putus. Penghuni tetap protes.', fx: [{ t: 'sat', to: 'all', v: -3 }, { t: 'rep', v: -1 }] },
        ],
      },
      {
        label: 'Tawarkan penghuni patungan WiFi',
        outcomes: [{ result: 'Sebagian setuju, sebagian tidak. Yang setuju senang, yang menolak iri. Ada gesekan kecil.', fx: [{ t: 'sat', to: 'all', v: 1 }, { t: 'bond', to: 'all', v: -2, kind: 'patungan_wifi_ribut' }] }],
      },
      {
        label: 'Tolak, penghuni bisa pakai kuota masing-masing',
        outcomes: [{ result: 'Penghuni kerja online agak keberatan, tapi hemat bagimu.', fx: [{ t: 'sat', to: 'all', v: -3 }] }],
      },
    ],
    ignore: { result: 'Promo habis, sales pindah ke kost lain. Penghuni masih ngeluh sinyal lemot.', fx: [{ t: 'sat', to: 'all', v: -2 }] },
  },
  {
    id: 'eko_koperasi_keliling_penagih',
    cat: 'ekonomi',
    weight: 4,
    cooldown: 90,
    world: { minTenants: 2 },
    subject: { tenant: { maxCash: 600_000 } },
    from: 'Koperasi Keliling (Bu Heni)',
    text: 'Selamat siang {bu}. Saya dari koperasi simpan pinjam keliling. {name} punya cicilan yang belum dibayar dan katanya rumahnya di sini. Boleh bertemu?',
    choices: [
      {
        label: 'Antar ke {name} dan biarkan mereka bicara empat mata',
        outcomes: [
          { w: 2, result: '{name} cicil sebagian dan janji sisanya minggu depan. Bu Heni sopan dan pergi.', fx: [{ t: 'stress', to: 'subject', v: 4 }, { t: 'tenantCash', to: 'subject', v: -200_000 }] },
          { w: 1, result: '{name} malu dan marah karena dibawa ke depan penghuni lain.', fx: [{ t: 'sat', to: 'subject', v: -6 }, { t: 'bond', to: 'subject', v: -4, kind: 'dibuka_utangnya' }] },
        ],
      },
      {
        label: 'Bilang {name} sedang keluar dan titip pesan',
        outcomes: [{ result: 'Bu Heni mengangguk. {name} berterima kasih karena tidak dipermalukan, tapi utang tetap harus dibayar.', fx: [{ t: 'bond', to: 'subject', v: 5, kind: 'melindungi_privasi' }, { t: 'stress', to: 'subject', v: 2 }] }],
      },
      {
        label: 'Tegaskan kost bukan tempat menagih utang',
        outcomes: [{ result: 'Bu Heni pergi tanpa bantahan. Penghuni lega kost tak dijadikan sarang penagih.', fx: [{ t: 'rep', v: 1 }, { t: 'sat', to: 'all', v: 2 }] }],
      },
    ],
    ignore: { result: 'Bu Heni menunggu di pagar dan menyapa semua yang lewat. {name} jadi malu, keluar kamar pun ogah.', fx: [{ t: 'stress', to: 'subject', v: 7 }, { t: 'sat', to: 'subject', v: -5 }] },
  },
]);
