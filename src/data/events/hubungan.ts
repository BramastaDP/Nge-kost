import { defineEvents } from '../../engine/events/define';

/**
 * Kejadian hubungan antar penghuni. Dipilih berdasarkan graf hubungan:
 * konflik muncul di antara yang renggang, kejadian hangat di antara yang akrab.
 */
export default defineEvents([
  {
    id: 'hub_cekcok_lorong',
    cat: 'sosial',
    weight: 7,
    cooldown: 25,
    expire: 2,
    world: { minTenants: 2 },
    subject: { tenant: true, other: true, relation: { max: -20 } },
    text: '{bu}, {name} dan {other} adu mulut di lorong sampai ditonton penghuni lain. Awalnya soal sepele, tapi nadanya sudah sama-sama tinggi dan keduanya nggak mau mengalah.',
    choices: [
      {
        label: 'Panggil keduanya dan damaikan di ruang tamu',
        outcomes: [
          { w: 3, result: 'Dengan teh hangat dan nada tenang, kamu bikin mereka saling mendengar. Belum akrab, tapi sudah bisa saling sapa.', fx: [{ t: 'rift', v: 12 }, { t: 'sat', to: 'subject', v: 2 }, { t: 'sat', to: 'other', v: 2 }] },
          { w: 2, result: 'Masing-masing merasa kamu berpihak ke yang lain. Mereka bubar dengan wajah masam.', fx: [{ t: 'rift', v: -3 }, { t: 'stress', to: 'subject', v: 3 }, { t: 'stress', to: 'other', v: 3 }] },
        ],
      },
      {
        label: 'Pindahkan {other} ke kamar yang jauh dari {name}',
        outcomes: [{ result: '{other} agak kesal karena harus pindah, tapi jarak membuat suasana jauh lebih tenang.', fx: [{ t: 'relocate', to: 'other' }, { t: 'rift', v: 6 }, { t: 'sat', to: 'other', v: -3 }, { t: 'sat', to: 'subject', v: 3 }] }],
      },
      {
        label: 'Biarkan mereka selesaikan sendiri',
        outcomes: [
          { w: 1, result: 'Setelah dua hari saling diam, mereka melunak sendiri.', fx: [{ t: 'rift', v: 4 }] },
          { w: 2, result: 'Tidak ada yang mau minta maaf duluan. Lorong jadi tegang dan penghuni lain ikut nggak nyaman.', fx: [{ t: 'rift', v: -8 }, { t: 'sat', to: 'all', v: -2 }] },
        ],
      },
    ],
    ignore: { result: 'Pertengkaran berlanjut tiap malam. Penghuni lain mulai membicarakannya di belakang.', fx: [{ t: 'rift', v: -10 }, { t: 'sat', to: 'all', v: -3 }, { t: 'rep', v: -1 }] },
  },
  {
    id: 'hub_gosip_tukang_ghibah',
    cat: 'sosial',
    weight: 5,
    cooldown: 40,
    world: { minTenants: 3 },
    subject: { tenant: { trait: 'tukang_ghibah' }, other: true },
    boost: [{ world: { maxRep: 45 }, mult: 1.4 }],
    from: 'other',
    text: '{bu}, {other} ini. Katanya {name} suka ngomongin saya ke penghuni lain: soal pekerjaan, soal pacar, semuanya. Saya jadi nggak enak jalan di lorong.',
    choices: [
      {
        label: 'Tegur {name} empat mata, tanpa mempermalukan',
        outcomes: [
          { w: 3, result: '{name} malu dan berjanji jaga omongan. Gosipnya mereda.', fx: [{ t: 'rift', v: 6 }, { t: 'bond', to: 'subject', v: 2, kind: 'ditegur_halus' }] },
          { w: 1, result: '{name} menyangkal dan malah ngambek karena merasa dituduh.', fx: [{ t: 'sat', to: 'subject', v: -5 }, { t: 'rift', v: -3 }] },
        ],
      },
      {
        label: 'Kumpulkan semua penghuni dan bahas etika bertetangga',
        cost: 30_000,
        outcomes: [{ result: 'Sambil makan gorengan, kamu bahas aturan main bersama tanpa menyebut nama. Suasana lebih cair.', fx: [{ t: 'sat', to: 'all', v: 3 }, { t: 'flag', key: 'kost_akrab', days: 14 }] }],
      },
      {
        label: 'Ini urusan mereka, bukan urusanku',
        outcomes: [{ result: '{other} merasa nggak dibela dan makin menjauh dari {name}.', fx: [{ t: 'rift', v: -7 }, { t: 'bond', to: 'other', v: -3, kind: 'keluhan_diabaikan' }] }],
      },
    ],
    ignore: { result: 'Gosip makin liar sampai {other} berhenti makan di ruang tengah.', fx: [{ t: 'rift', v: -9 }, { t: 'stress', to: 'other', v: 5 }] },
  },
  {
    id: 'hub_pinjam_barang_tak_balik',
    cat: 'sosial',
    weight: 5,
    cooldown: 35,
    world: { minTenants: 2 },
    subject: { tenant: true, other: true },
    from: 'other',
    text: '{bu}, sebulan lalu {name} pinjam rice cooker saya dan sampai sekarang nggak dibalikin. Saya udah tagih halus, katanya "iya nanti". Saya nggak enak ribut, tapi masa begini terus?',
    choices: [
      {
        label: 'Tagihkan ke {name} dengan sopan',
        outcomes: [
          { w: 3, result: '{name} kaget, buru-buru mengembalikannya sambil minta maaf.', fx: [{ t: 'rift', v: 3 }, { t: 'bond', to: 'other', v: 2, kind: 'dibantu_tagih' }] },
          { w: 1, result: 'Ternyata rice cooker-nya sudah rusak dan {name} takut bilang. Suasana canggung.', fx: [{ t: 'rift', v: -4 }, { t: 'sat', to: 'subject', v: -3 }] },
        ],
      },
      {
        label: 'Beli rice cooker baru untuk {other} dari kas kost',
        cost: 250_000,
        outcomes: [{ result: '{other} terharu dan {name} lega karena nggak jadi diributkan. Kedua-duanya berutang budi.', fx: [{ t: 'bond', to: 'other', v: 4, kind: 'diganti_barang' }, { t: 'bond', to: 'subject', v: 2, kind: 'diselamatkan_malu' }, { t: 'rift', v: 5 }] }],
      },
      {
        label: 'Suruh mereka bicara sendiri',
        outcomes: [{ result: 'Mereka sama-sama gengsi. Masalah kecil itu jadi duri di antara keduanya.', fx: [{ t: 'rift', v: -6 }] }],
      },
    ],
    ignore: { result: 'Rice cooker itu tak pernah kembali, dan {other} berhenti menyapa {name}.', fx: [{ t: 'rift', v: -8 }, { t: 'sat', to: 'other', v: -3 }] },
  },
  {
    id: 'hub_tuduhan_kehilangan',
    cat: 'sosial',
    weight: 4,
    cooldown: 60,
    expire: 2,
    world: { minTenants: 2 },
    subject: { tenant: true, other: true, relation: { max: -15 } },
    text: '{bu}, uang Rp50.000 di lemari saya hilang. {name} yakin yang ambil {other}, karena cuma dia yang sering lewat depan kamar. Tapi nggak ada bukti, {bu}.',
    choices: [
      {
        label: 'Periksa kejadiannya dengan adil, tanpa menuduh',
        outcomes: [
          { w: 2, result: 'Ternyata uangnya terselip di saku jaket {name}. Dia malu besar dan minta maaf ke {other}.', fx: [{ t: 'rift', v: 10 }, { t: 'sat', to: 'other', v: 4 }, { t: 'bond', to: 'other', v: 3, kind: 'dibela_adil' }] },
          { w: 1, result: 'Tidak ketemu apa-apa. Kamu menyarankan pasang gembok, dan semua jadi lebih waspada.', fx: [{ t: 'rift', v: -2 }, { t: 'stress', to: 'subject', v: 2 }] },
        ],
      },
      {
        label: 'Bilang pada keduanya: jangan saling tuduh tanpa bukti',
        outcomes: [{ result: 'Tegas tapi netral. {other} lega, {name} agak tersinggung tapi mengerti.', fx: [{ t: 'rift', v: 3 }, { t: 'sat', to: 'other', v: 2 }, { t: 'sat', to: 'subject', v: -2 }] }],
      },
      {
        label: 'Percaya {name} dan tegur {other}',
        outcomes: [{ result: '{other} dibuat malu di depan banyak orang padahal belum tentu bersalah. Dia sakit hati.', fx: [{ t: 'rift', v: -12 }, { t: 'sat', to: 'other', v: -9 }, { t: 'bond', to: 'other', v: -8, kind: 'dituduh_tanpa_bukti' }] }],
      },
    ],
    ignore: { result: 'Tuduhan itu menyebar dari mulut ke mulut. Hubungan mereka retak parah.', fx: [{ t: 'rift', v: -12 }, { t: 'sat', to: 'all', v: -2 }] },
  },
  {
    id: 'hub_bantu_teman_sakit',
    cat: 'sosial',
    weight: 5,
    cooldown: 30,
    world: { minTenants: 2 },
    subject: { tenant: { sick: true }, other: true, relation: { min: 20 } },
    from: 'other',
    text: '{bu}, {name} lagi demam dan nggak kuat turun beli makan. Saya bolak-balik anterin bubur dan obat dari warung. Boleh nggak saya pakai dapur belakang buat masakin dia sup?',
    choices: [
      {
        label: 'Silakan, sekalian pakai bahan dapur kost',
        cost: 40_000,
        outcomes: [{ result: 'Sup hangat dan perhatian membuat {name} cepat pulih. Ikatan mereka makin erat.', fx: [{ t: 'rift', v: 6 }, { t: 'sat', to: 'subject', v: 6 }, { t: 'stress', to: 'subject', v: -5 }, { t: 'bond', to: 'other', v: 3, kind: 'didukung_merawat' }] }],
      },
      {
        label: 'Boleh, tapi dapurnya harus dibereskan setelahnya',
        outcomes: [{ result: '{other} mengangguk patuh. Dapur bersih dan {name} terbantu.', fx: [{ t: 'rift', v: 4 }, { t: 'sat', to: 'subject', v: 3 }] }],
      },
      {
        label: 'Sebaiknya {name} dibawa ke klinik saja',
        cost: 80_000,
        outcomes: [{ result: 'Kamu antar {name} ke klinik bareng {other}. Hasilnya cepat, dan keduanya berterima kasih padamu.', fx: [{ t: 'sat', to: 'subject', v: 5 }, { t: 'bond', to: 'subject', v: 5, kind: 'diantar_ke_klinik' }, { t: 'rift', v: 3 }] }],
      },
    ],
    ignore: { result: '{other} merawat {name} seadanya, tanpa dukungan dari kost. Mereka tetap akrab, tapi merasa sendiri.', fx: [{ t: 'sat', to: 'subject', v: -2 }] },
  },
  {
    id: 'hub_belajar_bareng',
    cat: 'sosial',
    weight: 4,
    cooldown: 40,
    world: { minTenants: 2 },
    subject: { tenant: { occupation: ['mahasiswa'] }, other: { occupation: ['mahasiswa'] }, relation: { min: 10 } },
    text: '{bu}, saya sama {other} mau belajar bareng buat ujian, tapi kamar sempit banget. Boleh nggak kami pakai ruang tamu sampai agak malam? Janji nggak berisik.',
    choices: [
      {
        label: 'Boleh, sekalian siapkan teh dan camilan',
        cost: 25_000,
        outcomes: [{ result: 'Mereka belajar semalaman dan lulus ujian dengan nilai bagus. Kost jadi terasa seperti rumah.', fx: [{ t: 'sat', to: 'subject', v: 5 }, { t: 'sat', to: 'other', v: 5 }, { t: 'rift', v: 5 }, { t: 'stress', to: 'subject', v: -4 }] }],
      },
      {
        label: 'Boleh sampai jam 10 malam saja',
        outcomes: [
          { w: 3, result: 'Mereka menepati jam dan belajar tenang.', fx: [{ t: 'sat', to: 'subject', v: 2 }, { t: 'rift', v: 3 }] },
          { w: 1, result: 'Jam 10 tepat mereka diusir padahal belum selesai. Mereka kesal tapi menurut.', fx: [{ t: 'sat', to: 'subject', v: -3 }] },
        ],
      },
      {
        label: 'Tidak boleh, ruang tamu bukan tempat belajar',
        outcomes: [{ result: 'Mereka belajar di warung kopi sampai larut. Sedikit kecewa, tapi tidak ada drama.', fx: [{ t: 'sat', to: 'subject', v: -3 }, { t: 'sat', to: 'other', v: -3 }] }],
      },
    ],
    ignore: { result: 'Tanpa jawaban, mereka belajar di lorong. Penghuni lain sempat terganggu.', fx: [{ t: 'sat', to: 'neighbors', v: -2 }] },
  },
  {
    id: 'hub_geng_nongkrong_malam',
    cat: 'sosial',
    weight: 4,
    cooldown: 40,
    world: { minTenants: 3 },
    subject: { tenant: { noTrait: 'pendiam' }, other: { noTrait: 'pendiam' }, relation: { min: 25 } },
    text: '{bu}, {name} dan {other} nongkrong di teras sampai lewat tengah malam, ketawa-ketiwi sambil nyalain musik. Mereka asyik banget, tapi kamar sebelah mulai terganggu.',
    choices: [
      {
        label: 'Gabung sebentar, lalu ingatkan jam tenang dengan halus',
        outcomes: [
          { w: 3, result: 'Kamu ikut ketawa dulu, baru bilang "jam 11 ya". Mereka paham dan malah senang kamu hangat.', fx: [{ t: 'bond', to: 'subject', v: 3, kind: 'diajak_nongkrong' }, { t: 'bond', to: 'other', v: 3, kind: 'diajak_nongkrong' }, { t: 'sat', to: 'neighbors', v: 2 }] },
          { w: 1, result: 'Mereka merasa kamu ikut campur di waktu santai. Suasana sedikit dingin.', fx: [{ t: 'sat', to: 'subject', v: -2 }] },
        ],
      },
      {
        label: 'Tegur keras lewat chat grup',
        outcomes: [{ result: 'Teras sepi seketika, tapi dua penghuni itu merasa dipermalukan di depan semua orang.', fx: [{ t: 'sat', to: 'subject', v: -5 }, { t: 'sat', to: 'other', v: -5 }, { t: 'sat', to: 'neighbors', v: 3 }] }],
      },
      {
        label: 'Biarkan, anak muda wajar',
        outcomes: [{ result: 'Mereka makin akrab, tapi tetangga kamar mulai jengkel diam-diam.', fx: [{ t: 'rift', v: 4 }, { t: 'sat', to: 'neighbors', v: -5 }] }],
      },
    ],
    ignore: { result: 'Teras jadi markas nongkrong tiap malam. Penghuni sebelah mengeluh ke penghuni lain.', fx: [{ t: 'sat', to: 'neighbors', v: -6 }, { t: 'rep', v: -1 }] },
  },
  {
    id: 'hub_naksir_sesama_penghuni',
    cat: 'sosial',
    weight: 3,
    cooldown: 90,
    once: true,
    world: { minTenants: 3, kostType: 'campur' },
    subject: { tenant: { minAge: 20, maxAge: 35 }, other: { minAge: 20, maxAge: 35 }, relation: { min: 40 } },
    text: '{bu}, kayaknya {name} dan {other} lagi dekat banget. Sering berduaan di teras, pulang bareng, dan saling jemput. Penghuni lain mulai ngomongin.',
    choices: [
      {
        label: 'Biarkan saja, asal tahu aturan kost',
        outcomes: [{ result: 'Mereka berterima kasih karena nggak dihakimi. Kabar manis atau pahit nanti kita lihat.', fx: [{ t: 'rift', v: 6 }, { t: 'chain', id: 'hub_pacaran_putus_atau_lanjut', days: 25 }] }],
      },
      {
        label: 'Ingatkan soal aturan tamu dan batasan kamar',
        outcomes: [
          { w: 2, result: 'Mereka mengangguk dan menjaga sikap. Gosipnya perlahan padam.', fx: [{ t: 'chain', id: 'hub_pacaran_putus_atau_lanjut', days: 25 }] },
          { w: 1, result: 'Mereka merasa dikekang dan jadi lebih sembunyi-sembunyi.', fx: [{ t: 'sat', to: 'subject', v: -3 }, { t: 'sat', to: 'other', v: -3 }, { t: 'chain', id: 'hub_pacaran_putus_atau_lanjut', days: 20 }] },
        ],
      },
      {
        label: 'Godain mereka biar penghuni lain berhenti bisik-bisik',
        outcomes: [{ result: 'Suasana mencair, tawa terdengar di mana-mana. Mereka malu tapi senang.', fx: [{ t: 'sat', to: 'all', v: 3 }, { t: 'rift', v: 4 }, { t: 'chain', id: 'hub_pacaran_putus_atau_lanjut', days: 25 }] }],
      },
    ],
    ignore: { result: 'Gosip makin kencang dan dua orang itu jadi canggung di depan penghuni lain.', fx: [{ t: 'rift', v: -3 }, { t: 'chain', id: 'hub_pacaran_putus_atau_lanjut', days: 25 }] },
  },
  {
    id: 'hub_pacaran_putus_atau_lanjut',
    cat: 'sosial',
    chain: true,
    weight: 3,
    expire: 4,
    from: 'other',
    text: '{bu}, soal saya dan {name}... ternyata kami nggak cocok dan sudah putus. Tapi kamar kami bersebelahan, tiap hari ketemu. Saya jadi nggak nyaman di sini.',
    choices: [
      {
        label: 'Pindahkan {other} ke kamar lain yang jauh',
        outcomes: [{ result: 'Jarak membantu. Mereka bisa bernapas lega dan pelan-pelan berdamai.', fx: [{ t: 'relocate', to: 'other' }, { t: 'rift', v: 5 }, { t: 'stress', to: 'other', v: -5 }] }],
      },
      {
        label: 'Ajak mereka bicara dewasa soal berbagi lorong',
        outcomes: [
          { w: 1, result: 'Mereka sepakat saling menghormati. Tidak akrab, tapi tidak lagi saling menghindar.', fx: [{ t: 'rift', v: 8 }, { t: 'sat', to: 'other', v: 3 }] },
          { w: 1, result: 'Pembicaraan berujung air mata. Mereka tetap saling menghindar.', fx: [{ t: 'stress', to: 'other', v: 5 }, { t: 'stress', to: 'subject', v: 5 }] },
        ],
      },
      {
        label: 'Itu urusan pribadi mereka',
        outcomes: [{ result: 'Salah satunya akhirnya mulai mencari kost lain.', fx: [{ t: 'sat', to: 'other', v: -7 }, { t: 'rift', v: -6 }, { t: 'leave', to: 'other', reason: 'tidak_betah' }] }],
      },
    ],
    ignore: { result: 'Keduanya saling menghindar, makan di waktu berbeda, dan satu per satu mulai murung.', fx: [{ t: 'stress', to: 'other', v: 6 }, { t: 'stress', to: 'subject', v: 6 }, { t: 'rift', v: -5 }] },
  },
  {
    id: 'hub_kubu_grup_chat',
    cat: 'sosial',
    weight: 4,
    cooldown: 60,
    world: { minTenants: 4 },
    text: '{bu}, grup WhatsApp kost lagi panas. Gara-gara jadwal bersih-bersih lorong dan patungan fasilitas bersama, penghuni terbelah jadi dua kubu. Ada yang sudah keluar dari grup.',
    choices: [
      {
        label: 'Adakan rapat kecil sambil makan malam',
        cost: 60_000,
        outcomes: [
          { w: 3, result: 'Sepiring nasi goreng melumerkan ketegangan. Aturan baru disepakati bersama.', fx: [{ t: 'sat', to: 'all', v: 4 }, { t: 'flag', key: 'kost_akrab', days: 21 }] },
          { w: 1, result: 'Rapat malah jadi ajang saling sindir. Kamu menyudahinya sebelum makin panas.', fx: [{ t: 'sat', to: 'all', v: -2 }, { t: 'flag', key: 'kost_tegang', days: 10 }] },
        ],
      },
      {
        label: 'Tetapkan jadwal dan aturan sepihak',
        outcomes: [{ result: 'Jadwal jelas, tapi ada yang merasa nggak dimintai pendapat. Mereka patuh sambil menggerutu.', fx: [{ t: 'sat', to: 'all', v: -1 }, { t: 'stress', to: 'all', v: -2 }] }],
      },
      {
        label: 'Jangan ikut campur grup anak kost',
        outcomes: [{ result: 'Perang dingin berlanjut seminggu. Penghuni makin jarang ngobrol.', fx: [{ t: 'flag', key: 'kost_tegang', days: 14 }, { t: 'sat', to: 'all', v: -3 }] }],
      },
    ],
    ignore: { result: 'Grup bubar dan penghuni jadi saling menghindar di lorong.', fx: [{ t: 'flag', key: 'kost_tegang', days: 14 }, { t: 'sat', to: 'all', v: -3 }] },
  },
  {
    id: 'hub_kejutan_ulang_tahun',
    cat: 'sosial',
    weight: 4,
    cooldown: 50,
    world: { minTenants: 3 },
    subject: { tenant: true, other: true, relation: { min: 30 } },
    from: 'other',
    text: '{bu}, {name} ulang tahun besok dan saya mau bikin kejutan kecil di ruang tamu. Boleh pinjam ruangannya? Kalau {bu} mau ikut bantu urunan kue, kami senang banget.',
    choices: [
      {
        label: 'Bantu belikan kue dan ikut merayakan',
        cost: 60_000,
        outcomes: [{ result: 'Lagu selamat ulang tahun terdengar sampai gang. {name} menangis haru, dan seluruh kost ikut senang.', fx: [{ t: 'sat', to: 'subject', v: 8 }, { t: 'sat', to: 'all', v: 2 }, { t: 'rift', v: 8 }, { t: 'bond', to: 'subject', v: 5, kind: 'dikejutkan_ulang_tahun' }, { t: 'rep', v: 0.5 }] }],
      },
      {
        label: 'Izinkan pakai ruang tamu saja',
        outcomes: [{ result: 'Kejutan sederhana tapi manis. {name} bahagia dan makin akrab dengan {other}.', fx: [{ t: 'sat', to: 'subject', v: 4 }, { t: 'rift', v: 5 }] }],
      },
      {
        label: 'Tolak, lagi capek dan ruang tamu mau dibersihkan',
        outcomes: [{ result: '{other} kecewa tapi paham. Mereka merayakan di luar, dan terasa agak jauh dari kost.', fx: [{ t: 'sat', to: 'other', v: -3 }, { t: 'bond', to: 'other', v: -2, kind: 'ditolak_ruang_tamu' }] }],
      },
    ],
    ignore: { result: 'Tanpa jawabanmu, mereka merayakan seadanya di kamar. Sedikit sepi.', fx: [{ t: 'sat', to: 'subject', v: -1 }] },
  },
]);
