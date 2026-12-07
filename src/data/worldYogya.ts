import {
  gridOf, solidOf, tileHash,
  type Lot, type Route, type WorldBuilding, type WorldSpec,
} from './worldKit';

/**
 * Peta Yogyakarta: kawasan Pogung – Sinduadi di koridor Jl. Kaliurang menuju lereng Merapi.
 * Tata letaknya sengaja berbeda jauh dari Jakarta:
 * - Zona utara (y=0..7) terbuka penuh menjadi hamparan sawah kaki Merapi, Embung Sinduadi, dan Taman Monjali,
 *   ditembus satu poros utama Jl. Kaliurang ke utara menuju Gunung Merapi.
 * - Selokan Mataram mengalir berbelok (S-curve: y=25..26 di barat, turun di tengah, y=28..29 di timur), bukan kanal lurus.
 * - Jl. Bulaksumur, Jl. Pogung Utara, dan Gang Pogung membentuk pertigaan T organik di sekitar kampus UGM & kampung kos Joglo.
 * - Sentra Angkringan lesehan dan warung kaki lima hidup dari sore hingga dini hari.
 */
const KOST_SPOT = { x: 26, y: 13, d: 2 } as const;
const PARKING = { x: 28, y: 15, w: 2, d: 2 } as const;
const GUARD_POST = { x: 26, y: 16 } as const;

// Harga kavling lebih ramah dari Jakarta (kota pelajar), tetap menjaga seluruh ID lot_yg_* untuk kompatibilitas save.
const LOTS: Lot[] = [
  // Belakang kost Joglo (kampung kos Pogung)
  { id: 'lot_yg_belakang1', x: 26, y: 11, w: 2, d: 2, name: 'Tanah belakang kost', price: 35_000_000 },
  { id: 'lot_yg_belakang2', x: 29, y: 11, w: 2, d: 2, name: 'Tanah samping kost', price: 38_000_000 },
  // Gang Pogung (kampung padat mahasiswa)
  { id: 'lot_yg_gang1', x: 36, y: 16, w: 2, d: 2, name: 'Kavling Gang Pogung 1', price: 42_000_000 },
  { id: 'lot_yg_gang2', x: 39, y: 16, w: 2, d: 2, name: 'Kavling Gang Pogung 2', price: 45_000_000 },
  // Muka Jl. Kaliurang & Persatuan (paling ramai)
  { id: 'lot_yg_kaliurang1', x: 25, y: 22, w: 2, d: 2, name: 'Kavling Kaliurang Km 5', price: 70_000_000 },
  { id: 'lot_yg_kaliurang2', x: 28, y: 22, w: 2, d: 2, name: 'Kavling Kaliurang Km 5,5', price: 78_000_000 },
  // Tepi sawah kaki Merapi di utara (murah, sejuk, pemandangan gunung)
  { id: 'lot_yg_sawah1', x: 16, y: 2, w: 2, d: 2, name: 'Kavling Sawah Sinduadi 1', price: 30_000_000 },
  { id: 'lot_yg_sawah2', x: 26, y: 2, w: 2, d: 2, name: 'Kavling Sawah Sinduadi 2', price: 32_000_000 },
  { id: 'lot_yg_sawah3', x: 31, y: 2, w: 2, d: 2, name: 'Kavling Sawah Sinduadi 3', price: 36_000_000 },
  // Dekat Hartono Mall dan Jl. Monjali Selatan (wisata dan perantau)
  { id: 'lot_yg_selatan1', x: 37, y: 35, w: 2, d: 2, name: 'Kavling Monjali Selatan 1', price: 55_000_000 },
  { id: 'lot_yg_selatan2', x: 40, y: 35, w: 2, d: 2, name: 'Kavling Monjali Selatan 2', price: 58_000_000 },
  { id: 'lot_yg_palagan', x: 49, y: 22, w: 2, d: 2, name: 'Kavling Palagan Tentara Pelajar', price: 85_000_000 },
];

