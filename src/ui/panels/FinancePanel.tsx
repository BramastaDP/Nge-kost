import { useState } from 'preact/hooks';
import { t } from '../../i18n';
import { formatDateShort, formatPeriod, formatRupiah } from '../../i18n/format';
import { periodOf } from '../../engine/calendar';
import type { MonthlyReport } from '../../engine/types';
import { buildReport } from '../../systems/finance';
import { monthlyCashflowForecast, sortedCategories, splitReportExpenses } from '../../systems/cashflow';
import { store, useStore } from '../store';
import { AssetBreakdownCard } from './AssetBreakdownCard';
import { NetBarChart } from './Charts';
import { UtilitiesCard } from './UtilitiesCard';
import { RentNegotiationModal } from '../modals/RentNegotiationModal';
import { Tabs } from '../Tabs';
import { LoansSheet } from '../sheets/LoansSheet';
import { InvestSheet } from '../sheets/InvestSheet';
import { SummaryPanel } from './SummaryPanel';

type FinanceTab = 'kas' | 'ringkasan' | 'pinjaman' | 'investasi' | 'pasar' | 'peringkat';

const catLabel = (cat: string): string => {
  const key = `cat.${cat}`;
  const v = t(key);
  return v === key ? cat.replace(/_/g, ' ') : v;
};

const pctOf = (part: number, total: number): number => (total > 0 ? Math.round((part / total) * 100) : 0);

