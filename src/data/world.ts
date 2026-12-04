/**
 * Peta kawasan: Setiabudi, Jakarta Selatan. Semua isi dunia ada di sini sebagai data, jadi menambah kawasan
 * atau bangunan tidak menyentuh kode penggambaran.
 *
 * Kode petak: . rumput/halaman  = trotoar  # jalan  b jalur busway  c paving kawasan bisnis  ~ air kanal
 *             s tanggul  d tanah kosong  p taman  g lapangan  x kawasan terkunci
 */
export const WORLD_W = 54;
export const WORLD_H = 40;
export const DISTRICT_NAME = 'Setiabudi – SCBD – Tebet, Jakarta Selatan';

export type WorldType =
  | 'house' | 'campus' | 'school' | 'cinema' | 'shop' | 'locked' | 'rival' | 'bridge'
  | 'tower' | 'flat' | 'mall' | 'mrt' | 'halte' | 'masjid' | 'monumen' | 'jpo' | 'billboard' | 'ruko' | 'kolonial';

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
  /** Atap seng bergelombang (rumah kampung). */
  tin?: boolean;
}

export interface Lot {
  id: string;
  x: number;
  y: number;
  w: number;
  d: number;
  name: string;
  price: number; // Rupiah
  /** Hanya dapat dibeli dan muncul di peta setelah Kawasan Utara dibuka. */
  requiresNorth?: boolean;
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
  // Kawasan SCBD Timur & Tebet Selatan
  { id: 'lot_d1', x: 45, y: 1, w: 2, d: 2, name: 'Kavling Rasuna 1', price: 85_000_000 },
  { id: 'lot_d2', x: 48, y: 1, w: 2, d: 2, name: 'Kavling Rasuna 2', price: 95_000_000 },
  { id: 'lot_tebet1', x: 11, y: 37, w: 2, d: 2, name: 'Kavling Tebet Barat', price: 70_000_000 },
  { id: 'lot_tebet2', x: 14, y: 37, w: 2, d: 2, name: 'Kavling Tebet Tengah', price: 78_000_000 },
  { id: 'lot_tebet3', x: 45, y: 37, w: 2, d: 2, name: 'Kavling Mega Kuningan', price: 115_000_000 },
  // Kavling premium Kawasan Utara (terbuka setelah Kawasan Utara dibuka)
  { id: 'lot_utara1', x: 3, y: 2, w: 2, d: 2, name: 'Kavling Menteng Utara', price: 105_000_000, requiresNorth: true },
  { id: 'lot_utara2', x: 13, y: 2, w: 2, d: 2, name: 'Kavling Boulevard Utara', price: 125_000_000, requiresNorth: true },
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
  { id: 'h1', type: 'house', x: 0, y: 7, w: 2, d: 2, h: 16, wall: '#e8c58c', roof: '#c0392b', tin: true },
  { id: 'h2', type: 'house', x: 3, y: 7, w: 2, d: 2, h: 18, wall: '#c9d9e8', roof: '#e67e22' },
  { id: 'h3', type: 'house', x: 6, y: 7, w: 1, d: 2, h: 14, wall: '#f0d6c0', roof: '#d35400' },
  { id: 'rv1', type: 'rival', x: 0, y: 10, w: 2, d: 2, h: 26, wall: '#f1e3c8', roof: '#8e6bbf', label: 'Kost Pak Joko', sub: 'Saingan' },
  { id: 'h4', type: 'house', x: 3, y: 10, w: 2, d: 2, h: 16, wall: '#d9e8c9', roof: '#2e8b6a', tin: true },
  { id: 'h5', type: 'house', x: 6, y: 10, w: 1, d: 2, h: 15, wall: '#e5d4f0', roof: '#c0392b', tin: true },
  // Sekitar kost
  { id: 'rv3', type: 'rival', x: 14, y: 7, w: 2, d: 2, h: 26, wall: '#ece0c6', roof: '#3b6ea5', label: 'Kost Putri Melati Indah', sub: 'Saingan' },
  { id: 'h6', type: 'house', x: 17, y: 7, w: 1, d: 2, h: 14, wall: '#c9d9e8', roof: '#2e8b6a' },
  { id: 'warteg', type: 'shop', x: 16, y: 12, w: 2, d: 1, h: 12, wall: '#cfe8dd', roof: '#e8794f', label: 'Warteg Bahari' },
  { id: 'ronda', type: 'house', x: 13, y: 12, w: 1, d: 1, h: 10, wall: '#e8d9b0', roof: '#7a5233', label: 'Pos Ronda' },
  { id: 'bb1', type: 'billboard', x: 6, y: 12, w: 1, d: 1, h: 46, wall: '#e9c46a' },
  { id: 'bb2', type: 'billboard', x: 36, y: 13, w: 1, d: 1, h: 46, wall: '#2a9d8f' },
  // Transportasi: halte Transjakarta, JPO, MRT
  { id: 'halte1', type: 'halte', x: 14, y: 17, w: 3, d: 1, h: 10, wall: '#bfe0ee', label: 'Halte Setiabudi' },
  { id: 'halte2', type: 'halte', x: 24, y: 13, w: 3, d: 1, h: 10, wall: '#bfe0ee', label: 'Halte Karet' },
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
  { id: 'ruko1', type: 'ruko', x: 0, y: 18, w: 2, d: 1, h: 36, wall: '#f4c7a1', label: 'Ruko Sudirman' },
  { id: 'ruko2', type: 'ruko', x: 2, y: 18, w: 2, d: 1, h: 36, wall: '#bfe0d6' },
  { id: 'sd', type: 'school', x: 4, y: 18, w: 3, d: 2, h: 24, wall: '#d7c8e6', roof: '#3b6ea5', label: 'SD Negeri 07' },
  { id: 'h7', type: 'house', x: 4, y: 21, w: 2, d: 2, h: 16, wall: '#f0d6c0', roof: '#c0392b', tin: true },
  { id: 'h8', type: 'house', x: 6, y: 21, w: 1, d: 2, h: 14, wall: '#c9d9e8', roof: '#e67e22', tin: true },
  { id: 'masjid', type: 'masjid', x: 11, y: 18, w: 4, d: 2, h: 20, wall: '#f3efe2', label: 'Masjid Al-Ikhlas' },
  { id: 'pasar', type: 'shop', x: 16, y: 21, w: 3, d: 2, h: 14, wall: '#f6efe0', roof: undefined, label: 'Pasar Rakyat' },
  { id: 'rusun', type: 'flat', x: 16, y: 18, w: 3, d: 2, h: 44, wall: '#bcd7ec', label: 'Rusun Gang Mawar' },
  { id: 'mall', type: 'mall', x: 23, y: 18, w: 5, d: 3, h: 36, wall: '#c9d2da', label: 'Plaza Setiabudi', sub: 'Mal' },
  { id: 'bioskop', type: 'cinema', x: 23, y: 21, w: 3, d: 2, h: 26, wall: '#b9c7d1', label: 'Bioskop & Foodcourt', sub: 'Level 10 • Rp 250jt' },
  { id: 'kampus', type: 'campus', x: 32, y: 20, w: 4, d: 3, h: 40, wall: '#ece0c6', label: 'Universitas Nusantara', sub: 'Blok B' },
  { id: 'rv2', type: 'rival', x: 36, y: 20, w: 2, d: 2, h: 34, wall: '#e6d5ef', roof: '#8e6bbf', label: 'Griya Anyar', sub: 'Saingan' },
  { id: 'tw5', type: 'tower', x: 32, y: 18, w: 3, d: 2, h: 112, wall: '#6a8aa4' },
  { id: 'tw6', type: 'tower', x: 36, y: 18, w: 3, d: 2, h: 100, wall: '#7f97ab' },
  { id: 'arsip', type: 'kolonial', x: 38, y: 0, w: 2, d: 3, h: 34, wall: '#efe4c8', label: 'Gedung Arsip Tua', sub: 'Bangunan kolonial' },
  { id: 'jembatan', type: 'bridge', x: 20, y: 26, w: 2, d: 5, h: 6, wall: '#c9b79a', label: 'Jembatan', sub: 'Level 14 • Rp 1,2M' },
  { id: 'jembatan_timur', type: 'bridge', x: 42, y: 26, w: 2, d: 5, h: 6, wall: '#c9b79a', label: 'Jembatan Rasuna' },
  // Kawasan SCBD Timur & Jl. H.R. Rasuna Said
  { id: 'tw8', type: 'tower', x: 51, y: 0, w: 3, d: 3, h: 158, wall: '#56758f', label: 'Menara SCBD' },
  { id: 'tw9', type: 'tower', x: 45, y: 7, w: 3, d: 3, h: 138, wall: '#6687a1', label: 'Menara Rasuna' },
  { id: 'tw10', type: 'tower', x: 49, y: 7, w: 3, d: 3, h: 164, wall: '#4d6b82', label: 'Wisma Nusantara' },
  { id: 'flat2', type: 'flat', x: 50, y: 11, w: 3, d: 2, h: 68, wall: '#e8d2be', label: 'Apartemen Rasuna' },
  { id: 'halte3', type: 'halte', x: 45, y: 17, w: 3, d: 1, h: 10, wall: '#bfe0ee', label: 'Halte Rasuna Said' },
  { id: 'jpo3', type: 'jpo', x: 49, y: 13, w: 1, d: 5, h: 18, wall: '#d9dde2', label: 'JPO Rasuna' },
  { id: 'bb4', type: 'billboard', x: 45, y: 13, w: 1, d: 1, h: 48, wall: '#e76f51' },
  { id: 'mall2', type: 'mall', x: 45, y: 18, w: 4, d: 3, h: 40, wall: '#d3dce3', label: 'SCBD Gallery', sub: 'Mal' },
  { id: 'tw11', type: 'tower', x: 50, y: 18, w: 3, d: 3, h: 122, wall: '#6f8ea6', label: 'Menara Mega' },
  { id: 'ruko3', type: 'ruko', x: 45, y: 21, w: 2, d: 2, h: 36, wall: '#f3d1b0', label: 'Kafe Rasuna' },
  { id: 'ruko4', type: 'ruko', x: 48, y: 21, w: 2, d: 2, h: 36, wall: '#c7e3da' },
  { id: 'kolonial2', type: 'kolonial', x: 51, y: 21, w: 3, d: 2, h: 32, wall: '#f0e6cc', label: 'Balai Budaya', sub: 'Bangunan kolonial' },
  // Seberang Kanal Banjir: Tebet & Menteng Selatan
  { id: 'ruko5', type: 'ruko', x: 1, y: 32, w: 2, d: 2, h: 34, wall: '#f4c7a1', label: 'Kuliner Tebet' },
  { id: 'ruko6', type: 'ruko', x: 4, y: 32, w: 2, d: 2, h: 34, wall: '#cfe8dd' },
  { id: 'shop_tebet', type: 'shop', x: 7, y: 32, w: 3, d: 2, h: 14, wall: '#f6e7c8', roof: '#e8794f', label: 'Pasar Tebet' },
  { id: 'h9', type: 'house', x: 11, y: 32, w: 2, d: 2, h: 16, wall: '#e8c58c', roof: '#c0392b', tin: true },
  { id: 'h10', type: 'house', x: 14, y: 32, w: 2, d: 2, h: 18, wall: '#c9d9e8', roof: '#2e8b6a' },
  { id: 'h11', type: 'house', x: 17, y: 32, w: 2, d: 2, h: 16, wall: '#f0d6c0', roof: '#d35400' },
  { id: 'flat3', type: 'flat', x: 34, y: 32, w: 3, d: 2, h: 52, wall: '#d9e4ec', label: 'Apartemen Tebet' },
  { id: 'ruko7', type: 'ruko', x: 38, y: 32, w: 2, d: 2, h: 36, wall: '#e5d4f0', label: 'Ruko Tebet Timur' },
  { id: 'tw12', type: 'tower', x: 45, y: 32, w: 3, d: 2, h: 96, wall: '#6c8ca3', label: 'Menara Selatan' },
  { id: 'flat4', type: 'flat', x: 49, y: 32, w: 3, d: 2, h: 60, wall: '#f2d3c2', label: 'Rusun Rasuna' },
  { id: 'sd2', type: 'school', x: 6, y: 37, w: 3, d: 2, h: 24, wall: '#d7c8e6', roof: '#3b6ea5', label: 'SMA Negeri 26' },
  { id: 'h12', type: 'house', x: 17, y: 37, w: 2, d: 2, h: 16, wall: '#d9e8c9', roof: '#2e8b6a' },
  { id: 'masjid2', type: 'masjid', x: 35, y: 37, w: 4, d: 2, h: 22, wall: '#f3efe2', label: 'Masjid Agung Tebet' },
  { id: 'kolonial3', type: 'kolonial', x: 48, y: 37, w: 3, d: 2, h: 30, wall: '#efe4c8', label: 'Museum Menteng', sub: 'Bangunan kolonial' },
  { id: 'h13', type: 'house', x: 52, y: 37, w: 2, d: 2, h: 18, wall: '#f0d6c0', roof: '#c0392b' },
];

