import type { LegacyGrade, LegacyPerkId } from '../engine/types';

export interface LegacyPerkDef {
  id: LegacyPerkId;
  unlockKey: string;
}

export const LEGACY_PERKS: LegacyPerkDef[] = [
  { id: 'nama_harum', unlockKey: 'perkunlock.nama_harum' },
  { id: 'modal_warisan', unlockKey: 'perkunlock.modal_warisan' },
  { id: 'kredit_keluarga', unlockKey: 'perkunlock.kredit_keluarga' },
  { id: 'langganan_tukang', unlockKey: 'perkunlock.langganan_tukang' },
];

export const RETIRE_MIN_DAYS = 365;
export const RETIRE_MIN_LEVEL = 6;

export const LEGACY_GRADES: { minScore: number; grade: LegacyGrade }[] = [
  { minScore: 800, grade: 'legenda' },
  { minScore: 550, grade: 'panutan' },
  { minScore: 300, grade: 'terpercaya' },
  { minScore: 0, grade: 'perintis' },
];

export function gradeForScore(score: number): LegacyGrade {
  return (LEGACY_GRADES.find((g) => score >= g.minScore) ?? LEGACY_GRADES[LEGACY_GRADES.length - 1]!).grade;
}
