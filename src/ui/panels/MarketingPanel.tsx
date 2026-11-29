import { t } from '../../i18n';
import { formatRupiah } from '../../i18n/format';
import { CHANNELS } from '../../data/marketing';
import { activeCampaigns, channelCost, channelEffect, channelQuality, marketingMult } from '../../systems/marketing';
import { store, useStore } from '../store';

export function MarketingPanel() {
  const s = useStore();
  const g = s.state!;
  const active = activeCampaigns(g);
  return (
    <section>
      <p class="hint">{t('market.intro')}</p>
      <div class="card">
        <b>{t('market.total', { m: marketingMult(g).toFixed(2) })}</b>
        {active.length === 0 && <small class="hint">{t('market.none_active')}</small>}
      </div>
      <ul class="plain">
        {CHANNELS.map((ch) => {
          const camp = active.find((c) => c.channel === ch.id);
          const cost = channelCost(g, ch);
          return (
            <li class={`card ${camp ? 'active' : ''}`}>
              <div class="row between">
                <b>{ch.icon} {t(`channel.${ch.id}`)}</b>
                {camp && <span class="tag">{t('market.days_left', { n: camp.untilDay - g.clock.elapsedDays })}</span>}
              </div>
              <small class="hint">{t(`channeldesc.${ch.id}`)}</small>
              <div class="kv">
                <span>{t('market.effect', { m: channelEffect(g, ch).toFixed(2) })}</span>
                <span>{t('market.duration', { n: ch.days })}</span>
              </div>
              {ch.quality && <small class="hint">{t('market.quality', { pct: Math.round(channelQuality(g, ch) * 100) })}</small>}
              {camp
                ? <button onClick={() => store.dispatch({ type: 'stop_campaign', id: camp.id })}>{t('market.stop')}</button>
                : <button class="primary" disabled={g.finance.cash < cost} onClick={() => store.dispatch({ type: 'start_campaign', channel: ch.id })}>{t('market.start', { cost })}</button>}
              {!camp && g.finance.cash < cost && <small class="neg">{formatRupiah(cost)}</small>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
