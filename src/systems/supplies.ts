import { allRooms, book, clamp, fail, livingTenants, OK, pushMessage, type CommandResult } from '../engine/helpers';
import type { GameState, SupplyKind } from '../engine/types';
import { inflationFactor } from '../data/economy';
import { SUPPLY_DEFS, SUPPLY_KINDS } from '../data/supplies';
import { hasCommon } from './facilities';
import { hasStaff } from './staff';
import type { System } from './types';

const round1 = (n: number): number => Math.round(n * 10) / 10;

export function dailyBurn(state: GameState): Record<SupplyKind, number> {
  const occ = allRooms(state).filter((r) => r.tenantId).length;
  const tenants = livingTenants(state).filter((t) => t.status === 'tinggal').length;
  return {
    token: round1(1.2 + occ * 0.4),
    galon: round1(0.8 + tenants * 0.55),
    gas: round1(0.6 + (hasCommon(state, 'dapur') ? 0.5 : 0) + state.warung.level * 0.6 + tenants * 0.2),
  };
}

export function refillCost(state: GameState, kind: SupplyKind): number {
  const missing = Math.max(0, 100 - state.supplies[kind]);
  if (missing < 1) return 0;
  const def = SUPPLY_DEFS[kind];
  const raw = def.fullCost * (missing / 100) * inflationFactor(state.clock.elapsedDays);
  return Math.max(def.minCost, Math.round(raw / 5000) * 5000);
}

export function refillAllCost(state: GameState): number {
  return SUPPLY_KINDS.reduce((a, k) => a + refillCost(state, k), 0);
}

export function lowSupplyCount(state: GameState): number {
  return SUPPLY_KINDS.filter((k) => state.supplies[k] < 25).length;
}

export function supplySatisfaction(state: GameState): number {
  const empty = SUPPLY_KINDS.filter((k) => state.supplies[k] <= 0).length;
  if (empty > 0) return -empty * 6;
  if (SUPPLY_KINDS.every((k) => state.supplies[k] >= 40)) return 2;
  return 0;
}

export function refillSupply(state: GameState, kind: SupplyKind | 'all'): CommandResult {
  const targets = kind === 'all' ? SUPPLY_KINDS.filter((k) => state.supplies[k] < 99) : [kind];
  if (targets.length === 0 || (targets.length === 1 && state.supplies[targets[0]!] >= 99)) {
    return fail('err.supply_full');
  }
  const cost = targets.reduce((a, k) => a + refillCost(state, k), 0);
  if (state.finance.cash < cost) return fail('err.no_cash');
  book(state, { kind: 'expense', category: 'stok', amount: cost, note: kind });
  for (const k of targets) {
    state.supplies[k] = 100;
    state.supplies.warned[k] = false;
  }
  return OK;
}

export const suppliesSystem: System = {
  id: 'supplies',

  onDay(state, ctx) {
    const burn = dailyBurn(state);
    const hasManager = hasStaff(state, 'pengelola');
    const smart = !!state.world?.smartAssist;
    const autoOn = !!state.automation?.autoSupply;

    for (const k of SUPPLY_KINDS) {
      state.supplies[k] = clamp(round1(state.supplies[k] - burn[k]), 0, 100);
      const threshold = smart ? 35 : 25;
      const needAuto = (autoOn && state.supplies[k] < threshold) || (hasManager && state.supplies[k] < 15);
      if (needAuto) {
        const rawCost = refillCost(state, k);
        // Pengelola (10%) & Asisten Pintar (15%) memberi diskon operasional saat isi ulang otomatis (maks 25% total).
        const disc = Math.max(0.75, 1 - (autoOn && hasManager ? 0.1 : 0) - (smart ? 0.15 : 0));
        const cost = disc < 1 ? Math.max(5_000, Math.round((rawCost * disc) / 5_000) * 5_000) : rawCost;
        if (cost > 0 && state.finance.cash >= cost) {
          book(state, { kind: 'expense', category: 'stok', amount: cost, note: `auto_${k}` });
          state.supplies[k] = 100;
          state.supplies.warned[k] = false;
          continue;
        }
      }
      if (state.supplies[k] < 20 && !state.supplies.warned[k]) {
        state.supplies.warned[k] = true;
        pushMessage(state, ctx, {
          from: 'Stok Kost',
          kind: 'info',
          textKey: 'msg.supply_low',
          params: { item: `supply.${k}` },
        });
      }
    }
  },
};