export const TREES: [number, number][] = [
  // halaman kampung & depan kost
  [1, 12], [3, 12], [5, 12], [12, 11], [15, 12], [11, 12], [13, 7], [13, 8], [18, 8], [18, 10], [18, 11],
  // taman tugu & plaza
  [23, 10], [24, 11], [28, 10], [28, 11],
  // selatan Sudirman
  [7, 19], [3, 23], [7, 20], [12, 20], [13, 22], [19, 19], [19, 21], [39, 22],
  // kawasan bisnis & kavling
  [25, 3], [28, 3], [35, 3], [39, 3], [31, 2], [24, 12], [39, 12], [39, 20],
  // trembesi di trotoar Sudirman
  [3, 13], [16, 13], [23, 13], [34, 13], [5, 17], [24, 17], [37, 17],
  // SCBD Timur & Taman Kota Rasuna
  [46, 11], [48, 10], [48, 12], [49, 11], [47, 3], [50, 3], [53, 10], [53, 12], [47, 13], [52, 13], [51, 17],
  // Taman Tebet Eco Park & seberang kanal
  [24, 32], [26, 33], [29, 32], [31, 33], [24, 38], [27, 37], [29, 38], [32, 37], [33, 39],
  [10, 32], [16, 33], [39, 38], [40, 32], [48, 33], [52, 32], [10, 38], [16, 39], [47, 39],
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
  { id: 'rasuna', x: 43, y: 15.5, z: 6, text: 'JL. H.R. RASUNA SAID', tone: 'dark' },
  { id: 'scbd', x: 49, y: 11.2, z: 8, text: 'DISTRIK SCBD TIMUR', tone: 'red' },
  { id: 'tebet', x: 12, y: 35.5, z: 6, text: 'JL. TEBET RAYA', tone: 'dark' },
  { id: 'ecopark', x: 28, y: 37.8, z: 6, text: 'TAMAN TEBET ECO PARK', tone: 'green' },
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
  // paving kawasan bisnis & SCBD Timur
  for (const [x, y, w, d] of [
    [23, 0, 6, 4], [32, 0, 9, 4], [23, 7, 6, 6], [32, 7, 9, 6], [23, 18, 6, 5], [32, 18, 9, 5],
    [45, 0, 9, 4], [45, 7, 9, 6], [45, 18, 9, 5],
  ] as const) fill(x, y, w, d, 'c');
  fill(0, 0, 19, 4, 'x');
  // trotoar: ruas mendatar, gang, dan jalan raya (utara & selatan kanal)
  for (const y of [4, 6, 13, 17, 23, 25, 31, 34, 36]) fill(0, y, WORLD_W, 1, '=');
  fill(8, 7, 1, 16, '='); fill(10, 7, 1, 16, '=');
  fill(19, 0, 1, 26, '='); fill(22, 0, 1, 26, '=');
  fill(19, 31, 1, 9, '='); fill(22, 31, 1, 9, '=');
  fill(29, 0, 1, 26, '='); fill(31, 0, 1, 26, '=');
  fill(41, 0, 1, 26, '='); fill(44, 0, 1, 26, '=');
  fill(41, 31, 1, 9, '='); fill(44, 31, 1, 9, '=');
  // aspal
  for (const y of [5, 14, 16, 24, 35]) fill(0, y, WORLD_W, 1, '#');
  fill(0, 15, WORLD_W, 1, 'b'); // jalur Transjakarta di tengah Sudirman
  fill(20, 0, 2, 26, '#'); fill(20, 31, 2, 9, '#');
  fill(9, 5, 1, 20, '#');
  fill(30, 0, 1, 26, '#');
  fill(42, 0, 2, 26, '#'); fill(42, 31, 2, 9, '#');
  // persimpangan memotong busway
  for (const x of [9, 20, 21, 30, 42, 43]) g[15]![x] = '#';
  // kanal banjir dan tanggul utara-selatan
  fill(0, 26, WORLD_W, 1, 's');
  fill(0, 27, WORLD_W, 3, '~');
  fill(0, 30, WORLD_W, 1, 's');
  // taman & lapangan
  fill(23, 9, 6, 3, 'p'); // taman tugu
  fill(45, 10, 4, 3, 'p'); // taman kota Rasuna
  fill(23, 32, 10, 2, 'p'); // Taman Tebet Eco Park utara
  fill(23, 37, 11, 3, 'p'); // Taman Tebet Eco Park selatan
  fill(0, 19, 4, 4, 'g'); // lapangan Gang Mawar
  fill(0, 37, 5, 3, 'g'); // lapangan Tebet Selatan
  for (const l of LOTS) if (!l.requiresNorth) fill(l.x, l.y, l.w, l.d, 'd');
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

/** Pos satpam di halaman depan kost (petak kosong di antara rumah ronda dan pohon): selalu berdiri, dihuni satpam bila direkrut. */
export const GUARD_POST = { x: 14, y: 12 } as const;

/** Tempat kerja karyawan di sekitar kost (koordinat petak). Halaman depan sempit: dipilih petak yang kosong dari pohon, mobil, dan warung. */
export const STAFF_SPOTS = {
  satpam: [14.55, 11.5] as [number, number],
  pengelola: [15.55, 11.5] as [number, number],
  tukang: [12.5, 12.5] as [number, number],
  /** Tukang kebersihan menyapu trotoar di depan kost, bolak-balik. */
  sapu: [[13.3, 13.5], [15.6, 13.5]] as [[number, number], [number, number]],
  /** Tumpukan bahan bangunan saat ada proyek. */
  bahan: [11.5, 11.5] as [number, number],
};

/** Semua tapak yang tak boleh ditimpa benda kecil (bangunan, lahan, parkir, dan kost selebar maksimal 5 kamar). */
export function solidFootprints(): Rect[] {
  return [
    { x: GUARD_POST.x, y: GUARD_POST.y, w: 1, d: 1 },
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
  [[41.5, 9.5], [44.5, 9.5]], [[19.5, 32.5], [22.5, 32.5]],
];

/** Lampu lalu lintas di sudut persimpangan (tiang di trotoar, menghadap perempatan). */
export const SIGNALS: { x: number; y: number; phase: number }[] = [
  { x: 19, y: 13, phase: 0 }, { x: 22, y: 17, phase: 0 }, { x: 22, y: 13, phase: 1 }, { x: 19, y: 17, phase: 1 },
  { x: 29, y: 13, phase: 1 }, { x: 31, y: 17, phase: 1 }, { x: 31, y: 13, phase: 0 }, { x: 29, y: 17, phase: 0 },
  { x: 8, y: 13, phase: 0 }, { x: 10, y: 17, phase: 0 },
  { x: 41, y: 13, phase: 0 }, { x: 44, y: 17, phase: 0 }, { x: 44, y: 13, phase: 1 }, { x: 41, y: 17, phase: 1 },
  { x: 19, y: 34, phase: 0 }, { x: 22, y: 36, phase: 0 },
  { x: 41, y: 34, phase: 0 }, { x: 44, y: 36, phase: 0 },
];

/** Motor terparkir di halaman kampung dan sekitar kost (ciri khas Jakarta: motor di mana-mana). */
export const PARKED: { x: number; y: number; color: string; flip?: boolean }[] = [
  { x: 2.5, y: 9.55, color: '#d9534f' }, { x: 5.5, y: 9.6, color: '#2a9d8f', flip: true }, { x: 2.4, y: 12.55, color: '#5b7c99' },
  { x: 6.4, y: 9.4, color: '#f6d36b' }, { x: 13.5, y: 11.6, color: '#8e6bbf' }, { x: 16.5, y: 11.6, color: '#d9534f', flip: true },
  { x: 18.5, y: 9.55, color: '#2a9d8f' }, { x: 4.5, y: 20.55, color: '#e8794f' }, { x: 6.5, y: 20.5, color: '#3b9585', flip: true },
  { x: 17.5, y: 20.55, color: '#5b7c99' }, { x: 35.5, y: 12.5, color: '#f6d36b' }, { x: 26.5, y: 12.5, color: '#d9534f' },
  { x: 45.5, y: 12.5, color: '#2a9d8f' }, { x: 47.5, y: 22.5, color: '#e8794f', flip: true },
  { x: 3.5, y: 33.5, color: '#5b7c99' }, { x: 13.5, y: 33.5, color: '#d9534f', flip: true },
  { x: 37.5, y: 33.5, color: '#f6d36b' }, { x: 52.5, y: 33.5, color: '#8e6bbf' },
];

/** Kios/tenda kaki lima di pinggir jalan (angkringan, kopi keliling, warung tenda). */
export const STALLS: { x: number; y: number; color: string; label?: string; hours: [number, number][] }[] = [
  { x: 11.5, y: 6.0, color: '#e8794f', label: 'Nasi uduk', hours: [[5, 11]] },
  { x: 28.5, y: 12.5, color: '#2a9d8f', label: 'Kopi', hours: [[6, 23]] },
  { x: 22.5, y: 22.5, color: '#d9534f', label: 'Sate malam', hours: [[17, 24], [0, 1]] },
  { x: 47.5, y: 12.5, color: '#e8794f', label: 'Es kopi SCBD', hours: [[7, 21]] },
  { x: 25.5, y: 31.5, color: '#2a9d8f', label: 'Es kelapa Tebet', hours: [[8, 19]] },
  { x: 10.5, y: 34.5, color: '#f4a261', label: 'Angkringan Tebet', hours: [[17, 24], [0, 2]] },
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
  /** Ujung-ujung jalur (koordinat petak, sudah termasuk jalur di sisi trotoar), berjalan bolak-balik. */
  from: [number, number];
  to: [number, number];
  /** Detik sekali jalan (satu arah). */
  dur: number;
  delay: number;
  shirt: string;
  /** Pejalan biasa, ondel-ondel (ikon Betawi), pedagang gerobak, siswa berseragam, ojol menunggu, atau pedagang asongan. */
  kind?: 'ondel' | 'pedagang' | 'siswa' | 'ojol' | 'asongan' | 'cleaner' | 'guard' | 'builder' | 'manager';
  /** Berdiri diam di `from` (menunggu, berjualan); `face` menentukan arah hadap (1 = kanan, -1 = kiri). */
  idle?: boolean;
  face?: 1 | -1;
  /** Sekali jalan (bukan bolak-balik): mulai pada `startMs` (jam dinding), lalu hilang atau tetap berdiri di tujuan. */
  once?: { startMs: number; after: 'stay' | 'vanish' };
  /** Hanya tampil pada rentang jam permainan ini (mis. anak sekolah pagi hari). */
  hours?: [number, number][];
  /** Tampil hanya bila kepadatan keramaian ≥ nilai ini (0 = selalu ada; makin besar makin hanya di jam sibuk). */
  crowd?: number;
  /** Penghuni kost yang sedang bepergian: dipakai untuk tampilan, nama, dan ketukan membuka profilnya. */
  who?: { id: string; name: string; female: boolean; hijab: boolean; mood: 'ok' | 'meh' | 'bad'; role?: 'penghuni' | 'calon' | 'juragan' | 'staff' };
}

/** Ruas trotoar lurus yang bebas rintangan: sumbu berjalan, garis tetap, dan petak awal..akhir (inklusif). */
export interface SidewalkRun {
  axis: 'x' | 'y';
  fixed: number;
  a: number;
  b: number;
}

/** Petak yang tak boleh dilewati pejalan kaki: bangunan/lahan, pohon, tiang listrik, dan kios. */
export function walkerBlockedTiles(): Set<string> {
  const blocked = new Set<string>();
  for (const r of solidFootprints()) for (let y = r.y; y < r.y + r.d; y++) for (let x = r.x; x < r.x + r.w; x++) blocked.add(`${x},${y}`);
  for (const [x, y] of TREES) blocked.add(`${x},${y}`);
  for (const [x, y] of POLES) blocked.add(`${Math.floor(x)},${Math.floor(y)}`);
  for (const st of STALLS) blocked.add(`${Math.floor(st.x)},${Math.floor(st.y)}`);
  for (const sg of SIGNALS) blocked.add(`${sg.x},${sg.y}`);
  return blocked;
}

/** Semua ruas trotoar yang boleh dilalui (≥ 3 petak), tanpa menyeberang jalan dan tanpa menembus apa pun. */
export function sidewalkRuns(): SidewalkRun[] {
  const g = buildGrid();
  const blocked = walkerBlockedTiles();
  const ok = (x: number, y: number): boolean => g[y]?.[x] === '=' && !blocked.has(`${x},${y}`);
  const runs: SidewalkRun[] = [];
  for (const axis of ['x', 'y'] as const) {
    const outer = axis === 'x' ? WORLD_H : WORLD_W;
    const inner = axis === 'x' ? WORLD_W : WORLD_H;
    for (let fixed = 0; fixed < outer; fixed++) {
      let start = -1;
      for (let i = 0; i <= inner; i++) {
        const free = i < inner && (axis === 'x' ? ok(i, fixed) : ok(fixed, i));
        if (free && start < 0) start = i;
        if (!free && start >= 0) { if (i - start >= 3) runs.push({ axis, fixed, a: start, b: i - 1 }); start = -1; }
      }
    }
  }
  // Satu petak trotoar yang sama bisa dilewati ruas mendatar dan tegak (sudut): pertahankan yang lebih panjang.
  return runs.filter((r) => r.b - r.a + 1 >= 3);
}

const SHIRTS = ['#e8794f', '#3b9585', '#5b7c99', '#d9534f', '#f6d36b', '#8e6bbf', '#2f7d4f', '#c0392b', '#5b9bd5', '#e76f51', '#2a9d8f', '#8a5a3c'] as const;

/** Jalur pejalan: titik tengah petak ± jalur samping supaya tidak menabrak tiang lampu di tengah trotoar. */
function walkerOf(id: string, run: SidewalkRun, salt: number, over: Partial<Walker> = {}): Walker {
  const h = tileHash(run.fixed, run.a, salt);
  const side = h % 2 === 0 ? 0.27 : 0.73;
  const a = run.a + 0.5, b = run.b + 0.5;
  const len = b - a;
  const dur = Math.max(16, Math.round(len * 5.5 + (h % 7)));
  const rev = (h >> 3) % 2 === 1;
  const p = (u: number): [number, number] => (run.axis === 'x' ? [u, run.fixed + side] : [run.fixed + side, u]);
  return { id, from: p(rev ? b : a), to: p(rev ? a : b), dur, delay: -((h >> 5) % dur), shirt: SHIRTS[(h >> 9) % SHIRTS.length]!, crowd: ((h >> 12) % 75) / 100, ...over };
}

/** Pejalan kaki: tiap ruas trotoar bebas rintangan diberi satu atau dua orang secara deterministik, ditambah ikon Jakarta. */
function buildWalkers(): Walker[] {
  const runs = sidewalkRuns();
  const out: Walker[] = [];
  const runAt = (x: number, y: number): SidewalkRun | undefined =>
    runs.filter((r) => (r.axis === 'x' ? r.fixed === y && x >= r.a && x <= r.b : r.fixed === x && y >= r.a && y <= r.b)).sort((p, q) => q.b - q.a - (p.b - p.a))[0];
  const used = new Set<SidewalkRun>();
  const special: [string, number, number, Partial<Walker>][] = [
    ['ondel1', 25, 6, { kind: 'ondel', shirt: '#d9322f', crowd: 0.2, hours: [[9, 22]] }],
    ['ondel2', 14, 6, { kind: 'ondel', shirt: '#e8794f', crowd: 0.25, hours: [[9, 22]] }],
    ['bakso', 3, 6, { kind: 'pedagang', shirt: '#2a9d8f', crowd: 0.1, hours: [[10, 22]] }],
    ['kopi', 35, 23, { kind: 'pedagang', shirt: '#8a5a3c', crowd: 0.1, hours: [[6, 23]] }],
  ];
  for (const [id, x, y, over] of special) {
    const r = runAt(x, y);
    if (!r) continue;
    used.add(r);
    out.push(walkerOf(id, r, 99, over));
  }
  runs.forEach((r, i) => {
    if (used.has(r)) return;
    const h = tileHash(r.fixed + (r.axis === 'x' ? 100 : 0), r.a, 5);
    const len = r.b - r.a + 1;
    if (h % 100 < 40) out.push(walkerOf(`w${i}`, r, 11));
    if (len >= 11 && (h >> 4) % 4 === 0) out.push(walkerOf(`w${i}b`, r, 23));
  });
  return out;
}

/**
 * Tokoh tetap kota Jakarta: ojol menunggu penumpang di pangkalan, pedagang asongan di lampu merah, anak sekolah berseragam
 * yang berangkat dan pulang di jam sekolah, dan juragan kost (pemain) berdiri di halaman depan kost.
 */
function buildAmbient(): Walker[] {
  const out: Walker[] = [];
  // trotoar di depan SD Negeri (baris 17, sisi barat) tempat anak sekolah berjalan
  const sd = sidewalkRuns().filter((r) => r.axis === 'x' && r.fixed === 17 && r.a <= 2).sort((p, q) => q.b - q.a - (p.b - p.a))[0];
  if (sd) {
    out.push(walkerOf('siswa1', sd, 31, { kind: 'siswa', shirt: '#ffffff', hours: [[6, 7.4], [12.4, 13.4]], crowd: undefined, dur: 22 }));
    out.push(walkerOf('siswa2', sd, 37, { kind: 'siswa', shirt: '#ffffff', hours: [[6, 7.4], [12.4, 13.4]], crowd: undefined, dur: 25, delay: -8 }));
    out.push(walkerOf('siswa3', sd, 43, { kind: 'siswa', shirt: '#ffffff', hours: [[6.2, 7.4], [12.4, 13.4]], crowd: undefined, dur: 28, delay: -15 }));
  }
  const idle = (id: string, kind: NonNullable<Walker['kind']>, x: number, y: number, face: 1 | -1, over: Partial<Walker> = {}): Walker => ({
    id, kind, from: [x, y], to: [x, y], dur: 100, delay: 0, shirt: '#2a9d8f', idle: true, face, ...over,
  });
  // pangkalan ojol dekat stasiun MRT, mal, SCBD, dan Tebet, serta pedagang asongan di sudut lampu merah
  out.push(idle('ojol1', 'ojol', 27.6, 9.7, -1, { hours: [[6, 23]], crowd: 0.1 }));
  out.push(idle('ojol2', 'ojol', 27.4, 11.4, -1, { hours: [[7, 22]], crowd: 0.3 }));
  out.push(idle('ojol3', 'ojol', 27.3, 17.7, 1, { hours: [[6, 23]], crowd: 0.2, shirt: '#2f7d4f' }));
  out.push(idle('ojol4', 'ojol', 46.4, 10.6, -1, { hours: [[7, 22]], crowd: 0.2, shirt: '#1f8f4f' }));
  out.push(idle('ojol5', 'ojol', 22.6, 33.4, 1, { hours: [[7, 22]], crowd: 0.25, shirt: '#2f7d4f' }));
  out.push(idle('asongan1', 'asongan', 22.7, 12.7, -1, { hours: [[7, 21]], crowd: 0.45, shirt: '#e76f51' }));
  out.push(idle('asongan2', 'asongan', 19.5, 18.4, 1, { hours: [[7, 21]], crowd: 0.5, shirt: '#5b9bd5' }));
  out.push(idle('asongan3', 'asongan', 44.5, 12.6, -1, { hours: [[8, 20]], crowd: 0.35, shirt: '#e8794f' }));
  return out;
}

export const WALKERS: Walker[] = [...buildWalkers(), ...buildAmbient()];

/** Titik berdiri juragan kost (pemain) di halaman depan; avatar dibuat dari data permainan. */
export const JURAGAN_SPOT: [number, number] = [13.4, 11.4];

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
  { id: 't1', kind: 'mpv', axis: 'x', lane: 16.6, from: 0, to: 54, dur: 50, delay: 0, color: '#e8794f' },
  { id: 't2', kind: 'angkot', axis: 'x', lane: 16.3, from: 0, to: 54, dur: 60, delay: -28, color: '#2a9d8f' },
  { id: 't3', kind: 'sedan', axis: 'x', lane: 14.4, from: 0, to: 54, dur: 45, delay: -10, color: '#d9534f', reverse: true },
  { id: 't4', kind: 'bajaj', axis: 'x', lane: 14.7, from: 0, to: 54, dur: 68, delay: -36, color: '#f08a24', reverse: true },
  { id: 't5', kind: 'bus', axis: 'x', lane: 15.3, from: 0, to: 54, dur: 58, delay: -14, color: '#2d6fb3' },
  { id: 't6', kind: 'bus', axis: 'x', lane: 15.7, from: 0, to: 54, dur: 64, delay: -40, color: '#2d6fb3', reverse: true },
  { id: 't7', kind: 'motor', axis: 'x', lane: 16.8, from: 0, to: 54, dur: 36, delay: -18, color: '#1f8f4f', reverse: true },
  // Jl. Kuningan Raya (utara) dan jalan inspeksi kanal (selatan)
  { id: 't8', kind: 'sedan', axis: 'x', lane: 5.3, from: 0, to: 54, dur: 52, delay: -5, color: '#5b7c99' },
  { id: 't9', kind: 'motor', axis: 'x', lane: 5.7, from: 0, to: 54, dur: 34, delay: -14, color: '#266d5c', reverse: true },
  { id: 't10', kind: 'bajaj', axis: 'x', lane: 24.3, from: 0, to: 54, dur: 74, delay: -22, color: '#f08a24' },
  { id: 't11', kind: 'mpv', axis: 'x', lane: 24.7, from: 0, to: 54, dur: 54, delay: -32, color: '#f6d36b', reverse: true },
  // Jl. Setiabudi Raya (tegak, menyeberang Jembatan Kanal)
  { id: 't12', kind: 'sedan', axis: 'y', lane: 20.35, from: 0, to: 40, dur: 44, delay: -4, color: '#d9534f' },
  { id: 't13', kind: 'angkot', axis: 'y', lane: 20.4, from: 0, to: 40, dur: 56, delay: -26, color: '#e76f51' },
  { id: 't14', kind: 'mpv', axis: 'y', lane: 21.6, from: 0, to: 40, dur: 46, delay: -14, color: '#3b9585', reverse: true },
  { id: 't15', kind: 'motor', axis: 'y', lane: 21.7, from: 0, to: 40, dur: 32, delay: -9, color: '#1f8f4f', reverse: true },
  // Jl. Kuningan Timur dan Gang Mawar
  { id: 't16', kind: 'sedan', axis: 'y', lane: 30.35, from: 0, to: 26, dur: 32, delay: -7, color: '#5b7c99' },
  { id: 't17', kind: 'motor', axis: 'y', lane: 30.65, from: 0, to: 26, dur: 22, delay: -13, color: '#f6d36b', reverse: true },
  { id: 't18', kind: 'motor', axis: 'y', lane: 9.4, from: 5, to: 25, dur: 30, delay: -3, color: '#1f8f4f' },
  { id: 't19', kind: 'bajaj', axis: 'y', lane: 9.65, from: 5, to: 25, dur: 46, delay: -21, color: '#f08a24', reverse: true },
  // Jl. H.R. Rasuna Said (koridor SCBD Timur, menyeberang Jembatan Rasuna)
  { id: 't20', kind: 'sedan', axis: 'y', lane: 42.35, from: 0, to: 40, dur: 42, delay: -3, color: '#3b6ea5' },
  { id: 't21', kind: 'mpv', axis: 'y', lane: 42.4, from: 0, to: 40, dur: 52, delay: -25, color: '#e8794f' },
  { id: 't22', kind: 'sedan', axis: 'y', lane: 43.6, from: 0, to: 40, dur: 44, delay: -11, color: '#2a9d8f', reverse: true },
  { id: 't23', kind: 'motor', axis: 'y', lane: 43.7, from: 0, to: 40, dur: 30, delay: -22, color: '#1f8f4f', reverse: true },
  // Jl. Tebet Raya (selatan Kanal Banjir)
  { id: 't24', kind: 'angkot', axis: 'x', lane: 35.3, from: 0, to: 54, dur: 58, delay: -6, color: '#2a9d8f' },
  { id: 't25', kind: 'sedan', axis: 'x', lane: 35.7, from: 0, to: 54, dur: 46, delay: -19, color: '#d9534f', reverse: true },
  { id: 't26', kind: 'bajaj', axis: 'x', lane: 35.35, from: 0, to: 54, dur: 68, delay: -34, color: '#f08a24' },
  { id: 't27', kind: 'motor', axis: 'x', lane: 35.75, from: 0, to: 54, dur: 34, delay: -28, color: '#f6d36b', reverse: true },
];

