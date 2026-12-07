import {
  gridOf, solidOf, tileHash,
  type Lot, type Route, type WorldBuilding, type WorldSpec,
} from './worldKit';

/**
 * Peta Yogyakarta: kawasan Pogung – Sinduadi di Jl. Kaliurang, Sleman (sekitar UGM). Khas Yogya: kampus besar di barat,
 * kampung kos padat di timur, persawahan di utara dan selatan, Selokan Mataram sebagai kanal, lalu lintas didominasi
 * motor, becak, dan andong, serta Trans Jogja sebagai bus kota (tanpa jalur khusus, MRT, atau menara kaca).
 *
 * Jalan tegak: Jl. Bulaksumur (x=12), Jl. Kaliurang (x=26-27), Gang Pogung (x=36), Jl. Palagan (x=46-47).
 * Jalan mendatar: Jl. Pogung Baru (y=5), Jl. Persatuan (y=18-19), Jl. Inspeksi Selokan (y=24), Jl. Monjali Selatan (y=31).
 */
const KOST_SPOT = { x: 30, y: 12, d: 2 } as const;
const PARKING = { x: 33, y: 14, w: 2, d: 2 } as const;
const GUARD_POST = { x: 31, y: 15 } as const;

// Harga kavling lebih murah dari Jakarta (kota pelajar), tetapi tiap lokasi berbeda karakternya.
const LOTS: Lot[] = [
  // Belakang kost (kampung kos)
  { id: 'lot_yg_belakang1', x: 30, y: 9, w: 2, d: 2, name: 'Tanah belakang kost', price: 35_000_000 },
  { id: 'lot_yg_belakang2', x: 32, y: 9, w: 2, d: 2, name: 'Tanah samping kost', price: 38_000_000 },
  // Gang Pogung (kampung)
  { id: 'lot_yg_gang1', x: 38, y: 15, w: 2, d: 2, name: 'Kavling Gang Pogung 1', price: 42_000_000 },
  { id: 'lot_yg_gang2', x: 41, y: 15, w: 2, d: 2, name: 'Kavling Gang Pogung 2', price: 45_000_000 },
  // Muka Jl. Kaliurang (paling ramai)
  { id: 'lot_yg_kaliurang1', x: 29, y: 21, w: 2, d: 2, name: 'Kavling Kaliurang Km 5', price: 70_000_000 },
  { id: 'lot_yg_kaliurang2', x: 32, y: 21, w: 2, d: 2, name: 'Kavling Kaliurang Km 5,5', price: 78_000_000 },
  // Bekas sawah di utara (murah, masih sepi)
  { id: 'lot_yg_sawah1', x: 30, y: 1, w: 2, d: 2, name: 'Kavling Sawah Sinduadi 1', price: 30_000_000 },
  { id: 'lot_yg_sawah2', x: 34, y: 1, w: 2, d: 2, name: 'Kavling Sawah Sinduadi 2', price: 32_000_000 },
  { id: 'lot_yg_sawah3', x: 39, y: 1, w: 2, d: 2, name: 'Kavling Sawah Sinduadi 3', price: 36_000_000 },
  // Dekat Hartono Mall dan Jl. Monjali (wisata dan perantau)
  { id: 'lot_yg_selatan1', x: 38, y: 34, w: 2, d: 2, name: 'Kavling Monjali Selatan 1', price: 55_000_000 },
  { id: 'lot_yg_selatan2', x: 41, y: 34, w: 2, d: 2, name: 'Kavling Monjali Selatan 2', price: 58_000_000 },
  { id: 'lot_yg_palagan', x: 49, y: 21, w: 2, d: 2, name: 'Kavling Palagan Tentara Pelajar', price: 85_000_000 },
];

