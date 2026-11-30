import { useState } from 'preact/hooks';
import { t } from '../../i18n';
import { formatDateShort, formatRupiah } from '../../i18n/format';
import { findRoom } from '../../engine/helpers';
import { moodOf, TenantAvatar } from '../scene/Avatar';
import { store, useStore } from '../store';
import { Tabs } from '../Tabs';
import { GatheringsPanel } from './GatheringsPanel';
import { RelationsPanel } from './RelationsPanel';
import { TenantDetail } from './TenantDetail';

export function TenantsPanel({ initialTab = 'daftar', initialQuery = '' }: { initialTab?: 'daftar' | 'hubungan' | 'acara'; initialQuery?: string }) {
  const s = useStore();
  const g = s.state!;
  const [tab, setTab] = useState<string>(initialTab);
  const [q, setQ] = useState(initialQuery);
  const [showAlumni, setShowAlumni] = useState(false);
  const list = Object.values(g.tenants)
    .filter((x) => (showAlumni ? x.status === 'pindah' : x.status !== 'pindah'))
    .filter((x) => x.name.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name));

  const body = (
    <section>
      <div class="row">
        <input type="search" placeholder={t('tenants.search')} value={q} onInput={(e) => setQ((e.target as HTMLInputElement).value)} />
        <label class="check"><input type="checkbox" checked={showAlumni} onChange={() => setShowAlumni(!showAlumni)} /> {t('tenants.alumni')}</label>
      </div>
      {list.length === 0 && <p class="hint">{t('tenants.none')}</p>}
      <ul class="plain">
        {list.map((x) => {
          const room = x.roomId ? findRoom(g, x.roomId) : null;
          const owed = g.invoices.filter((i) => i.tenantId === x.id && i.status === 'open').reduce((a, i) => a + i.amount - i.paid, 0);
          return (
            <li class="card tenant">
              <div class="row between">
                <span class="row">
                  <TenantAvatar id={x.id} gender={x.gender} religion={x.religion} occupation={x.occupation} size={38} mood={x.status === 'pindah' ? undefined : x.satisfaction} />
                  <b>{x.name}</b>
                </span>
                <span class="tag">{t(`status.${x.status}`)}</span>
              </div>
              <small class="hint">
                {t(`occupation.${x.occupation}`)} · {t(`region.${x.region}`)} · {t(`religion.${x.religion}`)} · {x.age} {t('tenants.years')}
              </small>
              <div class="kv">
                <span>{t('tenants.room')}: <b>{room?.name ?? '-'}</b></span>
                <span>{t('tenants.rent')}: <b>{formatRupiah(x.rent)}</b></span>
                <span>{t('tenants.since')}: <b>{formatDateShort(x.moveIn)}</b></span>
                <span class={`mood-chip mood-${moodOf(x.satisfaction)}`}>{t('tenants.satisfaction')}: <b>{Math.round(x.satisfaction)}%</b></span>
                {owed > 0 && <span class="neg">{t('tenants.owed')}: <b>{formatRupiah(owed)}</b></span>}
                {x.leaveOn && <span>{t('tenants.leaves')}: <b>{formatDateShort(x.leaveOn)}</b> ({t(`reason.${x.leaveReason ?? 'pindah_kerja'}`)})</span>}
              </div>
              <details>
                <summary>{t('tenants.detail')}</summary>
                <TenantDetail g={g} x={x} />
              </details>
              {x.status === 'tinggal' && (
                <button class="danger" onClick={() => { if (confirm(t('tenants.evict_confirm', { name: x.name }))) store.dispatch({ type: 'evict', tenantId: x.id }); }}>
                  {t('tenants.evict')}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );

  return (
    <Tabs
      active={tab}
      onChange={setTab}
      tabs={[{ id: 'daftar', label: t('tab.daftar') }, { id: 'hubungan', label: t('tab.hubungan') }, { id: 'acara', label: t('tab.acara') }]}
    >
      {tab === 'hubungan' ? <RelationsPanel /> : tab === 'acara' ? <GatheringsPanel /> : body}
    </Tabs>
  );
}
