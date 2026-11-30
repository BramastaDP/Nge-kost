/**
 * Peta kawasan: Setiabudi, Jakarta Selatan. Semua isi dunia ada di sini sebagai data, jadi menambah kawasan
 * atau bangunan tidak menyentuh kode penggambaran.
 *
 * Kode petak: . rumput/halaman  = trotoar  # jalan  b jalur busway  c paving kawasan bisnis  ~ air kanal
 *             s tanggul  d tanah kosong  p taman  g lapangan  x kawasan terkunci
 */
export const WORLD_W = 40;
export const WORLD_H = 30;
export const DISTRICT_NAME = 'Setiabudi, Jakarta Selatan';

export type WorldType =
  | 'house' | 'campus' | 'school' | 'cinema' | 'shop' | 'locked' | 'rival' | 'bridge'
  | 'tower' | 'flat' | 'mall' | 'mrt' | 'halte' | 'masjid' | 'monumen' | 'jpo' | 'billboard';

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
export const KOST_SPOT = { x: 11, y: 9, d: 2 } as const;

export const LOTS: Lot[] = [
  { id: 'lot_belakang', x: 11, y: 7, w: 2, d: 2, name: 'Tanah belakang kost', price: 40_000_000 },
  { id: 'lot_pojok', x: 11, y: 21, w: 2, d: 2, name: 'Tanah pojok gang', price: 75_000_000 },
  { id: 'lot_ujung', x: 14, y: 20, w: 2, d: 3, name: 'Tanah ujung gang', price: 60_000_000 },
  { id: 'lot_c1', x: 23, y: 1, w: 2, d: 2, name: 'Kavling Blok C1', price: 45_000_000 },
  { id: 'lot_c2', x: 26, y: 1, w: 2, d: 2, name: 'Kavling Blok C2', price: 48_000_000 },
  { id: 'lot_c3', x: 33, y: 1, w: 2, d: 2, name: 'Kavling Blok C3', price: 52_000_000 },
  { id: 'lot_c4', x: 36, y: 1, w: 2, d: 2, name: 'Kavling Blok C4', price: 58_000_000 },
];

/** Lahan parkir milik kost (belum dibangun). */
export const PARKING = { x: 16, y: 9, w: 2, d: 2 } as const;

