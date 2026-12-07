import type { CityId } from '../engine/types';
import {
  deriveWorld, roadAxis, WORLD_H, WORLD_W,
  type Landmark, type Lot, type Prop, type PropKind, type Rect, type RoadAxis, type Route, type SidewalkRun, type VehicleKind,
  type Walker, type WorldBuilding, type WorldFeatures, type WorldSpec, type WorldType,
} from './worldKit';
import { YOGYAKARTA_SPEC } from './worldYogya';
import { BANDUNG_SPEC } from './worldBandung';
import { SURABAYA_SPEC } from './worldSurabaya';

/**
 * Dunia peta per kota. Jakarta didefinisikan di sini (kawasan Setiabudi, Jakarta Selatan); kota lain di berkas sendiri.
 * Semua isi dunia berupa data, jadi menambah kawasan atau bangunan tidak menyentuh kode penggambaran. Nama-nama ekspor
 * lama (LOTS, BUILDINGS, TRAFFIC, ...) kini mengikuti dunia yang sedang aktif (`setActiveWorld`).
 *
 * Kode petak: . rumput/halaman  = trotoar  # jalan  b jalur busway  c paving kawasan bisnis  ~ air kanal
 *             s tanggul  d tanah kosong  p taman  g lapangan  x kawasan terkunci  w sawah
 */
export { WORLD_W, WORLD_H, roadAxis };
export type { Landmark, Lot, Prop, PropKind, Rect, RoadAxis, Route, SidewalkRun, VehicleKind, Walker, WorldBuilding, WorldFeatures, WorldSpec, WorldType };

const J_KOST_SPOT = { x: 11, y: 9, d: 2 } as const;