const BUILDINGS: WorldBuilding[] = [
  // Utara: sawah kaki Merapi, Embung Wisata Sinduadi & Monumen Jogja Kembali di tengah taman
  { id: 'h_sawah1', type: 'house', x: 2, y: 5, w: 2, d: 2, h: 14, wall: '#e8d5b0', roof: '#b4532f' },
  { id: 'embung', type: 'joglo', x: 12, y: 3, w: 2, d: 2, h: 15, wall: '#efe4c8', roof: '#b4532f', label: 'Embung Wisata Sinduadi', sub: 'Level 12 • Rp 450jt' },
  { id: 'h_e1c', type: 'house', x: 36, y: 4, w: 2, d: 2, h: 15, wall: '#d9e8c9', roof: '#9a4f30', tin: true },
  { id: 'monjali', type: 'monumen', x: 45, y: 2, w: 3, d: 3, h: 86, wall: '#e8e4d8', label: 'Monumen Jogja Kembali', sub: 'Monjali' },
  // Kampus UGM & Boulevard Hijau (barat)
  { id: 'gsp', type: 'joglo', x: 1, y: 10, w: 5, d: 3, h: 28, wall: '#efe4c8', roof: '#9c4a2b', label: 'Grha Sabha Pramana', sub: 'Balairung UGM' },
  { id: 'fmipa', type: 'campus', x: 6, y: 10, w: 2, d: 3, h: 36, wall: '#e8dcc0', label: 'Fakultas MIPA' },
  { id: 'ft', type: 'campus', x: 1, y: 14, w: 4, d: 3, h: 42, wall: '#ece0c6', label: 'Fakultas Teknik UGM', sub: 'Blok T' },
  { id: 'perpus', type: 'kolonial', x: 6, y: 14, w: 2, d: 3, h: 32, wall: '#efe4c8', label: 'Perpustakaan Pusat', sub: 'Bangunan kolonial' },
  { id: 'rektorat', type: 'campus', x: 11, y: 10, w: 4, d: 3, h: 40, wall: '#ece0c6', label: 'Rektorat UGM', sub: 'Gedung Pusat' },
  { id: 'masjid_ugm', type: 'masjid', x: 16, y: 10, w: 4, d: 3, h: 22, wall: '#f3efe2', label: 'Masjid Kampus UGM' },
  { id: 'fk', type: 'campus', x: 11, y: 14, w: 4, d: 3, h: 38, wall: '#ece0c6', label: 'Fakultas Kedokteran' },
  { id: 'bundaran', type: 'monumen', x: 17, y: 14, w: 2, d: 2, h: 58, wall: '#f4efe0', label: 'Tugu Bundaran UGM' },
  { id: 'halte_ugm', type: 'halte', x: 16, y: 18, w: 3, d: 1, h: 10, wall: '#bfe0ee', label: 'Halte Trans Jogja UGM' },
  // Kampung kos sisi timur Jl. Kaliurang (sekitar Kost Joglo)
  { id: 'rv_pogung1', type: 'rival', x: 31, y: 11, w: 2, d: 2, h: 26, wall: '#f1e3c8', roof: '#8e6bbf', label: 'Kost Putri Pogung Asri', sub: 'Saingan' },
  { id: 'burjo', type: 'shop', x: 25, y: 17, w: 2, d: 1, h: 12, wall: '#cfe8dd', roof: '#e8794f', label: 'Burjo Pogung 24 Jam' },
  { id: 'fotokopi', type: 'shop', x: 30, y: 17, w: 2, d: 1, h: 12, wall: '#f6e7c8', roof: '#3b6ea5', label: 'Fotokopi & ATK' },
  // Gang Pogung (kampung padat, Pendopo Joglo & saingan)
  { id: 'h_e1a', type: 'house', x: 36, y: 11, w: 2, d: 2, h: 16, wall: '#e8c58c', roof: '#c0392b', tin: true },
  { id: 'rv_merapi', type: 'rival', x: 39, y: 11, w: 2, d: 2, h: 26, wall: '#e6d5ef', roof: '#8e6bbf', label: 'Kost Putra Merapi', sub: 'Saingan' },
  { id: 'h_e1b', type: 'house', x: 42, y: 11, w: 2, d: 2, h: 18, wall: '#c9d9e8', roof: '#e67e22' },
  { id: 'joglo', type: 'joglo', x: 36, y: 14, w: 3, d: 2, h: 18, wall: '#e8d9b0', roof: '#8a4626', label: 'Pendopo Joglo', sub: 'Balai warga' },
  { id: 'rv_pogung2', type: 'rival', x: 41, y: 14, w: 2, d: 2, h: 26, wall: '#ece0c6', roof: '#3b6ea5', label: 'Kost Pak Darto', sub: 'Saingan' },
  { id: 'halte_palagan', type: 'halte', x: 40, y: 18, w: 3, d: 1, h: 10, wall: '#bfe0ee', label: 'Halte Trans Jogja Palagan' },
  // Sisi timur Jl. Palagan
  { id: 'apt_castle', type: 'flat', x: 49, y: 11, w: 4, d: 3, h: 58, wall: '#f2c6c2', label: 'Apartemen Student Castle' },
  { id: 'bb_palagan', type: 'billboard', x: 48, y: 15, w: 1, d: 1, h: 46, wall: '#e9c46a' },
  { id: 'h_e2', type: 'house', x: 50, y: 15, w: 2, d: 2, h: 18, wall: '#f0d6c0', roof: '#c0392b', tin: true },
  { id: 'h_e2b', type: 'house', x: 52, y: 22, w: 1, d: 2, h: 16, wall: '#d9e8c9', roof: '#2e8b6a' },
  // Barisan kuliner, pasar & Sentra Angkringan di selatan Jl. Persatuan
  { id: 'h_w0a', type: 'house', x: 1, y: 22, w: 2, d: 2, h: 16, wall: '#e8c58c', roof: '#c0392b', tin: true },
  { id: 'sd_muh', type: 'school', x: 4, y: 22, w: 3, d: 2, h: 24, wall: '#d7c8e6', roof: '#3b6ea5', label: 'SD Muhammadiyah Pogung' },
  { id: 'ruko_k1', type: 'ruko', x: 11, y: 22, w: 2, d: 2, h: 34, wall: '#f4c7a1', label: 'Gudeg Kaliurang' },
  { id: 'ruko_k2', type: 'ruko', x: 13, y: 22, w: 2, d: 2, h: 34, wall: '#bfe0d6', label: 'Fotokopi Skripsi' },
  { id: 'pasar', type: 'shop', x: 16, y: 22, w: 4, d: 2, h: 14, wall: '#f6efe0', label: 'Pasar Pogung' },
  { id: 'koperasi', type: 'shop', x: 31, y: 22, w: 2, d: 2, h: 14, wall: '#f6efe0', roof: '#c0392b', label: 'Koperasi Mahasiswa' },
  { id: 'ruko_e1', type: 'ruko', x: 36, y: 22, w: 2, d: 2, h: 34, wall: '#e5d4f0', label: 'Ruko Pogung Baru' },
  { id: 'angkringan', type: 'angkringan', x: 39, y: 22, w: 3, d: 2, h: 13, wall: '#e8d9b0', roof: '#2c6aa0', label: 'Angkringan Lik Man', sub: 'Kopi Joss & Lesehan' },
  { id: 'h_e1d', type: 'house', x: 36, y: 25, w: 2, d: 2, h: 16, wall: '#f0d6c0', roof: '#d35400', tin: true },
  // Jembatan Selokan Mataram (ketinggian berbeda mengikuti belokan selokan)
  { id: 'jbt_kaliurang', type: 'bridge', x: 22, y: 24, w: 2, d: 4, h: 6, wall: '#c9b79a', label: 'Jembatan Selokan Mataram' },
  { id: 'jbt_palagan', type: 'bridge', x: 45, y: 27, w: 2, d: 4, h: 6, wall: '#c9b79a', label: 'Jembatan Palagan' },
  // Selatan: sawah Karangwuni, lapangan desa, mal, sekolah, hotel
  { id: 'h_w0b', type: 'house', x: 16, y: 29, w: 2, d: 2, h: 16, wall: '#c9d9e8', roof: '#e67e22' },
  { id: 'h_s1', type: 'house', x: 3, y: 35, w: 2, d: 2, h: 14, wall: '#e8c58c', roof: '#c0392b', tin: true },
  { id: 'h_s2', type: 'house', x: 12, y: 36, w: 2, d: 2, h: 14, wall: '#f0d6c0', roof: '#d35400', tin: true },
  { id: 'hartono', type: 'mall', x: 31, y: 35, w: 5, d: 3, h: 36, wall: '#c9d2da', label: 'Hartono Mall', sub: 'Mal' },
  { id: 'rv_selatan', type: 'rival', x: 26, y: 38, w: 3, d: 2, h: 26, wall: '#f1e3c8', roof: '#8e6bbf', label: 'Kost Eksklusif Monjali', sub: 'Saingan' },
  { id: 'sma7', type: 'school', x: 37, y: 38, w: 4, d: 2, h: 24, wall: '#d7c8e6', roof: '#3b6ea5', label: 'SMA Negeri Sinduadi' },
  { id: 'hotel', type: 'flat', x: 49, y: 35, w: 4, d: 3, h: 58, wall: '#e8d2be', label: 'Hotel Sinduadi' },
  { id: 'rusunawa', type: 'flat', x: 49, y: 38, w: 3, d: 2, h: 46, wall: '#bcd7ec', label: 'Rusunawa Sinduadi' },
];

