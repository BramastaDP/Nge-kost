/** Keramaian kota (0..1) menurut jam permainan: ramai saat berangkat dan pulang kerja, sepi larut malam. */
export function crowdAt(hour: number, weekend = false): number {
  const g = (mu: number, sigma: number): number => Math.exp(-Math.pow((hour - mu) / sigma, 2) / 2);
  const rush = weekend ? 0.3 : 0.62;
  let c = 0.3 + rush * g(7.6, 1.2) + (weekend ? 0.2 : 0.6) * g(17.6, 1.6) + 0.22 * g(12.3, 0.9) + (weekend ? 0.25 : 0) * g(10.5, 2.2);
  if (hour >= 23 || hour < 4.5) c = Math.min(c, 0.1 + 0.1 * g(23.2, 0.5));
  else if (hour < 5.5) c = Math.min(c, 0.18);
  return Math.max(0.05, Math.min(1, c));
}

/** Apakah jam `hour` jatuh dalam salah satu rentang (rentang boleh melewati tengah malam, mis. [22, 5]). */
export function inHours(hour: number, ranges: [number, number][] | undefined): boolean {
  if (!ranges || ranges.length === 0) return true;
  return ranges.some(([a, b]) => (a <= b ? hour >= a && hour < b : hour >= a || hour < b));
}

/** Jam buka kios/warung: [mulai, selesai) dalam jam permainan. */
export const STALL_HOURS: Record<string, [number, number][]> = {
  sarapan: [[5, 11]],
  kopi: [[6, 23]],
  malam: [[17, 24], [0, 1]],
};
