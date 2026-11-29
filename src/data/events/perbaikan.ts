import { defineEvents } from '../../engine/events/define';

/** Kejadian perbaikan: kerusakan dan gangguan harian bangunan tua 6 kamar di gang padat. */
export default defineEvents([
  {
    id: 'genteng_bocor_hujan',
    cat: 'perbaikan',
    weight: 7,
    cooldown: 50,
    world: { season: 'hujan' },
    subject: { tenant: true, room: { floor: 2 } },
    boost: [{ world: { roomCondBelow: 55 }, mult: 1.6 }],
    text: '{bu}, hujan semalam netes dari plafon pas di atas kasur saya. Ember udah penuh dua kali, {bu}. Kayaknya genteng di atas kamar {room} geser.',
    choices: [
      {
        label: 'Panggil tukang, ganti genteng yang pecah',
        cost: 450_000,
        outcomes: [
          {
            result: 'Tukang naik ke atap sambil bawa tangga bambu. Dua jam kelar, {name} bisa tidur nyenyak lagi.',
            fx: [{ t: 'room', to: 'subject', field: 'condition', v: 12 }, { t: 'sat', to: 'subject', v: 6 }, { t: 'bond', to: 'subject', v: 4, kind: 'atap_dibenerin' }],
          },
        ],
      },
      {
        label: 'Tutup terpal dulu, tukangnya nunggu hujan reda',
        cost: 60_000,
        outcomes: [
          {
            w: 3,
            result: 'Terpal plus bata bikin atap aman sementara. Hujan reda, {name} bilang cukup untuk sekarang.',
            fx: [{ t: 'room', to: 'subject', field: 'condition', v: 4 }, { t: 'sat', to: 'subject', v: 1 }, { t: 'chain', id: 'genteng_bocor_hujan_lanjut', days: 6 }],
          },
          {
            w: 2,
            result: 'Terpal terbang ketiup angin tengah malam. {name} basah kuyup dan kesal.',
            fx: [{ t: 'sat', to: 'subject', v: -6 }, { t: 'room', to: 'subject', field: 'condition', v: -3 }, { t: 'chain', id: 'genteng_bocor_hujan_lanjut', days: 4 }],
          },
        ],
      },
      {
        label: 'Suruh pindah kamar kosong dulu',
        outcomes: [
          {
            result: '{name} angkat kasur dan barang ke kamar lain sambil ngomel pelan. Repot, tapi tidurnya kering.',
            fx: [{ t: 'sat', to: 'subject', v: -2 }, { t: 'stress', to: 'subject', v: 4 }, { t: 'promise', days: 10 }],
          },
        ],
      },
    ],
    ignore: {
      result: 'Bocor makin lebar, kasur {name} lembap dan berjamur. Tetangga kamar ikut dengar keluhannya.',
      fx: [{ t: 'room', to: 'subject', field: 'condition', v: -10 }, { t: 'sat', to: 'subject', v: -9 }, { t: 'rep', v: -1 }],
    },
  },
  {
    id: 'genteng_bocor_hujan_lanjut',
    cat: 'perbaikan',
    chain: true,
    weight: 1,
    expire: 3,
    text: '{bu}, atap di {room} netes lagi. Tambalan terpal kemarin udah bergeser. Kalau tidak diganti genteng, tiap hujan pasti begini.',
    choices: [
      {
        label: 'Ganti genteng sekalian satu deret',
        cost: 900_000,
        outcomes: [{ result: 'Tukang ganti genteng satu deret dan kasih lapisan lem anti bocor. Atap kuat sampai musim hujan depan.', fx: [{ t: 'room', to: 'subject', field: 'condition', v: 18 }, { t: 'sat', to: 'subject', v: 7 }] }],
      },
      {
        label: 'Tambal pakai aspal cair seadanya',
        cost: 120_000,
        outcomes: [
          { w: 2, result: 'Tambalannya lumayan. Bocor berhenti, entah sampai kapan.', fx: [{ t: 'room', to: 'subject', field: 'condition', v: 6 }, { t: 'sat', to: 'subject', v: 2 }] },
          { w: 2, result: 'Pas hujan lebat air tembus lagi lewat sambungan. {name} geleng-geleng kepala.', fx: [{ t: 'sat', to: 'subject', v: -7 }, { t: 'bond', to: 'subject', v: -4, kind: 'janji_atap_ingkar' }] },
        ],
      },
    ],
    ignore: {
      result: 'Plafon {room} mulai menggelembung dan berbintik jamur. {name} pasang payung kecil di atas kasur, wkwk tapi getir.',
      fx: [{ t: 'room', to: 'subject', field: 'condition', v: -12 }, { t: 'sat', to: 'subject', v: -10 }],
    },
  },
  {
    id: 'pompa_air_mati',
    cat: 'perbaikan',
    weight: 6,
    cooldown: 60,
    expire: 1,
    world: { minTenants: 2 },
    boost: [{ world: { season: 'kemarau' }, mult: 1.3 }],
    from: 'system',
    text: 'Bunyi dengung pompa air tiba-tiba berhenti. Kran di semua kamar cuma keluar angin. Anak-anak kost mulai ngantri minta air galon buat gosok gigi.',
    choices: [
      {
        label: 'Panggil tukang servis pompa',
        cost: 350_000,
        outcomes: [{ result: 'Ternyata kapasitor jebol. Diganti, air mengalir lagi sebelum magrib.', fx: [{ t: 'sat', to: 'all', v: 3 }, { t: 'room', to: 'all', field: 'condition', v: 2 }] }],
      },
      {
        label: 'Cek dan utak-atik sendiri dulu',
        outcomes: [
          { w: 2, result: 'Cuma kabelnya longgar. Dicolok ulang, pompa nyala. Hemat!', fx: [{ t: 'sat', to: 'all', v: 1 }, { t: 'rep', v: 1 }] },
          { w: 2, result: 'Salah sambung, kabelnya meletup dan pompa tambah parah. Besok harus ganti pompa Rp1,2 juta.', fx: [{ t: 'money', v: -1_200_000 }, { t: 'sat', to: 'all', v: -6 }, { t: 'stress', to: 'all', v: 4 }] },
        ],
      },
      {
        label: 'Beli air galon untuk semua penghuni dulu',
        cost: 90_000,
        outcomes: [{ result: 'Galon-galon bergulir ke tiap kamar. Mandi pakai gayung, rame kayak kemah. Pompa tetap harus dibenerin besok.', fx: [{ t: 'sat', to: 'all', v: -1 }, { t: 'stress', to: 'all', v: 3 }] }],
      },
    ],
    ignore: {
      result: 'Seharian tanpa air bersih. Ada yang mandi di masjid dekat gang, ada yang numpang di rumah teman.',
      fx: [{ t: 'sat', to: 'all', v: -9 }, { t: 'stress', to: 'all', v: 6 }, { t: 'rep', v: -1 }],
    },
  },
  {
    id: 'mcb_turun_setrika',
    cat: 'perbaikan',
    weight: 6,
    cooldown: 40,
    expire: 1,
    world: { minTenants: 2 },
    subject: { tenant: true },
    text: 'Duh {bu}, listrik di lorong ngejepret lagi gara-gara saya pakai pemanas air sama setrika barengan. MCB-nya turun. {sorry}, boleh dinaikkan lagi?',
    choices: [
      {
        label: 'Naikkan MCB, tegur halus soal pemakaian',
        outcomes: [{ result: 'MCB dinaikkan, {name} janji nggak pakai tiga alat barengan lagi. Aman.', fx: [{ t: 'bond', to: 'subject', v: 3, kind: 'ditegur_halus' }, { t: 'sat', to: 'subject', v: 1 }] }],
      },
      {
        label: 'Ganti MCB lebih besar, tarik kabel baru',
        cost: 800_000,
        outcomes: [{ result: 'Teknisi tarik kabel baru dan pasang MCB 10 ampere. Instalasi lebih aman dan penghuni lega.', fx: [{ t: 'room', to: 'all', field: 'condition', v: 5 }, { t: 'sat', to: 'all', v: 3 }, { t: 'rep', v: 1 }] }],
      },
      {
        label: 'Larang total alat berdaya besar di kamar',
        outcomes: [
          { w: 3, result: 'Aturan dibuat, listrik jarang turun. Tapi {name} dan beberapa lainnya ngedumel soal setrika.', fx: [{ t: 'sat', to: 'all', v: -3 }, { t: 'stress', to: 'subject', v: 3 }] },
          { w: 1, result: 'Aturan dilanggar diam-diam, MCB malah turun tengah malam. Anak-anak jadi curiga satu sama lain.', fx: [{ t: 'sat', to: 'all', v: -5 }, { t: 'flag', key: 'kost_tegang', days: 5 }] },
        ],
      },
    ],
    ignore: {
      result: 'Listrik gelap setengah jam sampai ada yang berani naikkan MCB sendiri. Lorong riuh.',
      fx: [{ t: 'sat', to: 'all', v: -4 }, { t: 'stress', to: 'all', v: 3 }],
    },
  },
  {
    id: 'pipa_mampet_kamar_mandi',
    cat: 'perbaikan',
    weight: 6,
    cooldown: 55,
    world: { minTenants: 2 },
    subject: { tenant: true, room: { bathroom: 'dalam' } },
    boost: [{ world: { roomCleanBelow: 40 }, mult: 1.5 }],
    text: 'Bu... eh {bu}, kamar mandi di {room} mampet. Air tergenang setinggi mata kaki, bau got naik. Saya udah pakai karet pel, tetap macet.',
    choices: [
      {
        label: 'Panggil tukang pipa',
        cost: 250_000,
        outcomes: [{ result: 'Tukang sedot pakai kawat spiral, gumpalan rambut dan sabun keluar. Lancar jaya.', fx: [{ t: 'room', to: 'subject', field: 'condition', v: 8 }, { t: 'room', to: 'subject', field: 'cleanliness', v: 8 }, { t: 'sat', to: 'subject', v: 5 }] }],
      },
      {
        label: 'Tuang kaustik soda dan air panas',
        cost: 25_000,
        outcomes: [
          { w: 3, result: 'Sodanya ampuh, air langsung surut. Bau cairannya nyengat sejam doang.', fx: [{ t: 'room', to: 'subject', field: 'cleanliness', v: 5 }, { t: 'sat', to: 'subject', v: 2 }] },
          { w: 1, result: 'Malah keras jadi sumbatan baru, pipa PVC retak. Perbaikan jadi Rp500 ribu.', fx: [{ t: 'money', v: -500_000 }, { t: 'sat', to: 'subject', v: -5 }, { t: 'room', to: 'subject', field: 'condition', v: -4 }] },
        ],
      },
      {
        label: 'Suruh {name} nyoba dulu pakai pompa sedot manual',
        outcomes: [{ result: '{name} berjuang setengah jam dan berhasil, tapi muka asam dan baju basah kuyup.', fx: [{ t: 'sat', to: 'subject', v: -4 }, { t: 'stress', to: 'subject', v: 4 }, { t: 'bond', to: 'subject', v: -2, kind: 'disuruh_benerin_sendiri' }] }],
      },
    ],
    ignore: {
      result: 'Air meluap ke kamar dan menetes ke bawah. Bau tidak sedap seharian.',
      fx: [{ t: 'room', to: 'subject', field: 'cleanliness', v: -18 }, { t: 'sat', to: 'subject', v: -9 }, { t: 'rep', v: -1 }],
    },
  },
  {
    id: 'kecoa_dapur_bersama',
    cat: 'perbaikan',
    weight: 7,
    cooldown: 45,
    world: { minTenants: 2, roomCleanBelow: 55 },
    subject: { tenant: true, room: { cleanBelow: 55 } },
    boost: [{ world: { roomCleanBelow: 35 }, mult: 1.8 }, { tenant: { trait: 'jorok' }, mult: 1.3 }],
    text: 'Aaaa! {bu}, ada kecoa terbang di kamar {room}! Segerombolan keluar dari bawah rak sepatu. Saya nggak berani masuk, {bu}.',
    choices: [
      {
        label: 'Panggil jasa fogging dan pest control',
        cost: 400_000,
        outcomes: [{ result: 'Petugas semprot sampai pojok-pojok. Beberapa hari kamar bau obat tapi kecoa lenyap.', fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: 8 }, { t: 'sat', to: 'subject', v: 5 }, { t: 'rep', v: 1 }] }],
      },
      {
        label: 'Beli racun gel dan kapur ajaib sendiri',
        cost: 45_000,
        outcomes: [
          { w: 3, result: 'Racun gelnya jitu, kecoa mulai langka. Tinggal rajin nyapu.', fx: [{ t: 'room', to: 'subject', field: 'cleanliness', v: 8 }, { t: 'sat', to: 'subject', v: 2 }] },
          { w: 2, result: 'Kecoa cuma pindah ke kamar sebelah. Kost gaduh karena teriakan tetangga.', fx: [{ t: 'sat', to: 'neighbors', v: -5 }, { t: 'sat', to: 'subject', v: -2 }] },
        ],
      },
      {
        label: 'Kerja bakti bersihkan kamar, buang tumpukan kardus',
        outcomes: [{ result: 'Kardus dan sampah lama dibuang. Capek, tapi kamar jadi lega dan {name} sadar pentingnya rapi.', fx: [{ t: 'room', to: 'subject', field: 'cleanliness', v: 18 }, { t: 'stress', to: 'subject', v: 3 }, { t: 'bond', to: 'subject', v: 2, kind: 'bersih_bareng' }] }],
      },
    ],
    ignore: {
      result: '{name} tidur pakai kaus kaki dan topi, kecoa dibiarkan beranak. Kamar makin kotor.',
      fx: [{ t: 'room', to: 'subject', field: 'cleanliness', v: -12 }, { t: 'sat', to: 'subject', v: -8 }, { t: 'stress', to: 'subject', v: 5 }],
    },
  },
  {
    id: 'tikus_plafon_malam',
    cat: 'perbaikan',
    weight: 6,
    cooldown: 50,
    world: { minTenants: 2 },
    subject: { tenant: true, room: { cleanBelow: 60 } },
    boost: [{ world: { roomCleanBelow: 40 }, mult: 1.6 }, { tenant: { habit: 'masak_di_kamar' }, mult: 1.4 }],
    text: '{bu}, tiap malam ada suara grusak-grusuk di plafon {room}, dan tadi pagi tikus lewat depan pintu. Roti saya digigit!',
    choices: [
      {
        label: 'Pasang jebakan lem dan umpan',
        cost: 50_000,
        outcomes: [
          { w: 3, result: 'Dua tikus got tertangkap. {name} jijik tapi lega, tinggal buang bangkainya.', fx: [{ t: 'room', to: 'subject', field: 'cleanliness', v: 4 }, { t: 'sat', to: 'subject', v: 2 }, { t: 'chain', id: 'tikus_plafon_malam_lanjut', days: 5 }] },
          { w: 2, result: 'Tikusnya pintar, umpan habis jebakan kosong. Malam berikutnya masih ribut.', fx: [{ t: 'sat', to: 'subject', v: -4 }, { t: 'stress', to: 'subject', v: 4 }, { t: 'chain', id: 'tikus_plafon_malam_lanjut', days: 4 }] },
        ],
      },
      {
        label: 'Panggil tukang untuk tutup lubang plafon dan pipa',
        cost: 500_000,
        outcomes: [{ result: 'Tukang tambal semua celah pakai semen dan kawat kasa. Sarang tikus ketahuan, bersih-bersih sekalian.', fx: [{ t: 'room', to: 'subject', field: 'condition', v: 8 }, { t: 'room', to: 'subject', field: 'cleanliness', v: 10 }, { t: 'sat', to: 'subject', v: 6 }] }],
      },
      {
        label: 'Titip kucing tetangga warung buat patroli',
        outcomes: [{ result: 'Kucing oren dikasih sarden semalaman. Tikus kabur... tapi kucingnya betah nongkrong di kamar {name}.', fx: [{ t: 'sat', to: 'subject', v: 1 }, { t: 'bond', to: 'subject', v: 3, kind: 'kucing_pengusir_tikus' }, { t: 'room', to: 'subject', field: 'cleanliness', v: -3 }] }],
      },
    ],
    ignore: {
      result: 'Tikus pesta di plafon sampai kabel digigit. {name} nggak bisa tidur dan mulai ragu betah di sini.',
      fx: [{ t: 'room', to: 'subject', field: 'condition', v: -8 }, { t: 'room', to: 'subject', field: 'cleanliness', v: -10 }, { t: 'sat', to: 'subject', v: -10 }, { t: 'stress', to: 'subject', v: 6 }],
    },
  },
  {
    id: 'tikus_plafon_malam_lanjut',
    cat: 'perbaikan',
    chain: true,
    weight: 1,
    expire: 2,
    text: '{bu}, tikusnya balik, malah bawa teman! Lampu di {room} tiba-tiba berkedip, kayaknya kabel plafon ada yang digigit.',
    choices: [
      {
        label: 'Panggil tukang listrik, periksa kabel',
        cost: 350_000,
        outcomes: [{ result: 'Kabel yang rusak diganti dan dilindungi pipa. Aman dari korslet, {name} lega.', fx: [{ t: 'room', to: 'subject', field: 'condition', v: 10 }, { t: 'sat', to: 'subject', v: 5 }, { t: 'bond', to: 'subject', v: 3, kind: 'listrik_aman' }] }],
      },
      {
        label: 'Lakban dulu, besok baru dilihat',
        outcomes: [
          { w: 3, result: 'Lakban bertahan, lampu normal. Rejeki nomplok kali ini.', fx: [{ t: 'room', to: 'subject', field: 'condition', v: -2 }, { t: 'sat', to: 'subject', v: -1 }] },
          { w: 1, result: 'Percik api kecil muncul tengah malam, untung langsung dipadamkan. {name} ketakutan dan kesal banget.', fx: [{ t: 'room', to: 'subject', field: 'condition', v: -12 }, { t: 'sat', to: 'subject', v: -12 }, { t: 'stress', to: 'subject', v: 10 }, { t: 'rep', v: -1 }] },
        ],
      },
    ],
    ignore: {
      result: 'Lampu mati total dan ada bau gosong. {name} tidur di teras malam itu.',
      fx: [{ t: 'room', to: 'subject', field: 'condition', v: -10 }, { t: 'sat', to: 'subject', v: -10 }],
    },
  },
  {
    id: 'rayap_lemari_kamar',
    cat: 'perbaikan',
    weight: 5,
    cooldown: 80,
    world: { roomCondBelow: 60 },
    subject: { tenant: true, room: { condBelow: 60 } },
    boost: [{ world: { season: 'hujan' }, mult: 1.4 }],
    text: '{bu}, lemari di {room} berserbuk halus di bawahnya, terus ada jalur tanah di dinding. Kayaknya rayap deh, {bu}.',
    choices: [
      {
        label: 'Panggil jasa anti rayap, injeksi tanah dan kayu',
        cost: 1_500_000,
        outcomes: [{ result: 'Petugas bor dan injeksi cairan. Garansi setahun. Mahal, tapi kayu-kayu terselamatkan.', fx: [{ t: 'room', to: 'subject', field: 'condition', v: 15 }, { t: 'sat', to: 'subject', v: 5 }, { t: 'rep', v: 1 }] }],
      },
      {
        label: 'Semprot obat rayap eceran dan jemur kayu',
        cost: 150_000,
        outcomes: [
          { w: 2, result: 'Rayap tampaknya hilang, lemari dijemur sehari penuh. Semoga tahan lama.', fx: [{ t: 'room', to: 'subject', field: 'condition', v: 5 }, { t: 'chain', id: 'rayap_lemari_kamar_lanjut', days: 21 }] },
          { w: 2, result: 'Koloni di tembok malah menyebar ke pintu dan kusen. Obat eceran tak sampai ke sarangnya.', fx: [{ t: 'room', to: 'subject', field: 'condition', v: -6 }, { t: 'sat', to: 'subject', v: -4 }, { t: 'chain', id: 'rayap_lemari_kamar_lanjut', days: 14 }] },
        ],
      },
      {
        label: 'Ganti lemari kayu dengan lemari plastik murah',
        cost: 550_000,
        outcomes: [{ result: 'Lemari plastik diganti. Kamar jadi kinclong meski beda gaya. {name} oke-oke aja, yang penting aman.', fx: [{ t: 'room', to: 'subject', field: 'condition', v: 6 }, { t: 'sat', to: 'subject', v: 2 }] }],
      },
    ],
    ignore: {
      result: 'Rayap makin ganas, pintu kamar sampai keropos. {name} mulai nggak percaya sama bangunan ini.',
      fx: [{ t: 'room', to: 'subject', field: 'condition', v: -15 }, { t: 'sat', to: 'subject', v: -8 }, { t: 'rep', v: -1 }],
    },
  },
  {
    id: 'rayap_lemari_kamar_lanjut',
    cat: 'perbaikan',
    chain: true,
    weight: 1,
    expire: 4,
    text: '{bu}, rayapnya muncul lagi di {room}. Laron beterbangan tiap sore, bahkan masuk mi instan saya. Mohon ditangani serius.',
    choices: [
      {
        label: 'Akhirnya panggil jasa rayap profesional',
        cost: 1_800_000,
        outcomes: [{ result: 'Kali ini langsung ke sarangnya. Rayap lenyap dan laron tidak muncul lagi.', fx: [{ t: 'room', to: 'subject', field: 'condition', v: 18 }, { t: 'sat', to: 'subject', v: 6 }] }],
      },
      {
        label: 'Beri diskon sewa sebulan sebagai maaf, tangani nanti',
        cost: 400_000,
        outcomes: [{ result: '{name} setuju dengan syarat dibenerin bulan depan. Rayap tetap berkeliaran pelan-pelan.', fx: [{ t: 'sat', to: 'subject', v: 3 }, { t: 'promise', days: 14 }, { t: 'room', to: 'subject', field: 'condition', v: -4 }] }],
      },
    ],
    ignore: {
      result: 'Rayap merambah ke kasur dan rangka tempat tidur. Kamar jadi tidak layak ditempati.',
      fx: [{ t: 'room', to: 'subject', field: 'condition', v: -20 }, { t: 'sat', to: 'subject', v: -12 }, { t: 'leave', to: 'subject', reason: 'tidak_betah' }],
    },
  },
  {
    id: 'tokek_di_langit_kamar',
    cat: 'perbaikan',
    weight: 4,
    cooldown: 70,
    world: { minTenants: 1 },
    subject: { tenant: true },
    text: '{bu}, ada tokek besar banget di dinding kamar {room}! Suaranya bikin kaget tiap tengah malam. "Tokek... tokek..." Saya nggak bisa tidur.',
    choices: [
      {
        label: 'Bantu usir pakai sapu dan tangga',
        outcomes: [
          { w: 3, result: 'Tokek keluar lewat jendela setelah dikejar. {name} tertawa dan nonton sambil bawa gorengan.', fx: [{ t: 'bond', to: 'subject', v: 4, kind: 'usir_tokek_bareng' }, { t: 'sat', to: 'subject', v: 3 }] },
          { w: 1, result: 'Tokeknya cabut ekor dan loncat ke baju {name}. Kamar riuh teriakan.', fx: [{ t: 'stress', to: 'subject', v: 6 }, { t: 'sat', to: 'subject', v: -3 }] },
        ],
      },
      {
        label: 'Biarkan, tokek itu pemakan nyamuk',
        outcomes: [{ result: 'Tokek tetap di dinding. Nyamuk berkurang, tapi {name} tak tenang dengan suara dari plafon.', fx: [{ t: 'stress', to: 'subject', v: 4 }, { t: 'sat', to: 'subject', v: -3 }] }],
      },
      {
        label: 'Ganti kamar sementara sampai tokek pergi',
        outcomes: [{ result: '{name} bersyukur diberi tempat lain walau ribet pindahan barang dua kali.', fx: [{ t: 'stress', to: 'subject', v: 1 }, { t: 'sat', to: 'subject', v: 2 }, { t: 'room', to: 'subject', field: 'cleanliness', v: -5 }] }],
      },
    ],
    ignore: {
      result: '{name} tidur pakai earphone volume penuh dan bangun dengan mata panda.',
      fx: [{ t: 'stress', to: 'subject', v: 5 }, { t: 'sat', to: 'subject', v: -5 }],
    },
  },
  {
    id: 'lampu_lorong_kedip_mati',
    cat: 'perbaikan',
    weight: 8,
    cooldown: 35,
    world: { minTenants: 1 },
    from: 'system',
    text: 'Lampu lorong lantai dua berkedip-kedip lalu mati total. Anak kost turun tangga sambil nyalain senter HP. Rawan kepeleset, {bu}.',
    choices: [
      {
        label: 'Ganti lampu LED baru, beli satu kardus',
        cost: 120_000,
        outcomes: [{ result: 'Lampu baru terang benderang, lorong seperti lobi hotel melati. Penghuni tersenyum.', fx: [{ t: 'sat', to: 'all', v: 3 }, { t: 'room', to: 'all', field: 'condition', v: 2 }] }],
      },
      {
        label: 'Pasang bohlam sisa dari gudang',
        outcomes: [
          { w: 3, result: 'Bohlamnya redup kekuningan tapi cukup. Sedikit suram, wkwk.', fx: [{ t: 'sat', to: 'all', v: 1 }] },
          { w: 1, result: 'Bohlam lama pecah di tangan. Sedikit pecahan, tangga kotor dan malam makin gelap.', fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: -4 }, { t: 'sat', to: 'all', v: -3 }] },
        ],
      },
    ],
    ignore: {
      result: 'Lorong gelap sampai ada yang ketabrak jemuran. Banyak yang ngomel, tapi cuma bisa pasrah.',
      fx: [{ t: 'sat', to: 'all', v: -4 }, { t: 'stress', to: 'all', v: 2 }],
    },
  },
  {
    id: 'pintu_kamar_macet_lembap',
    cat: 'perbaikan',
    weight: 6,
    cooldown: 50,
    world: { minTenants: 1 },
    subject: { tenant: true, room: { condBelow: 75 } },
    boost: [{ world: { season: 'hujan' }, mult: 1.5 }],
    text: '{bu}, pintu kamar {room} macet, nggak bisa dibuka kalau nggak ditendang. Kayunya mengembang. Tadi hampir telat kerja, {bu}.',
    choices: [
      {
        label: 'Panggil tukang kayu, serut dan ganti engsel',
        cost: 200_000,
        outcomes: [{ result: 'Pintu diserut, engsel dilumasi. Buka tutup mulus lagi, {name} ketawa lega.', fx: [{ t: 'room', to: 'subject', field: 'condition', v: 8 }, { t: 'sat', to: 'subject', v: 4 }] }],
      },
      {
        label: 'Gosok pakai lilin dan ampelas sendiri',
        cost: 20_000,
        outcomes: [
          { w: 2, result: 'Lumayan lancar, cuma agak berdecit. {name} bilang yang penting bisa dibuka.', fx: [{ t: 'room', to: 'subject', field: 'condition', v: 3 }] },
          { w: 2, result: 'Kebablasan ampelas, pintu jadi ada celah besar. Angin malam masuk dan {name} nggak nyaman.', fx: [{ t: 'room', to: 'subject', field: 'condition', v: -4 }, { t: 'sat', to: 'subject', v: -4 }] },
        ],
      },
    ],
    ignore: {
      result: '{name} terpaksa lompat lewat jendela sekali dua kali. Mood-nya amblas.',
      fx: [{ t: 'sat', to: 'subject', v: -6 }, { t: 'room', to: 'subject', field: 'condition', v: -3 }],
    },
  },
  {
    id: 'kran_bocor_tetes_terus',
    cat: 'perbaikan',
    weight: 7,
    cooldown: 40,
    world: { minTenants: 2 },
    subject: { tenant: true, room: { bathroom: 'dalam' } },
    text: '{bu}, kran wastafel di {room} netes terus, tik tik tik dari semalam. Takutnya tagihan PDAM naik, {bu}. Mohon dicek.',
    choices: [
      {
        label: 'Ganti kran baru, beli di toko bangunan',
        cost: 90_000,
        outcomes: [{ result: 'Kran diganti dalam lima belas menit. Tagihan air aman dan {name} apresiasi kecepatan.', fx: [{ t: 'room', to: 'subject', field: 'condition', v: 4 }, { t: 'sat', to: 'subject', v: 3 }] }],
      },
      {
        label: 'Ganti karet sil sendiri',
        cost: 5_000,
        outcomes: [
          { w: 3, result: 'Karet sil baru terpasang pas, tetesan berhenti. Murah meriah!', fx: [{ t: 'room', to: 'subject', field: 'condition', v: 3 }, { t: 'sat', to: 'subject', v: 1 }] },
          { w: 1, result: 'Ulirnya aus, air nyembur ke baju. Akhirnya tetap harus ganti kran.', fx: [{ t: 'money', v: -90_000 }, { t: 'sat', to: 'subject', v: -2 }] },
        ],
      },
      {
        label: 'Suruh {name} tutup rapat saja tiap habis pakai',
        outcomes: [{ result: 'Tetes air berkurang tapi masih ada. Tagihan membengkak pelan-pelan.', fx: [{ t: 'sat', to: 'subject', v: -3 }, { t: 'money', v: -60_000 }] }],
      },
    ],
    ignore: {
      result: 'Tetes air terus, lantai licin berlumut. Tagihan PDAM naik sedikit.',
      fx: [{ t: 'money', v: -80_000 }, { t: 'sat', to: 'subject', v: -4 }],
    },
  },
  {
    id: 'wifi_putus_ngejob',
    cat: 'perbaikan',
    weight: 7,
    cooldown: 45,
    world: { minTenants: 2 },
    subject: { tenant: { habit: 'kerja_online' } },
    boost: [{ tenant: { occupation: ['freelancer'] }, mult: 1.3 }],
    text: '{bu}, WiFi mati dari subuh. Saya ada rapat online jam sembilan! Lampu modem merah semua, ISP juga susah dihubungi.',
    choices: [
      {
        label: 'Telepon teknisi ISP, minta kunjungan hari ini',
        cost: 150_000,
        outcomes: [{ result: 'Teknisi datang siang, kabel fiber yang digigit tikus diganti. WiFi hidup, {name} lega banget.', fx: [{ t: 'sat', to: 'subject', v: 5 }, { t: 'bond', to: 'subject', v: 3, kind: 'wifi_pulih' }] }],
      },
      {
        label: 'Restart modem dan tunggu ISP sendiri',
        outcomes: [
          { w: 3, result: 'Setelah restart tiga kali dan komplain, WiFi balik jam dua siang. {name} ngomel tapi selamat.', fx: [{ t: 'sat', to: 'subject', v: -2 }, { t: 'stress', to: 'subject', v: 3 }] },
          { w: 2, result: 'WiFi baru pulih besok. {name} ketinggalan rapat dan tampak sangat jengkel.', fx: [{ t: 'sat', to: 'subject', v: -8 }, { t: 'stress', to: 'subject', v: 6 }, { t: 'chain', id: 'wifi_putus_ngejob_lanjut', days: 5 }] },
        ],
      },
      {
        label: 'Beri uang pulsa hotspot sebagai ganti',
        cost: 50_000,
        outcomes: [{ result: '{name} tertolong pakai kuota. Santai dan senyum, tapi tetap minta WiFi cepat diperbaiki.', fx: [{ t: 'sat', to: 'subject', v: 2 }, { t: 'bond', to: 'subject', v: 2, kind: 'pulsa_darurat' }] }],
      },
    ],
    ignore: {
      result: '{name} pindah kerja ke kafe sambil nulis ulasan jelek tentang WiFi kost di grup chat.',
      fx: [{ t: 'sat', to: 'subject', v: -7 }, { t: 'rep', v: -1 }],
    },
  },
  {
    id: 'wifi_putus_ngejob_lanjut',
    cat: 'perbaikan',
    chain: true,
    weight: 1,
    expire: 3,
    text: '{bu}, WiFi udah dua kali mati bulan ini. Saya kerja remote, kalau begini terus saya nyari kost yang internetnya stabil.',
    choices: [
      {
        label: 'Pasang paket WiFi lebih cepat dan router baru',
        cost: 500_000,
        outcomes: [{ result: 'Paket upgrade dan router mesh dipasang. Sinyal nyampe pojok kamar mandi. {name} puas.', fx: [{ t: 'sat', to: 'all', v: 4 }, { t: 'bond', to: 'subject', v: 5, kind: 'wifi_ditingkatkan' }, { t: 'rep', v: 1 }] }],
      },
      {
        label: 'Minta {name} sabar, janji cek ISP',
        outcomes: [{ result: '{name} setuju menunggu seminggu. Kalau meleset, dia nggak segan pindah.', fx: [{ t: 'sat', to: 'subject', v: -3 }, { t: 'promise', days: 7 }] }],
      },
    ],
    ignore: {
      result: '{name} diam-diam sudah tanya-tanya kost lain yang WiFi-nya kencang.',
      fx: [{ t: 'sat', to: 'subject', v: -8 }, { t: 'leave', to: 'subject', reason: 'tidak_betah' }],
    },
  },
  {
    id: 'kasur_kutu_busuk_gatal',
    cat: 'perbaikan',
    weight: 4,
    cooldown: 90,
    world: { roomCleanBelow: 45 },
    subject: { tenant: true, room: { cleanBelow: 50 } },
    boost: [{ tenant: { trait: 'jorok' }, mult: 1.5 }],
    text: '{bu}, badan saya biduran semua gara-gara tidur di kasur {room}. Ada bintik darah di sprei dan kayaknya kutu busuk. Gatalnya nggak ketulungan.',
    choices: [
      {
        label: 'Ganti kasur dan semprot pest control',
        cost: 900_000,
        outcomes: [{ result: 'Kasur lama diangkut, kamar disemprot. Dua hari bau obat, tapi bersih total.', fx: [{ t: 'room', to: 'subject', field: 'condition', v: 14 }, { t: 'room', to: 'subject', field: 'cleanliness', v: 15 }, { t: 'sat', to: 'subject', v: 6 }] }],
      },
      {
        label: 'Jemur kasur sehari penuh dan cuci sprei air panas',
        cost: 30_000,
        outcomes: [
          { w: 2, result: 'Terik matahari bantu banget. Kutu-kutu mati dan gatalnya reda.', fx: [{ t: 'room', to: 'subject', field: 'cleanliness', v: 8 }, { t: 'sat', to: 'subject', v: 2 }] },
          { w: 2, result: 'Hujan turun mendadak, kasur basah lagi dan bau apek. Kutu masih bersembunyi.', fx: [{ t: 'room', to: 'subject', field: 'cleanliness', v: -4 }, { t: 'sat', to: 'subject', v: -5 }, { t: 'chain', id: 'kasur_kutu_busuk_gatal_lanjut', days: 6 }] },
        ],
      },
      {
        label: 'Tidur sementara di kursi ruang tamu, urus nanti',
        outcomes: [{ result: '{name} tidur di sofa lorong dengan wajah muram. Gatalnya agak berkurang tapi rasa dihargainya juga.', fx: [{ t: 'sat', to: 'subject', v: -5 }, { t: 'stress', to: 'subject', v: 4 }, { t: 'chain', id: 'kasur_kutu_busuk_gatal_lanjut', days: 7 }] }],
      },
    ],
    ignore: {
      result: 'Kutu menyebar ke kamar sebelah. Dua penghuni terpaksa dioles salep dan menggerutu.',
      fx: [{ t: 'room', to: 'subject', field: 'cleanliness', v: -10 }, { t: 'sat', to: 'subject', v: -9 }, { t: 'sat', to: 'neighbors', v: -4 }, { t: 'rep', v: -1 }],
    },
  },
  {
    id: 'kasur_kutu_busuk_gatal_lanjut',
    cat: 'perbaikan',
    chain: true,
    weight: 1,
    expire: 3,
    text: '{bu}, kutu busuknya balik. Badan saya merah-merah lagi, bahkan dua teman bilang kamar saya ketularan bau obat. Tolong tegas, {bu}.',
    choices: [
      {
        label: 'Ganti kasur dan fumigasi lengkap sekarang',
        cost: 1_100_000,
        outcomes: [{ result: 'Kali ini tuntas. Kasur dibuang, kamar difumigasi dan ditutup sehari. {name} berterima kasih.', fx: [{ t: 'room', to: 'subject', field: 'condition', v: 14 }, { t: 'room', to: 'subject', field: 'cleanliness', v: 20 }, { t: 'sat', to: 'subject', v: 8 }, { t: 'bond', to: 'subject', v: 5, kind: 'masalah_kutu_tuntas' }] }],
      },
      {
        label: 'Tawarkan pindah kamar dan potong sewa seminggu',
        cost: 150_000,
        outcomes: [{ result: '{name} setuju pindah. Masalah selesai buat dia, tapi kamar lama perlu dibereskan nanti.', fx: [{ t: 'sat', to: 'subject', v: 3 }, { t: 'room', to: 'subject', field: 'cleanliness', v: -6 }] }],
      },
    ],
    ignore: {
      result: '{name} menahan gatal beberapa hari lalu bilang mau cari kost lain yang lebih higienis.',
      fx: [{ t: 'sat', to: 'subject', v: -12 }, { t: 'leave', to: 'subject', reason: 'tidak_betah' }, { t: 'rep', v: -1 }],
    },
  },
  {
    id: 'jendela_pecah_kena_bola',
    cat: 'perbaikan',
    weight: 5,
    cooldown: 60,
    world: { minTenants: 1 },
    subject: { tenant: true, room: { floor: 1 } },
    text: 'Prang! Kaca jendela {room} pecah kena bola anak-anak main di gang. Pecahan sampai ke kasur. Untung saya lagi nggak di kamar, {bu}.',
    choices: [
      {
        label: 'Ganti kaca baru, tukang kaca langganan',
        cost: 350_000,
        outcomes: [{ result: 'Kaca baru dipasang dan dilapisi kaca film. {name} senang kamarnya makin adem.', fx: [{ t: 'room', to: 'subject', field: 'condition', v: 8 }, { t: 'sat', to: 'subject', v: 4 }] }],
      },
      {
        label: 'Tempel plastik dan lakban dulu',
        cost: 30_000,
        outcomes: [{ result: 'Jendela tampak kumuh, nyamuk bebas masuk. {name} tidur pakai selimut tebal.', fx: [{ t: 'room', to: 'subject', field: 'condition', v: -3 }, { t: 'sat', to: 'subject', v: -5 }, { t: 'promise', days: 7 }] }],
      },
      {
        label: 'Tagih ke orang tua anak-anak itu',
        outcomes: [
          { w: 2, result: 'Orang tuanya minta maaf dan ganti separuh biaya sambil bawa gorengan. Tetangga akur lagi.', fx: [{ t: 'money', v: 175_000 }, { t: 'rep', v: 1 }, { t: 'room', to: 'subject', field: 'condition', v: 5 }] },
          { w: 2, result: 'Ibunya malah tersinggung dan gosip di warung soal kost kita yang galak. Anaknya takut main di sekitar sini.', fx: [{ t: 'rep', v: -1 }, { t: 'sat', to: 'subject', v: -2 }] },
        ],
      },
    ],
    ignore: {
      result: 'Kaca dibiarkan pecah dan angin hujan masuk kamar. {name} kesal setengah mati.',
      fx: [{ t: 'room', to: 'subject', field: 'condition', v: -6 }, { t: 'sat', to: 'subject', v: -8 }],
    },
  },
  {
    id: 'plafon_jebol_jatuh',
    cat: 'perbaikan',
    weight: 4,
    cooldown: 90,
    world: { season: 'hujan', roomCondBelow: 50 },
    subject: { tenant: true, room: { condBelow: 50 } },
    boost: [{ world: { roomCondBelow: 35 }, mult: 1.7 }],
    text: 'Bruk! Sebagian plafon {room} ambrol kena air hujan, debunya nyebar! Untung nggak kena kepala. {bu}, ini gawat!',
    choices: [
      {
        label: 'Panggil tukang pasang plafon gipsum baru',
        cost: 1_800_000,
        outcomes: [{ result: 'Plafon diganti total dan dicat putih. Kamar tampak seperti baru, {name} jadi betah.', fx: [{ t: 'room', to: 'subject', field: 'condition', v: 25 }, { t: 'sat', to: 'subject', v: 8 }, { t: 'bond', to: 'subject', v: 5, kind: 'plafon_diperbaiki' }] }],
      },
      {
        label: 'Tambal triplek dan cat ulang',
        cost: 400_000,
        outcomes: [
          { w: 3, result: 'Tambalan triplek cukup rapi dan kuat. Hemat dan beres.', fx: [{ t: 'room', to: 'subject', field: 'condition', v: 10 }, { t: 'sat', to: 'subject', v: 2 }] },
          { w: 1, result: 'Triplek lembap kena rembesan, jebol lagi dua minggu kemudian.', fx: [{ t: 'room', to: 'subject', field: 'condition', v: -6 }, { t: 'sat', to: 'subject', v: -6 }] },
        ],
      },
      {
        label: 'Pindahkan {name} ke kamar kosong dulu',
        outcomes: [{ result: '{name} pindah malam itu. Kamar lamanya dikunci sampai ada dana buat dibenerin.', fx: [{ t: 'sat', to: 'subject', v: 1 }, { t: 'promise', days: 12 }, { t: 'room', to: 'subject', field: 'condition', v: -2 }] }],
      },
    ],
    ignore: {
      result: 'Puing plafon dibiarkan di lantai, {name} menyapu sendiri sambil mengumpat. Kamar makin hancur.',
      fx: [{ t: 'room', to: 'subject', field: 'condition', v: -14 }, { t: 'sat', to: 'subject', v: -10 }, { t: 'rep', v: -1 }],
    },
  },
  {
    id: 'lantai_kamar_mandi_licin_lumut',
    cat: 'perbaikan',
    weight: 6,
    cooldown: 60,
    world: { minTenants: 2 },
    subject: { tenant: true, room: { bathroom: 'dalam' } },
    boost: [{ world: { roomCleanBelow: 50 }, mult: 1.4 }, { tenant: { minAge: 40 }, mult: 1.5 }],
    text: '{bu}, lantai kamar mandi {room} licin parah, berlumut hijau. Tadi saya sempat kepleset, untung tangan masih sempat pegang tembok.',
    choices: [
      {
        label: 'Sikat lumut, pasang keset anti selip',
        cost: 100_000,
        outcomes: [{ result: 'Lantai bersih dan keset karet dipasang. {name} bilang makasih dan nggak khawatir lagi.', fx: [{ t: 'room', to: 'subject', field: 'cleanliness', v: 10 }, { t: 'sat', to: 'subject', v: 4 }] }],
      },
      {
        label: 'Tutup lantai dengan keramik anti selip',
        cost: 750_000,
        outcomes: [{ result: 'Keramik baru dipasang. Tampilan kamar mandi naik kelas, tapi dana terkuras.', fx: [{ t: 'room', to: 'subject', field: 'condition', v: 12 }, { t: 'sat', to: 'subject', v: 6 }, { t: 'rep', v: 1 }] }],
      },
      {
        label: 'Kasih saran saja, minta hati-hati',
        outcomes: [
          { w: 3, result: '{name} ikut hati-hati dan mengepel sendiri tiap hari. Tidak ada yang cedera.', fx: [{ t: 'sat', to: 'subject', v: -2 }] },
          { w: 1, result: '{name} terpeleset dan keseleo. Sakit beberapa hari dan kecewa karena merasa diabaikan.', fx: [{ t: 'sick', to: 'subject', days: 4 }, { t: 'sat', to: 'subject', v: -10 }, { t: 'bond', to: 'subject', v: -6, kind: 'cedera_licin' }, { t: 'rep', v: -1 }] },
        ],
      },
    ],
    ignore: {
      result: 'Kamar mandi tetap licin. {name} mandi sambil pegang dinding, tak enak dilihat.',
      fx: [{ t: 'sat', to: 'subject', v: -6 }, { t: 'stress', to: 'subject', v: 3 }],
    },
  },
  {
    id: 'septic_tank_penuh_meluap',
    cat: 'perbaikan',
    weight: 3,
    cooldown: 150,
    expire: 2,
    world: { minTenants: 3, minDay: 30 },
    from: 'system',
    text: 'Bau menyengat dari halaman belakang, kloset di lantai bawah susah menyiram. Kayaknya septic tank penuh. Tetangga sebelah sudah melirik curiga.',
    choices: [
      {
        label: 'Panggil mobil sedot WC',
        cost: 800_000,
        outcomes: [{ result: 'Truk sedot WC datang pagi. Bau menusuk sebentar, lalu hilang. Tetangga akhirnya tenang.', fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: 6 }, { t: 'sat', to: 'all', v: 3 }, { t: 'rep', v: 1 }, { t: 'chain', id: 'septic_tank_penuh_meluap_lanjut', days: 30 }] }],
      },
      {
        label: 'Tawar-tawar ke jasa sedot keliling gang',
        cost: 500_000,
        outcomes: [
          { w: 2, result: 'Dapat harga miring, kerja bersih. Penghuni terkesan juragannya jago nawar.', fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: 5 }, { t: 'sat', to: 'all', v: 2 }] },
          { w: 2, result: 'Sedotannya setengah-setengah, dua hari kemudian bau lagi. Kamu harus bayar tukang lain.', fx: [{ t: 'money', v: -600_000 }, { t: 'sat', to: 'all', v: -4 }, { t: 'rep', v: -1 }] },
        ],
      },
    ],
    ignore: {
      result: 'Kotoran meluap ke selokan, RT datang menegur. Para penghuni malu dan jijik.',
      fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: -20 }, { t: 'sat', to: 'all', v: -9 }, { t: 'rep', v: -2 }],
    },
  },
  {
    id: 'septic_tank_penuh_meluap_lanjut',
    cat: 'perbaikan',
    chain: true,
    weight: 1,
    expire: 5,
    from: 'system',
    text: 'Tukang sedot WC bilang tangki kost sudah lapuk dan sebaiknya direhab. Kalau terus ditunda bisa bocor ke tanah dan berimbas ke sumur tetangga.',
    choices: [
      {
        label: 'Rehab septic tank sekarang',
        cost: 3_500_000,
        outcomes: [{ result: 'Septic tank baru, lebih besar dan rapat. Masalah bau mereda dan tetangga senang.', fx: [{ t: 'room', to: 'all', field: 'condition', v: 8 }, { t: 'sat', to: 'all', v: 4 }, { t: 'rep', v: 2 }] }],
      },
      {
        label: 'Tunda, minggu depan atau bulan depan lagi',
        outcomes: [
          { w: 3, result: 'Masih aman beberapa waktu, uang kas aman. Tapi masalahnya pasti balik.', fx: [{ t: 'stress', to: 'all', v: 1 }] },
          { w: 1, result: 'Retakan bocor ke selokan, RT datang menegur dan kamu didenda.', fx: [{ t: 'money', v: -700_000 }, { t: 'rep', v: -2 }, { t: 'sat', to: 'all', v: -5 }] },
        ],
      },
    ],
    ignore: {
      result: 'Tangki tak diurus, makin lapuk. Tetangga mulai berbisik soal bau dari kost.',
      fx: [{ t: 'rep', v: -2 }, { t: 'sat', to: 'all', v: -5 }],
    },
  },
  {
    id: 'dispenser_korslet_dapur',
    cat: 'perbaikan',
    weight: 6,
    cooldown: 60,
    world: { minTenants: 2 },
    subject: { tenant: true },
    text: '{bu}, dispenser di dapur bersama nyetrum waktu saya mau ambil air panas! Hampir kejut. Tolong dicek sebelum ada korban, {bu}.',
    choices: [
      {
        label: 'Beli dispenser baru',
        cost: 450_000,
        outcomes: [{ result: 'Dispenser baru dipasang, air panas dingin siap. Anak kost memuji juragannya perhatian.', fx: [{ t: 'sat', to: 'all', v: 3 }, { t: 'bond', to: 'subject', v: 3, kind: 'dispenser_diganti' }] }],
      },
      {
        label: 'Servis di tukang elektronik',
        cost: 120_000,
        outcomes: [
          { w: 3, result: 'Cuma kabel kupas. Dibereskan dan aman lagi.', fx: [{ t: 'sat', to: 'all', v: 1 }] },
          { w: 1, result: 'Ternyata elemennya sudah bocor dan nyetrum lagi minggu depan. Rejeki ketiban musibah.', fx: [{ t: 'money', v: -300_000 }, { t: 'sat', to: 'subject', v: -4 }] },
        ],
      },
      {
        label: 'Cabut saja, pakai air galon dan termos',
        outcomes: [{ result: 'Dispenser dicabut. Anak kost saling sindir soal air panas, tapi aman dari kejutan.', fx: [{ t: 'sat', to: 'all', v: -3 }, { t: 'stress', to: 'subject', v: 2 }] }],
      },
    ],
    ignore: {
      result: 'Tak ada yang berani pegang dispenser, tapi ada yang kena kejut ringan. Ngomel di grup.',
      fx: [{ t: 'sat', to: 'all', v: -5 }, { t: 'rep', v: -1 }],
    },
  },
  {
    id: 'mesin_cuci_mati_ngadat',
    cat: 'perbaikan',
    weight: 6,
    cooldown: 60,
    world: { minTenants: 3 },
    subject: { tenant: true },
    boost: [{ world: { season: 'hujan' }, mult: 1.3 }],
    text: '{bu}, mesin cuci bersama mati tengah bilas, airnya nggak mau keluar, baju saya numpuk basah. Besok harus pakai seragam, {bu}!',
    choices: [
      {
        label: 'Servis mesin cuci ke teknisi',
        cost: 250_000,
        outcomes: [{ result: 'Teknisi ganti pompa buang. Mesin menderu lagi, antrean cucian lancar.', fx: [{ t: 'sat', to: 'all', v: 3 }, { t: 'room', to: 'all', field: 'condition', v: 1 }] }],
      },
      {
        label: 'Beli mesin cuci baru, lebih awet',
        cost: 2_200_000,
        outcomes: [{ result: 'Mesin cuci baru dibongkar, penghuni berbaris mau coba. Penghuni bersorak, kas menjerit.', fx: [{ t: 'sat', to: 'all', v: 6 }, { t: 'rep', v: 1 }, { t: 'bond', to: 'subject', v: 3, kind: 'mesin_cuci_baru' }] }],
      },
      {
        label: 'Saran ke laundry kiloan di gang sementara',
        outcomes: [
          { w: 3, result: 'Laundry kiloan murah, cepat dan wangi. Penghuni oke-oke aja.', fx: [{ t: 'sat', to: 'all', v: -1 }, { t: 'tenantCash', to: 'subject', v: -25_000 }] },
          { w: 2, result: 'Antrean panjang dan ada baju yang tertukar. {name} ngomel di grup.', fx: [{ t: 'sat', to: 'all', v: -5 }, { t: 'sat', to: 'subject', v: -3 }, { t: 'rep', v: -1 }] },
        ],
      },
    ],
    ignore: {
      result: 'Jemuran tak cukup menampung cucian tangan. Banyak yang kesal dan bau apek kecium di lorong.',
      fx: [{ t: 'sat', to: 'all', v: -6 }, { t: 'room', to: 'all', field: 'cleanliness', v: -4 }],
    },
  },
  {
    id: 'colokan_korslet_percik',
    cat: 'perbaikan',
    weight: 5,
    cooldown: 60,
    world: { minTenants: 1 },
    subject: { tenant: true, room: { condBelow: 70 } },
    boost: [{ world: { roomCondBelow: 45 }, mult: 1.6 }],
    text: 'Tadi colokan di {room} berpercik dan bau gosong! Saya langsung cabut semua. Tolong periksa, {bu}, saya takut kebakaran.',
    choices: [
      {
        label: 'Panggil tukang listrik, ganti stop kontak dan kabel',
        cost: 300_000,
        outcomes: [{ result: 'Tukang listrik ganti colokan dan cek instalasi seluruh kamar. {name} sangat lega.', fx: [{ t: 'room', to: 'subject', field: 'condition', v: 10 }, { t: 'sat', to: 'subject', v: 6 }, { t: 'bond', to: 'subject', v: 4, kind: 'listrik_aman' }] }],
      },
      {
        label: 'Ganti steker sendiri pakai kabel roll',
        cost: 40_000,
        outcomes: [
          { w: 2, result: 'Colokan baru bekerja baik. Selamat, juragan jago DIY.', fx: [{ t: 'room', to: 'subject', field: 'condition', v: 3 }, { t: 'sat', to: 'subject', v: 1 }] },
          { w: 2, result: 'Kabelnya kepanasan, MCB lagi-lagi turun. {name} makin takut.', fx: [{ t: 'room', to: 'subject', field: 'condition', v: -4 }, { t: 'sat', to: 'subject', v: -6 }, { t: 'stress', to: 'subject', v: 5 }] },
        ],
      },
    ],
    ignore: {
      result: 'Colokan dibiarkan, {name} pakai colokan di ruang tengah. Bau gosong masih tercium.',
      fx: [{ t: 'room', to: 'subject', field: 'condition', v: -6 }, { t: 'sat', to: 'subject', v: -8 }, { t: 'stress', to: 'subject', v: 5 }],
    },
  },
  {
    id: 'kunci_kamar_hilang_ketinggalan',
    cat: 'perbaikan',
    weight: 7,
    cooldown: 35,
    expire: 1,
    world: { minTenants: 1 },
    subject: { tenant: true },
    boost: [{ tenant: { trait: 'boros' }, mult: 1.2 }],
    text: '{sorry}, {bu}, kunci kamar {room} saya hilang, kayaknya jatuh pas naik ojol. Dompet dan laptop ada di dalam, saya nggak bisa masuk!',
    choices: [
      {
        label: 'Panggil tukang kunci, bongkar paksa',
        cost: 200_000,
        outcomes: [{ result: 'Tukang kunci membuka dan menggantinya. Prosesnya cepat, {name} lega tapi malu.', fx: [{ t: 'sat', to: 'subject', v: 3 }, { t: 'room', to: 'subject', field: 'condition', v: 3 }] }],
      },
      {
        label: 'Pakai kunci cadangan yang disimpan',
        outcomes: [
          { w: 3, result: 'Kunci cadangan ada di laci. {name} sampai membungkuk berterima kasih.', fx: [{ t: 'bond', to: 'subject', v: 4, kind: 'kunci_cadangan' }, { t: 'sat', to: 'subject', v: 2 }] },
          { w: 1, result: 'Kunci cadangan ternyata tertukar. Sudah buang waktu sejam, akhirnya panggil tukang kunci.', fx: [{ t: 'money', v: -200_000 }, { t: 'sat', to: 'subject', v: -3 }] },
        ],
      },
      {
        label: 'Biarkan {name} nunggu sampai ketemu',
        outcomes: [{ result: '{name} menunggu di teras hingga malam dan akhirnya ketemu di jok ojol. Mukanya masam.', fx: [{ t: 'sat', to: 'subject', v: -6 }, { t: 'stress', to: 'subject', v: 6 }] }],
      },
    ],
    ignore: {
      result: '{name} tidur di sofa lorong, laptop terkunci. Besok pagi ngomel tentang pelayanan.',
      fx: [{ t: 'sat', to: 'subject', v: -8 }, { t: 'stress', to: 'subject', v: 5 }],
    },
  },
  {
    id: 'got_meluap_bau_gang',
    cat: 'perbaikan',
    weight: 7,
    cooldown: 50,
    world: { season: 'hujan' },
    boost: [{ world: { roomCleanBelow: 40 }, mult: 1.3 }],
    from: 'system',
    text: 'Got depan kost meluap, airnya hitam dan bau banget. Sampah plastik menyumbat, tetangga mulai saling tuding. Kita yang kena imbas langsung, {bu}.',
    choices: [
      {
        label: 'Bayar petugas kebersihan RT, korek got',
        cost: 250_000,
        outcomes: [{ result: 'Got dikorek dan sampah diangkut. Air mengalir lancar, warga sekitar ikut berterima kasih.', fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: 8 }, { t: 'rep', v: 1 }, { t: 'sat', to: 'all', v: 3 }] }],
      },
      {
        label: 'Ajak penghuni dan tetangga kerja bakti',
        outcomes: [
          { w: 3, result: 'Kerja bakti rame, gorengan dan es teh dibagi. Gang jadi guyub, tetangga baik sama anak kost.', fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: 10 }, { t: 'bond', to: 'all', v: 4, kind: 'kerja_bakti_got' }, { t: 'stress', to: 'all', v: 2 }] },
          { w: 1, result: 'Cuma tiga orang yang datang. Got masih setengah tersumbat dan semua capek mengomel.', fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: 3 }, { t: 'sat', to: 'all', v: -3 }, { t: 'stress', to: 'all', v: 3 }] },
        ],
      },
    ],
    ignore: {
      result: 'Got meluap makin parah masuk ke teras kost. Bau dan nyamuk jadi bahan pergunjingan.',
      fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: -12 }, { t: 'sat', to: 'all', v: -6 }, { t: 'rep', v: -1 }],
    },
  },
  {
    id: 'antena_tv_ruang_tengah_goyang',
    cat: 'perbaikan',
    weight: 5,
    cooldown: 50,
    world: { minTenants: 3 },
    from: 'system',
    text: 'TV di ruang tengah semutan terus, gambarnya pecah. Anak-anak mau nonton bola malam ini. Kayaknya antena atap geser kena angin.',
    choices: [
      {
        label: 'Panggil tukang antena, atur ulang parabola',
        cost: 200_000,
        outcomes: [{ result: 'Tukang antena naik atap dan menyetel arah. Gambar jernih, ruang tengah ramai nonton bareng.', fx: [{ t: 'sat', to: 'all', v: 4 }, { t: 'bond', to: 'all', v: 3, kind: 'nobar' }] }],
      },
      {
        label: 'Suruh yang berani naik atap benerin sendiri',
        cost: 30_000,
        outcomes: [
          { w: 2, result: 'Salah satu penghuni nekat naik atap dan berhasil. Disambut tepuk tangan dan sorakan.', fx: [{ t: 'sat', to: 'all', v: 3 }, { t: 'bond', to: 'all', v: 3, kind: 'naik_atap_bareng' }] },
          { w: 1, result: 'Genteng pecah kena injak dan TV tetap burem. Wkwk tapi sia-sia.', fx: [{ t: 'room', to: 'all', field: 'condition', v: -3 }, { t: 'sat', to: 'all', v: -3 }, { t: 'money', v: -150_000 }] },
        ],
      },
    ],
    ignore: {
      result: 'Nobar batal, anak-anak menggerutu dan pindah nonton di warung kopi.',
      fx: [{ t: 'sat', to: 'all', v: -4 }],
    },
  },
]);
