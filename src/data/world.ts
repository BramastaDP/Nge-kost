/**
 * Peta kawasan. Semua isi dunia ada di sini sebagai data, jadi menambah kawasan
 * atau bangunan tidak menyentuh kode penggambaran.
 *
 * Kode petak: . rumput  = trotoar  # jalan  ~ air  s pasir  d tanah kosong
 *             p taman  g lapangan  x kawasan terkunci
 */
export const WORLD_W = 28;
export const WORLD_H = 22;
export const DISTRICT_NAME = 'Gang Mawar, Tepi Danau';

export type WorldType =
  | 'house' | 'campus' | 'school' | 'cinema' | 'shop' | 'locked' | 'rival' | 'bridge';

export interface WorldBuilding {
  id: string;
  type: WorldType;
  x: number;
  y: number;
  w: number;
  d: number;
  h: number;
  wall: string;
  roof?: string; // bila ada: atap limas; bila tidak: atap datar
  label?: string;
  sub?: string;
}

export interface Lot {
  id: string;
  x: number;
  y: number;
  w: number;
  d: number;
  name: string;
  price: number; // Rupiah
}

export interface Landmark {
  id: string;
  x: number;
  y: number;
  z: number;
  text: string;
  tone: 'green' | 'dark' | 'blue' | 'red' | 'lock';
}

/** Lokasi kost milik pemain (tepi kiri-atas bangunan). Lebar mengikuti jumlah kamar per lantai. */
export const KOST_SPOT = { x: 6, y: 7, d: 2 } as const;

export const LOTS: Lot[] = [
  { id: 'lot_belakang', x: 9, y: 5, w: 2, d: 2, name: 'Tanah belakang kost', price: 40_000_000 },
  { id: 'lot_pojok', x: 9, y: 14, w: 2, d: 2, name: 'Tanah pojok jalan', price: 75_000_000 },
  { id: 'lot_ujung', x: 11, y: 17, w: 2, d: 3, name: 'Tanah ujung jalan', price: 60_000_000 },
  { id: 'lot_c1', x: 17, y: 1, w: 2, d: 2, name: 'Kavling Blok C1', price: 45_000_000 },
  { id: 'lot_c2', x: 20, y: 1, w: 2, d: 2, name: 'Kavling Blok C2', price: 48_000_000 },
  { id: 'lot_c3', x: 23, y: 1, w: 2, d: 2, name: 'Kavling Blok C3', price: 52_000_000 },
  { id: 'lot_c4', x: 25, y: 4, w: 2, d: 2, name: 'Kavling Blok C4', price: 58_000_000 },
];

/** Lahan parkir milik kost (belum dibangun). */
export const PARKING = { x: 11, y: 7, w: 2, d: 2 } as const;

export const BUILDINGS: WorldBuilding[] = [
  // Kawasan baru (terkunci)
  { id: 'lk1', type: 'locked', x: 0, y: 0, w: 2, d: 2, h: 70, wall: '#4a5058' },
  { id: 'lk2', type: 'locked', x: 3, y: 0, w: 3, d: 2, h: 52, wall: '#454b53' },
  { id: 'lk3', type: 'locked', x: 7, y: 0, w: 2, d: 3, h: 84, wall: '#4a5058' },
  { id: 'lk4', type: 'locked', x: 10, y: 1, w: 2, d: 2, h: 60, wall: '#41474f' },
  { id: 'lk5', type: 'locked', x: 0, y: 3, w: 3, d: 1, h: 36, wall: '#525a63' },
  // Rumah warga & saingan
  { id: 'h1', type: 'house', x: 0, y: 5, w: 2, d: 2, h: 16, wall: '#e8c58c', roof: '#c0392b' },
  { id: 'h2', type: 'house', x: 3, y: 5, w: 2, d: 2, h: 18, wall: '#c9d9e8', roof: '#e67e22' },
  { id: 'rv1', type: 'rival', x: 3, y: 7, w: 2, d: 1, h: 26, wall: '#f1e3c8', roof: '#8e6bbf', label: 'Kost Pak Joko', sub: 'Saingan' },
  { id: 'h3', type: 'house', x: 11, y: 12, w: 2, d: 2, h: 16, wall: '#d9e8c9', roof: '#2e8b6a' },
  { id: 'h4', type: 'house', x: 8, y: 12, w: 2, d: 1, h: 14, wall: '#f0d6c0', roof: '#d35400' },
  { id: 'h5', type: 'house', x: 16, y: 15, w: 2, d: 2, h: 16, wall: '#e5d4f0', roof: '#c0392b' },
  { id: 'h6', type: 'house', x: 12, y: 3, w: 1, d: 2, h: 14, wall: '#c9d9e8', roof: '#2e8b6a' },
  // Fasilitas kawasan
  { id: 'sd', type: 'school', x: 1, y: 12, w: 3, d: 2, h: 24, wall: '#d7c8e6', roof: '#3b6ea5', label: 'SD Negeri 07' },
  { id: 'kampus', type: 'campus', x: 16, y: 5, w: 4, d: 3, h: 40, wall: '#ece0c6', label: 'Universitas Nusantara', sub: 'Blok B' },
  { id: 'bioskop', type: 'cinema', x: 16, y: 12, w: 3, d: 2, h: 28, wall: '#b9c7d1', label: 'Bioskop & Foodcourt', sub: 'Level 25 • Rp 1,2M' },
  { id: 'warung', type: 'shop', x: 7, y: 11, w: 1, d: 1, h: 12, wall: '#f6efe0', roof: '#e8794f', label: 'Warung Bu Tini' },
  { id: 'jembatan', type: 'bridge', x: 17, y: 17, w: 10, d: 1, h: 6, wall: '#c9b79a', label: 'Jembatan', sub: 'Level 50 • Rp 15M' },
];

