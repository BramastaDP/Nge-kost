import { useState } from 'preact/hooks';
import { t } from '../../i18n';
import { formatDateShort, formatPeriod, formatRupiah } from '../../i18n/format';
import { periodOf } from '../../engine/calendar';
import { buildReport } from '../../systems/finance';
import { assetBreakdown } from '../../systems/invest';
import { store, useStore } from '../store';
import { NetBarChart } from './Charts';
import { UtilitiesCard } from './UtilitiesCard';
import { RentNegotiationModal } from '../modals/RentNegotiationModal';
import { Tabs } from '../Tabs';
import { LoansSheet } from '../sheets/LoansSheet';
import { InvestSheet } from '../sheets/InvestSheet';
import { SummaryPanel } from './SummaryPanel';

type FinanceTab = 'kas' | 'ringkasan' | 'pinjaman' | 'investasi' | 'pasar' | 'peringkat';

function CashPanel() {
  const s = useStore();
  const g = s.state!;
  const [negotiateInv, setNegotiateInv] = useState<string | null>(null);
  const cur = buildReport(g, periodOf(g.clock.date));
  const ab = assetBreakdown(g);
  const open = g.invoices.filter((i) => i.status === 'open');
  const reports = [...g.finance.reports].reverse().slice(0, 12);

  return (
    <section>
      <div class="card active">
        <div class="row between">
          <h3>💎 Total Aset & Kekayaan</h3>
          <span class="tag gold">{formatRupiah(ab.netWorth)}</span>
        </div>
        <div class="kv">
          <span>Kas: <b>{formatRupiah(ab.cash)}</b></span>
          <span>Total Aset: <b>{formatRupiah(ab.totalAssets)}</b></span>
          {ab.debt > 0 && <span class="neg">Utang: <b>−{formatRupiah(ab.debt)}</b></span>}
        </div>
        <small class="hint">🏠 Kost {formatRupiah(ab.kostProperty)} · 📍 Kavling {formatRupiah(ab.lots)} · 🏙️ Cabang {formatRupiah(ab.branches)}{ab.landmarks > 0 ? ` · 🏛️ Landmark ${formatRupiah(ab.landmarks)}` : ''}</small>
      </div>
      <div class="card">
        <h3>{t('fin.this_month')}</h3>
        <div class="kv">
          <span>{t('fin.income')}: <b>{formatRupiah(cur.totalIncome)}</b></span>
          <span>{t('fin.expense')}: <b>{formatRupiah(cur.totalExpense)}</b></span>
          <span>{t('fin.net')}: <b class={cur.net < 0 ? 'neg' : ''}>{formatRupiah(cur.net)}</b></span>
        </div>
      </div>

      <UtilitiesCard g={g} />

      <h3>{t('fin.invoices')}</h3>
      {open.length === 0 && <p class="hint">{t('fin.no_invoices')}</p>}
      <ul class="plain">
        {open.map((i) => {
          const ten = g.tenants[i.tenantId];
          const late = i.due.y * 10000 + i.due.m * 100 + i.due.d < g.clock.date.y * 10000 + g.clock.date.m * 100 + g.clock.date.d;
          return (
            <li class="card">
              <div class="row between">
                <b>{ten?.name}</b>
                <span class={late ? 'tag bad' : 'tag'}>{late ? t('fin.late') : t('fin.due')} {formatDateShort(i.due)}</span>
              </div>
              <div>{formatRupiah(i.amount - i.paid)} · {formatPeriod(i.period)}</div>
              <div class="row wrap">
                <button class="primary" onClick={() => setNegotiateInv(i.id)}>💬 Negosiasi</button>
                <button onClick={() => store.dispatch({ type: 'collect', invoiceId: i.id })}>{t('fin.collect')}</button>
                <button onClick={() => store.dispatch({ type: 'defer', invoiceId: i.id, days: 7 })}>{t('fin.defer')}</button>
                <button onClick={() => store.dispatch({ type: 'relief', invoiceId: i.id, pct: 0.5 })}>{t('fin.relief')}</button>
              </div>
            </li>
          );
        })}
      </ul>

      <h3>{t('fin.history')}</h3>
      {reports.length === 0 && <p class="hint">{t('fin.no_reports')}</p>}
      {reports.length >= 2 && (
        <div class="card">
          <small class="hint">{t('fin.chart_title')}</small>
          <NetBarChart reports={[...g.finance.reports].slice(-12)} />
        </div>
      )}
      {reports.length > 0 && (
        <table>
          <thead><tr><th>{t('fin.period')}</th><th>{t('fin.income')}</th><th>{t('fin.expense')}</th><th>{t('fin.net')}</th><th>{t('fin.occupancy')}</th></tr></thead>
          <tbody>
            {reports.map((r) => (
              <tr>
                <td>{formatPeriod(r.period)}</td>
                <td>{formatRupiah(r.totalIncome)}</td>
                <td>{formatRupiah(r.totalExpense)}</td>
                <td class={r.net < 0 ? 'neg' : ''}>{formatRupiah(r.net)}</td>
                <td>{r.occupancyPct}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {negotiateInv && <RentNegotiationModal invoiceId={negotiateInv} onClose={() => setNegotiateInv(null)} />}
    </section>
  );
}

export function FinancePanel({ initialTab = 'kas' }: { initialTab?: FinanceTab }) {
  const topInit = initialTab === 'pasar' || initialTab === 'peringkat' ? 'investasi' : initialTab;
  const [tab, setTab] = useState<string>(topInit);
  const investSubTab = initialTab === 'pasar' || initialTab === 'peringkat' ? initialTab : 'aset';
  return (
    <Tabs
      active={tab}
      onChange={setTab}
      tabs={[
        { id: 'kas', label: t('fin.tab_cash') },
        { id: 'ringkasan', label: t('fin.tab_summary') },
        { id: 'pinjaman', label: t('fin.tab_loans') },
        { id: 'investasi', label: t('fin.tab_invest') },
      ]}
    >
      {tab === 'ringkasan' ? (
        <SummaryPanel />
      ) : tab === 'pinjaman' ? (
        <LoansSheet />
      ) : tab === 'investasi' ? (
        <InvestSheet initialTab={investSubTab} />
      ) : (
        <CashPanel />
      )}
    </Tabs>
  );
}
