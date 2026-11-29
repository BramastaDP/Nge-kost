import { t } from '../../i18n';
import { RULES, ruleProspectMult } from '../../data/rules';
import { livingTenants } from '../../engine/helpers';
import { store, useStore } from '../store';

export function RulesPanel() {
  const s = useStore();
  const g = s.state!;
  const offenders = livingTenants(g).filter((x) => x.status === 'tinggal' && x.openViolations.length > 0);
  return (
    <section>
      <p class="hint">{t('rules.intro')}</p>
      <div class="card"><b>{t('rules.multiplier', { m: ruleProspectMult(g.rules).toFixed(2) })}</b></div>
      <ul class="plain">
        {RULES.map((r) => (
          <li class="card">
            <b>{t(`rule.${r.id}`)}</b>
            <small class="hint">{t(`ruledesc.${r.id}`)}</small>
            <div class="seg" role="radiogroup" aria-label={t(`rule.${r.id}`)}>
              {r.options.map((o) => (
                <button
                  role="radio"
                  aria-checked={g.rules[r.id] === o.id}
                  class={g.rules[r.id] === o.id ? 'on' : ''}
                  onClick={() => store.dispatch({ type: 'set_rule', rule: r.id, option: o.id })}
                >
                  {t(`ruleopt.${r.id}.${o.id}`)}
                </button>
              ))}
            </div>
          </li>
        ))}
      </ul>
      <h3>{t('rules.violations')}</h3>
      {offenders.length === 0 && <p class="hint">{t('rules.none')}</p>}
      <ul class="plain">
        {offenders.map((x) => (
          <li class="card">
            <div class="row between">
              <b>{x.name}</b>
              <button onClick={() => store.dispatch({ type: 'warn_tenant', tenantId: x.id })}>{t('rules.warn')}</button>
            </div>
            <small class="neg">{x.openViolations.map((r) => t(`rule.${r}`)).join(', ')}</small>
          </li>
        ))}
      </ul>
    </section>
  );
}
