import { useState } from 'preact/hooks';
import { t } from '../../i18n';
import { GATHERINGS } from '../../data/gatherings';
import { livingTenants } from '../../engine/helpers';
import { gatheringCooldownLeft, gatheringCost } from '../../systems/social';
import { store, useStore } from '../store';

export function GatheringsPanel() {
  const s = useStore();
  const g = s.state!;
  const [last, setLast] = useState<string | null>(null);
  const n = livingTenants(g).filter((x) => x.status === 'tinggal').length;
  return (
    <section>
      <p class="hint">{t('acara.intro')}</p>
      {last && <div class="card"><small class="hint">{t('acara.last')}</small><span>{last}</span></div>}
      <ul class="plain">
        {GATHERINGS.map((x) => {
          const cost = gatheringCost(g, x.id, n);
          const wait = gatheringCooldownLeft(g, x.id);
          const few = n < x.minTenants;
          return (
            <li class="card">
              <div class="row between">
                <b>{x.icon} {t(`gathering.${x.id}`)}</b>
                <span class="tag">{t('acara.cost', { cost })}</span>
              </div>
              <small class="hint">{t(`gatheringdesc.${x.id}`)}</small>
              {few && <small class="neg">{t('acara.need', { n: x.minTenants })}</small>}
              {wait > 0 && <small class="hint">{t('acara.cooldown', { n: wait })}</small>}
              <button
                class="primary"
                disabled={few || wait > 0 || g.finance.cash < cost}
                onClick={() => {
                  const r = store.dispatch({ type: 'host_gathering', id: x.id });
                  setLast(r.ok && r.text ? t(r.text.key, r.text.params) : r.error ? t(r.error) : null);
                }}
              >
                {t('acara.hold')}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
