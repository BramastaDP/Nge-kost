import type { StaffRole } from '../engine/types';

export interface RoleDef {
  id: StaffRole;
  icon: string;
  /** Gaji dasar per bulan (Rupiah, sebelum inflasi dan kecakapan). Paruh waktu/harian: kost kecil tak menggaji penuh. */
  wage: number;
}

export const ROLES: RoleDef[] = [
  { id: 'kebersihan', icon: '🧹', wage: 500_000 },
  { id: 'tukang', icon: '🔧', wage: 550_000 },
  { id: 'satpam', icon: '🛡️', wage: 700_000 },
  { id: 'pengelola', icon: '🗂️', wage: 800_000 },
];

export const ROLE_BY_ID = Object.fromEntries(ROLES.map((r) => [r.id, r])) as Record<StaffRole, RoleDef>;

/** Gaji pasar untuk peran dan kecakapan tertentu. */
export const marketWage = (role: StaffRole, skill: number, inflation: number): number =>
  Math.round((ROLE_BY_ID[role].wage * (0.8 + 0.35 * skill) * inflation) / 50_000) * 50_000;
