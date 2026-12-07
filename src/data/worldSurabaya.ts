import { gridOf, solidOf, tileHash, type Lot, type Route, type WorldBuilding, type WorldSpec } from './worldKit';

/**
 * Peta Surabaya: kawasan Tunjungan – Gubeng – Darmo di Kota Pahlawan.
 * Beda dari kota lain:
 * - Pelabuhan di utara (laut dan dermaga), Tugu Pahlawan dan Gedung Grahadi di jantung kota.
 * - Kali Mas mengalir tegak di barat dengan Jembatan Merah; kampus ITS/Unair di barat laut.
 * - Mal Tunjungan Plaza dan Siola, Pasar Atom, Hotel Majapahit bergaya kolonial.
 * - Lalu lintas padat: bemo, truk kontainer dan mobil, motor berbaur di jalan lebar.
 */
const KOST_SPOT = { x: 31, y: 12, d: 2 } as const;
const PARKING = { x: 36, y: 14, w: 2, d: 2 } as const;
const GUARD_POST = { x: 37, y: 12 } as const;

const LOTS: Lot[] = [
  { id: 'lot_sb_belakang', x: 31, y: 14, w: 2, d: 2, name: 'Tanah belakang kost', price: 60_000_000 },
  { id: 'lot_sb_gubeng1', x: 16, y: 14, w: 2, d: 2, name: 'Kavling Gubeng 1', price: 78_000_000 },
  { id: 'lot_sb_gubeng2', x: 19, y: 14, w: 2, d: 2, name: 'Kavling Gubeng 2', price: 82_000_000 },
  { id: 'lot_sb_tunjungan1', x: 31, y: 23, w: 2, d: 2, name: 'Kavling Tunjungan 1', price: 120_000_000 },
  { id: 'lot_sb_tunjungan2', x: 34, y: 23, w: 2, d: 2, name: 'Kavling Tunjungan 2', price: 126_000_000 },
  { id: 'lot_sb_darmo1', x: 8, y: 23, w: 2, d: 2, name: 'Kavling Darmo 1', price: 95_000_000 },
  { id: 'lot_sb_darmo2', x: 11, y: 36, w: 2, d: 2, name: 'Kavling Darmo 2', price: 90_000_000 },
  { id: 'lot_sb_perak1', x: 17, y: 4, w: 2, d: 2, name: 'Kavling Dermaga 1', price: 52_000_000 },
  { id: 'lot_sb_perak2', x: 31, y: 4, w: 2, d: 2, name: 'Kavling Dermaga 2', price: 55_000_000 },
  { id: 'lot_sb_perak3', x: 44, y: 4, w: 2, d: 2, name: 'Kavling Dermaga 3', price: 58_000_000 },
  { id: 'lot_sb_diponegoro', x: 44, y: 14, w: 2, d: 2, name: 'Kavling Diponegoro', price: 92_000_000 },
  { id: 'lot_sb_ahmadyani', x: 33, y: 35, w: 2, d: 2, name: 'Kavling Ahmad Yani', price: 110_000_000 },
];

