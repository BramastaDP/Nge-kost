import type { CityId } from '../engine/types';

/**
 * Perkakas dunia peta: tipe data dan penurun (grid, lampu, perabot jalan, pejalan kaki) untuk satu `WorldSpec`.
 * Tiap kota mendefinisikan spesifikasinya sendiri (lihat world.ts untuk Jakarta, worldYogya.ts untuk Yogyakarta);
 * kode penggambaran hanya membaca hasil turunan dari dunia yang sedang aktif.
 *
 * Kode petak: . rumput/halaman  = trotoar  # jalan  b jalur khusus bus  c paving  ~ air  s tanggul/pematang
 *             d tanah kosong  p taman  g lapangan  x kawasan terkunci  w sawah
 */
export const WORLD_W = 54;
export const WORLD_H = 40;

export type WorldType =
  | 'house' | 'campus' | 'school' | 'cinema' | 'shop' | 'locked' | 'rival' | 'bridge'
  | 'tower' | 'flat' | 'mall' | 'mrt' | 'halte' | 'masjid' | 'monumen' | 'jpo' | 'billboard' | 'ruko' | 'kolonial'
  | 'joglo' | 'angkringan';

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

export type PropKind = 'bush' | 'bench' | 'bin';
export interface Prop {
  kind: PropKind;
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  d: number;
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
  /** Pejalan biasa, ondel-ondel (ikon Betawi), pedagang gerobak, siswa berseragam, ojol menunggu, pedagang asongan, atau mahasiswa berjaket almamater. */
  kind?: 'ondel' | 'pedagang' | 'siswa' | 'ojol' | 'asongan' | 'cleaner' | 'guard' | 'builder' | 'manager' | 'mahasiswa';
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

export type VehicleKind = 'sedan' | 'mpv' | 'angkot' | 'motor' | 'bajaj' | 'bus' | 'becak' | 'andong' | 'sepeda';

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

export type RoadAxis = 'x' | 'y' | 'cross';

/** Fitur khas kota yang menentukan lapisan mana yang digambar. */
export interface WorldFeatures {
  /** Jalur khusus bus (petak 'b'), halte bus, dan kereta layang. */
  busway: boolean;
  mrt: boolean;
  /** Car Free Day mingguan di jalan protokol. */
  cfd: boolean;
  nightMarket: boolean;
  /** Banjir musim hujan di kanal. */
  flood: boolean;
  /** Kawasan terkunci yang dapat dibuka (Jakarta Utara). */
  north: boolean;
}

export interface WorldSpec {
  id: CityId;
  districtName: string;
  features: WorldFeatures;
  kostSpot: { x: number; y: number; d: number };
  lots: Lot[];
  parking: { x: number; y: number; w: number; h?: number; d: number };
  buildings: WorldBuilding[];
  trees: [number, number][];
  landmarks: Landmark[];
  guardPost: { x: number; y: number };
  staffSpots: {
    satpam: [number, number];
    pengelola: [number, number];
    tukang: [number, number];
    sapu: [[number, number], [number, number]];
    bahan: [number, number];
  };
  poles: [number, number][];
  wires: [number, number][][];
  bunting: [[number, number], [number, number]][];
  signals: { x: number; y: number; phase: number }[];
  parked: { x: number; y: number; color: string; flip?: boolean }[];
  stalls: { x: number; y: number; color: string; label?: string; hours: [number, number][]; kind?: 'angkringan' }[];
  juraganSpot: [number, number];
  /** Tombol lompat kamera di peta (kota selain Jakarta): ikon, nama, dan titik petak. */
  jumps?: { icon: string; label: string; x: number; y: number }[];
  traffic: Route[];
  /** Persimpangan: rentang jalan tegak yang memotong lajur mendatar (`x`) dan sebaliknya (`y`). */
  crossings: Record<'x' | 'y', [number, number][]>;
  /** Titik berhenti bus (koordinat petak pada lajur bus). */
  busStops: number[];
  /** Mengecat petak khusus kota ke grid; `fill(x, y, w, d, kode)`. */
  paint(fill: (x: number, y: number, w: number, d: number, c: string) => void): void;
  /** Pejalan khas kota di ruas trotoar yang mengandung titik (x, y). */
  specialWalkers: [string, number, number, Partial<Walker>][];
  /** Tokoh tetap kota (anak sekolah, ojol, pedagang, mahasiswa) dibuat dari ruas trotoar yang ada. */
  ambient(h: AmbientHelpers): Walker[];
}

export interface AmbientHelpers {
  runs: SidewalkRun[];
  walkerOf(id: string, run: SidewalkRun, salt: number, over?: Partial<Walker>): Walker;
  idle(id: string, kind: NonNullable<Walker['kind']>, x: number, y: number, face: 1 | -1, over?: Partial<Walker>): Walker;
}

export interface WorldDerived {
  spec: WorldSpec;
  grid(): string[][];
  solid: Rect[];
  blocked: Set<string>;
  runs: SidewalkRun[];
  lamps: [number, number][];
  props: Prop[];
  walkers: Walker[];
}

/** Hash kecil yang stabil untuk pilihan "acak" yang tetap sama tiap kali. */
export function tileHash(x: number, y: number, salt: number): number {
  let h = (x * 73856093) ^ (y * 19349663) ^ (salt * 83492791);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

const inside = (r: Rect, x: number, y: number, margin = 0): boolean =>
  x >= r.x - margin && x < r.x + r.w + margin && y >= r.y - margin && y < r.y + r.d + margin;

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

const idleOf = (id: string, kind: NonNullable<Walker['kind']>, x: number, y: number, face: 1 | -1, over: Partial<Walker> = {}): Walker => ({
  id, kind, from: [x, y], to: [x, y], dur: 100, delay: 0, shirt: '#2a9d8f', idle: true, face, ...over,
});

export function gridOf(spec: WorldSpec): string[][] {
  const g = Array.from({ length: WORLD_H }, () => Array<string>(WORLD_W).fill('.'));
  const fill = (x: number, y: number, w: number, d: number, c: string): void => {
    for (let yy = y; yy < y + d; yy++) for (let xx = x; xx < x + w; xx++) if (g[yy]?.[xx] !== undefined) g[yy]![xx] = c;
  };
  spec.paint(fill);
  for (const l of spec.lots) if (!l.requiresNorth) fill(l.x, l.y, l.w, l.d, 'd');
  fill(spec.parking.x, spec.parking.y, spec.parking.w, spec.parking.d, 'd');
  return g;
}

export function solidOf(spec: WorldSpec): Rect[] {
  return [
    { x: spec.guardPost.x, y: spec.guardPost.y, w: 1, d: 1 },
    ...spec.buildings.map((b) => ({ x: b.x, y: b.y, w: b.w, d: b.d })),
    ...spec.lots.map((l) => ({ x: l.x, y: l.y, w: l.w, d: l.d })),
    { x: spec.parking.x, y: spec.parking.y, w: spec.parking.w, d: spec.parking.d },
    { x: spec.kostSpot.x, y: spec.kostSpot.y, w: 5, d: spec.kostSpot.d },
  ];
}

export function blockedOf(spec: WorldSpec, solid: Rect[]): Set<string> {
  const blocked = new Set<string>();
  for (const r of solid) for (let y = r.y; y < r.y + r.d; y++) for (let x = r.x; x < r.x + r.w; x++) blocked.add(`${x},${y}`);
  for (const [x, y] of spec.trees) blocked.add(`${x},${y}`);
  for (const [x, y] of spec.poles) blocked.add(`${Math.floor(x)},${Math.floor(y)}`);
  for (const st of spec.stalls) blocked.add(`${Math.floor(st.x)},${Math.floor(st.y)}`);
  for (const sg of spec.signals) blocked.add(`${sg.x},${sg.y}`);
  return blocked;
}

export function runsOf(g: string[][], blocked: Set<string>): SidewalkRun[] {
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
  return runs.filter((r) => r.b - r.a + 1 >= 3);
}

export function lampsOf(spec: WorldSpec, g: string[][], solid: Rect[]): [number, number][] {
  const road = (x: number, y: number): boolean => g[y]?.[x] === '#' || g[y]?.[x] === 'b';
  const poles = new Set(spec.poles.map(([x, y]) => `${Math.floor(x)},${Math.floor(y)}`));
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
  return out;
}

export function propsOf(spec: WorldSpec, g: string[][], solid: Rect[]): Prop[] {
  const trees = new Set(spec.trees.map(([x, y]) => `${x},${y}`));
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
  return out;
}

export function walkersOf(spec: WorldSpec, runs: SidewalkRun[]): Walker[] {
  const out: Walker[] = [];
  const runAt = (x: number, y: number): SidewalkRun | undefined =>
    runs.filter((r) => (r.axis === 'x' ? r.fixed === y && x >= r.a && x <= r.b : r.fixed === x && y >= r.a && y <= r.b)).sort((p, q) => q.b - q.a - (p.b - p.a))[0];
  const used = new Set<SidewalkRun>();
  for (const [id, x, y, over] of spec.specialWalkers) {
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
  out.push(...spec.ambient({ runs, walkerOf, idle: idleOf }));
  return out;
}

const derivedCache = new Map<string, WorldDerived>();

/** Turunan dunia (grid, ruas trotoar, lampu, dst.) dihitung sekali per kota lalu disimpan. */
export function deriveWorld(spec: WorldSpec): WorldDerived {
  const hit = derivedCache.get(spec.id);
  if (hit && hit.spec === spec) return hit;
  const g = gridOf(spec);
  const solid = solidOf(spec);
  const blocked = blockedOf(spec, solid);
  const runs = runsOf(g, blocked);
  const d: WorldDerived = {
    spec,
    // salinan baru tiap dipanggil: pemanggil boleh memodifikasi grid miliknya sendiri
    grid: () => g.map((row) => row.slice()),
    solid,
    blocked,
    runs,
    lamps: lampsOf(spec, g, solid),
    props: propsOf(spec, g, solid),
    walkers: walkersOf(spec, runs),
  };
  derivedCache.set(spec.id, d);
  return d;
}