export const BUILDINGS: WorldBuilding[] = [
  // Kawasan baru (terkunci)
  { id: 'lk1', type: 'locked', x: 0, y: 0, w: 2, d: 2, h: 70, wall: '#4a5058' },
  { id: 'lk2', type: 'locked', x: 3, y: 0, w: 3, d: 2, h: 52, wall: '#454b53' },
  { id: 'lk3', type: 'locked', x: 7, y: 0, w: 2, d: 3, h: 84, wall: '#4a5058' },
  { id: 'lk4', type: 'locked', x: 10, y: 0, w: 2, d: 2, h: 60, wall: '#41474f' },
  { id: 'lk5', type: 'locked', x: 0, y: 3, w: 3, d: 1, h: 36, wall: '#525a63' },
  { id: 'lk6', type: 'locked', x: 13, y: 0, w: 3, d: 2, h: 66, wall: '#454b53' },
  { id: 'lk7', type: 'locked', x: 16, y: 1, w: 2, d: 2, h: 48, wall: '#4a5058' },
  // Kampung padat sisi barat gang & saingan
  { id: 'h1', type: 'house', x: 0, y: 7, w: 2, d: 2, h: 16, wall: '#e8c58c', roof: '#c0392b' },
  { id: 'h2', type: 'house', x: 3, y: 7, w: 2, d: 2, h: 18, wall: '#c9d9e8', roof: '#e67e22' },
  { id: 'h3', type: 'house', x: 6, y: 7, w: 1, d: 2, h: 14, wall: '#f0d6c0', roof: '#d35400' },
  { id: 'rv1', type: 'rival', x: 0, y: 10, w: 2, d: 2, h: 26, wall: '#f1e3c8', roof: '#8e6bbf', label: 'Kost Pak Joko', sub: 'Saingan' },
  { id: 'h4', type: 'house', x: 3, y: 10, w: 2, d: 2, h: 16, wall: '#d9e8c9', roof: '#2e8b6a' },
  { id: 'h5', type: 'house', x: 6, y: 10, w: 1, d: 2, h: 15, wall: '#e5d4f0', roof: '#c0392b' },
  // Sekitar kost
  { id: 'rv3', type: 'rival', x: 14, y: 7, w: 2, d: 2, h: 26, wall: '#ece0c6', roof: '#3b6ea5', label: 'Kost Putri Melati Indah', sub: 'Saingan' },
  { id: 'h6', type: 'house', x: 17, y: 7, w: 1, d: 2, h: 14, wall: '#c9d9e8', roof: '#2e8b6a' },
  { id: 'warteg', type: 'shop', x: 16, y: 12, w: 2, d: 1, h: 12, wall: '#cfe8dd', roof: '#e8794f', label: 'Warteg Bahari' },
  { id: 'ronda', type: 'house', x: 13, y: 12, w: 1, d: 1, h: 10, wall: '#e8d9b0', roof: '#7a5233', label: 'Pos Ronda' },
  { id: 'bb1', type: 'billboard', x: 6, y: 12, w: 1, d: 1, h: 46, wall: '#e9c46a' },
  { id: 'bb2', type: 'billboard', x: 36, y: 13, w: 1, d: 1, h: 46, wall: '#2a9d8f' },
  // Transportasi: halte Transjakarta, JPO, MRT
  { id: 'halte1', type: 'halte', x: 14, y: 15, w: 3, d: 1, h: 10, wall: '#bfe0ee', label: 'Halte Setiabudi' },
  { id: 'halte2', type: 'halte', x: 24, y: 15, w: 3, d: 1, h: 10, wall: '#bfe0ee', label: 'Halte Karet' },
  { id: 'jpo1', type: 'jpo', x: 12, y: 13, w: 1, d: 5, h: 18, wall: '#d9dde2', label: 'JPO' },
  { id: 'jpo2', type: 'jpo', x: 28, y: 13, w: 1, d: 5, h: 18, wall: '#d9dde2' },
  { id: 'mrt', type: 'mrt', x: 23, y: 7, w: 4, d: 2, h: 16, wall: '#e6edf2', label: 'MRT Setiabudi', sub: 'Stasiun' },
  { id: 'tugu', type: 'monumen', x: 25, y: 10, w: 2, d: 2, h: 76, wall: '#d8d2c2', label: 'Tugu Selamat Datang' },
  // Kawasan bisnis (gedung perkantoran dan apartemen)
  { id: 'tw0', type: 'tower', x: 27, y: 7, w: 2, d: 2, h: 92, wall: '#6f93ad', label: 'Menara Setiabudi' },
  { id: 'bb3', type: 'billboard', x: 26, y: 17, w: 1, d: 1, h: 46, wall: '#d9534f' },
  { id: 'tw3', type: 'tower', x: 32, y: 7, w: 3, d: 3, h: 126, wall: '#5d7f99', label: 'Menara Kuningan' },
  { id: 'tw4', type: 'tower', x: 36, y: 7, w: 3, d: 3, h: 146, wall: '#7b8fa3' },
  { id: 'flat1', type: 'flat', x: 32, y: 11, w: 3, d: 2, h: 58, wall: '#f2c6c2', roof: undefined, label: 'Rusun Setiabudi' },
  { id: 'tw7', type: 'tower', x: 36, y: 11, w: 2, d: 2, h: 98, wall: '#8aa9bd' },
  // Sisi selatan Sudirman: sekolah, masjid, pasar, rusun
  { id: 'sd', type: 'school', x: 4, y: 18, w: 3, d: 2, h: 24, wall: '#d7c8e6', roof: '#3b6ea5', label: 'SD Negeri 07' },
  { id: 'h7', type: 'house', x: 4, y: 21, w: 2, d: 2, h: 16, wall: '#f0d6c0', roof: '#c0392b' },
  { id: 'h8', type: 'house', x: 6, y: 21, w: 1, d: 2, h: 14, wall: '#c9d9e8', roof: '#e67e22' },
  { id: 'masjid', type: 'masjid', x: 11, y: 18, w: 4, d: 2, h: 20, wall: '#f3efe2', label: 'Masjid Al-Ikhlas' },
  { id: 'pasar', type: 'shop', x: 16, y: 21, w: 3, d: 2, h: 14, wall: '#f6efe0', roof: undefined, label: 'Pasar Rakyat' },
  { id: 'rusun', type: 'flat', x: 16, y: 18, w: 3, d: 2, h: 44, wall: '#bcd7ec', label: 'Rusun Gang Mawar' },
  { id: 'mall', type: 'mall', x: 23, y: 18, w: 5, d: 3, h: 36, wall: '#c9d2da', label: 'Plaza Setiabudi', sub: 'Mal' },
  { id: 'bioskop', type: 'cinema', x: 23, y: 21, w: 3, d: 2, h: 26, wall: '#b9c7d1', label: 'Bioskop & Foodcourt', sub: 'Level 25 • Rp 1,2M' },
  { id: 'kampus', type: 'campus', x: 32, y: 20, w: 4, d: 3, h: 40, wall: '#ece0c6', label: 'Universitas Nusantara', sub: 'Blok B' },
  { id: 'rv2', type: 'rival', x: 36, y: 20, w: 2, d: 2, h: 34, wall: '#e6d5ef', roof: '#8e6bbf', label: 'Griya Anyar', sub: 'Saingan' },
  { id: 'tw5', type: 'tower', x: 32, y: 18, w: 3, d: 2, h: 112, wall: '#6a8aa4' },
  { id: 'tw6', type: 'tower', x: 36, y: 18, w: 3, d: 2, h: 100, wall: '#7f97ab' },
  { id: 'jembatan', type: 'bridge', x: 20, y: 26, w: 2, d: 4, h: 6, wall: '#c9b79a', label: 'Jembatan', sub: 'Level 50 • Rp 15M' },
];

