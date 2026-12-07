import { BUILDINGS, WORLD_H, WORLD_W, onWorldChange } from '../../data/world';

/** Biaya melewati satu petak: trotoar murah, halaman sedikit lebih mahal, menyeberang jalan jauh lebih mahal. */
const COST: Record<string, number> = { '=': 1, '.': 1.25, c: 1.1, p: 1.25, '#': 5, b: 8, g: 1.2, d: 1.5, s: 1.4, '~': 1.4 };

let bridgeCache: Set<string> | null = null;
onWorldChange(() => { bridgeCache = null; });
function bridgeTiles(): Set<string> {
  if (bridgeCache) return bridgeCache;
  const s = new Set<string>();
  for (const b of BUILDINGS) {
    if (b.type !== 'bridge') continue;
    for (let y = b.y; y < b.y + b.d; y++) for (let x = b.x; x < b.x + b.w; x++) s.add(`${x},${y}`);
  }
  bridgeCache = s;
  return s;
}

export type Tile = [number, number];

/** Petak yang boleh diinjak: bukan air, tanah terkunci, atau benda berdiri (kecuali dek jembatan yang melintasi kanal). */
export function walkable(grid: string[][], blocked: Set<string>, x: number, y: number): boolean {
  const c = grid[y]?.[x];
  if (c === undefined) return false;
  if (bridgeTiles().has(`${x},${y}`)) return true;
  return c !== '~' && c !== 'x' && c !== 's' && !blocked.has(`${x},${y}`);
}

/**
 * Jalur termurah antar petak (Dijkstra 4 arah). Mengembalikan urutan petak dari awal sampai tujuan, atau null.
 * Pejalan lebih suka trotoar tetapi boleh menyeberang jalan bila jauh lebih singkat (seperti di Jakarta).
 */
export function findPath(grid: string[][], blocked: Set<string>, from: Tile, to: Tile): Tile[] | null {
  const key = (x: number, y: number): number => y * WORLD_W + x;
  if (!walkable(grid, blocked, ...from) || !walkable(grid, blocked, ...to)) return null;
  const dist = new Float64Array(WORLD_W * WORLD_H).fill(Infinity);
  const prev = new Int32Array(WORLD_W * WORLD_H).fill(-1);
  // antrean prioritas sederhana: peta kecil (1.200 petak), cukup dengan larik terurut berkala
  const open: [number, number][] = [[0, key(...from)]];
  dist[key(...from)] = 0;
  const goal = key(...to);
  while (open.length) {
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (open[i]![0] < open[bi]![0]) bi = i;
    const [d, k] = open.splice(bi, 1)[0]!;
    if (k === goal) break;
    if (d > dist[k]!) continue;
    const x = k % WORLD_W, y = Math.floor(k / WORLD_W);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= WORLD_W || ny >= WORLD_H || !walkable(grid, blocked, nx, ny)) continue;
      const nd = d + (COST[grid[ny]![nx]!] ?? 1.5);
      const nk = key(nx, ny);
      if (nd < dist[nk]!) { dist[nk] = nd; prev[nk] = k; open.push([nd, nk]); }
    }
  }
  if (!Number.isFinite(dist[goal]!)) return null;
  const out: Tile[] = [];
  for (let k = goal; k >= 0; k = prev[k]!) out.push([k % WORLD_W, Math.floor(k / WORLD_W)]);
  return out.reverse();
}

/** Ringkas jalur petak menjadi titik belok (tengah petak): tiap ruas lurus menjadi satu segmen. */
export function simplifyPath(path: Tile[], offset = 0.5): [number, number][] {
  if (path.length === 0) return [];
  const pts: [number, number][] = [[path[0]![0] + offset, path[0]![1] + offset]];
  for (let i = 1; i < path.length - 1; i++) {
    const a = path[i - 1]!, b = path[i]!, c = path[i + 1]!;
    if (b[0] - a[0] !== c[0] - b[0] || b[1] - a[1] !== c[1] - b[1]) pts.push([b[0] + offset, b[1] + offset]);
  }
  if (path.length > 1) { const l = path[path.length - 1]!; pts.push([l[0] + offset, l[1] + offset]); }
  return pts;
}

/** Petak pintu sebuah bangunan: petak yang boleh diinjak di sekeliling tapaknya, diutamakan sisi depan (selatan). */
export function doorTile(grid: string[][], blocked: Set<string>, b: { x: number; y: number; w: number; d: number }): Tile | null {
  const cands: { t: Tile; score: number }[] = [];
  for (let y = b.y - 1; y <= b.y + b.d; y++) {
    for (let x = b.x - 1; x <= b.x + b.w; x++) {
      const inside = x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.d;
      if (inside || !walkable(grid, blocked, x, y)) continue;
      const south = y >= b.y + b.d ? 0 : 3;
      const road = grid[y]![x] === '#' || grid[y]![x] === 'b' ? 5 : 0;
      cands.push({ t: [x, y], score: south + road + Math.abs(x + 0.5 - (b.x + b.w / 2)) * 0.3 });
    }
  }
  cands.sort((p, q) => p.score - q.score);
  // Jangan pilih petak yang terkurung (pagar pohon/bangunan): harus tersambung ke petak lain yang cukup banyak.
  return cands.find((c) => reachable(grid, blocked, c.t, 40) >= 40)?.t ?? cands[0]?.t ?? null;
}

/** Banyak petak yang bisa dicapai dari `from` (berhenti menghitung di `cap`). */
export function reachable(grid: string[][], blocked: Set<string>, from: Tile, cap = 200): number {
  const seen = new Set<string>([`${from[0]},${from[1]}`]);
  const q: Tile[] = [from];
  while (q.length && seen.size < cap) {
    const [x, y] = q.pop()!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = x + dx, ny = y + dy;
      if (walkable(grid, blocked, nx, ny) && !seen.has(`${nx},${ny}`)) { seen.add(`${nx},${ny}`); q.push([nx, ny]); }
    }
  }
  return seen.size;
}
