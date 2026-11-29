import { t } from '../../i18n';
import { formatRupiah } from '../../i18n/format';
import { gateOpen, GATES } from '../../data/progress';
import { WARUNG_LEVELS } from '../../data/warung';
import { warungForecast, warungNextCost } from '../../systems/warung';
import { store, useStore } from '../store';

export function WarungSheet() {
  const s = useStore();
  const g = s.state!;
  const lv = g.warung.level;
  const open = gateOpen(g.progress.xp, 'warung');
  const cost = warungNextCost(g);
  return (
    <section>
      <p class="hint">{t('warung.intro')}</p>
      {lv === 0 ? <p class="hint">{t('warung.none')}</p> : (
        <div class="card">
          <h3>🍜 {t(`warungl.${lv}`)}</h3>
          <small class="hint">{t(`warungld.${lv}`)}</small>
          <div class="kv">
            <span>{t('warung.level', { n: lv })}</span>
            <span>{t('warung.sat', { n: WARUNG_LEVELS[lv - 1]!.sat })}</span>
          </div>
          <span>{t('warung.profit', { n: g.warung.lastProfit })}</span>
          <small class="hint">{t('warung.forecast', { n: warungForecast(g) })}</small>
        </div>
      )}
      {!open && <p class="neg">🔒 {t('level.locked', { n: GATES.warung })}</p>}
      {cost === null ? <p class="hint">{t('warung.maxed')}</p> : (
        <div class="card">
          <b>{t(`warungl.${lv + 1}`)}</b>
          <small class="hint">{t(`warungld.${lv + 1}`)}</small>
          <button class="primary" disabled={!open || g.finance.cash < cost} onClick={() => store.dispatch({ type: lv === 0 ? 'build_warung' : 'upgrade_warung' })}>
            {t(lv === 0 ? 'warung.build' : 'warung.upgrade', { cost })}
          </button>
          {g.finance.cash < cost && <small class="neg">{formatRupiah(cost)}</small>}
        </div>
      )}
    </section>
  );
}
