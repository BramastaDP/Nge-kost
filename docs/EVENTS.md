# Menulis Kejadian (Event) Nge Kost

Kejadian adalah data murni di `src/data/events/*.ts`, ditulis dengan `defineEvents([...])`.
Mesin (`src/engine/events/`) memilih kejadian berdasarkan **kondisi dunia saat itu**, bukan acak buta:
syarat → bobot dasar × pengali konteks → dikurangi bila baru terjadi (cooldown) → undi dengan RNG seeded.

Semua teks tertulis langsung di berkas data lalu otomatis didaftarkan ke kamus i18n (`ev.<id>.…`);
tidak perlu menyentuh `i18n/id.ts`.

## Bentuk dasar

```ts
import { defineEvents } from '../../engine/events/define';

export default defineEvents([
  {
    id: 'pipa_mampet',                 // huruf_kecil_garis_bawah, unik
    cat: 'perbaikan',                  // perbaikan|alam|sosial|penghuni|keamanan|ekonomi|musiman|langka
    weight: 5,                         // bobot dasar 1–12 (kira-kira: 2 langka, 5 biasa, 8 sering)
    cooldown: 60,                      // hari sebelum boleh muncul lagi (default 45)
    expire: 3,                         // hari menunggu jawaban sebelum dianggap diabaikan (default 3; 1 = darurat)
    world: { season: 'hujan', minTenants: 2 },               // syarat dunia (lihat bawah)
    subject: { tenant: { minLivedMonths: 2 }, room: { bathroom: 'dalam' } }, // siapa/apa yang terlibat
    boost: [{ world: { roomCleanBelow: 40 }, mult: 2 }],     // pengali bobot bila syarat terpenuhi
    from: 'subject',                   // pengirim chat: 'subject' (default) | 'other' | 'system' | nama tetap
    text: '{bu}, kamar mandi {room} mampet, airnya meluber ke lorong. Tolong dong, {bu}.',
    choices: [
      { label: 'Panggil tukang pipa', cost: 200_000,
        outcomes: [{ result: 'Tukang datang, pipa lancar lagi. {name} berterima kasih.', fx: [ /* efek */ ] }] },
      { label: 'Tuang kaustik soda sendiri',
        outcomes: [
          { w: 3, result: 'Berhasil! Air mengalir lancar.', fx: [...] },
          { w: 1, result: 'Malah bau menyengat dan pipa makin parah.', fx: [...] },   // hasil acak berbobot
        ] },
    ],
    ignore: { result: '{name} nyerok sendiri pakai gayung sambil menggerutu.', fx: [...] }, // akibat bila diabaikan
  },
]);
```

Aturan umum: **2–4 pilihan**, tiap pilihan punya akibat yang **berbeda**; tidak ada pilihan yang selalu terbaik
(murah → risiko/ketidakpuasan; mahal → aman tapi kas tergerus; tegas → disegani tapi dibenci; lunak → disayang tapi dimanfaatkan).
`ignore` selalu ada dan biasanya lebih buruk dari pilihan yang wajar.

## Placeholder teks
`{name}` penghuni subjek · `{room}` kamar subjek · `{other}` penghuni pihak lain · `{bu}` "Bu"/"Pak" sesuai pemain ·
`{sorry}` kata maaf khas daerah subjek (Punten, Nyuwun sewu, …) · `{kost}` nama kost. Format uang: `{x|rp}` hanya bila parameternya ada.
Gunakan `{name}` hanya jika ada `subject.tenant` (atau `subject.room` berpenghuni); `{other}` hanya jika ada `subject.other` atau `subject.neighbor`.
Kejadian `chain` mewarisi subjek kejadian induknya.

## Syarat dunia (`world`, semua yang diisi harus terpenuhi)
`months:[1..12]` · `season: 'hujan'|'kemarau'|'ramadan'|'lebaran'|'idul_adha'|'tahun_ajaran'|'ujian'|'natal'|'imlek'|'nyepi'|'agustusan'|'akhir_tahun'` (satu atau array = salah satu) ·
`weekend` · `minTenants/maxTenants` · `minOccupancy/maxOccupancy (0..1)` · `minVacant` · `minCash/maxCash` · `minRep/maxRep (0..100)` ·
`minDay` (hari sejak mulai) · `flag` / `noFlag` (bendera aktif/tidak) · `roomCondBelow` / `roomCleanBelow` (ada kamar yang kondisinya/kebersihannya di bawah angka) ·
`kostType: 'putra'|'putri'|'campur'` · `hasUnpaid` (ada tagihan telat) · `rule: { id, minLevel?, maxLevel? }` (tingkat keketatan aturan kost 0..2).

## Subjek (`subject`)
- `tenant: true | {syarat}`: pilih satu penghuni yang masih tinggal. Syarat: `trait`, `noTrait`, `habit`, `occupation:[..]`, `religion:[..]`, `region:[..]`, `gender:'L'|'P'`,
  `minSat/maxSat`, `minStress`, `maxCash`, `minLivedMonths/maxLivedMonths`, `minAge/maxAge`, `minReliability/maxReliability`, `sick`, `overdue`.
- `room: {syarat}`: syarat kamar subjek: `condBelow`, `cleanBelow`, `occupied`, `floor`, `bathroom:'dalam'|'luar'`, `facility:'ac'|'kipas'|…`.
  Bila ada `tenant`, kamarnya otomatis kamar penghuni itu.