const BUILDINGS: WorldBuilding[] = [
  // Pelabuhan dan gudang (utara)
  { id: 'gudang1', type: 'ruko', x: 5, y: 4, w: 5, d: 2, h: 22, wall: '#cfd6dc', label: 'Gudang Tanjung Perak' },
  { id: 'gudang2', type: 'ruko', x: 11, y: 4, w: 4, d: 2, h: 22, wall: '#d9d2c4', label: 'Gudang Kontainer' },
  { id: 'syahbandar', type: 'kolonial', x: 22, y: 4, w: 6, d: 2, h: 26, wall: '#efe3c8', label: 'Kantor Syahbandar', sub: 'Pelabuhan' },
  { id: 'masjid_perak', type: 'masjid', x: 36, y: 4, w: 4, d: 2, h: 22, wall: '#f3efe2', label: 'Masjid Pelabuhan' },
  // Kampus ITS/Unair (barat laut)
  { id: 'rektorat_its', type: 'campus', x: 5, y: 10, w: 4, d: 3, h: 38, wall: '#ece0c6', label: 'Rektorat ITS', sub: 'Kampus Sukolilo' },
  { id: 'unair', type: 'campus', x: 5, y: 14, w: 5, d: 3, h: 34, wall: '#dfe6e8', label: 'Fakultas Unair' },
  { id: 'perpus_sb', type: 'kolonial', x: 9, y: 10, w: 3, d: 3, h: 26, wall: '#efe4c8', label: 'Perpustakaan Kampus' },
  // Jantung kota: Tugu Pahlawan, Grahadi
  { id: 'tugu_pahlawan', type: 'monumen', x: 18, y: 10, w: 3, d: 3, h: 90, wall: '#e8e2d2', label: 'Tugu Pahlawan', sub: 'Monumen' },
  { id: 'grahadi', type: 'kolonial', x: 22, y: 10, w: 4, d: 3, h: 28, wall: '#f4ecd8', label: 'Gedung Grahadi', sub: 'Bangunan kolonial' },
  { id: 'rv_gubeng', type: 'rival', x: 16, y: 17, w: 2, d: 1, h: 24, wall: '#f1e3c8', roof: '#8e6bbf', label: 'Kost Gubeng Asri', sub: 'Saingan' },
  { id: 'h_g1', type: 'house', x: 22, y: 14, w: 2, d: 2, h: 16, wall: '#c9d9e8', roof: '#e67e22' },
  { id: 'cafe_gubeng', type: 'shop', x: 38, y: 10, w: 2, d: 2, h: 14, wall: '#f6efe0', roof: '#c0392b', label: 'Rawon Setan', sub: 'Kuliner' },
  { id: 'rv_diponegoro', type: 'rival', x: 44, y: 11, w: 2, d: 2, h: 26, wall: '#ece0c6', roof: '#3b6ea5', label: 'Kost Diponegoro Putra', sub: 'Saingan' },
  { id: 'halte_gubeng', type: 'halte', x: 29, y: 18, w: 3, d: 1, h: 10, wall: '#bfe0ee', label: 'Halte Gubeng' },
  { id: 'h_e1', type: 'house', x: 47, y: 14, w: 2, d: 2, h: 16, wall: '#d9e8c9', roof: '#2e8b6a' },
  { id: 'h_e2', type: 'house', x: 50, y: 11, w: 2, d: 2, h: 16, wall: '#f0d6c0', roof: '#c0392b' },
  // Pusat belanja (selatan Jl. Pemuda)
  { id: 'siola', type: 'kolonial', x: 5, y: 22, w: 2, d: 2, h: 30, wall: '#e8dcc0', label: 'Gedung Siola' },
  { id: 'pasar_atom', type: 'shop', x: 8, y: 26, w: 4, d: 2, h: 16, wall: '#f6efe0', label: 'Pasar Atom' },
  { id: 'tp', type: 'mall', x: 16, y: 23, w: 8, d: 5, h: 38, wall: '#e8e0d0', label: 'Tunjungan Plaza', sub: 'Mal' },
  { id: 'menara_sb', type: 'tower', x: 30, y: 26, w: 2, d: 2, h: 90, wall: '#9fc0da', label: 'Menara Pemuda' },
  { id: 'majapahit', type: 'kolonial', x: 37, y: 22, w: 3, d: 4, h: 26, wall: '#f4ecd8', label: 'Hotel Majapahit', sub: 'Hotel bersejarah' },
  { id: 'jbt_merah', type: 'bridge', x: 0, y: 19, w: 4, d: 2, h: 6, wall: '#b4533f', label: 'Jembatan Merah' },
  { id: 'ruko_e1', type: 'ruko', x: 44, y: 22, w: 2, d: 2, h: 34, wall: '#e5d4f0', label: 'Toko Kue Spiegel' },
  { id: 'ruko_e2', type: 'ruko', x: 47, y: 22, w: 2, d: 2, h: 34, wall: '#bfe0d6', label: 'Depot Bu Rudy' },
  { id: 'h_s1', type: 'house', x: 50, y: 22, w: 2, d: 2, h: 16, wall: '#f0d6c0', roof: '#d35400' },
  // Selatan Jl. Ahmad Yani
  { id: 'sma_sb', type: 'school', x: 5, y: 35, w: 4, d: 2, h: 24, wall: '#d7c8e6', roof: '#3b6ea5', label: 'SMA Negeri 5' },
  { id: 'h_s2', type: 'house', x: 17, y: 35, w: 2, d: 2, h: 14, wall: '#e8c58c', roof: '#c0392b' },
  { id: 'balai_pemuda', type: 'kolonial', x: 20, y: 35, w: 5, d: 3, h: 28, wall: '#f2e8d0', label: 'Balai Pemuda' },
  { id: 'hotel_sb', type: 'flat', x: 44, y: 35, w: 4, d: 3, h: 58, wall: '#e8d2be', label: 'Hotel Ahmad Yani' },
  { id: 'rv_ahmadyani', type: 'rival', x: 37, y: 35, w: 3, d: 2, h: 26, wall: '#f1e3c8', roof: '#8e6bbf', label: 'Kost Eksklusif Ahmad Yani', sub: 'Saingan' },
  { id: 'rusun_sb', type: 'flat', x: 50, y: 35, w: 3, d: 3, h: 46, wall: '#bcd7ec', label: 'Rusunawa Kota' },
];

