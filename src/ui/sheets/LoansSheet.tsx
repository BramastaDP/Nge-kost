import { useState } from 'preact/hooks';
import { t } from '../../i18n';
import { formatRupiah } from '../../i18n/format';
import { annuity, LOANS, type LoanDef } from '../../data/loans';
import { loanBlocker, loanLimit, STEP, totalDebt } from '../../systems/loans';
import { store, useStore } from '../store';

function Offer({ def }: { def: LoanDef }) {
  const s = useStore();
  const g = s.state!;
  const blocker = loanBlocker(g, def.id);
  const limit = loanLimit(g, def.id);
  const opts = [...new Set([0.25, 0.5, 0.75, 1].map((f) => Math.max(STEP, Math.floor((limit * f) / STEP) * STEP)))].filter((n) => n <= limit);
  const [amount, setAmount] = useState(0);
  const [months, setMonths] = useState(def.terms[def.terms.length > 1 ? 1 : 0]!);
  const amt = opts.includes(amount) ? amount : (opts[Math.min(1, opts.length - 1)] ?? 0);
  return (
    <li class="card">
      <b>{def.icon} {t(`loan.${def.id}`)}</b>
      <small class="hint">{t(`loandesc.${def.id}`)}</small>
      <small>{t('loan.rate', { pct: (def.rate * 100).toFixed(def.rate < 0.1 ? 2 : 0) })}</small>
      {blocker ? <small class="neg">{t(blocker)}</small> : (
        <>
          <small class="hint">{t('loan.limit', { n: limit })}</small>
          <div class="row wrap">
            <label class="stack-label">{t('loan.amount')}
              <select value={amt} onChange={(e) => setAmount(Number((e.target as HTMLSelectElement).value))}>
                {opts.map((n) => <option value={n}>{formatRupiah(n)}</option>)}
              </select>
            </label>
            {def.terms.length > 1 && (
              <label class="stack-label">{t('loan.term')}
                <select value={months} onChange={(e) => setMonths(Number((e.target as HTMLSelectElement).value))}>
                  {def.terms.map((n) => <option value={n}>{t('loan.term_n', { n })}</option>)}
                </select>
              </label>
            )}
          </div>
          <small class="hint">{t('loan.est', { n: annuity(amt, def.rate, months) })}</small>
          <button class="primary" disabled={amt < STEP} onClick={() => store.dispatch({ type: 'take_loan', kind: def.id, amount: amt, months })}>{t('loan.take')}</button>
        </>
      )}
    </li>
  );
}

export function LoansSheet() {
  const s = useStore();
  const g = s.state!;
  return (
    <section>
      <p class="hint">{t('loan.intro')}</p>
      <div class="card">
        <div class="kv">
          <span>{t('loan.credit')}: <b class={g.credit < 30 ? 'neg' : ''}>{Math.round(g.credit)}/100</b></span>
          <span>{t('loan.debt')}: <b class={totalDebt(g) > 0 ? 'neg' : ''}>{formatRupiah(totalDebt(g))}</b></span>
          <span>{t('invest.cash')}: <b>{formatRupiah(g.finance.cash)}</b></span>
        </div>
        <div class="bar wide"><span>{t('loan.credit')}</span><i><b style={{ width: `${Math.round(g.credit)}%` }} class={g.credit < 30 ? 'low' : g.credit < 60 ? 'mid' : ''} /></i></div>
      </div>
      <h3>{t('loan.title')}</h3>
      {g.loans.length === 0 && <p class="hint">{t('loan.none')}</p>}
      <ul class="plain">
        {g.loans.map((l) => (
          <li class="card">
            <div class="row between"><b>{t(`loan.${l.kind}`)}</b>{l.missed > 0 && <span class="tag bad">{t('loan.missed', { n: l.missed })}</span>}</div>
            <div class="kv">
              <span>{t('loan.remaining', { n: l.remaining })}</span>
              <span>{t('loan.installment', { n: l.installment })}</span>
              <span>{t('loan.left', { n: l.monthsLeft })}</span>
            </div>
            <div class="row wrap">
              <button disabled={g.finance.cash < l.remaining} onClick={() => store.dispatch({ type: 'repay_loan', id: l.id, amount: l.remaining })}>{t('loan.repay_all')}</button>
              {l.remaining > 5_000_000 && (
                <button disabled={g.finance.cash < 5_000_000} onClick={() => store.dispatch({ type: 'repay_loan', id: l.id, amount: 5_000_000 })}>{t('loan.repay_part', { n: 5_000_000 })}</button>
              )}
            </div>
          </li>
        ))}
      </ul>
      <h3>{t('loan.offers')}</h3>
      <ul class="plain">{LOANS.map((d) => <Offer def={d} />)}</ul>
    </section>
  );
}
