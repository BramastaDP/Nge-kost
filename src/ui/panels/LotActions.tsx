import { t } from '../../i18n';
import { formatRupiah } from '../../i18n/format';
import { catalogOf, LOT_MAX_LEVEL } from '../../data/invest';
import { lotCityId } from '../../data/world';
import type { Lot } from '../../data/world';
import type { GameState } from '../../engine/types';
import { buildingCost, buildingIncome, holdingOf, holdingValue, lotLevelOf, lotUpgradeCost, lotValue } from '../../systems/invest';
import { store } from '../store';
import { BizCompetition } from './BizCompetition';

/** Beli, jual, dan bangun di satu lahan. Dipakai di peta dan di lembar Investasi. */
export function LotActions({ g, lot }: { g: GameState; lot: Lot }) {
  const h = holdingOf(g, lot.id);
  const price = lotValue(g, lot);
  if (!h) {
    const lockedNorth = !!lot.requiresNorth && !g.world?.unlockedNorth;
    return (
      <div class="stack">
        <div class="kv">
          <span>{t('invest.price')}: <b>{formatRupiah(price)}</b></span>
          <span>{t('world.lot_area', { m2: lot.w * lot.d * 36 })}</span>
        </div>
        {lockedNorth && <small class="neg">🔒 Buka Kawasan Utara terlebih dahulu untuk membeli kavling premium ini.</small>}
        <button class="primary" disabled={lockedNorth || g.finance.cash < price} onClick={() => store.dispatch({ type: 'buy_lot', lotId: lot.id })}>
          {lockedNorth ? '🔒 Kawasan Utara Terkunci' : t('invest.buy', { n: price })}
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
      {h.building ? (() => {
        const lv = lotLevelOf(h);
        const est = buildingIncome(g, h.building, 0, lv, h);
        const upCost = lotUpgradeCost(g, h);
        return (
          <>
            <div class="row between">
              <b>{t(`building.${h.building}`)}</b>
              <span class="tag gold">{t('invest.lot_level', { n: lv, max: LOT_MAX_LEVEL })}</span>
            </div>
            <small class="hint">{t(`buildingdesc.${h.building}`)}</small>
            <small>{t('invest.income', { n: h.lastIncome })}</small>
            <small class="hint">{t('invest.est', { n: est.revenue - est.cost })}</small>
            <BizCompetition g={g} h={h} />
            {lv < LOT_MAX_LEVEL && (
              <button class="primary" disabled={g.finance.cash < upCost} onClick={() => store.dispatch({ type: 'upgrade_lot', lotId: lot.id })}>
                {t('invest.upgrade_lot', { next: lv + 1, n: upCost })}
              </button>
            )}
          </>
        );
      })() : (
        <>
          <small class="hint">{t('invest.empty')}</small>
          {catalogOf(lotCityId(lot.id)).map((b) => {
            const cost = buildingCost(g, b.id);
            const needRep = g.reputation < b.minRep;
            const needMgr = !!b.needsManager && !g.staff.some((s) => s.role === 'pengelola');
            const blocked = needRep || needMgr;
            const reason = needRep
              ? `Butuh Reputasi minimal ${b.minRep} (saat ini ${Math.round(g.reputation)})`
              : needMgr
                ? 'Butuh karyawan Pengelola Kost terlebih dahulu'
                : g.finance.cash < cost
                  ? `Kas kurang · butuh ${formatRupiah(cost)}`
                  : undefined;
            return (
              <div class="card">
                <b>{b.icon} {t(`building.${b.id}`)}</b>
                <small class="hint">{t(`buildingdesc.${b.id}`)}</small>
                {needRep && <small class="neg">🔒 Butuh Reputasi {b.minRep} (saat ini {Math.round(g.reputation)})</small>}
                {needMgr && <small class="neg">🔒 Butuh karyawan Pengelola Kost</small>}
                <button
                  class="primary"
                  disabled={blocked || g.finance.cash < cost}
                  title={reason}
                  onClick={() => store.dispatch({ type: 'build_on_lot', lotId: lot.id, kind: b.id })}
                >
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
