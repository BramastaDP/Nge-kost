import { gridOf, solidOf, tileHash, type Lot, type Route, type WorldBuilding, type WorldSpec } from './worldKit';

/**
 * Peta Bandung: kawasan Dago – Ganesha – Dipati Ukur di kaki Bandung utara.
 * Beda dari Jakarta dan Yogyakarta:
 * - Kampus ITB (Ganesha) di barat dengan Masjid Salman, Gedung Sate bergaya kolonial dan Lapangan Gasibu di utara.
 * - Sungai Cikapundung mengalir tegak di timur dengan jembatan; lereng Dago berbukit hijau di timur laut.
 * - Mal Paris Van Java dan Cihampelas Walk, deretan distro dan factory outlet di selatan.
 * - Lalu lintas campuran angkot, mobil, dan motor; udara sejuk dengan taman kota.
 */
const KOST_SPOT = { x: 31, y: 12, d: 2 } as const;
const PARKING = { x: 36, y: 14, w: 2, d: 2 } as const;
const GUARD_POST = { x: 37, y: 12 } as const;

const LOTS: Lot[] = [
  { id: 'lot_bd_belakang', x: 31, y: 14, w: 2, d: 2, name: 'Tanah belakang kost', price: 55_000_000 },
  { id: 'lot_bd_ganesha1', x: 16, y: 12, w: 2, d: 2, name: 'Kavling Ganesha 1', price: 70_000_000 },
  { id: 'lot_bd_ganesha2', x: 19, y: 12, w: 2, d: 2, name: 'Kavling Ganesha 2', price: 74_000_000 },
  { id: 'lot_bd_dago1', x: 33, y: 22, w: 2, d: 2, name: 'Kavling Dago Bawah 1', price: 95_000_000 },
  { id: 'lot_bd_dago2', x: 36, y: 22, w: 2, d: 2, name: 'Kavling Dago Bawah 2', price: 98_000_000 },
  { id: 'lot_bd_dipati1', x: 24, y: 22, w: 2, d: 2, name: 'Kavling Dipati Ukur', price: 90_000_000 },
  { id: 'lot_bd_lereng1', x: 33, y: 2, w: 2, d: 2, name: 'Kavling Lereng Dago 1', price: 48_000_000 },
  { id: 'lot_bd_lereng2', x: 37, y: 2, w: 2, d: 2, name: 'Kavling Lereng Dago 2', price: 52_000_000 },
  { id: 'lot_bd_lereng3', x: 41, y: 2, w: 2, d: 2, name: 'Kavling Lereng Dago 3', price: 56_000_000 },
  { id: 'lot_bd_riau1', x: 44, y: 11, w: 2, d: 2, name: 'Kavling Riau', price: 80_000_000 },
  { id: 'lot_bd_cihampelas1', x: 31, y: 35, w: 2, d: 2, name: 'Kavling Cihampelas 1', price: 105_000_000 },
  { id: 'lot_bd_cihampelas2', x: 35, y: 35, w: 2, d: 2, name: 'Kavling Cihampelas 2', price: 110_000_000 },
];

