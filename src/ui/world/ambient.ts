import { inHours } from './crowd';

/** Persentase jendela gedung perkantoran yang menyala menurut jam (kerja siang, lembur sore, sepi larut malam). */
export function officeLitPct(hour: number, weekend = false): number {
  const h = hour;
  let p = h >= 9 && h < 18 ? 70 : h >= 7 && h < 9 ? 45 : h >= 18 && h < 20 ? 55 : h >= 20 && h < 22 ? 28 : h >= 5 && h < 7 ? 18 : 7;
  if (weekend) p *= 0.45;
  return Math.round(p);
}

interface StallNode { el: SVGGElement; hours: [number, number][] }
interface TowerNode { el: SVGGElement }
const stalls = new Map<string, StallNode>();
const towers = new Map<string, TowerNode>();
let bucket = -1;
let weekendLast = false;

export function registerStall(key: string, el: SVGGElement | null, hours: [number, number][]): void {
  if (el) { stalls.set(key, { el, hours }); bucket = -1; } else stalls.delete(key);
}
export function registerTower(key: string, el: SVGGElement | null): void {
  if (el) { towers.set(key, { el }); bucket = -1; } else towers.delete(key);
}

/** Perbarui kios (buka/tutup) dan jendela gedung perkantoran menurut jam; hanya bekerja saat jam berganti tiap setengah jam. */
export function tickAmbient(hour: number, weekend: boolean): void {
  const b = Math.floor(hour * 2) + (weekend ? 100 : 0);
  if (b === bucket) return;
  bucket = b;
  weekendLast = weekend;
  for (const s of stalls.values()) s.el.dataset.open = inHours(hour, s.hours) ? '1' : '0';
  const pct = officeLitPct(hour, weekendLast);
  for (const t of towers.values()) {
    t.el.querySelectorAll<SVGElement>('[data-r]').forEach((w) => w.classList.toggle('lit', Number(w.dataset.r) < pct));
  }
}
