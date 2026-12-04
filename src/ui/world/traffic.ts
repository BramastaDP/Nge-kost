import { TRAFFIC, type Route, type VehicleKind } from '../../data/world';
import { hashStr } from '../scene/activity';
import { crowdAt } from './crowd';

/** Siklus lampu lalu lintas (detik): fase A (jalan mendatar, mis. Sudirman) lalu fase B (jalan tegak). */
export const SIGNAL_CYCLE = 26;
export type Lamp = 'green' | 'yellow' | 'red';

export function signalAt(tSec: number): { a: Lamp; b: Lamp } {
  const t = ((tSec % SIGNAL_CYCLE) + SIGNAL_CYCLE) % SIGNAL_CYCLE;
  const a: Lamp = t < 10 ? 'green' : t < 12 ? 'yellow' : 'red';
  const b: Lamp = t >= 13 && t < 23 ? 'green' : t >= 23 && t < 25 ? 'yellow' : 'red';
  return { a, b };
}

/** Rentang jalan yang berpotongan dengan tiap sumbu (petak): jalan tegak untuk lajur mendatar, dan sebaliknya. */
export const CROSSINGS: Record<'x' | 'y', [number, number][]> = {
  x: [[9, 10], [20, 22], [30, 31], [42, 44]],
  y: [[5, 6], [14, 17], [24, 25], [35, 36]],
};

/** Panjang tubuh kendaraan (petak) menurut jenisnya. */
export const LENGTH: Record<VehicleKind, number> = { sedan: 0.82, mpv: 0.86, angkot: 0.92, motor: 0.42, bajaj: 0.6, bus: 1.5 };

/** Posisi berhenti bus di halte (koordinat x di lajur busway). */
export const BUS_STOPS = [15.5, 25.5, 46.5];

const ACC = 1.3, DEC = 2.6, DWELL = 3.2;

export interface SimVehicle {
  route: Route;
  dir: 1 | -1;
  len: number;
  vmax: number;
  /** Posisi pusat sepanjang sumbu (petak) dan kecepatan (petak/detik). */
  p: number;
  v: number;
  active: boolean;
  /** Ambang keramaian agar kendaraan ini ikut berjalan (kendaraan "cadangan" hanya di jam sibuk). */
  threshold: number;
  braking: boolean;
  dwellUntil: number;
  served: Set<number>;
}

export interface SimContext {
  /** Waktu dinding dalam detik. */
  t: number;
  /** Keramaian kota 0..1 menurut jam. */
  crowd: number;
  /** Pengali kecepatan (banjir/hujan lebat memperlambat). */
  slow: number;
  /** Car Free Day aktif: kendaraan pribadi di Jl. Sudirman (lajur 14 & 16) berhenti melintas; busway tetap beroperasi. */
  cfd?: boolean;
}

export class TrafficSim {
  vehicles: SimVehicle[];

  constructor(routes: Route[] = TRAFFIC) {
    this.vehicles = routes.map((r, i) => {
      const dir: 1 | -1 = r.reverse ? -1 : 1;
      const span = r.to - r.from;
      const vmax = span / r.dur;
      const len = LENGTH[r.kind];
      // posisi awal tersebar sesuai delay lama supaya tidak menumpuk
      const phase = (((-r.delay) / r.dur) % 1 + 1) % 1;
      const p = dir === 1 ? r.from + span * phase : r.to - span * phase;
      return { route: r, dir, len, vmax, p, v: vmax * 0.6, active: true, threshold: (hashStr(r.id) % 100) / 130 * (i % 3 === 0 ? 0 : 1), braking: false, dwellUntil: 0, served: new Set() };
    });
    // pisahkan yang menumpuk di awal (satu lajur, searah)
    for (const v of this.vehicles) for (let k = 0; k < 6; k++) {
      const clash = this.vehicles.find((o) => o !== v && this.sameLane(o, v) && Math.abs(o.p - v.p) < (o.len + v.len) / 2 + 0.6);
      if (!clash) break;
      v.p -= v.dir * 2.2;
      this.wrap(v);
    }
  }

  private sameLane(a: SimVehicle, b: SimVehicle): boolean {
    return a.route.axis === b.route.axis && Math.abs(a.route.lane - b.route.lane) < 0.45 && a.dir === b.dir;
  }

