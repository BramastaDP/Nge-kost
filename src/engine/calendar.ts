/** Kalender murni (angka). Nama hari/bulan ada di i18n. */
export interface GameDate {
  y: number;
  m: number; // 1-12
  d: number; // 1-31
}

const MS_DAY = 86_400_000;

export function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

const toUtc = (d: GameDate): number => Date.UTC(d.y, d.m - 1, d.d);

function fromUtc(ms: number): GameDate {
  const x = new Date(ms);
  return { y: x.getUTCFullYear(), m: x.getUTCMonth() + 1, d: x.getUTCDate() };
}

export function addDays(date: GameDate, n: number): GameDate {
  return fromUtc(toUtc(date) + n * MS_DAY);
}

/** Tambah bulan; hari dipotong ke akhir bulan bila perlu. */
export function addMonths(date: GameDate, n: number): GameDate {
  const idx = date.y * 12 + (date.m - 1) + n;
  const y = Math.floor(idx / 12);
  const m = (idx % 12 + 12) % 12 + 1;
  return { y, m, d: Math.min(date.d, daysInMonth(y, m)) };
}

/** a - b dalam hari. */
export function diffDays(a: GameDate, b: GameDate): number {
  return Math.round((toUtc(a) - toUtc(b)) / MS_DAY);
}

/** Jumlah bulan penuh dari `from` sampai `to`. */
export function monthsBetween(from: GameDate, to: GameDate): number {
  let n = (to.y - from.y) * 12 + (to.m - from.m);
  if (to.d < from.d) n -= 1;
  return n;
}

/** 0 = Minggu ... 6 = Sabtu. */
export function weekday(date: GameDate): number {
  return new Date(toUtc(date)).getUTCDay();
}

export function compareDate(a: GameDate, b: GameDate): number {
  return a.y - b.y || a.m - b.m || a.d - b.d;
}

export const sameDay = (a: GameDate, b: GameDate): boolean => compareDate(a, b) === 0;

const pad = (n: number): string => String(n).padStart(2, '0');

/** "2026-03" */
export function periodOf(date: GameDate): string {
  return `${date.y}-${pad(date.m)}`;
}

export function prevPeriod(date: GameDate): string {
  return periodOf(addMonths({ ...date, d: 1 }, -1));
}

/** "2026-03-07" */
export function isoDate(date: GameDate): string {
  return `${date.y}-${pad(date.m)}-${pad(date.d)}`;
}

export function parseIso(s: string): GameDate {
  const [y, m, d] = s.split('-').map(Number);
  return { y: y ?? 1970, m: m ?? 1, d: d ?? 1 };
}
