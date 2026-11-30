import { SAVE_VERSION } from '../engine/newGame';
import type { GameState } from '../engine/types';
import { v1to2, v2to3, v3to4, v4to5, v5to6, v6to7, v7to8, v8to9, v9to10, v10to11, v11to12, v12to13, v13to14, v14to15 } from './migrations';

export interface SaveFile {
  version: number;
  savedAt: string;
  label: string;
  state: GameState;
}

export interface SlotMeta {
  slot: string;
  savedAt: string;
  label: string;
  date: string; // tanggal dalam game
  kostName: string;
}

export interface StorageLike {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

/** Migrasi: kunci = versi asal, hasilnya versi+1. Tambahkan di sini saat format berubah. */
export type Migration = (raw: Record<string, unknown>) => Record<string, unknown>;
export const MIGRATIONS: Record<number, Migration> = {
  1: v1to2, 2: v2to3, 3: v3to4, 4: v4to5, 5: v5to6, 6: v6to7, 7: v7to8, 8: v8to9, 9: v9to10, 10: v10to11, 11: v11to12, 12: v12to13, 13: v13to14, 14: v14to15,
};

export const SLOTS = ['auto', '1', '2', '3', '4', '5'] as const;

export function migrate(
  file: { version: number; state: unknown } & Record<string, unknown>,
  migrations: Record<number, Migration> = MIGRATIONS,
  target: number = SAVE_VERSION,
): SaveFile {
  if (file.version > target) throw new Error('Save berasal dari versi game yang lebih baru');
  let state = file.state as Record<string, unknown>;
  for (let v = file.version; v < target; v++) {
    const step = migrations[v];
    if (!step) throw new Error(`Migrasi v${v} → v${v + 1} tidak ada`);
    state = step(state);
  }
  // Perbaikan data: kejadian menunggu versi lama menyimpan penghuni sebagai `tenantId` (seharusnya `subjectId`).
  const pend = (state.events as { pending?: Record<string, unknown>[] } | undefined)?.pending;
  if (Array.isArray(pend)) {
    state = { ...state, events: { ...(state.events as object), pending: pend.map((p) => {
      if (p.subjectId === undefined && typeof p.tenantId === 'string') {
        const { tenantId, ...rest } = p;
        return { ...rest, subjectId: tenantId };
      }
      return p;
    }) } };
  }
  // Mode Tantangan sudah dihapus: save lama dengan mode itu dimainkan sebagai mode bebas, kolom skenarionya dibuang.
  {
    const { challenge: _drop, ...rest } = state as Record<string, unknown>;
    const meta = rest.meta as { mode?: string } | undefined;
    state = meta?.mode === 'tantangan' ? { ...rest, meta: { ...meta, mode: 'bebas' } } : rest;
  }
  return { ...(file as unknown as SaveFile), version: target, state: { ...state, version: target } as unknown as GameState };
}

export function parseSave(text: string): SaveFile {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('File save bukan JSON yang valid');
  }
  const f = raw as { version?: unknown; state?: { clock?: unknown } };
  if (!f || typeof f.version !== 'number' || !f.state || typeof f.state !== 'object' || !f.state.clock) {
    throw new Error('Format file save tidak dikenali');
  }
  return migrate(f as { version: number; state: unknown });
}

export class SaveManager {
  constructor(private readonly storage: StorageLike, private readonly prefix = 'nge-kost') {}

  private key(slot: string): string {
    return `${this.prefix}:slot:${slot}`;
  }

  save(slot: string, state: GameState, label = ''): void {
    const file: SaveFile = { version: SAVE_VERSION, savedAt: new Date().toISOString(), label, state };
    this.storage.setItem(this.key(slot), JSON.stringify(file));
  }

  load(slot: string): GameState | null {
    const text = this.storage.getItem(this.key(slot));
    if (!text) return null;
    return parseSave(text).state;
  }

  delete(slot: string): void {
    this.storage.removeItem(this.key(slot));
  }

  list(): SlotMeta[] {
    const out: SlotMeta[] = [];
    for (const slot of SLOTS) {
      const text = this.storage.getItem(this.key(slot));
      if (!text) continue;
      try {
        const f = parseSave(text);
        const d = f.state.clock.date;
        out.push({
          slot,
          savedAt: f.savedAt,
          label: f.label,
          date: `${d.y}-${String(d.m).padStart(2, '0')}-${String(d.d).padStart(2, '0')}`,
          kostName: f.state.properties[0]?.name ?? '',
        });
      } catch {
        /* slot rusak: lewati */
      }
    }
    return out;
  }

  exportJson(state: GameState, label = ''): string {
    const file: SaveFile = { version: SAVE_VERSION, savedAt: new Date().toISOString(), label, state };
    return JSON.stringify(file, null, 1);
  }

  importJson(text: string): GameState {
    return parseSave(text).state;
  }
}
