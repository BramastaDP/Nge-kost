import type { OccupationId } from '../engine/types';
import { BUILDINGS, KOST_SPOT, type WorldBuilding } from './world';

export interface NeighborEffect {
  occupation: OccupationId;
  /** Tambahan maksimum peluang calon dengan pekerjaan ini bila kost tepat di sebelah bangunan (0,12 = +12%). */
  max: number;
  /** Jarak (petak) sampai pengaruh habis. */
  radius: number;
}

/** Bangunan di sekitar memengaruhi jenis calon penghuni yang datang: stasiun menarik karyawan, kampus menarik mahasiswa, dst. */
export const NEIGHBOR_EFFECTS: Partial<Record<WorldBuilding['type'], NeighborEffect[]>> = {
  mrt: [{ occupation: 'karyawan', max: 0.12, radius: 22 }, { occupation: 'perawat', max: 0.06, radius: 22 }],
  mall: [{ occupation: 'freelancer', max: 0.08, radius: 22 }, { occupation: 'karyawan', max: 0.03, radius: 22 }],
  campus: [{ occupation: 'mahasiswa', max: 0.15, radius: 26 }],
  tower: [{ occupation: 'karyawan', max: 0.02, radius: 30 }],
  school: [{ occupation: 'guru_honorer', max: 0.1, radius: 16 }],
  halte: [{ occupation: 'pekerja_pabrik', max: 0.05, radius: 18 }, { occupation: 'ojol', max: 0.04, radius: 18 }],
};

/** Batas pengali total per pekerjaan supaya keseimbangan permainan tidak bergeser jauh. */
export const NEIGHBOR_CAP = 1.18;

const kostCenter = { x: KOST_SPOT.x + 1.5, y: KOST_SPOT.y + KOST_SPOT.d / 2 };

/** Seberapa kuat (0..1) sebuah bangunan memengaruhi kost, menurut jaraknya. */
export function influence(b: Pick<WorldBuilding, 'x' | 'y' | 'w' | 'd'>, radius: number): number {
  const d = Math.hypot(b.x + b.w / 2 - kostCenter.x, b.y + b.d / 2 - kostCenter.y);
  return Math.max(0, 1 - d / radius);
}

/** Pengaruh satu bangunan ke kost: daftar pekerjaan dan persentase tambahan (dibulatkan). */
export function effectsOf(b: WorldBuilding): { occupation: OccupationId; pct: number }[] {
  return (NEIGHBOR_EFFECTS[b.type] ?? [])
    .map((e) => ({ occupation: e.occupation, pct: Math.round(e.max * influence(b, e.radius) * 100) }))
    .filter((e) => e.pct >= 1);
}

let cache: Partial<Record<OccupationId, number>> | null = null;
/** Pengali peluang tiap pekerjaan dari seluruh bangunan di sekitar kost (tetap sepanjang permainan). */
export function neighborhoodMults(): Partial<Record<OccupationId, number>> {
  if (cache) return cache;
  const out: Partial<Record<OccupationId, number>> = {};
  for (const b of BUILDINGS) {
    for (const e of NEIGHBOR_EFFECTS[b.type] ?? []) out[e.occupation] = (out[e.occupation] ?? 1) * (1 + e.max * influence(b, e.radius));
  }
  for (const k of Object.keys(out) as OccupationId[]) out[k] = Math.min(NEIGHBOR_CAP, Math.round(out[k]! * 1000) / 1000);
  cache = out;
  return out;
}
