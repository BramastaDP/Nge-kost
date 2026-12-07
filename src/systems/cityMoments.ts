import { book, clamp, fail, OK, type CommandResult, type Ctx } from '../engine/helpers';
import type { CityId, GameState } from '../engine/types';
import { addJournal } from './journal';
import { addXp } from './progress';
import { addDiamonds, CITY_MOMENT_DIAMONDS } from './diamonds';

export interface CityMoment {
  id: string;
  icon: string;
  title: string;
  place: string;
  desc: string;
  x: number;
  y: number;
  cash: number;
  rep: number;
  xp: number;
}

const MOMENTS: readonly CityMoment[] = [
  {
    id: 'bakso_gang',
    icon: '🍜',
    title: 'Gerobak Bakso Lewat Gang',
    place: 'Gang Mawar',
    desc: 'Abang bakso langganan lewat depan gang! Ngobrol sebentar dan traktir warga bikin suasana gang makin akrab.',
    x: 10.5,
    y: 12.2,
    cash: 250_000,
    rep: 1,
    xp: 8,
  },
  {
    id: 'calon_mrt',
    icon: '🧳',
    title: 'Perantau Baru di MRT Setiabudi',
    place: 'Stasiun MRT Setiabudi',
    desc: 'Beberapa pekerja baru turun di MRT sambil cari hunian sekitar. Bagi kartu nama kost biar makin dikenal!',
    x: 25,
    y: 9.2,
    cash: 0,
    rep: 2,
    xp: 10,
  },
  {
    id: 'ondel_tugu',
    icon: '🎭',
    title: 'Atraksi Ondel-Ondel Bundaran',
    place: 'Taman Tugu',
    desc: 'Rombongan ondel-ondel menghibur warga sekitar bundaran. Ikut meramaikan sekaligus mempromosikan lingkungan kost.',
    x: 26,
    y: 12.4,
    cash: 0,
    rep: 2,
    xp: 12,
  },
  {
    id: 'promo_warteg',
    icon: '🍛',
    title: 'Promo Kilat Warteg Bahari',
    place: 'Warteg Bahari',
    desc: 'Pemilik Warteg Bahari mengajak kerja sama kupon makan anak kost dengan bagi hasil harian yang lumayan!',
    x: 17,
    y: 13.2,
    cash: 350_000,
    rep: 0,
    xp: 8,
  },
  {
    id: 'olahraga_tebet',
    icon: '🌳',
    title: 'Komunitas Lari Tebet Eco Park',
    place: 'Tebet Eco Park',
    desc: 'Kenalan dengan komunitas lari pagi di jembatan oranye Eco Park — banyak anak muda Jaksel yang tertarik dengan kostmu.',
    x: 28.5,
    y: 33.2,
    cash: 0,
    rep: 2,
    xp: 10,
  },
  {
    id: 'kopi_scbd',
    icon: '☕',
    title: 'Ngopi Bareng Pekerja SCBD',
    place: 'SCBD Timur',
    desc: 'Jejaring dengan pekerja kantoran di kafe Rasuna menghasilkan rujukan penyewa baru dan komisi referensi.',
    x: 47.5,
    y: 13.2,
    cash: 450_000,
    rep: 1,
    xp: 12,
  },
];

const NORTH_MOMENT: CityMoment = {
  id: 'startup_utara',
  icon: '💼',
  title: 'Meetup Startup Kawasan Utara',
  place: 'Menara Inovasi Utara',
  desc: 'Acara komunitas startup di Kawasan Utara ramai dihadiri pekerja remote. Kerja sama rekomendasi kost langsung membuahkan hasil!',
  x: 11,
  y: 3.6,
  cash: 550_000,
  rep: 2,
  xp: 14,
};

