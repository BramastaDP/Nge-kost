import { allRooms, clamp, livingTenants } from '../engine/helpers';
import type { GameState, JuraganStyleId, RuleId } from '../engine/types';
import { ruleLevel } from '../data/rules';
import { marketAverageRent, playerAvgRent } from './economy';
import { netWorth } from './invest';

export interface JuraganStyleInfo {
  id: JuraganStyleId;
  warmth: number;
  discipline: number;
  business: number;
}

export function juraganStyle(state: GameState): JuraganStyleInfo {
  const active = livingTenants(state).filter((t) => t.status === 'tinggal');
  const avgSat = active.length ? active.reduce((a, t) => a + t.satisfaction, 0) / active.length : 60;
  const avgComp = active.length ? active.reduce((a, t) => a + t.compliance, 0) / active.length : 60;
  const openViol = active.reduce((a, t) => a + t.openViolations.length, 0);
  const evicted = Object.values(state.tenants).filter((t) => t.leaveReason === 'diusir').length;
  const gatherings = state.stats.gatherings ?? 0;

  const warmth = Math.round(clamp(avgSat * 0.72 + Math.min(25, gatherings * 5) - evicted * 6, 0, 100));

  const strictSum = (Object.keys(state.rules) as RuleId[]).reduce((a, k) => a + ruleLevel(state.rules, k), 0);
  const discipline = Math.round(clamp(strictSum * 6 + avgComp * 0.45 - openViol * 5, 0, 100));

  const nw = Math.max(0, netWorth(state));
  const built = state.holdings.filter((h) => h.building).length;
  const business = Math.round(
    clamp((nw / 150_000_000) * 50 + state.holdings.length * 10 + built * 8 + state.warung.level * 10, 0, 100),
  );

  const rooms = allRooms(state);
  const occ = rooms.length ? rooms.filter((r) => r.tenantId).length / rooms.length : 0;
  const avgRent = playerAvgRent(state);
  const market = marketAverageRent(state);

  let id: JuraganStyleId = 'perintis';
  if (state.clock.elapsedDays >= 30) {
    if (business >= 65 && business >= warmth && business >= discipline) id = 'pebisnis_ulung';
    else if (discipline >= 65 && discipline > warmth) id = 'juragan_tegas';
    else if (warmth >= 65) id = 'pelindung_anak_kost';
    else if (avgRent > 0 && avgRent <= market * 1.02 && occ >= 0.75) id = 'juragan_rakyat';
  }

  return { id, warmth, discipline, business };
}