const TRAFFIC: Route[] = [
  // Jl. Persatuan / Boulevard UGM (y=19-20): motor dominan, Trans Jogja hijau-kuning, sepeda ontel, becak, andong
  { id: 'y1', kind: 'motor', axis: 'x', lane: 19.35, from: 0, to: 54, dur: 34, delay: 0, color: '#d9534f' },
  { id: 'y2', kind: 'motor', axis: 'x', lane: 19.7, from: 0, to: 54, dur: 30, delay: -12, color: '#2a9d8f' },
  { id: 'y3', kind: 'bus', axis: 'x', lane: 19.55, from: 0, to: 54, dur: 62, delay: -22, color: '#2f8a4e' },
  { id: 'y4', kind: 'mpv', axis: 'x', lane: 19.65, from: 0, to: 54, dur: 52, delay: -35, color: '#5b7c99' },
  { id: 'y5', kind: 'motor', axis: 'x', lane: 20.3, from: 0, to: 54, dur: 32, delay: -6, color: '#f6d36b', reverse: true },
  { id: 'y6', kind: 'sedan', axis: 'x', lane: 20.6, from: 0, to: 54, dur: 48, delay: -26, color: '#8e6bbf', reverse: true },
  { id: 'y7', kind: 'becak', axis: 'x', lane: 20.45, from: 0, to: 54, dur: 96, delay: -40, color: '#e8794f', reverse: true },
  { id: 'y8', kind: 'bus', axis: 'x', lane: 20.4, from: 0, to: 54, dur: 66, delay: -50, color: '#2f8a4e', reverse: true },
  { id: 'y9', kind: 'angkot', axis: 'x', lane: 19.5, from: 0, to: 54, dur: 70, delay: -8, color: '#2a9d8f' },
  { id: 'y32', kind: 'sepeda', axis: 'x', lane: 19.82, from: 0, to: 34, dur: 56, delay: -17, color: '#1d4ed8' },
  { id: 'y33', kind: 'andong', axis: 'x', lane: 20.52, from: 0, to: 54, dur: 118, delay: -64, color: '#a9783f' },
  // Jl. Pogung Utara (y=9, dari Jl. Kaliurang ke timur) & Jl. Monjali Selatan (y=33)
  { id: 'y10', kind: 'motor', axis: 'x', lane: 9.3, from: 22, to: 54, dur: 24, delay: -3, color: '#1f8f4f' },
  { id: 'y11', kind: 'mpv', axis: 'x', lane: 9.7, from: 22, to: 54, dur: 40, delay: -15, color: '#e8794f', reverse: true },
  { id: 'y12', kind: 'becak', axis: 'x', lane: 9.5, from: 22, to: 54, dur: 78, delay: -33, color: '#3b9585' },
  { id: 'y13', kind: 'motor', axis: 'x', lane: 33.3, from: 0, to: 54, dur: 34, delay: -9, color: '#f6d36b' },
  { id: 'y14', kind: 'sedan', axis: 'x', lane: 33.7, from: 0, to: 54, dur: 54, delay: -28, color: '#5b7c99', reverse: true },
  { id: 'y15', kind: 'angkot', axis: 'x', lane: 33.6, from: 0, to: 54, dur: 64, delay: -30, color: '#e76f51', reverse: true },
  // Jl. Kaliurang (x=22-23): poros utama menuju lereng Merapi — motor, bus Trans Jogja, andong wisata
  { id: 'y16', kind: 'motor', axis: 'y', lane: 22.35, from: 0, to: 40, dur: 30, delay: -4, color: '#d9534f' },
  { id: 'y17', kind: 'mpv', axis: 'y', lane: 22.65, from: 0, to: 40, dur: 46, delay: -18, color: '#3b9585' },
  { id: 'y18', kind: 'bus', axis: 'y', lane: 22.5, from: 0, to: 40, dur: 60, delay: -34, color: '#2f8a4e' },
  { id: 'y19', kind: 'motor', axis: 'y', lane: 23.35, from: 0, to: 40, dur: 28, delay: -9, color: '#f6d36b', reverse: true },
  { id: 'y20', kind: 'sedan', axis: 'y', lane: 23.65, from: 0, to: 40, dur: 44, delay: -24, color: '#8e6bbf', reverse: true },
  { id: 'y21', kind: 'andong', axis: 'y', lane: 23.5, from: 0, to: 40, dur: 110, delay: -50, color: '#a9783f', reverse: true },
  { id: 'y22', kind: 'angkot', axis: 'y', lane: 22.45, from: 0, to: 40, dur: 68, delay: -42, color: '#2a9d8f' },
  // Jl. Palagan Tentara Pelajar (x=45-46, dari y=9 ke selatan)
  { id: 'y23', kind: 'sedan', axis: 'y', lane: 45.35, from: 9, to: 40, dur: 36, delay: -2, color: '#3b6ea5' },
  { id: 'y24', kind: 'motor', axis: 'y', lane: 45.65, from: 9, to: 40, dur: 24, delay: -15, color: '#1f8f4f' },
  { id: 'y25', kind: 'mpv', axis: 'y', lane: 46.35, from: 9, to: 40, dur: 44, delay: -21, color: '#e8794f', reverse: true },
  { id: 'y26', kind: 'motor', axis: 'y', lane: 46.65, from: 9, to: 40, dur: 26, delay: -11, color: '#d9534f', reverse: true },
  // Gang Pogung (x=34, y=9..26) & Jl. Bulaksumur (x=9, y=11..23): padat motor, sepeda ontel & becak kampus
  { id: 'y27', kind: 'motor', axis: 'y', lane: 34.3, from: 9, to: 26, dur: 24, delay: -3, color: '#2a9d8f' },
  { id: 'y28', kind: 'motor', axis: 'y', lane: 34.7, from: 9, to: 26, dur: 26, delay: -14, color: '#f6d36b', reverse: true },
  { id: 'y29', kind: 'becak', axis: 'y', lane: 34.5, from: 9, to: 26, dur: 84, delay: -38, color: '#8e6bbf' },
  { id: 'y30', kind: 'motor', axis: 'y', lane: 9.3, from: 11, to: 23, dur: 22, delay: -6, color: '#d9534f' },
  { id: 'y31', kind: 'becak', axis: 'y', lane: 9.6, from: 11, to: 23, dur: 66, delay: -19, color: '#e8794f', reverse: true },
  { id: 'y34', kind: 'sepeda', axis: 'y', lane: 9.45, from: 11, to: 23, dur: 38, delay: -11, color: '#0f766e' },
];

