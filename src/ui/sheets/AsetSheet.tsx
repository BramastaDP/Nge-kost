import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { t } from '../../i18n';
import { formatRupiah } from '../../i18n/format';
import { COMMON, COMMON_MAX_LEVEL } from '../../data/common';
import { CITY_BY_ID, branchUnlockLevel } from '../../data/cities';
import { BUILDING_TIERS } from '../../data/decor';
import { inflationFactor } from '../../data/economy';
import { GATES, gateOpen, levelOf } from '../../data/progress';
import { LOTS } from '../../data/world';
import { allRooms } from '../../engine/helpers';
import { addFloorCost, builderCapacity, floorLevel, MAX_FLOORS, nextFloorNumber } from '../../systems/expansion';
import { branchBlocker, branchCities, branchCost, branchOf } from '../../systems/branches';
import { bulkLines, careSummary } from '../../systems/bulk';
import { cleanBlocker, cleanCost, repairBlocker, repairCost } from '../../systems/rooms';
import { commonBlocker, commonCost, commonLevelOf, commonUpgradeCost, hasCommon } from '../../systems/facilities';
import { COMMON_RENT_PREMIUM } from '../../systems/market';
import { assetBreakdown, holdingOf, lotValue } from '../../systems/invest';
import { LotActions } from '../panels/LotActions';
import { StaffPanel } from '../panels/StaffPanel';
import { store, useStore } from '../store';
import { Tabs } from '../Tabs';
import { Cities } from './InvestSheet';
import { ExpandTab, RoomsTab } from './TokoSheet';
import { UsahaSheet } from './UsahaSheet';

export type AsetTab = 'aset' | 'kamar' | 'rawat' | 'massal' | 'warung' | 'fasilitas' | 'pegawai';
const comma = (n: number): string => String(Math.round(n * 10) / 10).replace('.', ',');

/* ---------- Tab Aset: katalog bangunan, tanah, dan cabang ---------- */

type RowState = 'owned' | 'available' | 'locked';
interface Row { id: string; group: 'gedung' | 'tanah' | 'cabang'; title: string; cost: number | null; lvTag?: number; state: RowState; sub: string; action?: ComponentChildren; extra?: ComponentChildren }

