/** Proyeksi isometrik 2:1. x ke kanan-bawah, y ke kiri-bawah, z ke atas (piksel). */
export const TW = 64;
export const TH = 32;

export interface Pt {
  sx: number;
  sy: number;
}

export function project(x: number, y: number, z = 0): Pt {
  return { sx: ((x - y) * TW) / 2, sy: ((x + y) * TH) / 2 - z };
}

export function points(list: readonly (readonly [number, number, number])[]): string {
  return list
    .map(([x, y, z]) => {
      const p = project(x, y, z);
      return `${round(p.sx)},${round(p.sy)}`;
    })
    .join(' ');
}

const round = (n: number): number => Math.round(n * 100) / 100;

/** Wajah kotak yang terlihat: atas, depan-kiri (sisi +y), depan-kanan (sisi +x). */
export function boxFaces(x: number, y: number, w: number, d: number, h: number, z0 = 0) {
  const z1 = z0 + h;
  return {
    top: points([[x, y, z1], [x + w, y, z1], [x + w, y + d, z1], [x, y + d, z1]]),
    left: points([[x, y + d, z0], [x + w, y + d, z0], [x + w, y + d, z1], [x, y + d, z1]]),
    right: points([[x + w, y, z0], [x + w, y + d, z0], [x + w, y + d, z1], [x + w, y, z1]]),
  };
}

/** Urutan gambar (painter's algorithm): yang lebih dekat ke penonton digambar belakangan. */
export function depthKey(o: { x: number; y: number; w: number; d: number }): number {
  return o.x + o.w + o.y + o.d;
}

/** Titik tengah sebuah petak di layar. */
export function tileCenter(x: number, y: number): Pt {
  return project(x + 0.5, y + 0.5);
}

/** Layar → koordinat petak (z = 0). */
export function unproject(sx: number, sy: number): { x: number; y: number } {
  const a = (2 * sx) / TW; // x - y
  const b = (2 * sy) / TH; // x + y
  return { x: (a + b) / 2, y: (b - a) / 2 };
}

export function shade(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number): number => Math.max(0, Math.min(255, Math.round(v * f)));
  const r = c((n >> 16) & 255);
  const g = c((n >> 8) & 255);
  const b = c(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}