export const TREES: [number, number][] = [
  [5, 4], [6, 11], [9, 11], [12, 11], [3, 9], [4, 15], [6, 16], [7, 14], [8, 17],
  [13, 5], [13, 14], [15, 3], [15, 8], [15, 13], [20, 4], [21, 8], [24, 7], [22, 11],
  [19, 16], [1, 8], [27, 8], [13, 20], [10, 20], [2, 20],
];

export const LANDMARKS: Landmark[] = [
  { id: 'cross', x: 14.5, y: 10.5, z: 6, text: 'PEREMPATAN', tone: 'dark' },
  { id: 'danau', x: 23, y: 15, z: 4, text: 'TEPI DANAU', tone: 'blue' },
  { id: 'blokb', x: 18, y: 4.2, z: 58, text: 'BLOK B', tone: 'red' },
  { id: 'blokc', x: 26, y: 0.6, z: 20, text: 'BLOK C', tone: 'red' },
  { id: 'baru', x: 5, y: 2, z: 100, text: 'KAWASAN BARU • SEGERA HADIR', tone: 'lock' },
  { id: 'taman', x: 7, y: 14, z: 10, text: 'TAMAN WARGA', tone: 'green' },
  { id: 'lapangan', x: 2.5, y: 17.5, z: 4, text: 'LAPANGAN', tone: 'green' },
];

export const WORLD_TEXT_KEYS = {
  lot: 'world.type.lot',
  locked: 'world.type.locked',
} as const;

// ---- Grid ----

export function buildGrid(): string[][] {
  const g = Array.from({ length: WORLD_H }, () => Array<string>(WORLD_W).fill('.'));
  const fill = (x: number, y: number, w: number, d: number, c: string): void => {
    for (let yy = y; yy < y + d; yy++) for (let xx = x; xx < x + w; xx++) if (g[yy]?.[xx] !== undefined) g[yy]![xx] = c;
  };
  fill(0, 0, 13, 4, 'x');
  fill(19, 12, 9, 10, 's');
  fill(20, 13, 8, 9, '~');
  fill(13, 0, 1, WORLD_H, '=');
  fill(15, 0, 1, WORLD_H, '=');
  fill(0, 9, WORLD_W, 1, '=');
  fill(0, 11, WORLD_W, 1, '=');
  fill(14, 0, 1, WORLD_H, '#');
  fill(0, 10, WORLD_W, 1, '#');
  for (const l of LOTS) fill(l.x, l.y, l.w, l.d, 'd');
  fill(PARKING.x, PARKING.y, PARKING.w, PARKING.d, 'd');
  fill(5, 12, 3, 3, 'p');
  fill(0, 15, 4, 5, 'g');
  return g;
}

export type RoadAxis = 'x' | 'y' | 'cross';

export function roadAxis(g: string[][], x: number, y: number): RoadAxis {
  const r = (xx: number, yy: number): boolean => g[yy]?.[xx] === '#';
  const horiz = r(x - 1, y) || r(x + 1, y);
  const vert = r(x, y - 1) || r(x, y + 1);
  return horiz && vert ? 'cross' : vert ? 'y' : 'x';
}


// ---- Penghuni kota: lampu, perabot jalan, pejalan kaki ----

export interface Rect {
  x: number;
  y: number;
  w: number;
  d: number;
}

/** Semua tapak yang tak boleh ditimpa benda kecil (bangunan, lahan, parkir, dan kost selebar maksimal 5 kamar). */
export function solidFootprints(): Rect[] {
  return [
    ...BUILDINGS.map((b) => ({ x: b.x, y: b.y, w: b.w, d: b.d })),
    ...LOTS.map((l) => ({ x: l.x, y: l.y, w: l.w, d: l.d })),
    { x: PARKING.x, y: PARKING.y, w: PARKING.w, d: PARKING.d },
    { x: KOST_SPOT.x, y: KOST_SPOT.y, w: 5, d: KOST_SPOT.d },
  ];
}

