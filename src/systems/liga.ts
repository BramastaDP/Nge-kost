import { book, pushMessage, type Ctx } from '../engine/helpers';
import type { GameState, LigaRival, LigaState } from '../engine/types';
import { addDiamonds } from './diamonds';
import { addJournal } from './journal';
import { netWorth } from './invest';
import { addXp } from './progress';
import type { System } from './types';

export const LIGA_DAYS = 90;
const RIVAL_NAMES = ['Pak Hartono', 'Bu Melati', 'Koh Aming', 'Mbak Sari', 'Pak Darto', 'Bu Ratna'];
const roundK = (n: number): number => Math.round(n / 1000) * 1000;

function hash(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** Juragan pesaing untuk satu musim: pertumbuhan akhir ditentukan deterministik dari seed dan nomor musim (tanpa ctx.rng). */
export function ligaRivals(seed: string, season: number): LigaRival[] {
  return RIVAL_NAMES.map((name, i) => {
    const u = (hash(`${seed}|liga|${season}|${i}`) % 10_000) / 10_000;
    return { name, finalGain: Math.round((-0.04 + u * 0.34) * 1000) / 1000 };
  });
}

export const ligaGain = (state: GameState, liga: LigaState): number => (netWorth(state) - liga.startNW) / Math.max(1_000_000, liga.startNW);

/** Pertumbuhan juragan pesaing pada hari ini (naik bertahap sepanjang musim, dengan sedikit gelombang). */
export function rivalGainNow(seed: string, liga: LigaState, r: LigaRival, i: number, day: number): number {
  const t = Math.min(1, Math.max(0, (day - liga.startDay) / LIGA_DAYS));
  const wobble = (((hash(`${seed}|w|${liga.season}|${i}|${Math.floor(t * 9)}`) % 1000) / 1000) - 0.5) * 0.02;
  return r.finalGain * Math.pow(t, 0.9) + wobble * t;
}

export interface LigaRow { name: string; gain: number; player: boolean }

/** Papan peringkat liga saat ini, dari pertumbuhan terbesar. */
export function ligaStanding(state: GameState): LigaRow[] {
  const liga = state.liga;
  if (!liga) return [];
  const rows: LigaRow[] = liga.rivals.map((r, i) => ({ name: r.name, gain: rivalGainNow(state.meta.seed, liga, r, i, state.clock.elapsedDays), player: false }));
  rows.push({ name: state.player.name, gain: ligaGain(state, liga), player: true });
  return rows.sort((a, b) => b.gain - a.gain);
}

/** Hadiah musim menurut peringkat (skala mengikuti kekayaan saat musim dimulai, agar berarti bagi pemain kecil maupun besar). */
export function ligaReward(startNW: number, rank: number): { cash: number; diamonds: number; xp: number } {
  const base = Math.max(500_000, Math.min(500_000_000, startNW * 0.01));
  if (rank === 1) return { cash: roundK(base * 3), diamonds: 0.5, xp: 120 };
  if (rank === 2) return { cash: roundK(base * 2), diamonds: 0.3, xp: 80 };
  if (rank === 3) return { cash: roundK(base), diamonds: 0.2, xp: 50 };
  return { cash: 0, diamonds: 0, xp: 15 };
}

function startSeason(state: GameState, season: number, history: LigaState['history']): void {
  state.liga = { season, startDay: state.clock.elapsedDays, startNW: Math.max(0, Math.round(netWorth(state))), rivals: ligaRivals(state.meta.seed, season), history };
}

function settle(state: GameState, ctx: Ctx, liga: LigaState): void {
  const rows = ligaStanding(state);
  const rank = rows.findIndex((r) => r.player) + 1;
  const gain = ligaGain(state, liga);
  const rw = ligaReward(liga.startNW, rank);
  if (rw.cash > 0) book(state, { kind: 'income', category: 'lainnya', amount: rw.cash, note: `liga_musim_${liga.season}` });
  if (rw.diamonds > 0) addDiamonds(state, rw.diamonds);
  addXp(state, ctx, rw.xp);
  const history = [...liga.history, { season: liga.season, rank, gain: Math.round(gain * 1000) / 1000, reward: rw.cash }].slice(-12);
  pushMessage(state, ctx, { from: 'Liga Juragan', kind: 'info', textKey: rank <= 3 ? 'msg.liga.podium' : 'msg.liga.biasa', params: { season: liga.season, rank, cash: rw.cash } });
  addJournal(state, { kind: 'prestasi', textKey: 'journal.liga', params: { season: liga.season, rank } });
  startSeason(state, liga.season + 1, history);
}

export const ligaSystem: System = {
  id: 'liga',
  onDay(state, ctx) {
    if (state.clock.elapsedDays < 1) return;
    if (!state.liga) { startSeason(state, 1, []); return; }
    if (state.clock.elapsedDays - state.liga.startDay >= LIGA_DAYS) settle(state, ctx, state.liga);
  },
};
