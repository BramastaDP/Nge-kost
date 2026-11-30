import { t } from '../../i18n';
import { formatRupiah } from '../../i18n/format';
import { weeklySummary } from '../../systems/summary';
import { useStore } from '../store';

const delta = (n: number, unit = ''): string => `${n > 0 ? '+' : ''}${n}${unit}`;

/** Ringkasan 7 hari terakhir: arus kas, tren, dan saran yang bisa langsung dilakukan. */
export function SummaryPanel() {
  const s = useStore();
  const g = s.state!;
  const m = weeklySummary(g);
  if (g.clock.elapsedDays < 1) return <p class="hint">{t('sum.none')}</p>;
  const trend = (n: number): string => (n > 0 ? 'pos' : n < 0 ? 'neg' : '');
  return (
    <section class="stack">
      <p class="hint">{t('sum.intro')}</p>
      <div class="card">
        <h3>{t('sum.title')}</h3>
        <div class="kv">
          <span>{t('sum.cash_in')}: <b class="pos">{formatRupiah(m.income)}</b></span>
          <span>{t('sum.cash_out')}: <b>{formatRupiah(m.expense)}</b></span>
          <span>{t('sum.net')}: <b class={trend(m.net)}>{formatRupiah(m.net)}</b></span>
          <span>{t('sum.cash')}: <b class={trend(m.cashChange)}>{formatRupiah(m.cashChange)}</b></span>
        </div>
      </div>
      <div class="card">
        <div class="kv">
          <span>{t('sum.occupancy')}: <b>{m.occupancy.now}/{m.occupancy.rooms}</b> <small class="hint">({delta(m.occupancy.now - m.occupancy.before)})</small></span>
          <span>{t('sum.reputation')}: <b class={trend(m.reputationDelta)}>{delta(m.reputationDelta)}</b></span>
          <span>{t('sum.satisfaction')}: <b class={trend(m.satisfactionDelta)}>{delta(m.satisfactionDelta)}</b></span>
          <span>{t('sum.networth')}: <b class={trend(m.netWorthDelta)}>{formatRupiah(m.netWorthDelta)}</b></span>
          <span>{t('sum.new_tenants')}: <b>{m.newTenants}</b></span>
          <span>{t('sum.events')}: <b>{m.eventsHandled}</b></span>
          <span class={m.overdue > 0 ? 'neg' : ''}>{t('sum.overdue')}: <b>{m.overdue}</b></span>
        </div>
      </div>
      {(m.topIncome.length > 0 || m.topExpense.length > 0) && (
        <div class="card">
          <div class="row wrap" style="gap:16px;align-items:flex-start;">
            <div style="flex:1;min-width:140px;">
              <small class="hint">{t('sum.top_in')}</small>
              <ul class="plain">{m.topIncome.map((r) => <li class="row between"><span>{t(`cat.${r.category}`)}</span><b>{formatRupiah(r.amount)}</b></li>)}</ul>
            </div>
            <div style="flex:1;min-width:140px;">
              <small class="hint">{t('sum.top_out')}</small>
              <ul class="plain">{m.topExpense.map((r) => <li class="row between"><span>{t(`cat.${r.category}`)}</span><b>{formatRupiah(r.amount)}</b></li>)}</ul>
            </div>
          </div>
        </div>
      )}
      <div class="card active">
        <h3>{t('sum.advice')}</h3>
        <ul class="plain">
          {m.advice.map((a) => <li><small>• {t(a.key, a.params)}</small></li>)}
        </ul>
      </div>
    </section>
  );
}
