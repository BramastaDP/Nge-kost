import { book, clamp, fail, OK, type CommandResult, type Ctx } from '../engine/helpers';
import type { CityId, GameState } from '../engine/types';
import { addJournal } from './journal';
import { addXp } from './progress';
import { addDiamonds, CITY_MOMENT_DIAMONDS } from './diamonds';
import { seasonsOn } from '../data/calendar';
import { inflationFactor } from '../data/economy';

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
  /** Tambahan reputasi lingkungan (RT); bawaan 1. */
  rt?: number;
  /** Festival tahunan: hanya sekali per tahun. */
  festival?: string;
  /** Pilihan bercabang: tiap pilihan punya imbalan berbeda (mengganti cash/rep/xp/rt bawaan). */
  choices?: MomentChoice[];
}

export interface MomentChoice {
  label: string;
  note: string;
  cash: number;
  rep: number;
  xp: number;
  rt?: number;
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

const mk = (id: string, icon: string, title: string, place: string, desc: string, x: number, y: number, cash: number, rep: number, xp: number): CityMoment => ({ id, icon, title, place, desc, x, y, cash, rep, xp });

/** Momen tambahan Jakarta: warna sehari-hari lingkungan kost. */
const EXTRA_MOMENTS: readonly CityMoment[] = [
  mk('tukang_sayur', '🥬', 'Tukang Sayur Langganan', 'Gang Mawar', 'Mang Ujang tukang sayur lewat, ibu-ibu kost belanja bareng. Kamu ikut ngobrol dan dapat kabar siapa yang cari kamar.', 9.5, 12.2, 150_000, 1, 8),
  mk('kerja_bakti_rt', '🧹', 'Kerja Bakti Minggu Pagi', 'Gang Mawar', 'Warga RT kerja bakti bersihkan selokan. Ikut turun tangan membuat pengurus RT makin menghargaimu.', 10, 12.4, 0, 2, 10),
  mk('arisan_rt', '🍵', 'Arisan Bapak-Bapak RT', 'Pos Ronda', 'Pak RT mengundangmu ke arisan. Silaturahmi ini membuka rujukan penyewa dari keluarga sekitar.', 13.5, 12.4, 300_000, 1, 10),
  mk('ojol_mangkal', '🛵', 'Ojol Mangkal Depan Gang', 'Halte Sudirman', 'Pengemudi ojol langganan menawarkan antar-jemput penghuni dengan harga bersahabat. Kost makin praktis!', 15.5, 17.6, 0, 2, 9),
  mk('kopi_keliling', '☕', 'Kopi Keliling Pagi Hari', 'Jl. Sudirman', 'Penjual kopi sepeda berhenti dekat kostmu. Sambil ngopi kamu dapat info tren sewa di sekitar.', 17, 15.7, 200_000, 0, 8),
  mk('pengajian', '🕌', 'Pengajian Rutin Warga', 'Mushola Gang', 'Kamu ikut menyumbang konsumsi pengajian warga. Nama kostmu makin harum di lingkungan.', 8.5, 20.5, 0, 3, 8),
  mk('futsal_warga', '⚽', 'Futsal Malam Warga', 'Lapangan Gang Mawar', 'Anak kost diajak futsal melawan tim warga. Seru, akrab, dan kostmu jadi bahan obrolan.', 2, 20.5, 100_000, 1, 10),
  mk('banjir_kiriman', '🌧️', 'Siaga Banjir Kiriman', 'Kali Tebet', 'Pengurus RT menyiapkan karung pasir. Kamu ikut menyumbang tenaga, warga mengingat kebaikanmu.', 14, 27.5, 0, 2, 12),
  mk('pasar_kaget', '🛒', 'Pasar Kaget Akhir Pekan', 'Jl. Rasuna', 'Pasar kaget ramai pengunjung. Bagi brosur kost dan beli jajanan untuk anak kost.', 43.5, 15.8, 250_000, 1, 10),
  mk('mural_kampung', '🎨', 'Mural Kampung Warna-Warni', 'Dinding Gang', 'Pemuda karang taruna melukis mural. Kamu ikut menyumbang cat, dinding gang jadi spot foto baru.', 9.5, 9.5, 0, 2, 10),
];

/** Hadiah festival tahunan Jakarta (sekali per tahun saat musimnya). */
export const JAKARTA_FESTIVALS: readonly CityMoment[] = [
  { ...mk('fest_agustusan', '🎌', 'Lomba 17-an Kampung', 'Lapangan Gang Mawar', 'Panjat pinang, balap karung, dan tarik tambang! Anak kostmu ikut lomba dan kampung makin guyub.', 2, 20.5, 600_000, 2, 25), rt: 5, festival: 'agustusan' },
  { ...mk('fest_ramadan', '🌙', 'Bazar Takjil Ramadan', 'Lapangan Gang Mawar', 'Bazar takjil sore ramai pembeli. Kamu membeli takjil untuk penghuni dan ikut buka puasa bersama warga.', 2, 20.5, 400_000, 2, 22), rt: 5, festival: 'ramadan' },
  { ...mk('fest_imlek', '🏮', 'Lampion & Barongsai Imlek', 'Lapangan Gang Mawar', 'Pertunjukan barongsai dan lampion merah menghias kampung. Warga berkumpul dan kostmu ikut kecipratan keramaian.', 2, 20.5, 450_000, 2, 22), rt: 4, festival: 'imlek' },
  { ...mk('fest_natal', '🎄', 'Pohon Natal & Bazar Akhir Tahun', 'Lapangan Gang Mawar', 'Pohon natal raksasa dinyalakan dan bazar akhir tahun digelar. Suasana hangat membuat kostmu semakin dikenal.', 2, 20.5, 450_000, 2, 22), rt: 4, festival: 'natal' },
];

/** Momen yang punya dua jalan: untung uang, atau nama baik lingkungan. */
const CHOICES: Record<string, MomentChoice[]> = {
  arisan_rt: [
    { label: 'Hadir dan ikut arisan', note: 'Kenalan baru, rujukan penyewa, tapi harus iuran.', cash: 300_000, rep: 1, xp: 10, rt: 1 },
    { label: 'Titip salam dan sumbangan', note: 'Tidak sempat hadir; warga tetap menghargai sumbanganmu.', cash: 0, rep: 0, xp: 6, rt: 2 },
  ],
  banjir_kiriman: [
    { label: 'Ikut jaga siaga semalaman', note: 'Capek, tapi warga mengingat kebaikanmu.', cash: 0, rep: 2, xp: 14, rt: 4 },
    { label: 'Kirim karung pasir saja', note: 'Praktis dan murah; warga cukup berterima kasih.', cash: 0, rep: 1, xp: 8, rt: 2 },
  ],
  pasar_kaget: [
    { label: 'Bagi brosur kost', note: 'Calon penyewa tertarik; sedikit uang rujukan.', cash: 250_000, rep: 1, xp: 10, rt: 1 },
    { label: 'Borong jajanan untuk anak kost', note: 'Uang keluar, tapi penghuni senang dan warga ramah.', cash: 0, rep: 3, xp: 12, rt: 2 },
  ],
  kerja_bakti_rt: [
    { label: 'Turun langsung kerja bakti', note: 'Keringat bercucuran, pengurus RT terkesan.', cash: 0, rep: 2, xp: 12, rt: 3 },
    { label: 'Sumbang konsumsi saja', note: 'Praktis; warga tetap senang.', cash: 0, rep: 1, xp: 8, rt: 2 },
  ],
};
for (const m of EXTRA_MOMENTS) { const c = CHOICES[m.id]; if (c) (m as CityMoment).choices = c; }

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
  const date = state.clock.date;
  const seasons = seasonsOn(date);
  const fest = JAKARTA_FESTIVALS.find((f) => seasons.has(f.festival as never) && state.world?.festivalClaims?.[f.festival!] !== date.y);
  if (fest) return fest; // kota Yogyakarta sudah ditangani di atas
  const base: readonly CityMoment[] = [...MOMENTS, ...EXTRA_MOMENTS];
  const pool: readonly CityMoment[] = state.world?.unlockedNorth ? [...base, NORTH_MOMENT] : base;
  return pool[seed % pool.length] ?? MOMENTS[0]!;
}

