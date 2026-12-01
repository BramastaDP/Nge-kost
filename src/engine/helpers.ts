import { diffDays, periodOf, weekday, type GameDate } from './calendar';
import type { Rng } from './rng';
import type { GameState, LedgerEntry, Message, Room, Tenant } from './types';
import { MESSAGE_VARIANTS } from '../data/messageVariants';

/** Konteks tiap langkah simulasi. `out` mengumpulkan pesan baru. */
export interface Ctx {
  rng: Rng;
  out: Message[];
}

export interface CommandResult {
  ok: boolean;
  /** Kunci i18n untuk galat. */
  error?: string;
  /** Teks hasil untuk ditampilkan (mis. hasil pilihan kejadian). */
  text?: { key: string; params: Record<string, string | number> };
}
export const OK: CommandResult = { ok: true };
export const fail = (error: string): CommandResult => ({ ok: false, error });

export function nextId(state: GameState, prefix: string): string {
  return `${prefix}_${state.counters.nextId++}`;
}

export function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

export function allRooms(state: GameState): Room[] {
  return state.properties.flatMap((p) => p.rooms);
}

export function findRoom(state: GameState, id: string): Room | undefined {
  return allRooms(state).find((r) => r.id === id);
}

/** Penghuni yang masih tinggal (termasuk yang sudah pamit tapi belum pindah). */
export function livingTenants(state: GameState): Tenant[] {
  return Object.values(state.tenants).filter((t) => t.status !== 'pindah');
}

export function book(
  state: GameState,
  e: Omit<LedgerEntry, 'date' | 'period'> & { period?: string; capex?: boolean },
): void {
  const amount = Math.round(e.amount);
  if (amount === 0) return;
  if (e.capex && e.kind === 'expense') state.finance.capex = (state.finance.capex ?? 0) + amount;
  state.finance.ledger.push({
    date: { ...state.clock.date },
    period: e.period ?? periodOf(state.clock.date),
    kind: e.kind,
    category: e.category,
    amount,
    note: e.note,
  });
  state.finance.cash += e.kind === 'income' ? amount : -amount;
}

/** Pilih kunci varian acak: `base.N`. */
export function variantKey(rng: Rng, base: string): string {
  const n = MESSAGE_VARIANTS[base];
  return n ? `${base}.${rng.int(1, n)}` : base;
}

export const INBOX_LIMIT = 200;

/** Batasi kotak masuk: yang dibuang lebih dulu adalah pesan lama yang sudah dibaca; yang belum dibaca dipertahankan. */
export function trimInbox(state: GameState): void {
  while (state.inbox.length > INBOX_LIMIT) {
    const i = state.inbox.findIndex((m) => m.read);
    state.inbox.splice(i === -1 ? 0 : i, 1);
  }
}

/**
 * Tandai terbaca pesan yang urusannya sudah selesai: kejadian sudah dijawab/lewat, calon penghuni sudah diterima,
 * ditolak, atau kedaluwarsa, dan tagihan sudah lunas. Tanpa ini penghitung "belum dibaca" membengkak tanpa batas.
 */
export function sweepInbox(state: GameState): void {
  for (const m of state.inbox) {
    if (m.read || !m.ref) continue;
    const { type, id } = m.ref;
    if (type === 'event' && !state.events.pending.some((p) => p.id === id)) m.read = true;
    else if (type === 'prospect' && !state.prospects.some((p) => p.id === id)) m.read = true;
    else if (type === 'invoice' && !state.invoices.some((i) => i.id === id && i.status === 'open')) m.read = true;
  }
}

export function pushMessage(
  state: GameState,
  ctx: Ctx,
  m: Pick<Message, 'from' | 'kind' | 'textKey' | 'params'> & { ref?: Message['ref'] },
): Message {
  const msg: Message = {
    id: nextId(state, 'msg'),
    date: { ...state.clock.date },
    read: false,
    ...m,
  };
  state.inbox.push(msg);
  trimInbox(state);
  ctx.out.push(msg);
  return msg;
}

export function addMemory(t: Tenant, state: GameState, kind: string, weight: number): void {
  t.memories.push({ date: { ...state.clock.date }, kind, weight });
  if (t.memories.length > 50) t.memories.shift();
}

export function playerTitle(state: GameState): string {
  return state.player.gender === 'ibu' ? 'Bu' : 'Pak';
}

/** Kedekatan dengan Ibu/Bapak Kost (0-100), dihitung dari memori yang pelan-pelan memudar (paruh ~1 tahun). */
export function bondOf(t: Tenant, now: GameDate): number {
  let sum = 0;
  for (const m of t.memories) sum += m.weight * Math.pow(0.5, diffDays(now, m.date) / 365);
  return clamp(50 + sum, 0, 100);
}

export const isWeekend = (d: GameDate): boolean => {
  const w = weekday(d);
  return w === 0 || w === 6;
};

/** Tetangga: kamar berurutan di lantai yang sama + kamar di atas/bawahnya. */
export function linkNeighbors(rooms: Room[]): void {
  const byFloor = new Map<number, Room[]>();
  for (const r of rooms) byFloor.set(r.floor, [...(byFloor.get(r.floor) ?? []), r]);
  for (const [, row] of byFloor) row.sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));
  for (const r of rooms) {
    const row = byFloor.get(r.floor) ?? [];
    const i = row.indexOf(r);
    const n = new Set<string>();
    if (row[i - 1]) n.add(row[i - 1]!.id);
    if (row[i + 1]) n.add(row[i + 1]!.id);
    for (const df of [-1, 1]) {
      const other = byFloor.get(r.floor + df)?.[i];
      if (other) n.add(other.id);
    }
    r.neighbors = [...n];
  }
}
