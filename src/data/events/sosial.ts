import { defineEvents } from '../../engine/events/define';

/** Kejadian sosial: tetangga, RT/RW, kampung, dan preman gang. */
export default defineEvents([
  {
    id: 'sosial_tetangga_komplain_berisik',
    cat: 'sosial',
    weight: 6,
    cooldown: 40,
    world: { minTenants: 2 },
    subject: { tenant: true },
    boost: [{ tenant: { habit: 'musik_keras' }, mult: 2 }, { tenant: { habit: 'main_gitar_malam' }, mult: 1.8 }],
    from: 'Bu Retno (rumah sebelah)',
    text: '{bu} {sorry}, tadi malam kamar {room} berisik banget sampai lewat jam 12. Cucu saya jadi nggak bisa tidur. Tolong ditegur ya.',
    choices: [
      {
        label: 'Tegur {name} dengan tegas, kasih aturan jam tenang',
        outcomes: [
          { w: 3, result: '{name} minta maaf dan janji pakai headset. Bu Retno puas, tapi {name} agak merasa dihakimi.', fx: [{ t: 'rep', v: 1 }, { t: 'sat', to: 'subject', v: -4 }] },
          { w: 1, result: '{name} malah ngambek: "Kan saya bayar kost, {bu}." Suasana jadi dingin beberapa hari.', fx: [{ t: 'sat', to: 'subject', v: -8 }, { t: 'bond', to: 'subject', v: -5, kind: 'ditegur_keras' }] },
        ],
      },
      {
        label: 'Antar sepiring pisang goreng ke Bu Retno sambil minta maaf',
        cost: 25_000,
        outcomes: [{ result: 'Bu Retno luluh. "Ya sudah, tapi diatur ya, {bu}." Hubungan baik dengan tetangga terjaga.', fx: [{ t: 'rep', v: 1 }, { t: 'sat', to: 'subject', v: 1 }] }],
      },
      {
        label: 'Bilang "Iya nanti dicek" lalu lupa',
        outcomes: [{ result: 'Keluhan tak ditindaklanjuti. Bu Retno ngomel ke ibu-ibu lain dan nama kost ikut jelek.', fx: [{ t: 'rep', v: -2 }] }],
      },
    ],
    ignore: {
      result: 'Pesan Bu Retno cuma di-read. Besoknya dia ngadu ke Pak RT soal kost yang berisik.',
      fx: [{ t: 'rep', v: -2 }, { t: 'flag', key: 'x_rt_catat_berisik', days: 30 }],
    },
  },
  {
    id: 'sosial_tetangga_komplain_sampah_jemuran',
    cat: 'sosial',
    weight: 5,
    cooldown: 50,
    world: { minTenants: 2 },
    boost: [{ world: { roomCleanBelow: 40 }, mult: 1.8 }],
    from: 'Pak Darto (tetangga)',
    text: '{bu}, kantong sampah kost numpuk di depan pagar saya, terus jemuran anak kost nyampe ke pohon mangga saya. Tolong dirapikan ya.',
    choices: [
      {
        label: 'Bikin tempat sampah dan tali jemur di atap',
        cost: 350_000,
        outcomes: [{ result: 'Tong sampah baru dipasang, jemuran pindah ke rooftop. Pak Darto sampai bilang terima kasih.', fx: [{ t: 'rep', v: 2 }, { t: 'room', to: 'all', field: 'cleanliness', v: 10 }] }],
      },
      {
        label: 'Minta anak kost buang sampah ke TPS tiap pagi',
        outcomes: [
          { w: 2, result: 'Anak kost nurut, gang lebih bersih. Cuma ada yang nyeletuk "emangnya saya petugas kebersihan".', fx: [{ t: 'rep', v: 1 }, { t: 'sat', to: 'all', v: -3 }] },
          { w: 2, result: 'Dua hari rajin, setelah itu balik lagi numpuk. Pak Darto mulai sinis.', fx: [{ t: 'rep', v: -1 }] },
        ],
      },
      {
        label: 'Bilang itu tanggung jawab petugas kebersihan RT',
        outcomes: [{ result: 'Pak Darto diam tapi jelas tidak puas. Dia mulai cerita ke warga lain.', fx: [{ t: 'rep', v: -2 }] }],
      },
    ],
    ignore: { result: 'Sampah makin menggunung, tikus mulai lewat. Warga gang ramai membicarakan kost.', fx: [{ t: 'rep', v: -2 }, { t: 'room', to: 'all', field: 'cleanliness', v: -8 }] },
  },
  {
    id: 'sosial_pak_rt_cek_ktp_iuran',
    cat: 'sosial',
    weight: 6,
    cooldown: 60,
    world: { minTenants: 3 },
    from: 'Pak RT',
    text: '{bu}, Pak RT mampir ya. Mau data ulang penghuni kost sama tagih iuran keamanan bulan ini. Fotokopi KTP anak-anak sudah lengkap belum?',
    choices: [
      {
        label: 'Serahkan data lengkap dan bayar iuran',
        cost: 150_000,
        outcomes: [{ result: 'Pak RT senang karena administrasi kost rapi. "Kost ini tertib," katanya sambil minum teh.', fx: [{ t: 'rep', v: 2 }] }],
      },
      {
        label: 'Kasih data, tapi iuran minta dicicil bulan depan',
        outcomes: [
          { w: 3, result: 'Pak RT maklum, cuma dicatat dulu. Bulan depan harus dibayar dobel.', fx: [{ t: 'rep', v: 1 }, { t: 'money', v: -75_000 }] },
          { w: 1, result: 'Pak RT agak kecut: "Kost lain nggak pernah nunggak, lho." Nama kost sedikit tercoreng.', fx: [{ t: 'rep', v: -1 }] },
        ],
      },
      {
        label: 'Bilang data penghuni itu privasi, nggak mau kasih',
        outcomes: [{ result: 'Pak RT tersinggung dan pulang tanpa banyak bicara. Penghuni ikut cemas dicurigai.', fx: [{ t: 'rep', v: -2 }, { t: 'stress', to: 'all', v: 4 }] }],
      },
    ],
    ignore: { result: 'Pak RT nunggu lama di depan pagar lalu pergi. Besoknya dia titip pesan lewat penjaga warung: "Kost-nya kok susah ditemui."', fx: [{ t: 'rep', v: -1 }] },
  },
  {
    id: 'sosial_sumbangan_agustusan',
    cat: 'sosial',
    weight: 8,
    cooldown: 100,
    world: { season: 'agustusan' },
    from: 'Panitia 17-an (Mas Joko)',
    text: 'Permisi {bu}, kami panitia lomba 17-an RW. Mohon partisipasinya buat hadiah lomba panjat pinang dan balap karung ya. Seikhlasnya.',
    choices: [
      {
        label: 'Sumbang Rp500 ribu plus spanduk kost dipasang',
        cost: 500_000,
        outcomes: [{ result: 'Nama kost tertulis di spanduk panitia dan disebut di pengeras suara. Warga senyum ke anak kost.', fx: [{ t: 'rep', v: 3 }, { t: 'sat', to: 'all', v: 2 }] }],
      },
      {
        label: 'Sumbang Rp150 ribu saja',
        cost: 150_000,
        outcomes: [{ result: 'Panitia mencatat dengan sopan. Tidak ada yang komplain, tidak ada yang memuji.', fx: [{ t: 'rep', v: 1 }] }],
      },
      {
        label: 'Ikutkan anak kost jadi peserta lomba, tanpa sumbangan uang',
        outcomes: [
          { w: 2, result: 'Anak kost ikut tarik tambang dan juara dua! Seru, kost jadi makin kompak.', fx: [{ t: 'bond', to: 'all', v: 5, kind: 'lomba_agustusan' }, { t: 'sat', to: 'all', v: 4 }] },
          { w: 1, result: 'Cuma sedikit yang mau ikut, panitia menganggap kost pelit.', fx: [{ t: 'rep', v: -1 }] },
        ],
      },
    ],
    ignore: { result: 'Panitia nggak dapat jawaban. Pas lomba, kost jadi bahan omongan "yang nggak peduli kampung".', fx: [{ t: 'rep', v: -2 }] },
  },
  {
    id: 'sosial_giliran_ronda',
    cat: 'sosial',
    weight: 6,
    cooldown: 45,
    world: { minTenants: 2 },
    from: 'Pak Sunarto (koordinator ronda)',
    text: 'Malam {bu}, giliran ronda malam Jumat jatah kost ya. Satu orang cukup, boleh ganti uang ronda Rp100 ribu kalau nggak sempat.',
    choices: [
      {
        label: 'Ikut ronda sendiri semalaman',
        outcomes: [
          { w: 3, result: 'Ngopi sama bapak-bapak sampai subuh. Capek, tapi warga jadi kenal dan hormat.', fx: [{ t: 'rep', v: 2 }, { t: 'stress', to: 'all', v: 3 }] },
          { w: 1, result: 'Malah ketiduran di pos dan jadi bahan ledekan warga seminggu penuh.', fx: [{ t: 'rep', v: 1 }, { t: 'stress', to: 'all', v: 3 }] },
        ],
      },
      {
        label: 'Bayar uang ronda Rp100 ribu',
        cost: 100_000,
        outcomes: [{ result: 'Uang diterima tanpa komentar. Aman, tidak ada yang protes.', fx: [{ t: 'rep', v: 1 }] }],
      },
      {
        label: 'Suruh anak kost bergiliran ronda',
        outcomes: [{ result: 'Anak kost kaget dapat tugas dadakan. Ada yang mengomel, tapi pos ronda terisi.', fx: [{ t: 'sat', to: 'all', v: -5 }, { t: 'rep', v: 1 }, { t: 'stress', to: 'all', v: 4 }] }],
      },
    ],
    ignore: { result: 'Pos ronda kosong dan ada kabar ayam tetangga hilang. Pak Sunarto mencatat kost tidak hadir.', fx: [{ t: 'rep', v: -2 }] },
  },
  {
    id: 'sosial_warga_tegur_tamu_lawan_jenis',
    cat: 'sosial',
    weight: 5,
    cooldown: 60,
    world: { minTenants: 2 },
    subject: { tenant: true },
    boost: [{ tenant: { habit: 'bawa_tamu' }, mult: 3 }],
    from: 'Bu Haji Surti (warga)',
    text: '{bu}, saya lihat {name} sering bawa tamu lawan jenis sampai larut. Warga mulai membicarakan. Tolong diatur, ya.',
    choices: [
      {
        label: 'Bicara baik-baik dengan {name} soal aturan jam bertamu',
        outcomes: [
          { w: 3, result: '{name} paham dan sepakat tamu hanya di ruang depan sampai jam 9. Bu Haji tenang.', fx: [{ t: 'rep', v: 1 }, { t: 'sat', to: 'subject', v: -3 }] },
          { w: 1, result: '{name} sensi: "Itu pacar saya, {bu}." Obrolan canggung, tapi aturan tetap berlaku.', fx: [{ t: 'sat', to: 'subject', v: -7 }, { t: 'bond', to: 'subject', v: -4, kind: 'urusan_pribadi' }] },
        ],
      },
      {
        label: 'Bela {name}: "Itu urusan pribadi penghuni, Bu"',
        outcomes: [
          { result: '{name} lega dan makin loyal. Bu Haji pulang dengan wajah masam dan gosipnya jalan terus.', fx: [{ t: 'bond', to: 'subject', v: 6, kind: 'dibela_juragan' }, { t: 'rep', v: -2 }, { t: 'chain', id: 'sosial_tamu_gosip_menyebar', days: 6 }] },
        ],
      },
      {
        label: 'Pasang aturan baru: tamu lawan jenis dilarang masuk kamar',
        outcomes: [{ result: 'Aturan ditempel di pintu. Warga puas, tapi beberapa penghuni mengeluh terlalu ketat.', fx: [{ t: 'rep', v: 2 }, { t: 'sat', to: 'all', v: -6 }] }],
      },
    ],
    ignore: { result: 'Tak ada tanggapan. Gosip tentang {name} menyebar di arisan dan {name} sendiri jadi canggung keluar kamar.', fx: [{ t: 'rep', v: -2 }, { t: 'stress', to: 'subject', v: 5 }] },
  },
  {
    id: 'sosial_tamu_gosip_menyebar',
    cat: 'sosial',
    chain: true,
    weight: 1,
    from: 'Bu Haji Surti (warga)',
    text: '{bu}, ternyata gosip soal tamu {name} sudah ke mana-mana. Ada ibu-ibu yang bilang kost ini "nggak bener". Mau diapakan?',
    choices: [
      {
        label: 'Undang Bu Haji ngopi dan jelaskan langsung',
        cost: 40_000,
        outcomes: [{ result: 'Setelah ngobrol sambil makan kue, Bu Haji berbalik meluruskan gosip ke ibu-ibu lain.', fx: [{ t: 'rep', v: 2 }, { t: 'sat', to: 'subject', v: 3 }] }],
      },
      {
        label: 'Biarkan, nanti juga reda',
        outcomes: [
          { w: 1, result: 'Gosip reda sendiri setelah ada berita baru di gang.', fx: [{ t: 'rep', v: 1 }] },
          { w: 2, result: 'Makin liar. {name} sampai pamit karena nggak nyaman.', fx: [{ t: 'rep', v: -2 }, { t: 'leave', to: 'subject', reason: 'tidak_betah' }] },
        ],
      },
    ],
    ignore: { result: 'Gosip terus bergulir. {name} jadi pendiam dan jarang keluar kamar.', fx: [{ t: 'stress', to: 'subject', v: 6 }, { t: 'rep', v: -1 }] },
  },
  {
    id: 'sosial_preman_minta_uang_keamanan',
    cat: 'sosial',
    weight: 4,
    cooldown: 70,
    world: { minTenants: 3 },
    from: 'Bang Jago',
    text: 'Selamat sore, {bu}. Saya yang jaga gang ini. Kost {bu} aman kan selama ini? Ya wajarlah ada uang keamanan Rp300 ribu sebulan.',
    choices: [
      {
        label: 'Bayar saja biar tenang',
        cost: 300_000,
        outcomes: [{ result: 'Bang Jago tersenyum, menepuk bahu, lalu pergi. Dia pasti balik lagi.', fx: [{ t: 'stress', to: 'all', v: 2 }, { t: 'chain', id: 'sosial_preman_minta_uang_lagi', days: 10 }] }],
      },
      {
        label: 'Tolak dan lapor ke Pak RT',
        outcomes: [
          { w: 2, result: 'Pak RT menegur Bang Jago. Dia mundur, tapi menatap tajam ke kost.', fx: [{ t: 'rep', v: 1 }, { t: 'chain', id: 'sosial_preman_dendam_gang', days: 7 }] },
          { w: 1, result: 'Pak RT cuma bilang "sabar ya, kita bicarakan". Anak kost jadi was-was.', fx: [{ t: 'stress', to: 'all', v: 5 }, { t: 'chain', id: 'sosial_preman_dendam_gang', days: 5 }] },
        ],
      },
      {
        label: 'Tawar Rp100 ribu sambil kasih kopi',
        cost: 100_000,
        outcomes: [
          { w: 2, result: 'Bang Jago ketawa dan setuju. "Ya sudah, kita sahabat." Sementara aman.', fx: [{ t: 'stress', to: 'all', v: 1 }] },
          { w: 1, result: 'Bang Jago tersinggung ditawar. Dia ambil uangnya dan bilang bakal balik.', fx: [{ t: 'stress', to: 'all', v: 4 }, { t: 'chain', id: 'sosial_preman_minta_uang_lagi', days: 6 }] },
        ],
      },
    ],
    ignore: { result: 'Pesan tak dibalas. Bang Jago nongkrong di depan kost sore itu dan penghuni jadi resah.', fx: [{ t: 'stress', to: 'all', v: 5 }, { t: 'rep', v: -1 }] },
  },
  {
    id: 'sosial_preman_minta_uang_lagi',
    cat: 'sosial',
    chain: true,
    weight: 1,
    from: 'Bang Jago',
    text: '{bu}, ada keperluan mendadak nih. Tambahin Rp500 ribu ya buat "kas keamanan khusus". Kan kemarin udah akrab.',
    choices: [
      {
        label: 'Bayar lagi, malas ribut',
        cost: 500_000,
        outcomes: [{ result: 'Uang pindah tangan. Bang Jago senang dan jadi makin sering mampir.', fx: [{ t: 'stress', to: 'all', v: 3 }, { t: 'flag', key: 'x_preman_langganan', days: 60 }] }],
      },
      {
        label: 'Tolak, lapor Pak RT dan Babinsa',
        outcomes: [{ result: 'Babinsa datang ke gang dan Bang Jago tiba-tiba sopan. Anak kost menyalami {bu}.', fx: [{ t: 'rep', v: 2 }, { t: 'sat', to: 'all', v: 4 }] }],
      },
    ],
    ignore: { result: 'Bang Jago menunggu di warung depan, membuat anak kost nggak enak keluar masuk.', fx: [{ t: 'stress', to: 'all', v: 5 }] },
  },
  {
    id: 'sosial_preman_dendam_gang',
    cat: 'sosial',
    chain: true,
    weight: 1,
    from: 'Penghuni kost (grup WA)',
    text: 'Pak/Bu, tadi ada orang suruhan Bang Jago mondar-mandir sambil nendang pagar. Motor kami juga digeser-geser. Gimana nih?',
    choices: [
      {
        label: 'Pasang lampu terang dan minta ronda perhatikan kost',
        cost: 250_000,
        outcomes: [{ result: 'Lampu sorot terpasang, ronda lewat tiap jam. Gangguan berhenti.', fx: [{ t: 'rep', v: 1 }, { t: 'stress', to: 'all', v: -3 }] }],
      },
      {
        label: 'Datangi Bang Jago, berdamai dengan Rp200 ribu',
        cost: 200_000,
        outcomes: [{ result: 'Bang Jago menerima dengan gengsi. Kost dibiarkan, tapi harga dirimu agak turun.', fx: [{ t: 'rep', v: -1 }, { t: 'stress', to: 'all', v: -2 }] }],
      },
    ],
    ignore: { result: 'Gangguan berlanjut seminggu. Anak kost pulang malam penuh cemas.', fx: [{ t: 'stress', to: 'all', v: 6 }, { t: 'sat', to: 'all', v: -5 }] },
  },
  {
    id: 'sosial_razia_ktp_satpol',
    cat: 'sosial',
    weight: 4,
    cooldown: 80,
    world: { minTenants: 3 },
    from: 'system',
    text: 'Ada razia KTP dan pendataan penduduk pendatang di gang. Petugas Satpol PP dan Kelurahan keliling kost satu per satu.',
    choices: [
      {
        label: 'Kumpulkan semua KTP, dampingi petugas',
        outcomes: [
          { w: 3, result: 'Semua KTP lengkap, petugas mengangguk puas. Kost dinilai tertib.', fx: [{ t: 'rep', v: 2 }] },
          { w: 1, result: 'Satu penghuni ternyata KTP-nya kadaluarsa dan kena teguran, meski kost aman.', fx: [{ t: 'rep', v: 1 }, { t: 'stress', to: 'all', v: 4 }] },
        ],
      },
      {
        label: 'Beri "uang rokok" supaya cepat selesai',
        cost: 200_000,
        outcomes: [{ result: 'Petugas pergi cepat. Penghuni lega, tapi ada yang melihat dan bisik-bisik soal kost.', fx: [{ t: 'stress', to: 'all', v: -2 }, { t: 'rep', v: -1 }] }],
      },
      {
        label: 'Bilang penghuni lagi pada keluar semua',
        outcomes: [{ result: 'Petugas meninggalkan surat panggilan dan mencatat kost. Besok harus ke kelurahan.', fx: [{ t: 'rep', v: -2 }, { t: 'money', v: -50_000 }] }],
      },
    ],
    ignore: { result: 'Petugas masuk sendiri dan menemukan beberapa penghuni tanpa KTP. Kost didenda dan jadi omongan.', fx: [{ t: 'money', v: -300_000 }, { t: 'rep', v: -2 }, { t: 'stress', to: 'all', v: 6 }] },
  },
  {
    id: 'sosial_bapak_rw_mampir',
    cat: 'sosial',
    weight: 5,
    cooldown: 70,
    world: { minRep: 20 },
    from: 'Pak RW',
    text: 'Selamat siang {bu}. Saya Pak RW, kebetulan lewat. Boleh mampir lihat-lihat kost, sambil ngobrol soal program RW untuk kebersihan gang?',
    choices: [
      {
        label: 'Persilakan masuk, suguhi teh dan gorengan',
        cost: 30_000,
        outcomes: [{ result: 'Pak RW puas dan cerita ke warga bahwa kost ini ramah. Ada yang titip tanya info kamar kosong.', fx: [{ t: 'rep', v: 2 }] }],
      },
      {
        label: 'Terima di teras saja, sambil minta bantuan lampu jalan',
        outcomes: [
          { w: 2, result: 'Pak RW mencatat permintaan lampu jalan. Dua minggu kemudian gang jadi lebih terang.', fx: [{ t: 'sat', to: 'all', v: 3 }, { t: 'rep', v: 1 }] },
          { w: 1, result: 'Pak RW malah minta {bu} jadi donatur tetap RW tiap bulan. Awkward.', fx: [{ t: 'money', v: -100_000 }, { t: 'rep', v: 1 }] },
        ],
      },
      {
        label: 'Bilang sedang sibuk, minta datang lain kali',
        outcomes: [{ result: 'Pak RW mengangguk sopan, tapi catatan "kurang ramah" mungkin terselip di kepalanya.', fx: [{ t: 'rep', v: -1 }] }],
      },
    ],
    ignore: { result: 'Pak RW menunggu sebentar lalu pergi. Katanya ke tetangga, "yang punya kost sulit dihubungi".', fx: [{ t: 'rep', v: -1 }] },
  },
  {
    id: 'sosial_ajakan_arisan_ibu_ibu',
    cat: 'sosial',
    weight: 5,
    cooldown: 90,
    from: 'Bu Marni (ketua arisan)',
    text: '{bu}, ikut arisan RT yuk! Iurannya Rp100 ribu per bulan, kocokan tiap tanggal 10. Sekalian kenalan sama warga biar kost makin dikenal.',
    choices: [
      {
        label: 'Ikut arisan, siap setor tiap bulan',
        cost: 100_000,
        outcomes: [
          { w: 3, result: 'Ikut kocokan pertama kena gorengan dan gosip hangat. Warga mulai akrab, orang tanya soal kost.', fx: [{ t: 'rep', v: 2 }] },
          { w: 1, result: 'Ada anggota arisan yang lari bawa uang. Kamu ikut rugi.', fx: [{ t: 'rep', v: 1 }, { t: 'money', v: -200_000 }] },
        ],
      },
      {
        label: 'Tolak halus, alasan nggak ada waktu',
        outcomes: [{ result: 'Bu Marni maklum. Tapi tiap ibu-ibu ketemu, kamu dianggap "orang kost yang jarang gaul".', fx: [{ t: 'rep', v: -1 }] }],
      },
      {
        label: 'Titip anak kost yang rajin untuk mewakili',
        outcomes: [{ result: 'Anak kost senang diajak, tapi lama-lama jadi dekat ibu-ibu dan sering digoda soal jodoh.', fx: [{ t: 'bond', to: 'all', v: 3, kind: 'wakil_arisan' }, { t: 'rep', v: 1 }] }],
      },
    ],
    ignore: { result: 'Ajakan arisan tidak dijawab. Bu Marni mencatat kamu bukan orang yang suka kumpul.', fx: [{ t: 'rep', v: -1 }] },
  },
  {
    id: 'sosial_kerja_bakti_kampung',
    cat: 'sosial',
    weight: 6,
    cooldown: 60,
    world: { weekend: true, minTenants: 2 },
    from: 'Pak RT',
    text: 'Minggu pagi ada kerja bakti bersihin selokan dan cat pos ronda. Warga diharapkan ikut, termasuk anak kost. Mulai jam 7 ya!',
    choices: [
      {
        label: 'Ajak semua anak kost ikut kerja bakti',
        outcomes: [
          { w: 3, result: 'Kerja bareng warga, ketawa-ketiwi, dapat nasi bungkus. Anak kost akrab dengan tetangga.', fx: [{ t: 'rep', v: 3 }, { t: 'bond', to: 'all', v: 4, kind: 'kerja_bakti_kampung' }, { t: 'stress', to: 'all', v: 3 }] },
          { w: 1, result: 'Beberapa anak kost ngeluh capek dan malas, tapi tetap ikut. Warga tetap senang.', fx: [{ t: 'rep', v: 2 }, { t: 'sat', to: 'all', v: -4 }] },
        ],
      },
      {
        label: 'Kirim satu wakil dan titip konsumsi',
        cost: 80_000,
        outcomes: [{ result: 'Wakil kost ikut, konsumsi diterima dengan senang. Cukup untuk menjaga nama baik.', fx: [{ t: 'rep', v: 1 }] }],
      },
      {
        label: 'Bilang anak kost libur, mau istirahat',
        outcomes: [{ result: 'Warga lihat anak kost masih tidur saat mereka berkeringat. Komentar sinis beredar.', fx: [{ t: 'rep', v: -2 }, { t: 'sat', to: 'all', v: 2 }] }],
      },
    ],
    ignore: { result: 'Tidak ada wakil kost. Warga mengira kost tidak peduli lingkungan.', fx: [{ t: 'rep', v: -2 }] },
  },
  {
    id: 'sosial_iuran_kematian_warga',
    cat: 'sosial',
    weight: 4,
    cooldown: 75,
    from: 'Pak RT',
    text: 'Innalillahi, salah satu warga gang kita meninggal dunia. Ada iuran takziah seikhlasnya dan lelayu di rumah duka malam ini.',
    choices: [
      {
        label: 'Beri Rp200 ribu dan datang melayat',
        cost: 200_000,
        outcomes: [{ result: 'Keluarga duka berterima kasih. Warga menilai kost punya empati dan kepedulian.', fx: [{ t: 'rep', v: 3 }] }],
      },
      {
        label: 'Sumbang Rp50 ribu dan titip pesan duka',
        cost: 50_000,
        outcomes: [{ result: 'Iuran diterima dengan baik. Cukup sopan meski tidak berkesan.', fx: [{ t: 'rep', v: 1 }] }],
      },
      {
        label: 'Ajak anak kost bantu angkat kursi dan tenda',
        outcomes: [{ result: 'Anak kost bantu persiapan sampai tengah malam. Warga mengingat kebaikan itu lama.', fx: [{ t: 'rep', v: 3 }, { t: 'stress', to: 'all', v: 4 }, { t: 'bond', to: 'all', v: 3, kind: 'bantu_duka' }] }],
      },
    ],
    ignore: { result: 'Kost tidak datang dan tidak menyumbang. Beberapa warga menggumam soal kost yang dingin.', fx: [{ t: 'rep', v: -3 }] },
  },
  {
    id: 'sosial_undangan_hajatan_warga',
    cat: 'sosial',
    weight: 5,
    cooldown: 60,
    from: 'Bu Yuli (warga)',
    text: 'Saya mau mantu anak sulung Sabtu ini. {bu} dan anak-anak kost saya undang ya, kecil-kecilan saja di rumah, ada soto dan es buah.',
    choices: [
      {
        label: 'Datang membawa amplop Rp150 ribu',
        cost: 150_000,
        outcomes: [{ result: 'Acara hangat, kenyang soto, kenal banyak warga. Bu Yuli senang sekali.', fx: [{ t: 'rep', v: 2 }, { t: 'stress', to: 'all', v: -3 }] }],
      },
      {
        label: 'Titip kado dan salam saja lewat anak kost',
        cost: 50_000,
        outcomes: [{ result: 'Bu Yuli paham. Anak kost pulang bawa berkat nasi kotak dan senyum lebar.', fx: [{ t: 'sat', to: 'all', v: 3 }, { t: 'rep', v: 1 }] }],
      },
      {
        label: 'Tidak datang, ada urusan lain',
        outcomes: [{ result: 'Bu Yuli kecewa, tapi tidak berkata apa-apa. Beberapa warga mencatat ketidakhadiran.', fx: [{ t: 'rep', v: -1 }] }],
      },
    ],
    ignore: { result: 'Undangan tak dijawab. Di hari acara kost sepi, Bu Yuli mengira kalian tidak peduli.', fx: [{ t: 'rep', v: -2 }] },
  },
  {
    id: 'sosial_pengajian_lingkungan_numpang',
    cat: 'sosial',
    weight: 4,
    cooldown: 90,
    world: { minTenants: 2 },
    from: 'Ustaz Salim (pengurus musala)',
    text: '{bu}, pengajian bulanan lingkungan mau pinjam teras dan ruang tamu kost karena musala renovasi. Sekitar 20 orang, mulai habis Isya.',
    choices: [
      {
        label: 'Izinkan dan sediakan air mineral serta kipas tambahan',
        cost: 80_000,
        outcomes: [{ result: 'Pengajian berlangsung tertib. Warga berterima kasih dan memuji keramahan kost.', fx: [{ t: 'rep', v: 3 }, { t: 'sat', to: 'all', v: -2 }, { t: 'room', to: 'all', field: 'cleanliness', v: -5 }] }],
      },
      {
        label: 'Izinkan hanya di teras, ruang dalam tertutup',
        outcomes: [{ result: 'Teras kepenuhan dan agak berisik, tapi privasi penghuni aman. Warga maklum.', fx: [{ t: 'rep', v: 1 }, { t: 'sat', to: 'all', v: 1 }] }],
      },
      {
        label: 'Tolak halus karena penghuni perlu istirahat',
        outcomes: [{ result: 'Ustaz Salim paham, tapi ada ibu-ibu yang kecewa dan berkomentar di grup WA lingkungan.', fx: [{ t: 'rep', v: -2 }, { t: 'sat', to: 'all', v: 2 }] }],
      },
    ],
    ignore: { result: 'Tak ada jawaban, pengajian pindah ke rumah warga lain. Kost dicap kurang akrab.', fx: [{ t: 'rep', v: -1 }] },
  },
  {
    id: 'sosial_anak_tetangga_main_ke_kost',
    cat: 'sosial',
    weight: 5,
    cooldown: 50,
    world: { minTenants: 2 },
    subject: { tenant: true },
    boost: [{ tenant: { trait: 'ramah' }, mult: 1.8 }],
    from: 'Bu Tuti (tetangga)',
    text: '{bu}, anak saya si Dimas sering main ke kost, katanya betah di kamar {room}. Takut ganggu {name}. Boleh dibatasi atau gimana?',
    choices: [
      {
        label: 'Biarkan, anak kecil seneng lihat anak kost',
        outcomes: [
          { w: 3, result: '{name} malah akrab, ajarin Dimas gambar. Bu Tuti titip makanan buat {name}.', fx: [{ t: 'sat', to: 'subject', v: 5 }, { t: 'rep', v: 1 }] },
          { w: 1, result: 'Dimas mainan bola di lorong dan memecahkan pot. Bu Tuti minta maaf, tapi suasana kikuk.', fx: [{ t: 'room', to: 'all', field: 'condition', v: -3 }, { t: 'sat', to: 'subject', v: -3 }] },
        ],
      },
      {
        label: 'Atur jam main Dimas, hanya sore di teras',
        outcomes: [{ result: 'Bu Tuti setuju. Aturan jelas, Dimas senang, {name} tetap punya privasi.', fx: [{ t: 'sat', to: 'subject', v: 2 }, { t: 'rep', v: 1 }] }],
      },
      {
        label: 'Larang Dimas masuk kost sama sekali',
        outcomes: [{ result: 'Bu Tuti tersinggung. "Padahal cuma anak-anak," katanya, dan hubungan jadi renggang.', fx: [{ t: 'rep', v: -2 }, { t: 'sat', to: 'subject', v: 1 }] }],
      },
    ],
    ignore: { result: 'Tak ada keputusan. Dimas terus main, {name} sesekali pasrah tapi mulai lelah.', fx: [{ t: 'stress', to: 'subject', v: 4 }] },
  },
  {
    id: 'sosial_pungli_ormas_sumbangan',
    cat: 'sosial',
    weight: 5,
    cooldown: 60,
    world: { minTenants: 2 },
    from: 'Pria Berseragam Loreng (Pagar Depan)',
    text: '{bu}, ada tiga pria berseragam ormas berdiri di depan pagar sambil bawa map tebal: "Permisi bos, kami dari Forum Warga Peduli Wilayah mau silaturahmi & minta partisipasi uang keamanan bulanan Rp 150.000."',
    choices: [
      {
        label: 'Beri uang damai Rp 100.000 + 2 bungkus rokok',
        cost: 135_000,
        outcomes: [
          { result: 'Mereka tersenyum lebar dan menempelkan stiker ormas di pagar: "Aman bos, kalau ada apa-apa kontak kita."', fx: [{ t: 'rep', v: 1 }, { t: 'sat', to: 'all', v: 1 }] },
        ],
      },
      {
        label: 'Ajak bicara tegas: "Kami sudah bayar iuran resmi ke RT & Polsek"',
        outcomes: [
          { w: 2, result: 'Melihat juragan tidak gentar dan bawa nama aparat, mereka berpamitan sambil menggerutu pelan. Uang kas selamat!', fx: [{ t: 'rep', v: 2 }] },
          { w: 1, result: 'Mereka mendengus sinis. Malamnya ada suara knalpot bising digeber di depan gang.', fx: [{ t: 'stress', to: 'all', v: 4 }] },
        ],
      },
      {
        label: 'Hubungi Babinsa / Bhabinkamtibmas setempat',
        outcomes: [
          { result: 'Pak Babinsa datang naik motor trail. Oknum ormas langsung salim cium tangan dan bubar jalan. Reputasi kost naik!', fx: [{ t: 'rep', v: 3 }, { t: 'sat', to: 'all', v: 3 }] },
        ],
      },
    ],
    ignore: { result: 'Pintu pagar ditutup tanpa jawaban. Mereka menendang kaleng di jalan sebelum pergi.', fx: [{ t: 'rep', v: -1 }] },
  },
  {
    id: 'sosial_razia_satpol_pp_tertib_kost',
    cat: 'sosial',
    weight: 4,
    cooldown: 75,
    world: { minTenants: 3 },
    from: 'Pak RT & Petugas Ketertiban',
    text: '{bu}, ada sidak gabungan penertiban administrasi kependudukan & ketertiban kost dari kelurahan. Mereka meminta data buku tamu dan memeriksa KTP seluruh penghuni.',
    choices: [
      {
        label: 'Sambut hangat, hidangkan kopi, dan tunjukkan buku data penghuni',
        cost: 20_000,
        outcomes: [
          { result: 'Petugas terkesan dengan kerapian administrasi kost {bu}. "Kost ini jadi percontohan di RW kita," puji Pak RT.', fx: [{ t: 'rep', v: 4 }, { t: 'sat', to: 'all', v: 2 }] },
        ],
      },
      {
        label: 'Dampingi anak kost yang belum sempat lapor KTP & jamin ke petugas',
        outcomes: [
          { result: 'Ada anak kost yang panik karena KTP ketinggalan di kampung, tapi {bu} pasang badan menjamin. Seluruh anak kost merasa sangat dilindungi!', fx: [{ t: 'sat', to: 'all', v: 6 }, { t: 'rep', v: 2 }] },
        ],
      },
      {
        label: 'Biarkan petugas keliling sendiri mengetuk tiap pintu kamar',
        outcomes: [
          { result: 'Pemeriksaan selesai, tapi beberapa anak kost merasa kaget dan terganggu saat istirahat siang.', fx: [{ t: 'sat', to: 'all', v: -4 }] },
        ],
      },
    ],
    ignore: { result: 'Pemeriksaan berjalan canggung dan petugas memberi catatan peringatan administratif ke kost.', fx: [{ t: 'rep', v: -2 }] },
  },
]);
