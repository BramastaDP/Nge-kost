import { useState } from 'preact/hooks';
import type { CityId } from '../../engine/types';
import { t } from '../../i18n';
import { formatPeriod, formatRupiah } from '../../i18n/format';
import { allLots, hasWorld } from '../../data/world';
import { CITY_BY_ID, branchUnlockLevel } from '../../data/cities';
import { levelOf } from '../../data/progress';
import { seasonOf } from '../../systems/cityEconomy';
import { BRANCH_MAX_LEVEL, cityBusinessBoost, branchBlocker, branchCities, branchCost, branchIncome, branchOf, branchUpgradeCost, managerWage } from '../../systems/branches';
import { competitionMult, marketAverageRent, ranking } from '../../systems/economy';
import { capexValue, holdingOf } from '../../systems/invest';
import { CITY_PROJECTS, hasLandmark, LANDMARK_IDS } from '../../systems/expansion';
import { monthlyBills, monthlyIncome } from '../Hud';
import { useStore } from '../store';
import { Tabs } from '../Tabs';
import { AssetBreakdownCard } from '../panels/AssetBreakdownCard';
import { MarketSparkLine } from '../panels/Charts';
import { LotActions } from '../panels/LotActions';

function Assets() {
  const s = useStore();
  const g = s.state!;
  return (
    <section class="stack">
      <p class="hint">{t('invest.intro')}</p>
      <AssetBreakdownCard g={g} defaultOpen />
      {(g.finance.capex ?? 0) > 0 && (() => {
        const net = monthlyIncome(g) - monthlyBills(g);
        const months = net > 0 ? Math.ceil((g.finance.capex ?? 0) / net) : null;
        return (
          <div class="card">
            <b>🏗️ {t('invest.capex')}: {formatRupiah(g.finance.capex ?? 0)}</b>
            <small class="hint">{t('invest.capex_hint', { value: capexValue(g) })}</small>
            <small class={months ? 'pos' : 'hint'}>{months ? t('invest.payback', { n: months }) : t('invest.payback_none')}</small>
          </div>
        );
      })()}
      <div class="card">
        <h3>🏛️ {t('invest.landmarks_title')}</h3>
        <small class="hint">{t('invest.landmarks_intro')}</small>
        <ul class="plain" style="margin-top:8px;">
          {LANDMARK_IDS.map((id) => {
            const def = CITY_PROJECTS[id];
            const owned = hasLandmark(g, id);
            const lv = levelOf(g.progress.xp);
            const ok = !owned && lv >= def.minLevel && g.finance.cash >= def.cost;
            const icon = id === 'bioskop' ? '🎬' : id === 'embung' ? '🏞️' : id === 'taman' ? '🌳' : id === 'futsal' ? '⚽' : id === 'yayasan' ? '🎓' : id === 'klinik' ? '🏥' : id === 'menara' ? '🗼' : '🌉';
            return (
              <li key={id} class={`card ${owned ? 'active' : ''}`}>
                <div class="row between">
                  <b>{icon} {def.name}</b>
                  <span class={`tag ${owned ? 'gold' : 'alt'}`}>{owned ? t('world.landmark_owned') : `Lv ${def.minLevel}`}</span>
                </div>
                <small class="hint">Pasif ~{formatRupiah(def.monthlyIncome)}/bln · {def.perks[1]}</small>
                {!owned && (
                  <button class="primary" disabled={!ok} onClick={() => s.dispatch({ type: 'acquire_landmark', id })}>
                    {t(`world.landmark_btn_${id}`)} · {formatRupiah(def.cost)}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </div>
      <ul class="plain">
        {allLots().map((lot) => (
          <li class={`card ${holdingOf(g, lot.id) ? 'active' : ''}`}>
            <b>{lot.name}</b>
            <LotActions g={g} lot={lot} />
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Cities({ onPondok }: { onPondok?: (cityId: CityId) => void } = {}) {
  const s = useStore();
  const g = s.state!;
  const home = CITY_BY_ID[g.meta.cityId];
  const lv = levelOf(g.progress.xp);
  return (
    <section>
      <p class="hint">{t('branch.intro')}</p>
      <div class="card active">
        <div class="row between"><b>📍 {home.name}</b><span class="tag">{t('branch.home')}</span></div>
        <small class="hint">{home.district} · {home.tagline}</small>
      </div>
      <ul class="plain">
        {branchCities(g).map((id) => {
          const c = CITY_BY_ID[id];
          const b = branchOf(g, id);
          const need = branchUnlockLevel(g.meta.cityId, id) ?? 0;
          const locked = lv < need;
          const net = b ? b.lastIncome : (() => { const f = branchIncome(g, id); return f.revenue - f.cost; })();
          const blocker = branchBlocker(g, id);
          const cost = branchCost(g, id);
          return (
            <li class={`card ${b ? 'active' : locked ? 'locked' : ''}`}>
              <div class="row between">
                <b>{locked ? '🔒' : b ? '🏠' : '📍'} {c.name}</b>
              </div>
              <small class="hint">{c.district} · {c.desc}</small>
              {(() => {
                const se = seasonOf(id, g.clock.date.m);
                if (!se) return null;
                const boost = Math.round(cityBusinessBoost(g, id) * 100);
                return (
                  <small class="hint" data-testid="city-season">
                    📅 {t(`season.name.${se.id}`)} · hunian ×{se.kost.toFixed(2).replace('.', ',')}{b && boost > 0 ? ` · bonus usaha sekitar +${boost}%` : ''}
                  </small>
                );
              })()}
              {b && (
                <button class="primary" onClick={() => (onPondok ? onPondok(id) : s.showMap(id))}>🛖 Kelola pondok{b.ops ? ` · ${b.ops.tenants.length}/${b.ops.rooms.length} terisi` : ''}</button>
              )}
              {hasWorld(id)
                ? <button class="link-btn" onClick={() => s.showMap(id)}>🗺️ Lihat peta {c.name}</button>
                : <span class="tag" title={t('branch.map_soon_hint')}>🗺️ {t('branch.map_soon')}</span>}
              <div class="kv">
                <span>{t('branch.cost')}: <b>{formatRupiah(cost)}</b></span>
                <span>{b ? t('branch.last') : t('branch.forecast')}: <b>{formatRupiah(net)}</b></span>
              </div>
              {b ? (
                <div class="stack" style="gap:6px;">
                  <div class="row wrap" style="gap:6px;">
                    <span class="tag alt">{t('branch.opened')}</span>
                    <span class="tag">{t('branch.level', { n: b.level ?? 0, max: BRANCH_MAX_LEVEL })}</span>
                    <span class={`tag ${b.manager ? 'gold' : ''}`}>{t(b.manager ? 'branch.manager_on' : 'branch.manager_off')}</span>
                  </div>
                  <div class="row wrap" style="gap:6px;">
                    <button onClick={() => s.dispatch({ type: 'branch_manager', cityId: id, hire: !b.manager })}>
                      {b.manager ? t('branch.manager_fire') : t('branch.manager_hire', { wage: managerWage(g) })}
                    </button>
                    {branchUpgradeCost(g, id) !== null ? (
                      <button class="primary" disabled={g.finance.cash < (branchUpgradeCost(g, id) ?? 0)} onClick={() => s.dispatch({ type: 'upgrade_branch', cityId: id })}>
                        {t('branch.upgrade', { n: (b.level ?? 0) + 1, cost: branchUpgradeCost(g, id)! })}
                      </button>
                    ) : <small class="hint">{t('branch.maxed')}</small>}
                  </div>
                </div>
              ) : (
                <button
                  class="primary"
                  disabled={!!blocker || g.finance.cash < cost}
                  title={locked ? t('branch.need_level', { n: need }) : undefined}
                  onClick={() => s.dispatch({ type: 'open_branch', cityId: id })}
                >
                  {locked ? t('branch.need_level', { n: need }) : `${t('branch.open')} · ${formatRupiah(cost)}`}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Market() {
  const s = useStore();
  const g = s.state!;
  const m = g.market;
  const hist = [...m.history].reverse().slice(0, 12);
  return (
    <section>
      <div class="card">
        <h3>{t('market.title')}</h3>
        <div class="row between"><b>{t('market.regime')}</b><span class={`tag ${m.regime === 'resesi' ? 'bad' : ''}`}>{t(`regime.${m.regime}`)}</span></div>
        <small class="hint">{t(`regimedesc.${m.regime}`)}</small>
        <div class="kv">
          <span>{t('market.rent_index', { n: m.rentIndex.toFixed(2) })}</span>
          <span>{t('market.demand_index', { n: m.demandIndex.toFixed(2) })}</span>
        </div>
        <span>{t('market.avg_rent', { n: Math.round(marketAverageRent(g) / 1000) * 1000 })}</span>
        <span>{t('market.competition', { n: competitionMult(g).toFixed(2) })}</span>
      </div>
      <h3>{t('market.history')}</h3>
      {m.history.length >= 2 && (
        <div class="card">
          <small class="hint">{t('market.chart_title')}</small>
          <MarketSparkLine history={[...m.history].slice(-12)} />
        </div>
      )}
      {hist.length === 0 ? <p class="hint">{t('market.no_history')}</p> : (
        <table>
          <thead><tr><th>{t('fin.period')}</th><th>×</th><th>{t('market.regime')}</th></tr></thead>
          <tbody>{hist.map((h) => <tr><td>{formatPeriod(h.period)}</td><td>{h.rentIndex.toFixed(2)}</td><td>{t(`regime.${h.regime}`)}</td></tr>)}</tbody>
        </table>
      )}
    </section>
  );
}

function Rank() {
  const s = useStore();
  const g = s.state!;
  const rows = ranking(g);
  return (
    <section>
      <p class="hint">{t('rank.hint')}</p>
      <ul class="plain">
        {rows.map((r, i) => (
          <li class={`card ${r.player ? 'active' : ''}`}>
            <div class="row between">
              <b>{i + 1}. {r.name} {r.player && <span class="tag">{t('rank.you')}</span>}</b>
              <span class="tag">{t('rank.score')} {Math.round(r.score)}</span>
            </div>
            <div class="bar wide"><span>{t('rank.score')}</span><i><b style={{ width: `${Math.round(r.score)}%` }} /></i></div>
            <div class="kv">
              <span>{t('rank.rep')}: <b>{Math.round(r.reputation)}</b></span>
              <span>{t('rank.quality')}: <b>{Math.round(r.quality)}</b></span>
              <span>{t('rank.rent')}: <b>{formatRupiah(Math.round(r.rent / 10_000) * 10_000)}</b></span>
              <span>{t('rank.occ')}: <b>{Math.round(r.occupancy * 100)}%</b></span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function InvestSheet({ initialTab = 'aset' }: { initialTab?: 'aset' | 'kota' | 'pasar' | 'peringkat' }) {
  const [tab, setTab] = useState<string>(initialTab);
  return (
    <Tabs
      active={tab}
      onChange={setTab}
      tabs={[{ id: 'aset', label: t('invest.tab_assets') }, { id: 'kota', label: t('invest.tab_cities') }, { id: 'pasar', label: t('invest.tab_market') }, { id: 'peringkat', label: t('invest.tab_rank') }]}
    >
      {tab === 'pasar' ? <Market /> : tab === 'peringkat' ? <Rank /> : tab === 'kota' ? <Cities /> : <Assets />}
    </Tabs>
  );
}
