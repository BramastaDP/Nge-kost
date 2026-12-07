import type { GameState, OccupationId, Tenant } from '../../engine/types';
import { isWeekend } from '../../engine/helpers';
import { BUILDINGS, JURAGAN_SPOT, STAFF_SPOTS, buildGrid, onWorldChange, walkerBlockedTiles, type Walker } from '../../data/world';
import { tenantVisual, hashStr } from '../scene/activity';
import { doorTile, findPath, simplifyPath, walkable, type Tile } from './pathfind';

/** Tujuan harian tiap pekerjaan: mencakup kawasan lama, SCBD Timur, hingga seberang Kanal Banjir (Tebet). */
export const DESTINATIONS: Record<OccupationId, string[]> = {
  mahasiswa: ['kampus', 'bioskop', 'ruko3'],
  karyawan: ['mrt', 'halte2', 'tw8', 'tw9', 'halte3'],
  pekerja_pabrik: ['halte1', 'halte2', 'halte3'],
  perawat: ['halte1', 'mrt', 'halte3'],
  guru_honorer: ['sd', 'sd2'],
  freelancer: ['warteg', 'mall', 'mall2', 'ruko3', 'ruko5'],
  ojol: ['halte2', 'pasar', 'shop_tebet', 'mall2'],
};

/** Kecepatan jalan (petak per detik, waktu dinding). Perjalanan terlihat jelas tanpa membosankan. */
export const TRIP_SPEED = 2.1;

const SHIRTS = ['#e8794f', '#3b9585', '#5b7c99', '#d9534f', '#f6d36b', '#8e6bbf', '#2f7d4f', '#c0392b', '#5b9bd5', '#e76f51'] as const;

export const destinationOf = (occupation: OccupationId, tenantId: string): string => {
  const list = DESTINATIONS[occupation] ?? ['mrt'];
  return list[hashStr(tenantId) % list.length]!;
};

export const moodOf = (t: Pick<Tenant, 'satisfaction'>): 'ok' | 'meh' | 'bad' => (t.satisfaction >= 65 ? 'ok' : t.satisfaction >= 45 ? 'meh' : 'bad');

/** Petak yang tak boleh diinjak penghuni: rintangan pejalan (bangunan, pohon, tiang, kios, lampu lalu lintas). */
export function tripBlocked(): Set<string> {
  return walkerBlockedTiles();
}

/** Garis jalan penghuni di dalam petak (bukan tepat di tengah) supaya tidak melewati tiang lampu jalan di tengah trotoar. */
export const TRIP_OFFSET = 0.3;

export interface PlanInput {
  id: string;
  who: NonNullable<Walker['who']>;
  shirt: string;
  from: Tile;
  to: Tile;
  startMs: number;
  /** Setelah tiba: tetap berdiri (calon penghuni menunggu) atau hilang (masuk bangunan). */
  after: 'stay' | 'vanish';
  grid?: string[][];
  blocked?: Set<string>;
  speed?: number;
}

/** Rencana perjalanan: rangkaian ruas lurus sekali jalan, berurutan tanpa jeda. Null bila tak ada jalur. */
export function planTrip(p: PlanInput): Walker[] | null {
  const grid = p.grid ?? buildGrid();
  const blocked = p.blocked ?? tripBlocked();
  const path = findPath(grid, blocked, p.from, p.to);
  if (!path) return null;
  const pts = simplifyPath(path, TRIP_OFFSET);
  if (pts.length < 2) return [];
  const speed = p.speed ?? TRIP_SPEED;
  const out: Walker[] = [];
  let t = p.startMs;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]!, b = pts[i + 1]!;
    const dur = Math.max(0.2, Math.hypot(b[0] - a[0], b[1] - a[1]) / speed);
    out.push({ id: `${p.id}#${i}`, from: a, to: b, dur, delay: 0, shirt: p.shirt, who: p.who, once: { startMs: t, after: i === pts.length - 2 ? p.after : 'vanish' } });
    t += dur * 1000;
  }
  return out;
}

export interface Trip { id: string; tenantId: string; segments: Walker[]; endMs: number }

