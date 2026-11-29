import { defineEvents } from '../../engine/events/define';

/** Kejadian musiman: Ramadan, Lebaran, Idul Adha, tahun ajaran, ujian, hari raya, 17-an, akhir tahun, hujan/kemarau. */
export default defineEvents([
  {
    id: 'ramadan_sahur_keliling_ribut',
    cat: 'musiman',
    weight: 6,
    cooldown: 200,
    world: { season: 'ramadan', minTenants: 2 },
    subject: { tenant: true },
    text: '{bu}, jam 3 pagi ada rombongan anak muda sahur on the road lewat gang, teriak-teriak sambil pukul galon. {name} kebangun dan nggak bisa tidur lagi. Gimana ya, {bu}?',
    choices: [
      {
        label: 'Temui ketua pemuda gang, minta keliling lebih pelan',
        outcomes: [
          { w: 3, result: 'Ketua pemuda ngerti dan janji bawa kentongan kecil aja, nggak teriak. Gang jadi lebih adem.', fx: [{ t: 'sat', to: 'all', v: 4 }, { t: 'bond', to: 'subject', v: 4, kind: 'dibela_soal_berisik' }] },
          { w: 1, result: 'Mereka tersinggung dibilang berisik di bulan puasa. Besoknya malah makin kencang, dan kamu jadi omongan gang.', fx: [{ t: 'rep', v: -1 }, { t: 'sat', to: 'subject', v: -3 }] },
        ],
      },
      {
        label: 'Bagikan penutup telinga dan bilang ini cuma sebulan',
        cost: 60_000,
        outcomes: [{ result: 'Penutup telinga lumayan membantu. {name} tertawa, "Ya udah {bu}, namanya juga Ramadan."', fx: [{ t: 'sat', to: 'subject', v: 2 }, { t: 'stress', to: 'subject', v: -3 }] }],
      },
      {
        label: 'Ikut gabung sahur bareng mereka sekali-sekali',
        outcomes: [{ result: 'Kamu ikut sahur keliling sambil bawa termos teh. Capek, tapi anak gang jadi segan dan makin akrab sama kost.', fx: [{ t: 'rep', v: 1 }, { t: 'stress', to: 'all', v: 3 }, { t: 'bond', to: 'all', v: 3, kind: 'sahur_bareng_gang' }] }],
      },
    ],
    ignore: { result: '{name} kurang tidur berhari-hari dan jadi gampang marah di kantor atau kampus.', fx: [{ t: 'stress', to: 'subject', v: 7 }, { t: 'sat', to: 'subject', v: -4 }] },
  },
  {
    id: 'ramadan_buka_bersama_kost',
    cat: 'musiman',
    weight: 6,
    cooldown: 220,
    world: { season: 'ramadan', minTenants: 3 },
    from: 'system',
    text: 'Anak-anak kost lagi bahas buka bersama di teras. Ada yang usul patungan, ada yang nunggu kamu ikut menyumbang takjil. Menurutmu gimana?',
    choices: [
      {
        label: 'Traktir takjil dan nasi kotak buat semua',
        cost: 350_000,
        outcomes: [{ result: 'Teras penuh, es buah habis dalam sepuluh menit. Yang non-Muslim pun ikut nimbrung dengan senang hati.', fx: [{ t: 'sat', to: 'all', v: 7 }, { t: 'bond', to: 'all', v: 5, kind: 'buka_bersama_kost' }, { t: 'flag', key: 'kost_akrab', days: 10 }, { t: 'chain', id: 'ramadan_buka_bersama_kost_takjil', days: 4 }] }],
      },
      {
        label: 'Patungan, kamu cuma sediakan tikar dan galon',
        cost: 40_000,
        outcomes: [{ result: 'Menu seadanya tapi seru. Ada yang bawa gorengan, ada yang bawa kolak buatan ibunya.', fx: [{ t: 'sat', to: 'all', v: 3 }, { t: 'bond', to: 'all', v: 3, kind: 'buka_patungan' }] }],
      },
      {
        label: 'Biarin mereka urus sendiri',
        outcomes: [{ result: 'Mereka tetap jadi, tapi ada yang bisik-bisik, "Juragan kita nggak ikut ya."', fx: [{ t: 'sat', to: 'all', v: -2 }] }],
      },
    ],
    ignore: { result: 'Rencana bubar karena nggak ada yang pegang. Masing-masing buka puasa sendirian di kamar.', fx: [{ t: 'sat', to: 'all', v: -3 }] },
  },
  {
    id: 'ramadan_buka_bersama_kost_takjil',
    cat: 'musiman',
    chain: true,
    weight: 1,
    expire: 2,
    from: 'system',
    text: 'Sisa takjil banyak banget, dan anak-anak gang mulai ngintip dari pagar. Ibu-ibu sekitar juga ikut penasaran.',
    choices: [
      {
        label: 'Bagi-bagi takjil gratis ke warga gang',
        cost: 120_000,
        outcomes: [{ result: 'Warga berterima kasih, Bu RT sampai mampir bilang kost ini "peduli lingkungan".', fx: [{ t: 'rep', v: 2 }, { t: 'sat', to: 'all', v: 3 }] }],
      },
      {
        label: 'Simpan buat sahur anak kost',
        outcomes: [{ result: 'Anak kost senang dapat sahur gratis. Warga sekitar sih biasa saja.', fx: [{ t: 'sat', to: 'all', v: 4 }, { t: 'bond', to: 'all', v: 2, kind: 'sahur_gratis' }] }],
      },
    ],
    ignore: { result: 'Takjil basi di dapur. Sayang banget, dan baunya ke mana-mana.', fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: -6 }, { t: 'sat', to: 'all', v: -2 }] },
  },
  {
    id: 'ramadan_tarawih_pulang_larut',
    cat: 'musiman',
    weight: 5,
    cooldown: 220,
    world: { season: 'ramadan', minTenants: 1 },
    subject: { tenant: { religion: ['islam'] } },
    text: '{bu}, {sorry}, boleh nggak pintu gerbang jangan digembok jam 10 malam? Kadang tadarusan di musala sampai larut, {name} nggak enak kalau harus ketuk-ketuk.',
    choices: [
      {
        label: 'Longgarkan jam malam selama Ramadan',
        outcomes: [{ result: 'Gerbang baru dikunci setelah jam 11.30. {name} lega, tapi ada penghuni lain yang agak waswas soal keamanan.', fx: [{ t: 'sat', to: 'subject', v: 6 }, { t: 'bond', to: 'subject', v: 4, kind: 'jam_malam_diperlonggar' }, { t: 'stress', to: 'neighbors', v: 2 }] }],
      },
      {
        label: 'Kasih kunci duplikat gerbang ke {name}',
        outcomes: [
          { w: 3, result: '{name} amanah, gerbang selalu dikunci lagi. Praktis semua.', fx: [{ t: 'sat', to: 'subject', v: 5 }, { t: 'bond', to: 'subject', v: 5, kind: 'dipercaya_kunci' }] },
          { w: 1, result: 'Kunci sempat ketinggalan di musala dan gerbang terbuka semalaman. Untung nggak ada apa-apa.', fx: [{ t: 'rep', v: -1 }, { t: 'sat', to: 'subject', v: 2 }] },
        ],
      },
      {
        label: 'Tetap jam 10, aturan ya aturan',
        outcomes: [{ result: '{name} mengangguk, tapi tarawihnya jadi pindah ke musala yang lebih dekat dan jarang ngobrol sama kamu.', fx: [{ t: 'sat', to: 'subject', v: -4 }, { t: 'bond', to: 'subject', v: -3, kind: 'aturan_kaku' }] }],
      },
    ],
    ignore: { result: '{name} akhirnya manjat pagar. Kamu baru tahu dari CCTV warung sebelah.', fx: [{ t: 'sat', to: 'subject', v: -3 }, { t: 'rep', v: -1 }] },
  },
  {
    id: 'lebaran_izin_mudik_keringanan',
    cat: 'musiman',
    weight: 7,
    cooldown: 220,
    world: { season: 'lebaran', minTenants: 2 },
    subject: { tenant: { minLivedMonths: 1 } },
    text: '{bu}, {sorry}, {name} mau mudik dua minggu, kamar kosong. Boleh nggak sewa bulan ini dikurangi? Tiket udah mahal banget soalnya.',
    choices: [
      {
        label: 'Kasih diskon 50% bulan ini',
        cost: 400_000,
        outcomes: [{ result: '{name} terharu. "Nanti saya bawain oleh-oleh dari kampung ya, {bu}."', fx: [{ t: 'sat', to: 'subject', v: 9 }, { t: 'bond', to: 'subject', v: 8, kind: 'keringanan_mudik' }, { t: 'chain', id: 'lebaran_izin_mudik_oleh_oleh', days: 12 }] }],
      },
      {
        label: 'Bayar penuh, tapi boleh dicicil dua kali',
        outcomes: [{ result: '{name} setuju dan mencicil dengan tertib. Kas aman, tapi nggak ada kejutan manis.', fx: [{ t: 'sat', to: 'subject', v: 1 }, { t: 'money', v: 200_000 }] }],
      },
      {
        label: 'Tolak, kamar tetap dihitung penuh',
        outcomes: [
          { w: 2, result: '{name} cemberut tapi tetap bayar. Dia jadi lebih pendiam setelahnya.', fx: [{ t: 'money', v: 400_000 }, { t: 'sat', to: 'subject', v: -6 }] },
          { w: 1, result: '{name} bilang mau cari kost yang lebih murah setelah balik dari kampung.', fx: [{ t: 'sat', to: 'subject', v: -8 }, { t: 'leave', to: 'subject', reason: 'tidak_betah' }] },
        ],
      },
    ],
    ignore: { result: '{name} pergi mudik tanpa kejelasan. Tagihan bulan ini jadi serba nggak enak ditagih.', fx: [{ t: 'sat', to: 'subject', v: -3 }, { t: 'money', v: -100_000 }] },
  },
  {
    id: 'lebaran_izin_mudik_oleh_oleh',
    cat: 'musiman',
    chain: true,
    weight: 1,
    expire: 3,
    text: '{name} sudah balik dari kampung dan bawa bungkusan besar: dodol, keripik, dan rendang buatan ibunya. "Buat {bu}, {sorry} kalau cuma sedikit."',
    choices: [
      {
        label: 'Terima dengan senang hati, ajak makan bareng',
        outcomes: [{ result: 'Satu kost kebagian rendang. Dapur ramai dan semua pada muji masakan ibunya {name}.', fx: [{ t: 'sat', to: 'all', v: 5 }, { t: 'bond', to: 'subject', v: 6, kind: 'oleh_oleh_kampung' }] }],
      },
      {
        label: 'Simpan buat diri sendiri aja',
        outcomes: [{ result: 'Kamu makan sendirian. Enak sih, tapi ada yang melihat dan sedikit iri.', fx: [{ t: 'sat', to: 'neighbors', v: -2 }, { t: 'bond', to: 'subject', v: 2, kind: 'oleh_oleh_diterima' }] }],
      },
    ],
    ignore: { result: 'Bungkusan ditaruh di meja dan nggak ada yang urus. Besoknya sudah apek.', fx: [{ t: 'bond', to: 'subject', v: -3, kind: 'oleh_oleh_cuek' }] },
  },
  {
    id: 'lebaran_thr_penjaga_petugas',
    cat: 'musiman',
    weight: 6,
    cooldown: 220,
    world: { season: 'lebaran' },
    from: 'Pak Slamet (tukang sampah)',
    text: 'Assalamualaikum {bu}, {sorry} ganggu. Mau silaturahmi, sekalian kalau ada rezeki buat THR. Anak saya mau lebaran tahun ini.',
    choices: [
      {
        label: 'Kasih amplop Rp200 ribu plus kue lebaran',
        cost: 200_000,
        outcomes: [{ result: 'Pak Slamet mendoakan kost ramai penghuni dan lancar rezeki. Lorong kost selalu bersih sepanjang tahun.', fx: [{ t: 'rep', v: 1 }, { t: 'room', to: 'all', field: 'cleanliness', v: 10 }] }],
      },
      {
        label: 'Kasih Rp50 ribu aja, kas lagi mepet',
        cost: 50_000,
        outcomes: [{ result: 'Beliau tetap tersenyum dan berterima kasih, meski tampak berharap lebih.', fx: [{ t: 'sat', to: 'all', v: 1 }] }],
      },
      {
        label: 'Minta anak kost patungan buat THR',
        outcomes: [
          { w: 2, result: 'Anak kost patungan Rp10 ribu per kepala dan senang bisa ikut berbagi.', fx: [{ t: 'bond', to: 'all', v: 3, kind: 'patungan_thr' }] },
          { w: 1, result: 'Ada yang protes, "Kok kita yang disuruh nanggung, juragan?"', fx: [{ t: 'sat', to: 'all', v: -3 }] },
        ],
      },
    ],
    ignore: { result: 'Pak Slamet pulang tanpa banyak bicara. Pas lewat lagi, sampah kost agak telat diambil.', fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: -8 }, { t: 'rep', v: -1 }] },
  },
  {
    id: 'lebaran_kost_kosong_maling',
    cat: 'musiman',
    weight: 5,
    cooldown: 220,
    world: { season: 'lebaran', minVacant: 2 },
    from: 'Pak RT',
    text: 'Pak, hati-hati ya. Tiap Lebaran ada maling incar kost yang ditinggal mudik. Kemarin dua gang sebelah sudah kehilangan motor. Kost Bapak gimana jaganya?',
    choices: [
      {
        label: 'Pasang gembok tambahan dan lampu sensor',
        cost: 300_000,
        outcomes: [{ result: 'Gerbang lebih kokoh dan lampu menyala otomatis tiap malam. Pak RT mengangguk puas.', fx: [{ t: 'sat', to: 'all', v: 3 }, { t: 'rep', v: 1 }] }],
      },
      {
        label: 'Minta Pak RT atur ronda lebih sering',
        outcomes: [
          { w: 3, result: 'Ronda ditambah, nggak ada kejadian aneh sepanjang libur Lebaran.', fx: [{ t: 'bond', to: 'all', v: 2, kind: 'ronda_gang' }, { t: 'stress', to: 'all', v: -2 }] },
          { w: 1, result: 'Ronda ternyata cuma bertahan dua malam, lalu pos jaga kosong lagi.', fx: [{ t: 'stress', to: 'all', v: 3 }] },
        ],
      },
      {
        label: 'Alah, nggak ada apa-apa kok',
        outcomes: [{ result: 'Kamu nyantai, tapi diam-diam ada penghuni yang cek lagi gerbang sebelum pulang kampung.', fx: [{ t: 'chain', id: 'lebaran_kost_kosong_maling_ketahuan', days: 5 }] }],
      },
    ],
    ignore: { result: 'Beberapa penghuni pulang kampung dengan perasaan was-was soal kost kosong.', fx: [{ t: 'stress', to: 'all', v: 4 }, { t: 'rep', v: -1 }] },
  },
  {
    id: 'lebaran_kost_kosong_maling_ketahuan',
    cat: 'musiman',
    chain: true,
    weight: 1,
    expire: 1,
    from: 'Pak RT',
    text: 'Pak, subuh tadi ada orang tak dikenal manjat pagar kost. Untung warga yang lagi sahur sempat teriak dan dia kabur. Tolong dicek barang.',
    choices: [
      {
        label: 'Lapor polisi dan pasang CCTV',
        cost: 500_000,
        outcomes: [{ result: 'Polisi cuma mencatat, tapi CCTV baru bikin penghuni merasa lebih aman.', fx: [{ t: 'rep', v: 1 }, { t: 'sat', to: 'all', v: 4 }] }],
      },
      {
        label: 'Cukup gemboki ulang dan kasih tahu warga',
        cost: 80_000,
        outcomes: [{ result: 'Aman untuk sementara. Tapi ada yang bilang kost kurang serius soal keamanan.', fx: [{ t: 'sat', to: 'all', v: -1 }, { t: 'rep', v: -1 }] }],
      },
    ],
    ignore: { result: 'Salah satu kamar kehilangan helm dan sepatu. Penghuni kecewa kamu lambat.', fx: [{ t: 'sat', to: 'all', v: -6 }, { t: 'rep', v: -2 }] },
  },
  {
    id: 'lebaran_titip_kucing_mudik',
    cat: 'musiman',
    weight: 4,
    cooldown: 220,
    world: { season: 'lebaran' },
    subject: { tenant: { habit: 'kucing_diam_diam' } },
    text: '{bu}, {sorry}, saya ngaku... kucing saya selama ini ada di kamar {room}. Lebaran saya mau mudik seminggu. Boleh titip kucing sama {bu}? Nanti saya ganti uang pasirnya.',
    choices: [
      {
        label: 'Boleh, titip aja, kamu yang kasih makan',
        outcomes: [
          { w: 3, result: 'Si kucing manja banget dan jadi maskot gang. {name} terharu waktu pulang.', fx: [{ t: 'bond', to: 'subject', v: 8, kind: 'titip_kucing' }, { t: 'sat', to: 'subject', v: 6 }, { t: 'stress', to: 'all', v: -3 }] },
          { w: 1, result: 'Kucingnya kabur dua hari lalu ketemu di warung sebelah. Panik semua.', fx: [{ t: 'stress', to: 'subject', v: 8 }, { t: 'bond', to: 'subject', v: 2, kind: 'titip_kucing' }] },
        ],
      },
      {
        label: 'Titip ke pet shop, kamu tanggung biaya',
        cost: 250_000,
        outcomes: [{ result: 'Kucing aman dan terawat. {name} berterima kasih tapi agak canggung karena ketahuan.', fx: [{ t: 'sat', to: 'subject', v: 5 }, { t: 'bond', to: 'subject', v: 4, kind: 'pet_shop' }] }],
      },
      {
        label: 'Tegaskan aturan: dilarang pelihara hewan',
        outcomes: [{ result: '{name} akhirnya bawa kucing ikut mudik naik travel dan stres berat. Kamu dianggap kaku.', fx: [{ t: 'sat', to: 'subject', v: -7 }, { t: 'stress', to: 'subject', v: 5 }] }],
      },
    ],
    ignore: { result: 'Kucing itu mengeong semalaman di kamar kosong. Penghuni lain terganggu.', fx: [{ t: 'sat', to: 'neighbors', v: -5 }, { t: 'bond', to: 'subject', v: -3, kind: 'kucing_terlantar' }] },
  },
  {
    id: 'idul_adha_daging_kurban',
    cat: 'musiman',
    weight: 6,
    cooldown: 250,
    world: { season: 'idul_adha' },
    from: 'Pak RT',
    text: 'Pak, panitia kurban gang kita sudah potong dua sapi. Kost Bapak kebagian daging buat penghuni. Mau diambil sekarang atau besok?',
    choices: [
      {
        label: 'Ambil sendiri, bikin sate bareng anak kost',
        cost: 80_000,
        outcomes: [{ result: 'Satean di teras ramai banget. Yang nggak merayakan pun ikut makan dan ngobrol.', fx: [{ t: 'sat', to: 'all', v: 7 }, { t: 'bond', to: 'all', v: 5, kind: 'sate_bareng' }, { t: 'flag', key: 'kost_akrab', days: 7 }] }],
      },
      {
        label: 'Bagi rata, tiap kamar dapat satu kantong',
        outcomes: [{ result: 'Semua dapat jatah dan senang, walau ada yang nggak tahu mau diapakan karena nggak punya kompor.', fx: [{ t: 'sat', to: 'all', v: 3 }] }],
      },
      {
        label: 'Sumbang uang aja buat panitia kurban',
        cost: 150_000,
        outcomes: [{ result: 'Panitia berterima kasih. Warga makin hormat sama kost kamu.', fx: [{ t: 'rep', v: 2 }] }],
      },
    ],
    ignore: { result: 'Daging nggak jadi diambil dan jatah kost dibagikan ke gang sebelah.', fx: [{ t: 'rep', v: -1 }, { t: 'sat', to: 'all', v: -2 }] },
  },
  {
    id: 'tahun_ajaran_rebutan_kamar',
    cat: 'musiman',
    weight: 8,
    cooldown: 250,
    world: { season: 'tahun_ajaran', minVacant: 1 },
    from: 'system',
    text: 'Musim mahasiswa baru! Ada tiga calon penghuni berebut kamar kosong dan semuanya bawa DP sekaligus. Satu bilang dia dari luar kota, satu bawa orang tua, satu sudah kenal anak kost sini.',
    choices: [
      {
        label: 'Naikkan harga dikit dan lelang siapa cepat bayar',
        outcomes: [
          { w: 3, result: 'Satu calon langsung transfer. Pemasukan bagus, tapi dua calon lainnya pasang muka kecewa.', fx: [{ t: 'money', v: 1_500_000 }, { t: 'rep', v: -1 }] },
          { w: 1, result: 'Mereka saling gontok-gontokan di grup WA dan kost kamu jadi bahan omongan.', fx: [{ t: 'rep', v: -2 }, { t: 'money', v: 1_000_000 }] },
        ],
      },
      {
        label: 'Prioritaskan yang kenal penghuni lama',
        outcomes: [{ result: 'Penghuni lama senang, suasana kost makin guyub. Meski kamu kehilangan peluang harga lebih tinggi.', fx: [{ t: 'money', v: 800_000 }, { t: 'sat', to: 'all', v: 4 }, { t: 'bond', to: 'all', v: 3, kind: 'rekomendasi_teman' }] }],
      },
      {
        label: 'Undi pakai kocokan secara terbuka',
        outcomes: [{ result: 'Adil dan disorot warganet kampus sebagai kost yang jujur. Reputasi naik.', fx: [{ t: 'rep', v: 2 }, { t: 'money', v: 900_000 }] }],
      },
    ],
    ignore: { result: 'Ketiganya menyerah dan pindah ke kost lain yang lebih sigap.', fx: [{ t: 'rep', v: -1 }, { t: 'money', v: -200_000 }] },
  },
  {
    id: 'tahun_ajaran_ortu_survei',
    cat: 'musiman',
    weight: 7,
    cooldown: 250,
    world: { season: 'tahun_ajaran', minVacant: 1 },
    from: 'Bu Ratna (calon wali penghuni)',
    text: 'Permisi, Bu/Pak. Anak saya diterima kuliah di sini. Boleh saya lihat kamarnya, dapur, dan toiletnya dulu? Saya agak khawatir lepas anak sendirian.',
    choices: [
      {
        label: 'Antar keliling, jawab semua pertanyaan dengan sabar',
        outcomes: [{ result: 'Beliau lega dan langsung transfer DP. "Saya titip anak ya, {bu}."', fx: [{ t: 'money', v: 800_000 }, { t: 'rep', v: 1 }, { t: 'chain', id: 'tahun_ajaran_ortu_survei_titip', days: 9 }] }],
      },
      {
        label: 'Kasih brosur dan biarkan lihat-lihat sendiri',
        outcomes: [{ result: 'Beliau lihat-lihat sebentar, bilang "nanti kami kabari," lalu pergi tanpa kepastian.', fx: [{ t: 'rep', v: -1 }] }],
      },
      {
        label: 'Tawarkan diskon pendaftaran supaya langsung deal',
        cost: 150_000,
        outcomes: [
          { w: 2, result: 'Deal! Beliau senang dan merekomendasikan kost ke teman arisannya.', fx: [{ t: 'money', v: 1_000_000 }, { t: 'rep', v: 1 }] },
          { w: 1, result: 'Beliau malah curiga, "Kok murah banget, ada apanya?" dan batal.', fx: [{ t: 'rep', v: -1 }] },
        ],
      },
    ],
    ignore: { result: 'Pesan tak dijawab. Bu Ratna mencari kost lain di dekat kampus.', fx: [{ t: 'rep', v: -1 }, { t: 'money', v: -100_000 }] },
  },
  {
    id: 'tahun_ajaran_ortu_survei_titip',
    cat: 'musiman',
    chain: true,
    weight: 1,
    expire: 3,
    from: 'Bu Ratna (wali penghuni baru)',
    text: 'Bu/Pak, anak saya sudah pindah kemarin. Saya kirim kardus kasur dan lemari kecil, boleh minta tolong penjaga bantu naikkan ke lantai dua? Nanti saya kasih uang rokok.',
    choices: [
      {
        label: 'Bantu angkat bareng penghuni lain',
        outcomes: [{ result: 'Ibu itu terharu. Penghuni baru langsung merasa disambut dan cepat akrab.', fx: [{ t: 'sat', to: 'all', v: 3 }, { t: 'bond', to: 'all', v: 3, kind: 'sambut_penghuni_baru' }] }],
      },
      {
        label: 'Tarif jasa angkat Rp100 ribu',
        outcomes: [{ result: 'Beliau bayar tanpa protes, tapi senyumnya agak kaku.', fx: [{ t: 'money', v: 100_000 }, { t: 'rep', v: -1 }] }],
      },
    ],
    ignore: { result: 'Barang menumpuk di lorong dan jadi penghalang jalan berhari-hari.', fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: -6 }, { t: 'sat', to: 'all', v: -3 }] },
  },
  {
    id: 'ujian_begadang_minta_tenang',
    cat: 'musiman',
    weight: 6,
    cooldown: 200,
    world: { season: 'ujian', minTenants: 3 },
    subject: { tenant: { occupation: ['mahasiswa'] }, other: { habit: 'musik_keras' }, neighbor: true },
    text: '{bu}, {name} lagi UAS besok pagi, tapi {other} putar musik keras banget sampai tengah malam. Bisa tolong ditegur?',
    choices: [
      {
        label: 'Ketuk pintu {other}, minta pelan sampai ujian selesai',
        outcomes: [
          { w: 3, result: '{other} minta maaf dan memakai headphone. {name} bisa belajar dengan tenang.', fx: [{ t: 'sat', to: 'subject', v: 6 }, { t: 'rift', v: 5 }] },
          { w: 1, result: '{other} merasa dipojokkan dan membalas dengan wajah masam. Suasana lorong jadi dingin.', fx: [{ t: 'sat', to: 'other', v: -5 }, { t: 'rift', v: -8 }] },
        ],
      },
      {
        label: 'Umumkan jam tenang 21.00-05.00 untuk semua',
        outcomes: [{ result: 'Aturan baru disambut baik oleh yang kuliah, tapi yang kerja shift malam agak sungut-sungut.', fx: [{ t: 'sat', to: 'all', v: 2 }, { t: 'stress', to: 'all', v: -2 }] }],
      },
      {
        label: 'Sarankan {name} belajar di perpustakaan kampus',
        outcomes: [{ result: '{name} nurut, walau tampak agak kecewa karena merasa kamar sendiri nggak nyaman.', fx: [{ t: 'sat', to: 'subject', v: -3 }, { t: 'stress', to: 'subject', v: 3 }] }],
      },
    ],
    ignore: { result: '{name} nggak tidur, ujian berantakan, dan dia curhat panjang ke teman soal kost yang berisik.', fx: [{ t: 'stress', to: 'subject', v: 8 }, { t: 'sat', to: 'subject', v: -6 }, { t: 'rift', v: -6 }] },
  },
  {
    id: 'natal_pohon_dan_ibadah',
    cat: 'musiman',
    weight: 5,
    cooldown: 250,
    world: { season: 'natal' },
    subject: { tenant: { religion: ['kristen', 'katolik'] } },
    text: '{bu}, {sorry}, {name} mau pasang pohon Natal kecil di kamar dan tanggal 24 malam ada misa/ibadah di gereja. Boleh pulang agak malam? Nanti saya bawakan kue Natal buat anak kost.',
    choices: [
      {
        label: 'Silakan, kasih izin pulang malam dan bantu dekor',
        cost: 60_000,
        outcomes: [{ result: 'Pohon kecil dengan lampu kelap-kelip bikin lorong lebih hangat. Penghuni lain ikut foto-foto.', fx: [{ t: 'sat', to: 'subject', v: 7 }, { t: 'bond', to: 'subject', v: 6, kind: 'natal_dihargai' }, { t: 'sat', to: 'all', v: 2 }] }],
      },
      {
        label: 'Izinkan, tapi tolong jangan bikin pesta di teras',
        outcomes: [{ result: '{name} setuju. Perayaan sederhana, tenang, dan nggak ada yang terganggu.', fx: [{ t: 'sat', to: 'subject', v: 3 }, { t: 'stress', to: 'all', v: -2 }] }],
      },
      {
        label: 'Batasi lampu karena listrik naik',
        outcomes: [{ result: '{name} paham dan memasang lampu hanya pas malam Natal. Dia nggak protes, tapi agak murung.', fx: [{ t: 'sat', to: 'subject', v: -3 }, { t: 'money', v: 30_000 }] }],
      },
    ],
    ignore: { result: '{name} merayakan Natal diam-diam di kamar tanpa ada yang menyapa. Sepi banget.', fx: [{ t: 'sat', to: 'subject', v: -5 }, { t: 'bond', to: 'subject', v: -3, kind: 'natal_dicuekin' }] },
  },
  {
    id: 'imlek_angpao_penghuni',
    cat: 'musiman',
    weight: 4,
    cooldown: 250,
    world: { season: 'imlek' },
    subject: { tenant: { religion: ['buddha', 'konghucu'] } },
    text: '{bu}, Gong Xi Fa Cai! Keluarga {name} kirim banyak kue keranjang dan jeruk. Boleh dibagi ke satu kost? Katanya biar rezeki ikut mengalir.',
    choices: [
      {
        label: 'Terima dan bagikan, balas dengan angpao kecil',
        cost: 100_000,
        outcomes: [{ result: 'Satu kost kebagian kue keranjang dan jeruk. {name} senang, anak-anak kost belajar soal tradisi Imlek.', fx: [{ t: 'sat', to: 'all', v: 5 }, { t: 'bond', to: 'subject', v: 7, kind: 'imlek_berbagi' }] }],
      },
      {
        label: 'Terima dan bagikan, tanpa angpao balasan',
        outcomes: [{ result: 'Semua senang kebagian, tapi {name} berharap sedikit lebih dari ucapan terima kasih.', fx: [{ t: 'sat', to: 'all', v: 3 }, { t: 'bond', to: 'subject', v: 2, kind: 'imlek_berbagi' }] }],
      },
      {
        label: 'Tolak halus karena takut basi di dapur',
        outcomes: [{ result: '{name} agak kaget dan sedikit tersinggung, walau berusaha memaklumi.', fx: [{ t: 'sat', to: 'subject', v: -5 }, { t: 'bond', to: 'subject', v: -4, kind: 'hadiah_ditolak' }] }],
      },
    ],
    ignore: { result: 'Kue keranjang dibiarkan di ruang tamu dan mulai berjamur. {name} sedih melihatnya.', fx: [{ t: 'sat', to: 'subject', v: -4 }, { t: 'room', to: 'all', field: 'cleanliness', v: -4 }] },
  },
  {
    id: 'nyepi_hari_sunyi_bali',
    cat: 'musiman',
    weight: 4,
    cooldown: 300,
    world: { season: 'nyepi' },
    subject: { tenant: { religion: ['hindu'] } },
    text: '{bu}, {sorry}, besok Nyepi. {name} mau menjalankan catur brata penyepian: nggak nyalakan api atau lampu, nggak bepergian, dan nggak ribut seharian. Mohon pengertian ya.',
    choices: [
      {
        label: 'Umumkan ke semua dan minta hormati, lampu lorong dimatikan',
        outcomes: [{ result: 'Kost hening seharian. Yang nggak merayakan pun ikut tenang. {name} terharu dengan penghormatanmu.', fx: [{ t: 'sat', to: 'subject', v: 8 }, { t: 'bond', to: 'subject', v: 8, kind: 'nyepi_dihormati' }, { t: 'stress', to: 'all', v: -4 }, { t: 'money', v: 20_000 }] }],
      },
      {
        label: 'Izinkan, tapi penghuni lain tetap normal',
        outcomes: [{ result: '{name} menjalankan Nyepi di kamarnya dengan tenang. Kost lain berjalan seperti biasa.', fx: [{ t: 'sat', to: 'subject', v: 3 }] }],
      },
      {
        label: 'Bilang kalau listrik harus tetap nyala karena kost umum',
        outcomes: [{ result: '{name} mengalah dan memakai penutup mata. Dia tidak komplain, tapi jelas kecewa.', fx: [{ t: 'sat', to: 'subject', v: -6 }, { t: 'bond', to: 'subject', v: -5, kind: 'nyepi_tidak_dihargai' }] }],
      },
    ],
    ignore: { result: 'Tidak ada yang menyiapkan apa-apa. Malam hari, teras ramai dan {name} terganggu.', fx: [{ t: 'sat', to: 'subject', v: -6 }, { t: 'stress', to: 'subject', v: 5 }] },
  },
  {
    id: 'agustusan_lomba_dan_iuran',
    cat: 'musiman',
    weight: 7,
    cooldown: 300,
    world: { season: 'agustusan' },
    from: 'Pak RT',
    text: 'Pak, panitia 17-an butuh sumbangan buat hadiah lomba. Kost Bapak biasanya ikut dulu. Mau berapa? Lomba makan kerupuk sama balap karung udah ada pesertanya.',
    choices: [
      {
        label: 'Sumbang Rp500 ribu dan kost ikut lomba',
        cost: 500_000,
        outcomes: [{ result: 'Anak kost ikut tarik tambang dan makan kerupuk, ketawa sampai sakit perut. Warga gang makin akrab.', fx: [{ t: 'rep', v: 2 }, { t: 'sat', to: 'all', v: 6 }, { t: 'bond', to: 'all', v: 5, kind: 'lomba_agustusan' }, { t: 'chain', id: 'agustusan_panjat_pinang_final', days: 3 }] }],
      },
      {
        label: 'Sumbang Rp200 ribu, nonton aja dari teras',
        cost: 200_000,
        outcomes: [{ result: 'Aman dan sopan. Anak kost cuma bersorak sambil makan gorengan.', fx: [{ t: 'rep', v: 1 }, { t: 'sat', to: 'all', v: 2 }] }],
      },
      {
        label: 'Bilang kas kost lagi tipis, minta maaf',
        outcomes: [{ result: 'Pak RT mengangguk, walau ada ibu-ibu yang bisik, "Kost segede itu, masa nggak ikut?"', fx: [{ t: 'rep', v: -1 }] }],
      },
    ],
    ignore: { result: 'Panitia nggak dibalas dan kost nggak disebut di spanduk sponsor. Warga pada nyindir.', fx: [{ t: 'rep', v: -2 }] },
  },
  {
    id: 'agustusan_panjat_pinang_final',
    cat: 'musiman',
    chain: true,
    weight: 1,
    expire: 2,
    from: 'Pak RT',
    text: 'Pak, besok final panjat pinang. Tim gang kita kurang satu orang. Bapak punya anak kost yang kuat dan mau gantian jadi pijakan?',
    choices: [
      {
        label: 'Daftarkan tim anak kost, kasih mereka kaus seragam',
        cost: 200_000,
        outcomes: [
          { w: 2, result: 'Tim kost menang hadiah sepeda dan jadi pahlawan gang. Foto kemenangan dipajang di pos ronda.', fx: [{ t: 'rep', v: 2 }, { t: 'sat', to: 'all', v: 7 }, { t: 'bond', to: 'all', v: 6, kind: 'menang_panjat_pinang' }] },
          { w: 2, result: 'Kalah, tapi semua tertawa sambil lumuran oli. Kost terkenal sebagai tim paling kocak.', fx: [{ t: 'rep', v: 1 }, { t: 'sat', to: 'all', v: 4 }, { t: 'bond', to: 'all', v: 4, kind: 'kalah_tapi_seru' }] },
        ],
      },
      {
        label: 'Sampaikan saja, tapi biarkan anak kost memutuskan sendiri',
        outcomes: [{ result: 'Dua orang mau ikut. Meski nggak menang, mereka senang bisa ikut.', fx: [{ t: 'sat', to: 'all', v: 2 }] }],
      },
    ],
    ignore: { result: 'Tim gang jadi kekurangan orang dan kalah di babak awal. Warga agak kecewa.', fx: [{ t: 'rep', v: -1 }] },
  },
  {
    id: 'akhir_tahun_petasan_pesta',
    cat: 'musiman',
    weight: 6,
    cooldown: 250,
    world: { season: 'akhir_tahun', minTenants: 3 },
    subject: { tenant: true },
    text: '{bu}, malam tahun baru {name} mau ngadain bakar-bakar jagung dan nyalain kembang api di teras. Boleh nggak? Janji cuma sampai jam 12.30.',
    choices: [
      {
        label: 'Boleh, tapi pakai kembang api kecil dan bersih-bersih sendiri',
        outcomes: [
          { w: 3, result: 'Pesta sederhana dan seru. Semua kebagian jagung bakar, teras bersih lagi pagi harinya.', fx: [{ t: 'sat', to: 'all', v: 6 }, { t: 'bond', to: 'all', v: 4, kind: 'tahun_baru_bareng' }] },
          { w: 1, result: 'Percikan kembang api mengenai jemuran dan hampir bikin kebakaran kecil. Untung cepat disiram.', fx: [{ t: 'stress', to: 'all', v: 6 }, { t: 'room', to: 'all', field: 'condition', v: -4 }] },
        ],
      },
      {
        label: 'Larang petasan, ganti nobar countdown di ruang tengah',
        cost: 60_000,
        outcomes: [{ result: 'Aman, hangat, dan tenang. Beberapa orang kecewa karena nggak ada letupan seru.', fx: [{ t: 'sat', to: 'all', v: 3 }, { t: 'bond', to: 'all', v: 3, kind: 'countdown_bareng' }] }],
      },
      {
        label: 'Tidak boleh sama sekali, ingat tetangga',
        outcomes: [{ result: '{name} manyun dan malam tahun baru dihabiskan masing-masing di kamar. Tapi tetangga berterima kasih.', fx: [{ t: 'sat', to: 'subject', v: -5 }, { t: 'rep', v: 1 }] }],
      },
    ],
    ignore: { result: 'Tanpa izin, {name} tetap nyalain petasan dan tetangga ngamuk lewat grup RT.', fx: [{ t: 'rep', v: -2 }, { t: 'sat', to: 'all', v: -4 }] },
  },
  {
    id: 'hujan_nobar_gorengan_malam',
    cat: 'musiman',
    weight: 7,
    cooldown: 120,
    world: { season: 'hujan', minTenants: 3 },
    from: 'system',
    text: 'Hujan deras bikin gang sepi dan semua pada ngumpul di ruang tengah. Ada yang usul beli gorengan dan nobar film. Kamu diajak, nggak?',
    choices: [
      {
        label: 'Ikut gabung, traktir gorengan',
        cost: 90_000,
        outcomes: [{ result: 'Nobar sampai larut, ketawa-ketiwi. Hujan jadi ritual yang bikin satu kost makin dekat.', fx: [{ t: 'sat', to: 'all', v: 6 }, { t: 'stress', to: 'all', v: -5 }, { t: 'bond', to: 'all', v: 4, kind: 'nobar_hujan' }] }],
      },
      {
        label: 'Biarkan mereka, kamu istirahat di kamar',
        outcomes: [{ result: 'Mereka seru-seruan sendiri, nggak ada yang protes. Tapi nggak ada pula yang makin akrab denganmu.', fx: [{ t: 'sat', to: 'all', v: 2 }] }],
      },
      {
        label: 'Ingatkan jangan berisik, banyak yang tidur',
        outcomes: [{ result: 'Mereka langsung hening dan bubar. Suasana jadi canggung.', fx: [{ t: 'sat', to: 'all', v: -3 }, { t: 'bond', to: 'all', v: -2, kind: 'acara_dibubarkan' }] }],
      },
    ],
    ignore: { result: 'Hujan reda dan semua balik ke kamar masing-masing. Sepi lagi.', fx: [{ t: 'sat', to: 'all', v: -1 }] },
  },
  {
    id: 'kemarau_gerah_beli_kipas',
    cat: 'musiman',
    weight: 6,
    cooldown: 150,
    world: { season: 'kemarau', minTenants: 2 },
    subject: { tenant: true, room: { floor: 2 } },
    text: '{bu}, kamar {room} di lantai dua panas banget siang ini, kayak oven. {name} udah nggak tahan, kipas angin tua ngadat juga. Gimana?',
    choices: [
      {
        label: 'Ganti kipas angin baru',
        cost: 180_000,
        outcomes: [{ result: 'Kipas baru bikin kamar lebih adem. {name} bilang, "Mantap {bu}, rasanya hidup lagi."', fx: [{ t: 'sat', to: 'subject', v: 6 }, { t: 'stress', to: 'subject', v: -5 }] }],
      },
      {
        label: 'Pasang gorden tebal dan buka ventilasi',
        cost: 70_000,
        outcomes: [
          { w: 2, result: 'Lumayan membantu. Suhu turun beberapa derajat dan {name} cukup puas.', fx: [{ t: 'sat', to: 'subject', v: 3 }, { t: 'room', to: 'subject', field: 'condition', v: 2 }] },
          { w: 1, result: 'Ventilasi nggak banyak berpengaruh, {name} tetap gerah dan mulai ngomel.', fx: [{ t: 'sat', to: 'subject', v: -3 }, { t: 'stress', to: 'subject', v: 3 }] },
        ],
      },
      {
        label: 'Suruh sabar, ini kan cuma kemarau',
        outcomes: [{ result: '{name} tidur di ruang tengah beberapa malam. Dia nggak menyindir tapi jelas nggak betah.', fx: [{ t: 'sat', to: 'subject', v: -6 }, { t: 'stress', to: 'subject', v: 5 }] }],
      },
    ],
    ignore: { result: '{name} jadi susah tidur dan sakit kepala karena kepanasan.', fx: [{ t: 'sat', to: 'subject', v: -7 }, { t: 'sick', to: 'subject', days: 2 }] },
  },
]);
