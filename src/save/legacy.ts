import type { GameState, LegacyPerkId, LegacyRecord } from '../engine/types';
import type { StorageLike } from './index';

export interface LegacyArchive {
  generations: number;
  bestScore: number;
  unlockedPerks: LegacyPerkId[];
  history: LegacyRecord[];
}

const emptyArchive = (): LegacyArchive => ({
  generations: 0,
  bestScore: 0,
  unlockedPerks: [],
  history: [],
});

export function computeUnlockedPerks(rec: LegacyRecord, state?: GameState): LegacyPerkId[] {
  const perks: LegacyPerkId[] = [];
  if (rec.reputation >= 65) perks.push('nama_harum');
  if (rec.netWorth >= 50_000_000) perks.push('modal_warisan');
  if ((state?.credit ?? 0) >= 65 || rec.score >= 550) perks.push('kredit_keluarga');
  if (rec.achievements >= 4) perks.push('langganan_tukang');
  return perks;
}

export class LegacyStore {
  constructor(private readonly storage: StorageLike, private readonly prefix = 'nge-kost') {}

  private key(): string {
    return `${this.prefix}:legacy`;
  }

  load(): LegacyArchive {
    const raw = this.storage.getItem(this.key());
    if (!raw) return emptyArchive();
    try {
      const parsed = JSON.parse(raw) as Partial<LegacyArchive>;
      return {
        generations: Number(parsed.generations ?? 0),
        bestScore: Number(parsed.bestScore ?? 0),
        unlockedPerks: Array.isArray(parsed.unlockedPerks) ? parsed.unlockedPerks : [],
        history: Array.isArray(parsed.history) ? parsed.history : [],
      };
    } catch {
      return emptyArchive();
    }
  }

  record(rec: LegacyRecord, state?: GameState): LegacyArchive {
    const prev = this.load();
    const unlocked = new Set<LegacyPerkId>(prev.unlockedPerks);
    for (const p of computeUnlockedPerks(rec, state)) unlocked.add(p);
    const history = [rec, ...prev.history].slice(0, 20);
    const next: LegacyArchive = {
      generations: prev.generations + 1,
      bestScore: Math.max(prev.bestScore, rec.score),
      unlockedPerks: [...unlocked],
      history,
    };
    this.storage.setItem(this.key(), JSON.stringify(next));
    return next;
  }

  clear(): void {
    this.storage.removeItem(this.key());
  }

  mergeRemote(remote: Partial<LegacyArchive>): LegacyArchive {
    const local = this.load();
    const perks = new Set<LegacyPerkId>(local.unlockedPerks);
    for (const p of remote.unlockedPerks ?? []) perks.add(p);

    const seen = new Set<string>();
    const combined: LegacyRecord[] = [];
    for (const rec of [...local.history, ...(remote.history ?? [])]) {
      const k = `${rec.generation}|${rec.kostName}|${rec.score}`;
      if (seen.has(k)) continue;
      seen.add(k);
      combined.push(rec);
    }
    combined.sort((a, b) => b.generation - a.generation);

    const merged: LegacyArchive = {
      generations: Math.max(local.generations, Number(remote.generations ?? 0)),
      bestScore: Math.max(local.bestScore, Number(remote.bestScore ?? 0)),
      unlockedPerks: [...perks],
      history: combined.slice(0, 20),
    };
    this.storage.setItem(this.key(), JSON.stringify(merged));
    return merged;
  }
}
