import { defineEvents } from '../../engine/events/define';

/**
 * Kejadian contoh/inti. Jadi acuan gaya penulisan untuk berkas konten lain:
 * pilihan yang sama-sama punya untung dan rugi, hasil yang bisa berantai, dan teks yang
 * terdengar seperti orang Indonesia sungguhan.
 */
export default defineEvents([
  {
    id: 'ac_bocor',
    cat: 'perbaikan',
    weight: 6,
    cooldown: 70,
    world: { minTenants: 1 },
    subject: { tenant: true, room: { facility: 'ac' } },
    boost: [{ world: { season: 'hujan' }, mult: 1.5 }],
    text: '{bu}, AC di {room} bocor nih, airnya netes ke kasur. Saya udah taruh ember tapi tetep becek. Gimana ya, {bu}?',
    choices: [
      {
        label: 'Panggil tukang AC hari ini',
        cost: 250_000,
        outcomes: [
          {
            result: 'Tukang AC langganan datang sore itu, ternyata cuma selang buangnya mampet. Beres, {name} lega banget.',
            fx: [
              { t: 'room', to: 'subject', field: 'condition', v: 6 },
              { t: 'sat', to: 'subject', v: 5 },
              { t: 'bond', to: 'subject', v: 4, kind: 'perbaikan_cepat' },
            ],
          },
        ],
      },
      {
        label: 'Suruh tunggu, minggu depan baru dibenerin',
        outcomes: [
          {
            result: '"Iya deh {bu}, saya tahan dulu," kata {name}, tapi mukanya kelihatan kecut.',
            fx: [
              { t: 'sat', to: 'subject', v: -5 },
              { t: 'promise', days: 7 },
            ],
          },
        ],
      },
      {
        label: 'Coba bersihin sendiri bareng penjaga',
        cost: 40_000,
        outcomes: [
          {
            w: 3,
            result: 'Selang buangnya berhasil dibersihin, AC kering lagi. Hemat!',
            fx: [{ t: 'room', to: 'subject', field: 'condition', v: 4 }, { t: 'sat', to: 'subject', v: 2 }],
          },
          {
            w: 2,
            result: 'Malah salah pasang, airnya nyembur ke mana-mana. Akhirnya tetap harus panggil tukang besok.',
            fx: [{ t: 'sat', to: 'subject', v: -4 }, { t: 'money', v: -250_000 }, { t: 'room', to: 'subject', field: 'condition', v: 5 }],
          },
        ],
      },
    ],
    ignore: {
      result: '{name} akhirnya ngepel sendiri tiap pagi. Dia nggak bilang apa-apa, tapi jelas nggak senang.',
      fx: [{ t: 'sat', to: 'subject', v: -8 }, { t: 'bond', to: 'subject', v: -4, kind: 'laporan_diabaikan' }],
    },
  },
  {
    id: 'token_habis_malam',
    cat: 'perbaikan',
    weight: 5,
    cooldown: 60,
    expire: 1,
    world: { minTenants: 2 },
    subject: { tenant: true },
    text: '{bu}, listrik di kost padam, kayaknya token habis. Udah jam 11 malam, gelap banget. Gimana, {bu}?',
    choices: [
      {
        label: 'Isi token sekarang lewat aplikasi',
        cost: 100_000,
        outcomes: [{ result: 'Lampu nyala lagi dalam semenit. Anak-anak kost bersorak dari kamar masing-masing.', fx: [{ t: 'sat', to: 'all', v: 2 }] }],
      },
      {
        label: 'Besok pagi aja, tidur dulu',
        outcomes: [
          {
            result: 'Semalaman gerah tanpa kipas. Paginya {name} cerita ke teman-temannya kalau kost ini sering lalai.',
            fx: [{ t: 'sat', to: 'all', v: -6 }, { t: 'stress', to: 'all', v: 5 }, { t: 'rep', v: -1 }],
          },
        ],
      },
    ],
    ignore: {
      result: 'Listrik padam sampai pagi dan semua orang kesal. Ada yang pindah tidur ke teras.',
      fx: [{ t: 'sat', to: 'all', v: -8 }, { t: 'rep', v: -1 }],
    },
  },
  {
    id: 'banjir',
    cat: 'alam',
    weight: 3,
    cooldown: 120,
    expire: 1,
    world: { season: 'hujan', minDay: 20 },
    boost: [{ world: { roomCleanBelow: 40 }, mult: 1.5 }],
    from: 'system',
    text: 'Hujan deras seharian, selokan di gang meluap. Air mulai masuk sampai teras kost dan masih naik. Kamar lantai bawah terancam!',
    choices: [
      {
        label: 'Sedot air pakai pompa sewaan, siagakan karung pasir',
        cost: 300_000,
        outcomes: [
          {
            w: 3,
            result: 'Pompa dan karung pasir menahan air. Cuma teras yang tergenang dan tiga jam kemudian surut.',
            fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: -8 }, { t: 'bond', to: 'all', v: 3, kind: 'sigap_banjir' }, { t: 'chain', id: 'banjir_surut', days: 1 }],
          },
          {
            w: 1,
            result: 'Air naik terlalu cepat, dua kamar bawah tetap kemasukan. Semua orang bantu mengungsikan barang.',
            fx: [{ t: 'room', to: 'all', field: 'condition', v: -6 }, { t: 'room', to: 'all', field: 'cleanliness', v: -15 }, { t: 'flag', key: 'banjir', days: 3 }, { t: 'chain', id: 'banjir_surut', days: 2 }],
          },
        ],
      },
      {
        label: 'Suruh semua naikkan barang ke atas, tunggu surut',
        outcomes: [
          {
            result: 'Air sempat masuk kamar bawah. Barang selamat, lantai penuh lumpur, dan bau lembap menyengat.',
            fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: -18 }, { t: 'room', to: 'all', field: 'condition', v: -4 }, { t: 'sat', to: 'all', v: -5 }, { t: 'flag', key: 'banjir', days: 3 }, { t: 'chain', id: 'banjir_surut', days: 2 }],
          },
        ],
      },
    ],
    ignore: {
      result: 'Air masuk kemana-mana saat semua orang panik. Kerusakan lebih parah dan ada yang kehilangan barang.',
      fx: [{ t: 'room', to: 'all', field: 'condition', v: -10 }, { t: 'room', to: 'all', field: 'cleanliness', v: -25 }, { t: 'sat', to: 'all', v: -12 }, { t: 'rep', v: -2 }, { t: 'flag', key: 'banjir', days: 4 }],
    },
  },
  {
    id: 'banjir_surut',
    cat: 'alam',
    chain: true,
    weight: 1,
    expire: 3,
    from: 'system',
    text: 'Air banjir sudah surut. Tinggal lumpur dan bau lembap di mana-mana. Penghuni menunggu keputusanmu soal bersih-bersih.',
    choices: [
      {
        label: 'Sewa jasa bersih-bersih profesional',
        cost: 600_000,
        outcomes: [{ result: 'Dua orang tukang datang bawa selang dan disinfektan. Sore harinya kost wangi lagi.', fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: 35 }, { t: 'sat', to: 'all', v: 6 }, { t: 'flag', key: 'x_banjir_bersih', days: 30 }] }],
      },
      {
        label: 'Kerja bakti bersama anak kost',
        outcomes: [
          {
            result: 'Seharian kerja bakti sambil ketawa-ketiwi dan makan gorengan. Capek, tapi kost jadi lebih akrab.',
            fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: 22 }, { t: 'stress', to: 'all', v: 4 }, { t: 'bond', to: 'all', v: 4, kind: 'kerja_bakti_bareng' }, { t: 'flag', key: 'kost_akrab', days: 14 }],
          },
        ],
      },
    ],
    ignore: {
      result: 'Lumpur mengering jadi kerak, bau makin parah. Banyak yang mulai kepikiran cari kost lain.',
      fx: [{ t: 'room', to: 'all', field: 'cleanliness', v: -10 }, { t: 'sat', to: 'all', v: -8 }, { t: 'rep', v: -1 }],
    },
  },
]);
