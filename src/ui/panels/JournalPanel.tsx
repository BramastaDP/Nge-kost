import { useState } from 'preact/hooks';
import { monthsBetween } from '../../engine/calendar';
import { bondOf } from '../../engine/helpers';
import { t } from '../../i18n';
import { formatDateShort, formatRupiah } from '../../i18n/format';
import { alumniSummary } from '../../systems/journal';
import { useStore } from '../store';

export function JournalPanel() {
  const s = useStore();
  const g = s.state!;
  const [sub, setSub] = useState<'kronik' | 'alumni'>('kronik');
  const sum = alumniSummary(g);
  const entries = [...g.journal.entries].reverse();
  const alumni = Object.values(g.tenants)
    .filter((x) => x.status === 'pindah')
    .reverse();

  return (
    <section class="stack">
      <div class="card">
        <h3>{t('journal.summary_title')}</h3>
        <div class="kv">
          <span>{t('journal.total_tenants')}: <b>{sum.totalTenants}</b></span>
          <span>{t('journal.good_leaves')}: <b>{sum.goodLeaves}</b></span>
          <span>{t('journal.bad_leaves')}: <b>{sum.badLeaves}</b></span>
          {sum.longestTenantName && (
            <span>{t('journal.longest')}: <b>{sum.longestTenantName} ({sum.longestStayMonths} {t('journal.months')})</b></span>
          )}
          {sum.bestMonthlyPeriod && (
            <span>{t('journal.best_month')}: <b>{formatRupiah(sum.bestMonthlyNet)} ({sum.bestMonthlyPeriod})</b></span>
          )}
        </div>
      </div>

      <div class="seg" role="tablist">
        <button type="button" class={sub === 'kronik' ? 'on' : ''} onClick={() => setSub('kronik')}>
          {t('journal.tab_kronik')} ({entries.length})
        </button>
        <button type="button" class={sub === 'alumni' ? 'on' : ''} onClick={() => setSub('alumni')}>
          {t('journal.tab_alumni')} ({alumni.length})
        </button>
      </div>

      {sub === 'kronik' ? (
        entries.length === 0 ? (
          <p class="hint">{t('journal.empty')}</p>
        ) : (
          <ul class="plain">
            {entries.map((e) => (
              <li class="card">
                <div class="row between">
                  <small class="hint">{formatDateShort(e.date)}</small>
                  <span class="tag alt">{t(`jkind.${e.kind}`)}</span>
                </div>
                <small>{t(e.textKey, e.params)}</small>
              </li>
            ))}
          </ul>
        )
      ) : alumni.length === 0 ? (
        <p class="hint">{t('journal.no_alumni')}</p>
      ) : (
        <ul class="plain">
          {alumni.map((x) => {
            const stayed = Math.max(1, monthsBetween(x.moveIn, x.leaveOn ?? g.clock.date));
            const bond = Math.round(bondOf(x, x.leaveOn ?? g.clock.date));
            return (
              <li class="card">
                <div class="row between">
                  <b>{x.name}</b>
                  <span class={`tag ${x.leaveReason === 'kabur' || x.leaveReason === 'diusir' ? 'bad' : 'alt'}`}>
                    {x.leaveReason ? t(`reason.${x.leaveReason}`) : '-'}
                  </span>
                </div>
                <small class="hint">
                  {t(`occupation.${x.occupation}`)} · {t(`region.${x.region}`)} · {stayed} {t('journal.months')} · {t('tenants.bond')}: {bond}
                </small>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
