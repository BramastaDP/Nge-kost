import { t } from '../../i18n';
import { formatRupiah } from '../../i18n/format';
import { findRoom } from '../../engine/helpers';
import { collectionsOverview, type CollectionRow } from '../../systems/billing';
import { store, useStore } from '../store';

/** Penagihan: uang yang bisa diambil sekarang, yang sudah dijanjikan, dan jadwal uang masuk berikutnya. */
export function CollectSheet() {
  const g = useStore().state!;
  const o = collectionsOverview(g);
  const total = o.dueNow.reduce((a, r) => a + r.amount, 0);
  const row = (r: CollectionRow, tag: string) => (
    <li class="card row between">
      <span>
        <b>{r.name}</b> <small class="hint">{findRoom(g, r.roomId)?.name}</small>
        <br /><small class="hint">{tag}</small>
      </span>
      <b>{formatRupiah(r.amount)}</b>
    </li>
  );
  const when = (days: number): string => (days <= 0 ? t('collect.today') : t('collect.in_days', { n: days }));
  return (
    <section class="stack">
      <div class="card active">
        <div class="row between"><b>{t('collect.now')}</b><b>{formatRupiah(total)}</b></div>
        {o.dueNow.length === 0 ? <small class="hint">{t('collect.none_now')}</small> : (
          <button class="primary" onClick={() => store.dispatch({ type: 'collect_all' })}>{t('collect.collect_all', { cost: total })}</button>
        )}
      </div>
      {o.dueNow.length > 0 && <ul class="plain">{o.dueNow.map((r) => row(r, r.days > 0 ? t('collect.late', { n: r.days }) : t('collect.due_today')))}</ul>}
      {o.promised.length > 0 && <>
        <h4 class="inbox-day">{t('collect.promised')}</h4>
        <ul class="plain">{o.promised.map((r) => row(r, `${t('collect.pays')} ${when(r.days)}`))}</ul>
      </>}
      <h4 class="inbox-day">{t('collect.upcoming')}</h4>
      {o.upcoming.length === 0 ? <p class="hint">{t('collect.no_tenants')}</p> : <ul class="plain">{o.upcoming.map((r) => row(r, `${t('collect.due')} ${when(r.days)}`))}</ul>}
      <small class="hint">{t('collect.tip')}</small>
    </section>
  );
}