function AsetTabPanel({ open }: { open: (s: string | null) => void }) {
  const s = useStore();
  const g = s.state!;
  const [filter, setFilter] = useState<'semua' | 'dibeli' | 'belum'>('semua');
  const lv = levelOf(g.progress.xp);
  const prop = g.properties[0]!;
  const floors = new Set(allRooms(g).map((r) => r.floor));
  const next = nextFloorNumber(g);
  const busy = g.projects.length >= builderCapacity(g);
  const goMap = () => { open(null); store.showMap(); };
  const rows: Row[] = [];

  for (let n = 2; n <= MAX_FLOORS; n++) {
    const owned = floors.has(n);
    const cost = addFloorCost(g, n);
    const state: RowState = owned ? 'owned' : n === next && lv >= floorLevel(n) ? 'available' : 'locked';
    rows.push({
      id: `fl${n}`, group: 'gedung', title: t('aset.floor', { n }), cost, lvTag: floorLevel(n), state,
      sub: owned ? t('aset.owned') : n > next ? t('aset.locked_floor', { n: n - 1 }) : lv < floorLevel(n) ? t('aset.locked_level', { n: floorLevel(n) }) : t('aset.available'),
      action: state === 'available' ? <button class="primary" disabled={busy || g.finance.cash < cost} onClick={() => store.dispatch({ type: 'add_floor' })}>{t('aset.build')} · {formatRupiah(cost)}</button> : undefined,
    });
  }
  BUILDING_TIERS.forEach((def, i) => {
    if (i === 0) return;
    const cur = prop.tier ?? 0;
    const owned = cur >= i;
    const cost = Math.round((def.cost * inflationFactor(g.clock.elapsedDays)) / 100_000) * 100_000;
    const state: RowState = owned ? 'owned' : cur + 1 === i && lv >= def.level ? 'available' : 'locked';
    rows.push({
      id: `tier${i}`, group: 'gedung', title: t('aset.tier', { name: t(`tier.${def.id}`) }), cost, lvTag: def.level, state,
      sub: owned ? t('aset.owned') : cur + 1 < i ? t('aset.locked_tier') : lv < def.level ? t('aset.locked_level', { n: def.level }) : t('aset.available'),
      action: state === 'available' ? <button class="primary" disabled={g.finance.cash < cost} onClick={() => store.dispatch({ type: 'upgrade_building' })}>{t('aset.build')} · {formatRupiah(cost)}</button> : undefined,
    });
  });
  const lotsOpen = gateOpen(g.progress.xp, 'investasi');
  for (const lot of LOTS) {
    const h = holdingOf(g, lot.id);
    rows.push({
      id: `lot${lot.id}`, group: 'tanah', title: lot.name, cost: lotValue(g, lot), state: h ? 'owned' : lotsOpen ? 'available' : 'locked',
      sub: h ? t('aset.owned') : lotsOpen ? t('aset.available') : t('aset.locked_level', { n: GATES.investasi }),
      extra: lotsOpen || h ? <LotActions g={g} lot={lot} /> : undefined,
    });
  }
  for (const id of branchCities(g)) {
    const b = branchOf(g, id); const need = branchUnlockLevel(g.meta.cityId, id) ?? 0; const blocker = branchBlocker(g, id); const cost = branchCost(g, id);
    rows.push({
      id: `br${id}`, group: 'cabang', title: `${CITY_BY_ID[id].name}`, cost, lvTag: need, state: b ? 'owned' : lv >= need && !blocker ? 'available' : 'locked',
      sub: b ? t('aset.owned') : lv < need ? t('aset.locked_level', { n: need }) : blocker ? t(blocker) : t('aset.available'),
      action: !b && lv >= need && !blocker ? <button class="primary" disabled={g.finance.cash < cost} onClick={() => store.dispatch({ type: 'open_branch', cityId: id })}>{t('aset.build')} · {formatRupiah(cost)}</button> : undefined,
    });
  }
  const owned = rows.filter((r) => r.state === 'owned').length;
  const shown = rows.filter((r) => filter === 'semua' || (filter === 'dibeli' ? r.state === 'owned' : r.state !== 'owned'));
  const groups: [Row['group'], string][] = [['gedung', `🏠 ${t('aset.group.gedung')}`], ['tanah', `📍 ${t('aset.group.tanah')}`], ['cabang', `🏙️ ${t('aset.group.cabang')}`]];
  const ab = assetBreakdown(g);

  return (
    <section class="aset">
      <div class="card active">
        <div class="row between">
          <b>💎 Total Kekayaan (Paling Kaya)</b>
          <span class="tag gold">{formatRupiah(ab.netWorth)}</span>
        </div>
        <div class="kv">
          <span>Kas: <b>{formatRupiah(ab.cash)}</b></span>
          <span>Total Aset: <b>{formatRupiah(ab.totalAssets)}</b></span>
          {ab.debt > 0 && <span class="neg">Utang: <b>−{formatRupiah(ab.debt)}</b></span>}
        </div>
        <div class="kv" style="font-size:.82rem;">
          <span>🏠 Kost Utama: <b>{formatRupiah(ab.kostProperty)}</b></span>
          <span>📍 Kavling: <b>{formatRupiah(ab.lots)}</b></span>
          <span>🏙️ Cabang: <b>{formatRupiah(ab.branches)}</b></span>
          {ab.landmarks > 0 && <span>🏛️ Landmark: <b>{formatRupiah(ab.landmarks)}</b></span>}
        </div>
        <small class="hint">Total kekayaan (Kas + Total Aset − Utang) menjadi skor resmi di Peringkat Paling Kaya.</small>
        <button onClick={() => open('peringkat')}>🏆 Lihat Peringkat Paling Kaya</button>
      </div>
      <h3 class="aset-h">{t('aset.section.bangunan')}</h3>
      <p class="hint">{t('aset.count', { owned, total: rows.length, lv })}</p>
      <div class="aset-seg" role="group">
        {(['semua', 'dibeli', 'belum'] as const).map((f) => <button class={filter === f ? 'on' : ''} onClick={() => setFilter(f)}>{t(`aset.filter.${f}`)}</button>)}
      </div>
      {shown.length === 0 && <p class="hint">{t('aset.empty')}</p>}
      {groups.map(([gid, label]) => {
        const list = shown.filter((r) => r.group === gid);
        if (!list.length) return null;
        return (
          <div>
            <h4 class="aset-group">{label}</h4>
            <ul class="plain">
              {list.map((r) => (
                <li class={`card aset-row ${r.state}`}>
                  <div class="row between">
                    <b>{r.title}</b>
                    <small class="hint">{r.cost !== null ? formatRupiah(r.cost) : ''}{r.lvTag ? ` · Lv ${r.lvTag}` : ''}</small>
                  </div>
                  <small class={r.state === 'available' ? 'aset-avail' : r.state === 'locked' ? 'aset-lock' : 'pos'}>{r.state === 'available' ? '🏷️ ' : r.state === 'locked' ? '🔒 ' : '✓ '}{r.sub}</small>
                  <button class="link-btn" onClick={goMap}>📍 {t('aset.on_map')}</button>
                  {r.action}
                  {r.extra}
                </li>
              ))}
            </ul>
          </div>
        );
      })}
      <details class="card">
        <summary>{t('aset.more')}</summary>
        <ExpandTab />
        <Cities />
      </details>
    </section>
  );
}