const J_LOTS: Lot[] = [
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
const J_PARKING = { x: 16, y: 9, w: 2, d: 2 } as const;

const J_BUILDINGS: WorldBuilding[] = [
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

const J_TREES: [number, number][] = [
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

const J_LANDMARKS: Landmark[] = [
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
/** Pos satpam di halaman depan kost (petak kosong di antara rumah ronda dan pohon): selalu berdiri, dihuni satpam bila direkrut. */
const J_GUARD_POST = { x: 14, y: 12 } as const;

/** Tempat kerja karyawan di sekitar kost (koordinat petak). Halaman depan sempit: dipilih petak yang kosong dari pohon, mobil, dan warung. */
const J_STAFF_SPOTS = {
  satpam: [14.55, 11.5] as [number, number],
  pengelola: [15.55, 11.5] as [number, number],
  tukang: [12.5, 12.5] as [number, number],
  /** Tukang kebersihan menyapu trotoar di depan kost, bolak-balik. */
  sapu: [[13.3, 13.5], [15.6, 13.5]] as [[number, number], [number, number]],
  /** Tumpukan bahan bangunan saat ada proyek. */
  bahan: [11.5, 11.5] as [number, number],
};


/** Tiang listrik di gang (kabel semrawut khas kampung kota): ujung-ujung kabel menyambung tiang-tiang ini. */
const J_POLES: [number, number][] = [
  [8.5, 7.5], [8.5, 11.5], [10.5, 7.5], [10.5, 11.5], [8.5, 18.5], [8.5, 21.5], [10.5, 18.5], [10.5, 21.5],
];
const J_WIRES: [number, number][][] = [
  [[8.5, 7.5], [8.5, 11.5]], [[10.5, 7.5], [10.5, 11.5]], [[8.5, 7.5], [10.5, 7.5]], [[8.5, 11.5], [10.5, 11.5]],
  [[8.5, 18.5], [8.5, 21.5]], [[10.5, 18.5], [10.5, 21.5]], [[8.5, 18.5], [10.5, 18.5]], [[8.5, 21.5], [10.5, 21.5]],
  [[10.5, 11.5], [10.5, 18.5]], [[8.5, 11.5], [8.5, 18.5]],
];

/** Umbul-umbul 17-an: bentang melintang di atas jalan. */
const J_BUNTING_SPANS: [[number, number], [number, number]][] = [
  [[19.5, 9.5], [22.5, 9.5]], [[19.5, 20.5], [22.5, 20.5]], [[29.5, 9.5], [31.5, 9.5]],
  [[41.5, 9.5], [44.5, 9.5]], [[19.5, 32.5], [22.5, 32.5]],
];

/** Lampu lalu lintas di sudut persimpangan (tiang di trotoar, menghadap perempatan). */
const J_SIGNALS: { x: number; y: number; phase: number }[] = [
  { x: 19, y: 13, phase: 0 }, { x: 22, y: 17, phase: 0 }, { x: 22, y: 13, phase: 1 }, { x: 19, y: 17, phase: 1 },
  { x: 29, y: 13, phase: 1 }, { x: 31, y: 17, phase: 1 }, { x: 31, y: 13, phase: 0 }, { x: 29, y: 17, phase: 0 },
  { x: 8, y: 13, phase: 0 }, { x: 10, y: 17, phase: 0 },
  { x: 41, y: 13, phase: 0 }, { x: 44, y: 17, phase: 0 }, { x: 44, y: 13, phase: 1 }, { x: 41, y: 17, phase: 1 },
  { x: 19, y: 34, phase: 0 }, { x: 22, y: 36, phase: 0 },
  { x: 41, y: 34, phase: 0 }, { x: 44, y: 36, phase: 0 },
];

/** Motor terparkir di halaman kampung dan sekitar kost (ciri khas Jakarta: motor di mana-mana). */
const J_PARKED: { x: number; y: number; color: string; flip?: boolean }[] = [
  { x: 2.5, y: 9.55, color: '#d9534f' }, { x: 5.5, y: 9.6, color: '#2a9d8f', flip: true }, { x: 2.4, y: 12.55, color: '#5b7c99' },
  { x: 6.4, y: 9.4, color: '#f6d36b' }, { x: 13.5, y: 11.6, color: '#8e6bbf' }, { x: 16.5, y: 11.6, color: '#d9534f', flip: true },
  { x: 18.5, y: 9.55, color: '#2a9d8f' }, { x: 4.5, y: 20.55, color: '#e8794f' }, { x: 6.5, y: 20.5, color: '#3b9585', flip: true },
  { x: 17.5, y: 20.55, color: '#5b7c99' }, { x: 35.5, y: 12.5, color: '#f6d36b' }, { x: 26.5, y: 12.5, color: '#d9534f' },
  { x: 45.5, y: 12.5, color: '#2a9d8f' }, { x: 47.5, y: 22.5, color: '#e8794f', flip: true },
  { x: 3.5, y: 33.5, color: '#5b7c99' }, { x: 13.5, y: 33.5, color: '#d9534f', flip: true },
  { x: 37.5, y: 33.5, color: '#f6d36b' }, { x: 52.5, y: 33.5, color: '#8e6bbf' },
];

/** Kios/tenda kaki lima di pinggir jalan (angkringan, kopi keliling, warung tenda). */
const J_STALLS: { x: number; y: number; color: string; label?: string; hours: [number, number][] }[] = [
  { x: 11.5, y: 6.0, color: '#e8794f', label: 'Nasi uduk', hours: [[5, 11]] },
  { x: 28.5, y: 12.5, color: '#2a9d8f', label: 'Kopi', hours: [[6, 23]] },
  { x: 22.5, y: 22.5, color: '#d9534f', label: 'Sate malam', hours: [[17, 24], [0, 1]] },
  { x: 47.5, y: 12.5, color: '#e8794f', label: 'Es kopi SCBD', hours: [[7, 21]] },
  { x: 25.5, y: 31.5, color: '#2a9d8f', label: 'Es kelapa Tebet', hours: [[8, 19]] },
  { x: 10.5, y: 34.5, color: '#f4a261', label: 'Angkringan Tebet', hours: [[17, 24], [0, 2]] },
];


/** Titik berdiri juragan kost (pemain) di halaman depan; avatar dibuat dari data permainan. */
const J_JURAGAN_SPOT: [number, number] = [13.4, 11.4];


/** Lalu lintas Jakarta: mobil, angkot, bajaj oranye, ojol, dan bus Transjakarta di jalur khususnya. */
const J_TRAFFIC: Route[] = [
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



const JAKARTA_SPEC: WorldSpec = {
  id: 'jakarta',
  districtName: 'Setiabudi – SCBD – Tebet, Jakarta Selatan',
  features: { busway: true, mrt: true, cfd: true, nightMarket: true, flood: true, north: true },
  kostSpot: J_KOST_SPOT,
  lots: J_LOTS,
  parking: J_PARKING,
  buildings: J_BUILDINGS,
  trees: J_TREES,
  landmarks: J_LANDMARKS,
  guardPost: J_GUARD_POST,
  staffSpots: J_STAFF_SPOTS,
  poles: J_POLES,
  wires: J_WIRES,
  bunting: J_BUNTING_SPANS,
  signals: J_SIGNALS,
  parked: J_PARKED,
  stalls: J_STALLS,
  juraganSpot: J_JURAGAN_SPOT,
  traffic: J_TRAFFIC,
  crossings: {
    x: [[9, 10], [20, 22], [30, 31], [42, 44]],
    y: [[5, 6], [14, 17], [24, 25], [35, 36]],
  },
  busStops: [15.5, 25.5, 46.5],
  paint(fill) {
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
  for (const x of [9, 20, 21, 30, 42, 43]) fill(x, 15, 1, 1, '#');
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
  },
  specialWalkers: [

    ['ondel1', 25, 6, { kind: 'ondel', shirt: '#d9322f', crowd: 0.2, hours: [[9, 22]] }],
    ['ondel2', 14, 6, { kind: 'ondel', shirt: '#e8794f', crowd: 0.25, hours: [[9, 22]] }],
    ['bakso', 3, 6, { kind: 'pedagang', shirt: '#2a9d8f', crowd: 0.1, hours: [[10, 22]] }],
    ['kopi', 35, 23, { kind: 'pedagang', shirt: '#8a5a3c', crowd: 0.1, hours: [[6, 23]] }],
    ],
  ambient({ runs, walkerOf, idle }) {
    const out: Walker[] = [];
  // trotoar di depan SD Negeri (baris 17, sisi barat) tempat anak sekolah berjalan
  const sd = runs.filter((r) => r.axis === 'x' && r.fixed === 17 && r.a <= 2).sort((p, q) => q.b - q.a - (p.b - p.a))[0];
  if (sd) {
    out.push(walkerOf('siswa1', sd, 31, { kind: 'siswa', shirt: '#ffffff', hours: [[6, 7.4], [12.4, 13.4]], crowd: undefined, dur: 22 }));
    out.push(walkerOf('siswa2', sd, 37, { kind: 'siswa', shirt: '#ffffff', hours: [[6, 7.4], [12.4, 13.4]], crowd: undefined, dur: 25, delay: -8 }));
    out.push(walkerOf('siswa3', sd, 43, { kind: 'siswa', shirt: '#ffffff', hours: [[6.2, 7.4], [12.4, 13.4]], crowd: undefined, dur: 28, delay: -15 }));
  }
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
  },
};

// ---- Registri dunia dan dunia aktif ----

const WORLDS: Partial<Record<CityId, WorldSpec>> = { jakarta: JAKARTA_SPEC, yogyakarta: YOGYAKARTA_SPEC, bandung: BANDUNG_SPEC, surabaya: SURABAYA_SPEC };
let active: WorldSpec = JAKARTA_SPEC;
const listeners = new Set<() => void>();

/** Kota yang punya peta sendiri. */
export const hasWorld = (id: CityId): boolean => id in WORLDS;
export const worldIds = (): CityId[] => Object.keys(WORLDS) as CityId[];
export const worldSpecOf = (id: CityId): WorldSpec => WORLDS[id] ?? JAKARTA_SPEC;
export const activeWorldId = (): CityId => active.id;
export const activeWorld = (): WorldSpec => active;
export const worldFeatures = (): WorldFeatures => active.features;

/** Ganti dunia aktif; modul yang menyimpan cache turunan peta mendaftar lewat `onWorldChange` untuk menyegarkannya. */
export function setActiveWorld(id: CityId): void {
  const next = worldSpecOf(id);
  if (next === active) return;
  active = next;
  for (const l of [...listeners]) l();
}
export function onWorldChange(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

/** Larik/objek "hidup": isinya selalu milik dunia aktif, jadi kode lama yang mengimpor LOTS, BUILDINGS, dst. tetap bekerja. */
function live<T extends object>(get: () => T): T {
  const target = (Array.isArray(get()) ? [] : {}) as T;
  return new Proxy(target, {
    get: (_t, p) => Reflect.get(get(), p),
    has: (_t, p) => Reflect.has(get(), p),
    ownKeys: () => Reflect.ownKeys(get()),
    getOwnPropertyDescriptor: (_t, p) => {
      const d = Reflect.getOwnPropertyDescriptor(get(), p);
      if (!d) return undefined;
      return Array.isArray(target) && p === 'length' ? { ...d, configurable: false } : { ...d, configurable: true };
    },
  });
}

const derived = () => deriveWorld(active);

export const DISTRICT_NAME = 'Setiabudi – SCBD – Tebet, Jakarta Selatan';
export const DISTRICT_NAME_OF = (id: CityId): string => worldSpecOf(id).districtName;
export const districtName = (): string => active.districtName;
export const KOST_SPOT = live(() => active.kostSpot);
export const LOTS = live(() => active.lots);
export const PARKING = live(() => active.parking);
export const BUILDINGS = live(() => active.buildings);
export const TREES = live(() => active.trees);
export const LANDMARKS = live(() => active.landmarks);
export const GUARD_POST = live(() => active.guardPost);
export const STAFF_SPOTS = live(() => active.staffSpots);
export const POLES = live(() => active.poles);
export const WIRES = live(() => active.wires);
export const BUNTING_SPANS = live(() => active.bunting);
export const SIGNALS = live(() => active.signals);
export const PARKED = live(() => active.parked);
export const STALLS = live(() => active.stalls);
export const JURAGAN_SPOT = live(() => active.juraganSpot);
export const TRAFFIC = live(() => active.traffic);
export const WALKERS = live(() => derived().walkers);
export const CROSSINGS = live(() => active.crossings);
export const BUS_STOPS = live(() => active.busStops);

export const buildGrid = (): string[][] => derived().grid();
export const solidFootprints = (): Rect[] => derived().solid.map((r) => ({ ...r }));
export const walkerBlockedTiles = (): Set<string> => new Set(derived().blocked);
export const sidewalkRuns = (): SidewalkRun[] => derived().runs.map((r) => ({ ...r }));
export const lampPositions = (): [number, number][] => derived().lamps;
export const propList = (): Prop[] => derived().props;

/** Semua kavling di semua kota (untuk mencari kavling milik pemain di kota mana pun). */
export const allLots = (): Lot[] => worldIds().flatMap((id) => worldSpecOf(id).lots);
export const lotCityId = (lotId: string): CityId => worldIds().find((id) => worldSpecOf(id).lots.some((l) => l.id === lotId)) ?? 'jakarta';
