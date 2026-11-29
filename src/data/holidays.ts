/** Hari libur nasional tetap. (Libur bergerak: Ramadan/Lebaran dst. ditambah di M3.) */
export const FIXED_HOLIDAYS: { m: number; d: number; key: string }[] = [
  { m: 1, d: 1, key: 'holiday.tahun_baru' },
  { m: 5, d: 1, key: 'holiday.hari_buruh' },
  { m: 6, d: 1, key: 'holiday.pancasila' },
  { m: 8, d: 17, key: 'holiday.kemerdekaan' },
  { m: 12, d: 25, key: 'holiday.natal' },
];

export function getHolidayKey(m: number, d: number): string | null {
  return FIXED_HOLIDAYS.find((h) => h.m === m && h.d === d)?.key ?? null;
}
