import { book, clamp, fail, OK, type CommandResult, type Ctx } from '../engine/helpers';
import type { GameState } from '../engine/types';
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

/** Momen acak deterministik untuk hari ini (maks. 1× per hari permainan, mulai hari ke-2). Null bila sudah diambil atau belum waktunya. */
export function cityMomentOf(state: GameState): CityMoment | null {
  const day = state.clock.elapsedDays;
  if (day < 1) return null;
  if (state.world?.lastMomentDay === day) return null;
  let h = day * 97;
  for (const ch of String(state.meta.seed)) h = (h * 31 + ch.charCodeAt(0)) | 0;
  const seed = Math.abs(h);
  const pool: readonly CityMoment[] = state.world?.unlockedNorth ? [...MOMENTS, NORTH_MOMENT] : MOMENTS;
  return pool[seed % pool.length] ?? MOMENTS[0]!;
}

/** Ambil bonus momen kota di peta (tervalidasi replay & dibatasi 1× per hari permainan). */
export function claimCityMoment(state: GameState, ctx: Ctx): CommandResult {
  const moment = cityMomentOf(state);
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
