import { useState } from 'preact/hooks';
import { t } from '../../i18n';
import { formatRupiah } from '../../i18n/format';
import { CITY_BY_ID } from '../../data/cities';
import { BUILDING_BY_ID, LOT_MAX_LEVEL } from '../../data/invest';
import type { AutomationKey } from '../../engine/types';
import { allAutomationOn, isAutomationOn, restockEverythingCost } from '../../systems/automation';
import { branchIncome } from '../../systems/branches';
import { CITY_PROJECTS, hasLandmark } from '../../systems/expansion';
import {
  buildingIncome,
  businessDailyBurn,
  businessRestockCost,
  businessStock,
  lotById,
  lotLevelOf,
  lotUpgradeCost,
} from '../../systems/invest';
import { autoRentOn } from '../../systems/reprice';
import { warungForecast, warungRestockCost, warungStock } from '../../systems/warung';
import { store, useStore } from '../store';
import { Tabs } from '../Tabs';
import { StokSheet } from './StokSheet';
import { WarungSheet } from './WarungSheet';

function SemuaUsahaPanel() {
  const s = useStore();
  const g = s.state!;
  const allOn = allAutomationOn(g);
  const restockAllTotal = restockEverythingCost(g);
  const builtLots = g.holdings.filter((h) => !!h.building);
  const ownedLandmarks = (['bioskop', 'jembatan'] as const).filter((id) => hasLandmark(g, id));

  const autoRows: { key: AutomationKey | 'autoRent'; icon: string; title: string; desc: string; on: boolean }[] = [
    {
      key: 'autoSupply',
      icon: '⚡',
      title: 'Auto Isi Ulang Stok Kost',
      desc: 'Token Listrik, Galon Air, & Gas Elpiji diisi otomatis saat < 25%.',
      on: isAutomationOn(g, 'autoSupply'),
    },
    {
      key: 'autoWarung',
      icon: '🍜',
      title: 'Auto Restok Warung',
      desc: 'Dagangan warung otomatis terisi saat < 30% (+8% omzet barang lengkap).',
      on: isAutomationOn(g, 'autoWarung'),
    },
    {
      key: 'autoBusinesses',
      icon: '🏪',
      title: 'Auto Restok Semua Usaha Kavling',
      desc: 'Laundry, Minimarket, Kafe, Kontrakan, & Cabang otomatis direstok saat < 30% (+8% omzet).',
      on: isAutomationOn(g, 'autoBusinesses'),
    },
    {
      key: 'autoCare',
      icon: '🧹',
      title: 'Auto Rawat & Perbaiki Kamar',
      desc: 'Kamar kotor atau rusak (< 50%) dibersihkan & diperbaiki otomatis dari kas.',
      on: isAutomationOn(g, 'autoCare'),
    },
    {
      key: 'autoCollect',
      icon: '💰',
      title: 'Auto Tagih Sewa',
      desc: 'Tagihan sewa yang jatuh tempo otomatis ditagih setiap hari.',
      on: isAutomationOn(g, 'autoCollect'),
    },
    {
      key: 'autoRent',
      icon: '🏷️',
      title: 'Auto Sesuaikan Harga Sewa',
      desc: 'Tarif sewa kamar otomatis naik saat fasilitas kamar ditingkatkan.',
      on: autoRentOn(g),
    },
  ];

  const toggleRow = (key: AutomationKey | 'autoRent', cur: boolean) => {
    if (key === 'autoRent') store.dispatch({ type: 'set_auto_rent', on: !cur });
    else store.dispatch({ type: 'set_automation', key, on: !cur });
  };

  return (
    <section class="stack">
      {/* Pusat Otomasi Usaha */}
      <div class={`card auto-card ${allOn ? 'active' : ''}`}>
        <div class="row between">
          <div>
            <b>⚙️ Pusat Otomasi Usaha &amp; Kost</b>
            <small class="hint">Atur semua fitur otomatis sekali klik agar usaha jalan mulus tanpa repot.</small>
          </div>
          <button
            type="button"
            class={allOn ? '' : 'primary'}
            onClick={() => store.dispatch({ type: 'set_automation', key: 'all', on: !allOn })}
          >
            {allOn ? 'Matikan Semua' : '⚡ Aktifkan Semua'}
          </button>
        </div>
        <div class="auto-list">
          {autoRows.map((row) => (
            <div key={row.key} class="auto-row">
              <div>
                <b>{row.icon} {row.title}</b>
                <small class="hint">{row.desc}</small>
              </div>
              <button
                type="button"
                class={`auto-pill ${row.on ? 'on' : ''}`}
                role="switch"
                aria-checked={row.on}
                onClick={() => toggleRow(row.key, row.on)}
              >
                {row.on ? 'ON' : 'OFF'}
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Tombol Restok Semua Usaha sekaligus */}
      {restockAllTotal > 0 && (
        <button
          class="primary"
          disabled={g.finance.cash < restockAllTotal}
          onClick={() => store.dispatch({ type: 'restock_everything' })}
        >
          📦 Restok Semua Stok &amp; Usaha ({formatRupiah(restockAllTotal)})
        </button>
      )}

      {/* Daftar Semua Usaha Aktif */}
      <h3 class="aset-h">🏢 Daftar Semua Usaha Aktif</h3>
      {g.warung.level === 0 && builtLots.length === 0 && g.branches.length === 0 && ownedLandmarks.length === 0 && (
        <div class="card">
          <small class="hint">Belum ada usaha tambahan yang berdiri. Bangun Warung (Lv 3), beli Kavling &amp; bangun Laundry/Minimarket/Kafe (Lv 5), atau buka Cabang (Lv 8) untuk menambah pendapatan pasif!</small>
        </div>
      )}

      <ul class="plain">
        {g.warung.level > 0 && (() => {
          const st = Math.round(warungStock(g));
          const rc = warungRestockCost(g);
          const cls = st < 20 ? 'low' : st < 45 ? 'mid' : '';
          return (
            <li class="card">
              <div class="row between">
                <b>🍜 {t(`warungl.${g.warung.level}`)} (Lv {g.warung.level})</b>
                <span class={`tag ${st < 20 ? 'bad' : st >= 80 ? 'gold' : 'alt'}`}>Stok {st}%</span>
              </div>
              <small class="hint">Perkiraan laba bersih ~{formatRupiah(warungForecast(g))}/bln</small>
              <div class="bar wide">
                <span>Stok dagangan</span>
                <i><b class={cls} style={{ width: `${st}%` }} /></i>
              </div>
              {rc > 0 && (
                <button class="primary" disabled={g.finance.cash < rc} onClick={() => store.dispatch({ type: 'restock_warung' })}>
                  📦 Restok Warung ({formatRupiah(rc)})
                </button>
              )}
            </li>
          );
        })()}

        {builtLots.map((h) => {
          const lot = lotById(h.lotId);
          const def = BUILDING_BY_ID[h.building!];
          const lv = lotLevelOf(h);
          const st = Math.round(businessStock(h));
          const burn = businessDailyBurn(h);
          const daysLeft = burn > 0 ? Math.floor(st / burn) : 99;
          const rc = businessRestockCost(g, h);
          const upCost = lv < LOT_MAX_LEVEL ? lotUpgradeCost(g, h) : 0;
          const inc = buildingIncome(g, h.building!, 0, lv);
          const net = inc.revenue - inc.cost;
          const cls = st < 20 ? 'low' : st < 45 ? 'mid' : '';
          return (
            <li key={h.id} class="card">
              <div class="row between">
                <b>{def.icon} {t(`building.${h.building}`)} · Lv {lv}</b>
                <span class={`tag ${st < 20 ? 'bad' : st >= 80 ? 'gold' : 'alt'}`}>Stok {st}%</span>
              </div>
              <small class="hint">{lot?.name ?? h.lotId} · Estimasi bersih ~{formatRupiah(net)}/bln</small>
              <div class="bar wide">
                <span>{t('stok.days_left', { n: daysLeft })}</span>
                <i><b class={cls} style={{ width: `${st}%` }} /></i>
              </div>
              <div class="row wrap">
                {rc > 0 && (
                  <button class="primary" disabled={g.finance.cash < rc} onClick={() => store.dispatch({ type: 'restock_business', lotId: h.lotId })}>
                    📦 Restok ({formatRupiah(rc)})
                  </button>
                )}
                {upCost > 0 && (
                  <button disabled={g.finance.cash < upCost} onClick={() => store.dispatch({ type: 'upgrade_lot', lotId: h.lotId })}>
                    ⬆️ Upgrade Lv {lv + 1} ({formatRupiah(upCost)})
                  </button>
                )}
              </div>
            </li>
          );
        })}

        {g.branches.map((b) => {
          const city = CITY_BY_ID[b.cityId];
          const inc = branchIncome(g, b.cityId);
          return (
            <li key={b.cityId} class="card active">
              <div class="row between">
                <b>🏙️ Cabang {city.name} · Lv {b.level ?? 0}</b>
                <span class="tag gold">{b.manager ? '✓ Ada Manajer' : 'Tanpa Manajer'}</span>
              </div>
              <small class="hint">Estimasi bersih ~{formatRupiah(inc.revenue - inc.cost)}/bln</small>
            </li>
          );
        })}

        {ownedLandmarks.map((id) => {
          const def = CITY_PROJECTS[id];
          return (
            <li key={id} class="card active">
              <div class="row between">
                <b>{id === 'bioskop' ? '🎬' : '🌉'} {def.name}</b>
                <span class="tag gold">Landmark Kota</span>
              </div>
              <small class="hint">Pendapatan pasif ~{formatRupiah(def.monthlyIncome)}/bln</small>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function UsahaSheet({ initialTab = 'stok' }: { initialTab?: 'stok' | 'warung' | 'semua' }) {
  const [tab, setTab] = useState<string>(initialTab);
  return (
    <Tabs
      active={tab}
      onChange={setTab}
      tabs={[
        { id: 'stok', label: t('usaha.tab_stok') },
        { id: 'warung', label: t('usaha.tab_warung') },
        { id: 'semua', label: 'Semua Usaha & Auto' },
      ]}
    >
      {tab === 'warung' ? <WarungSheet /> : tab === 'semua' ? <SemuaUsahaPanel /> : <StokSheet />}
    </Tabs>
  );
}