  private wrap(v: SimVehicle): void {
    const { from, to } = v.route;
    let respawned = false;
    if (v.dir === 1 && v.p > to + v.len) { v.p = from - v.len; respawned = true; }
    else if (v.dir === -1 && v.p < from - v.len) { v.p = to + v.len; respawned = true; }
    if (!respawned) return;
    v.served.clear();
    // muncul di luar peta tanpa menimpa kendaraan lain yang sedang berada di dekat titik awal
    for (let k = 0; k < 12; k++) {
      const clash = this.vehicles.some((o) => o !== v && o.active && this.sameLane(o, v) && Math.abs(o.p - v.p) < (o.len + v.len) / 2 + 0.35);
      if (!clash) break;
      v.p -= v.dir * 0.6;
    }
  }

  /** Jarak (petak) dari bagian depan kendaraan ke garis `line` searah gerak; negatif bila sudah melewatinya. */
  private distTo(v: SimVehicle, line: number): number {
    return (line - (v.p + (v.dir * v.len) / 2)) * v.dir;
  }

  step(dt: number, ctx: SimContext): void {
    const sig = signalAt(ctx.t);
    for (const v of this.vehicles) {
      const blockedByCfd = !!ctx.cfd && v.route.axis === 'x' && v.route.kind !== 'bus' && (Math.abs(v.route.lane - 14.5) < 0.7 || Math.abs(v.route.lane - 16.5) < 0.7);
      const shouldRun = !blockedByCfd && ctx.crowd >= v.threshold;
      if (!shouldRun && v.active) {
        // berhenti di luar layar: hanya dinonaktifkan setelah keluar dari peta
        if (v.p < v.route.from - 0.5 || v.p > v.route.to + 0.5) v.active = false;
      } else if (shouldRun && !v.active) {
        const start = v.dir === 1 ? v.route.from - v.len : v.route.to + v.len;
        const blocked = this.vehicles.some((o) => o !== v && o.active && this.sameLane(o, v) && Math.abs(o.p - start) < (o.len + v.len) / 2 + 0.8);
        if (!blocked) { v.active = true; v.p = start; v.v = v.vmax * 0.5; v.served.clear(); }
      }
      if (!v.active) continue;

      let target = v.vmax * ctx.slow;
      v.braking = false;
      // 1) kendaraan di depan (satu lajur, searah)
      for (const o of this.vehicles) {
        if (o === v || !o.active || !this.sameLane(o, v)) continue;
        const gap = (o.p - v.p) * v.dir - (o.len + v.len) / 2;
        if (gap < -0.05) continue; // di belakang kita
        const safe = 0.16 + v.v * 0.7;
        if (gap < safe) target = Math.min(target, gap <= 0.05 ? 0 : Math.max(0, o.v * 0.95 * Math.min(1, gap / safe)));
      }
      // 2) lampu lalu lintas
      const lamp = v.route.axis === 'x' ? sig.a : sig.b;
      for (const [a, b] of CROSSINGS[v.route.axis]) {
        const line = v.dir === 1 ? a - 0.12 : b + 0.12;
        const d = this.distTo(v, line);
        const entered = d < -0.02 && d > -(b - a) - v.len;
        if (entered || lamp === 'green' || d < -0.02) continue;
        const stopDist = (v.v * v.v) / (2 * DEC);
        if (lamp === 'yellow' && d < stopDist) continue; // terlanjur terlalu dekat untuk berhenti
        if (d < stopDist + 0.7) target = Math.min(target, Math.sqrt(Math.max(0, 2 * DEC * Math.max(0, d - 0.02))));
      }
      // 3) bus berhenti di halte
      if (v.route.kind === 'bus') {
        if (ctx.t < v.dwellUntil) target = 0;
        BUS_STOPS.forEach((stop, i) => {
          if (v.served.has(i)) return;
          const d = (stop - v.p) * v.dir;
          if (d > -0.05 && d < (v.v * v.v) / (2 * DEC) + 0.6) target = Math.min(target, Math.sqrt(Math.max(0, 2 * DEC * Math.max(0, d))));
          if (Math.abs(d) < 0.22) { v.served.add(i); v.dwellUntil = ctx.t + DWELL; }
        });
      }
      const dv = target - v.v;
      v.braking = dv < -0.05;
      v.v = Math.max(0, v.v + Math.max(-DEC * dt, Math.min(ACC * dt, dv)));
      v.p += v.dir * v.v * dt;
      this.wrap(v);
    }
  }

  /** Koordinat petak (x,y) pusat kendaraan. */
  pos(v: SimVehicle): { x: number; y: number } {
    return v.route.axis === 'x' ? { x: v.p, y: v.route.lane } : { x: v.route.lane, y: v.p };
  }
}

/** Keramaian lalu lintas yang dipakai simulasi pada jam tertentu. */
export const trafficCrowd = (hour: number, weekend: boolean): number => crowdAt(hour, weekend);
