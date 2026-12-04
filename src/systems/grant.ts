import { allRooms, book, clamp, fail, OK, type CommandResult } from '../engine/helpers';
import type { GameState } from '../engine/types';

/** Asal hadiah di luar mesin permainan; masing-masing divalidasi server sebelum skor diberi label terverifikasi. */
export type GrantSource = 'daily' | 'gift' | 'redeem' | 'visit';

export const VISIT_BONUS_CASH = 100_000;
export const VISIT_BONUS_XP = 5;

export interface GrantPayload {
  source: GrantSource;
  ref: string;
  cash: number;
  xp: number;
  rep: number;
  diamonds?: number;
  bless: boolean;
  clearLoans: boolean;
}

const MAX_CASH = 1_000_000_000;
const MAX_XP = 50_000;
const MAX_DIAMONDS = 100_000;

/** Isi Berkah: stok dan kondisi kamar penuh. Deterministik (tanpa acak). */
export function applyBless(st: GameState): void {
  if (st.supplies) { st.supplies.token = 100; st.supplies.galon = 100; st.supplies.gas = 100; }
  if (st.warung && st.warung.level > 0) st.warung.stock = 100;
  for (const h of st.holdings) if (h.building) h.stock = 100;
  for (const r of allRooms(st)) { r.cleanliness = 100; r.condition = 100; }
}

/**
 * Terapkan hadiah luar-mesin sebagai perintah deterministik, sehingga bisa ikut diputar ulang server.
 * Server mengganti angkanya dengan data resmi (absen, hadiah admin, Saweria, kode redeem, bonus kunjungan) sebelum memutar.
 */
export function applyGrant(state: GameState, g: GrantPayload): CommandResult {
  const cash = Math.round(Number(g.cash));
  const xp = Math.round(Number(g.xp));
  const rep = Math.round(Number(g.rep));
  const diamonds = Math.round(Number(g.diamonds ?? 0));
  if (!['daily', 'gift', 'redeem', 'visit'].includes(g.source) || !g.ref || String(g.ref).length > 80) return fail('err.grant_invalid');
  if (![cash, xp, rep, diamonds].every(Number.isFinite) || cash < 0 || xp < 0 || rep < 0 || diamonds < 0 || cash > MAX_CASH || xp > MAX_XP || rep > 10 || diamonds > MAX_DIAMONDS) return fail('err.grant_invalid');
  if (cash > 0) book(state, { kind: 'income', category: 'lainnya', amount: cash, note: `hadiah_${g.source}` });
  if (xp > 0) state.progress.xp += xp;
  if (rep > 0) state.reputation = clamp(state.reputation + rep, 0, 100);
  if (diamonds > 0) state.diamonds = Math.max(0, Math.floor(state.diamonds ?? 0)) + diamonds;
  if (g.bless) applyBless(state);
  if (g.clearLoans) state.loans = [];
  return OK;
}