const core: Omit<WorldSpec, 'trees'> = {
  id: 'yogyakarta',
  districtName: 'Pogung – Sinduadi, Sleman (Jl. Kaliurang)',
  features: { busway: false, mrt: false, cfd: false, nightMarket: false, flood: false, north: false },
  kostSpot: KOST_SPOT,
  lots: LOTS,
  parking: PARKING,
  buildings: BUILDINGS,
  landmarks: [
    { id: 'kaliurang', x: 22.5, y: 12, z: 6, text: 'JL. KALIURANG (ARAH MERAPI)', tone: 'dark' },
    { id: 'persatuan', x: 6, y: 19.5, z: 6, text: 'JL. PERSATUAN', tone: 'dark' },
    { id: 'palagan', x: 45.5, y: 15, z: 6, text: 'JL. PALAGAN TENTARA PELAJAR', tone: 'dark' },
    { id: 'gang', x: 34.5, y: 14, z: 6, text: 'GANG POGUNG', tone: 'green' },
    { id: 'kampus', x: 9.5, y: 12.2, z: 14, text: 'KAMPUS UGM', tone: 'red' },
    { id: 'selokan', x: 10, y: 25.8, z: 4, text: 'SELOKAN MATARAM', tone: 'blue' },
    { id: 'embung', x: 8.5, y: 4.5, z: 4, text: 'EMBUNG SINDUADI', tone: 'blue' },
    { id: 'sawah', x: 33, y: 5.5, z: 4, text: 'PERSAWAHAN KAKI MERAPI', tone: 'green' },
    { id: 'sawah2', x: 9, y: 31, z: 4, text: 'SAWAH KARANGWUNI', tone: 'green' },
    { id: 'taman', x: 18, y: 13, z: 6, text: 'BUNDARAN UGM', tone: 'green' },
    { id: 'lapangan', x: 27.5, y: 36.5, z: 4, text: 'LAPANGAN DESA', tone: 'green' },
  ],
  guardPost: GUARD_POST,
  staffSpots: {
    satpam: [27.4, 15.6],
    pengelola: [30.4, 15.6],
    tukang: [25.6, 14.5],
    sapu: [[25.5, 18.5], [31.5, 18.5]],
    bahan: [25.6, 15.5],
  },
  poles: [[33.5, 11.5], [35.5, 11.5], [33.5, 15.5], [35.5, 15.5], [33.5, 22.5], [35.5, 22.5], [8.5, 13.5], [10.5, 13.5]],
  wires: [
    [[33.5, 11.5], [33.5, 15.5]], [[35.5, 11.5], [35.5, 15.5]], [[33.5, 11.5], [35.5, 11.5]], [[33.5, 15.5], [35.5, 15.5]],
    [[33.5, 15.5], [33.5, 22.5]], [[35.5, 15.5], [35.5, 22.5]], [[33.5, 22.5], [35.5, 22.5]], [[8.5, 13.5], [10.5, 13.5]],
  ],
  bunting: [[[21.5, 12.5], [24.5, 12.5]], [[33.5, 12.5], [35.5, 12.5]], [[44.5, 12.5], [47.5, 12.5]], [[8.5, 22.5], [10.5, 22.5]], [[21.5, 22.5], [24.5, 22.5]]],
  signals: [
    // Kaliurang x Jl. Persatuan
    { x: 21, y: 18, phase: 0 }, { x: 24, y: 21, phase: 0 }, { x: 24, y: 18, phase: 1 }, { x: 21, y: 21, phase: 1 },
    // Kaliurang x Jl. Pogung Utara
    { x: 21, y: 8, phase: 0 }, { x: 24, y: 10, phase: 0 }, { x: 24, y: 8, phase: 1 }, { x: 21, y: 10, phase: 1 },
    // Palagan x Jl. Persatuan
    { x: 44, y: 18, phase: 0 }, { x: 47, y: 21, phase: 0 }, { x: 47, y: 18, phase: 1 }, { x: 44, y: 21, phase: 1 },
    // Kaliurang x Jl. Monjali Selatan
    { x: 21, y: 32, phase: 0 }, { x: 24, y: 34, phase: 0 },
  ],
  parked: [
    { x: 37.5, y: 13.5, color: '#d9534f' }, { x: 40.5, y: 13.5, color: '#2a9d8f', flip: true }, { x: 32.4, y: 15.4, color: '#5b7c99' },
    { x: 27.4, y: 16.5, color: '#f6d36b', flip: true }, { x: 30.4, y: 16.4, color: '#8e6bbf' }, { x: 32.4, y: 17.4, color: '#d9534f', flip: true },
    { x: 3.5, y: 17.5, color: '#e8794f' }, { x: 12.5, y: 17.45, color: '#5b7c99', flip: true }, { x: 14.5, y: 17.5, color: '#f6d36b' },
    { x: 2.5, y: 21.55, color: '#d9534f' }, { x: 12.5, y: 21.55, color: '#2a9d8f', flip: true }, { x: 17.5, y: 21.55, color: '#e8794f' },
    { x: 37.5, y: 21.55, color: '#8e6bbf', flip: true }, { x: 50.5, y: 17.5, color: '#5b7c99' }, { x: 27.5, y: 21.55, color: '#f6d36b' },
    { x: 42.5, y: 22.55, color: '#d9534f', flip: true }, { x: 33.5, y: 34.5, color: '#2a9d8f' },
  ],
  stalls: [
    { x: 38.5, y: 21.5, color: '#2c6aa0', label: 'Angkringan Lik Man (Lesehan)', hours: [[16, 24], [0, 3]], kind: 'angkringan' },
    { x: 24.5, y: 16.5, color: '#d96b27', label: 'Angkringan Pogung', hours: [[17, 24], [0, 2]], kind: 'angkringan' },
    { x: 24.5, y: 21.5, color: '#2a7f77', label: 'Angkringan Kaliurang', hours: [[17, 24], [0, 2]], kind: 'angkringan' },
    { x: 15.5, y: 18.5, color: '#c45b2c', label: 'Angkringan Kopi Joss UGM', hours: [[17, 24], [0, 2]], kind: 'angkringan' },
    { x: 43.5, y: 32.5, color: '#2c6aa0', label: 'Angkringan Monjali', hours: [[17, 24], [0, 2]], kind: 'angkringan' },
    { x: 3.5, y: 21.5, color: '#e8794f', label: 'Gudeg Pagi Bu Tjitro', hours: [[5, 11]] },
    { x: 10.5, y: 18.5, color: '#2a9d8f', label: 'Es Dawet & Lotek UGM', hours: [[9, 18]] },
    { x: 35.5, y: 10.5, color: '#d9534f', label: 'Sate Klathak & Ronde', hours: [[17, 24], [0, 1]] },
  ],
  juraganSpot: [27.3, 15.2],
  jumps: [
    { icon: '🌋', label: 'Sawah', x: 22, y: 4 },
    { icon: '🎓', label: 'UGM', x: 12, y: 14 },
    { icon: '🏮', label: 'Angkringan', x: 39, y: 22 },
    { icon: '🏛️', label: 'Monjali', x: 46, y: 4 },
  ],
  traffic: TRAFFIC,
  crossings: {
    x: [[9, 10], [22, 24], [34, 35], [45, 47]],
    y: [[9, 10], [19, 21], [33, 34]],
  },
  busStops: [16.5, 29.5, 41.5],
  paint(fill) {
    // 1. Sawah luas di utara (kaki Merapi) dan barat-selatan (Karangwuni)
    fill(0, 0, 21, 10, 'w');
    fill(25, 0, 29, 8, 'w');
    fill(0, 28, 21, 12, 'w');
    // Embung Sinduadi di tengah sawah utara-barat
    fill(5, 2, 7, 5, 's');
    fill(6, 3, 5, 3, '~');
    // Taman hijau sekeliling Monumen Jogja Kembali (utara-timur)
    fill(42, 1, 9, 6, 'p');

    // 2. Plaza kampus UGM, Boulevard Pancasila, taman kampung & lapangan desa
    fill(0, 10, 21, 8, 'c');
    fill(15, 13, 6, 5, 'p');
    fill(1, 21, 7, 3, 'p');
    fill(39, 24, 5, 3, 'p'); // ruang terbuka angkringan tepi selokan
    fill(25, 35, 5, 3, 'g'); // lapangan desa

    // 3. Trotoar tegak
    fill(8, 11, 1, 13, '='); fill(10, 11, 1, 13, '=');
    fill(21, 0, 1, 24, '='); fill(24, 0, 1, 24, '=');
    fill(21, 28, 1, 12, '='); fill(24, 28, 1, 12, '=');
    fill(33, 9, 1, 18, '='); fill(35, 9, 1, 18, '=');
    fill(44, 9, 1, 18, '='); fill(47, 9, 1, 18, '=');
    fill(44, 31, 1, 9, '='); fill(47, 31, 1, 9, '=');

    // 4. Trotoar mendatar
    fill(21, 8, 33, 1, '='); fill(21, 10, 33, 1, '=');
    fill(0, 18, 54, 1, '='); fill(0, 21, 54, 1, '=');
    fill(0, 32, 54, 1, '='); fill(0, 34, 54, 1, '=');

    // 5. Aspal mendatar
    fill(22, 9, 32, 1, '#');
    fill(0, 19, 54, 2, '#');
    fill(0, 33, 54, 1, '#');

    // 6. Aspal tegak (menimpa trotoar mendatar di persimpangan)
    fill(9, 11, 1, 13, '#');
    fill(22, 0, 2, 24, '#'); fill(22, 28, 2, 12, '#');
    fill(34, 9, 1, 18, '#');
    fill(45, 9, 2, 18, '#'); fill(45, 31, 2, 9, '#');

    // 7. Selokan Mataram berbelok (S-curve): barat y=25..26, belok turun x=27..28, timur y=28..29
    fill(0, 24, 29, 1, 's');
    fill(0, 27, 27, 1, 's');
    fill(26, 27, 1, 4, 's');
    fill(29, 24, 1, 4, 's');
    fill(29, 27, 25, 1, 's');
    fill(27, 30, 27, 1, 's');
    fill(0, 25, 28, 2, '~');
    fill(27, 25, 2, 5, '~');
    fill(27, 28, 27, 2, '~');
  },
  specialWalkers: [
    ['bakso', 3, 18, { kind: 'pedagang', shirt: '#2a9d8f', crowd: 0.1, hours: [[10, 22]] }],
    ['wedang', 36, 21, { kind: 'pedagang', shirt: '#8a5a3c', crowd: 0.1, hours: [[17, 24]] }],
  ],
  ambient({ runs, walkerOf, idle }) {
    const out: ReturnType<typeof idle>[] = [];
    // Mahasiswa berjaket almamater UGM di trotoar kampus (pagi, siang, dan sore kuliah)
    const west = runs.filter((r) => r.axis === 'x' && (r.fixed === 18 || r.fixed === 21) && r.a <= 12).sort((p, q) => q.b - q.a - (p.b - p.a));
    const kampusHours: [number, number][] = [[7, 9.5], [12, 13.5], [15.5, 17.5]];
    west.slice(0, 2).forEach((r, i) => {
      for (let k = 0; k < 3; k++) out.push(walkerOf(`mhs${i}_${k}`, r, 31 + k * 6 + i, { kind: 'mahasiswa', shirt: '#2c5d8a', hours: kampusHours, crowd: undefined, dur: 20 + k * 4, delay: -k * 7 }));
    });
    // Pangkalan ojol, pedagang asongan, dan keramaian mahasiswa nongkrong di angkringan malam
    out.push(idle('ojol1', 'ojol', 20.5, 17.6, -1, { hours: [[6, 22]], crowd: 0.1 }));
    out.push(idle('ojol2', 'ojol', 24.5, 22.4, 1, { hours: [[7, 22]], crowd: 0.3, shirt: '#2f7d4f' }));
    out.push(idle('ojol3', 'ojol', 35.5, 34.4, 1, { hours: [[8, 22]], crowd: 0.25, shirt: '#1f8f4f' }));
    out.push(idle('asongan1', 'asongan', 24.6, 17.7, -1, { hours: [[7, 21]], crowd: 0.45, shirt: '#e76f51' }));
    out.push(idle('asongan2', 'asongan', 43.5, 21.4, 1, { hours: [[8, 20]], crowd: 0.4, shirt: '#5b9bd5' }));
    // Pengunjung lesehan Angkringan Lik Man & Pogung (sore–dini hari)
    out.push(idle('ngkr1', 'mahasiswa', 39.4, 24.3, 1, { hours: [[17, 24], [0, 2]], crowd: 0, shirt: '#2c5d8a' }));
    out.push(idle('ngkr2', 'mahasiswa', 40.3, 24.4, -1, { hours: [[17, 24], [0, 2]], crowd: 0, shirt: '#e8794f' }));
    out.push(idle('ngkr3', 'mahasiswa', 41.2, 24.2, -1, { hours: [[18, 24], [0, 2]], crowd: 0.1, shirt: '#2f7d4f' }));
    return out;
  },
};

