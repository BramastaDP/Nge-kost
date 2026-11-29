import { t } from '../../i18n';
import { formatRupiah } from '../../i18n/format';
import { BUILDINGS_INVEST } from '../../data/invest';
import type { Lot } from '../../data/world';
import type { GameState } from '../../engine/types';
import { buildingCost, buildingIncome, holdingOf, holdingValue, lotValue } from '../../systems/invest';
import { store } from '../store';

/** Beli, jual, dan bangun di satu lahan. Dipakai di peta dan di lembar Investasi. */
export function LotActions({ g, lot }: { g: GameState; lot: Lot }) {
  const h = holdingOf(g, lot.id);
  const price = lotValue(g, lot);
  if (!h) {
    return (
      <div class="stack">
        <div class="kv">
          <span>{t('invest.price')}: <b>{formatRupiah(price)}</b></span>
          <span>{t('world.lot_area', { m2: lot.w * lot.d * 36 })}</span>
        </div>
        <button class="primary" disabled={g.finance.cash < price} onClick={() => store.dispatch({ type: 'buy_lot', lotId: lot.id })}>
          {t('invest.buy', { n: price })}
        </button>
      </div>
    );
  }
  const value = holdingValue(g, h);
  return (
    <div class="stack">
      <div class="kv">
        <span class="tag">{t('invest.owned')}</span>
        <span>{t('world.lot_value')}: <b>{formatRupiah(value)}</b></span>
        <span>{t('invest.paid', { n: h.paid })}</span>
      </div>
      {h.building ? (
        <>
          <b>{t(`building.${h.building}`)}</b>
          <small class="hint">{t(`buildingdesc.${h.building}`)}</small>
          <small>{t('invest.income', { n: h.lastIncome })}</small>
          <small class="hint">{(() => { const e = buildingIncome(g, h.building); return t('invest.est', { n: e.revenue - e.cost }); })()}</small>
        </>
      ) : (
        <>
          <small class="hint">{t('invest.empty')}</small>
          {BUILDINGS_INVEST.map((b) => {
            const cost = buildingCost(g, b.id);
            const blocked = g.reputation < b.minRep || (b.needsManager && !g.staff.some((s) => s.role === 'pengelola'));
            return (
              <div class="card">
                <b>{b.icon} {t(`building.${b.id}`)}</b>
                <small class="hint">{t(`buildingdesc.${b.id}`)}</small>
                <button disabled={blocked || g.finance.cash < cost} onClick={() => store.dispatch({ type: 'build_on_lot', lotId: lot.id, kind: b.id })}>
                  {t('invest.build', { kind: `building.${b.id}`, n: cost })}
                </button>
              </div>
            );
          })}
        </>
      )}
      <button class="danger" onClick={() => { if (confirm(t('invest.sell', { n: value }))) store.dispatch({ type: 'sell_lot', lotId: lot.id }); }}>
        {t('invest.sell', { n: value })}
      </button>
    </div>
  );
}
