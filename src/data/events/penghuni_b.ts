import { defineEvents } from '../../engine/events/define';

/**
 * Hubungan antar penghuni dan kebiasaan bersama: gesekan kecil, konflik, gosip,
 * tapi juga momen akrab. Ibu/Bapak Kost bisa jadi penengah, memihak, atau cuek.
 */
export default defineEvents([
  // ---------------------------------------------------------------- dapur & kulkas
  {
    id: 'hubungan_kulkas_makanan_hilang',
    cat: 'penghuni',
    weight: 8,
    cooldown: 35,
    world: { minTenants: 3 },
    subject: { tenant: true, other: true },
    boost: [{ tenant: { trait: 'pemarah' }, mult: 1.4 }],
    text: '{bu}, ayam geprek saya di kulkas bersama raib padahal udah saya tulisin nama. Saya curiga {other}, soalnya kemarin dia mondar-mandir di dapur. Gimana ini, {bu}?',
    choices: [
      {
        label: 'Kumpulkan keduanya, bicara baik-baik dan tengahi',
        outcomes: [
          {
            w: 3,
            result: '{other} ternyata salah ambil wadah yang mirip. Dia minta maaf dan traktir {name} nasi goreng. Selesai.',
            fx: [{ t: 'rift', v: 8 }, { t: 'sat', to: 'subject', v: 3 }, { t: 'bond', to: 'other', v: 3, kind: 'ditegur_dengan_adil' }],
          },
          {
            w: 1,
            result: '{other} ngotot nggak tahu apa-apa dan tersinggung dituduh. Suasana jadi dingin walau sudah ditengahi.',
            fx: [{ t: 'rift', v: -6 }, { t: 'sat', to: 'other', v: -4 }, { t: 'stress', to: 'subject', v: 3 }],
          },
        ],
      },
      {
        label: 'Pasang lemari kecil bergembok di dapur, Rp180.000',
        cost: 180_000,
        outcomes: [
          {
            result: 'Setiap penghuni dapat laci sendiri. Nggak ada yang disalahkan, dan masalah makanan hilang berhenti.',
            fx: [{ t: 'sat', to: 'all', v: 3 }, { t: 'rift', v: 3 }, { t: 'bond', to: 'subject', v: 4, kind: 'solusi_kulkas' }],
          },
        ],
      },
      {
        label: 'Bela {name}, tegur {other} di depan umum',
        outcomes: [
          {
            result: '{other} merah padam dan berjanji nggak ngulang. {name} puas, tapi penghuni lain berbisik soal sikapmu.',
            fx: [{ t: 'rift', v: -10 }, { t: 'sat', to: 'subject', v: 4 }, { t: 'sat', to: 'other', v: -8 }, { t: 'bond', to: 'other', v: -8, kind: 'dipermalukan_di_depan_umum' }],
          },
        ],
      },
    ],
    ignore: {
      result: '{name} diam, tapi makanannya terus hilang. Dia mulai menyindir {other} lewat status WA.',
      fx: [{ t: 'rift', v: -8 }, { t: 'stress', to: 'subject', v: 4 }, { t: 'sat', to: 'subject', v: -4 }],
    },
  },
  {
    id: 'hubungan_utang_antar_penghuni',
    cat: 'penghuni',
    weight: 5,
    cooldown: 60,
    world: { minTenants: 2 },
    subject: { tenant: { maxCash: 400_000 }, other: true },
    text: '{bu}, {sorry}, bukannya mau ngadu... {other} minjem Rp300.000 dari saya sebulan lalu, janjinya seminggu. Sekarang dia pura-pura nggak lihat tiap papasan. Saya jadi nggak enak.',
    choices: [
      {
        label: 'Bantu tagihkan, secara halus ke {other}',
        outcomes: [
          {
            result: '{other} kaget dan buru-buru mengganti sebagian. Dia nggak suka ditagih lewat orang lain, tapi mengaku salah.',
            fx: [{ t: 'tenantCash', to: 'subject', v: 150_000 }, { t: 'rift', v: 2 }, { t: 'sat', to: 'other', v: -3 }, { t: 'chain', id: 'hubungan_utang_ditagih_lagi', days: 7 }],
          },
        ],
      },
      {
        label: 'Talangi dulu Rp300.000 dari kas, tagih {other} nanti',
        cost: 300_000,
        outcomes: [
          {
            result: '{name} lega, utang langsung beres. Soal {other}, urusannya kini langsung ke kamu.',
            fx: [{ t: 'tenantCash', to: 'subject', v: 300_000 }, { t: 'bond', to: 'subject', v: 6, kind: 'utangnya_ditalangi' }, { t: 'rift', v: 6 }],
          },
        ],
      },
      {
        label: 'Bilang, "Urusan utang jangan bawa-bawa kost."',
        outcomes: [
          {
            result: '{name} terdiam kecewa. Hubungan dengan {other} makin kaku, dan dia merasa nggak ada yang membela.',
            fx: [{ t: 'rift', v: -8 }, { t: 'bond', to: 'subject', v: -5, kind: 'utang_tidak_dibantu' }, { t: 'stress', to: 'subject', v: 5 }],
          },
        ],
      },
    ],
    ignore: {
      result: 'Soal utang itu menggantung, dan {name} makin menghindari {other}. Dapur bersama terasa tegang.',
      fx: [{ t: 'rift', v: -7 }, { t: 'stress', to: 'subject', v: 4 }],
    },
  },
  {
    id: 'hubungan_utang_ditagih_lagi',
    cat: 'penghuni',
    chain: true,
    weight: 1,
    text: '{bu}, soal utang tadi... {other} bayar seratus lima puluh ribu aja, sisanya kasih alasan terus. Saya capek ngebahas, {bu}. Tolong bantu.',
    choices: [
      {
        label: 'Panggil {other} dan minta kesepakatan cicilan tertulis',
        outcomes: [
          {
            result: '{other} setuju mencicil Rp50.000 per minggu. Catatan ditempel di papan pengumuman.',
            fx: [{ t: 'tenantCash', to: 'subject', v: 150_000 }, { t: 'rift', v: 6 }, { t: 'bond', to: 'other', v: 3, kind: 'cicilan_disepakati' }],
          },
        ],
      },
      {
        label: 'Bilang ke {name} untuk ikhlaskan saja sisanya',
        outcomes: [
          {
            result: '{name} menghela napas dan bilang "Ya udah deh." Utang selesai di atas kertas, tapi hatinya masih mengganjal.',
            fx: [{ t: 'rift', v: -3 }, { t: 'sat', to: 'subject', v: -5 }, { t: 'bond', to: 'subject', v: -3, kind: 'disuruh_ikhlas' }],
          },
        ],
      },
      {
        label: 'Potong dari deposit {other} lalu serahkan ke {name}',
        outcomes: [
          {
            result: '{name} menerima uangnya dengan lega, sedangkan {other} kecewa karena depositnya dipotong tanpa tanya.',
            fx: [{ t: 'tenantCash', to: 'subject', v: 150_000 }, { t: 'sat', to: 'other', v: -8 }, { t: 'bond', to: 'other', v: -7, kind: 'deposit_dipotong' }, { t: 'rift', v: -5 }],
          },
        ],
      },
    ],
    ignore: {
      result: 'Nggak ada tindak lanjut. {name} berhenti menyapa {other}, dan lorong kost terasa makin sepi.',
      fx: [{ t: 'rift', v: -9 }, { t: 'sat', to: 'subject', v: -4 }],
    },
  },

  // ---------------------------------------------------------------- tuduhan
  {
    id: 'hubungan_tuduhan_uang_hilang',
    cat: 'penghuni',
    weight: 4,
    cooldown: 90,
    world: { minTenants: 3 },
    subject: { tenant: true, neighbor: true },
    boost: [{ world: { maxRep: 50 }, mult: 1.3 }],
    text: '{bu}, uang saya Rp400.000 di laci hilang! Cuma {other} sebelah kamar yang tahu kamar saya nggak dikunci kemarin. Saya mau lapor polisi, {bu}!',
    choices: [
      {
        label: 'Periksa dulu bareng-bareng, tanpa menuduh siapa pun',
        outcomes: [
          {
            w: 2,
            result: 'Uangnya ketemu terselip di buku catatan {name}. Malu berat, dia minta maaf ke {other} dengan membawa kue.',
            fx: [{ t: 'rift', v: 4 }, { t: 'stress', to: 'subject', v: -4 }, { t: 'bond', to: 'other', v: 5, kind: 'tuduhan_dibersihkan' }],
          },
          {
            w: 1,
            result: 'Nggak ketemu apa-apa. {name} tetap curiga dan suasana kost jadi nggak nyaman.',
            fx: [{ t: 'rift', v: -6 }, { t: 'stress', to: 'subject', v: 4 }, { t: 'stress', to: 'other', v: 4 }, { t: 'chain', id: 'hubungan_tuduhan_uang_terungkap', days: 4 }],
          },
        ],
      },
      {
        label: 'Pasang CCTV kecil di lorong, Rp350.000',
        cost: 350_000,
        outcomes: [
          {
            result: 'CCTV memberi rasa aman, tapi sebagian penghuni merasa diawasi dan mulai berbisik.',
            fx: [{ t: 'sat', to: 'subject', v: 5 }, { t: 'sat', to: 'all', v: -2 }, { t: 'rep', v: 1 }],
          },
        ],
      },
      {
        label: 'Percaya {name}, minta {other} mengembalikan',
        outcomes: [
          {
            result: '{other} tersinggung berat dan menolak mentah-mentah. Pertengkaran pecah di depan kamar.',
            fx: [{ t: 'rift', v: -16 }, { t: 'sat', to: 'other', v: -10 }, { t: 'bond', to: 'other', v: -10, kind: 'dituduh_maling' }, { t: 'chain', id: 'hubungan_tuduhan_uang_terungkap', days: 3 }],
          },
        ],
      },
    ],
    ignore: {
      result: '{name} sebarkan kecurigaannya lewat grup, dan nama {other} jadi bahan omongan satu kost.',
      fx: [{ t: 'rift', v: -12 }, { t: 'sat', to: 'other', v: -8 }, { t: 'rep', v: -1 }],
    },
  },
  {
    id: 'hubungan_tuduhan_uang_terungkap',
    cat: 'penghuni',
    chain: true,
    weight: 1,
    text: '{bu}, soal uang yang hilang... kemarin saya nemu uangnya di saku celana lama. Maaf banget saya udah nuduh {other}. Gimana cara minta maaf yang bener?',
    choices: [
      {
        label: 'Temani {name} minta maaf langsung ke {other}',
        outcomes: [
          {
            result: '{other} tadinya masih merengut, lalu luluh setelah {name} menunduk dalam-dalam. Mereka akhirnya salaman.',
            fx: [{ t: 'rift', v: 12 }, { t: 'bond', to: 'other', v: 5, kind: 'dimintai_maaf' }, { t: 'bond', to: 'subject', v: 5, kind: 'didampingi_minta_maaf' }],
          },
        ],
      },
      {
        label: 'Umumkan di grup kost agar nama baik {other} pulih',
        outcomes: [
          {
            result: 'Nama {other} bersih, tapi {name} malu setengah mati karena diumumkan terang-terangan.',
            fx: [{ t: 'rift', v: 5 }, { t: 'sat', to: 'other', v: 5 }, { t: 'sat', to: 'subject', v: -6 }, { t: 'bond', to: 'subject', v: -4, kind: 'dipermalukan_di_grup' }],
          },
        ],
      },
      {
        label: 'Biarkan mereka selesaikan sendiri',
        outcomes: [
          {
            result: 'Mereka saling cuek beberapa minggu. Nggak ada yang mau mulai duluan.',
            fx: [{ t: 'rift', v: -2 }, { t: 'stress', to: 'all', v: 2 }],
          },
        ],
      },
    ],
    ignore: {
      result: 'Permintaan maaf itu nggak pernah sampai. Hubungan {name} dan {other} membeku.',
      fx: [{ t: 'rift', v: -8 }, { t: 'sat', to: 'other', v: -4 }],
    },
  },

  // ---------------------------------------------------------------- fasilitas bersama
  {
    id: 'hubungan_rebutan_kamar_mandi_pagi',
    cat: 'penghuni',
    weight: 9,
    cooldown: 30,
    world: { minTenants: 3, minSharedBathroom: 2 },
    subject: { tenant: true, neighbor: true, room: { bathroom: 'luar' }, otherRoom: { bathroom: 'luar' } },
    text: '{bu}, saya hampir telat kerja gara-gara {other} mandi hampir setengah jam! Gedor pintu nggak digubris. Besok kayak begini lagi, saya bisa kena omel bos.',
    choices: [
      {
        label: 'Bikin jadwal mandi pagi yang ditempel di pintu',
        outcomes: [
          {
            result: 'Jadwal tertempel dan semua kebagian waktu. Awalnya banyak protes, tapi seminggu kemudian orang-orang terbiasa.',
            fx: [{ t: 'sat', to: 'all', v: 3 }, { t: 'rift', v: 6 }, { t: 'bond', to: 'subject', v: 3, kind: 'jadwal_adil' }],
          },
        ],
      },
      {
        label: 'Beli pemanas air dan rak, Rp300.000',
        cost: 300_000,
        outcomes: [
          {
            result: 'Rak dan lampu baru membuat kamar mandi lebih tertib, dan mandi jadi lebih cepat dari sebelumnya.',
            fx: [{ t: 'sat', to: 'all', v: 4 }, { t: 'rift', v: 3 }, { t: 'room', to: 'all', field: 'condition', v: 3 }],
          },
        ],
      },
      {
        label: 'Tegur {other} langsung supaya lebih cepat',
        outcomes: [
          {
            result: '{other} cemberut dan bilang nggak tahu ada yang antre. Mulai besok dia mandi tengah malam.',
            fx: [{ t: 'rift', v: -5 }, { t: 'sat', to: 'other', v: -4 }, { t: 'sat', to: 'subject', v: 2 }],
          },
        ],
      },
    ],
    ignore: {
      result: '{name} dan {other} sempat adu mulut di depan pintu kamar mandi sebelum subuh.',
      fx: [{ t: 'rift', v: -8 }, { t: 'stress', to: 'subject', v: 4 }, { t: 'stress', to: 'other', v: 4 }],
    },
  },
  {
    id: 'hubungan_rebutan_colokan_charger',
    cat: 'penghuni',
    weight: 7,
    cooldown: 30,
    world: { minTenants: 3 },
    subject: { tenant: { occupation: ['mahasiswa', 'freelancer', 'ojol'] }, other: true },
    text: '{bu}, colokan di ruang tengah satu-satunya, dan {other} selalu pakai buat ngecas laptop berjam-jam. HP saya tinggal tiga persen dan saya lagi nunggu order!',
    choices: [
      {
        label: 'Beli stop kontak panjang buat ruang tengah',
        cost: 85_000,
        outcomes: [
          {
            result: 'Stop kontak panjang bikin semua kebagian. {name} berterima kasih, {other} juga lega.',
            fx: [{ t: 'sat', to: 'all', v: 3 }, { t: 'rift', v: 5 }],
          },
        ],
      },
      {
        label: 'Atur giliran pemakaian, maksimal satu jam',
        outcomes: [
          {
            result: 'Aturan baru bikin tertib, walau {other} menggerutu karena merasa dibatasi.',
            fx: [{ t: 'sat', to: 'subject', v: 3 }, { t: 'sat', to: 'other', v: -3 }, { t: 'rift', v: 2 }],
          },
        ],
      },
      {
        label: 'Bilang, "Saling ngertiin aja, jangan dipermasalahkan."',
        outcomes: [
          {
            result: '{name} mendengus. Besoknya dia cabut kabel {other} saat nggak ada yang lihat.',
            fx: [{ t: 'rift', v: -7 }, { t: 'stress', to: 'subject', v: 3 }, { t: 'sat', to: 'other', v: -3 }],
          },
        ],
      },
    ],
    ignore: {
      result: '{name} akhirnya ngecas di warung seberang, sambil gerutu soal {other} dan kostan yang kurang colokan.',
      fx: [{ t: 'sat', to: 'subject', v: -4 }, { t: 'rift', v: -4 }],
    },
  },
  {
    id: 'hubungan_sandal_hilang_tertukar',
    cat: 'penghuni',
    weight: 7,
    cooldown: 35,
    world: { minTenants: 3 },
    subject: { tenant: true, other: true },
    text: '{bu}, sandal jepit saya yang warna biru ilang dari depan kamar! Ternyata dipakai {other}, katanya ketuker. Tapi ini udah tiga kali lho, {bu}...',
    choices: [
      {
        label: 'Beli rak sepatu dan label nama, Rp120.000',
        cost: 120_000,
        outcomes: [
          {
            result: 'Rak ditempel nama masing-masing. Sandal berhenti tertukar dan lorong jadi lebih rapi.',
            fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: 8 }, { t: 'sat', to: 'all', v: 2 }, { t: 'rift', v: 4 }],
          },
        ],
      },
      {
        label: 'Suruh {other} ganti sandalnya',
        outcomes: [
          {
            result: '{other} ganti dengan sandal baru yang murah. {name} nggak puas, tapi urusan selesai.',
            fx: [{ t: 'tenantCash', to: 'other', v: -35_000 }, { t: 'sat', to: 'other', v: -3 }, { t: 'rift', v: -2 }],
          },
        ],
      },
      {
        label: 'Ketawain aja, anggap lelucon kost',
        outcomes: [
          {
            result: 'Ledekan soal sandal jadi lelucon harian. {other} awalnya malu, tapi akhirnya ikut tertawa.',
            fx: [{ t: 'rift', v: 3 }, { t: 'sat', to: 'all', v: 2 }, { t: 'bond', to: 'all', v: 2, kind: 'lelucon_kost' }],
          },
        ],
      },
    ],
    ignore: {
      result: '{name} terpaksa keluar kamar nyeker tiap pagi dan melemparkan sindiran ke {other}. Tidak ada yang berubah.',
      fx: [{ t: 'rift', v: -5 }, { t: 'sat', to: 'subject', v: -3 }],
    },
  },
  {
    id: 'hubungan_rebutan_mesin_cuci_jemuran',
    cat: 'penghuni',
    weight: 7,
    cooldown: 35,
    world: { minTenants: 3 },
    subject: { tenant: true, other: true },
    boost: [{ world: { season: 'hujan' }, mult: 1.8 }],
    text: '{bu}, jemuran di atap penuh sama baju {other} dari tiga hari lalu dan belum diangkat. Hujan lagi, baju saya nggak bisa dijemur sama sekali. Mesin cuci juga dipakai terus!',
    choices: [
      {
        label: 'Atur jadwal mesin cuci dan jemuran per kamar',
        outcomes: [
          {
            result: 'Jadwal disepakati bersama. Awalnya ribut kecil, lalu semuanya tenang dan jemuran jadi tertata.',
            fx: [{ t: 'sat', to: 'all', v: 3 }, { t: 'rift', v: 5 }, { t: 'room', to: 'all', field: 'cleanliness', v: 5 }],
          },
        ],
      },
      {
        label: 'Beli tali jemuran dan tenda atap, Rp400.000',
        cost: 400_000,
        outcomes: [
          {
            result: 'Atap jemuran baru bikin baju kering walau hujan. Semua orang senang dan kost jadi lebih bersih.',
            fx: [{ t: 'sat', to: 'all', v: 5 }, { t: 'room', to: 'all', field: 'condition', v: 4 }, { t: 'rift', v: 4 }],
          },
        ],
      },
      {
        label: 'Singkirkan jemuran {other}, taruh di keranjang di depan kamarnya',
        outcomes: [
          {
            result: '{other} kaget baju basahnya dipindah sembarangan. Dia marah dan menuntut ganti rugi.',
            fx: [{ t: 'rift', v: -9 }, { t: 'sat', to: 'other', v: -7 }, { t: 'bond', to: 'other', v: -6, kind: 'jemuran_disingkirkan' }, { t: 'sat', to: 'subject', v: 2 }],
          },
        ],
      },
    ],
    ignore: {
      result: '{name} cuci ulang bajunya yang bau apek, dan makin kesal ke {other}.',
      fx: [{ t: 'rift', v: -6 }, { t: 'stress', to: 'subject', v: 4 }],
    },
  },
  {
    id: 'hubungan_galon_patungan',
    cat: 'penghuni',
    weight: 7,
    cooldown: 40,
    world: { minTenants: 3 },
    subject: { tenant: true, other: true },
    boost: [{ tenant: { trait: 'hemat' }, mult: 1.3 }],
    text: '{bu}, galon habis lagi dan patungan minggu ini belum lengkap. {other} nggak ikut iuran tapi tetap minum. Saya hitungnya mulai nggak adil, {bu}.',
    choices: [
      {
        label: 'Kost yang tanggung galon seminggu ini',
        cost: 80_000,
        outcomes: [
          {
            result: 'Galon baru terpasang dan semua lega. Setelah itu {other} lebih rajin ikut iuran karena nggak enak.',
            fx: [{ t: 'sat', to: 'all', v: 3 }, { t: 'rift', v: 4 }, { t: 'bond', to: 'all', v: 2, kind: 'galon_dari_kost' }],
          },
        ],
      },
      {
        label: 'Tegaskan, siapa nggak iuran nggak boleh minum',
        outcomes: [
          {
            result: '{other} malu tapi mulai ikut iuran. Sayangnya, kepercayaan antar penghuni sedikit berkurang.',
            fx: [{ t: 'rift', v: -4 }, { t: 'sat', to: 'other', v: -5 }, { t: 'sat', to: 'subject', v: 3 }],
          },
        ],
      },
      {
        label: 'Sediakan kotak iuran sukarela di dekat dispenser',
        outcomes: [
          {
            w: 2,
            result: 'Kotak iuran terisi dengan lumayan. Rasa tanggung jawab muncul tanpa harus saling tuduh.',
            fx: [{ t: 'rift', v: 4 }, { t: 'sat', to: 'all', v: 2 }, { t: 'money', v: 40_000 }],
          },
          {
            w: 1,
            result: 'Kotak itu nyaris kosong tiga hari, dan {name} masih jengkel sama {other}.',
            fx: [{ t: 'rift', v: -3 }, { t: 'stress', to: 'subject', v: 2 }],
          },
        ],
      },
    ],
    ignore: {
      result: 'Galon kosong sampai besok. Penghuni saling tuding siapa yang harus beli duluan.',
      fx: [{ t: 'rift', v: -5 }, { t: 'sat', to: 'all', v: -3 }],
    },
  },

  // ---------------------------------------------------------------- kebisingan & tamu
  {
    id: 'hubungan_pacar_menginap',
    cat: 'penghuni',
    weight: 6,
    cooldown: 40,
    world: { minTenants: 3 },
    subject: { tenant: { habit: 'bawa_tamu' }, neighbor: true },
    boost: [{ tenant: { maxAge: 27 }, mult: 1.3 }],
    text: '{bu}, {sorry}, pacar {other} nginep di kamarnya sampai pagi, dan dia berisik banget. {bu} kan tahu aturan kost nggak boleh nginep lawan jenis. Kok dibiarin?',
    choices: [
      {
        label: 'Tegur {other} dan ingatkan aturan kost',
        outcomes: [
          {
            result: '{other} menunduk dan minta maaf. Pacarnya nggak nginep lagi, walau {other} jelas tersinggung.',
            fx: [{ t: 'sat', to: 'other', v: -6 }, { t: 'sat', to: 'subject', v: 4 }, { t: 'bond', to: 'other', v: -4, kind: 'ditegur_soal_tamu' }, { t: 'rep', v: 1 }],
          },
        ],
      },
      {
        label: 'Beri kelonggaran sekali ini, asal tenang',
        outcomes: [
          {
            w: 2,
            result: '{other} berterima kasih dan malam berikutnya benar-benar tenang. Yang mengadu masih sedikit sebal.',
            fx: [{ t: 'bond', to: 'other', v: 4, kind: 'dikasih_kelonggaran' }, { t: 'sat', to: 'subject', v: -3 }, { t: 'rift', v: -3 }],
          },
          {
            w: 1,
            result: 'Besoknya pacar {other} datang lagi dan suaranya terdengar sampai ke lorong. Keluhan makin banyak.',
            fx: [{ t: 'sat', to: 'neighbors', v: -6 }, { t: 'rep', v: -1 }, { t: 'rift', v: -6 }],
          },
        ],
      },
      {
        label: 'Terapkan jam kunjungan: tamu pulang jam 10 malam',
        outcomes: [
          {
            result: 'Aturan baru diumumkan ke semua. Tertib, walau beberapa penghuni mengeluh soal kebebasan.',
            fx: [{ t: 'sat', to: 'all', v: -2 }, { t: 'rep', v: 1 }, { t: 'rift', v: 3 }],
          },
        ],
      },
    ],
    ignore: {
      result: '{name} menyindir {other} lewat status WA yang segera viral di grup kost.',
      fx: [{ t: 'rift', v: -9 }, { t: 'stress', to: 'subject', v: 3 }, { t: 'sat', to: 'other', v: -3 }],
    },
  },
  {
    id: 'hubungan_pulang_mabuk_larut_malam',
    cat: 'penghuni',
    weight: 5,
    cooldown: 50,
    world: { minTenants: 3 },
    subject: { tenant: { noTrait: 'religius' }, neighbor: true },
    boost: [{ tenant: { trait: 'nokturnal' }, mult: 1.4 }],
    text: '{bu}, tadi jam 2 malam {other} pulang mabuk, nabrak pot dan nyanyi di lorong. Saya kebangun dan takut. Ini bukan sekali dua kali, lho.',
    choices: [
      {
        label: 'Tegur keras {other} besok pagi, tegaskan aturan',
        outcomes: [
          {
            result: '{other} kelihatan malu dan berjanji berhenti. Tapi nada tegasmu bikin dia agak menjaga jarak.',
            fx: [{ t: 'sat', to: 'neighbors', v: 4 }, { t: 'sat', to: 'other', v: -6 }, { t: 'bond', to: 'other', v: -5, kind: 'ditegur_mabuk' }],
          },
        ],
      },
      {
        label: 'Ngobrol baik-baik, tanyakan ada masalah apa',
        outcomes: [
          {
            w: 2,
            result: '{other} ternyata lagi tertekan soal kerjaan. Dia berterima kasih sudah didengarkan dan janji mengurangi.',
            fx: [{ t: 'stress', to: 'other', v: -6 }, { t: 'bond', to: 'other', v: 8, kind: 'didengarkan_saat_terpuruk' }, { t: 'sat', to: 'neighbors', v: 1 }],
          },
          {
            w: 1,
            result: '{other} mengangguk, tapi dua hari kemudian pulang mabuk lagi. Tetangga makin hilang kesabaran.',
            fx: [{ t: 'sat', to: 'neighbors', v: -6 }, { t: 'rep', v: -1 }, { t: 'bond', to: 'other', v: 1, kind: 'dimaklumi_berulang' }],
          },
        ],
      },
      {
        label: 'Beri surat peringatan terakhir',
        outcomes: [
          {
            result: 'Surat resmi tertulis. {other} tersinggung tapi tertib selama berminggu-minggu karena takut diusir.',
            fx: [{ t: 'sat', to: 'other', v: -8 }, { t: 'sat', to: 'neighbors', v: 5 }, { t: 'bond', to: 'other', v: -7, kind: 'diberi_surat_peringatan' }, { t: 'rep', v: 1 }],
          },
        ],
      },
    ],
    ignore: {
      result: '{other} terus-terusan pulang dalam keadaan teler. {name} kurang tidur dan mulai pasang wajah masam setiap bertemu.',
      fx: [{ t: 'sat', to: 'neighbors', v: -6 }, { t: 'stress', to: 'subject', v: 5 }, { t: 'rep', v: -1 }],
    },
  },
  {
    id: 'hubungan_main_game_teriak_malam',
    cat: 'penghuni',
    weight: 6,
    cooldown: 35,
    world: { minTenants: 3 },
    subject: { tenant: true, neighbor: true },
    text: '{bu}, {other} mabar game sampai jam 1 malam, teriak-teriak "push rank!" nggak ada habisnya. Dinding tipis banget, saya besok ujian. Tolong, {bu}.',
    choices: [
      {
        label: 'Tegur {other}, minta pakai headset',
        outcomes: [
          {
            w: 2,
            result: '{other} minta maaf dan memakai headset. Malam jadi tenang, {name} bisa tidur.',
            fx: [{ t: 'sat', to: 'subject', v: 5 }, { t: 'rift', v: 4 }, { t: 'bond', to: 'other', v: 2, kind: 'ditegur_dengan_baik' }],
          },
          {
            w: 1,
            result: '{other} pakai headset, tapi suaranya masih keras karena terlalu semangat. Setengah masalah selesai.',
            fx: [{ t: 'sat', to: 'subject', v: 1 }, { t: 'rift', v: -2 }],
          },
        ],
      },
      {
        label: 'Beli peredam busa dinding, Rp150.000',
        cost: 150_000,
        outcomes: [
          {
            result: 'Peredam suara terpasang. Teriakan {other} jadi gumaman, dan {name} lega.',
            fx: [{ t: 'sat', to: 'subject', v: 5 }, { t: 'room', to: 'subject', field: 'condition', v: 4 }, { t: 'rift', v: 3 }],
          },
        ],
      },
      {
        label: 'Bela {other}, bilang masih jam wajar',
        outcomes: [
          {
            result: '{other} senang dibela, tapi {name} merasa nggak dihargai dan mulai mengeluh ke penghuni lain.',
            fx: [{ t: 'bond', to: 'other', v: 5, kind: 'dibela_soal_game' }, { t: 'sat', to: 'subject', v: -8 }, { t: 'rift', v: -6 }],
          },
        ],
      },
    ],
    ignore: {
      result: '{name} menggedor tembok kamar {other} jam 2 pagi dan adu mulut lewat dinding.',
      fx: [{ t: 'rift', v: -10 }, { t: 'stress', to: 'subject', v: 6 }, { t: 'sat', to: 'neighbors', v: -4 }],
    },
  },
  {
    id: 'hubungan_gitar_malam_hari',
    cat: 'penghuni',
    weight: 6,
    cooldown: 40,
    world: { minTenants: 3 },
    subject: { tenant: true, neighbor: true },
    boost: [{ world: { weekend: true }, mult: 1.3 }],
    text: '{bu}, {other} main gitar tiap malam sampai larut. Lagunya sih enak, tapi saya baru pulang lembur dan butuh tidur. Boleh ditegur, {bu}?',
    choices: [
      {
        label: 'Minta {other} main di ruang tengah sebelum jam 9',
        outcomes: [
          {
            result: 'Ruang tengah malah jadi panggung kecil. Beberapa penghuni ikut nyanyi, dan {name} tersenyum tipis.',
            fx: [{ t: 'rift', v: 6 }, { t: 'bond', to: 'all', v: 3, kind: 'malam_musik_bersama' }, { t: 'sat', to: 'subject', v: 2 }],
          },
        ],
      },
      {
        label: 'Beri batas jam 10 malam, mainnya diredam',
        outcomes: [
          {
            result: '{other} paham tapi agak kecewa karena kebebasannya dipangkas. Malam kembali tenang.',
            fx: [{ t: 'sat', to: 'other', v: -4 }, { t: 'sat', to: 'subject', v: 4 }, { t: 'rift', v: 1 }],
          },
        ],
      },
      {
        label: 'Biarkan, ini bagian dari warna kost',
        outcomes: [
          {
            result: '{other} makin lega dan bangga. Tapi {name} makin mengeluh, dan wajahnya kusut karena kurang tidur.',
            fx: [{ t: 'sat', to: 'other', v: 4 }, { t: 'sat', to: 'subject', v: -7 }, { t: 'stress', to: 'subject', v: 5 }, { t: 'rift', v: -7 }],
          },
        ],
      },
    ],
    ignore: {
      result: '{name} mulai pakai earphone sambil menghela napas. Bisik-bisik soal {other} makin sering terdengar.',
      fx: [{ t: 'rift', v: -6 }, { t: 'stress', to: 'subject', v: 4 }],
    },
  },

  // ---------------------------------------------------------------- gosip dan hubungan
  {
    id: 'hubungan_gosip_menyebar',
    cat: 'penghuni',
    weight: 6,
    cooldown: 45,
    world: { minTenants: 3 },
    subject: { tenant: true, other: { trait: 'tukang_ghibah' } },
    text: '{bu}, {other} nyebarin gosip kalau saya sering bawa pulang barang entah dari mana. Padahal itu paket belanjaan saya sendiri. Sekarang semua orang ngelihatin saya aneh, {bu}.',
    choices: [
      {
        label: 'Kumpulkan semua, klarifikasi dan minta {other} meminta maaf',
        outcomes: [
          {
            w: 2,
            result: 'Semua jelas, dan {other} terpaksa minta maaf. Walau malu, dia mengangguk dan lebih berhati-hati.',
            fx: [{ t: 'rift', v: 5 }, { t: 'sat', to: 'subject', v: 5 }, { t: 'sat', to: 'other', v: -5 }, { t: 'bond', to: 'subject', v: 6, kind: 'nama_baik_dipulihkan' }],
          },
          {
            w: 1,
            result: '{other} membela diri dan balik menuding. Pertemuan jadi riuh dan dua kubu terbentuk.',
            fx: [{ t: 'rift', v: -12 }, { t: 'flag', key: 'kost_tegang', days: 7 }],
          },
        ],
      },
      {
        label: 'Bicara empat mata ke {other}, tanpa menyalahkan',
        outcomes: [
          {
            result: '{other} mengaku kebablasan dan janji berhenti. Gosipnya perlahan mereda, tapi nggak sepenuhnya hilang.',
            fx: [{ t: 'rift', v: 3 }, { t: 'bond', to: 'other', v: 3, kind: 'dinasihati_baik' }, { t: 'sat', to: 'subject', v: 2 }, { t: 'chain', id: 'hubungan_gosip_klarifikasi', days: 6 }],
          },
        ],
      },
      {
        label: 'Anggap angin lalu, gosip nanti hilang sendiri',
        outcomes: [
          {
            result: 'Gosip tidak mereda. Penghuni makin canggung dan {name} makin tertekan.',
            fx: [{ t: 'rift', v: -9 }, { t: 'stress', to: 'subject', v: 7 }, { t: 'sat', to: 'subject', v: -6 }, { t: 'bond', to: 'subject', v: -5, kind: 'gosip_dibiarkan' }],
          },
        ],
      },
    ],
    ignore: {
      result: 'Gosip makin meluas. {name} berhenti makan di ruang bersama, dan hubungan antar penghuni merenggang.',
      fx: [{ t: 'rift', v: -12 }, { t: 'sat', to: 'all', v: -3 }, { t: 'flag', key: 'kost_tegang', days: 5 }],
    },
  },
  {
    id: 'hubungan_gosip_klarifikasi',
    cat: 'penghuni',
    chain: true,
    weight: 1,
    text: '{bu}, {other} masih sesekali nyinyir di belakang saya walau udah janji. Atau saya yang terlalu sensitif ya? Soalnya kemarin ada yang lirik-lirik pas lewat.',
    choices: [
      {
        label: 'Adakan makan malam bersama biar cair suasananya',
        cost: 100_000,
        outcomes: [
          {
            result: 'Makan malam jadi ajang bersih-bersih salah paham. {name} dan {other} akhirnya bisa ketawa bareng.',
            fx: [{ t: 'rift', v: 10 }, { t: 'bond', to: 'all', v: 3, kind: 'makan_malam_perdamaian' }, { t: 'flag', key: 'kost_akrab', days: 7 }],
          },
        ],
      },
      {
        label: 'Bilang ke {name} untuk cuek dan fokus ke hal lain',
        outcomes: [
          {
            result: '{name} mengangguk, tapi masih merasa dicueki. Lama-lama dia memang nggak peduli lagi.',
            fx: [{ t: 'rift', v: -2 }, { t: 'stress', to: 'subject', v: 2 }, { t: 'bond', to: 'subject', v: -1, kind: 'disuruh_cuek' }],
          },
        ],
      },
    ],
    ignore: {
      result: 'Nggak ada tindak lanjut, dan {name} makin menjauh dari penghuni lain, dari pada ribut.',
      fx: [{ t: 'rift', v: -5 }, { t: 'sat', to: 'subject', v: -4 }],
    },
  },
  {
    id: 'hubungan_dua_penghuni_jadian',
    cat: 'penghuni',
    weight: 3,
    cooldown: 120,
    world: { minTenants: 3 },
    subject: { tenant: { maxAge: 32 }, other: { maxAge: 32 } },
    text: '{bu}, mau ngabarin... saya sama {other} sekarang jadian! Maaf ya kalau jadi sering ngobrol di teras. Kami janji nggak ganggu penghuni lain, kok.',
    choices: [
      {
        label: 'Selamat, tapi ingatkan batas kamar masing-masing',
        outcomes: [
          {
            result: 'Mereka berdua cengengesan, malu-malu. Beberapa penghuni menggoda mereka tiap hari.',
            fx: [{ t: 'rift', v: 15 }, { t: 'sat', to: 'subject', v: 5 }, { t: 'sat', to: 'other', v: 5 }, { t: 'bond', to: 'subject', v: 4, kind: 'direstui_jadian' }, { t: 'chain', id: 'hubungan_jadian_ketahuan_putus', days: 20 }],
          },
        ],
      },
      {
        label: 'Boleh, tapi larang menginap dan bikin aturan jelas',
        outcomes: [
          {
            result: 'Mereka agak kecewa tapi manut. Hubungan mereka tetap berjalan baik.',
            fx: [{ t: 'rift', v: 8 }, { t: 'sat', to: 'subject', v: 1 }, { t: 'bond', to: 'subject', v: 1, kind: 'aturan_jadian' }, { t: 'rep', v: 1 }],
          },
        ],
      },
      {
        label: 'Bilang kamu khawatir kalau mereka putus, kost jadi tegang',
        outcomes: [
          {
            result: '{name} tersinggung sedikit. "Doain kami awet aja, {bu}," katanya sambil menggandeng {other}.',
            fx: [{ t: 'rift', v: 4 }, { t: 'sat', to: 'subject', v: -3 }, { t: 'sat', to: 'other', v: -3 }],
          },
        ],
      },
    ],
    ignore: {
      result: 'Mereka jalan terus tanpa restu atau teguran. Penghuni lain mulai bergumam soal pasangan baru itu.',
      fx: [{ t: 'rift', v: 8 }, { t: 'sat', to: 'all', v: -1 }],
    },
  },
  {
    id: 'hubungan_jadian_ketahuan_putus',
    cat: 'penghuni',
    chain: true,
    weight: 1,
    text: '{bu}... saya sama {other} putus. Kami masih satu kost, dan itu canggung banget. Saya nggak sanggup berpapasan tiap hari. Gimana ya, {bu}?',
    choices: [
      {
        label: 'Pindahkan salah satu ke kamar yang berjauhan',
        outcomes: [
          {
            result: '{name} setuju pindah ke ujung lorong. Jarak membantu, dan suasana jadi lebih tenang.',
            fx: [{ t: 'rift', v: 5 }, { t: 'stress', to: 'subject', v: -6 }, { t: 'stress', to: 'other', v: -4 }, { t: 'bond', to: 'subject', v: 5, kind: 'dibantu_saat_putus' }],
          },
        ],
      },
      {
        label: 'Bilang untuk bersikap dewasa dan profesional',
        outcomes: [
          {
            result: 'Mereka berusaha saling cuek. Kost jadi agak sunyi dan canggung.',
            fx: [{ t: 'rift', v: -8 }, { t: 'stress', to: 'subject', v: 4 }, { t: 'stress', to: 'other', v: 4 }, { t: 'flag', key: 'kost_tegang', days: 7 }],
          },
        ],
      },
      {
        label: 'Ajak mereka ngobrol bertiga supaya tetap berteman',
        outcomes: [
          {
            w: 2,
            result: 'Obrolan jujur melegakan. Mereka sepakat tetap berteman meski masih canggung.',
            fx: [{ t: 'rift', v: 9 }, { t: 'bond', to: 'subject', v: 6, kind: 'ditengahi_putus' }, { t: 'bond', to: 'other', v: 6, kind: 'ditengahi_putus' }],
          },
          {
            w: 1,
            result: 'Obrolan berujung adu argumen, dan salah satu menangis. Kamu jadi merasa serba salah.',
            fx: [{ t: 'rift', v: -10 }, { t: 'stress', to: 'subject', v: 5 }, { t: 'stress', to: 'other', v: 5 }],
          },
        ],
      },
    ],
    ignore: {
      result: 'Keduanya menjaga jarak dan sama-sama diam. Lorong kost terasa kaku setiap sore.',
      fx: [{ t: 'rift', v: -8 }, { t: 'sat', to: 'all', v: -2 }],
    },
  },
  {
    id: 'hubungan_berantem_hebat_dua_penghuni',
    cat: 'penghuni',
    weight: 4,
    cooldown: 70,
    world: { minTenants: 3 },
    subject: { tenant: { trait: 'pemarah' }, other: true },
    boost: [{ world: { flag: 'kost_tegang' }, mult: 2 }],
    from: 'other',
    text: '{bu}!! {name} sama saya tadi ribut besar gara-gara kebisingan dan sampah. Dia mendorong saya, {bu}! Saya nggak mau tinggal bareng orang kayak gitu!',
    choices: [
      {
        label: 'Pisahkan mereka, dengarkan masing-masing',
        outcomes: [
          {
            w: 2,
            result: 'Kalian dengarkan dua sisi cerita. Keduanya diminta saling minta maaf dan keadaan mereda.',
            fx: [{ t: 'rift', v: 8 }, { t: 'stress', to: 'subject', v: -4 }, { t: 'stress', to: 'other', v: -4 }, { t: 'chain', id: 'hubungan_berantem_hebat_damai', days: 5 }],
          },
          {
            w: 1,
            result: 'Setelah didengar, {name} dan {other} masih menyimpan dendam. Mereka menjaga jarak keras-keras.',
            fx: [{ t: 'rift', v: -8 }, { t: 'stress', to: 'subject', v: 3 }, { t: 'chain', id: 'hubungan_berantem_hebat_damai', days: 5 }],
          },
        ],
      },
      {
        label: 'Pihak {name} bersalah, beri peringatan keras',
        outcomes: [
          {
            result: '{name} marah dan merasa dituduh sepihak. {other} merasa menang, tapi suasana kost tambah muram.',
            fx: [{ t: 'rift', v: -14 }, { t: 'sat', to: 'subject', v: -10 }, { t: 'bond', to: 'subject', v: -9, kind: 'disalahkan_sepihak' }, { t: 'sat', to: 'other', v: 3 }, { t: 'flag', key: 'kost_tegang', days: 6 }],
          },
        ],
      },
      {
        label: 'Bela {other}, bilang {name} sudah keterlaluan',
        outcomes: [
          {
            result: '{name} marah dan mengancam pindah. {other} lega, tapi penghuni lain jadi hati-hati padamu.',
            fx: [{ t: 'rift', v: -10 }, { t: 'sat', to: 'subject', v: -9 }, { t: 'bond', to: 'other', v: 8, kind: 'dibela_saat_berantem' }, { t: 'bond', to: 'subject', v: -8, kind: 'tidak_dibela' }],
          },
        ],
      },
      {
        label: 'Beri keduanya waktu dingin, jangan campur tangan dulu',
        outcomes: [
          {
            result: 'Keduanya dingin dan saling cuek. Nggak ada pukul-pukulan lagi, tapi udara kost berat.',
            fx: [{ t: 'rift', v: -4 }, { t: 'stress', to: 'all', v: 3 }],
          },
        ],
      },
    ],
    ignore: {
      result: 'Perkelahian berlanjut dan penghuni lain terseret ikut-ikutan. Bahkan ada yang bilang mau pindah.',
      fx: [{ t: 'rift', v: -16 }, { t: 'sat', to: 'all', v: -6 }, { t: 'rep', v: -1 }, { t: 'flag', key: 'kost_tegang', days: 7 }],
    },
  },
  {
    id: 'hubungan_berantem_hebat_damai',
    cat: 'penghuni',
    chain: true,
    weight: 1,
    from: 'system',
    text: 'Beberapa hari berlalu sejak {name} dan {other} ribut. Mereka belum saling bicara, tapi keduanya sempat melirik satu sama lain di dapur.',
    choices: [
      {
        label: 'Ajak mereka bikin kopi dan jajan bareng, kamu yang traktir',
        cost: 50_000,
        outcomes: [
          {
            w: 3,
            result: 'Sambil menyeruput kopi, kebekuan pecah. Mereka bergantian minta maaf dan tertawa kecil.',
            fx: [{ t: 'rift', v: 15 }, { t: 'sat', to: 'subject', v: 4 }, { t: 'sat', to: 'other', v: 4 }, { t: 'bond', to: 'all', v: 4, kind: 'ditengahi_dengan_kopi' }],
          },
          {
            w: 1,
            result: 'Mereka datang tapi diam dan cepat pamit. Upayamu setidaknya dihargai.',
            fx: [{ t: 'rift', v: 4 }, { t: 'bond', to: 'subject', v: 2, kind: 'upaya_damai' }],
          },
        ],
      },
      {
        label: 'Tempel pengumuman aturan baru untuk menghindari keributan',
        outcomes: [
          {
            result: 'Aturan baru diterima tanpa banyak komentar. Mereka lebih sopan, tapi tetap saling menghindar.',
            fx: [{ t: 'rift', v: 2 }, { t: 'sat', to: 'all', v: -1 }, { t: 'rep', v: 1 }],
          },
        ],
      },
    ],
    ignore: {
      result: 'Dendam mereka mengendap. Sesekali masih terlihat saling melotot dari seberang lorong.',
      fx: [{ t: 'rift', v: -5 }, { t: 'sat', to: 'all', v: -2 }],
    },
  },

  // ---------------------------------------------------------------- komunitas
  {
    id: 'hubungan_nobar_bola_bareng',
    cat: 'penghuni',
    weight: 5,
    cooldown: 50,
    world: { minTenants: 3, weekend: true },
    subject: { tenant: true, other: true },
    text: '{bu}, malam ini ada pertandingan timnas! Saya sama {other} mau nobar di ruang tengah. Boleh pakai TV kost dan nyalain lampu? Kita beli kacang rebus sendiri.',
    choices: [
      {
        label: 'Boleh, kamu yang sediakan gorengan dan minuman',
        cost: 90_000,
        outcomes: [
          {
            result: 'Satu kost riuh teriak gol. {name} dan {other} merangkul bahu, dan beberapa tetangga ikut bergabung.',
            fx: [{ t: 'sat', to: 'all', v: 6 }, { t: 'rift', v: 8 }, { t: 'bond', to: 'all', v: 4, kind: 'nobar_bareng' }, { t: 'flag', key: 'kost_akrab', days: 10 }],
          },
        ],
      },
      {
        label: 'Boleh, asal jam 11 sudah beres dan volume kecil',
        outcomes: [
          {
            result: 'Nobar lancar dengan suara terkontrol. Sedikit mengurangi keseruan, tapi semua senang.',
            fx: [{ t: 'sat', to: 'all', v: 3 }, { t: 'rift', v: 4 }, { t: 'bond', to: 'subject', v: 3, kind: 'nobar_dibolehkan' }],
          },
        ],
      },
      {
        label: 'Nggak usah, takut berisik dan merusak TV',
        outcomes: [
          {
            result: '{name} dan {other} kecewa, akhirnya nonton di warung kopi. Besoknya mereka agak lesu.',
            fx: [{ t: 'sat', to: 'subject', v: -5 }, { t: 'sat', to: 'other', v: -4 }, { t: 'bond', to: 'subject', v: -3, kind: 'nobar_ditolak' }],
          },
        ],
      },
    ],
    ignore: {
      result: '{name} dan {other} nobar pakai HP kecil di teras, sambil dikerubuti nyamuk. Mereka agak kecewa.',
      fx: [{ t: 'sat', to: 'subject', v: -3 }, { t: 'rift', v: 2 }],
    },
  },
  {
    id: 'hubungan_masak_bareng_akhir_pekan',
    cat: 'penghuni',
    weight: 5,
    cooldown: 50,
    world: { minTenants: 3 },
    subject: { tenant: { trait: 'ramah' }, other: true },
    boost: [{ world: { weekend: true }, mult: 1.5 }],
    text: '{bu}, saya sama {other} mau masak bareng hari Minggu, bikin soto ayam buat satu kost. Boleh pakai kompor dan dapur lama-lama? Nanti dibersihin, janji.',
    choices: [
      {
        label: 'Boleh banget, kamu sumbang ayam dan bumbu',
        cost: 110_000,
        outcomes: [
          {
            result: 'Aroma soto memenuhi lorong. Satu kost makan lahap dan obrolannya hangat sampai sore.',
            fx: [{ t: 'sat', to: 'all', v: 6 }, { t: 'rift', v: 7 }, { t: 'bond', to: 'all', v: 5, kind: 'masak_bareng' }, { t: 'flag', key: 'kost_akrab', days: 10 }],
          },
        ],
      },
      {
        label: 'Boleh, tapi dapur harus kinclong sehabis itu',
        outcomes: [
          {
            result: '{name} dan {other} masak dengan senang, lalu bersih-bersih tuntas. Dapur malah lebih bersih dari sebelumnya.',
            fx: [{ t: 'sat', to: 'all', v: 3 }, { t: 'rift', v: 4 }, { t: 'room', to: 'all', field: 'cleanliness', v: 8 }],
          },
        ],
      },
      {
        label: 'Takut berantakan, suruh pesan saja',
        outcomes: [
          {
            result: '{name} mengangguk kecewa. Mereka akhirnya pesan online dan acara kebersamaan batal.',
            fx: [{ t: 'sat', to: 'subject', v: -4 }, { t: 'bond', to: 'subject', v: -3, kind: 'acara_dibatalkan' }],
          },
        ],
      },
    ],
    ignore: {
      result: 'Rencana masak bareng nggak terlaksana. {name} dan {other} cuma makan mi instan sendiri-sendiri.',
      fx: [{ t: 'sat', to: 'subject', v: -3 }, { t: 'rift', v: -2 }],
    },
  },
  {
    id: 'hubungan_malam_keakraban_usul',
    cat: 'penghuni',
    weight: 3,
    cooldown: 90,
    world: { minTenants: 4 },
    subject: { tenant: { trait: 'ramah' }, other: true },
    boost: [{ world: { flag: 'kost_tegang' }, mult: 2 }],
    text: '{bu}, saya sama {other} kepikiran bikin malam keakraban buat anak kost: main kartu, bakar jagung, curhat-curhat. Biar nggak sepi dan nggak saling cuek. {bu} setuju?',
    choices: [
      {
        label: 'Setuju, kamu yang danai bakar-bakar',
        cost: 200_000,
        outcomes: [
          {
            w: 3,
            result: 'Malam penuh canda, tawa, dan jagung bakar. Rasanya nggak ada sekat antar penghuni.',
            fx: [{ t: 'sat', to: 'all', v: 8 }, { t: 'stress', to: 'all', v: -6 }, { t: 'bond', to: 'all', v: 6, kind: 'malam_keakraban' }, { t: 'flag', key: 'kost_akrab', days: 14 }, { t: 'rep', v: 1 }],
          },
          {
            w: 1,
            result: 'Seru, tapi ada yang mabuk drama dan ribut kecil. Meski begitu, kebanyakan orang pulang dengan senyum.',
            fx: [{ t: 'sat', to: 'all', v: 4 }, { t: 'bond', to: 'all', v: 3, kind: 'malam_keakraban' }, { t: 'rift', v: -3 }],
          },
        ],
      },
      {
        label: 'Boleh, tapi biaya patungan semua orang',
        outcomes: [
          {
            result: 'Acara lancar dengan jajanan sederhana. Sebagian ikut dengan senang hati, sebagian cuma nonton.',
            fx: [{ t: 'sat', to: 'all', v: 3 }, { t: 'bond', to: 'all', v: 2, kind: 'acara_patungan' }, { t: 'rift', v: 3 }],
          },
        ],
      },
      {
        label: 'Tolak, takut berisik dan ada yang mabuk',
        outcomes: [
          {
            result: '{name} dan {other} saling pandang, lalu mengangguk lesu. Gagasan itu mereka kubur.',
            fx: [{ t: 'sat', to: 'subject', v: -4 }, { t: 'bond', to: 'subject', v: -4, kind: 'usul_ditolak' }],
          },
        ],
      },
    ],
    ignore: {
      result: 'Usul itu menguap begitu saja. {name} dan {other} merasa inisiatif mereka nggak penting.',
      fx: [{ t: 'sat', to: 'subject', v: -4 }, { t: 'bond', to: 'subject', v: -2, kind: 'usul_terabaikan' }],
    },
  },
]);
