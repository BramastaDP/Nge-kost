import { DAILY_REWARDS } from '../data/dailyRewards';
import { VISIT_BONUS_CASH, VISIT_BONUS_XP } from '../systems/grant';
import type { ReplayAction } from './types';

/** Data resmi dari database server tentang hadiah yang benar-benar pernah diterima pemain. */
export interface GrantTruth {
  /** Jumlah absen harian yang pernah diklaim (player_meta.daily_reward.totalClaimed). */
  dailyTotal: number;
  /** Jumlah bonus kunjungan yang pernah diklaim. */
  visitTotal: number;
  /** Hadiah admin / Saweria yang sudah diklaim pemain: id -> isi. */
  gifts: Record<string, { cash: number; xp: number; diamonds?: number; bless: boolean; clearLoans: boolean }>;
  /** Kode redeem yang sudah ditukar pemain: kode -> isi. */
  redeems: Record<string, { cash: number; xp: number; diamonds?: number; bless: boolean }>;
}

type GrantCmd = { type: 'grant'; source: string; ref: string; cash: number; xp: number; rep: number; diamonds?: number; bless: boolean; clearLoans: boolean };
const isGrant = (c: unknown): c is GrantCmd => !!c && typeof c === 'object' && (c as { type?: unknown }).type === 'grant';

export const hasGrants = (actions: ReplayAction[]): boolean => actions.some((a) => isGrant(a.cmd));

/**
 * Memeriksa semua perintah `grant` pada replay terhadap data resmi server. Angkanya DIGANTI dengan nilai resmi
 * (klien tak bisa menaikkannya). Mengembalikan null bila ada yang palsu, berlebih, atau ganda.
 * `truth` kosong (mode lokal tanpa server) = diterima apa adanya.
 */
export function sanitizeGrants(actions: ReplayAction[], truth?: GrantTruth): ReplayAction[] | null {
  if (!truth) return actions;
  const seen = new Set<string>();
  let daily = 0, visit = 0;
  const out: ReplayAction[] = [];
  for (const a of actions) {
    if (!isGrant(a.cmd)) { out.push(a); continue; }
    const g = a.cmd;
    const key = `${g.source}:${g.ref}`;
    if (seen.has(key)) return null; // hadiah yang sama tak boleh dipakai dua kali
    seen.add(key);
    let fixed: Partial<GrantCmd> | null = null;
    if (g.source === 'daily') {
      daily++;
      const r = DAILY_REWARDS.find((x) => x.cash === g.cash && x.xp === g.xp && (x.rep ?? 0) === g.rep);
      if (!r || g.bless || g.clearLoans || (g.diamonds ?? 0) > 0 || daily > truth.dailyTotal) return null;
      fixed = { cash: r.cash, xp: r.xp, rep: r.rep ?? 0, diamonds: 0, bless: false, clearLoans: false };
    } else if (g.source === 'visit') {
      visit++;
      if (g.cash !== VISIT_BONUS_CASH || g.xp !== VISIT_BONUS_XP || g.rep !== 0 || (g.diamonds ?? 0) > 0 || g.bless || g.clearLoans || visit > truth.visitTotal) return null;
      fixed = { cash: VISIT_BONUS_CASH, xp: VISIT_BONUS_XP, rep: 0, diamonds: 0, bless: false, clearLoans: false };
    } else if (g.source === 'gift') {
      const t = truth.gifts[g.ref];
      if (!t) return null;
      fixed = { cash: t.cash, xp: t.xp, rep: 0, diamonds: t.diamonds ?? 0, bless: t.bless, clearLoans: t.clearLoans };
    } else if (g.source === 'redeem') {
      const t = truth.redeems[g.ref];
      if (!t) return null;
      fixed = { cash: t.cash, xp: t.xp, rep: 0, diamonds: t.diamonds ?? 0, bless: t.bless, clearLoans: false };
    } else {
      return null;
    }
    out.push({ day: a.day, cmd: { ...g, ...fixed } as unknown as ReplayAction['cmd'] });
  }
  return out;
}
