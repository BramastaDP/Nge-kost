import {
  addMemory, clamp, fail, livingTenants, OK, playerTitle, pushMessage,
  type CommandResult, type Ctx,
} from '../engine/helpers';
import type { GameState, RuleId, Tenant } from '../engine/types';
import { REGION_BY_ID } from '../data/people';
import { RULE_BY_ID, ruleLevel, rulesAgainst } from '../data/rules';
import { hasDecor } from './decor';
import type { System } from './types';

/** Tingkat benturan antara kebiasaan penghuni dan aturan yang berlaku (0, 0.5, atau 1 per aturan). */
export function habitConflicts(t: Tenant, rules: GameState['rules']): { rule: RuleId; level: 1 | 2; habit: string }[] {
  const out: { rule: RuleId; level: 1 | 2; habit: string }[] = [];
  for (const h of t.habits) for (const r of rulesAgainst(rules, h)) out.push({ ...r, habit: h });
  return out;
}

export const rulesSystem: System = {
  id: 'rules',

  onMonthStart(state, ctx) {
    const bu = playerTitle(state);
    for (const t of livingTenants(state)) {
      if (t.status !== 'tinggal') continue;
      for (const c of habitConflicts(t, state.rules)) {
        if (t.openViolations.includes(c.rule)) continue;
        // Yang patuh jarang melanggar; aturan sedang lebih sering dilanggar daripada yang ketat.
        const p = (c.level === 2 ? 0.6 : 0.35) * (1 - t.compliance / 100) * 1.3 * (hasDecor(state, 'poster_aturan') ? 0.8 : 1);
        if (!ctx.rng.chance(p)) continue;
        t.openViolations.push(c.rule);
        t.record.violations += 1;
        pushMessage(state, ctx, {
          from: 'Bu Sri (tetangga)', kind: 'tenant', textKey: `msg.violation.${c.rule}`,
          params: { name: t.name, bu, sorry: REGION_BY_ID[t.region].sorry },
          ref: { type: 'tenant', id: t.id },
        });
      }
      // Pelanggaran yang dibiarkan bikin penghuni lain jengkel; yang bersangkutan jadi makin berani.
      if (t.openViolations.length > 0) t.compliance = clamp(t.compliance - 3, 5, 100);
    }
  },
};

export function setRule(state: GameState, rule: RuleId, option: string): CommandResult {
  const def = RULE_BY_ID[rule];
  if (!def || !def.options.some((o) => o.id === option)) return fail('err.bad_rule');
  if (state.rules[rule] === option) return fail('err.no_change');
  state.rules[rule] = option;
  // Aturan yang sudah dilonggarkan tidak bisa lagi dilanggar.
  for (const t of livingTenants(state)) t.openViolations = t.openViolations.filter((r) => ruleLevel(state.rules, r) > 0);
  return OK;
}

/** Tegur penghuni yang melanggar: pelanggaran selesai, kepatuhan naik, tapi dia tidak senang. */
export function warnTenant(state: GameState, _ctx: Ctx, tenantId: string): CommandResult {
  const t = state.tenants[tenantId];
  if (!t || t.status === 'pindah') return fail('err.no_tenant');
  if (t.openViolations.length === 0) return fail('err.no_violation');
  t.openViolations = [];
  t.compliance = clamp(t.compliance + 10, 5, 100);
  t.satisfaction = clamp(t.satisfaction - 2, 0, 100);
  addMemory(t, state, 'ditegur', t.traits.includes('pemarah') ? -3 : -1);
  return OK;
}

