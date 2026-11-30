import { compareDate } from '../engine/calendar';
import { allRooms, livingTenants } from '../engine/helpers';
import type { GameState } from '../engine/types';
import { substandardVacant } from '../systems/prospects';
import { livingRelations } from '../systems/social';
import { lowSupplyCount } from '../systems/supplies';

const activeCampaignCount = (g: GameState): number => g.campaigns.filter((c) => c.untilDay > g.clock.elapsedDays).length;

export interface Tip {
  key: string;
  params: Record<string, string | number>;
  urgent: boolean;
}

/** Saran sesuai kondisi kost saat ini (murni, tanpa RNG). Urutan = prioritas. */
export function currentTip(g: GameState): Tip {
  if (g.finance.cash < 0) return { key: 'tip.cash_negative', params: {}, urgent: true };

  if (g.events.pending.length > 0) return { key: 'tip.event', params: { n: g.events.pending.length }, urgent: true };

  const overdue = g.invoices.filter((i) => i.status === 'open' && compareDate(i.due, g.clock.date) < 0);
  if (overdue.length > 0) return { key: 'tip.overdue', params: { n: overdue.length }, urgent: true };

  if (g.prospects.length > 0) return { key: 'tip.prospect', params: { n: g.prospects.length }, urgent: true };

  const unhappy = livingTenants(g).filter((x) => x.status === 'tinggal' && x.satisfaction < 45)[0];
  if (unhappy) return { key: 'tip.unhappy', params: { name: unhappy.name }, urgent: true };

  const feud = livingRelations(g).find((r) => r.affinity <= -40 && g.tenants[r.a]!.status === 'tinggal' && g.tenants[r.b]!.status === 'tinggal');
  if (feud) return { key: 'tip.feud', params: { name: g.tenants[feud.a]!.name, other: g.tenants[feud.b]!.name }, urgent: true };

  const offender = livingTenants(g).find((x) => x.status === 'tinggal' && x.openViolations.length > 0);
  if (offender) return { key: 'tip.violation', params: { name: offender.name }, urgent: true };

  if (g.supplies && (g.supplies.token < 20 || g.supplies.galon < 20 || g.supplies.gas < 20)) {
    return { key: 'tip.low_supply', params: { n: lowSupplyCount(g) }, urgent: true };
  }

  const weak = substandardVacant(g).length;
  if (weak > 0) return { key: 'tip.substandard', params: { n: weak }, urgent: true };

  const vacant = allRooms(g).filter((r) => !r.tenantId).length;
  if (vacant >= 2 && activeCampaignCount(g) === 0) return { key: 'tip.no_ads', params: { n: vacant }, urgent: false };
  if (vacant > 0) return { key: 'tip.vacant', params: { n: vacant }, urgent: false };

  const nTen = livingTenants(g).filter((x) => x.status === 'tinggal').length;
  const lastHeld = Math.max(-999, ...Object.values(g.community.lastHeld));
  if (nTen >= 3 && g.clock.elapsedDays - lastHeld > 60 && g.clock.elapsedDays > 30) return { key: 'tip.gathering', params: {}, urgent: false };

  return { key: `tip.default.${(g.clock.elapsedDays % 3) + 1}`, params: {}, urgent: false };
}