export const TREES: [number, number][] = [
  // halaman kampung & depan kost
  [1, 12], [3, 12], [5, 12], [12, 11], [14, 11], [15, 12], [11, 12], [13, 7], [13, 8], [18, 8], [18, 10], [18, 11],
  // taman tugu & plaza
  [23, 10], [24, 11], [28, 10], [28, 11],
  // selatan Sudirman
  [2, 18], [7, 19], [3, 23], [7, 20], [12, 20], [13, 22], [19, 19], [19, 21], [39, 22],
  // kawasan bisnis & kavling
  [25, 3], [28, 3], [35, 3], [39, 3], [31, 2], [24, 12], [39, 12], [39, 20],
  // trembesi di trotoar Sudirman
  [3, 13], [16, 13], [23, 13], [34, 13], [5, 17], [24, 17], [37, 17],
];

export const LANDMARKS: Landmark[] = [
  { id: 'cross', x: 21, y: 15.5, z: 6, text: 'PERSIMPANGAN SETIABUDI', tone: 'dark' },
  { id: 'sudirman', x: 5, y: 15.5, z: 6, text: 'JL. JEND. SUDIRMAN', tone: 'dark' },
  { id: 'gang', x: 9.5, y: 11, z: 6, text: 'GANG MAWAR', tone: 'green' },
  { id: 'kanal', x: 8, y: 28, z: 4, text: 'KANAL BANJIR', tone: 'blue' },
  { id: 'cbd', x: 35.5, y: 12.6, z: 6, text: 'KAWASAN BISNIS', tone: 'red' },
  { id: 'taman', x: 25.5, y: 9.4, z: 8, text: 'TAMAN TUGU', tone: 'green' },
  { id: 'lapangan', x: 2, y: 20.5, z: 4, text: 'LAPANGAN', tone: 'green' },
  { id: 'blokc', x: 30.5, y: 1.2, z: 20, text: 'BLOK C', tone: 'red' },
  { id: 'baru', x: 9, y: 2, z: 100, text: 'KAWASAN BARU • SEGERA HADIR', tone: 'lock' },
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
  // paving kawasan bisnis
  for (const [x, y, w, d] of [[23, 0, 6, 4], [32, 0, 8, 4], [23, 7, 6, 6], [32, 7, 8, 6], [23, 18, 6, 5], [32, 18, 8, 5]] as const) fill(x, y, w, d, 'c');
  fill(0, 0, 19, 4, 'x');
  // trotoar: ruas mendatar, gang, dan jalan raya
  for (const y of [4, 6, 13, 17, 23, 25]) fill(0, y, WORLD_W, 1, '=');
  fill(8, 7, 1, 16, '='); fill(10, 7, 1, 16, '=');
  fill(19, 0, 1, 26, '='); fill(22, 0, 1, 26, '=');
  fill(29, 0, 1, 26, '='); fill(31, 0, 1, 26, '=');
  // aspal
  for (const y of [5, 14, 16, 24]) fill(0, y, WORLD_W, 1, '#');
  fill(0, 15, WORLD_W, 1, 'b'); // jalur Transjakarta di tengah Sudirman
  fill(20, 0, 2, 26, '#'); fill(9, 5, 1, 20, '#'); fill(30, 0, 1, 26, '#');
  // persimpangan memotong busway
  for (const x of [9, 20, 21, 30]) g[15]![x] = '#';
  // kanal banjir dan tanggul
  fill(0, 26, WORLD_W, 1, 's');
  fill(0, 27, WORLD_W, 3, '~');
  fill(23, 9, 6, 3, 'p'); // taman tugu
  fill(0, 19, 4, 4, 'g'); // lapangan
  for (const l of LOTS) fill(l.x, l.y, l.w, l.d, 'd');
  fill(PARKING.x, PARKING.y, PARKING.w, PARKING.d, 'd');
  return g;
}

