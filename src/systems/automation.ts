import { compareDate } from '../engine/calendar';
import { allRooms, fail, OK, type CommandResult } from '../engine/helpers';
import type { AutomationKey, GameState } from '../engine/types';
import { collectInvoice } from './billing';
import { careAll, careSummary } from './bulk';
import { restockAllBusinesses, restockAllBusinessesCost } from './invest';
import { refillAllCost, refillSupply } from './supplies';
import { restockWarung, warungRestockCost } from './warung';
import type { System } from './types';

export const AUTOMATION_KEYS: AutomationKey[] = [
  'autoSupply',
  'autoWarung',
  'autoBusinesses',
  'autoCare',
  'autoCollect',
];

export function isAutomationOn(state: GameState, key: AutomationKey): boolean {
  return !!state.automation?.[key];
}

export function allAutomationOn(state: GameState): boolean {
  return AUTOMATION_KEYS.every((k) => isAutomationOn(state, k));
}

/** Aktifkan/matikan satu otomasi atau semua sekaligus. */
export function setAutomation(state: GameState, key: AutomationKey | 'all', on: boolean): CommandResult {
  const cur = { ...(state.automation ?? {}) };
  if (key === 'all') {
    for (const k of AUTOMATION_KEYS) cur[k] = on;
  } else {
    cur[key] = on;
  }
  state.automation = cur;
  return OK;
}

/** Total biaya restok seluruh stok kost + warung + semua usaha kavling sekaligus. */
export function restockEverythingCost(state: GameState): number {
  return refillAllCost(state) + warungRestockCost(state) + restockAllBusinessesCost(state);
}

/** Restok semua stok kost, warung, dan seluruh usaha kavling dalam satu ketukan. */
export function restockEverything(state: GameState): CommandResult {
  const total = restockEverythingCost(state);
  if (total <= 0) return fail('err.supply_full');
  if (state.finance.cash < total) return fail('err.no_cash');
  if (refillAllCost(state) > 0) refillSupply(state, 'all');
  if (warungRestockCost(state) > 0) restockWarung(state);
  if (restockAllBusinessesCost(state) > 0) restockAllBusinesses(state);
  return OK;
}

/** Sistem otomasi harian: auto rawat kamar (< 50%) & auto tagih sewa jatuh tempo. */
export const automationSystem: System = {
  id: 'automation',

  onDay(state, ctx) {
    const auto = state.automation;
    if (!auto) return;

    if (auto.autoCare) {
      const limit = state.world?.smartAssist ? 65 : 50;
      const needsCare = allRooms(state).some((r) => r.cleanliness < limit || r.condition < limit);
      if (needsCare) {
        const sum = careSummary(state);
        if (sum.rooms.length > 0 && state.finance.cash >= sum.cost) careAll(state);
      }
    }

    if (auto.autoCollect) {
      const due = state.invoices.filter((i) => i.status === 'open' && compareDate(i.due, state.clock.date) <= 0);
      for (const inv of due) collectInvoice(state, ctx, inv.id);
    }
  },
};