/* ---------- Tab Rawat kamar ---------- */

function CarePanel() {
  const s = useStore();
  const g = s.state!;
  const sum = careSummary(g);
  return (
    <section>
      <h3 class="aset-h">{t('aset.care.title')}</h3>
      <div class="card row between">
        <div>
          <b>🧹 {t('aset.care.title')}</b>
          <small class="hint">{sum.rooms.length ? t('aset.care.sub', { n: sum.rooms.length, avg: sum.avgCondition, cost: sum.cost }) : t('aset.care.none')}</small>
        </div>
        <button class="primary" disabled={!sum.rooms.length || g.finance.cash < sum.cost} onClick={() => store.dispatch({ type: 'care_all' })}>{t('aset.care.btn')}</button>
      </div>
      <ul class="plain">
        {sum.rooms.slice(0, 12).map((r) => {
          const cBlock = cleanBlocker(r);
          const rBlock = repairBlocker(r);
          const cCost = cleanCost(g);
          const rCost = repairCost(g);
          return (
            <li class="card">
              <div class="row between"><b>{r.name}</b><small class="hint">{t('aset.care.room', { clean: Math.round(r.cleanliness), cond: Math.round(r.condition) })}</small></div>
              <div class="row wrap">
                <button
                  disabled={!!cBlock || g.finance.cash < cCost}
                  title={cBlock ? t(cBlock) : g.finance.cash < cCost ? t('err.no_cash') : formatRupiah(cCost)}
                  onClick={() => store.dispatch({ type: 'clean_room', roomId: r.id })}
                >
                  {cBlock === 'err.already_clean' ? `✓ ${t('room.clean_done')}` : `🧹 ${t('aset.care.clean')} (${formatRupiah(cCost)})`}
                </button>
                <button
                  disabled={!!rBlock || g.finance.cash < rCost}
                  title={rBlock ? t(rBlock) : g.finance.cash < rCost ? t('err.no_cash') : formatRupiah(rCost)}
                  onClick={() => store.dispatch({ type: 'repair_room', roomId: r.id })}
                >
                  {rBlock === 'err.already_good' ? `✓ ${t('room.repair_done')}` : `🔧 ${t('aset.care.repair')} (${formatRupiah(rCost)})`}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* ---------- Tab Upgrade massal ---------- */

function BulkPanel() {
  const s = useStore();
  const g = s.state!;
  const lines = bulkLines(g);
  const [sel, setSel] = useState<string[]>([]);
  const picked = lines.filter((l) => sel.includes(l.up.id));
  const total = picked.reduce((a, l) => a + l.cost, 0);
  const toggle = (id: string) => setSel(sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]);
  return (
    <section>
      <h3 class="aset-h">{t('aset.bulk.title')}</h3>
      <p class="hint">{t('aset.bulk.intro')}</p>
      {lines.length === 0 && <p class="hint">{t('aset.bulk.none')}</p>}
      {lines.length > 0 && <button onClick={() => setSel(sel.length === lines.length ? [] : lines.map((l) => l.up.id))}>{t('aset.bulk.all')}</button>}
      <ul class="plain">
        {lines.map((l) => (
          <li class={`card ${sel.includes(l.up.id) ? 'active' : ''}`}>
            <label class="check">
              <input type="checkbox" checked={sel.includes(l.up.id)} onChange={() => toggle(l.up.id)} />
              <span>{l.up.icon} <b>{t(`upgrade.${l.up.id}`)}</b></span>
            </label>
            <small class="hint">{t(`upgradedesc.${l.up.id}`)}</small>
            <small>{t('aset.bulk.line', { rooms: l.rooms, cost: l.cost })}</small>
          </li>
        ))}
      </ul>
      {lines.length > 0 && (
        <button class="primary" disabled={picked.length === 0 || g.finance.cash < total} onClick={() => { if (store.dispatch({ type: 'bulk_upgrade', upgrades: picked.map((l) => l.up.id) }).ok) setSel([]); }}>
          {t('aset.bulk.apply', { cost: total })}
        </button>
      )}
    </section>
  );
}

/* ---------- Tab Fasilitas bersama (bertingkat) ---------- */

function CommonPanel({ open }: { open: (s: string | null) => void }) {
  const s = useStore();
  const g = s.state!;
  const lv = levelOf(g.progress.xp);
  const goMap = () => { open(null); store.showMap(); };
  return (
    <section>
      <h3 class="aset-h">{t('aset.common.title')}</h3>
      <div class="aset-grid">
        {COMMON.map((c) => {
          const L = commonLevelOf(g, c.id);
          const built = hasCommon(g, c.id);
          const blocker = built ? null : commonBlocker(g, c.id);
          const cost = commonCost(g, c.id);
          const upCost = commonUpgradeCost(g, c.id);
          const prem = (COMMON_RENT_PREMIUM[c.id] ?? 0) * 100;
          const where = t(`commonloc.${c.id}`);
          return (
            <article class={`card common-card ${built ? 'active' : ''} ${blocker ? 'locked' : ''}`}>
              <div class="row between">
                <b>{c.icon} {t(`common.${c.id}`)}</b>
                <span class="dots" aria-label={t('aset.common.lv', { n: L })}>{Array.from({ length: COMMON_MAX_LEVEL }, (_, i) => <i class={i < L ? 'on' : ''} />)}</span>
              </div>
              <small class="hint">{t(`commondesc.${c.id}`)}</small>
              <button class="link-btn" onClick={goMap}>📍 {t(built ? 'aset.common.where_built' : 'aset.common.where', { where })} · {t('aset.on_map')}</button>
              <small class="pos">
                {built
                  ? upCost !== null ? t('aset.common.effect_up', { n: L + 1, rent: comma(prem * 0.5), appeal: comma(c.appeal * 0.5), upkeep: Math.round(c.upkeep * 0.35) }) : t('aset.common.max')
                  : t('aset.common.effect_new', { rent: comma(prem), appeal: comma(c.appeal), upkeep: c.upkeep })}
              </small>
              {blocker && <small class="aset-lock">🔒 {blocker === 'err.need_floors' ? t('aset.common.locked_floors', { n: c.needsFloors ?? 2 }) : t('aset.locked_level', { n: c.minLevel ?? 1 })}</small>}
              {!built && !blocker && (
                <button class="primary" disabled={g.finance.cash < cost} onClick={() => store.dispatch({ type: 'build_common', id: c.id })}>{t('aset.common.buy', { cost })}</button>
              )}
              {built && upCost !== null && (
                <button class="primary" disabled={g.finance.cash < upCost} onClick={() => store.dispatch({ type: 'upgrade_common', id: c.id })}>{t('aset.common.up', { n: L + 1, cost: upCost })}</button>
              )}
              {built && upCost === null && <span class="tag gold">{t('aset.common.max')}</span>}
              {!built && lv < (c.minLevel ?? 0) && null}
            </article>
          );
        })}
      </div>
    </section>
  );
}

/* ---------- Lembar utama ---------- */

export function AsetSheet({ initialTab = 'aset', roomId, open }: { initialTab?: AsetTab; roomId?: string; open: (s: string | null) => void }) {
  const [tab, setTab] = useState<AsetTab>(initialTab);
  return (
    <Tabs
      active={tab}
      onChange={(id) => setTab(id as AsetTab)}
      tabs={(['aset', 'kamar', 'rawat', 'massal', 'warung', 'fasilitas', 'pegawai'] as AsetTab[]).map((id) => ({ id, label: t(`aset.tab.${id}`) }))}
    >
      {tab === 'aset' && <AsetTabPanel open={open} />}
      {tab === 'kamar' && <RoomsTab initialRoom={roomId} />}
      {tab === 'rawat' && <CarePanel />}
      {tab === 'massal' && <BulkPanel />}
      {tab === 'warung' && <UsahaSheet initialTab="warung" />}
      {tab === 'fasilitas' && <CommonPanel open={open} />}
      {tab === 'pegawai' && <StaffPanel />}
    </Tabs>
  );
}
