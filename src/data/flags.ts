/**
 * Bendera dunia yang berpengaruh ke sistem. Dipasang lewat efek `{ t: 'flag', key, days }`.
 * Bendera bebas (hanya untuk menahan/memicu kejadian lanjutan) harus diawali `x_`.
 */
export interface FlagEffect {
  prospectMult?: number;
  electricityMult?: number;
  waterMult?: number;
  /** Perubahan kepuasan semua penghuni per hari. */
  satPerDay?: number;
  stressPerDay?: number;
  /** Perubahan kebersihan semua kamar per hari. */
  cleanPerDay?: number;
}

export const FLAGS: Record<string, FlagEffect> = {
  banjir: { prospectMult: 0.3, cleanPerDay: -1.5, stressPerDay: 0.8 },
  mati_listrik: { satPerDay: -1.5, stressPerDay: 0.8 },
  air_krisis: { waterMult: 1.8, satPerDay: -0.8 },
  polusi: { stressPerDay: 0.6 },
  viral: { prospectMult: 2.5 },
  promo: { prospectMult: 1.5 },
  hoax_kost: { prospectMult: 0.5 },
  saingan_diskon: { prospectMult: 0.75 },
  listrik_naik: { electricityMult: 1.12 },
  kost_akrab: { satPerDay: 0.25 },
  kost_tegang: { satPerDay: -0.25, stressPerDay: 0.3 },
};

export const isValidFlag = (k: string): boolean => k in FLAGS || k.startsWith('x_');
