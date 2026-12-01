import { compareDate } from '../engine/calendar';
import type { GameState, Message } from '../engine/types';

export type InboxTab = 'aksi' | 'semua' | 'penghuni' | 'uang' | 'info';

/** Urusan pesan ini sudah selesai (kejadian dijawab/lewat, calon diterima/ditolak/kedaluwarsa, tagihan lunas). */
export function isFinished(state: GameState, m: Message): boolean {
  if (!m.ref) return false;
  const { type, id } = m.ref;
  if (type === 'event') return !state.events.pending.some((p) => p.id === id);
  if (type === 'prospect') return !state.prospects.some((p) => p.id === id);
  if (type === 'invoice') return !state.invoices.some((i) => i.id === id && i.status === 'open');
  return false;
}

/** Pesan yang menunggu tindakan pemain: kejadian belum dijawab, calon belum diputuskan, tagihan jatuh tempo belum lunas. */
export function isActionable(state: GameState, m: Message): boolean {
  if (!m.ref) return false;
  const { type, id } = m.ref;
  if (type === 'event') return state.events.pending.some((p) => p.id === id);
  if (type === 'prospect') return state.prospects.some((p) => p.id === id);
  if (type === 'invoice') return state.invoices.some((i) => i.id === id && i.status === 'open' && compareDate(i.due, state.clock.date) <= 0);
  return false;
}

/** Apakah pesan tampil di tab tertentu. "semua" memuat semuanya; "aksi" hanya yang menunggu tindakan. */
export function inTab(state: GameState, m: Message, tab: InboxTab): boolean {
  switch (tab) {
    case 'semua': return true;
    case 'aksi': return isActionable(state, m);
    case 'penghuni': return m.kind === 'tenant';
    case 'uang': return m.kind === 'bill';
    case 'info': return m.kind === 'info';
  }
}

export const countInTab = (state: GameState, tab: InboxTab): number => state.inbox.filter((m) => inTab(state, m, tab)).length;

/** Hapus pesan yang sudah dibaca dan urusannya selesai. Mengembalikan jumlah yang dibuang. */
export function clearFinished(state: GameState): number {
  const before = state.inbox.length;
  state.inbox = state.inbox.filter((m) => !(m.read && isFinished(state, m)));
  return before - state.inbox.length;
}
