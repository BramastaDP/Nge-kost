/** Proyeksi isometrik 2:1. gx bertambah ke kanan-bawah, gy ke kiri-bawah. */
export const TW = 128;
export const TH = 64;
export const FH = 76; // tinggi satu lantai bangunan
export const OX = 900;
export const OY = 340;
export const VBW = 1800;
export const VBH = 1300;
export const GRID = 14;

export type Pt = [number, number];
export const P = (gx: number, gy: number, z = 0): Pt => [((gx - gy) * TW) / 2 + OX, ((gx + gy) * TH) / 2 + OY - z];
/** Koordinat lokal (tanpa titik asal) untuk objek bergerak. */
export const L = (gx: number, gy: number, z = 0): Pt => [((gx - gy) * TW) / 2, ((gx + gy) * TH) / 2 - z];
export const pts = (a: Pt[]): string => a.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');

const hex = (c: string): [number, number, number] => {
  const h = c.replace('#', '');
  const f = h.length === 3 ? h.split('').map((x) => x + x).join('') : h;
  return [parseInt(f.slice(0, 2), 16), parseInt(f.slice(2, 4), 16), parseInt(f.slice(4, 6), 16)];
};
export function mix(a: string, b: string, t: number): string {
  const x = hex(a); const y = hex(b);
  const m = (i: number) => Math.round(x[i]! + (y[i]! - x[i]!) * t).toString(16).padStart(2, '0');
  return `#${m(0)}${m(1)}${m(2)}`;
}
export const shade = (c: string, f: number): string => (f < 0 ? mix(c, '#000000', -f) : mix(c, '#ffffff', f));

export interface Tone { night: boolean; c: (hexColor: string) => string }
/** Warna mengikuti waktu: malam dicampur biru tua. */
export const toneOf = (night: boolean, dusk = false): Tone => ({ night, c: (h) => (night ? mix(h, '#18245a', 0.42) : dusk ? mix(h, '#ff9a5a', 0.14) : h) });