const BUILDINGS: WorldBuilding[] = [
  // Kampus UGM (plaza utara)
  { id: 'gsp', type: 'kolonial', x: 5, y: 0, w: 5, d: 3, h: 34, wall: '#efe4c8', label: 'Grha Sabha Pramana', sub: 'Balairung UGM' },
  { id: 'rektorat', type: 'campus', x: 14, y: 0, w: 4, d: 3, h: 40, wall: '#ece0c6', label: 'Rektorat UGM', sub: 'Gedung Pusat' },
  { id: 'masjid_ugm', type: 'masjid', x: 18, y: 0, w: 5, d: 3, h: 22, wall: '#f3efe2', label: 'Masjid Kampus UGM' },
  // Fakultas di barat
  { id: 'ft', type: 'campus', x: 1, y: 7, w: 5, d: 4, h: 44, wall: '#ece0c6', label: 'Fakultas Teknik UGM', sub: 'Blok T' },
  { id: 'fmipa', type: 'campus', x: 1, y: 12, w: 5, d: 3, h: 36, wall: '#e8dcc0', label: 'Fakultas MIPA' },
  { id: 'perpus', type: 'kolonial', x: 7, y: 7, w: 3, d: 3, h: 32, wall: '#efe4c8', label: 'Perpustakaan Pusat', sub: 'Bangunan kolonial' },
  // Antara Bulaksumur dan Kaliurang
  { id: 'fk', type: 'campus', x: 14, y: 7, w: 5, d: 4, h: 40, wall: '#ece0c6', label: 'Fakultas Kedokteran' },
  { id: 'bundaran', type: 'monumen', x: 21, y: 10, w: 2, d: 2, h: 64, wall: '#d8d2c2', label: 'Tugu Bundaran UGM' },
  { id: 'koperasi', type: 'shop', x: 14, y: 13, w: 3, d: 2, h: 14, wall: '#f6efe0', roof: '#c0392b', label: 'Koperasi Mahasiswa' },
  { id: 'halte_ugm', type: 'halte', x: 21, y: 17, w: 3, d: 1, h: 10, wall: '#bfe0ee', label: 'Halte Trans Jogja UGM' },
  // Kampung kos sisi timur Kaliurang
  { id: 'rv_pogung1', type: 'rival', x: 29, y: 7, w: 2, d: 2, h: 26, wall: '#f1e3c8', roof: '#8e6bbf', label: 'Kost Putri Pogung Asri', sub: 'Saingan' },
  { id: 'rv_pogung2', type: 'rival', x: 33, y: 7, w: 2, d: 2, h: 26, wall: '#ece0c6', roof: '#3b6ea5', label: 'Kost Pak Darto', sub: 'Saingan' },
  { id: 'burjo', type: 'shop', x: 29, y: 16, w: 2, d: 1, h: 12, wall: '#cfe8dd', roof: '#e8794f', label: 'Burjo Pogung 24 Jam' },
  { id: 'fotokopi', type: 'shop', x: 33, y: 16, w: 2, d: 1, h: 12, wall: '#f6e7c8', roof: '#3b6ea5', label: 'Fotokopi & ATK' },
  // Gang Pogung (kampung padat)
  { id: 'h_e1a', type: 'house', x: 38, y: 7, w: 2, d: 2, h: 16, wall: '#e8c58c', roof: '#c0392b', tin: true },
  { id: 'h_e1b', type: 'house', x: 41, y: 7, w: 2, d: 2, h: 18, wall: '#c9d9e8', roof: '#e67e22' },
  { id: 'rv_merapi', type: 'rival', x: 38, y: 10, w: 2, d: 2, h: 26, wall: '#e6d5ef', roof: '#8e6bbf', label: 'Kost Putra Merapi', sub: 'Saingan' },
  { id: 'h_e1c', type: 'house', x: 41, y: 10, w: 2, d: 2, h: 15, wall: '#d9e8c9', roof: '#2e8b6a', tin: true },
  { id: 'joglo', type: 'house', x: 38, y: 13, w: 3, d: 2, h: 22, wall: '#e8d9b0', roof: '#7a5233', label: 'Pendopo Joglo', sub: 'Balai warga' },
  { id: 'h_e1d', type: 'house', x: 42, y: 13, w: 2, d: 2, h: 16, wall: '#f0d6c0', roof: '#d35400', tin: true },
  // Sisi timur Palagan
  { id: 'monjali', type: 'monumen', x: 50, y: 9, w: 3, d: 3, h: 96, wall: '#d8d2c2', label: 'Monumen Jogja Kembali', sub: 'Monjali' },
  { id: 'bb_palagan', type: 'billboard', x: 49, y: 14, w: 1, d: 1, h: 46, wall: '#e9c46a' },
  { id: 'h_e2', type: 'house', x: 51, y: 13, w: 2, d: 2, h: 18, wall: '#f0d6c0', roof: '#c0392b', tin: true },
  { id: 'apt_castle', type: 'flat', x: 49, y: 0, w: 4, d: 3, h: 62, wall: '#f2c6c2', label: 'Apartemen Student Castle' },
  // Barisan ruko dan pasar di Jl. Persatuan bagian selatan
  { id: 'h_w0a', type: 'house', x: 1, y: 21, w: 2, d: 2, h: 16, wall: '#e8c58c', roof: '#c0392b', tin: true },
  { id: 'h_w0b', type: 'house', x: 4, y: 21, w: 2, d: 2, h: 18, wall: '#c9d9e8', roof: '#e67e22' },
  { id: 'sd_muh', type: 'school', x: 7, y: 21, w: 3, d: 2, h: 24, wall: '#d7c8e6', roof: '#3b6ea5', label: 'SD Muhammadiyah Pogung' },
  { id: 'ruko_k1', type: 'ruko', x: 14, y: 21, w: 2, d: 2, h: 34, wall: '#f4c7a1', label: 'Gudeg Kaliurang' },
  { id: 'ruko_k2', type: 'ruko', x: 16, y: 21, w: 2, d: 2, h: 34, wall: '#bfe0d6', label: 'Fotokopi Skripsi' },
  { id: 'pasar', type: 'shop', x: 19, y: 21, w: 4, d: 2, h: 14, wall: '#f6efe0', label: 'Pasar Pogung' },
  { id: 'ruko_e1', type: 'ruko', x: 38, y: 21, w: 2, d: 2, h: 34, wall: '#e5d4f0', label: 'Ruko Pogung Baru' },
  { id: 'angkringan', type: 'shop', x: 41, y: 21, w: 3, d: 2, h: 12, wall: '#e8d9b0', roof: '#8a5a3c', label: 'Angkringan Lik Man' },
  { id: 'h_e2b', type: 'house', x: 52, y: 21, w: 1, d: 2, h: 16, wall: '#d9e8c9', roof: '#2e8b6a' },
  // Selokan Mataram: jembatan
  { id: 'jbt_kaliurang', type: 'bridge', x: 26, y: 26, w: 2, d: 4, h: 6, wall: '#c9b79a', label: 'Jembatan Selokan Mataram' },
  { id: 'jbt_palagan', type: 'bridge', x: 46, y: 26, w: 2, d: 4, h: 6, wall: '#c9b79a', label: 'Jembatan Palagan' },
  // Selatan: pusat belanja, sekolah, hotel
  { id: 'hartono', type: 'mall', x: 29, y: 34, w: 5, d: 3, h: 36, wall: '#c9d2da', label: 'Hartono Mall', sub: 'Mal' },
  { id: 'halte_palagan', type: 'halte', x: 41, y: 17, w: 3, d: 1, h: 10, wall: '#bfe0ee', label: 'Halte Trans Jogja Palagan' },
  { id: 'sma7', type: 'school', x: 38, y: 37, w: 4, d: 2, h: 24, wall: '#d7c8e6', roof: '#3b6ea5', label: 'SMA Negeri Sinduadi' },
  { id: 'rusunawa', type: 'flat', x: 42, y: 36, w: 3, d: 2, h: 48, wall: '#bcd7ec', label: 'Rusunawa Sinduadi' },
  { id: 'hotel', type: 'flat', x: 49, y: 34, w: 4, d: 3, h: 58, wall: '#e8d2be', label: 'Hotel Sinduadi' },
  { id: 'h_s1', type: 'house', x: 4, y: 35, w: 2, d: 2, h: 14, wall: '#e8c58c', roof: '#c0392b', tin: true },
  { id: 'h_s2', type: 'house', x: 14, y: 36, w: 2, d: 2, h: 14, wall: '#f0d6c0', roof: '#d35400', tin: true },
  { id: 'rv_selatan', type: 'rival', x: 29, y: 38, w: 3, d: 2, h: 26, wall: '#f1e3c8', roof: '#8e6bbf', label: 'Kost Eksklusif Monjali', sub: 'Saingan' },
];