const YOGYA_MOMENTS: readonly CityMoment[] = [
  {
    id: 'kopi_joss_likman',
    icon: '🏮',
    title: 'Ngopi Joss di Angkringan Lik Man',
    place: 'Angkringan Lik Man',
    desc: 'Ngobrol santai sambil menyeruput kopi joss bersama mahasiswa UGM di lesehan. Banyak yang langsung tanya kamar kosong di kostmu!',
    x: 40.5,
    y: 23.2,
    cash: 280_000,
    rep: 1,
    xp: 10,
  },
  {
    id: 'maba_ugm',
    icon: '🎓',
    title: 'Mahasiswa Baru UGM Cari Kost',
    place: 'Bundaran UGM',
    desc: 'Beberapa mahasiswa baru dan orang tua sedang berkeliling mencari kost nyaman sekitar Bulaksumur. Bagikan brosur kostmu!',
    x: 17.5,
    y: 16.4,
    cash: 0,
    rep: 2,
    xp: 12,
  },
  {
    id: 'karawitan_joglo',
    icon: '🎶',
    title: 'Latihan Karawitan Pendopo Joglo',
    place: 'Pendopo Joglo Pogung',
    desc: 'Warga Pogung berkumpul latihan gamelan sore di Pendopo Joglo. Ikut menyumbang teh hangat bikin nama kostmu harum di kampung.',
    x: 37.5,
    y: 15.8,
    cash: 0,
    rep: 2,
    xp: 10,
  },
  {
    id: 'panen_sawah',
    icon: '🌾',
    title: 'Panen Padi Sawah Kaki Merapi',
    place: 'Persawahan Sinduadi',
    desc: 'Suasana panen raya di kaki Merapi ramai warga & pesepeda pagi. Borong hasil panen segar untuk dapur kost dan raih bonus komunitas.',
    x: 28.5,
    y: 4.5,
    cash: 350_000,
    rep: 1,
    xp: 10,
  },
  {
    id: 'wisata_monjali',
    icon: '🏛️',
    title: 'Rombongan Wisatawan Monjali',
    place: 'Monumen Jogja Kembali',
    desc: 'Rombongan wisata pelajar dan keluarga mampir ke Monjali — peluang emas promosi penginapan & kost eksklusif cabang Yogyakarta!',
    x: 46.5,
    y: 5.5,
    cash: 420_000,
    rep: 1,
    xp: 12,
  },
];

/** Momen acak deterministik untuk hari ini (maks. 1× per hari permainan, mulai hari ke-2). Null bila sudah diambil atau belum waktunya. */
export function cityMomentOf(state: GameState, cityId?: CityId): CityMoment | null {
  const day = state.clock.elapsedDays;
  if (day < 1) return null;
  if (state.world?.lastMomentDay === day) return null;
  const activeCity = cityId ?? state.meta.cityId;
  let h = day * 97;
  for (const ch of String(state.meta.seed)) h = (h * 31 + ch.charCodeAt(0)) | 0;
  const seed = Math.abs(h);
  if (activeCity === 'yogyakarta') {
    return YOGYA_MOMENTS[seed % YOGYA_MOMENTS.length] ?? YOGYA_MOMENTS[0]!;
  }
  const pool: readonly CityMoment[] = state.world?.unlockedNorth ? [...MOMENTS, NORTH_MOMENT] : MOMENTS;
  return pool[seed % pool.length] ?? MOMENTS[0]!;
}

/** Ambil bonus momen kota di peta (tervalidasi replay & dibatasi 1× per hari permainan). */
export function claimCityMoment(state: GameState, ctx: Ctx, cityId?: CityId): CommandResult {
  const moment = cityMomentOf(state, cityId);
  if (!moment) return fail('err.moment_claimed');
  state.world.lastMomentDay = state.clock.elapsedDays;
  if (moment.cash > 0) {
    book(state, { kind: 'income', category: 'lainnya', amount: moment.cash, note: `momen_${moment.id}` });
  }
  if (moment.rep > 0) {
    state.reputation = clamp(state.reputation + moment.rep, 0, 100);
  }
  if (moment.xp > 0) {
    addXp(state, ctx, moment.xp);
  }
  addDiamonds(state, CITY_MOMENT_DIAMONDS);
  addJournal(state, { kind: 'cerita', textKey: 'journal.city_moment', params: { title: moment.title } });
  return OK;
}