export type RoadAxis = 'x' | 'y' | 'cross';

export function roadAxis(g: string[][], x: number, y: number): RoadAxis {
  const road = (xx: number, yy: number): boolean => g[yy]?.[xx] === '#' || g[yy]?.[xx] === 'b';
  const run = (dx: number, dy: number): number => {
    let n = 1;
    for (const sgn of [1, -1]) for (let k = 1; road(x + dx * k * sgn, y + dy * k * sgn); k++) n++;
    return n;
  };
  // Jalan lebar (2-3 lajur) tetap satu arah; "silang" hanya di titik temu dua jalan yang sama-sama panjang.
  const h = run(1, 0), v = run(0, 1);
  return h >= 4 && v >= 4 ? 'cross' : v >= h ? 'y' : 'x';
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

/** Tiang listrik di gang (kabel semrawut khas kampung kota): ujung-ujung kabel menyambung tiang-tiang ini. */
export const POLES: [number, number][] = [
  [8.5, 7.5], [8.5, 11.5], [10.5, 7.5], [10.5, 11.5], [8.5, 18.5], [8.5, 21.5], [10.5, 18.5], [10.5, 21.5],
];
export const WIRES: [number, number][][] = [
  [[8.5, 7.5], [8.5, 11.5]], [[10.5, 7.5], [10.5, 11.5]], [[8.5, 7.5], [10.5, 7.5]], [[8.5, 11.5], [10.5, 11.5]],
  [[8.5, 18.5], [8.5, 21.5]], [[10.5, 18.5], [10.5, 21.5]], [[8.5, 18.5], [10.5, 18.5]], [[8.5, 21.5], [10.5, 21.5]],
  [[10.5, 11.5], [10.5, 18.5]], [[8.5, 11.5], [8.5, 18.5]],
];

/** Umbul-umbul 17-an: bentang melintang di atas jalan. */
export const BUNTING_SPANS: [[number, number], [number, number]][] = [
  [[19.5, 9.5], [22.5, 9.5]], [[19.5, 20.5], [22.5, 20.5]], [[29.5, 9.5], [31.5, 9.5]],
];

/** Lampu jalan di pinggir trotoar: tiap 3 petak sepanjang jalan, tidak di persimpangan dan tidak menimpa tiang listrik. */
let lampCache: [number, number][] | null = null;
export function lampPositions(): [number, number][] {
  if (lampCache) return lampCache;
  const g = buildGrid();
  const solid = solidFootprints();
  const road = (x: number, y: number): boolean => g[y]?.[x] === '#' || g[y]?.[x] === 'b';
  const poles = new Set(POLES.map(([x, y]) => `${Math.floor(x)},${Math.floor(y)}`));
  const out: [number, number][] = [];
  for (let y = 0; y < WORLD_H; y++) {
    for (let x = 0; x < WORLD_W; x++) {
      if (g[y]![x] !== '=') continue;
      const alongH = road(x, y - 1) || road(x, y + 1); // trotoar di tepi ruas mendatar
      const alongV = road(x - 1, y) || road(x + 1, y);
      if (alongH === alongV) continue; // di luar jalan, atau tepat di sudut persimpangan
      const outer = alongH ? x % 3 === (road(x, y + 1) ? 1 : 2) : y % 3 === (road(x + 1, y) ? 1 : 2);
      if (!outer) continue;
      if (poles.has(`${x},${y}`) || solid.some((r) => inside(r, x, y))) continue;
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
  /** Pejalan biasa, ondel-ondel (ikon Betawi), atau pedagang gerobak. */
  kind?: 'ondel' | 'pedagang';
}

/** Pejalan kaki di sepanjang trotoar (tiap ruas lurus, ujung-ujungnya di trotoar). */
export const WALKERS: Walker[] = [
  { id: 'w1', from: [0.5, 13.5], to: [7.5, 13.5], dur: 30, delay: 0, shirt: '#e8794f' },
  { id: 'w2', from: [18.5, 13.5], to: [10.5, 13.5], dur: 34, delay: -14, shirt: '#3b9585' },
  { id: 'w3', from: [22.5, 17.5], to: [28.5, 17.5], dur: 28, delay: -6, shirt: '#5b7c99' },
  { id: 'w4', from: [38.5, 17.5], to: [31.5, 17.5], dur: 32, delay: -20, shirt: '#d9534f' },
  { id: 'w5', from: [8.5, 7.5], to: [8.5, 22.5], dur: 56, delay: -9, shirt: '#f6d36b' },
  { id: 'w6', from: [10.5, 22.5], to: [10.5, 7.5], dur: 60, delay: -33, shirt: '#8e6bbf' },
  { id: 'w7', from: [19.5, 6.5], to: [19.5, 12.5], dur: 26, delay: -3, shirt: '#2f7d4f' },
  { id: 'w8', from: [22.5, 22.5], to: [22.5, 6.5], dur: 54, delay: -17, shirt: '#c0392b' },
  { id: 'w9', from: [23.5, 6.5], to: [28.5, 6.5], dur: 26, delay: -11, shirt: '#5b9bd5' },
  { id: 'w10', from: [39.5, 13.5], to: [31.5, 13.5], dur: 34, delay: -22, shirt: '#e76f51' },
  { id: 'w11', from: [31.5, 6.5], to: [38.5, 6.5], dur: 33, delay: -5, shirt: '#2a9d8f' },
  { id: 'w12', from: [0.5, 17.5], to: [7.5, 17.5], dur: 30, delay: -12, shirt: '#8e6bbf' },
  { id: 'w13', from: [29.5, 6.5], to: [29.5, 22.5], dur: 58, delay: -26, shirt: '#f6d36b' },
  { id: 'w14', from: [0.5, 23.5], to: [18.5, 23.5], dur: 64, delay: -8, shirt: '#3b9585' },
  // ikon Jakarta
  { id: 'ondel1', from: [23.5, 13.5], to: [28.5, 13.5], dur: 40, delay: -10, shirt: '#d9322f', kind: 'ondel' },
  { id: 'ondel2', from: [10.5, 17.5], to: [18.5, 17.5], dur: 46, delay: -24, shirt: '#e8794f', kind: 'ondel' },
  { id: 'bakso', from: [0.5, 6.5], to: [7.5, 6.5], dur: 50, delay: -14, shirt: '#2a9d8f', kind: 'pedagang' },
  { id: 'kopi', from: [32.5, 23.5], to: [38.5, 23.5], dur: 48, delay: -30, shirt: '#8a5a3c', kind: 'pedagang' },
];

export type VehicleKind = 'sedan' | 'mpv' | 'angkot' | 'motor' | 'bajaj' | 'bus';

export interface Route {
  id: string;
  kind: VehicleKind;
  /** Jalan mendatar (sumbu x) atau tegak (sumbu y). */
  axis: 'x' | 'y';
  /** Garis tengah lajur (koordinat petak pada sumbu lain). */
  lane: number;
  from: number;
  to: number;
  dur: number;
  delay: number;
  color: string;
  reverse?: boolean;
}

/** Lalu lintas Jakarta: mobil, angkot, bajaj oranye, ojol, dan bus Transjakarta di jalur khususnya. */
export const TRAFFIC: Route[] = [
  // Jl. Sudirman (dua arah) + busway di tengah
  { id: 't1', kind: 'mpv', axis: 'x', lane: 16.6, from: 0, to: 40, dur: 38, delay: 0, color: '#e8794f' },
  { id: 't2', kind: 'angkot', axis: 'x', lane: 16.3, from: 0, to: 40, dur: 46, delay: -22, color: '#2a9d8f' },
  { id: 't3', kind: 'sedan', axis: 'x', lane: 14.4, from: 0, to: 40, dur: 34, delay: -8, color: '#d9534f', reverse: true },
  { id: 't4', kind: 'bajaj', axis: 'x', lane: 14.7, from: 0, to: 40, dur: 52, delay: -30, color: '#f08a24', reverse: true },
  { id: 't5', kind: 'bus', axis: 'x', lane: 15.3, from: 0, to: 40, dur: 44, delay: -12, color: '#2d6fb3' },
  { id: 't6', kind: 'bus', axis: 'x', lane: 15.7, from: 0, to: 40, dur: 50, delay: -34, color: '#2d6fb3', reverse: true },
  { id: 't7', kind: 'motor', axis: 'x', lane: 16.8, from: 0, to: 40, dur: 28, delay: -16, color: '#1f8f4f', reverse: true },
  // Jl. Kuningan Raya (utara) dan jalan inspeksi kanal (selatan)
  { id: 't8', kind: 'sedan', axis: 'x', lane: 5.3, from: 0, to: 40, dur: 40, delay: -5, color: '#5b7c99' },
  { id: 't9', kind: 'motor', axis: 'x', lane: 5.7, from: 0, to: 40, dur: 26, delay: -11, color: '#266d5c', reverse: true },
  { id: 't10', kind: 'bajaj', axis: 'x', lane: 24.3, from: 0, to: 40, dur: 58, delay: -18, color: '#f08a24' },
  { id: 't11', kind: 'mpv', axis: 'x', lane: 24.7, from: 0, to: 40, dur: 42, delay: -27, color: '#f6d36b', reverse: true },
  // Jl. Setiabudi Raya (tegak)
  { id: 't12', kind: 'sedan', axis: 'y', lane: 20.35, from: 0, to: 30, dur: 34, delay: -4, color: '#d9534f' },
  { id: 't13', kind: 'angkot', axis: 'y', lane: 20.4, from: 0, to: 30, dur: 44, delay: -20, color: '#e76f51' },
  { id: 't14', kind: 'mpv', axis: 'y', lane: 21.6, from: 0, to: 30, dur: 36, delay: -14, color: '#3b9585', reverse: true },
  { id: 't15', kind: 'motor', axis: 'y', lane: 21.7, from: 0, to: 30, dur: 24, delay: -9, color: '#1f8f4f', reverse: true },
  // Jl. Kuningan Timur dan Gang Mawar
  { id: 't16', kind: 'sedan', axis: 'y', lane: 30.35, from: 0, to: 26, dur: 32, delay: -7, color: '#5b7c99' },
  { id: 't17', kind: 'motor', axis: 'y', lane: 30.65, from: 0, to: 26, dur: 22, delay: -13, color: '#f6d36b', reverse: true },
  { id: 't18', kind: 'motor', axis: 'y', lane: 9.4, from: 5, to: 25, dur: 30, delay: -3, color: '#1f8f4f' },
  { id: 't19', kind: 'bajaj', axis: 'y', lane: 9.65, from: 5, to: 25, dur: 46, delay: -21, color: '#f08a24', reverse: true },
];

