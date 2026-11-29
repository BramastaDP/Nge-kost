import { book, clamp, fail, livingTenants, OK, type CommandResult } from '../engine/helpers';
import type { GameState, Tenant } from '../engine/types';
import { DECOR_BY_ID, FACADE_BY_ID, FACADE_COST, SIGN_BY_ID, SIGN_COST, RENAME_KOST_COST } from '../data/decor';
import { inflationFactor } from '../data/economy';
import { gateOpen } from '../data/progress';
import { containsProfanity } from '../online/profanity';

const money = (state: GameState, base: number): number => Math.round((base * inflationFactor(state.clock.elapsedDays)) / 1000) * 1000;

export const decorCost = (state: GameState, id: string): number => money(state, DECOR_BY_ID[id]?.cost ?? 0);
export const facadeCost = (state: GameState): number => money(state, FACADE_COST);
export const signCost = (state: GameState): number => money(state, SIGN_COST);
export const renameKostCost = (state: GameState): number => money(state, RENAME_KOST_COST);
export const hasDecor = (state: GameState, id: string): boolean => state.decor.owned.includes(id);

export interface DecorEffects {
  appeal: number;
  prospectMult: number;
  securityMult: number;
  sat: number;
}

export function decorEffects(state: GameState): DecorEffects {
  const out: DecorEffects = { appeal: 0, prospectMult: 1, securityMult: 1, sat: 0 };
  for (const id of state.decor.owned) {
    const d = DECOR_BY_ID[id];
    if (!d) continue;
    out.appeal += d.appeal;
    out.sat += d.sat;
    out.prospectMult *= d.prospect ?? 1;
    out.securityMult *= d.security ?? 1;
  }
  if (state.decor.facade !== 'mint') { out.appeal += 1; out.sat += 0.3; }
  if (state.decor.sign !== 'klasik') { out.appeal += 0.5; out.prospectMult *= 1.03; out.sat += 0.3; }
  return out;
}

/** Kepuasan penghuni dari hiasan kost. */
export const decorSatisfaction = (state: GameState, _t: Tenant): number => clamp(decorEffects(state).sat, 0, 4);

function gate(state: GameState): string | null {
  return gateOpen(state.progress.xp, 'hias') ? null : 'err.need_level';
}

export function buyDecor(state: GameState, id: string): CommandResult {
  const d = DECOR_BY_ID[id];
  if (!d) return fail('err.bad_decor');
  const g = gate(state);
  if (g) return fail(g);
  if (hasDecor(state, id)) return fail('err.already_has');
  const cost = decorCost(state, id);
  if (state.finance.cash < cost) return fail('err.no_cash');
  book(state, { kind: 'expense', category: 'hias', amount: cost, note: id });
  state.decor.owned.push(id);
  // Poster aturan langsung mengingatkan semua penghuni.
  if (id === 'poster_aturan') for (const t of livingTenants(state)) t.compliance = clamp(t.compliance + 5, 5, 100);
  return OK;
}

export function setFacade(state: GameState, color: string): CommandResult {
  if (!FACADE_BY_ID[color]) return fail('err.bad_decor');
  const g = gate(state);
  if (g) return fail(g);
  if (state.decor.facade === color) return fail('err.already_has');
  const cost = facadeCost(state);
  if (state.finance.cash < cost) return fail('err.no_cash');
  book(state, { kind: 'expense', category: 'hias', amount: cost, note: `cat_${color}` });
  state.decor.facade = color;
  return OK;
}

export function setSign(state: GameState, style: string): CommandResult {
  if (!SIGN_BY_ID[style]) return fail('err.bad_decor');
  const g = gate(state);
  if (g) return fail(g);
  if (state.decor.sign === style) return fail('err.already_has');
  const cost = signCost(state);
  if (state.finance.cash < cost) return fail('err.no_cash');
  book(state, { kind: 'expense', category: 'hias', amount: cost, note: `papan_${style}` });
  state.decor.sign = style;
  return OK;
}

export function renameKost(state: GameState, name: string): CommandResult {
  const clean = name.trim();
  if (clean.length < 3 || clean.length > 30) return fail('err.name_length');
  if (containsProfanity(clean)) return fail('err.profanity');
  const prop = state.properties[0];
  if (!prop) return fail('err.generic');
  if (prop.name === clean) return fail('err.already_has');
  const cost = renameKostCost(state);
  if (state.finance.cash < cost) return fail('err.no_cash');
  book(state, { kind: 'expense', category: 'hias', amount: cost, note: `ganti_nama_${clean}` });
  prop.name = clean;
  return OK;
}
