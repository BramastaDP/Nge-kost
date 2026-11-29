import { FLAGS, type FlagEffect } from '../../data/flags';
import type { GameState } from '../types';
import { activeFlags } from './conditions';

/** Kali semua pengali bendera yang aktif untuk satu jenis pengaruh. */
export function flagMult(state: GameState, field: 'prospectMult' | 'electricityMult' | 'waterMult'): number {
  let m = 1;
  for (const k of activeFlags(state)) m *= FLAGS[k]?.[field] ?? 1;
  return m;
}

export function flagSum(state: GameState, field: keyof Pick<FlagEffect, 'satPerDay' | 'stressPerDay' | 'cleanPerDay'>): number {
  let v = 0;
  for (const k of activeFlags(state)) v += FLAGS[k]?.[field] ?? 0;
  return v;
}