export function whoOf(t: Tenant): NonNullable<Walker['who']> {
  const female = t.gender === 'P';
  return { id: t.id, name: t.name, female, hijab: female && t.religion === 'islam' && hashStr(t.id) % 4 !== 0, mood: moodOf(t), role: 'penghuni' };
}

let doorCache: { grid: string[][]; blocked: Set<string> } | null = null;
onWorldChange(() => { doorCache = null; });
/** Petak pintu kost: petak bebas terdekat di depan (selatan) tapak kost. */
export function kostDoor(fp: { x: number; y: number; w: number; d: number }): Tile {
  doorCache ??= { grid: buildGrid(), blocked: tripBlocked() };
  return doorTile(doorCache.grid, doorCache.blocked, fp) ?? [fp.x, fp.y + fp.d];
}

const buildingById = (id: string) => BUILDINGS.find((b) => b.id === id);

/**
 * Pengatur perjalanan penghuni: begitu penghuni berganti dari "di kost" ke "keluar" (atau sebaliknya) menurut jadwalnya,
 * ia berjalan dari pintu kost ke tujuan (atau pulang). Murni terhadap state permainan; tak memengaruhi simulasi.
 */
export class TripManager {
  private away = new Map<string, boolean>();
  trips: Trip[] = [];
  private grid = buildGrid();
  private blocked = tripBlocked();

  reset(): void {
    this.away.clear();
    this.trips = [];
  }

  /** Perbarui menurut keadaan sekarang. Mengembalikan true bila daftar perjalanan berubah (perlu gambar ulang). */
  sync(g: GameState, hour: number, door: Tile, now: number, max = 14): boolean {
    let changed = false;
    const weekend = isWeekend(g.clock.date);
    const seen = new Set<string>();
    for (const t of Object.values(g.tenants)) {
      if (t.status === 'pindah' || !t.roomId) continue;
      seen.add(t.id);
      const isAway = tenantVisual(t, weekend, hour, g.clock.elapsedDays).status === 'out';
      const prev = this.away.get(t.id);
      this.away.set(t.id, isAway);
      if (prev === undefined || prev === isAway) continue;
      if (this.trips.length >= max) continue;
      const dest = buildingById(destinationOf(t.occupation, t.id));
      const dt = dest ? doorTile(this.grid, this.blocked, dest) : null;
      if (!dt || !walkable(this.grid, this.blocked, door[0], door[1])) continue;
      const shirt = SHIRTS[hashStr(t.id) % SHIRTS.length]!;
      const segs = planTrip({
        id: `trip_${t.id}_${Math.round(now)}`, who: whoOf(t), shirt, from: isAway ? door : dt, to: isAway ? dt : door,
        startMs: now, after: 'vanish', grid: this.grid, blocked: this.blocked,
      });
      if (!segs || segs.length === 0) continue;
      const last = segs[segs.length - 1]!;
      this.trips.push({ id: segs[0]!.id.split('#')[0]!, tenantId: t.id, segments: segs, endMs: last.once!.startMs + last.dur * 1000 });
      changed = true;
    }
    for (const id of [...this.away.keys()]) if (!seen.has(id)) this.away.delete(id);
    const before = this.trips.length;
    this.trips = this.trips.filter((tr) => tr.endMs + 400 > now);
    return changed || this.trips.length !== before;
  }

  /** Calon penghuni yang sedang menunggu: tiap orang berjalan dari stasiun MRT ke depan kost dan berdiri di sana. */
  private visitors = new Map<string, Walker[]>();

