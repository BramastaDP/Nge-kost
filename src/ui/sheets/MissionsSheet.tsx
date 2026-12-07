import { useState } from 'preact/hooks';
import { t } from '../../i18n';
import { formatPeriod, formatRupiah } from '../../i18n/format';
import { COMMAND_XP, GATES, levelProgress, MAX_LEVEL, type Feature } from '../../data/progress';
import { claimableMissions, DAILY_BONUS, dailyStatuses, MISSION_GO, missionStatuses, monthlyMissionStatus, seasonalMissionStatus, weeklyMissionStatus } from '../../systems/progress';
import {
  diamondsOf,
  formatDiamonds,
  missionDiamonds,
  MONTHLY_MISSION_DIAMONDS,
  SEASONAL_MISSION_DIAMONDS,
  WEEKLY_MISSION_DIAMONDS,
} from '../../systems/diamonds';
import { AchievementsPanel } from '../panels/AchievementsPanel';
import { StoriesPanel } from '../panels/StoriesPanel';
import { Tabs } from '../Tabs';
import { OnceHint } from '../OnceHint';
import { LigaPanel } from '../panels/LigaPanel';
import { QuestsPanel } from '../panels/QuestsPanel';
import { store, useStore } from '../store';

const XP_SOURCES = ['accept_prospect', 'buy_upgrade', 'build_common', 'add_room', 'add_floor', 'open_branch'] as const;

