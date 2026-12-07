import { compareDate } from '../engine/calendar';
import type { GameState } from '../engine/types';
import { cityMomentOf } from './cityMoments';

/** Potret ringan keadaan sebelum pemain pergi, untuk dibandingkan dengan keadaan saat kembali. */
export interface AwaySnapshot {
  cash: number;
  moveIns: number;
  tenants: number;
  unread: number;
  pondokTenants: number;
  netWorthHint: number;
}

export interface AwayReport {
  days: number;
  cashDelta: number;
  moveIns: number;
  tenantsDelta: number;
  newMessages: number;
  pondokDelta: number;
  prospectsWaiting: number;
  pondokProspects: number;
  momentReady: boolean;
  festivalReady: boolean;
  overdue: number;
}

const livingCount = (s: GameState): number => Object.values(s.tenants).filter((t) => t.status !== 'pindah').length;
const unreadCount = (s: GameState): number => s.inbox.filter((m) => !m.read).length;
const pondokCount = (s: GameState): number => s.branches.reduce((a, b) => a + (b.ops?.tenants.length ?? 0), 0);

export function snapshotAway(s: GameState): AwaySnapshot {
  return { cash: s.finance.cash, moveIns: s.stats.moveIns ?? 0, tenants: livingCount(s), unread: unreadCount(s), pondokTenants: pondokCount(s), netWorthHint: 0 };
}

/** Ringkasan "selamat datang kembali": apa yang berubah selagi pemain pergi dan apa yang menunggu tindakan. */
export function awayReport(before: AwaySnapshot, after: GameState, days: number): AwayReport {
  const m = cityMomentOf(after);
  return {
    days,
    cashDelta: after.finance.cash - before.cash,
    moveIns: (after.stats.moveIns ?? 0) - before.moveIns,
    tenantsDelta: livingCount(after) - before.tenants,
    newMessages: Math.max(0, unreadCount(after) - before.unread),
    pondokDelta: pondokCount(after) - before.pondokTenants,
    prospectsWaiting: after.prospects.length,
    pondokProspects: after.branches.reduce((a, b) => a + (b.ops?.prospects.length ?? 0), 0),
    momentReady: !!m,
    festivalReady: !!m?.festival,
    overdue: after.invoices.filter((i) => i.status === 'open' && i.paid < i.amount && compareDate(i.due, after.clock.date) < 0).length,
  };
}

/** Apakah ringkasan ini cukup berarti untuk ditampilkan sebagai jendela (bukan sekadar toast)? */
export const awayWorthShowing = (r: AwayReport): boolean => r.days >= 2 || r.newMessages > 0 || r.prospectsWaiting > 0 || r.pondokProspects > 0;