  /** Selaraskan calon penghuni dengan daftar calon di permainan. Mengembalikan true bila ada yang datang atau pergi. */
  syncProspects(g: GameState, door: Tile, now: number, max = 3): boolean {
    let changed = false;
    const ids = new Set(g.prospects.map((p) => p.id));
    for (const id of [...this.visitors.keys()]) if (!ids.has(id)) { this.visitors.delete(id); changed = true; }
    const mrt = buildingById('mrt');
    const from = mrt ? doorTile(this.grid, this.blocked, mrt) : null;
    if (!from) return changed;
    let slot = 0;
    for (const p of g.prospects.slice(0, max)) {
      if (this.visitors.has(p.id)) { slot++; continue; }
      const spots = [[0, 0], [1, 0], [-1, 0], [0, 1], [1, 1]] as const;
      let segs: Walker[] | null = null;
      for (let k = slot; k < slot + spots.length && !segs; k++) {
        const [dx, dy] = spots[k % spots.length]!;
        const to: Tile = [door[0] + dx, door[1] + dy];
        if (!walkable(this.grid, this.blocked, to[0], to[1])) continue;
        segs = planTrip({
          id: `calon_${p.id}`, who: { id: p.id, name: p.profile.name, female: p.profile.gender === 'P', hijab: p.profile.gender === 'P' && p.profile.religion === 'islam', mood: 'ok', role: 'calon' },
          shirt: SHIRTS[hashStr(p.id) % SHIRTS.length]!, from, to, startMs: now, after: 'stay', grid: this.grid, blocked: this.blocked,
        });
      }
      if (segs && segs.length > 0) { this.visitors.set(p.id, segs); changed = true; }
      slot++;
    }
    return changed;
  }

  walkers(): Walker[] {
    return [...this.trips.flatMap((t) => t.segments), ...[...this.visitors.values()].flat()];
  }
}

/** Avatar juragan (pemain): berdiri di halaman depan kost; ketuk untuk membuka profil juragan. */
export function juraganWalker(g: Pick<GameState, 'player'>): Walker {
  return {
    id: 'juragan', from: JURAGAN_SPOT, to: JURAGAN_SPOT, dur: 100, delay: 0, shirt: '#2a9d8f', idle: true, face: 1,
    who: { id: 'juragan', name: `${g.player.name} (kamu)`, female: g.player.gender === 'ibu', hijab: false, mood: 'ok', role: 'juragan' },
  };
}

/** Jam kerja tiap peran di halaman kost (jam permainan). */
export const STAFF_HOURS = {
  kebersihan: [[6, 10], [14, 17]] as [number, number][],
  satpam: [[0, 24]] as [number, number][],
  pengelola: [[8, 18]] as [number, number][],
  tukang: [[7, 17]] as [number, number][],
};

/**
 * Karyawan yang benar-benar terlihat bekerja: tukang kebersihan menyapu halaman pagi dan sore, satpam berjaga di pos
 * sepanjang hari, pengelola mendata di halaman, dan tukang memalu saat ada proyek (atau bila kost mempekerjakan tukang).
 */
export function staffWalkers(g: Pick<GameState, 'staff' | 'projects'>): Walker[] {
  const out: Walker[] = [];
  const who = (id: string, name: string): NonNullable<Walker['who']> => ({ id, name, female: hashStr(id) % 2 === 0, hijab: false, mood: 'ok', role: 'staff' });
  for (const s of g.staff) {
    const id = `staff_${s.role}`;
    if (s.role === 'kebersihan') {
      out.push({ id, from: STAFF_SPOTS.sapu[0], to: STAFF_SPOTS.sapu[1], dur: 7, delay: 0, shirt: '#e8794f', kind: 'cleaner', hours: STAFF_HOURS.kebersihan, who: who(s.id, s.name) });
    } else if (s.role === 'satpam') {
      out.push({ id, from: STAFF_SPOTS.satpam, to: STAFF_SPOTS.satpam, dur: 100, delay: 0, shirt: '#34495e', kind: 'guard', idle: true, face: -1, hours: STAFF_HOURS.satpam, who: who(s.id, s.name) });
    } else if (s.role === 'pengelola') {
      out.push({ id, from: STAFF_SPOTS.pengelola, to: STAFF_SPOTS.pengelola, dur: 100, delay: 0, shirt: '#3b6ea5', kind: 'manager', idle: true, face: -1, hours: STAFF_HOURS.pengelola, who: who(s.id, s.name) });
    }
  }
  const tukang = g.staff.find((s) => s.role === 'tukang');
  if (tukang || g.projects.length > 0) {
    out.push({ id: 'staff_tukang', from: STAFF_SPOTS.tukang, to: STAFF_SPOTS.tukang, dur: 100, delay: 0, shirt: '#f2994a', kind: 'builder', idle: true, face: -1, hours: STAFF_HOURS.tukang, ...(tukang ? { who: who(tukang.id, tukang.name) } : {}) });
  }
  return out;
}