export function MissionsSheet({ initialTab = 'misi', open }: { initialTab?: 'misi' | 'medali' | 'cerita' | 'liga' | 'seri'; open?: (sheet: string) => void }) {
  const s = useStore();
  const g = s.state!;
  const [tab, setTab] = useState<string>(initialTab);
  const lv = levelProgress(g.progress.xp);
  const rows = missionStatuses(g).sort((a, b) => Number(a.claimed) - Number(b.claimed) || Number(b.done) - Number(a.done));
  const next = (Object.keys(GATES) as Feature[]).filter((f) => GATES[f] > lv.level).sort((a, b) => GATES[a] - GATES[b])[0];
  const claimable = claimableMissions(g);
  const monthly = monthlyMissionStatus(g);
  const weekly = weeklyMissionStatus(g);
  const seasonal = seasonalMissionStatus(g);
  const daily = dailyStatuses(g);

  return (
    <Tabs
      active={tab}
      onChange={setTab}
      tabs={[
        { id: 'misi', label: t('mission.title'), badge: claimable },
        { id: 'medali', label: t('tab.medali') },
        { id: 'cerita', label: t('tab.cerita') },
        { id: 'seri', label: 'Seri' },
        { id: 'liga', label: 'Liga' },
      ]}
    >
      {tab === 'medali' ? <AchievementsPanel /> : tab === 'cerita' ? <StoriesPanel /> : tab === 'liga' ? <LigaPanel g={g} /> : tab === 'seri' ? <QuestsPanel g={g} /> : (
        <section>
          <div class="card">
            <div class="row between">
              <h3>{t('level.title', { n: lv.level })}</h3>
              {open && (
                <button type="button" onClick={() => open('berlian')} style="font-weight:800;">
                  💎 {formatDiamonds(diamondsOf(g))} · Toko →
                </button>
              )}
            </div>
            <div class="bar wide" title={`${g.progress.xp} XP`}>
              <span>{lv.level >= MAX_LEVEL ? t('level.max') : t('level.xp', { into: lv.into, need: lv.need })}</span>
              <i><b style={{ width: `${Math.round(lv.pct * 100)}%` }} /></i>
            </div>
            {next && <small class="hint">{t('level.next_unlock', { n: GATES[next], feature: t(`gate.${next}`) })}</small>}
            <details class="xp-sources">
              <summary>{t('level.sources_title')}</summary>
              <ul class="plain">
                {XP_SOURCES.map((k) => <li><small>{t(`xp.${k}`)}: <b>+{COMMAND_XP[k]} XP</b></small></li>)}
                <li><small>{t('xp.misc')}</small></li>
              </ul>
            </details>
            <small class="hint">{t('level.intro')}</small>
          </div>
          {daily.length > 0 && (
            <div class="card">
              <OnceHint id="daily_intro" title="Misi harian">Tiga tugas ringan yang berganti tiap hari. Kerjakan yang sudah biasa kamu lakukan, klaim hadiahnya, dan dapat bonus bila ketiganya selesai.</OnceHint>
              <div class="row between">
                <b>☀️ Misi Harian</b>
                <span class="tag gold">{daily.filter((x) => x.item.claimed).length}/{daily.length}</span>
              </div>
              <small class="hint">Berganti tiap hari. Selesaikan ketiganya untuk bonus Rp {DAILY_BONUS.cash.toLocaleString('id-ID')}.</small>
              <ul class="plain" style="display:grid;gap:8px;margin-top:8px;">
                {daily.map((x) => (
                  <li key={x.item.id} class="row between" style="gap:8px;align-items:center;">
                    <div style="min-width:0;flex:1;">
                      <div>{x.item.claimed ? '✅ ' : ''}{t(`daily.${x.item.id}`, { goal: x.item.goal })}</div>
                      <div class="bar wide"><span>{x.value}/{x.item.goal}</span><i><b style={{ width: `${Math.round((x.value / Math.max(1, x.item.goal)) * 100)}%` }} /></i></div>
                      <small class="hint">+Rp {x.item.cash.toLocaleString('id-ID')} · +{x.item.xp} XP</small>
                    </div>
                    {x.done && !x.item.claimed && <button class="primary" onClick={() => store.dispatch({ type: 'claim_daily_mission', id: x.item.id })}>{t('mission.claim')}</button>}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {seasonal && (
            <div class={`card ${seasonal.done && !seasonal.claimed ? 'active' : ''}`}>
              <div class="row between">
                <b>🎉 {t('mission.seasonal_title', { season: t(`season.${seasonal.mission.season}`) })}</b>
                <span class={`tag ${seasonal.claimed ? 'alt' : seasonal.done ? 'gold' : ''}`}>
                  {seasonal.claimed ? t('mission.claimed') : seasonal.done ? t('mission.ready') : t('mission.open')}
                </span>
              </div>
              <small class="hint">{t(`seasonal.${seasonal.mission.stat}`, { goal: seasonal.goal })}</small>
              <div class="bar wide">
                <span>{t('mission.progress', { v: seasonal.value, g: seasonal.goal })}</span>
                <i><b style={{ width: `${Math.round((seasonal.value / Math.max(1, seasonal.goal)) * 100)}%` }} /></i>
              </div>
              <small>{t('mission.reward', { cash: seasonal.mission.cash, xp: seasonal.mission.xp })} · <b>+{formatDiamonds(SEASONAL_MISSION_DIAMONDS)} 💎</b></small>
              {seasonal.done && !seasonal.claimed && (
                <button class="primary" onClick={() => store.dispatch({ type: 'claim_seasonal_mission' })}>{t('mission.claim')}</button>
              )}
            </div>
          )}
          {weekly && (
            <div class={`card ${weekly.done && !weekly.claimed ? 'active' : ''}`}>
              <div class="row between">
                <b>🗓️ {t('mission.weekly_title')}</b>
                <span class={`tag ${weekly.claimed ? 'alt' : weekly.done ? 'gold' : ''}`}>
                  {weekly.claimed ? t('mission.claimed') : weekly.done ? t('mission.ready') : t('mission.open')}
                </span>
              </div>
              <small class="hint">{t(`monthly.${weekly.mission.kind}`, { goal: weekly.goal })}</small>
              <div class="bar wide">
                <span>{t('mission.progress', { v: weekly.value, g: weekly.goal })}</span>
                <i><b style={{ width: `${Math.round((weekly.value / Math.max(1, weekly.goal)) * 100)}%` }} /></i>
              </div>
              <small>{t('mission.reward', { cash: weekly.mission.cash, xp: weekly.mission.xp })} · <b>+{formatDiamonds(WEEKLY_MISSION_DIAMONDS)} 💎</b></small>
              {weekly.done && !weekly.claimed && (
                <button class="primary" onClick={() => store.dispatch({ type: 'claim_weekly_mission' })}>{t('mission.claim')}</button>
              )}
            </div>
          )}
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
              <small>{t('mission.reward', { cash: monthly.mission.cash, xp: monthly.mission.xp })} · <b>+{formatDiamonds(MONTHLY_MISSION_DIAMONDS)} 💎</b></small>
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
                <small>{t('mission.reward', { cash: m.def.cash, xp: m.def.xp })} · <b>+{formatDiamonds(missionDiamonds(m.def))} 💎</b></small>
                {m.done && !m.claimed && <button class="primary" onClick={() => store.dispatch({ type: 'claim_mission', id: m.def.id })}>{t('mission.claim')}</button>}
                {!m.done && !m.claimed && MISSION_GO[m.def.id] && open && <button onClick={() => open(MISSION_GO[m.def.id]!)}>{t('mission.go')} →</button>}
              </li>
            ))}
          </ul>
          <small class="hint">{t('juragan.cash')}: {formatRupiah(g.finance.cash)}</small>
        </section>
      )}
    </Tabs>
  );
}
