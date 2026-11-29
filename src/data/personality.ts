import type { HabitId, ScheduleId, SlotStatus, TraitId } from '../engine/types';

export interface TraitData {
  weight: number;
  conflicts: TraitId[];
}

export const TRAITS: Record<TraitId, TraitData> = {
  rapi: { weight: 14, conflicts: ['jorok'] },
  jorok: { weight: 10, conflicts: ['rapi'] },
  pendiam: { weight: 14, conflicts: ['ramah', 'tukang_ghibah'] },
  ramah: { weight: 16, conflicts: ['pendiam'] },
  tukang_ghibah: { weight: 8, conflicts: ['pendiam'] },
  hemat: { weight: 12, conflicts: ['boros'] },
  boros: { weight: 10, conflicts: ['hemat'] },
  pemarah: { weight: 8, conflicts: ['ramah'] },
  religius: { weight: 12, conflicts: [] },
  nokturnal: { weight: 9, conflicts: [] },
};

/** Pekerjaan yang masuk akal untuk sifat nokturnal. */
export const NOCTURNAL_OCCUPATIONS = ['mahasiswa', 'freelancer'] as const;

export interface HabitData {
  /** Tersembunyi sampai ketahuan (tetangga lapor, CCTV, dll). */
  hidden: boolean;
  /** Kebisingan malam (0-100) saat penghuni ada di kamar dan terjaga. */
  noise: number;
  /** Tambahan listrik kWh/hari. */
  kwh: number;
  /** Kotor-nya kamar per hari. */
  mess: number;
}

export const HABITS: Record<HabitId, HabitData> = {
  bangun_siang: { hidden: false, noise: 0, kwh: 0, mess: 0 },
  masak_di_kamar: { hidden: false, noise: 0, kwh: 1.0, mess: 0.25 },
  bawa_tamu: { hidden: false, noise: 20, kwh: 0.2, mess: 0.1 },
  kucing_diam_diam: { hidden: true, noise: 8, kwh: 0, mess: 0.3 },
  merokok: { hidden: true, noise: 0, kwh: 0, mess: 0.15 },
  main_gitar_malam: { hidden: false, noise: 35, kwh: 0, mess: 0 },
  kerja_online: { hidden: false, noise: 0, kwh: 0.9, mess: 0 },
  musik_keras: { hidden: false, noise: 40, kwh: 0.3, mess: 0 },
};

const H: SlotStatus = 'home';
const O: SlotStatus = 'out';
const S: SlotStatus = 'sleep';

export interface ScheduleData {
  weekday: [SlotStatus, SlotStatus, SlotStatus, SlotStatus];
  weekend: [SlotStatus, SlotStatus, SlotStatus, SlotStatus];
}

/** Pagi / siang / sore / malam. */
export const SCHEDULES: Record<ScheduleId, ScheduleData> = {
  kuliah_pagi: { weekday: [O, O, H, H], weekend: [H, H, H, H] },
  kuliah_siang: { weekday: [H, O, O, H], weekend: [H, H, H, H] },
  kantor: { weekday: [O, O, O, H], weekend: [H, H, H, H] },
  shift_pagi: { weekday: [O, O, H, H], weekend: [H, H, H, H] },
  shift_malam: { weekday: [S, S, H, O], weekend: [S, S, H, O] },
  ojol: { weekday: [O, O, H, O], weekend: [O, O, H, O] },
  wfh: { weekday: [H, H, H, H], weekend: [H, H, H, H] },
  guru: { weekday: [O, O, H, H], weekend: [H, H, H, H] },
  nokturnal: { weekday: [S, S, H, H], weekend: [S, S, H, H] },
};

export function slotStatus(schedule: ScheduleId, isWeekend: boolean, slot: 0 | 1 | 2 | 3): SlotStatus {
  const d = SCHEDULES[schedule];
  return (isWeekend ? d.weekend : d.weekday)[slot];
}