const TRAFFIC: Route[] = [
  // Jl. Persatuan (y=18-19): motor dominan, Trans Jogja, angkot, becak
  { id: 'y1', kind: 'motor', axis: 'x', lane: 18.4, from: 0, to: 54, dur: 34, delay: 0, color: '#d9534f' },
  { id: 'y2', kind: 'motor', axis: 'x', lane: 18.7, from: 0, to: 54, dur: 30, delay: -12, color: '#2a9d8f' },
  { id: 'y3', kind: 'bus', axis: 'x', lane: 18.55, from: 0, to: 54, dur: 62, delay: -22, color: '#e8a21c' },
  { id: 'y4', kind: 'mpv', axis: 'x', lane: 18.65, from: 0, to: 54, dur: 52, delay: -35, color: '#5b7c99' },
  { id: 'y5', kind: 'motor', axis: 'x', lane: 19.3, from: 0, to: 54, dur: 32, delay: -6, color: '#f6d36b', reverse: true },
  { id: 'y6', kind: 'sedan', axis: 'x', lane: 19.6, from: 0, to: 54, dur: 48, delay: -26, color: '#8e6bbf', reverse: true },
  { id: 'y7', kind: 'becak', axis: 'x', lane: 19.45, from: 0, to: 54, dur: 96, delay: -40, color: '#e8794f', reverse: true },
  { id: 'y8', kind: 'bus', axis: 'x', lane: 19.4, from: 0, to: 54, dur: 66, delay: -50, color: '#e8a21c', reverse: true },
  { id: 'y9', kind: 'angkot', axis: 'x', lane: 18.5, from: 0, to: 54, dur: 70, delay: -8, color: '#2a9d8f' },
  // Jl. Pogung Baru (y=5) dan Jl. Inspeksi Selokan (y=24), Jl. Monjali Selatan (y=31)
  { id: 'y10', kind: 'motor', axis: 'x', lane: 5.3, from: 0, to: 54, dur: 32, delay: -3, color: '#1f8f4f' },
  { id: 'y11', kind: 'mpv', axis: 'x', lane: 5.7, from: 0, to: 54, dur: 50, delay: -20, color: '#e8794f', reverse: true },
  { id: 'y12', kind: 'becak', axis: 'x', lane: 5.5, from: 0, to: 54, dur: 100, delay: -33, color: '#3b9585' },
  { id: 'y13', kind: 'motor', axis: 'x', lane: 24.3, from: 0, to: 54, dur: 36, delay: -11, color: '#d9534f' },
  { id: 'y14', kind: 'sedan', axis: 'x', lane: 24.7, from: 0, to: 54, dur: 54, delay: -28, color: '#5b7c99', reverse: true },
  { id: 'y15', kind: 'motor', axis: 'x', lane: 31.3, from: 0, to: 54, dur: 34, delay: -9, color: '#f6d36b' },
  { id: 'y16', kind: 'angkot', axis: 'x', lane: 31.7, from: 0, to: 54, dur: 64, delay: -30, color: '#e76f51', reverse: true },
  // Jl. Kaliurang (x=26-27): jalan utama, wisata ke Kaliurang: andong dan bus
  { id: 'y17', kind: 'motor', axis: 'y', lane: 26.35, from: 0, to: 40, dur: 30, delay: -4, color: '#d9534f' },
  { id: 'y18', kind: 'mpv', axis: 'y', lane: 26.65, from: 0, to: 40, dur: 46, delay: -18, color: '#3b9585' },
  { id: 'y19', kind: 'bus', axis: 'y', lane: 26.5, from: 0, to: 40, dur: 60, delay: -34, color: '#e8a21c' },
  { id: 'y20', kind: 'motor', axis: 'y', lane: 27.35, from: 0, to: 40, dur: 28, delay: -9, color: '#f6d36b', reverse: true },
  { id: 'y21', kind: 'sedan', axis: 'y', lane: 27.65, from: 0, to: 40, dur: 44, delay: -24, color: '#8e6bbf', reverse: true },
  { id: 'y22', kind: 'andong', axis: 'y', lane: 27.5, from: 0, to: 40, dur: 110, delay: -50, color: '#a9783f', reverse: true },
  { id: 'y23', kind: 'angkot', axis: 'y', lane: 26.45, from: 0, to: 40, dur: 68, delay: -42, color: '#2a9d8f' },
  // Jl. Palagan Tentara Pelajar (x=46-47)
  { id: 'y24', kind: 'sedan', axis: 'y', lane: 46.35, from: 0, to: 40, dur: 40, delay: -2, color: '#3b6ea5' },
  { id: 'y25', kind: 'motor', axis: 'y', lane: 46.65, from: 0, to: 40, dur: 26, delay: -15, color: '#1f8f4f' },
  { id: 'y26', kind: 'mpv', axis: 'y', lane: 47.35, from: 0, to: 40, dur: 48, delay: -21, color: '#e8794f', reverse: true },
  { id: 'y27', kind: 'motor', axis: 'y', lane: 47.65, from: 0, to: 40, dur: 28, delay: -11, color: '#d9534f', reverse: true },
  // Gang Pogung (x=36) dan Jl. Bulaksumur (x=12): padat motor dan becak
  { id: 'y28', kind: 'motor', axis: 'y', lane: 36.3, from: 5, to: 25, dur: 28, delay: -3, color: '#2a9d8f' },
  { id: 'y29', kind: 'motor', axis: 'y', lane: 36.7, from: 5, to: 25, dur: 30, delay: -14, color: '#f6d36b', reverse: true },
  { id: 'y30', kind: 'becak', axis: 'y', lane: 36.5, from: 5, to: 25, dur: 92, delay: -38, color: '#8e6bbf' },
  { id: 'y31', kind: 'motor', axis: 'y', lane: 12.3, from: 0, to: 25, dur: 30, delay: -6, color: '#d9534f' },
  { id: 'y32', kind: 'sedan', axis: 'y', lane: 12.7, from: 0, to: 25, dur: 46, delay: -22, color: '#5b7c99', reverse: true },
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
    { id: 'kaliurang', x: 26.5, y: 12, z: 6, text: 'JL. KALIURANG', tone: 'dark' },
    { id: 'persatuan', x: 6, y: 18.5, z: 6, text: 'JL. PERSATUAN', tone: 'dark' },
    { id: 'palagan', x: 46.5, y: 12, z: 6, text: 'JL. PALAGAN TENTARA PELAJAR', tone: 'dark' },
    { id: 'gang', x: 36.5, y: 11, z: 6, text: 'GANG POGUNG', tone: 'green' },
    { id: 'kampus', x: 10, y: 5.2, z: 14, text: 'KAMPUS UGM', tone: 'red' },
    { id: 'selokan', x: 8, y: 27.8, z: 4, text: 'SELOKAN MATARAM', tone: 'blue' },
    { id: 'sawah', x: 38, y: 2.6, z: 4, text: 'PERSAWAHAN SINDUADI', tone: 'green' },
    { id: 'sawah2', x: 10, y: 36, z: 4, text: 'SAWAH KARANGWUNI', tone: 'green' },
    { id: 'taman', x: 21.5, y: 8.3, z: 6, text: 'BUNDARAN UGM', tone: 'green' },
    { id: 'lapangan', x: 22, y: 37, z: 4, text: 'LAPANGAN DESA', tone: 'green' },
  ],
  guardPost: GUARD_POST,
  staffSpots: {
    satpam: [31.55, 14.6],
    pengelola: [32.55, 14.6],
    tukang: [29.6, 15.5],
    sapu: [[29.5, 17.5], [33.5, 17.5]],
    bahan: [29.6, 14.5],
  },
  poles: [[35.5, 8.5], [37.5, 8.5], [35.5, 12.5], [37.5, 12.5], [35.5, 21.5], [37.5, 21.5], [11.5, 9.5], [13.5, 9.5]],
  wires: [
    [[35.5, 8.5], [35.5, 12.5]], [[37.5, 8.5], [37.5, 12.5]], [[35.5, 8.5], [37.5, 8.5]], [[35.5, 12.5], [37.5, 12.5]],
    [[35.5, 12.5], [35.5, 21.5]], [[37.5, 12.5], [37.5, 21.5]], [[35.5, 21.5], [37.5, 21.5]], [[11.5, 9.5], [13.5, 9.5]],
  ],
  bunting: [[[25.5, 9.5], [28.5, 9.5]], [[35.5, 9.5], [37.5, 9.5]], [[45.5, 9.5], [48.5, 9.5]], [[11.5, 21.5], [13.5, 21.5]], [[25.5, 21.5], [28.5, 21.5]]],
  signals: [
    // Kaliurang x Jl. Persatuan
    { x: 25, y: 17, phase: 0 }, { x: 28, y: 20, phase: 0 }, { x: 28, y: 17, phase: 1 }, { x: 25, y: 20, phase: 1 },
    // Kaliurang x Jl. Pogung Baru
    { x: 25, y: 4, phase: 0 }, { x: 28, y: 6, phase: 0 }, { x: 28, y: 4, phase: 1 }, { x: 25, y: 6, phase: 1 },
    // Palagan x Jl. Persatuan
    { x: 45, y: 17, phase: 0 }, { x: 48, y: 20, phase: 0 }, { x: 48, y: 17, phase: 1 }, { x: 45, y: 20, phase: 1 },
    // Kaliurang x Jl. Inspeksi
    { x: 25, y: 23, phase: 0 }, { x: 28, y: 25, phase: 0 },
  ],
  parked: [
    { x: 39.5, y: 9.55, color: '#d9534f' }, { x: 42.5, y: 9.55, color: '#2a9d8f', flip: true }, { x: 39.5, y: 12.55, color: '#5b7c99' },
    { x: 42.5, y: 12.55, color: '#f6d36b', flip: true }, { x: 30.4, y: 14.6, color: '#8e6bbf' }, { x: 32.4, y: 16.4, color: '#d9534f', flip: true },
    { x: 31.5, y: 8.5, color: '#2a9d8f' }, { x: 2.5, y: 16.5, color: '#e8794f' }, { x: 8.5, y: 16.45, color: '#5b7c99', flip: true },
    { x: 15.5, y: 16.5, color: '#f6d36b' }, { x: 2.5, y: 22.55, color: '#d9534f' }, { x: 8.5, y: 20.6, color: '#2a9d8f', flip: true },
    { x: 20.5, y: 20.55, color: '#e8794f' }, { x: 39.5, y: 20.55, color: '#8e6bbf', flip: true }, { x: 51.5, y: 16.5, color: '#5b7c99' },
    { x: 30.5, y: 20.6, color: '#f6d36b' }, { x: 44.5, y: 22.55, color: '#d9534f', flip: true }, { x: 35.5, y: 33.5, color: '#2a9d8f' },
  ],
  stalls: [
    { x: 33.5, y: 20.5, color: '#e8794f', label: 'Angkringan Pogung', hours: [[17, 24], [0, 2]] },
    { x: 24.5, y: 20.5, color: '#2a9d8f', label: 'Es teh UGM', hours: [[7, 21]] },
    { x: 10.5, y: 6.5, color: '#f4a261', label: 'Nasi kucing', hours: [[17, 24], [0, 1]] },
    { x: 40.5, y: 6.5, color: '#d9534f', label: 'Sate klathak', hours: [[16, 24]] },
    { x: 29.5, y: 23.5, color: '#8e6bbf', label: 'Wedang ronde', hours: [[18, 24], [0, 1]] },
    { x: 3.5, y: 20.5, color: '#e8794f', label: 'Gudeg pagi', hours: [[5, 11]] },
    { x: 20.5, y: 17.5, color: '#2a9d8f', label: 'Es dawet', hours: [[9, 19]] },
    { x: 44.5, y: 32.5, color: '#f4a261', label: 'Angkringan Monjali', hours: [[17, 24], [0, 2]] },
  ],
  juraganSpot: [33.4, 14.6],
  jumps: [
    { icon: '🎓', label: 'Kampus', x: 12, y: 8 },
    { icon: '🏘️', label: 'Kampung', x: 40, y: 11 },
    { icon: '🌾', label: 'Sawah', x: 35, y: 2 },
    { icon: '🛍️', label: 'Monjali', x: 38, y: 35 },
  ],
  traffic: TRAFFIC,
  crossings: {
    x: [[12, 13], [26, 28], [36, 37], [46, 48]],
    y: [[5, 6], [18, 20], [24, 25], [31, 32]],
  },
  busStops: [22.5, 31.5, 42.5],
  paint(fill) {
    // plaza kampus dan sawah
    fill(0, 0, 25, 4, 'c');
    fill(29, 0, 20, 4, 'w');
    fill(49, 0, 5, 4, 'c');
    fill(0, 33, 25, 7, 'w');
    fill(25, 33, 4, 7, 'w');
    // trotoar mendatar
    for (const y of [4, 6, 17, 20, 23, 25, 30, 32]) fill(0, y, 54, 1, '=');
    // trotoar tegak (putus di Selokan Mataram)
    for (const x of [11, 13, 25, 28, 35, 37, 45, 48]) { fill(x, 0, 1, 26, '='); fill(x, 30, 1, 10, '='); }
    // aspal
    for (const y of [5, 24, 31]) fill(0, y, 54, 1, '#');
    fill(0, 18, 54, 2, '#');
    for (const [x, w] of [[12, 1], [26, 2], [36, 1], [46, 2]] as const) { fill(x, 0, w, 26, '#'); fill(x, 30, w, 10, '#'); }
    // Selokan Mataram
    fill(0, 26, 54, 1, 's');
    fill(0, 27, 54, 2, '~');
    fill(0, 29, 54, 1, 's');
    // taman, bundaran, dan lapangan
    fill(6, 11, 5, 6, 'p');
    fill(19, 7, 6, 7, 'p');
    fill(19, 14, 6, 3, 'p');
    fill(20, 36, 5, 3, 'g');
    fill(43, 15, 2, 2, 'g');
  },
  specialWalkers: [
    ['bakso', 3, 6, { kind: 'pedagang', shirt: '#2a9d8f', crowd: 0.1, hours: [[10, 22]] }],
    ['wedang', 35, 20, { kind: 'pedagang', shirt: '#8a5a3c', crowd: 0.1, hours: [[17, 24]] }],
  ],
  ambient({ runs, walkerOf, idle }) {
    const out: ReturnType<typeof idle>[] = [];
    // mahasiswa berjaket almamater di trotoar kampus (pagi dan sore hari kuliah)
    const west = runs.filter((r) => r.axis === 'x' && (r.fixed === 17 || r.fixed === 6) && r.a <= 12).sort((p, q) => q.b - q.a - (p.b - p.a));
    const kampusHours: [number, number][] = [[7, 9.5], [12, 13.5], [15.5, 17.5]];
    west.slice(0, 2).forEach((r, i) => {
      for (let k = 0; k < 3; k++) out.push(walkerOf(`mhs${i}_${k}`, r, 31 + k * 6 + i, { kind: 'mahasiswa', shirt: '#2c5d8a', hours: kampusHours, crowd: undefined, dur: 20 + k * 4, delay: -k * 7 }));
    });
    // pangkalan ojol dan pedagang asongan dekat kampus, pasar, dan Hartono Mall
    out.push(idle('ojol1', 'ojol', 24.5, 16.6, -1, { hours: [[6, 22]], crowd: 0.1 }));
    out.push(idle('ojol2', 'ojol', 28.5, 21.4, 1, { hours: [[7, 22]], crowd: 0.3, shirt: '#2f7d4f' }));
    out.push(idle('ojol3', 'ojol', 35.5, 32.4, 1, { hours: [[8, 22]], crowd: 0.25, shirt: '#1f8f4f' }));
    out.push(idle('asongan1', 'asongan', 28.6, 16.7, -1, { hours: [[7, 21]], crowd: 0.45, shirt: '#e76f51' }));
    out.push(idle('asongan2', 'asongan', 45.5, 20.4, 1, { hours: [[8, 20]], crowd: 0.4, shirt: '#5b9bd5' }));
    return out;
  },
};

