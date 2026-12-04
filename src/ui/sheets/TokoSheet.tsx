import { useState } from 'preact/hooks';
import { t } from '../../i18n';
import { formatRupiah } from '../../i18n/format';
import { COMMON } from '../../data/common';
import { gateOpen, GATES, levelOf } from '../../data/progress';
import { ROOM_UPGRADES } from '../../data/upgrades';
import { allRooms, findRoom } from '../../engine/helpers';
import { addFloorCost, addRoomCost, builderCapacity, FLOOR_BUILD_DAYS, floorLevel, floorsSummary, MAX_FLOORS, MAX_ROOMS_PER_FLOOR, nextFloorNumber, ROOM_BUILD_DAYS } from '../../systems/expansion';
import { cityOf } from '../../data/cities';
import { basicBundle, commonBlocker, commonCost, hasCommon, upgradeBlocker, upgradeCost } from '../../systems/facilities';
import { upgradeFactor, upgradeGain } from '../../systems/reprice';
import { buildingRentPremium, COMMON_RENT_PREMIUM } from '../../systems/market';
import { BUILDING_TIERS, tierOf } from '../../data/decor';
import { nextTierCost } from '../../systems/decor';
import { store, useStore } from '../store';
import { Tabs } from '../Tabs';

export function RoomsTab({ initialRoom }: { initialRoom?: string }) {
  const s = useStore();
  const g = s.state!;
  const rooms = allRooms(g);
  const [roomId, setRoomId] = useState(initialRoom ?? rooms[0]?.id ?? '');
  const room = findRoom(g, roomId) ?? rooms[0];
  if (!room) return null;
  const left = room.renovation ? Math.max(0, room.renovation.untilDay - g.clock.elapsedDays) : 0;
  const bundle = basicBundle(g, room);
  const installBundle = (): void => { for (const u of bundle.ups) store.dispatch({ type: 'buy_upgrade', roomId: room.id, upgrade: u.id }); };
  return (
    <section>
      <label class="stack-label">
        {t('toko.pick_room')}
        <select value={room.id} onChange={(e) => setRoomId((e.target as HTMLSelectElement).value)}>
          {rooms.map((r) => <option value={r.id}>{r.name}{r.tenantId ? ` · ${g.tenants[r.tenantId]?.name ?? ''}` : ''}</option>)}
        </select>
      </label>
      <div class="card active">
        <small class="pos">⚡ Semua upgrade fasilitas langsung terpasang instan &amp; tarif sewa kamar otomatis ikut naik!</small>
      </div>
      <div class="card">
        <b>{t('toko.facilities')}</b>
        <div class="tags">
          {room.facilities.length === 0 && <small class="hint">{t('toko.none')}</small>}
          {room.facilities.map((f) => <span class="tag alt">{t(`facility.${f}`)}</span>)}
          <span class="tag">{t(`room.bath.${room.bathroom}`)}</span>
        </div>
        {room.renovation && <small class="neg">🚧 {t('toko.renovating', { what: `upgrade.${room.renovation.id}`, n: left })}</small>}
      </div>
      {bundle.ups.length >= 2 && (
        <div class="card active">
          <b>✨ {t('toko.bundle_title', { n: bundle.ups.length })}</b>
          <small class="hint">{bundle.ups.map((u) => t(`upgrade.${u.id}`)).join(' · ')}</small>
          <button class="primary" disabled={!!room.renovation || g.finance.cash < bundle.total} onClick={installBundle}>
            {t('toko.bundle_btn', { cost: bundle.total })}
          </button>
        </div>
      )}
      <ul class="plain">
        {ROOM_UPGRADES.map((u) => {
          const blocked = upgradeBlocker(room, u);
          if (blocked === 'err.already_has' || blocked === 'err.upgrade_na') return null;
          const cost = upgradeCost(g, u);
          const factor = upgradeFactor(room, u, buildingRentPremium(g));
          const est = upgradeGain(room, factor, cost);
          return (
            <li class="card">
              <div class="row between">
                <b>{u.icon} {t(`upgrade.${u.id}`)}</b>
                <span class="tag">⚡ Instan</span>
              </div>
              <small class="hint">{t(`upgradedesc.${u.id}`)}</small>
              <small class={est.gain > 0 ? 'pos' : 'hint'}>{est.gain > 0 ? t('toko.gain', { gain: est.gain, n: est.paybackMonths ?? 0 }) : t('toko.gain_none')}</small>
              <button class="primary" disabled={!!blocked || g.finance.cash < cost} onClick={() => store.dispatch({ type: 'buy_upgrade', roomId: room.id, upgrade: u.id })}>
                {t('toko.buy', { cost })}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function CommonTab() {
  const s = useStore();
  const g = s.state!;
  return (
    <section>
      <ul class="plain">
        {COMMON.map((c) => {
          const has = hasCommon(g, c.id);
          const blocker = has ? null : commonBlocker(g, c.id);
          const cost = commonCost(g, c.id);
          const lockText = blocker === 'err.need_floors'
            ? t('aset.common.locked_floors', { n: c.needsFloors ?? 2 })
            : blocker
              ? t('aset.locked_level', { n: c.minLevel ?? 1 })
              : null;
          return (
            <li class={`card ${has ? 'active' : blocker ? 'locked' : ''}`}>
              <div class="row between">
                <b>{c.icon} {t(`common.${c.id}`)}</b>
                {has && <span class="tag">{t('toko.built')}</span>}
              </div>
              <small class="hint">{t(`commondesc.${c.id}`)}</small>
              {c.upkeep > 0 && <small class="hint">{t('toko.upkeep', { cost: c.upkeep })}</small>}
              {(COMMON_RENT_PREMIUM[c.id] ?? 0) > 0 && !has && <small class="pos">{t('toko.common_gain', { pct: Math.round((COMMON_RENT_PREMIUM[c.id] ?? 0) * 1000) / 10 })}</small>}
              {lockText && <small class="aset-lock">🔒 {lockText}</small>}
              {!has && (
                <button
                  class="primary"
                  disabled={!!blocker || g.finance.cash < cost}
                  title={lockText ?? (g.finance.cash < cost ? t('err.no_cash') : undefined)}
                  onClick={() => store.dispatch({ type: 'build_common', id: c.id })}
                >
                  {lockText ? `🔒 ${lockText}` : t('toko.build', { cost })}
                </button>
              )}
              {!has && !blocker && g.finance.cash < cost && <small class="neg">Kas kurang · butuh {formatRupiah(cost)}</small>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function ExpandTab() {
  const s = useStore();
  const g = s.state!;
  const unlocked = gateOpen(g.progress.xp, 'ekspansi');
  const lv = levelOf(g.progress.xp);
  const floors = floorsSummary(g);
  const nextFloor = nextFloorNumber(g);
  const floorCost = addFloorCost(g, nextFloor);
  const allFloors = nextFloor > MAX_FLOORS;
  const canFloor = !allFloors && lv >= floorLevel(nextFloor);
  const cap = builderCapacity(g);
  const busy = g.projects.length >= cap;
  return (
    <section class="stack">
      {!unlocked && (
        <div class="card">
          <b>🔒 {t('expand.locked', { level: GATES.ekspansi })}</b>
          <small class="hint">{t('expand.locked_hint')}</small>
        </div>
      )}
      <div class={`card ${(g.properties[0]?.tier ?? 0) >= BUILDING_TIERS.length - 1 ? 'active' : ''}`}>
        <div class="row between">
          <b>🏠 {t('tier.title')}</b>
          <span class="tag gold">{t(`tier.${tierOf(g.properties[0]?.tier).id}`)}</span>
        </div>
        <small class="hint">{t('tier.desc')}</small>
        {(() => {
          const next = BUILDING_TIERS[(g.properties[0]?.tier ?? 0) + 1];
          const cost = nextTierCost(g);
          if (!next || cost === null) return <small class="hint">{t('tier.maxed')}</small>;
          const ok = lv >= next.level;
          return (
            <button class="primary" disabled={!ok || g.finance.cash < cost} onClick={() => store.dispatch({ type: 'upgrade_building' })}>
              {ok ? t('tier.upgrade', { tier: t(`tier.${next.id}`), cost }) : `${t(`tier.${next.id}`)} · ${t('tier.need', { n: next.level })}`}
            </button>
          );
        })()}
      </div>
      <div class="card">
        <div class="row between">
          <b>🔧 {t('expand.builders', { busy: g.projects.length, cap })}</b>
          <span class={`tag ${busy ? 'alt' : ''}`}>{busy ? t('expand.builders_working') : t('expand.builders_free')}</span>
        </div>
        {g.projects.map((p) => (
          <small class="hint">• {p.kind === 'floor' ? t('expand.project_floor', { floor: p.floor }) : t('expand.project_room', { floor: p.floor })} — {t('expand.project_left', { left: Math.max(0, p.untilDay - g.clock.elapsedDays) })}</small>
        ))}
        <small class="hint">{t('expand.builders_hint')}</small>
      </div>
      <ul class="plain">
        {floors.map((fl) => {
          const full = fl.count >= fl.max;
          const stdCost = addRoomCost(g, 'luar', fl.floor);
          const dlxCost = addRoomCost(g, 'dalam', fl.floor);
          return (
            <li class="card">
              <div class="row between">
                <b>{t('expand.floor_title', { floor: fl.floor })}</b>
                <span class={`tag ${full ? 'alt' : ''}`}>{t('expand.floor_count', { cur: fl.count, max: fl.max })}</span>
              </div>
              <small class="hint">{full ? t('expand.floor_full') : t('expand.room_hint')}</small>
              {!full && (
                <div class="row wrap">
                  <button
                    class="primary"
                    disabled={!unlocked || busy || g.finance.cash < stdCost}
                    onClick={() => store.dispatch({ type: 'add_room', floor: fl.floor, bathroom: 'luar' })}
                  >
                    {t('expand.add_std', { cost: stdCost })}
                  </button>
                  <button
                    class="primary"
                    disabled={!unlocked || busy || g.finance.cash < dlxCost}
                    onClick={() => store.dispatch({ type: 'add_room', floor: fl.floor, bathroom: 'dalam' })}
                  >
                    {t('expand.add_dlx', { cost: dlxCost })}
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <div class={`card ${allFloors ? 'active' : ''}`}>
        <div class="row between">
          <b>{allFloors ? t('expand.floor_done', { floor: MAX_FLOORS }) : t('expand.new_floor_title', { floor: nextFloor })}</b>
          {allFloors ? (
            <span class="tag gold">{t('expand.floor_done', { floor: MAX_FLOORS })}</span>
          ) : (
            <span class="tag alt">{t('level.locked', { n: floorLevel(nextFloor) })}</span>
          )}
        </div>
        {!allFloors && <small class="hint">{t('expand.floor_desc', { floor: nextFloor, days: FLOOR_BUILD_DAYS })}</small>}
        {!allFloors && (
          <button
            class="primary"
            disabled={!canFloor || busy || g.finance.cash < floorCost}
            onClick={() => store.dispatch({ type: 'add_floor' })}
          >
            {t('expand.add_floor', { floor: nextFloor, cost: floorCost })}
          </button>
        )}
      </div>
    </section>
  );
}

export function BuyRoomSheet({ floor, onClose }: { floor: number; onClose: () => void }) {
  const s = useStore();
  const g = s.state!;
  const unlocked = gateOpen(g.progress.xp, 'ekspansi');
  const onFloor = allRooms(g).filter((r) => r.floor === floor);
  const pending = g.projects.filter((p) => p.kind === 'room' && p.floor === floor);
  const full = onFloor.length + pending.length >= MAX_ROOMS_PER_FLOOR;
  const cap = builderCapacity(g);
  const busy = g.projects.length >= cap;
  const stdCost = addRoomCost(g, 'luar', floor);
  const dlxCost = addRoomCost(g, 'dalam', floor);
  const mult = cityOf(g).rentMult;
  const stdRent = Math.round((600_000 * mult) / 10_000) * 10_000;
  const dlxRent = Math.round((850_000 * mult) / 10_000) * 10_000;
  const buy = (bathroom: 'luar' | 'dalam') => {
    if (store.dispatch({ type: 'add_room', floor, bathroom }).ok) onClose();
  };
  return (
    <section class="stack">
      <div class="card">
        <div class="row between">
          <b>🚪 Buka Slot Kamar · Lantai {floor}</b>
          <span class="tag">{onFloor.length} / {MAX_ROOMS_PER_FLOOR} terbuka</span>
        </div>
        <small class="hint">
          Pilih tipe kamar untuk membuka slot terkunci ke-{Math.min(MAX_ROOMS_PER_FLOOR, onFloor.length + pending.length + 1)} di Lantai {floor}. Lama pengerjaan {ROOM_BUILD_DAYS} hari.
        </small>
        <small class="hint">Kas saat ini: <b>{formatRupiah(g.finance.cash)}</b> · Tukang: {g.projects.length}/{cap} proyek berjalan</small>
        {!unlocked && <small class="neg">🔒 {t('expand.locked', { level: GATES.ekspansi })}</small>}
        {pending.map((p) => (
          <small class="pos">🚧 1 kamar di Lantai {floor} sedang dibangun (sisa {Math.max(0, p.untilDay - g.clock.elapsedDays)} hari)</small>
        ))}
      </div>
      {full ? (
        <div class="card"><small class="hint">Semua {MAX_ROOMS_PER_FLOOR} slot kamar di Lantai {floor} sudah terbuka atau sedang dibangun.</small></div>
      ) : (
        <>
          <div class="card">
            <div class="row between">
              <b>🛏️ Kamar Standar (KM Luar)</b>
              <span class="tag">{formatRupiah(stdCost)}</span>
            </div>
            <small class="hint">Ukuran 9 m² · Kasur, Lemari, Kipas Angin · Estimasi sewa awal ~{formatRupiah(stdRent)}/bln</small>
            <button class="primary" disabled={!unlocked || busy || g.finance.cash < stdCost} onClick={() => buy('luar')}>
              {!unlocked ? `🔒 Capai Level ${GATES.ekspansi} Dulu` : busy ? 'Tukang Sedang Sibuk' : g.finance.cash < stdCost ? `Kas kurang (${formatRupiah(stdCost)})` : `Beli & Bangun · ${formatRupiah(stdCost)}`}
            </button>
          </div>
          <div class="card">
            <div class="row between">
              <b>✨ Kamar Deluxe (KM Dalam)</b>
              <span class="tag gold">{formatRupiah(dlxCost)}</span>
            </div>
            <small class="hint">Ukuran 12 m² · Kamar Mandi Dalam, AC, Kasur, Lemari, Meja · Estimasi sewa awal ~{formatRupiah(dlxRent)}/bln</small>
            <button class="primary" disabled={!unlocked || busy || g.finance.cash < dlxCost} onClick={() => buy('dalam')}>
              {!unlocked ? `🔒 Capai Level ${GATES.ekspansi} Dulu` : busy ? 'Tukang Sedang Sibuk' : g.finance.cash < dlxCost ? `Kas kurang (${formatRupiah(dlxCost)})` : `Beli & Bangun · ${formatRupiah(dlxCost)}`}
            </button>
          </div>
        </>
      )}
    </section>
  );
}

export function BuyFloorSheet({ floor, onClose }: { floor: number; onClose: () => void }) {
  const s = useStore();
  const g = s.state!;
  const lv = levelOf(g.progress.xp);
  const next = nextFloorNumber(g);
  const owned = allRooms(g).some((r) => r.floor === floor);
  const building = g.projects.find((p) => p.kind === 'floor' && p.floor === floor);
  const needLv = floorLevel(floor);
  const cost = addFloorCost(g, floor);
  const cap = builderCapacity(g);
  const busy = g.projects.length >= cap;
  const prevOk = floor === next;
  const lvOk = lv >= needLv;
  const cashOk = g.finance.cash >= cost;
  const buy = () => {
    if (store.dispatch({ type: 'add_floor' }).ok) onClose();
  };
  return (
    <section class="stack">
      <div class="card">
        <div class="row between">
          <b>🏗️ Upgrade & Buka Lantai {floor}</b>
          <span class={`tag ${owned ? 'gold' : 'alt'}`}>{owned ? 'Sudah Terbuka' : `Butuh Lv ${needLv}`}</span>
        </div>
        <small class="hint">
          Membeli akses Lantai {floor} langsung membuka <b>2 kamar awal</b> (1 KM Luar + 1 KM Dalam) siap disewakan, plus membuka <b>3 slot kamar tambahan</b> yang bisa dibeli kapan saja. Pengerjaan {FLOOR_BUILD_DAYS} hari.
        </small>
        <div class="stack" style="gap:4px;margin-top:4px;">
          <small class={prevOk || owned ? 'pos' : 'neg'}>
            {prevOk || owned ? '✅' : '🔒'} Lantai {floor - 1} sudah terbuka
          </small>
          <small class={lvOk ? 'pos' : 'neg'}>
            {lvOk ? '✅' : '🔒'} Level Juragan minimal Lv {needLv} (saat ini Lv {lv})
          </small>
          <small class={cashOk ? 'pos' : 'neg'}>
            {cashOk ? '✅' : '🔒'} Biaya upgrade {formatRupiah(cost)} (kas saat ini {formatRupiah(g.finance.cash)})
          </small>
        </div>
      </div>
      {building ? (
        <div class="card active">
          <b>🚧 Lantai {floor} sedang dibangun tukang</b>
          <small class="hint">Sisa waktu pengerjaan {Math.max(0, building.untilDay - g.clock.elapsedDays)} hari lagi.</small>
        </div>
      ) : owned ? (
        <div class="card active"><small class="pos">✓ Lantai {floor} sudah terbuka!</small></div>
      ) : (
        <button class="primary" disabled={!prevOk || !lvOk || !cashOk || busy} onClick={buy}>
          {busy
            ? 'Tukang Sedang Sibuk'
            : !prevOk
              ? `Buka Lantai ${floor - 1} Terlebih Dahulu`
              : !lvOk
                ? `Terkunci · Capai Level ${needLv} Dulu`
                : !cashOk
                  ? `Kas Kurang · Butuh ${formatRupiah(cost)}`
                  : `Beli & Bangun Lantai ${floor} · ${formatRupiah(cost)}`}
        </button>
      )}
    </section>
  );
}

export function TokoSheet({ initialTab = 'kamar', roomId }: { initialTab?: 'kamar' | 'bersama' | 'ekspansi'; roomId?: string }) {
  const [tab, setTab] = useState<string>(initialTab);
  return (
    <Tabs
      active={tab}
      onChange={setTab}
      tabs={[
        { id: 'kamar', label: t('toko.tab_rooms') },
        { id: 'bersama', label: t('toko.tab_common') },
        { id: 'ekspansi', label: t('toko.tab_expand') },
      ]}
    >
      <p class="hint">{t('toko.intro')}</p>
      {tab === 'bersama' ? <CommonTab /> : tab === 'ekspansi' ? <ExpandTab /> : <RoomsTab initialRoom={roomId} />}
    </Tabs>
  );
}