function ReportBreakdown({ report }: { report: MonthlyReport }) {
  const incRows = sortedCategories(report.income);
  const exp = splitReportExpenses(report.expense);
  const opNet = report.totalIncome - exp.operationalTotal;

  return (
    <div class="stack" style="gap:10px;">
      <div class="kv">
        <span>Masuk: <b class="pos">{formatRupiah(report.totalIncome)}</b></span>
        <span>Operasional: <b class="neg">{formatRupiah(exp.operationalTotal)}</b></span>
        {exp.capexTotal > 0 && <span>Modal / Ekspansi: <b>{formatRupiah(exp.capexTotal)}</b></span>}
        {exp.nonOpTotal > 0 && <span>Deposit Kembali: <b>{formatRupiah(exp.nonOpTotal)}</b></span>}
      </div>
      <div class="kv">
        <span>Laba Operasional: <b class={opNet < 0 ? 'neg' : 'pos'}>{opNet >= 0 ? '+' : ''}{formatRupiah(opNet)}</b></span>
        <span>Arus Kas Bersih: <b class={report.net < 0 ? 'neg' : 'pos'}>{report.net >= 0 ? '+' : ''}{formatRupiah(report.net)}</b></span>
      </div>

      <div class="cf-grid">
        <div class="cf-col">
          <div class="cf-head pos">📈 Sumber Pemasukan ({formatRupiah(report.totalIncome)})</div>
          {incRows.length === 0 ? (
            <small class="hint">Belum ada pemasukan tercatat di periode ini.</small>
          ) : (
            <ul class="plain cf-list">
              {incRows.map((r) => (
                <li key={r.category} class="cf-item">
                  <div class="row between">
                    <span>{catLabel(r.category)}</span>
                    <b class="pos">{formatRupiah(r.amount)}</b>
                  </div>
                  <div class="cf-bar">
                    <i class="in" style={{ width: `${Math.max(3, pctOf(r.amount, report.totalIncome))}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div class="cf-col">
          <div class="cf-head neg">📉 Pengeluaran Operasional ({formatRupiah(exp.operationalTotal)})</div>
          {exp.operational.length === 0 ? (
            <small class="hint">Belum ada pengeluaran operasional di periode ini.</small>
          ) : (
            <ul class="plain cf-list">
              {exp.operational.map((r) => (
                <li key={r.category} class="cf-item">
                  <div class="row between">
                    <span>{catLabel(r.category)}</span>
                    <b class="neg">{formatRupiah(r.amount)}</b>
                  </div>
                  <div class="cf-bar">
                    <i class="out" style={{ width: `${Math.max(3, pctOf(r.amount, exp.operationalTotal))}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}

          {exp.capex.length > 0 && (
            <div class="cf-capex-box">
              <div class="cf-head">🏗️ Belanja Modal / Investasi ({formatRupiah(exp.capexTotal)})</div>
              <ul class="plain cf-list">
                {exp.capex.map((r) => (
                  <li key={r.category} class="row between" style="font-size:.82rem;">
                    <span>{catLabel(r.category)}</span>
                    <b>{formatRupiah(r.amount)}</b>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {exp.nonOp.length > 0 && (
            <div class="cf-capex-box">
              <div class="cf-head">🔄 Titipan Dikembalikan ({formatRupiah(exp.nonOpTotal)})</div>
              <ul class="plain cf-list">
                {exp.nonOp.map((r) => (
                  <li key={r.category} class="row between" style="font-size:.82rem;">
                    <span>{catLabel(r.category)}</span>
                    <b>{formatRupiah(r.amount)}</b>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function CashPanel() {
  const s = useStore();
  const g = s.state!;
  const [negotiateInv, setNegotiateInv] = useState<string | null>(null);
  const [expandedMonth, setExpandedMonth] = useState<string | null>(null);
  const cur = buildReport(g, periodOf(g.clock.date));
  const forecast = monthlyCashflowForecast(g);
  const open = g.invoices.filter((i) => i.status === 'open');
  const reports = [...g.finance.reports].reverse().slice(0, 12);

  return (
    <section class="stack">
      <AssetBreakdownCard g={g} />

      {/* Proyeksi Arus Kas Rutin / Bulan (real-time) */}
      <div class="card">
        <div class="row between">
          <h3>📊 Proyeksi Arus Kas Rutin / Bulan</h3>
          <span class={`tag ${forecast.net < 0 ? 'bad' : 'gold'}`}>
            {forecast.net >= 0 ? '+' : ''}{formatRupiah(forecast.net)}/bln
          </span>
        </div>
        <small class="hint">
          Perkiraan pemasukan &amp; tagihan rutin tiap bulan saat ini (tidak mencampur biaya bangun/renovasi 1× bayar).
        </small>
        <div class="cf-grid">
          <div class="cf-col">
            <div class="cf-head pos">💚 Estimasi Masuk ({formatRupiah(forecast.totalIncome)})</div>
            {forecast.income.length === 0 ? (
              <small class="hint">Belum ada sumber pemasukan rutin aktif.</small>
            ) : (
              <ul class="plain cf-list">
                {forecast.income.map((row) => (
                  <li key={row.id} class="cf-item">
                    <div class="row between">
                      <span>{row.label}</span>
                      <b class="pos">+{formatRupiah(row.amount)}</b>
                    </div>
                    {row.detail && <small class="hint">{row.detail} · {pctOf(row.amount, forecast.totalIncome)}%</small>}
                    <div class="cf-bar">
                      <i class="in" style={{ width: `${Math.max(3, pctOf(row.amount, forecast.totalIncome))}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div class="cf-col">
            <div class="cf-head neg">🔻 Estimasi Keluar Rutin ({formatRupiah(forecast.totalExpense)})</div>
            {forecast.expense.length === 0 ? (
              <small class="hint">Belum ada pengeluaran rutin.</small>
            ) : (
              <ul class="plain cf-list">
                {forecast.expense.map((row) => (
                  <li key={row.id} class="cf-item">
                    <div class="row between">
                      <span>{row.label}</span>
                      <b class="neg">−{formatRupiah(row.amount)}</b>
                    </div>
                    {row.detail && <small class="hint">{row.detail} · {pctOf(row.amount, forecast.totalExpense)}%</small>}
                    <div class="cf-bar">
                      <i class="out" style={{ width: `${Math.max(3, pctOf(row.amount, forecast.totalExpense))}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      {/* Realisasi Kas Bulan Berjalan */}
      <div class="card">
        <div class="row between">
          <h3>📒 {t('fin.this_month')} · {formatPeriod(cur.period)}</h3>
          <span class={`tag ${cur.net < 0 ? 'bad' : 'alt'}`}>Kas: {formatRupiah(g.finance.cash)}</span>
        </div>
        <ReportBreakdown report={cur} />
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
        <div class="stack" style="gap:8px;">
          <small class="hint">Ketuk bulan mana saja untuk membuka rincian sumber pemasukan &amp; pengeluarannya.</small>
          <ul class="plain">
            {reports.map((r) => {
              const isOpen = expandedMonth === r.period;
              const exp = splitReportExpenses(r.expense);
              const opNet = r.totalIncome - exp.operationalTotal;
              return (
                <li key={r.period} class={`card ${isOpen ? 'active' : ''}`}>
                  <button
                    type="button"
                    class="hist-toggle"
                    aria-expanded={isOpen}
                    onClick={() => setExpandedMonth(isOpen ? null : r.period)}
                  >
                    <div class="row between" style="width:100%;">
                      <b>{isOpen ? '▼' : '▶'} {formatPeriod(r.period)}</b>
                      <span class="tag alt">Hunian {r.occupancyPct}%</span>
                    </div>
                    <div class="kv" style="margin-top:4px;">
                      <span>Masuk: <b class="pos">{formatRupiah(r.totalIncome)}</b></span>
                      <span>Keluar: <b class="neg">{formatRupiah(r.totalExpense)}</b></span>
                      <span>Laba Op.: <b class={opNet < 0 ? 'neg' : 'pos'}>{opNet >= 0 ? '+' : ''}{formatRupiah(opNet)}</b></span>
                    </div>
                  </button>
                  {isOpen && (
                    <div style="margin-top:8px;padding-top:8px;border-top:1px solid var(--line);">
                      <ReportBreakdown report={r} />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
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
