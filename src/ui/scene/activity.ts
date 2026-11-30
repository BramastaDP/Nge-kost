import type { DaySlot, HabitId, SlotStatus, Tenant } from '../../engine/types';
import { slotStatus } from '../../data/personality';

export type Activity = 'tidur' | 'sakit' | 'hp' | 'masak' | 'kerja' | 'gitar' | 'musik' | 'belajar' | 'tamu';

export interface Visual {
  status: SlotStatus;
  activity: Activity | null;
}

/** Jam (0-24) → bagian hari: 0 pagi 05-11, 1 siang 11-15, 2 sore 15-19, 3 malam 19-05. */
export function hourToSlot(h: number): DaySlot {
  if (h >= 5 && h < 11) return 0;
  if (h >= 11 && h < 15) return 1;
  if (h >= 15 && h < 19) return 2;
  return 3;
}

/** Fase hari 0..1 → jam; hari (dan tanggal) berganti tepat pukul 00.00. */
export function phaseToHour(phase: number): number {
  return (phase * 24) % 24;
}

export function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

const HABIT_ACTIVITY: Partial<Record<HabitId, Activity>> = {
  main_gitar_malam: 'gitar',
  musik_keras: 'musik',
  masak_di_kamar: 'masak',
  kerja_online: 'kerja',
  bawa_tamu: 'tamu',
};

/**
 * Apa yang sedang dilakukan penghuni pada jam tertentu.
 * Murni dan deterministik (tanpa RNG) supaya tampilan tidak mengubah simulasi.
 */
export function tenantVisual(t: Tenant, weekend: boolean, hour: number, dayKey: number): Visual {
  const slot = hourToSlot(hour);
  if (t.sickUntil) return { status: 'home', activity: 'sakit' };

  let status = slotStatus(t.schedule, weekend, slot);
  if (status === 'out') return { status, activity: null };
  if (status === 'sleep') return { status, activity: 'tidur' };

  const pick = hashStr(t.id) + dayKey * 7 + slot * 13;
  const night = slot === 3;
  const lateNight = hour >= 23 || hour < 5;
  const noisyHabit = t.habits.some((h) => h === 'main_gitar_malam' || h === 'musik_keras');
  if (night && lateNight && !t.traits.includes('nokturnal') && !noisyHabit) {
    status = 'sleep';
    return { status, activity: 'tidur' };
  }

  // Kebiasaan lebih diutamakan pada bagian hari yang cocok.
  const fits = (h: HabitId): boolean => {
    if (h === 'main_gitar_malam' || h === 'musik_keras') return night;
    if (h === 'masak_di_kamar') return slot === 0 || slot === 2;
    if (h === 'kerja_online') return slot === 1 || slot === 3 || t.schedule === 'wfh';
    return slot === 2 || slot === 3;
  };
  const habits = t.habits.filter((h) => HABIT_ACTIVITY[h] && fits(h));
  if (habits.length && (pick % 3 !== 0 || (night && noisyHabit))) {
    return { status, activity: HABIT_ACTIVITY[habits[pick % habits.length]!]! };
  }
  const generic: Activity[] = t.occupation === 'mahasiswa' && slot !== 0 ? ['hp', 'belajar', 'hp'] : ['hp', 'hp', 'masak'];
  return { status, activity: generic[pick % generic.length]! };
}
