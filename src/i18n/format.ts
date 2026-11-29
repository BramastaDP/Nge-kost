import type { GameDate } from '../engine/calendar';
import { parseIso, weekday } from '../engine/calendar';
import { registerFormatter, t } from './index';

export function formatRupiah(n: number): string {
  const s = Math.abs(Math.round(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${n < 0 ? '-' : ''}Rp ${s}`;
}

/** "Senin, 5 Januari 2026" */
export function formatDate(d: GameDate): string {
  return `${t(`date.day.${weekday(d)}`)}, ${d.d} ${t(`date.month.${d.m}`)} ${d.y}`;
}

export function formatDateShort(d: GameDate): string {
  return `${d.d} ${t(`date.month.${d.m}`).slice(0, 3)} ${d.y}`;
}

/** "2026-03" -> "Maret 2026" */
export function formatPeriod(p: string): string {
  const [y, m] = p.split('-');
  return `${t(`date.month.${Number(m)}`)} ${y}`;
}


registerFormatter('rp', (v) => formatRupiah(Number(v)));
registerFormatter('date', (v) => formatDate(parseIso(String(v))));
registerFormatter('period', (v) => formatPeriod(String(v)));
registerFormatter('t', (v) => t(String(v)));