/** Ambil bonus momen kota di peta (tervalidasi replay & dibatasi 1× per hari permainan). */
export function claimCityMoment(state: GameState, ctx: Ctx, cityId?: CityId, choice?: number): CommandResult {
  const base = cityMomentOf(state, cityId);
  if (!base) return fail('err.moment_claimed');
  if (choice !== undefined && (!base.choices || !base.choices[choice])) return fail('err.bad_choice');
  const pick = base.choices?.[choice ?? 0];
  const moment: CityMoment = pick ? { ...base, cash: pick.cash, rep: pick.rep, xp: pick.xp, ...(pick.rt !== undefined ? { rt: pick.rt } : {}) } : base;
  state.world.lastMomentDay = state.clock.elapsedDays;
  if (moment.festival) state.world.festivalClaims = { ...(state.world.festivalClaims ?? {}), [moment.festival]: state.clock.date.y };
  state.world.rtRep = clamp((state.world.rtRep ?? 0) + (moment.rt ?? 1), 0, 100);
  state.stats.moments = (state.stats.moments ?? 0) + 1;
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

/** Peringkat reputasi lingkungan (kepercayaan warga RT) dan bonus minat calon penghuni (maks. +8%). */
export const RT_RANKS: readonly { min: number; key: string; title: string }[] = [
  { min: 0, key: 'baru', title: 'Warga Baru' },
  { min: 20, key: 'aktif', title: 'Warga Aktif' },
  { min: 40, key: 'pengurus', title: 'Pengurus RT' },
  { min: 60, key: 'tokoh', title: 'Tokoh Kampung' },
  { min: 80, key: 'sesepuh', title: 'Sesepuh Lingkungan' },
];
export const rtRep = (state: Pick<GameState, 'world'>): number => state.world?.rtRep ?? 0;
export const rtRank = (state: Pick<GameState, 'world'>): { key: string; title: string; next: number | null } => {
  const v = rtRep(state);
  const i = RT_RANKS.reduce((acc, r, idx) => (v >= r.min ? idx : acc), 0);
  return { key: RT_RANKS[i]!.key, title: RT_RANKS[i]!.title, next: RT_RANKS[i + 1]?.min ?? null };
};
export const rtProspectBonus = (state: Pick<GameState, 'world'>): number => 1 + (rtRep(state) / 100) * 0.08;

/** Dana Kampung: tempat menyalurkan kekayaan besar untuk kebaikan lingkungan (menaikkan reputasi lingkungan dan nama baik). */
export const DANA_TIERS: readonly { id: number; cost: number; rt: number; rep: number; label: string }[] = [
  { id: 0, cost: 50_000_000, rt: 3, rep: 1, label: 'Perbaikan jalan gang & lampu' },
  { id: 1, cost: 500_000_000, rt: 8, rep: 2, label: 'Beasiswa & pos kesehatan warga' },
  { id: 2, cost: 5_000_000_000, rt: 15, rep: 4, label: 'Gedung serbaguna warga' },
];
export const DANA_COOLDOWN_DAYS = 30;

export const danaCost = (state: GameState, tier: number): number => Math.round((DANA_TIERS[tier]?.cost ?? 0) * Math.max(1, inflationFactorOf(state)));
const inflationFactorOf = (state: GameState): number => inflationFactor(state.clock.elapsedDays);

export function donateDana(state: GameState, tier: number): CommandResult {
  const t = DANA_TIERS[tier];
  if (!t) return fail('err.bad_choice');
  const last = state.world.lastDonateDay;
  if (last !== undefined && state.clock.elapsedDays - last < DANA_COOLDOWN_DAYS) return fail('err.cooldown');
  const cost = danaCost(state, tier);
  if (state.finance.cash < cost) return fail('err.no_cash');
  book(state, { kind: 'expense', category: 'lainnya', amount: cost, note: `dana_kampung_${tier}` });
  state.world.lastDonateDay = state.clock.elapsedDays;
  state.world.rtRep = clamp((state.world.rtRep ?? 0) + t.rt, 0, 100);
  state.reputation = clamp(state.reputation + t.rep, 0, 100);
  addJournal(state, { kind: 'cerita', textKey: 'journal.dana_kampung', params: { label: t.label } });
  return OK;
}
