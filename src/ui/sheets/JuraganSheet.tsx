import { useState } from 'preact/hooks';
import { t } from '../../i18n';
import { formatRupiah } from '../../i18n/format';
import { allRooms, livingTenants } from '../../engine/helpers';
import { netWorth } from '../../systems/invest';
import { juraganStyle } from '../../systems/legacy';
import { useStore } from '../store';
import { Tabs } from '../Tabs';
import { CareerPanel } from '../panels/CareerPanel';
import { JournalPanel } from '../panels/JournalPanel';
import { LegacyPanel } from '../panels/LegacyPanel';
import { ReputationPanel } from '../panels/ReputationPanel';
import { RulesPanel } from '../panels/RulesPanel';
import { StaffPanel } from '../panels/StaffPanel';

export function JuraganSheet({
  initialTab = 'profil',
}: {
  initialTab?: 'profil' | 'karier' | 'catatan' | 'warisan' | 'reputasi' | 'aturan' | 'karyawan';
}) {
  const s = useStore();
  const g = s.state!;
  const [tab, setTab] = useState<string>(initialTab);
  const rooms = allRooms(g);
  const occ = rooms.filter((r) => r.tenantId).length;
  const alumni = Object.values(g.tenants).filter((x) => x.status === 'pindah').length;
  const violations = livingTenants(g).reduce((a, x) => a + x.openViolations.length, 0);
  const style = juraganStyle(g);

  return (
    <Tabs
      active={tab}
      onChange={setTab}
      tabs={[
        { id: 'profil', label: t('side.juragan') },
        { id: 'karier', label: t('career.title') },
        { id: 'catatan', label: t('tab.catatan') },
        { id: 'warisan', label: t('tab.warisan') },
        { id: 'reputasi', label: t('tab.reputasi') },
        { id: 'aturan', label: t('tab.aturan'), badge: violations },
        { id: 'karyawan', label: t('tab.karyawan') },
      ]}
    >
      {tab === 'karier' ? <CareerPanel />
        : tab === 'catatan' ? <JournalPanel />
        : tab === 'warisan' ? <LegacyPanel />
          : tab === 'reputasi' ? <ReputationPanel />
            : tab === 'aturan' ? <RulesPanel />
              : tab === 'karyawan' ? <StaffPanel />
                : (
                  <section class="stack">
                    <div class="card">
                      <h3>{g.player.name}</h3>
                      <div class="kv">
                        <span>{t('juragan.reputation')}: <b>{Math.round(g.reputation)}/100</b></span>
                        <span>{t('juragan.days')}: <b>{g.clock.elapsedDays}</b></span>
                        <span>{t('juragan.rooms')}: <b>{occ}/{rooms.length}</b></span>
                        <span>{t('juragan.tenants')}: <b>{livingTenants(g).length}</b></span>
                        <span>{t('juragan.alumni')}: <b>{alumni}</b></span>
                        <span>{t('juragan.cash')}: <b>{formatRupiah(g.finance.cash)}</b></span>
                        <span>{t('juragan.networth')}: <b>{formatRupiah(netWorth(g))}</b></span>
                      </div>
                    </div>

                    <div class="card">
                      <div class="row between">
                        <h3>{t('juragan.style_title')}</h3>
                        <span class="tag gold">{t(`style.${style.id}`)}</span>
                      </div>
                      <small class="hint">{t(`styledesc.${style.id}`)}</small>
                      <div class="bar wide"><span>{t('juragan.style_warmth')}</span><i><b style={{ width: `${style.warmth}%` }} /></i></div>
                      <div class="bar wide"><span>{t('juragan.style_discipline')}</span><i><b style={{ width: `${style.discipline}%` }} /></i></div>
                      <div class="bar wide"><span>{t('juragan.style_business')}</span><i><b style={{ width: `${style.business}%` }} /></i></div>
                      <small class="hint">
                        {t('legacy.generation', { n: g.legacy.generation })}
                        {g.legacy.perks.length > 0 && ` · ${g.legacy.perks.map((p) => t(`perk.${p}`)).join(', ')}`}
                      </small>
                    </div>
                  </section>
                )}
    </Tabs>
  );
}
