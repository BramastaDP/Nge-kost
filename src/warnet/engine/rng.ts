/** RNG bersemai (mulberry32). Status disimpan di `state.rng` supaya simulasi deterministik dan bisa disimpan. */
export interface HasRng { rng: number }

export function rand(s: HasRng): number {
  s.rng = (s.rng + 0x6d2b79f5) | 0;
  let t = s.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const chance = (s: HasRng, p: number): boolean => rand(s) < p;
export const randInt = (s: HasRng, a: number, b: number): number => a + Math.floor(rand(s) * (b - a + 1));
export const pick = <T,>(s: HasRng, arr: readonly T[]): T => arr[Math.floor(rand(s) * arr.length)]!;
/** Poisson sederhana (Knuth) untuk laju kecil. */
export function poisson(s: HasRng, lambda: number): number {
  const L = Math.exp(-lambda);
  let k = 0; let p = 1;
  do { k++; p *= rand(s); } while (p > L && k < 20);
  return k - 1;
}
export function seedFrom(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h | 0;
}