/** Pohon peneduh otomatis: rumput di tepi trotoar yang tidak menimpa bangunan, kavling, jalan, atau perabot. */
function autoTrees(spec: Omit<WorldSpec, 'trees'>): [number, number][] {
  const g = gridOf(spec as WorldSpec);
  const solid = solidOf(spec as WorldSpec);
  const taken = new Set<string>();
  const mark = (x: number, y: number): void => { taken.add(`${Math.floor(x)},${Math.floor(y)}`); };
  spec.poles.forEach(([x, y]) => mark(x, y));
  spec.stalls.forEach((s) => mark(s.x, s.y));
  spec.signals.forEach((s) => mark(s.x, s.y));
  spec.parked.forEach((p) => mark(p.x, p.y));
  const near = (x: number, y: number): boolean => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => g[y + dy!]?.[x + dx!] === '=');
  const out: [number, number][] = [];
  for (let y = 0; y < g.length; y++) {
    for (let x = 0; x < g[0]!.length; x++) {
      const c = g[y]![x];
      if ((c !== '.' && c !== 'p') || taken.has(`${x},${y}`)) continue;
      if (solid.some((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.d)) continue;
      const h = tileHash(x, y, 3);
      if ((c === '.' && near(x, y) && h % 5 === 0) || (c === 'p' && h % 4 === 0)) out.push([x, y]);
    }
  }
  return out;
}

export const YOGYAKARTA_SPEC: WorldSpec = { ...core, trees: autoTrees(core) };
