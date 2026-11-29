import { useState } from 'preact/hooks';
import { t } from '../../i18n';
import { formatPeriod, formatRupiah } from '../../i18n/format';
import { GATES, levelProgress, MAX_LEVEL, type Feature } from '../../data/progress';
import { challengeProgress } from '../../systems/challenges';
import { claimableMissions, missionStatuses, monthlyMissionStatus } from '../../systems/progress';
import { AchievementsPanel } from '../panels/AchievementsPanel';
import { StoriesPanel } from '../panels/StoriesPanel';
import { Tabs } from '../Tabs';
import { store, useStore } from '../store';

export function MissionsSheet({ initialTab = 'misi' }: { initialTab?: 'misi' | 'medali' | 'cerita' }) {
  const s = useStore();
  const g = s.state!;
  const [tab, setTab] = useState<string>(initialTab);
  const lv = levelProgress(g.progress.xp);
  const rows = missionStatuses(g).sort((a, b) => Number(a.claimed) - Number(b.claimed) || Number(b.done) - Number(a.done));
  const next = (Object.keys(GATES) as Feature[]).filter((f) => GATES[f] > lv.level).sort((a, b) => GATES[a] - GATES[b])[0];
  const claimable = claimableMissions(g);
  const ch = challengeProgress(g);
  const monthly = monthlyMissionStatus(g);

  return (
    <Tabs
      active={tab}
      onChange={setTab}
      tabs={[
        { id: 'misi', label: t('mission.title'), badge: claimable },
        { id: 'medali', label: t('tab.medali') },
        { id: 'cerita', label: t('tab.cerita') },
      ]}
    >
      {tab === 'medali' ? <AchievementsPanel /> : tab === 'cerita' ? <StoriesPanel /> : (
        <section>
          {ch && (
            <div class={`card ${ch.status === 'won' ? 'active' : ''}`}>
              <div class="row between">
                <b>🏁 {t(`challenge.${ch.def.id}`)}</b>
                <span class={`tag ${ch.status === 'won' ? 'gold' : ch.status === 'lost' ? 'bad' : 'alt'}`}>
                  {t(`challenge.status.${ch.status}`)}
                </span>
              </div>
              <small class="hint">{t(`challengedesc.${ch.def.id}`)}</small>
              <div class="bar wide">
                <span>{ch.value}</span>
                <i><b style={{ width: `${ch.pct}%` }} /></i>
              </div>
              <small class="hint">{t('challenge.days_left', { days: ch.daysLeft })}</small>
            </div>
          )}
          <div class="card">
            <h3>{t('level.title', { n: lv.level })}</h3>
            <div class="bar wide" title={`${g.progress.xp} XP`}>
              <span>{lv.level >= MAX_LEVEL ? t('level.max') : t('level.xp', { into: lv.into, need: lv.need })}</span>
              <i><b style={{ width: `${Math.round(lv.pct * 100)}%` }} /></i>
            </div>
            {next && <small class="hint">{t(`gate.${next}`)}: {t('level.locked', { n: GATES[next] })}</small>}
            <small class="hint">{t('level.intro')}</small>
          </div>
          {monthly && (
            <div class={`card ${monthly.done && !monthly.claimed ? 'active' : ''}`}>
              <div class="row between">
                <b>📅 {t('mission.monthly_title')} · {formatPeriod(monthly.mission.period)}</b>
                <span class={`tag ${monthly.claimed ? 'alt' : monthly.done ? 'gold' : ''}`}>
                  {monthly.claimed ? t('mission.claimed') : monthly.done ? t('mission.ready') : t('mission.open')}
                </span>
              </div>
              <small class="hint">{t(`monthly.${monthly.mission.kind}`, { goal: monthly.goal })}</small>
              <div class="bar wide">
                <span>
                  {monthly.mission.kind === 'profit'
                    ? `${formatRupiah(monthly.value)} / ${formatRupiah(monthly.goal)}`
                    : t('mission.progress', { v: monthly.value, g: monthly.goal })}
                </span>
                <i><b style={{ width: `${Math.round((monthly.value / Math.max(1, monthly.goal)) * 100)}%` }} /></i>
              </div>
              <small>{t('mission.reward', { cash: monthly.mission.cash, xp: monthly.mission.xp })}</small>
              {monthly.done && !monthly.claimed && (
                <button class="primary" onClick={() => store.dispatch({ type: 'claim_monthly_mission' })}>{t('mission.claim')}</button>
              )}
            </div>
          )}
          <p class="hint">{t('mission.intro')}</p>
          <ul class="plain">
            {rows.map((m) => (
              <li class={`card ${m.done && !m.claimed ? 'active' : ''}`}>
                <div class="row between">
                  <b>{t(`mission.${m.def.id}`)}</b>
                  <span class={`tag ${m.claimed ? 'alt' : ''}`}>{m.claimed ? t('mission.claimed') : m.done ? t('mission.ready') : t('mission.open')}</span>
                </div>
                <small class="hint">{t(`missiondesc.${m.def.id}`)}</small>
                <div class="bar wide">
                  <span>{m.def.id === 'kas_30jt' || m.def.id === 'kekayaan_100jt' ? '' : t('mission.progress', { v: m.value, g: m.goal })}</span>
                  <i><b style={{ width: `${Math.round((m.value / m.goal) * 100)}%` }} /></i>
                </div>
                <small>{t('mission.reward', { cash: m.def.cash, xp: m.def.xp })}</small>
                {m.done && !m.claimed && <button class="primary" onClick={() => store.dispatch({ type: 'claim_mission', id: m.def.id })}>{t('mission.claim')}</button>}
              </li>
            ))}
          </ul>
          <small class="hint">{t('juragan.cash')}: {formatRupiah(g.finance.cash)}</small>
        </section>
      )}
    </Tabs>
  );
}
