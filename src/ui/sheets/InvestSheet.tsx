import { useState } from 'preact/hooks';
import { t } from '../../i18n';
import { formatPeriod, formatRupiah } from '../../i18n/format';
import { LOTS } from '../../data/world';
import { competitionMult, marketAverageRent, ranking } from '../../systems/economy';
import { holdingOf, netWorth, totalAssets } from '../../systems/invest';
import { totalDebt } from '../../systems/loans';
import { useStore } from '../store';
import { Tabs } from '../Tabs';
import { MarketSparkLine } from '../panels/Charts';
import { LotActions } from '../panels/LotActions';

function Assets() {
  const s = useStore();
  const g = s.state!;
  return (
    <section>
      <p class="hint">{t('invest.intro')}</p>
      <div class="card">
        <h3>{t('invest.networth')}: {formatRupiah(netWorth(g))}</h3>
        <div class="kv">
          <span>{t('invest.cash')}: <b>{formatRupiah(g.finance.cash)}</b></span>
          <span>{t('invest.assets')}: <b>{formatRupiah(totalAssets(g))}</b></span>
          <span class={totalDebt(g) > 0 ? 'neg' : ''}>{t('invest.debt')}: <b>{formatRupiah(totalDebt(g))}</b></span>
        </div>
      </div>
      <ul class="plain">
        {LOTS.map((lot) => (
          <li class={`card ${holdingOf(g, lot.id) ? 'active' : ''}`}>
            <b>{lot.name}</b>
            <LotActions g={g} lot={lot} />
          </li>
        ))}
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

export function InvestSheet({ initialTab = 'aset' }: { initialTab?: 'aset' | 'pasar' | 'peringkat' }) {
  const [tab, setTab] = useState<string>(initialTab);
  return (
    <Tabs
      active={tab}
      onChange={setTab}
      tabs={[{ id: 'aset', label: t('invest.tab_assets') }, { id: 'pasar', label: t('invest.tab_market') }, { id: 'peringkat', label: t('invest.tab_rank') }]}
    >
      {tab === 'pasar' ? <Market /> : tab === 'peringkat' ? <Rank /> : <Assets />}
    </Tabs>
  );
}
