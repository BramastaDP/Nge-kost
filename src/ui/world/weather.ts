import { seasonsOn, type SeasonId } from '../../data/calendar';
import type { GameDate } from '../../engine/calendar';
import { hashStr } from '../scene/activity';

/** Cuaca tampilan: murni dan deterministik dari tanggal, jam, dan bendera, jadi tidak memengaruhi simulasi. */
export interface Weather {
  /** 0 cerah … 1 hujan deras. */
  rain: number;
  /** Petir hanya saat hujan deras di hari berbadai. */
  storm: boolean;
  /** 0 … 1 kabut tipis di pagi hari atau sesudah hujan. */
  fog: number;
  flood: boolean;
  blackout: boolean;
  /** Musim perayaan yang menghias kota. */
  festive: SeasonId[];
}

const FESTIVE: SeasonId[] = ['agustusan', 'ramadan', 'lebaran', 'natal', 'imlek'];

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

export function weatherAt(date: GameDate, hour: number, flags: { banjir?: boolean; mati_listrik?: boolean } = {}): Weather {
  const seasons = seasonsOn(date);
  const rainySeason = seasons.has('hujan');
  const h = hashStr(`cuaca${date.y}-${date.m}-${date.d}`);

  // Musim hujan: hujan di sebagian besar hari, tapi hanya beberapa jam (siang-sore), bukan sepanjang hari.
  const rainsToday = (h % 100) / 100 < (rainySeason ? 0.55 : 0.06);
  const start = 12 + ((h >> 3) % 6);
  const dur = 1.5 + ((h >> 6) % 30) / 10;
  const ramp = rainsToday ? clamp01((hour - start) / 0.4) * clamp01((start + dur - hour) / 0.5) : 0;
  const strength = 0.5 + 0.5 * (((h >> 9) % 100) / 100);
  let rain = ramp * strength;
  if (flags.banjir) rain = Math.max(rain, 0.9);

  const storm = rain > 0.7 && ((h >> 12) % 100) < 35;

  // Kabut pagi (paling tebal subuh) dan sisa kabut sesudah hujan.
  const morning = clamp01((8.5 - hour) / 3.5) * (hour >= 4 ? 1 : 0);
  const afterRain = rainsToday && hour > start + dur && hour < start + dur + 2 ? 0.25 : 0;
  const fog = clamp01((rainySeason ? 0.35 : 0.1) * morning + afterRain);

  return {
    rain: clamp01(rain),
    storm,
    fog,
    flood: !!flags.banjir,
    blackout: !!flags.mati_listrik,
    festive: FESTIVE.filter((s) => seasons.has(s)),
  };
}

/** Posisi matahari menentukan arah dan panjang bayangan: pagi dari kanan (bayangan ke kiri), sore dari kiri. */
export function sunAt(hour: number): { dx: number; dy: number; scale: number; alpha: number } {
  const t = clamp01((hour - 6) / 12); // 0 fajar … 1 senja
  const angle = t * 2 - 1; // -1 … 1
  const low = Math.abs(angle); // 1 = matahari rendah
  const daylight = hour > 5.5 && hour < 18.8 ? 1 : 0;
  return {
    dx: angle * 30,
    dy: 3 + low * 6,
    scale: 0.55 + 0.95 * Math.pow(low, 1.4),
    alpha: daylight * (0.1 + 0.1 * low),
  };
}

/** Warna suasana (dini hari, jam emas, senja) untuk lapisan penyetel warna. alpha 0 di siang bolong dan malam. */
export function gradeAt(hour: number): { color: string; alpha: number } {
  if (hour >= 5 && hour < 8) return { color: '255,150,110', alpha: 0.2 * clamp01((8 - hour) / 3) };
  if (hour >= 15.5 && hour < 18.2) return { color: '255,185,80', alpha: 0.22 * clamp01((hour - 15.5) / 2.2) };
  if (hour >= 18.2 && hour < 19.8) return { color: '150,100,200', alpha: 0.2 * clamp01((19.8 - hour) / 1.6) };
  return { color: '0,0,0', alpha: 0 };
}

/** Urai warna `#rrggbb` atau `rgb(r,g,b)` (palet langit memakai keduanya). */
export function parseColor(c: string): [number, number, number] {
  const m = /^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/.exec(c.trim());
  if (m) return [Number(m[1]), Number(m[2]), Number(m[3])];
  const n = parseInt(c.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Warna langit yang meredup dan keabu-abuan saat hujan. Tanpa hujan, warna dikembalikan apa adanya. */
export function tintSky(color: string, rain: number): string {
  const k = clamp01(rain) * 0.5;
  if (k <= 0) return color;
  const [r, g, b] = parseColor(color);
  const mixc = (v: number, grey: number): number => Math.round(v * (1 - k) + grey * k);
  return `rgb(${mixc(r, 120)},${mixc(g, 132)},${mixc(b, 146)})`;
}
