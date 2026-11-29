import type { SupplyKind } from '../engine/types';

export interface SupplyDef {
  id: SupplyKind;
  fullCost: number;
  minCost: number;
  icon: string;
}

export const SUPPLY_KINDS: SupplyKind[] = ['token', 'galon', 'gas'];

export const SUPPLY_DEFS: Record<SupplyKind, SupplyDef> = {
  token: { id: 'token', fullCost: 250_000, minCost: 25_000, icon: '⚡' },
  galon: { id: 'galon', fullCost: 150_000, minCost: 20_000, icon: '💧' },
  gas: { id: 'gas', fullCost: 120_000, minCost: 20_000, icon: '🔥' },
};
