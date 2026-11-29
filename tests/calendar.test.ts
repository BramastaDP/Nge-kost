import { describe, expect, it } from 'vitest';
import { addDays, addMonths, daysInMonth, diffDays, monthsBetween, periodOf, prevPeriod, weekday } from '../src/engine/calendar';

describe('calendar', () => {
  it('menangani tahun kabisat', () => {
    expect(daysInMonth(2028, 2)).toBe(29);
    expect(daysInMonth(2026, 2)).toBe(28);
    expect(addDays({ y: 2028, m: 2, d: 28 }, 1)).toEqual({ y: 2028, m: 2, d: 29 });
  });
  it('lintas bulan dan tahun', () => {
    expect(addDays({ y: 2026, m: 12, d: 31 }, 1)).toEqual({ y: 2027, m: 1, d: 1 });
    expect(addDays({ y: 2026, m: 3, d: 1 }, -1)).toEqual({ y: 2026, m: 2, d: 28 });
  });
  it('addMonths memotong hari ke akhir bulan', () => {
    expect(addMonths({ y: 2026, m: 1, d: 31 }, 1)).toEqual({ y: 2026, m: 2, d: 28 });
    expect(addMonths({ y: 2026, m: 1, d: 15 }, -2)).toEqual({ y: 2025, m: 11, d: 15 });
  });
  it('hari dalam seminggu', () => {
    expect(weekday({ y: 2026, m: 1, d: 5 })).toBe(1); // Senin
    expect(weekday({ y: 2026, m: 8, d: 17 })).toBe(1);
  });
  it('selisih hari dan bulan', () => {
    expect(diffDays({ y: 2026, m: 3, d: 1 }, { y: 2026, m: 2, d: 1 })).toBe(28);
    expect(monthsBetween({ y: 2026, m: 1, d: 15 }, { y: 2026, m: 3, d: 14 })).toBe(1);
    expect(monthsBetween({ y: 2026, m: 1, d: 15 }, { y: 2026, m: 3, d: 15 })).toBe(2);
  });
  it('periode', () => {
    expect(periodOf({ y: 2026, m: 3, d: 9 })).toBe('2026-03');
    expect(prevPeriod({ y: 2026, m: 1, d: 1 })).toBe('2025-12');
  });
});
