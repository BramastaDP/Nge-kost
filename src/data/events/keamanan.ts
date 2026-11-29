import { defineEvents } from '../../engine/events/define';

/** Kejadian keamanan: maling, orang asing, pagar, dan penagih nyasar. */
export default defineEvents([
  {
    id: 'aman_maling_motor_parkiran',
    cat: 'keamanan',
    weight: 4,
    cooldown: 80,
    world: { minTenants: 3 },
    subject: { tenant: true },
    from: 'subject',
    text: '{bu}, motor saya hilang dari parkiran! Tadi malam masih ada, pagi ini tinggal bekas rantai. Gimana ini, {bu}?',
    choices: [
      {
        label: 'Laporkan ke polisi dan temani {name} bikin laporan',
        outcomes: [
          { result: 'Berjam-jam di kantor polisi, laporan dibuat. {name} terharu karena ditemani, meski motornya belum tentu kembali.', fx: [{ t: 'bond', to: 'subject', v: 6, kind: 'ditemani_lapor' }, { t: 'sat', to: 'subject', v: 2 }, { t: 'chain', id: 'aman_maling_motor_kabar_polisi', days: 6 }] },
        ],
      },
      {
        label: 'Tanya warga dan cek rekaman CCTV warung depan',
        outcomes: [
          { w: 2, result: 'Penjaga warung menemukan rekaman samar. Pelaku pakai jaket hitam, belum terlihat jelas.', fx: [{ t: 'bond', to: 'subject', v: 3, kind: 'cari_pelaku' }, { t: 'sat', to: 'subject', v: 1 }] },
          { w: 1, result: 'Warga malah saling curiga dan gang jadi tegang.', fx: [{ t: 'rep', v: -1 }, { t: 'stress', to: 'all', v: 4 }] },
        ],
      },
      {
        label: 'Bilang itu risiko pribadi, kost tidak bertanggung jawab',
        outcomes: [{ result: '{name} kecewa berat. Penghuni lain ikut khawatir kalau motor mereka bernasib sama.', fx: [{ t: 'sat', to: 'subject', v: -10 }, { t: 'sat', to: 'all', v: -3 }, { t: 'rep', v: -2 }] }],
      },
    ],
    ignore: { result: '{name} lapor sendiri ke polisi dan merasa tidak dibela. Anak kost lain jadi parno parkir di sini.', fx: [{ t: 'sat', to: 'all', v: -5 }, { t: 'bond', to: 'subject', v: -8, kind: 'kemalingan_diabaikan' }, { t: 'rep', v: -2 }] },
  },
  {
    id: 'aman_maling_motor_kabar_polisi',
    cat: 'keamanan',
    chain: true,
    weight: 1,
    from: 'system',
    text: 'Polisi menghubungi: motor {name} ditemukan di bengkel bekas, tinggal sebagian. Pelaku masih diburu. Butuh keputusan soal pengamanan parkiran.',
    choices: [
      {
        label: 'Pasang kunci ganda dan gembok rantai bersama untuk semua motor',
        cost: 400_000,
        outcomes: [{ result: 'Parkiran kini berantai ganda dan {name} lega. Anak kost merasa lebih aman.', fx: [{ t: 'sat', to: 'all', v: 5 }, { t: 'bond', to: 'subject', v: 4, kind: 'parkiran_aman' }] }],
      },
      {
        label: 'Ganti ongkos sebagian motor {name}',
        cost: 1_500_000,
        outcomes: [{ result: '{name} terharu dan bilang tidak akan pindah kost ini. Kamu dikenal juragan yang bertanggung jawab.', fx: [{ t: 'bond', to: 'subject', v: 12, kind: 'diganti_rugi' }, { t: 'rep', v: 2 }] }],
      },
      {
        label: 'Biarkan proses hukum berjalan',
        outcomes: [{ result: 'Kasus mandek tanpa kabar. {name} kecewa dan anak kost lain mulai ragu.', fx: [{ t: 'sat', to: 'subject', v: -6 }, { t: 'rep', v: -1 }] }],
      },
    ],
    ignore: { result: 'Tidak ada tindak lanjut. Parkiran masih rawan dan penghuni waswas.', fx: [{ t: 'sat', to: 'all', v: -4 }] },
  },
  {
    id: 'aman_maling_jemuran',
    cat: 'keamanan',
    weight: 6,
    cooldown: 50,
    world: { minTenants: 2 },
    subject: { tenant: true },
    text: '{bu}, jemuran saya hilang di atap! Dua kaos dan satu celana dalam raib. Kayaknya ada yang masuk lewat tembok samping.',
    choices: [
      {
        label: 'Pasang kawat berduri di tembok dan kunci pintu atap malam hari',
        cost: 300_000,
        outcomes: [{ result: 'Akses ke atap tertutup rapat. Tidak ada lagi barang hilang, meski jemuran jadi agak ribet diambil.', fx: [{ t: 'sat', to: 'all', v: 3 }, { t: 'rep', v: 1 }] }],
      },
      {
        label: 'Ganti rugi Rp100 ribu ke {name}',
        cost: 100_000,
        outcomes: [{ result: '{name} lega dan merasa dihargai. Tapi tembok samping masih terbuka.', fx: [{ t: 'bond', to: 'subject', v: 4, kind: 'diganti_jemuran' }, { t: 'sat', to: 'subject', v: 3 }] }],
      },
      {
        label: 'Suruh jemur di dalam kamar saja',
        outcomes: [{ result: 'Aman dari maling, tapi kamar jadi lembap dan bau apek. Anak kost bersungut-sungut.', fx: [{ t: 'sat', to: 'all', v: -4 }, { t: 'room', to: 'all', field: 'cleanliness', v: -6 }] }],
      },
    ],
    ignore: { result: '{name} cuma menghela napas dan beli baju baru dari uang sendiri.', fx: [{ t: 'sat', to: 'subject', v: -5 }, { t: 'tenantCash', to: 'subject', v: -80_000 }] },
  },
  {
    id: 'aman_orang_asing_numpang',
    cat: 'keamanan',
    weight: 5,
    cooldown: 60,
    expire: 1,
    world: { minTenants: 2 },
    from: 'Penjaga kost (Pak Slamet)',
    text: 'Bu... ada orang nggak dikenal tidur di teras, bawa tas besar. Katanya cuma numpang semalam karena ketinggalan bus. Gimana?',
    choices: [
      {
        label: 'Kasih numpang di teras, pinjami selimut dan segelas teh',
        outcomes: [
          { w: 3, result: 'Orang itu berterima kasih, pagi-pagi pergi tanpa masalah. Pak Slamet bilang "kasihan juga ya".', fx: [{ t: 'rep', v: 1 }, { t: 'stress', to: 'all', v: 3 }] },
          { w: 1, result: 'Pagi harinya ada barang kecil hilang dari teras dan sandal anak kost.', fx: [{ t: 'rep', v: -1 }, { t: 'sat', to: 'all', v: -4 }] },
        ],
      },
      {
        label: 'Suruh pergi dan bantu pesan ojol ke terminal',
        cost: 40_000,
        outcomes: [{ result: 'Orang itu pergi dengan ojol. Tidak ada masalah, anak kost tenang.', fx: [{ t: 'stress', to: 'all', v: -2 }] }],
      },
      {
        label: 'Telepon Pak RT dan minta bantuan petugas',
        outcomes: [{ result: 'Petugas datang dan mengantar orang itu ke terminal. Aman, tapi anak kost agak kaget dengan keramaian.', fx: [{ t: 'stress', to: 'all', v: 3 }, { t: 'rep', v: 1 }] }],
      },
    ],
    ignore: { result: 'Orang itu pergi sendiri pagi hari. Anak kost bangun dengan perasaan tak nyaman karena ada orang asing di teras.', fx: [{ t: 'stress', to: 'all', v: 4 }] },
  },
  {
    id: 'aman_cctv_rekam_sesuatu',
    cat: 'keamanan',
    weight: 4,
    cooldown: 70,
    world: { minTenants: 3 },
    boost: [{ world: { minRep: 50 }, mult: 1.3 }],
    subject: { tenant: true },
    text: '{bu}, saya iseng cek rekaman CCTV. Ada orang nggak dikenal mondar-mandir di depan kamar {room} jam 2 pagi. Mukanya kelihatan lumayan jelas.',
    choices: [
      {
        label: 'Kirim rekaman ke Pak RT dan polisi',
        outcomes: [{ result: 'Rekaman diteruskan, polisi mencatat ciri pelaku. Penghuni merasa dilindungi.', fx: [{ t: 'rep', v: 1 }, { t: 'sat', to: 'subject', v: 3 }, { t: 'chain', id: 'aman_cctv_pelaku_dikenali', days: 5 }] }],
      },
      {
        label: 'Sebar foto pelaku di grup WA warga',
        outcomes: [
          { w: 2, result: 'Tetangga mengenali orang itu: preman yang suka nongkrong. Warga jadi waspada.', fx: [{ t: 'rep', v: 1 }, { t: 'stress', to: 'all', v: 3 }, { t: 'chain', id: 'aman_cctv_pelaku_dikenali', days: 3 }] },
          { w: 1, result: 'Ternyata orang itu keponakan tetangga yang cuma salah rumah. Kost dikecam karena menuduh sembarangan.', fx: [{ t: 'rep', v: -3 }] },
        ],
      },
      {
        label: 'Simpan saja rekaman, nanti kalau ada kejadian',
        outcomes: [{ result: 'Tidak ada kejadian berikutnya, tapi {name} merasa kurang aman karena tak ada tindakan.', fx: [{ t: 'sat', to: 'subject', v: -3 }] }],
      },
    ],
    ignore: { result: 'Rekaman tidak ditinjau. Orang asing itu kembali dan mencoba kunci pintu kamar kosong.', fx: [{ t: 'sat', to: 'all', v: -4 }, { t: 'stress', to: 'all', v: 4 }] },
  },
  {
    id: 'aman_cctv_pelaku_dikenali',
    cat: 'keamanan',
    chain: true,
    weight: 1,
    from: 'Pak RT',
    text: 'Pelaku di rekaman CCTV kost sudah dikenali, anak dari gang sebelah yang lagi bermasalah. Keluarganya minta kita jangan terlalu keras.',
    choices: [
      {
        label: 'Berikan kesempatan, minta pelaku minta maaf langsung',
        outcomes: [{ result: 'Pelaku datang dengan ayahnya dan minta maaf. Warga memuji kebijaksanaan {bu}.', fx: [{ t: 'rep', v: 2 }, { t: 'sat', to: 'all', v: 3 }] }],
      },
      {
        label: 'Teruskan ke polisi',
        outcomes: [{ result: 'Pelaku ditangkap. Keluarga menggerutu tapi warga lain merasa lebih aman.', fx: [{ t: 'rep', v: 1 }, { t: 'sat', to: 'all', v: 4 }, { t: 'stress', to: 'all', v: -3 }] }],
      },
    ],
    ignore: { result: 'Kasus menggantung dan pelaku berkeliaran lagi. Anak kost resah.', fx: [{ t: 'stress', to: 'all', v: 4 }] },
  },
  {
    id: 'aman_gerbang_pagar_rusak',
    cat: 'keamanan',
    weight: 5,
    cooldown: 80,
    world: { roomCondBelow: 70 },
    from: 'Penjaga kost (Pak Slamet)',
    text: 'Pagar depan kost engselnya patah, nggak bisa dikunci. Anak kost pada was-was kalau malam. Tukang las ada yang bisa hari ini.',
    choices: [
      {
        label: 'Panggil tukang las, ganti engsel dan gembok baru',
        cost: 450_000,
        outcomes: [{ result: 'Pagar kokoh lagi dan bunyi "klik" gembok bikin tenang. Anak kost memuji gerak cepat.', fx: [{ t: 'sat', to: 'all', v: 4 }, { t: 'rep', v: 1 }] }],
      },
      {
        label: 'Ikat pakai rantai bekas dan gembok seadanya',
        cost: 50_000,
        outcomes: [
          { w: 2, result: 'Cukup buat sementara, tapi pagar tampak kurang rapi.', fx: [{ t: 'sat', to: 'all', v: -1 }] },
          { w: 1, result: 'Rantai dipotong orang iseng malam itu dan satu motor hampir dicuri.', fx: [{ t: 'sat', to: 'all', v: -6 }, { t: 'stress', to: 'all', v: 5 }, { t: 'rep', v: -1 }] },
        ],
      },
      {
        label: 'Tunggu gajian dulu baru betulkan',
        outcomes: [{ result: 'Pagar tetap miring beberapa minggu. Penghuni sering komentar sambil ngeluh.', fx: [{ t: 'sat', to: 'all', v: -5 }] }],
      },
    ],
    ignore: { result: 'Pagar tidak ditangani. Anak kost menyusun bangku sebagai pengganjal dan merasa tidak aman.', fx: [{ t: 'sat', to: 'all', v: -6 }, { t: 'stress', to: 'all', v: 4 }, { t: 'room', to: 'all', field: 'condition', v: -3 }] },
  },
  {
    id: 'aman_penghuni_lupa_kunci_pagar',
    cat: 'keamanan',
    weight: 6,
    cooldown: 40,
    expire: 1,
    world: { minTenants: 2 },
    subject: { tenant: true },
    boost: [{ tenant: { habit: 'bangun_siang' }, mult: 1.3 }],
    text: '{bu}, maaf {name} lupa bawa kunci pagar. Sekarang jam 1 pagi dan saya di luar. Bisa tolong bukakan?',
    choices: [
      {
        label: 'Turun dan bukakan pagar sambil menasihati',
        outcomes: [
          { w: 2, result: '{name} minta maaf berkali-kali dan janji bikin kunci cadangan. Hubungan sedikit canggung tapi baik.', fx: [{ t: 'bond', to: 'subject', v: 3, kind: 'dibukakan_malam' }, { t: 'stress', to: 'subject', v: -3 }] },
          { w: 1, result: 'Kamu mengantuk dan jengkel, nada bicara agak ketus. {name} jadi tidak enak.', fx: [{ t: 'sat', to: 'subject', v: -4 }] },
        ],
      },
      {
        label: 'Suruh penghuni lain yang bukakan',
        outcomes: [{ result: 'Penghuni sebelah mengomel tapi membukakan. Ada rasa kurang enak di antara mereka.', fx: [{ t: 'rift', v: -6 }, { t: 'sat', to: 'neighbors', v: -4 }] }],
      },
      {
        label: 'Bilang tidur di warung saja sampai subuh',
        outcomes: [{ result: '{name} tidur di warung kopi 24 jam dengan wajah kusut. Besoknya dia dingin padamu.', fx: [{ t: 'sat', to: 'subject', v: -9 }, { t: 'bond', to: 'subject', v: -6, kind: 'ditinggal_di_luar' }, { t: 'sick', to: 'subject', days: 2 }] }],
      },
    ],
    ignore: { result: '{name} manjat pagar sendiri dan kakinya tergores. Paginya dia pasang muka sebal.', fx: [{ t: 'sat', to: 'subject', v: -6 }, { t: 'stress', to: 'subject', v: 4 }] },
  },
  {
    id: 'aman_kemalingan_kamar',
    cat: 'keamanan',
    weight: 3,
    cooldown: 100,
    world: { minTenants: 3 },
    subject: { tenant: true },
    boost: [{ tenant: { maxCash: 500_000 }, mult: 0.7 }],
    text: '{bu}, kamar {room} kemasukan maling pas saya ke warung. Laptop dan dompet hilang! Pintu nggak dibobol, kayaknya pakai kunci duplikat.',
    choices: [
      {
        label: 'Ganti semua kunci kamar dan lapor polisi',
        cost: 600_000,
        outcomes: [{ result: 'Kunci diganti, laporan masuk. {name} sedih tapi merasa didukung.', fx: [{ t: 'bond', to: 'subject', v: 7, kind: 'didukung_kemalingan' }, { t: 'sat', to: 'all', v: 3 }] }],
      },
      {
        label: 'Ganti uang tunai Rp300 ribu ke {name} sebagai bantuan',
        cost: 300_000,
        outcomes: [{ result: '{name} berterima kasih, tapi kehilangan laptop tetap berat.', fx: [{ t: 'bond', to: 'subject', v: 4, kind: 'bantuan_uang' }, { t: 'tenantCash', to: 'subject', v: 300_000 }] }],
      },
      {
        label: 'Bilang penghuni wajib kunci dan jaga barangnya sendiri',
        outcomes: [
          { w: 1, result: '{name} terdiam, lalu pamit pindah. Kost jadi bahan obrolan di gang.', fx: [{ t: 'leave', to: 'subject', reason: 'tidak_betah' }, { t: 'rep', v: -3 }] },
          { w: 2, result: '{name} tidak membantah, tapi kecewa dan jarang menyapa lagi.', fx: [{ t: 'sat', to: 'subject', v: -9 }, { t: 'rep', v: -2 }] },
        ],
      },
    ],
    ignore: { result: 'Tanpa respons, {name} meminta bantuan Pak RT. Kejadian jadi bisik-bisik warga dan penghuni lain resah.', fx: [{ t: 'sat', to: 'all', v: -6 }, { t: 'rep', v: -3 }, { t: 'stress', to: 'subject', v: 8 }] },
  },
  {
    id: 'aman_anjing_kucing_liar_masuk',
    cat: 'keamanan',
    weight: 5,
    cooldown: 45,
    world: { minTenants: 2 },
    text: 'Ada anjing liar dan beberapa kucing masuk lewat celah pagar, ngacak-ngacak tempat sampah dan menggonggong ke penghuni. Ada yang takut, ada yang kasihan.',
    from: 'Penjaga kost (Pak Slamet)',
    choices: [
      {
        label: 'Panggil petugas hewan, tangani dengan aman',
        cost: 250_000,
        outcomes: [{ result: 'Hewan dibawa pergi tanpa melukai. Penghuni tenang dan area bersih lagi.', fx: [{ t: 'sat', to: 'all', v: 3 }, { t: 'room', to: 'all', field: 'cleanliness', v: 8 }] }],
      },
      {
        label: 'Beri makan dan adopsi kucing, tutup celah pagar',
        cost: 120_000,
        outcomes: [
          { w: 2, result: 'Kucing jadi penghuni tak resmi dan anak kost gemas. Celah pagar ditutup, tempat sampah aman.', fx: [{ t: 'sat', to: 'all', v: 4 }, { t: 'bond', to: 'all', v: 3, kind: 'kucing_kost' }] },
          { w: 1, result: 'Ada yang alergi bulu kucing dan mulai bersin-bersin tak berhenti.', fx: [{ t: 'sat', to: 'all', v: -3 }, { t: 'sick', to: 'all', days: 2 }] },
        ],
      },
      {
        label: 'Usir pakai sapu dan teriakan',
        outcomes: [{ result: 'Berhasil mengusir sementara, tapi hewan kembali lagi dan ribut.', fx: [{ t: 'stress', to: 'all', v: 3 }] }],
      },
    ],
    ignore: { result: 'Sampah berserakan dan anak kost takut keluar kamar malam hari.', fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: -10 }, { t: 'sat', to: 'all', v: -4 }] },
  },
  {
    id: 'aman_penagih_pinjol_nyasar',
    cat: 'keamanan',
    weight: 4,
    cooldown: 80,
    world: { minTenants: 3 },
    subject: { tenant: true, },
    from: 'Penagih (nomor tak dikenal)',
    text: 'Selamat sore. Kami dari aplikasi pinjaman online mencari {name} yang menunggak. Tolong sampaikan, kami tunggu di depan kost sekarang.',
    choices: [
      {
        label: 'Usir penagih dan ancam lapor polisi',
        outcomes: [
          { w: 2, result: 'Penagih mundur setelah gertakanmu. {name} berterima kasih tapi tampak syok.', fx: [{ t: 'bond', to: 'subject', v: 8, kind: 'dilindungi_pinjol' }, { t: 'stress', to: 'subject', v: 4 }, { t: 'chain', id: 'aman_pinjol_penagih_balik', days: 5 }] },
          { w: 1, result: 'Penagih ngotot dan bikin keributan di depan pagar. Warga lihat dan mulai bergunjing.', fx: [{ t: 'rep', v: -2 }, { t: 'stress', to: 'all', v: 4 }] },
        ],
      },
      {
        label: 'Panggil {name} dan suruh selesaikan sendiri',
        outcomes: [{ result: '{name} turun dengan wajah pucat dan menegosiasi. Kost tidak ikut campur, tapi {name} merasa kamu menyerahkannya begitu saja.', fx: [{ t: 'stress', to: 'subject', v: 6 }, { t: 'bond', to: 'subject', v: -4, kind: 'dibiarkan_pinjol' }] }],
      },
      {
        label: 'Bilang tidak kenal orangnya dan tutup pagar',
        outcomes: [{ result: 'Penagih pergi, tapi malah bikin catatan lokasi kost dan menyebar ke grup. {name} bisa dikira buron.', fx: [{ t: 'rep', v: -1 }, { t: 'stress', to: 'all', v: 3 }, { t: 'chain', id: 'aman_pinjol_penagih_balik', days: 4 }] }],
      },
    ],
    ignore: { result: 'Penagih menunggu lama dan akhirnya masuk menanyakan kamar {name}. Penghuni lain ikut panik.', fx: [{ t: 'stress', to: 'all', v: 6 }, { t: 'sat', to: 'subject', v: -8 }, { t: 'rep', v: -2 }] },
  },
  {
    id: 'aman_pinjol_penagih_balik',
    cat: 'keamanan',
    chain: true,
    weight: 1,
    from: 'system',
    text: 'Penagih pinjol itu datang lagi, kali ini bawa teman dan mengancam akan menempel selebaran di sekitar gang. {name} bersembunyi di kamar.',
    choices: [
      {
        label: 'Bantu {name} lunasi sebagian utang (Rp500 ribu)',
        cost: 500_000,
        outcomes: [{ result: 'Penagih mundur setelah dapat uang. {name} berjanji mengganti dan makin hormat padamu.', fx: [{ t: 'bond', to: 'subject', v: 12, kind: 'bantu_utang' }, { t: 'stress', to: 'subject', v: -6 }] }],
      },
      {
        label: 'Panggil Pak RT dan Babinsa untuk mediasi',
        outcomes: [{ result: 'Mediasi berjalan alot. Penagih akhirnya mundur, {name} dapat keringanan, dan warga paham situasinya.', fx: [{ t: 'rep', v: 1 }, { t: 'stress', to: 'subject', v: -3 }, { t: 'sat', to: 'subject', v: 3 }] }],
      },
    ],
    ignore: { result: 'Selebaran ditempel di gang dan nama {name} jadi pembicaraan. Dia mulai kemas barang.', fx: [{ t: 'leave', to: 'subject', reason: 'tidak_betah' }, { t: 'rep', v: -2 }] },
  },
]);
