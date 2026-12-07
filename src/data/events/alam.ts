import { defineEvents } from '../../engine/events/define';

/** Kejadian alam: cuaca, bencana kecil, dan gangguan lingkungan yang menimpa seisi kost. */
export default defineEvents([
  {
    id: 'gempa_kecil_dini_hari',
    cat: 'alam',
    weight: 3,
    cooldown: 120,
    expire: 1,
    world: { minTenants: 2 },
    from: 'system',
    text: 'Dini hari, lantai tiba-tiba bergoyang dan lemari berderit. Gempa lumayan terasa, 4-5 detik. Anak-anak berhamburan keluar kamar sambil bawa HP dan bantal.',
    choices: [
      {
        label: 'Kumpulkan semua di teras, cek retak dinding',
        outcomes: [
          { w: 3, result: 'Semua aman, cuma ada retak rambut di tembok lorong. Kamu cek satu-satu dan penghuni merasa tenang.', fx: [{ t: 'sat', to: 'all', v: 3 }, { t: 'bond', to: 'all', v: 3, kind: 'sigap_gempa' }, { t: 'room', to: 'all', field: 'condition', v: -2 }] },
          { w: 1, result: 'Ada retak agak lebar di dinding lantai dua. Ada tukang bakal dipanggil nanti.', fx: [{ t: 'sat', to: 'all', v: 1 }, { t: 'room', to: 'all', field: 'condition', v: -5 }, { t: 'chain', id: 'gempa_kecil_dini_hari_lanjut', days: 4 }] },
        ],
      },
      {
        label: 'Suruh tidur lagi, paling cuma getaran biasa',
        outcomes: [{ result: 'Banyak yang tak bisa tidur lagi karena trauma. Pagi harinya mereka ngobrol soal ke-nyantai-an juragan.', fx: [{ t: 'stress', to: 'all', v: 5 }, { t: 'sat', to: 'all', v: -3 }, { t: 'chain', id: 'gempa_kecil_dini_hari_lanjut', days: 5 }] }],
      },
      {
        label: 'Bagikan teh hangat dan kasih info BMKG',
        cost: 40_000,
        outcomes: [{ result: 'Teh manis hangat dan info BMKG dari kamu bikin penghuni tenang. Mereka bilang jarang ada juragan yang perhatian begini.', fx: [{ t: 'sat', to: 'all', v: 5 }, { t: 'stress', to: 'all', v: -3 }, { t: 'bond', to: 'all', v: 4, kind: 'teh_pasca_gempa' }] }],
      },
    ],
    ignore: {
      result: 'Semua panik sendiri, tak ada yang memimpin. Ada yang nekat tidur di motor di gang.',
      fx: [{ t: 'stress', to: 'all', v: 7 }, { t: 'sat', to: 'all', v: -5 }, { t: 'rep', v: -1 }],
    },
  },
  {
    id: 'gempa_kecil_dini_hari_lanjut',
    cat: 'alam',
    chain: true,
    weight: 1,
    expire: 4,
    from: 'system',
    text: 'Retak di dinding pasca gempa kemarin makin kelihatan. Beberapa penghuni mulai nanya apakah bangunan ini aman. Perlu keputusan soal perbaikan.',
    choices: [
      {
        label: 'Panggil tukang bangunan untuk plester dan periksa kolom',
        cost: 1_200_000,
        outcomes: [{ result: 'Tukang bilang struktur masih aman, retak cuma di plesteran. Diperbaiki, penghuni lega.', fx: [{ t: 'room', to: 'all', field: 'condition', v: 10 }, { t: 'sat', to: 'all', v: 4 }, { t: 'rep', v: 1 }] }],
      },
      {
        label: 'Cukup dempul dan cat sendiri',
        cost: 100_000,
        outcomes: [
          { w: 3, result: 'Retak tertutup rapi. Penghuni tak mempermasalahkan lagi.', fx: [{ t: 'room', to: 'all', field: 'condition', v: 3 }, { t: 'sat', to: 'all', v: 1 }] },
          { w: 1, result: 'Retak muncul lagi di tempat yang sama. Beberapa penghuni mulai berbisik soal pindah.', fx: [{ t: 'sat', to: 'all', v: -5 }, { t: 'rep', v: -1 }, { t: 'stress', to: 'all', v: 3 }] },
        ],
      },
    ],
    ignore: {
      result: 'Retaknya makin panjang, dan ada penghuni yang foto dan share ke grup keluarganya.',
      fx: [{ t: 'sat', to: 'all', v: -6 }, { t: 'rep', v: -1 }, { t: 'room', to: 'all', field: 'condition', v: -4 }],
    },
  },
  {
    id: 'badai_petir_malam_hari',
    cat: 'alam',
    weight: 7,
    cooldown: 40,
    expire: 1,
    world: { season: 'hujan', minTenants: 2 },
    from: 'system',
    text: 'Hujan badai dan petir menyambar sekitar kost. Suara guntur memekakkan dan lampu berkedip. Penghuni mulai khawatir laptop dan chargernya.',
    choices: [
      {
        label: 'Matikan MCB utama dan minta semua cabut colokan',
        outcomes: [
          { w: 3, result: 'Semua cabut kabel dan menunggu di ruang tengah sambil ngopi. Petir menyambar tiang listrik tapi kost aman.', fx: [{ t: 'sat', to: 'all', v: 2 }, { t: 'bond', to: 'all', v: 3, kind: 'petir_bareng' }] },
          { w: 1, result: 'Tiang di gang kena petir dan PLN padam sejam. Kost gelap tapi tak ada alat rusak.', fx: [{ t: 'sat', to: 'all', v: -3 }, { t: 'flag', key: 'mati_listrik', days: 1 }, { t: 'chain', id: 'badai_petir_malam_hari_lanjut', days: 2 }] },
        ],
      },
      {
        label: 'Biarkan saja, petir kan sebentar',
        outcomes: [
          { w: 2, result: 'Hujan reda tanpa kejadian. Padahal deg-degan seluruh lorong.', fx: [{ t: 'stress', to: 'all', v: 3 }] },
          { w: 2, result: 'Petir menyambar dekat dan colokan korslet. Satu dua alat elektronik penghuni mati dan mereka menyalahkan listrik kost.', fx: [{ t: 'sat', to: 'all', v: -7 }, { t: 'rep', v: -1 }, { t: 'room', to: 'all', field: 'condition', v: -4 }, { t: 'chain', id: 'badai_petir_malam_hari_lanjut', days: 2 }] },
        ],
      },
      {
        label: 'Traktir mi rebus ramai-ramai di ruang tengah',
        cost: 60_000,
        outcomes: [{ result: 'Mi rebus telur, hujan di seng, dan cerita seram. Badai jadi malam yang hangat dan penuh tawa.', fx: [{ t: 'sat', to: 'all', v: 5 }, { t: 'bond', to: 'all', v: 5, kind: 'mi_rebus_hujan' }, { t: 'flag', key: 'kost_akrab', days: 5 }] }],
      },
    ],
    ignore: {
      result: 'Penghuni bertahan sendiri-sendiri di kamar, sebagian panik. Suasana sepi dan tegang.',
      fx: [{ t: 'stress', to: 'all', v: 5 }, { t: 'sat', to: 'all', v: -4 }],
    },
  },
  {
    id: 'badai_petir_malam_hari_lanjut',
    cat: 'alam',
    chain: true,
    weight: 1,
    expire: 3,
    from: 'system',
    text: 'Pagi setelah badai, ada dua penghuni mengeluh charger dan router terbakar, katanya kena lonjakan listrik. Mereka minta kost bertanggung jawab.',
    choices: [
      {
        label: 'Ganti rugi sebagian, pasang stabilizer dan penangkal',
        cost: 700_000,
        outcomes: [{ result: 'Kamu urus kompensasi dan pasang stabilizer. Penghuni tersentuh karena juragannya tanggung jawab.', fx: [{ t: 'sat', to: 'all', v: 5 }, { t: 'rep', v: 1 }, { t: 'room', to: 'all', field: 'condition', v: 3 }] }],
      },
      {
        label: 'Tolak, itu murni bencana alam',
        outcomes: [
          { w: 3, result: 'Penghuni terpaksa menerima walau kecewa. Suasana jadi dingin sesaat.', fx: [{ t: 'sat', to: 'all', v: -4 }, { t: 'bond', to: 'all', v: -3, kind: 'kompensasi_ditolak' }] },
          { w: 1, result: 'Mereka lapor ke grup RT dan nama kost jadi sorotan.', fx: [{ t: 'rep', v: -2 }, { t: 'sat', to: 'all', v: -6 }] },
        ],
      },
    ],
    ignore: {
      result: 'Keluhan menggantung dan beredar di chat penghuni. Rasa percaya perlahan luntur.',
      fx: [{ t: 'sat', to: 'all', v: -5 }, { t: 'rep', v: -1 }],
    },
  },
  {
    id: 'kemarau_air_krisis_sumur',
    cat: 'alam',
    weight: 5,
    cooldown: 90,
    world: { season: 'kemarau', minTenants: 2, noFlag: 'air_krisis' },
    from: 'system',
    text: 'Kemarau panjang bikin air sumur dan PDAM seret. Air keluar kecil-kecil tiap pagi, apalagi lantai dua. Jam mandi pagi jadi bikin repot karena kran cuma menetes.',
    choices: [
      {
        label: 'Pesan tangki air tambahan seminggu sekali',
        cost: 400_000,
        outcomes: [{ result: 'Tangki air tiba tiap Sabtu pagi. Air tak lagi jadi rebutan, penghuni mengacungkan jempol.', fx: [{ t: 'sat', to: 'all', v: 3 }, { t: 'flag', key: 'air_krisis', days: 7 }, { t: 'rep', v: 1 }, { t: 'chain', id: 'kemarau_air_krisis_sumur_lanjut', days: 8 }] }],
      },
      {
        label: 'Terapkan aturan giliran hemat air pagi',
        outcomes: [
          { w: 3, result: 'Aturan giliran hemat air ditempel di papan pengumuman. Awalnya ngedumel tapi lama-lama penghuni disiplin dan kompak.', fx: [{ t: 'sat', to: 'all', v: -2 }, { t: 'flag', key: 'air_krisis', days: 14 }, { t: 'bond', to: 'all', v: 2, kind: 'hemat_air_bareng' }, { t: 'chain', id: 'kemarau_air_krisis_sumur_lanjut', days: 10 }] },
          { w: 2, result: 'Aturan nggak ditaati, ada yang boros pakai air pagi-pagi. Cekcok mulai muncul di lorong.', fx: [{ t: 'sat', to: 'all', v: -5 }, { t: 'flag', key: 'air_krisis', days: 14 }, { t: 'flag', key: 'kost_tegang', days: 5 }, { t: 'chain', id: 'kemarau_air_krisis_sumur_lanjut', days: 9 }] },
        ],
      },
      {
        label: 'Bor sumur baru lebih dalam',
        cost: 3_000_000,
        outcomes: [
          { w: 2, result: 'Air jernih keluar dari kedalaman baru. Penghuni dan tetangga takjub, kost jadi buah bibir di gang.', fx: [{ t: 'sat', to: 'all', v: 7 }, { t: 'rep', v: 2 }, { t: 'room', to: 'all', field: 'condition', v: 3 }] },
          { w: 1, result: 'Setelah bor, airnya keruh berbau besi. Sumur butuh disaring dulu, dana sudah keluar.', fx: [{ t: 'sat', to: 'all', v: 1 }, { t: 'flag', key: 'air_krisis', days: 5 }, { t: 'rep', v: -1 }] },
        ],
      },
    ],
    ignore: {
      result: 'Air menetes seadanya, penghuni mandi di tempat teman dan numpang cuci di warung.',
      fx: [{ t: 'flag', key: 'air_krisis', days: 12 }, { t: 'sat', to: 'all', v: -8 }, { t: 'rep', v: -1 }],
    },
  },
  {
    id: 'kemarau_air_krisis_sumur_lanjut',
    cat: 'alam',
    chain: true,
    weight: 1,
    expire: 3,
    from: 'system',
    text: 'Kemarau masih berlanjut. Warga gang mulai berebut air dan tetangga curiga soal tangki kost yang rutin datang. Ada isu kost kita boros air.',
    choices: [
      {
        label: 'Bagi sebagian air tangki ke tetangga',
        cost: 250_000,
        outcomes: [{ result: 'Tetangga terharu dan mengirim buah-buahan. Kost jadi disayang warga gang.', fx: [{ t: 'rep', v: 2 }, { t: 'sat', to: 'all', v: 2 }, { t: 'bond', to: 'all', v: 3, kind: 'air_dibagi' }] }],
      },
      {
        label: 'Pakai air buat penghuni dulu, tetangga cari sendiri',
        outcomes: [
          { w: 3, result: 'Air kost aman, tapi ada tetangga yang memalingkan muka saat papasan di gang.', fx: [{ t: 'rep', v: -1 }] },
          { w: 1, result: 'Ketua RT datang menegur soal pembagian air. Penghuni malu dan kamu terpaksa minta maaf.', fx: [{ t: 'rep', v: -2 }, { t: 'sat', to: 'all', v: -3 }] },
        ],
      },
    ],
    ignore: {
      result: 'Gosip soal kost yang pelit air makin liar di warung.',
      fx: [{ t: 'rep', v: -1 }, { t: 'sat', to: 'all', v: -2 }],
    },
  },
  {
    id: 'angin_kencang_seng_terbang',
    cat: 'alam',
    weight: 6,
    cooldown: 50,
    expire: 1,
    world: { minTenants: 1, roomCondBelow: 75 },
    subject: { tenant: true, room: { floor: 2 } },
    boost: [{ world: { roomCondBelow: 50 }, mult: 1.6 }],
    text: 'Angin kencang bikin seng di atas {room} gemerencang dan ada yang lepas! Suaranya kayak mau terbang. {name} berteriak minta bantuan dari bawah.',
    choices: [
      {
        label: 'Panggil tukang, pasang ulang dan ikat kuat',
        cost: 350_000,
        outcomes: [{ result: 'Tukang datang sambil menembus angin. Seng terpasang lagi dengan paku payung baru. Aman, {name} makasih.', fx: [{ t: 'room', to: 'subject', field: 'condition', v: 9 }, { t: 'sat', to: 'subject', v: 4 }, { t: 'bond', to: 'subject', v: 3, kind: 'seng_aman' }] }],
      },
      {
        label: 'Ganjal pakai balok dan batu bata dari bawah',
        cost: 30_000,
        outcomes: [
          { w: 2, result: 'Seng berhenti goyang. Balok dan batu bata jadi pahlawan malam ini.', fx: [{ t: 'room', to: 'subject', field: 'condition', v: 2 }, { t: 'sat', to: 'subject', v: 1 }] },
          { w: 2, result: 'Angin makin kencang, seng terlepas dan jatuh ke gang. Untung tak ada yang kena, tapi tetangga marah.', fx: [{ t: 'room', to: 'subject', field: 'condition', v: -8 }, { t: 'rep', v: -2 }, { t: 'money', v: -300_000 }, { t: 'sat', to: 'subject', v: -5 }] },
        ],
      },
      {
        label: 'Ajak {name} dan tetangga mengungsi ke kamar bawah',
        outcomes: [{ result: 'Kamu dan {name} mengungsi ke lantai bawah, ngopi sambil dengar seng berdentang. Aman, lumayan akrab.', fx: [{ t: 'stress', to: 'subject', v: 3 }, { t: 'bond', to: 'subject', v: 4, kind: 'mengungsi_bareng' }, { t: 'room', to: 'subject', field: 'condition', v: -4 }] }],
      },
    ],
    ignore: {
      result: 'Seng akhirnya terlepas dan mendarat di atap tetangga. Kost malu, uang ganti rugi pun meminta.',
      fx: [{ t: 'room', to: 'subject', field: 'condition', v: -12 }, { t: 'money', v: -250_000 }, { t: 'rep', v: -2 }, { t: 'sat', to: 'subject', v: -7 }],
    },
  },
  {
    id: 'kabut_asap_polusi_pagi',
    cat: 'alam',
    weight: 4,
    cooldown: 100,
    world: { season: 'kemarau', minTenants: 2, noFlag: 'polusi' },
    from: 'system',
    text: 'Pagi ini langit gang kelabu dan pedih di mata. Kabut asap dan polusi udara menyelimuti, AQI di aplikasi merah. Penghuni batuk-batuk dari balik pintu.',
    choices: [
      {
        label: 'Bagikan masker N95 dan tutup jendela rapat',
        cost: 150_000,
        outcomes: [{ result: 'Masker dibagi satu per satu. Penghuni memuji kepedulianmu, walau udara tetap tak enak.', fx: [{ t: 'sat', to: 'all', v: 3 }, { t: 'flag', key: 'polusi', days: 6 }, { t: 'bond', to: 'all', v: 3, kind: 'masker_dibagi' }] }],
      },
      {
        label: 'Beli air purifier ruang tengah',
        cost: 1_500_000,
        outcomes: [{ result: 'Purifier menyala di ruang tengah, penghuni nongkrong di sana sambil kerja. Udara sedikit membaik dan semua kompak.', fx: [{ t: 'sat', to: 'all', v: 4 }, { t: 'stress', to: 'all', v: -3 }, { t: 'flag', key: 'polusi', days: 5 }, { t: 'rep', v: 1 }] }],
      },
      {
        label: 'Suruh penghuni bertahan di kamar saja',
        outcomes: [
          { w: 2, result: 'Penghuni lebih banyak rebahan. Kesehatan masih oke, tapi mood agak turun.', fx: [{ t: 'flag', key: 'polusi', days: 8 }, { t: 'sat', to: 'all', v: -3 }] },
          { w: 2, result: 'Beberapa penghuni mulai batuk dan sesak. Mereka merasa tak dihiraukan.', fx: [{ t: 'flag', key: 'polusi', days: 8 }, { t: 'sick', to: 'all', days: 3 }, { t: 'sat', to: 'all', v: -6 }] },
        ],
      },
    ],
    ignore: {
      result: 'Asap makin pekat. Kost bau gosong dan banyak yang mengeluh sakit tenggorokan.',
      fx: [{ t: 'flag', key: 'polusi', days: 10 }, { t: 'sat', to: 'all', v: -6 }, { t: 'sick', to: 'all', days: 2 }],
    },
  },
  {
    id: 'pohon_tumbang_gang_depan',
    cat: 'alam',
    weight: 4,
    cooldown: 90,
    expire: 1,
    world: { season: 'hujan', minTenants: 1 },
    from: 'system',
    text: 'Pohon mangga tetangga tumbang kena angin dan menutup gang depan kost. Dahan menimpa pagar dan kabel. Warga ribut, motor penghuni terjebak di dalam.',
    choices: [
      {
        label: 'Ajak warga gotong royong, kamu patungan konsumsi',
        cost: 200_000,
        outcomes: [{ result: 'Tiga jam kerja bakti dengan gergaji tetangga. Gang bersih, kamu dapat sorakan dan buah mangga gratis.', fx: [{ t: 'rep', v: 2 }, { t: 'bond', to: 'all', v: 3, kind: 'kerja_bakti_pohon' }, { t: 'sat', to: 'all', v: 2 }] }],
      },
      {
        label: 'Sewa tukang potong pohon',
        cost: 600_000,
        outcomes: [{ result: 'Tukang datang dengan chainsaw, gang lancar dalam sejam. Praktis, tapi biaya mulai terasa.', fx: [{ t: 'sat', to: 'all', v: 3 }, { t: 'rep', v: 1 }, { t: 'room', to: 'all', field: 'condition', v: 1 }] }],
      },
      {
        label: 'Tunggu RT dan pemilik pohon bertindak',
        outcomes: [
          { w: 2, result: 'RT sigap dan beres tengah hari. Kamu santai, penghuni gerah menunggu.', fx: [{ t: 'sat', to: 'all', v: -3 }, { t: 'stress', to: 'all', v: 3 }] },
          { w: 2, result: 'Tak ada yang gerak sampai sore. Motor penghuni terkurung dan banyak yang bolos.', fx: [{ t: 'sat', to: 'all', v: -7 }, { t: 'rep', v: -1 }, { t: 'stress', to: 'all', v: 5 }, { t: 'chain', id: 'pohon_tumbang_gang_depan_lanjut', days: 3 }] },
        ],
      },
    ],
    ignore: {
      result: 'Pohon dibiarkan dan listrik dari kabel yang tersangkut padam. Penghuni bolak-balik lewat gang tetangga.',
      fx: [{ t: 'sat', to: 'all', v: -8 }, { t: 'rep', v: -1 }, { t: 'chain', id: 'pohon_tumbang_gang_depan_lanjut', days: 3 }],
    },
  },
  {
    id: 'pohon_tumbang_gang_depan_lanjut',
    cat: 'alam',
    chain: true,
    weight: 1,
    expire: 3,
    from: 'system',
    text: 'Dahan pohon yang tersisa menimpa pagar depan kost dan retak. Pemilik pohon bilang bukan salahnya dan balik ngotot. Urusan ini mulai panas.',
    choices: [
      {
        label: 'Bayar perbaikan pagar sendiri, damai',
        cost: 500_000,
        outcomes: [{ result: 'Pagar diperbaiki dan hubungan dengan tetangga adem. Dompet tipis, tapi gang tetap guyub.', fx: [{ t: 'room', to: 'all', field: 'condition', v: 4 }, { t: 'rep', v: 1 }, { t: 'sat', to: 'all', v: 1 }] }],
      },
      {
        label: 'Tuntut ganti rugi lewat Ketua RT',
        outcomes: [
          { w: 2, result: 'RT menengahi dan pemilik pohon urunan. Kamu tak keluar uang dan kamu dianggap tegas.', fx: [{ t: 'money', v: 300_000 }, { t: 'rep', v: 1 }] },
          { w: 2, result: 'Rapat RT bikin suasana makin runyam. Kamu dapat uang separuh tapi hubungan dengan tetangga dingin.', fx: [{ t: 'money', v: 150_000 }, { t: 'rep', v: -2 }, { t: 'sat', to: 'all', v: -2 }] },
        ],
      },
    ],
    ignore: {
      result: 'Pagar rusak dibiarkan dan makin miring. Tetangga ikut mencibir.',
      fx: [{ t: 'room', to: 'all', field: 'condition', v: -4 }, { t: 'rep', v: -1 }],
    },
  },
  {
    id: 'mati_pln_pemadaman_siang',
    cat: 'alam',
    weight: 6,
    cooldown: 50,
    expire: 1,
    world: { minTenants: 2, noFlag: 'mati_listrik' },
    from: 'system',
    text: 'Listrik padam serempak se-RT. Katanya ada pemeliharaan jaringan PLN, tapi pengumumannya baru muncul setelah mati. Penghuni kerja online dan nge-charge HP panik.',
    choices: [
      {
        label: 'Sewa genset kecil dan bagi giliran colokan',
        cost: 250_000,
        outcomes: [{ result: 'Genset dengan kabel rol membuat lorong riuh tapi semua kebagian charge. Penghuni lumayan puas.', fx: [{ t: 'sat', to: 'all', v: 3 }, { t: 'bond', to: 'all', v: 3, kind: 'genset_bareng' }, { t: 'flag', key: 'mati_listrik', days: 1 }] }],
      },
      {
        label: 'Bilang ke semua tahan dulu, tunggu nyala',
        outcomes: [
          { w: 3, result: 'Padam empat jam, lalu normal. Semua gerah dan nggak nyaman, tapi yah begitulah.', fx: [{ t: 'flag', key: 'mati_listrik', days: 1 }, { t: 'sat', to: 'all', v: -4 }, { t: 'stress', to: 'all', v: 3 }] },
          { w: 1, result: 'Padam seharian sampai malam. Lilin dipakai, makanan kulkas basi, grup chat penuh keluhan.', fx: [{ t: 'flag', key: 'mati_listrik', days: 2 }, { t: 'sat', to: 'all', v: -8 }, { t: 'rep', v: -1 }, { t: 'chain', id: 'mati_pln_pemadaman_siang_lanjut', days: 2 }] },
        ],
      },
      {
        label: 'Ajak ngadem di warung kopi, kamu traktir',
        cost: 120_000,
        outcomes: [{ result: 'Warung kopi penuh anak kost dengan laptop dan power bank. Kamu jadi pahlawan hari itu.', fx: [{ t: 'sat', to: 'all', v: 4 }, { t: 'bond', to: 'all', v: 4, kind: 'ngopi_pas_mati_listrik' }, { t: 'flag', key: 'mati_listrik', days: 1 }] }],
      },
    ],
    ignore: {
      result: 'Gerah dan panik. Beberapa penghuni pergi ke tempat lain dan membandingkan kost ini dengan yang lebih baik.',
      fx: [{ t: 'flag', key: 'mati_listrik', days: 2 }, { t: 'sat', to: 'all', v: -8 }, { t: 'rep', v: -1 }],
    },
  },
  {
    id: 'mati_pln_pemadaman_siang_lanjut',
    cat: 'alam',
    chain: true,
    weight: 1,
    expire: 3,
    from: 'system',
    text: 'Listrik sudah menyala, tapi beberapa penghuni mengeluh stok makanan basi dan alat elektronik error. Mereka menunggu kejelasan dari kamu.',
    choices: [
      {
        label: 'Ganti rugi makanan, kirim voucher sarapan',
        cost: 300_000,
        outcomes: [{ result: 'Voucher bubur ayam bikin senyum penghuni. Dukungan yang tulus dari juragan.', fx: [{ t: 'sat', to: 'all', v: 5 }, { t: 'bond', to: 'all', v: 4, kind: 'diganti_rugi_padam' }, { t: 'rep', v: 1 }] }],
      },
      {
        label: 'Katakan itu bukan tanggung jawab kost',
        outcomes: [{ result: 'Penghuni terdiam tapi kecewa. Chat grup jadi sepi dan dingin.', fx: [{ t: 'sat', to: 'all', v: -5 }, { t: 'bond', to: 'all', v: -3, kind: 'ganti_rugi_ditolak' }, { t: 'flag', key: 'kost_tegang', days: 4 }] }],
      },
    ],
    ignore: {
      result: 'Keluhan terus muncul di grup tanpa jawaban. Suasana kost menjadi dingin.',
      fx: [{ t: 'sat', to: 'all', v: -5 }, { t: 'rep', v: -1 }],
    },
  },
  {
    id: 'panas_ekstrem_gerah_siang',
    cat: 'alam',
    weight: 6,
    cooldown: 45,
    world: { season: 'kemarau', minTenants: 2 },
    boost: [{ world: { roomCondBelow: 50 }, mult: 1.3 }],
    from: 'system',
    text: 'Siang terik 36 derajat, kamar atas panas bak oven. Kipas angin cuma muter angin panas. Anak-anak kost pada rebahan di lantai dengan baju minimalis.',
    choices: [
      {
        label: 'Bagikan es batu dan semangka',
        cost: 80_000,
        outcomes: [{ result: 'Semangka dingin dan es batu dibagi. Mereka berkumpul di teras bawah, panas terasa nggak sepanas itu.', fx: [{ t: 'sat', to: 'all', v: 4 }, { t: 'stress', to: 'all', v: -3 }, { t: 'bond', to: 'all', v: 3, kind: 'semangka_siang' }] }],
      },
      {
        label: 'Pasang kipas tambahan dan tirai di lorong',
        cost: 300_000,
        outcomes: [{ result: 'Kipas dan tirai bikin lorong lebih sejuk. Penghuni lega dan tenang.', fx: [{ t: 'sat', to: 'all', v: 4 }, { t: 'room', to: 'all', field: 'condition', v: 1 }, { t: 'rep', v: 1 }] }],
      },
      {
        label: 'Biarkan saja, namanya juga musim kemarau',
        outcomes: [
          { w: 3, result: 'Panas berlalu, semua bertahan. Gerah tapi nggak ada yang ngamuk.', fx: [{ t: 'sat', to: 'all', v: -3 }, { t: 'stress', to: 'all', v: 4 }] },
          { w: 1, result: 'Ada yang dehidrasi dan pusing. Teman-temannya panik antar ke klinik dekat gang.', fx: [{ t: 'sick', to: 'all', days: 2 }, { t: 'sat', to: 'all', v: -6 }, { t: 'rep', v: -1 }] },
        ],
      },
    ],
    ignore: {
      result: 'Panas tak tertahankan, banyak yang tidur di teras dan nyamuk berpesta. Penghuni mengeluh keras.',
      fx: [{ t: 'sat', to: 'all', v: -7 }, { t: 'stress', to: 'all', v: 6 }],
    },
  },
  {
    id: 'pancaroba_flu_menular',
    cat: 'alam',
    weight: 5,
    cooldown: 60,
    world: { months: [3, 4, 10, 11], minTenants: 3 },
    subject: { tenant: true },
    text: '{sorry}, {bu}, saya meriang, tenggorokan perih dan idung mampet. Pancaroba emang gini ya. Saya takut nular ke penghuni lain, {bu}.',
    choices: [
      {
        label: 'Antar ke puskesmas, tanggung biaya obat',
        cost: 100_000,
        outcomes: [{ result: 'Dokter bilang flu biasa dan kasih obat. {name} terharu karena kamu mau repot.', fx: [{ t: 'sick', to: 'subject', days: 2 }, { t: 'sat', to: 'subject', v: 5 }, { t: 'bond', to: 'subject', v: 5, kind: 'diantar_berobat' }] }],
      },
      {
        label: 'Kasih jahe, madu, dan suruh istirahat',
        cost: 25_000,
        outcomes: [
          { w: 3, result: 'Wedang jahe dan tidur seharian bikin {name} pulih dua hari.', fx: [{ t: 'sick', to: 'subject', days: 3 }, { t: 'sat', to: 'subject', v: 3 }] },
          { w: 1, result: 'Flu menular ke tetangga kamar. Dua orang bersin berjamaah dan kesal.', fx: [{ t: 'sick', to: 'subject', days: 4 }, { t: 'sick', to: 'neighbors', days: 3 }, { t: 'sat', to: 'neighbors', v: -4 }] },
        ],
      },
      {
        label: 'Suruh periksa sendiri dan jaga jarak',
        outcomes: [{ result: '{name} pergi sendiri dengan wajah lesu, merasa diabaikan. Penularan tak terjadi, tapi hati {name} jauh.', fx: [{ t: 'sick', to: 'subject', days: 5 }, { t: 'sat', to: 'subject', v: -6 }, { t: 'bond', to: 'subject', v: -4, kind: 'tak_dipedulikan' }] }],
      },
    ],
    ignore: {
      result: '{name} tetap batuk-batuk di lorong dan flu menjalar ke beberapa kamar. Suasana kost lesu.',
      fx: [{ t: 'sick', to: 'subject', days: 6 }, { t: 'sick', to: 'neighbors', days: 3 }, { t: 'sat', to: 'all', v: -4 }],
    },
  },
]);