const BUILDINGS: WorldBuilding[] = [
  // Utara: Gedung Sate dan sekitarnya
  { id: 'gedung_sate', type: 'kolonial', x: 16, y: 1, w: 8, d: 3, h: 34, wall: '#efe3c8', label: 'Gedung Sate', sub: 'Bangunan kolonial' },
  { id: 'h_n1', type: 'house', x: 3, y: 2, w: 2, d: 2, h: 16, wall: '#f0d6c0', roof: '#b4532f' },
  { id: 'h_n2', type: 'house', x: 7, y: 3, w: 2, d: 2, h: 16, wall: '#d9e8c9', roof: '#c0392b' },
  { id: 'h_n3', type: 'house', x: 11, y: 2, w: 2, d: 2, h: 18, wall: '#e8d5b0', roof: '#9a4f30' },
  // Kampus ITB (barat)
  { id: 'aula_barat', type: 'campus', x: 1, y: 11, w: 5, d: 3, h: 38, wall: '#ece0c6', label: 'Aula Barat ITB', sub: 'Kampus Ganesha' },
  { id: 'aula_timur', type: 'campus', x: 7, y: 11, w: 4, d: 3, h: 36, wall: '#e8dcc0', label: 'Aula Timur ITB' },
  { id: 'labtek', type: 'campus', x: 1, y: 15, w: 4, d: 2, h: 42, wall: '#dfe6e8', label: 'Labtek V' },
  { id: 'perpus_itb', type: 'kolonial', x: 6, y: 15, w: 3, d: 2, h: 30, wall: '#efe4c8', label: 'Perpustakaan Pusat' },
  { id: 'salman', type: 'masjid', x: 9, y: 15, w: 3, d: 2, h: 22, wall: '#f3efe2', label: 'Masjid Salman ITB' },
  // Koridor timur Jl. Ganesha / Dipati Ukur: kost dan rumah
  { id: 'rv_dago1', type: 'rival', x: 16, y: 15, w: 2, d: 2, h: 26, wall: '#f1e3c8', roof: '#8e6bbf', label: 'Griya Anyar', sub: 'Saingan' },
  { id: 'h_g1', type: 'house', x: 22, y: 12, w: 2, d: 2, h: 16, wall: '#c9d9e8', roof: '#e67e22' },
  { id: 'h_g2', type: 'house', x: 22, y: 15, w: 2, d: 2, h: 18, wall: '#e8c58c', roof: '#c0392b' },
  { id: 'rv_dago2', type: 'rival', x: 32, y: 17, w: 2, d: 1, h: 24, wall: '#e6d5ef', roof: '#3b6ea5', label: 'Kost Dago Asri', sub: 'Saingan' },
  { id: 'cafe_dago', type: 'shop', x: 38, y: 11, w: 2, d: 2, h: 14, wall: '#f6efe0', roof: '#c0392b', label: 'Kopi Dago', sub: 'Kafe' },
  { id: 'rv_riau', type: 'rival', x: 44, y: 14, w: 2, d: 2, h: 26, wall: '#ece0c6', roof: '#3b6ea5', label: 'Kost Riau Putra', sub: 'Saingan' },
  { id: 'halte_dago', type: 'halte', x: 18, y: 17, w: 3, d: 1, h: 10, wall: '#bfe0ee', label: 'Halte Dago' },
  // Selatan Jl. Dago: mal, menara, taman
  { id: 'pvj', type: 'mall', x: 16, y: 23, w: 8, d: 5, h: 36, wall: '#e0d6c4', label: 'Paris Van Java', sub: 'Mal' },
  { id: 'menara', type: 'tower', x: 30, y: 22, w: 2, d: 3, h: 86, wall: '#9fc0da', label: 'Menara Dipati Ukur' },
  { id: 'cihampelas_walk', type: 'mall', x: 44, y: 22, w: 3, d: 4, h: 32, wall: '#f0d9c4', label: 'Cihampelas Walk', sub: 'Mal' },
  { id: 'ruko_s1', type: 'ruko', x: 1, y: 22, w: 2, d: 2, h: 34, wall: '#f4c7a1', label: 'Distro Ganesha' },
  { id: 'ruko_s2', type: 'ruko', x: 3, y: 22, w: 2, d: 2, h: 34, wall: '#bfe0d6', label: 'Batagor Riri' },
  { id: 'sma_bd', type: 'school', x: 6, y: 22, w: 4, d: 2, h: 24, wall: '#d7c8e6', roof: '#3b6ea5', label: 'SMA Negeri 3' },
  { id: 'h_s1', type: 'house', x: 10, y: 22, w: 2, d: 2, h: 16, wall: '#f0d6c0', roof: '#d35400' },
  { id: 'jbt_cikapundung', type: 'bridge', x: 47, y: 19, w: 4, d: 2, h: 6, wall: '#c9b79a', label: 'Jembatan Cikapundung' },
  // Selatan Jl. Cihampelas: factory outlet dan balai kota
  { id: 'fo1', type: 'ruko', x: 1, y: 35, w: 3, d: 2, h: 32, wall: '#e5d4f0', label: 'Factory Outlet Rumah Mode' },
  { id: 'fo2', type: 'ruko', x: 5, y: 35, w: 3, d: 2, h: 32, wall: '#f6e7c8', label: 'Jeans Street' },
  { id: 'balai_kota', type: 'kolonial', x: 16, y: 35, w: 6, d: 3, h: 28, wall: '#f2e8d0', label: 'Balai Kota Bandung' },
  { id: 'hotel_bd', type: 'flat', x: 44, y: 35, w: 3, d: 3, h: 58, wall: '#e8d2be', label: 'Hotel Cihampelas' },
  { id: 'rv_cihampelas', type: 'rival', x: 33, y: 35, w: 2, d: 2, h: 26, wall: '#f1e3c8', roof: '#8e6bbf', label: 'Kost Eksklusif Cihampelas', sub: 'Saingan' },
  { id: 'h_s2', type: 'house', x: 12, y: 35, w: 2, d: 2, h: 14, wall: '#e8c58c', roof: '#c0392b' },
  { id: 'h_e1', type: 'house', x: 51, y: 11, w: 2, d: 2, h: 16, wall: '#d9e8c9', roof: '#2e8b6a' },
  { id: 'h_e2', type: 'house', x: 51, y: 24, w: 2, d: 2, h: 16, wall: '#f0d6c0', roof: '#c0392b' },
];