- `other: true | {syarat}`: pihak kedua (untuk konflik antar penghuni). `neighbor: true`: pihak kedua harus tetangga kamar subjek.
- `relation: { min?, max? }`: kedekatan subjek–other di graf hubungan (-100…100) harus di rentang ini; butuh `other` atau `neighbor`. Pakai `max: -20` untuk konflik antar penghuni yang renggang dan `min: 25` untuk kejadian hangat antar yang akrab. Kategori: sahabat ≥40, akrab ≥15, biasa, renggang ≤-15, musuh ≤-40.

Sifat tersedia: rapi, jorok, pendiam, ramah, tukang_ghibah, hemat, boros, pemarah, religius, nokturnal.
Kebiasaan: bangun_siang, masak_di_kamar, bawa_tamu, kucing_diam_diam, merokok, main_gitar_malam, kerja_online, musik_keras.
Pekerjaan: mahasiswa, karyawan, pekerja_pabrik, freelancer, ojol, guru_honorer, perawat.
Daerah: jawa, sunda, batak, minang, betawi, bugis, manado, bali, papua, madura.
Agama: islam, kristen, katolik, hindu, buddha, konghucu.

## Efek (`fx`, array; tiap hasil wajib ≥ 1 efek)
| Efek | Arti | Rentang wajar |
|---|---|---|
| `{t:'money', v}` | kas kost, + masuk / − keluar (otomatis × inflasi) | sampai ±50 jt |
| `{t:'rep', v}` | reputasi kost | ±1 … ±3 (±5 maks) |
| `{t:'sat', to, v}` | kepuasan | ±3 … ±12 |
| `{t:'stress', to, v}` | stres | ±3 … ±12 |
| `{t:'bond', to, v, kind}` | memori → kedekatan jangka panjang. `kind` huruf_kecil_garis_bawah | ±3 … ±15 |
| `{t:'room', to:'subject'\|'all', field:'condition'\|'cleanliness', v}` | v>0 memperbaiki | ±5 … ±40 |
| `{t:'tenantCash', to, v}` | uang pribadi penghuni | ±1 jt |
| `{t:'sick', to, days}` | penghuni sakit | 2–7 hari |
| `{t:'leave', to, reason}` | penghuni memberi tahu mau pindah | reason: lulus, pindah_kerja, menikah, pulang_kampung, tidak_betah |
| `{t:'evict', to}` | penghuni diusir | jarang |
| `{t:'flag', key, days}` | pasang bendera dunia (`-1` permanen) | bendera di `src/data/flags.ts` atau bebas berawalan `x_` |
| `{t:'clearFlag', key}` | cabut bendera | |
| `{t:'chain', id, days}` | jadwalkan kejadian lanjutan (id harus `chain: true`) | 1–30 hari |
| `{t:'promise', days}` | janji perbaiki kamar subjek; ingkar → hubungan memburuk | 5–14 hari |
| `{t:'habit', to, habit}` | membongkar kebiasaan tersembunyi | |
| `{t:'rift', v}` | kedekatan subjek–other di graf hubungan berubah sebesar 1,5×v (tanpa `other`: ke tetangga kamar subjek); tidak lagi langsung memengaruhi kepuasan, tapi kedekatan memengaruhinya lewat `sat.social` | ±5 … ±20 |
| `{t:'relocate', to}` | pindahkan subjek/other ke kamar kosong yang cocok (utamakan yang jauh dari pihak lain); tak berbuat apa-apa bila tak ada kamar kosong, jadi beri syarat `world.minVacant: 1` bila pilihannya mengandalkan ini | |

`to` = `'subject'` | `'other'` | `'neighbors'` (tetangga kamar subjek) | `'all'` (semua penghuni).
Bendera berpengaruh: `banjir`, `mati_listrik`, `air_krisis`, `polusi`, `viral`, `promo`, `hoax_kost`, `saingan_diskon`, `listrik_naik`, `kost_akrab`, `kost_tegang` (lihat `data/flags.ts`).

## Kejadian lanjutan (rantai cerita)
Beri `chain: true` pada kejadian yang hanya boleh muncul setelah kejadian lain, lalu panggil dengan `{ t: 'chain', id: 'id_lanjutan', days: 3 }`.
Kejadian lanjutan mewarisi subjek/pihak lain/kamar dari induknya dan boleh memanggil rantai berikutnya. Pakai `flag` bebas (`x_…`) untuk mengingat keputusan lama.
Rantai yang bagus: keputusan di awal mengubah pilihan atau akibat di lanjutan (mis. lanjutan hanya terjadi bila memilih opsi tertentu karena hanya opsi itu yang memanggil `chain`).

## Nada dan budaya
Bahasa santai khas anak kost dan juragan: "bang", "mbak", "bu", "pak", "dong", "sih", "wkwk" secukupnya. Logat daerah ringan lewat `{sorry}` atau satu-dua kata,
**tanpa stereotip menghina**. Detail lokal: token PLN, PDAM, galon, iuran RT/RW, ronda, arisan, gorengan, warung, ojol, jemuran, hujan di seng, azan dan lonceng gereja.
Uang realistis: tukang sehari Rp150–300 rb, token Rp100–200 rb, sumbangan 17-an Rp100–500 rb, perbaikan besar Rp1–5 jt.

## Menguji
```bash
npx vitest run tests/events.test.ts   # validasi struktur, efek, bendera, rantai, placeholder
npx vitest run tests/events_release.test.ts   # target kelengkapan rilis M3 (boleh belum hijau sebelum semua berkas selesai)
```
