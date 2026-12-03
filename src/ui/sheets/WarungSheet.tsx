import { t } from '../../i18n';
import { formatRupiah } from '../../i18n/format';
import { gateOpen, GATES } from '../../data/progress';
import { WARUNG_LEVELS } from '../../data/warung';
import { isAutomationOn } from '../../systems/automation';
import { warungDailyBurn, warungForecast, warungNextCost, warungRestockCost, warungStock } from '../../systems/warung';
import { store, useStore } from '../store';

export function WarungSheet() {
  const s = useStore();
  const g = s.state!;
  const lv = g.warung.level;
  const open = gateOpen(g.progress.xp, 'warung');
  const cost = warungNextCost(g);
  const stock = Math.round(warungStock(g));
  const burn = warungDailyBurn(g);
  const daysLeft = burn > 0 ? Math.floor(stock / burn) : 99;
  const restockCost = warungRestockCost(g);
  const autoWarung = isAutomationOn(g, 'autoWarung');
  const cls = stock < 20 ? 'low' : stock < 45 ? 'mid' : '';

  return (
    <section class="stack">
      <p class="hint">{t('warung.intro')}</p>
      {lv === 0 ? <p class="hint">{t('warung.none')}</p> : (
        <>
          <div class={`card auto-card ${autoWarung ? 'active' : ''}`}>
            <div class="row between">
              <div>
                <b>🤖 Auto Restok Warung</b>
                <small class="hint">
                  {autoWarung
                    ? 'Aktif · Dagangan direstok otomatis saat < 30% & bonus omzet +8% karena barang selalu lengkap.'
                    : 'Nyalakan agar stok dagangan warung otomatis terisi sebelum kosong (+8% omzet saat terjaga).'}
                </small>
              </div>
              <button
                type="button"
                class={`auto-pill ${autoWarung ? 'on' : ''}`}
                role="switch"
                aria-checked={autoWarung}
                onClick={() => store.dispatch({ type: 'set_automation', key: 'autoWarung', on: !autoWarung })}
              >
                {autoWarung ? 'ON' : 'OFF'}
              </button>
            </div>
          </div>

          <div class="card">
            <div class="row between">
              <h3>🍜 {t(`warungl.${lv}`)}</h3>
              <span class={`tag ${stock < 20 ? 'bad' : stock >= 80 ? 'gold' : 'alt'}`}>Stok {stock}%</span>
            </div>
            <small class="hint">{t(`warungld.${lv}`)}</small>
            <div class="bar wide">
              <span>{t('stok.days_left', { n: daysLeft })}</span>
              <i><b class={cls} style={{ width: `${stock}%` }} /></i>
            </div>
            {restockCost > 0 ? (
              <button
                class="primary"
                disabled={g.finance.cash < restockCost}
                onClick={() => store.dispatch({ type: 'restock_warung' })}
              >
                📦 Restok Warung ({formatRupiah(restockCost)})
              </button>
            ) : (
              <small class="pos">✓ Stok dagangan warung penuh (100%).</small>
            )}
            <div class="kv">
              <span>{t('warung.level', { n: lv })}</span>
              <span>{t('warung.sat', { n: WARUNG_LEVELS[lv - 1]!.sat })}</span>
            </div>
            <span>{t('warung.profit', { n: g.warung.lastProfit })}</span>
            <small class="hint">{t('warung.forecast', { n: warungForecast(g) })}</small>
          </div>
        </>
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