const mk = (id: string, kind: Route['kind'], axis: 'x' | 'y', lane: number, from: number, to: number, dur: number, delay: number, color: string, reverse = false): Route =>
  ({ id, kind, axis, lane, from, to, dur, delay, color, ...(reverse ? { reverse: true } : {}) });

const TRAFFIC: Route[] = [
  // Jl. Dago (y=19-20): angkot, mobil, motor, bus kota
  mk('b1', 'angkot', 'x', 19.4, 0, 47, 64, 0, '#e76f51'),
  mk('b2', 'sedan', 'x', 19.7, 0, 47, 44, -14, '#5b7c99'),
  mk('b3', 'motor', 'x', 19.55, 0, 47, 30, -6, '#d9534f'),
  mk('b4', 'bus', 'x', 19.6, 0, 47, 70, -30, '#2a9d8f'),
  mk('b5', 'mpv', 'x', 20.35, 0, 47, 50, -8, '#8e6bbf', true),
  mk('b6', 'angkot', 'x', 20.65, 0, 47, 68, -34, '#f4a261', true),
  mk('b7', 'motor', 'x', 20.5, 0, 47, 28, -18, '#f6d36b', true),
  // Jl. Diponegoro (y=8-9)
  mk('b8', 'sedan', 'x', 8.35, 13, 54, 40, -4, '#3b6ea5'),
  mk('b9', 'motor', 'x', 8.7, 13, 54, 26, -12, '#1f8f4f'),
  mk('b10', 'mpv', 'x', 9.4, 13, 54, 46, -20, '#e8794f', true),
  mk('b11', 'angkot', 'x', 9.65, 13, 54, 66, -40, '#e76f51', true),
  // Jl. Cihampelas (y=30-31)
  mk('b12', 'angkot', 'x', 30.4, 0, 54, 62, -5, '#e76f51'),
  mk('b13', 'sedan', 'x', 30.7, 0, 54, 48, -24, '#8e6bbf'),
  mk('b14', 'motor', 'x', 31.4, 0, 54, 30, -9, '#2a9d8f', true),
  mk('b15', 'mpv', 'x', 31.65, 0, 54, 52, -28, '#5b7c99', true),
  // Jl. Dipati Ukur (x=27-28): poros utara–selatan
  mk('b16', 'sedan', 'y', 27.35, 0, 40, 40, -3, '#d9534f'),
  mk('b17', 'bus', 'y', 27.65, 0, 40, 64, -26, '#2a9d8f'),
  mk('b18', 'motor', 'y', 28.35, 0, 40, 28, -10, '#f6d36b', true),
  mk('b19', 'angkot', 'y', 28.65, 0, 40, 68, -36, '#e76f51', true),
  // Jl. Ganesha (x=13-14) dan Jl. Riau (x=41-42)
  mk('b20', 'motor', 'y', 13.35, 8, 33, 22, -4, '#2a9d8f'),
  mk('b21', 'mpv', 'y', 14.4, 8, 33, 36, -15, '#e8794f', true),
  mk('b22', 'sedan', 'y', 41.35, 8, 40, 38, -8, '#5b7c99'),
  mk('b23', 'angkot', 'y', 42.4, 8, 40, 66, -30, '#e76f51', true),
];