/** Pohon peneduh otomatis: rumput/taman tepi trotoar + pohon kelapa jarang di pematang sawah. */
function autoTrees(spec: Omit<WorldSpec, 'trees'>): [number, number][] {
  const g = gridOf(spec as WorldSpec);
  const solid = solidOf(spec as WorldSpec);
  const taken = new Set<string>();
  const mark = (x: number, y: number): void => { taken.add(`${Math.floor(x)},${Math.floor(y)}`); };
  spec.poles.forEach(([x, y]) => mark(x, y));
  spec.stalls.forEach((s) => mark(s.x, s.y));
  spec.signals.forEach((s) => mark(s.x, s.y));
  spec.parked.forEach((p) => mark(p.x, p.y));
  const near = (x: number, y: number, ch = '='): boolean => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => g[y + dy!]?.[x + dx!] === ch);
  const out: [number, number][] = [];
  for (let y = 0; y < g.length; y++) {
    for (let x = 0; x < g[0]!.length; x++) {
      const c = g[y]![x];
      if ((c !== '.' && c !== 'p' && c !== 'w') || taken.has(`${x},${y}`)) continue;
      if (solid.some((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.d)) continue;
      const h = tileHash(x, y, 3);
      if ((c === '.' && near(x, y) && h % 5 === 0) || (c === 'p' && h % 4 === 0)) out.push([x, y]);
      else if (c === 'w' && (near(x, y, 's') || near(x, y, '=')) && h % 9 === 0) out.push([x, y]);
    }
  }
  return out;
}

export const YOGYAKARTA_SPEC: WorldSpec = { ...core, trees: autoTrees(core) };