const inside = (r: Rect, x: number, y: number, margin = 0): boolean =>
  x >= r.x - margin && x < r.x + r.w + margin && y >= r.y - margin && y < r.y + r.d + margin;

/** Hash kecil yang stabil untuk pilihan "acak" yang tetap sama tiap kali. */
function tileHash(x: number, y: number, salt: number): number {
  let h = (x * 73856093) ^ (y * 19349663) ^ (salt * 83492791);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

/** Lampu jalan di pinggir trotoar: tiap 3 petak, sisi luar saja, kecuali di perempatan. */
let lampCache: [number, number][] | null = null;
export function lampPositions(): [number, number][] {
  if (lampCache) return lampCache;
  const g = buildGrid();
  const solid = solidFootprints();
  const out: [number, number][] = [];
  for (let y = 0; y < WORLD_H; y++) {
    for (let x = 0; x < WORLD_W; x++) {
      if (g[y]![x] !== '=') continue;
      const crossing = x >= 13 && x <= 15 && y >= 9 && y <= 11;
      if (crossing) continue;
      const horizontal = y === 9 || y === 11;
      const outer = horizontal ? y === 9 && x % 3 === 1 || y === 11 && x % 3 === 2 : x === 13 && y % 3 === 1 || x === 15 && y % 3 === 2;
      if (!outer) continue;
      if (solid.some((r) => inside(r, x, y))) continue;
      out.push([x + 0.5, y + 0.5]);
    }
  }
  lampCache = out;
  return out;
}

export type PropKind = 'bush' | 'bench' | 'bin';
export interface Prop {
  kind: PropKind;
  x: number;
  y: number;
}

/** Semak, tempat sampah, dan bangku: di rumput dekat trotoar atau di taman, tak menimpa apa pun. */
let propCache: Prop[] | null = null;
export function propList(): Prop[] {
  if (propCache) return propCache;
  const g = buildGrid();
  const solid = solidFootprints();
  const trees = new Set(TREES.map(([x, y]) => `${x},${y}`));
  const out: Prop[] = [];
  const near = (x: number, y: number, ch: string): boolean => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => g[y + dy!]?.[x + dx!] === ch);
  for (let y = 0; y < WORLD_H; y++) {
    for (let x = 0; x < WORLD_W; x++) {
      const c = g[y]![x];
      if ((c !== '.' && c !== 'p') || solid.some((r) => inside(r, x, y, 0)) || trees.has(`${x},${y}`)) continue;
      const h = tileHash(x, y, 7);
      if (c === 'p' && h % 3 === 0) out.push({ kind: 'bench', x: x + 0.5, y: y + 0.5 });
      else if (c === '.' && near(x, y, '=') && h % 3 === 0) out.push({ kind: 'bush', x: x + 0.5, y: y + 0.5 });
      else if (c === '.' && near(x, y, '=') && h % 9 === 1) out.push({ kind: 'bin', x: x + 0.5, y: y + 0.5 });
    }
  }
  propCache = out;
  return out;
}

export interface Walker {
  id: string;
  /** Ujung-ujung jalur (koordinat petak), berjalan bolak-balik. */
  from: [number, number];
  to: [number, number];
  /** Detik sekali jalan. */
  dur: number;
  delay: number;
  shirt: string;
}

/** Pejalan kaki di sepanjang trotoar. */
export const WALKERS: Walker[] = [
  { id: 'w1', from: [0.5, 11.5], to: [12.5, 11.5], dur: 36, delay: 0, shirt: '#e8794f' },
  { id: 'w2', from: [12.5, 9.5], to: [1.5, 9.5], dur: 42, delay: -14, shirt: '#3b9585' },
  { id: 'w3', from: [16.5, 9.5], to: [27.5, 9.5], dur: 40, delay: -6, shirt: '#5b7c99' },
  { id: 'w4', from: [27.5, 11.5], to: [16.5, 11.5], dur: 34, delay: -20, shirt: '#d9534f' },
  { id: 'w5', from: [13.5, 0.5], to: [13.5, 8.5], dur: 28, delay: -9, shirt: '#f6d36b' },
  { id: 'w6', from: [15.5, 8.5], to: [15.5, 0.5], dur: 30, delay: -3, shirt: '#8e6bbf' },
  { id: 'w7', from: [13.5, 12.5], to: [13.5, 21.5], dur: 38, delay: -17, shirt: '#2f7d4f' },
  { id: 'w8', from: [15.5, 21.5], to: [15.5, 12.5], dur: 33, delay: -11, shirt: '#c0392b' },
];