const core: Omit<WorldSpec, 'trees'> = {
  id: 'bandung',
  districtName: 'Dago – Ganesha – Dipati Ukur, Bandung Utara',
  features: { busway: false, mrt: false, cfd: false, nightMarket: false, flood: false, north: false },
  kostSpot: KOST_SPOT,
  lots: LOTS,
  parking: PARKING,
  buildings: BUILDINGS,
  landmarks: [
    { id: 'dago', x: 6, y: 19.5, z: 6, text: 'JL. IR. H. DJUANDA (DAGO)', tone: 'dark' },
    { id: 'dipati', x: 27.5, y: 11, z: 6, text: 'JL. DIPATI UKUR', tone: 'dark' },
    { id: 'ganesha', x: 13.5, y: 12, z: 6, text: 'JL. GANESHA', tone: 'dark' },
    { id: 'itb', x: 6, y: 10, z: 14, text: 'KAMPUS ITB', tone: 'red' },
    { id: 'gasibu', x: 34, y: 3.2, z: 4, text: 'LAPANGAN GASIBU', tone: 'green' },
    { id: 'cikapundung', x: 48.5, y: 14, z: 4, text: 'SUNGAI CIKAPUNDUNG', tone: 'blue' },
    { id: 'taman', x: 4, y: 28, z: 4, text: 'TAMAN LANSIA', tone: 'green' },
    { id: 'cihampelas', x: 18, y: 31, z: 6, text: 'JL. CIHAMPELAS', tone: 'dark' },
  ],
  guardPost: GUARD_POST,
  staffSpots: { satpam: [37.4, 12.6], pengelola: [34.4, 15.4], tukang: [30.6, 13.5], sapu: [[30.5, 16.5], [36.5, 16.5]], bahan: [30.6, 14.5] },
  poles: [[29.5, 11.5], [29.5, 15.5], [25.5, 11.5], [25.5, 15.5]],
  wires: [[[29.5, 11.5], [29.5, 15.5]], [[25.5, 11.5], [25.5, 15.5]], [[25.5, 11.5], [29.5, 11.5]], [[25.5, 15.5], [29.5, 15.5]]],
  bunting: [[[26.5, 11.5], [29.5, 11.5]], [[12.5, 22.5], [15.5, 22.5]]],
  signals: [
    { x: 26, y: 18, phase: 0 }, { x: 29, y: 21, phase: 0 }, { x: 29, y: 18, phase: 1 }, { x: 26, y: 21, phase: 1 },
    { x: 26, y: 29, phase: 0 }, { x: 29, y: 32, phase: 0 }, { x: 29, y: 29, phase: 1 }, { x: 26, y: 32, phase: 1 },
    { x: 12, y: 18, phase: 0 }, { x: 15, y: 21, phase: 0 },
  ],
  parked: [
    { x: 38.5, y: 13.5, color: '#d9534f' }, { x: 29.5, y: 16.5, color: '#5b7c99' }, { x: 35.5, y: 17.4, color: '#f6d36b', flip: true },
    { x: 20.5, y: 21.55, color: '#2a9d8f', flip: true }, { x: 33.5, y: 21.55, color: '#d9534f' }, { x: 45.5, y: 21.55, color: '#8e6bbf' },
    { x: 14.5, y: 32.5, color: '#e8794f' }, { x: 36.5, y: 32.5, color: '#5b7c99', flip: true },
  ],
  stalls: [
    { x: 9.5, y: 18.5, color: '#e8794f', label: 'Batagor & Siomay Kingsley', hours: [[9, 21]] },
    { x: 31.5, y: 18.5, color: '#2a9d8f', label: 'Seblak Dago', hours: [[16, 24]] },
    { x: 20.5, y: 18.5, color: '#d96b27', label: 'Surabi Bandung', hours: [[6, 12]] },
    { x: 15.5, y: 32.5, color: '#c45b2c', label: 'Es Cendol Elizabeth', hours: [[10, 21]] },
    { x: 40.5, y: 18.5, color: '#2c6aa0', label: 'Roti Bakar Ganesha', hours: [[17, 24]] },
  ],
  juraganSpot: [33.4, 15.4],
  jumps: [
    { icon: '🎓', label: 'ITB', x: 6, y: 14 },
    { icon: '🏛️', label: 'Gedung Sate', x: 20, y: 3 },
    { icon: '🛍️', label: 'PVJ', x: 20, y: 25 },
    { icon: '🌊', label: 'Sungai', x: 48, y: 22 },
  ],
  traffic: TRAFFIC,
  crossings: {
    x: [[13, 15], [27, 29], [41, 43]],
    y: [[8, 10], [19, 21], [30, 32]],
  },
  busStops: [17.5, 30.5, 43.5],
  paint(fill) {
    // Taman dan lapangan
    fill(29, 0, 18, 7, 'p'); // lereng Dago hijau di timur laut
    fill(29, 1, 12, 5, 'g'); // Lapangan Gasibu
    fill(0, 0, 14, 7, 'p');
    fill(15, 4, 12, 3, 'p'); // taman Gedung Sate
    fill(0, 23, 5, 5, 'p'); // Taman Lansia
    fill(18, 38, 10, 2, 'p');
    // Plaza kampus ITB
    fill(0, 10, 13, 8, 'c');
    // Sungai Cikapundung (vertikal di timur) dengan tepian pasir
    fill(47, 0, 4, 40, 's');
    fill(48, 0, 2, 40, '~');

    // Trotoar tegak
    fill(12, 7, 1, 26, '='); fill(15, 7, 1, 26, '=');
    fill(26, 0, 1, 40, '='); fill(29, 0, 1, 40, '=');
    fill(40, 7, 1, 33, '='); fill(43, 7, 1, 33, '=');
    // Trotoar mendatar
    fill(0, 7, 47, 1, '='); fill(0, 10, 47, 1, '=');
    fill(0, 18, 47, 1, '='); fill(0, 21, 47, 1, '=');
    fill(0, 29, 54, 1, '='); fill(0, 32, 54, 1, '=');
    // Aspal mendatar
    fill(0, 8, 47, 2, '#');
    fill(0, 19, 47, 2, '#');
    fill(0, 30, 54, 2, '#');
    // Aspal tegak (menimpa trotoar mendatar di persimpangan)
    fill(13, 8, 2, 24, '#');
    fill(27, 0, 2, 40, '#');
    fill(41, 8, 2, 32, '#');
  },
  specialWalkers: [
    ['surabi', 21, 18, { kind: 'pedagang', shirt: '#8a5a3c', crowd: 0.1, hours: [[6, 12]] }],
    ['batagor', 9, 18, { kind: 'pedagang', shirt: '#2a9d8f', crowd: 0.1, hours: [[10, 21]] }],
  ],
  ambient({ runs, walkerOf, idle }) {
    const out: ReturnType<typeof idle>[] = [];
    const west = runs.filter((r) => r.axis === 'x' && (r.fixed === 18 || r.fixed === 21) && r.a <= 12).sort((p, q) => q.b - q.a - (p.b - p.a));
    const hours: [number, number][] = [[7, 9.5], [12, 13.5], [15.5, 17.5]];
    west.slice(0, 2).forEach((r, i) => {
      for (let k = 0; k < 3; k++) out.push(walkerOf(`itb${i}_${k}`, r, 41 + k * 6 + i, { kind: 'mahasiswa', shirt: '#1f5fa8', hours, crowd: undefined, dur: 20 + k * 4, delay: -k * 7 }));
    });
    out.push(idle('ojol1', 'ojol', 18.5, 17.6, -1, { hours: [[6, 22]], crowd: 0.1 }));
    out.push(idle('ojol2', 'ojol', 30.5, 21.4, 1, { hours: [[7, 22]], crowd: 0.3, shirt: '#2f7d4f' }));
    out.push(idle('asongan1', 'asongan', 14.5, 17.7, -1, { hours: [[7, 21]], crowd: 0.45, shirt: '#e76f51' }));
    return out;
  },
};

/** Pohon peneduh: rumput/taman tepi trotoar dan taman kota (Bandung sejuk dan rindang). */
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
      if ((c !== '.' && c !== 'p') || taken.has(`${x},${y}`)) continue;
      if (solid.some((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.d)) continue;
      const h = tileHash(x, y, 5);
      if ((c === '.' && near(x, y) && h % 4 === 0) || (c === 'p' && h % 3 === 0)) out.push([x, y]);
    }
  }
  return out;
}

export const BANDUNG_SPEC: WorldSpec = { ...core, trees: autoTrees(core) };