const mk = (id: string, kind: Route['kind'], axis: 'x' | 'y', lane: number, from: number, to: number, dur: number, delay: number, color: string, reverse = false): Route =>
  ({ id, kind, axis, lane, from, to, dur, delay, color, ...(reverse ? { reverse: true } : {}) });

const TRAFFIC: Route[] = [
  // Jl. Pemuda / Tunjungan (y=19-20)
  mk('s1', 'bus', 'x', 19.4, 4, 54, 62, 0, '#d9534f'),
  mk('s2', 'sedan', 'x', 19.7, 4, 54, 42, -14, '#5b7c99'),
  mk('s3', 'motor', 'x', 19.55, 4, 54, 28, -6, '#2a9d8f'),
  mk('s4', 'angkot', 'x', 19.6, 4, 54, 66, -30, '#f4a261'),
  mk('s5', 'mpv', 'x', 20.35, 4, 54, 48, -8, '#8e6bbf', true),
  mk('s6', 'bus', 'x', 20.65, 4, 54, 64, -34, '#d9534f', true),
  mk('s7', 'motor', 'x', 20.5, 4, 54, 26, -18, '#f6d36b', true),
  // Jl. Perak (y=7-8) menuju pelabuhan: truk dan mobil
  mk('s8', 'bus', 'x', 7.35, 0, 54, 56, -4, '#3b6ea5'),
  mk('s9', 'motor', 'x', 7.7, 0, 54, 26, -12, '#1f8f4f'),
  mk('s10', 'bus', 'x', 8.4, 0, 54, 60, -20, '#e8794f', true),
  mk('s11', 'sedan', 'x', 8.65, 0, 54, 44, -40, '#5b7c99', true),
  // Jl. Ahmad Yani (y=30-31)
  mk('s12', 'bus', 'x', 30.4, 0, 54, 60, -5, '#d9534f'),
  mk('s13', 'sedan', 'x', 30.7, 0, 54, 46, -24, '#8e6bbf'),
  mk('s14', 'motor', 'x', 31.4, 0, 54, 28, -9, '#2a9d8f', true),
  mk('s15', 'mpv', 'x', 31.65, 0, 54, 50, -28, '#5b7c99', true),
  // Jl. Raya Gubeng (x=27-28)
  mk('s16', 'sedan', 'y', 27.35, 6, 40, 40, -3, '#d9534f'),
  mk('s17', 'bus', 'y', 27.65, 6, 40, 62, -26, '#d9534f'),
  mk('s18', 'motor', 'y', 28.35, 6, 40, 26, -10, '#f6d36b', true),
  mk('s19', 'bus', 'y', 28.65, 6, 40, 64, -36, '#3b6ea5', true),
  // Jl. Darmo (x=13-14) dan Jl. Diponegoro (x=41-42)
  mk('s20', 'motor', 'y', 13.35, 6, 33, 22, -4, '#2a9d8f'),
  mk('s21', 'mpv', 'y', 14.4, 6, 33, 36, -15, '#e8794f', true),
  mk('s22', 'sedan', 'y', 41.35, 6, 40, 38, -8, '#5b7c99'),
  mk('s23', 'angkot', 'y', 42.4, 6, 40, 66, -30, '#f4a261', true),
];

