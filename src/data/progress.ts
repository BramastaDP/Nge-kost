/** XP minimum untuk mencapai tiap level (indeks 0 = level 1). */
export const LEVEL_XP = [0, 60, 150, 280, 450, 680, 950, 1300, 1700, 2200, 2800, 3500, 4300, 5200, 6200];
export const MAX_LEVEL = LEVEL_XP.length;

export const levelOf = (xp: number): number => {
  let lv = 1;
  for (let i = 0; i < LEVEL_XP.length; i++) if (xp >= LEVEL_XP[i]!) lv = i + 1;
  return lv;
};

/** Kemajuan menuju level berikutnya (0-1); 1 di level tertinggi. */
export function levelProgress(xp: number): { level: number; into: number; need: number; pct: number } {
  const level = levelOf(xp);
  if (level >= MAX_LEVEL) return { level, into: 0, need: 0, pct: 1 };
  const lo = LEVEL_XP[level - 1]!;
  const hi = LEVEL_XP[level]!;
  return { level, into: xp - lo, need: hi - lo, pct: (xp - lo) / (hi - lo) };
}

/** Fitur yang terkunci sampai level tertentu. */
export const GATES = { hias: 2, warung: 3, ekspansi: 1, investasi: 5, kawasan: 7, cabang: 8 } as const;
export type Feature = keyof typeof GATES;

/** XP per tindakan pemain yang berhasil. */
export const COMMAND_XP: Record<string, number> = {
  accept_prospect: 4, screen_prospect: 1, start_campaign: 3, buy_upgrade: 6, build_common: 10,
  host_gathering: 3, hire_staff: 5, raise_rent: 1, warn_tenant: 1, buy_lot: 8,
  build_on_lot: 15, upgrade_lot: 12, open_branch: 30, upgrade_branch: 12, build_warung: 12, upgrade_warung: 8, buy_decor: 4, set_facade: 2, set_sign: 2, upgrade_building: 25, set_room_theme: 2,
  add_room: 14, add_floor: 25, unlock_district: 40, acquire_landmark: 60, refill_supply: 1, train_staff: 5, pay_thr: 8,
};

/** Apakah fitur sudah terbuka untuk XP tertentu. */
export const gateOpen = (xp: number, feature: Feature): boolean => levelOf(xp) >= GATES[feature];
