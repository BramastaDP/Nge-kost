import { addDays, compareDate, diffDays, type GameDate } from '../engine/calendar';

export type SeasonId =
  | 'hujan' | 'kemarau' | 'ramadan' | 'lebaran' | 'idul_adha' | 'tahun_ajaran' | 'ujian'
  | 'natal' | 'imlek' | 'nyepi' | 'agustusan' | 'akhir_tahun';

export const SEASON_IDS: SeasonId[] = [
  'hujan', 'kemarau', 'ramadan', 'lebaran', 'idul_adha', 'tahun_ajaran', 'ujian',
  'natal', 'imlek', 'nyepi', 'agustusan', 'akhir_tahun',
];

/**
 * Hari raya Islam dihitung PERKIRAAN dari Idul Fitri 2026 (20 Maret) dengan tahun hijriah ±354,37 hari.
 * Penetapan resmi (sidang isbat) bisa beda ±1–2 hari; cukup untuk kebutuhan simulasi.
 */
const EID_2026 = Date.UTC(2026, 2, 20);
const LUNAR_YEAR = 354.367;
const MS = 86_400_000;

function toDate(ms: number): GameDate {
  const d = new Date(ms);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() };
}

/** Idul Fitri yang jatuh pada tahun masehi `year` (bisa dua kali dalam satu tahun, bisa nol). */
export function idulFitriIn(year: number): GameDate[] {
  const out: GameDate[] = [];
  for (let n = -20; n <= 80; n++) {
    const d = toDate(EID_2026 + Math.round(n * LUNAR_YEAR) * MS);
    if (d.y === year) out.push(d);
  }
  return out;
}

const IMLEK: Record<number, [number, number]> = {
  2026: [2, 17], 2027: [2, 6], 2028: [1, 26], 2029: [2, 13], 2030: [2, 3],
  2031: [1, 23], 2032: [2, 11], 2033: [1, 31], 2034: [2, 19], 2035: [2, 8],
};

const near = (date: GameDate, target: GameDate, before: number, after: number): boolean => {
  const d = diffDays(date, target);
  return d >= -before && d <= after;
};

/** Musim dan peristiwa kalender pada suatu tanggal. */
export function seasonsOn(date: GameDate): Set<SeasonId> {
  const key = date.y * 10000 + date.m * 100 + date.d;
  const hit = seasonCache.get(key);
  if (hit) return new Set(hit);
  const s = computeSeasons(date);
  if (seasonCache.size > 800) seasonCache.clear();
  seasonCache.set(key, s);
  return new Set(s);
}

const seasonCache = new Map<number, Set<SeasonId>>();

function computeSeasons(date: GameDate): Set<SeasonId> {
  const s = new Set<SeasonId>();
  const { y, m, d } = date;
  if (m >= 11 || m <= 3) s.add('hujan');
  if (m >= 6 && m <= 9) s.add('kemarau');
  if ((m === 7 && d >= 10) || m === 8 || (m === 9 && d <= 10)) s.add('tahun_ajaran');
  if ((m === 6 && d <= 25) || (m === 12 && d <= 20) || (m === 1 && d >= 10 && d <= 25)) s.add('ujian');
  if (m === 12 && d >= 20 && d <= 26) s.add('natal');
  if ((m === 12 && d >= 26) || (m === 1 && d <= 2)) s.add('akhir_tahun');
  if (m === 8 && d >= 8 && d <= 18) s.add('agustusan');
  if (m === 3 && d >= 12 && d <= 28) s.add('nyepi');
  const imlek = IMLEK[y];
  if (imlek && near(date, { y, m: imlek[0], d: imlek[1] }, 3, 2)) s.add('imlek');

  for (const yr of [y - 1, y, y + 1]) {
    for (const eid of idulFitriIn(yr)) {
      if (near(date, addDays(eid, -29), 0, 28)) s.add('ramadan'); // 1 Ramadan .. malam takbiran
      if (near(date, eid, 7, 6)) s.add('lebaran'); // mudik .. arus balik
      if (near(date, addDays(eid, 68), 1, 1)) s.add('idul_adha');
    }
  }
  return s;
}

const fractionCache = new Map<string, number>();

/** Perkiraan porsi hari dalam setahun saat salah satu musim aktif (rata-rata 2026–2028). */
export function seasonFraction(ids: SeasonId[]): number {
  const key = [...ids].sort().join(',');
  const hit = fractionCache.get(key);
  if (hit !== undefined) return hit;
  let on = 0;
  let total = 0;
  for (let d = { y: 2026, m: 1, d: 1 } as GameDate; d.y < 2029; d = addDays(d, 1)) {
    const now = seasonsOn(d);
    if (ids.some((i) => now.has(i))) on++;
    total++;
  }
  const f = on / total;
  fractionCache.set(key, f);
  return f;
}

/**
 * Pengali bobot kejadian musiman: jendela yang sempit (Lebaran, Natal) dapat dorongan besar
 * supaya tidak tenggelam di antara kejadian lain; musim panjang (hujan) hampir tidak didorong.
 */
export function seasonWeightMult(ids: SeasonId[]): number {
  const f = seasonFraction(ids);
  return f <= 0 ? 1 : Math.min(14, Math.max(1, 0.5 / f));
}

export const isInSeason = (date: GameDate, id: SeasonId): boolean => seasonsOn(date).has(id);

/** Pengali kedatangan calon penghuni menurut musim: tahun ajaran baru rebutan, Lebaran sepi. */
export function seasonProspectMult(date: GameDate): number {
  return seasonEffects(date).reduce((m, e) => m * e.prospect, 1);
}

/** Pengaruh tiap musim ke kedatangan calon (1 = tak berpengaruh). */
const SEASON_PROSPECT: Partial<Record<SeasonId, number>> = { tahun_ajaran: 2, lebaran: 0.3, ramadan: 0.8, akhir_tahun: 0.7 };

/** Musim yang sedang berlangsung beserta pengaruhnya; yang berpengaruh besar ke calon diurutkan lebih dulu. */
export function seasonEffects(date: GameDate): { id: SeasonId; prospect: number }[] {
  return [...seasonsOn(date)]
    .map((id) => ({ id, prospect: SEASON_PROSPECT[id] ?? 1 }))
    .sort((a, b) => Math.abs(Math.log(b.prospect)) - Math.abs(Math.log(a.prospect)));
}

export { compareDate };
