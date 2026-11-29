/** PRNG seeded (mulberry32). State disimpan di GameState supaya save/load deterministik. */
export interface RngState {
  s: number;
}

/** Ubah string seed jadi angka 32-bit (FNV-1a). */
export function hashSeed(seed: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function createRngState(seed: string): RngState {
  return { s: hashSeed(seed) | 0 };
}

export class Rng {
  constructor(private readonly st: RngState) {}

  /** Float [0,1). */
  next(): number {
    this.st.s = (this.st.s + 0x6d2b79f5) | 0;
    let t = this.st.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Integer [min,max] inklusif. */
  int(min: number, max: number): number {
    return min + Math.floor(this.next() * (max - min + 1));
  }

  float(min: number, max: number): number {
    return min + this.next() * (max - min);
  }

  chance(p: number): boolean {
    return this.next() < p;
  }

  pick<T>(items: readonly T[]): T {
    if (items.length === 0) throw new Error('Rng.pick: array kosong');
    return items[Math.floor(this.next() * items.length)] as T;
  }

  /** Pilih berdasarkan bobot. */
  weighted<T>(items: readonly (readonly [T, number])[]): T {
    const total = items.reduce((a, [, w]) => a + w, 0);
    let r = this.next() * total;
    for (const [item, w] of items) {
      r -= w;
      if (r < 0) return item;
    }
    return (items[items.length - 1] as readonly [T, number])[0];
  }
}
