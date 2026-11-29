import { t } from '../../i18n';
import { SUPPLY_DEFS, SUPPLY_KINDS } from '../../data/supplies';
import { hasStaff } from '../../systems/staff';
import { dailyBurn, refillAllCost, refillCost } from '../../systems/supplies';
import { store, useStore } from '../store';

export function StokSheet() {
  const s = useStore();
  const g = s.state!;
  const burn = dailyBurn(g);
  const allCost = refillAllCost(g);
  const hasManager = hasStaff(g, 'pengelola');

  return (
    <section class="stack">
      <p class="hint">{t('stok.intro')}</p>
      <div class={`card ${hasManager ? 'active' : ''}`}>
        <small class={hasManager ? 'pos' : 'hint'}>
          {hasManager ? `✅ ${t('stok.auto_on')}` : t('stok.auto_off')}
        </small>
      </div>
      <ul class="plain">
        {SUPPLY_KINDS.map((k) => {
          const def = SUPPLY_DEFS[k];
          const val = Math.round(g.supplies[k]);
          const cost = refillCost(g, k);
          const daysLeft = burn[k] > 0 ? Math.floor(g.supplies[k] / burn[k]) : 99;
          const cls = val < 20 ? 'low' : val < 45 ? 'mid' : '';
          return (
            <li class={`card ${val < 20 ? 'tip-urgent' : ''}`}>
              <div class="row between">
                <b>{def.icon} {t(`supply.${k}`)}</b>
                <span class={`tag ${val < 20 ? 'bad' : val >= 80 ? 'gold' : 'alt'}`}>{val}%</span>
              </div>
              <small class="hint">{t(`supplydesc.${k}`)}</small>
              <div class="bar wide">
                <span>{t('stok.days_left', { n: daysLeft })}</span>
                <i><b class={cls} style={{ width: `${val}%` }} /></i>
              </div>
              {cost > 0 ? (
                <button
                  class="primary"
                  disabled={g.finance.cash < cost}
                  onClick={() => store.dispatch({ type: 'refill_supply', kind: k })}
                >
                  {t('stok.refill', { cost })}
                </button>
              ) : (
                <small class="pos">{t('stok.full')}</small>
              )}
            </li>
          );
        })}
      </ul>
      {allCost > 0 && (
        <button
          class="primary"
          disabled={g.finance.cash < allCost}
          onClick={() => store.dispatch({ type: 'refill_supply', kind: 'all' })}
        >
          {t('stok.refill_all', { cost: allCost })}
        </button>
      )}
    </section>
  );
}
