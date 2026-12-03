import { applyCommand, type Command } from './commands';
import { advanceHour } from './sim';
import { newGame } from './state';
import type { WarnetState } from './types';

export interface ReplayLog {
  seed: string;
  juragan: string;
  name: string;
  bonus: number;
  hours: number;
  entries: [number, Command][];
}

export const MAX_BONUS = 3_000_000;
export const MAX_HOURS = 24 * 400;
export const MAX_ENTRIES = 60_000;

/** Mengambil rekaman dari state; null bila tidak bisa diverifikasi. */
export function replayOf(s: WarnetState): ReplayLog | null {
  if (s.rp.broken || !s.rp.seed) return null;
  return { seed: s.rp.seed, juragan: s.juragan, name: s.name, bonus: s.rp.bonus, hours: s.rp.n, entries: s.rp.entries as [number, Command][] };
}

/** Memutar ulang permainan dari awal. Mengembalikan state akhir atau alasan gagal. */
export function runReplay(log: ReplayLog): { ok: true; state: WarnetState } | { ok: false; reason: string } {
  if (!log || typeof log.seed !== 'string' || !log.seed) return { ok: false, reason: 'rekaman tidak valid' };
  if (!Number.isInteger(log.hours) || log.hours < 0 || log.hours > MAX_HOURS) return { ok: false, reason: 'durasi tidak wajar' };
  if (!Array.isArray(log.entries) || log.entries.length > MAX_ENTRIES) return { ok: false, reason: 'terlalu banyak aksi' };
  if (!Number.isFinite(log.bonus) || log.bonus < 0 || log.bonus > MAX_BONUS) return { ok: false, reason: 'bonus tidak wajar' };
  const s = newGame({ seed: log.seed, juragan: log.juragan, name: log.name });
  s.cash += log.bonus; s.rp.bonus = log.bonus;
  let idx = 0;
  const applyDue = (hour: number): string | null => {
    while (idx < log.entries.length && log.entries[idx]![0] <= hour) {
      const [n, cmd] = log.entries[idx]!;
      if (n !== hour) return 'urutan aksi rusak';
      if (!cmd || typeof (cmd as { type?: unknown }).type !== 'string') return 'aksi tidak valid';
      const r = applyCommand(s, cmd);
      if (!r.ok) return `aksi ditolak mesin: ${(cmd as { type: string }).type}`;
      idx++;
    }
    return null;
  };
  for (let h = 0; h < log.hours; h++) {
    const bad = applyDue(h); if (bad) return { ok: false, reason: bad };
    advanceHour(s);
  }
  const bad = applyDue(log.hours); if (bad) return { ok: false, reason: bad };
  if (idx !== log.entries.length) return { ok: false, reason: 'aksi melewati batas waktu' };
  return { ok: true, state: s };
}

export interface ScoreClaim { score: number; day: number; stations: number; rating: number; name: string }

/** Memverifikasi klaim skor dengan memutar ulang rekaman. Skor = total cuan hasil replay. */
export function verifyClaim(log: ReplayLog, claim: Partial<ScoreClaim>): { ok: boolean; reason?: string; score?: number; day?: number; stations?: number; rating?: number } {
  const r = runReplay(log);
  if (!r.ok) return { ok: false, reason: r.reason };
  const s = r.state;
  const score = Math.round(s.stats.totalCuan);
  if (typeof claim.score === 'number' && Math.abs(claim.score - score) > Math.max(1000, score * 0.001)) return { ok: false, reason: 'skor tidak cocok dengan rekaman' };
  return { ok: true, score, day: s.day, stations: s.stations.length, rating: Math.round(s.rating * 100) / 100 };
}