const core: Omit<WorldSpec, 'trees'> = {
  id: 'surabaya',
  districtName: 'Tunjungan – Gubeng – Darmo, Surabaya Pusat',
  features: { busway: false, mrt: false, cfd: false, nightMarket: false, flood: false, north: false },
  kostSpot: KOST_SPOT,
  lots: LOTS,
  parking: PARKING,
  buildings: BUILDINGS,
  landmarks: [
    { id: 'pemuda', x: 8, y: 19.5, z: 6, text: 'JL. PEMUDA – TUNJUNGAN', tone: 'dark' },
    { id: 'gubeng', x: 27.5, y: 12, z: 6, text: 'JL. RAYA GUBENG', tone: 'dark' },
    { id: 'darmo', x: 13.5, y: 13, z: 6, text: 'JL. RAYA DARMO', tone: 'dark' },
    { id: 'perak', x: 25, y: 7.5, z: 6, text: 'JL. TANJUNG PERAK', tone: 'dark' },
    { id: 'its', x: 7, y: 9.6, z: 14, text: 'KAMPUS ITS & UNAIR', tone: 'red' },
    { id: 'kalimas', x: 1.5, y: 14, z: 4, text: 'KALI MAS', tone: 'blue' },
    { id: 'pelabuhan', x: 27, y: 1, z: 4, text: 'PELABUHAN TANJUNG PERAK', tone: 'blue' },
    { id: 'taman', x: 22, y: 12, z: 4, text: 'TAMAN PAHLAWAN', tone: 'green' },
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
    { x: 15.5, y: 32.5, color: '#e8794f' }, { x: 36.5, y: 32.5, color: '#5b7c99', flip: true },
  ],
  stalls: [
    { x: 9.5, y: 18.5, color: '#e8794f', label: 'Rujak Cingur Genteng Biru', hours: [[9, 21]] },
    { x: 31.5, y: 18.5, color: '#2a9d8f', label: 'Lontong Balap Pak Gendut', hours: [[6, 12]] },
    { x: 20.5, y: 18.5, color: '#d96b27', label: 'Sate Klopo Ondomohen', hours: [[16, 24]] },
    { x: 15.5, y: 32.5, color: '#c45b2c', label: 'Es Dawet Ireng', hours: [[10, 21]] },
    { x: 40.5, y: 18.5, color: '#2c6aa0', label: 'Kopi Tubruk Pelabuhan', hours: [[17, 24]] },
  ],
  juraganSpot: [33.4, 15.4],
  jumps: [
    { icon: '🎓', label: 'ITS', x: 7, y: 14 },
    { icon: '🏛️', label: 'Tugu', x: 19, y: 12 },
    { icon: '🛍️', label: 'Tunjungan', x: 20, y: 25 },
    { icon: '⚓', label: 'Pelabuhan', x: 26, y: 3 },
  ],
  traffic: TRAFFIC,
  crossings: {
    x: [[13, 15], [27, 29], [41, 43]],
    y: [[7, 9], [19, 21], [30, 32]],
  },
  busStops: [17.5, 30.5, 43.5],
  paint(fill) {
    // Laut dan tepi pelabuhan di utara
    fill(0, 0, 54, 3, '~');
    fill(0, 3, 54, 1, 's');
    // Taman Pahlawan dan taman kota
    fill(16, 10, 10, 8, 'p');
    fill(0, 36, 4, 4, 'p');
    fill(26, 38, 8, 2, 'p');
    // Plaza kampus
    fill(4, 10, 9, 8, 'c');
    // Kali Mas (tegak di barat) dengan tepian
    fill(0, 6, 4, 34, 's');
    fill(1, 6, 2, 34, '~');
    // Trotoar tegak
    fill(12, 6, 1, 27, '='); fill(15, 6, 1, 27, '=');
    fill(26, 6, 1, 34, '='); fill(29, 6, 1, 34, '=');
    fill(40, 6, 1, 34, '='); fill(43, 6, 1, 34, '=');
    // Trotoar mendatar
    fill(4, 6, 50, 1, '='); fill(4, 9, 50, 1, '=');
    fill(4, 18, 50, 1, '='); fill(4, 21, 50, 1, '=');
    fill(4, 29, 50, 1, '='); fill(4, 32, 50, 1, '=');
    // Aspal mendatar
    fill(4, 7, 50, 2, '#');
    fill(4, 19, 50, 2, '#');
    fill(4, 30, 50, 2, '#');
    // Aspal tegak
    fill(13, 7, 2, 25, '#');
    fill(27, 7, 2, 33, '#');
    fill(41, 7, 2, 33, '#');
    // Aspal menyeberangi Kali Mas lewat Jembatan Merah (y=19-20)
    fill(0, 19, 4, 2, '#');
  },
  specialWalkers: [
    ['rujak', 9, 18, { kind: 'pedagang', shirt: '#8a5a3c', crowd: 0.1, hours: [[9, 21]] }],
    ['lontong', 31, 18, { kind: 'pedagang', shirt: '#2a9d8f', crowd: 0.1, hours: [[6, 12]] }],
  ],
  ambient({ runs, walkerOf, idle }) {
    const out: ReturnType<typeof idle>[] = [];
    const west = runs.filter((r) => r.axis === 'x' && (r.fixed === 18 || r.fixed === 21) && r.a <= 14).sort((p, q) => q.b - q.a - (p.b - p.a));
    const hours: [number, number][] = [[7, 9.5], [12, 13.5], [15.5, 17.5]];
    west.slice(0, 2).forEach((r, i) => {
      for (let k = 0; k < 3; k++) out.push(walkerOf(`its${i}_${k}`, r, 51 + k * 6 + i, { kind: 'mahasiswa', shirt: '#1f5fa8', hours, crowd: undefined, dur: 20 + k * 4, delay: -k * 7 }));
    });
    out.push(idle('ojol1', 'ojol', 18.5, 17.6, -1, { hours: [[6, 22]], crowd: 0.1 }));
    out.push(idle('ojol2', 'ojol', 30.5, 21.4, 1, { hours: [[7, 22]], crowd: 0.3, shirt: '#2f7d4f' }));
    out.push(idle('asongan1', 'asongan', 14.5, 17.7, -1, { hours: [[7, 21]], crowd: 0.45, shirt: '#e76f51' }));
    return out;
  },
};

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
      const h = tileHash(x, y, 7);
      if ((c === '.' && near(x, y) && h % 5 === 0) || (c === 'p' && h % 3 === 0)) out.push([x, y]);
    }
  }
  return out;
}

export const SURABAYA_SPEC: WorldSpec = { ...core, trees: autoTrees(core) };
