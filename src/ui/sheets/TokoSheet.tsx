import { useState } from 'preact/hooks';
import { t } from '../../i18n';
import { formatRupiah } from '../../i18n/format';
import { COMMON } from '../../data/common';
import { gateOpen, GATES, levelOf } from '../../data/progress';
import { ROOM_UPGRADES } from '../../data/upgrades';
import { allRooms, findRoom } from '../../engine/helpers';
import { addFloorCost, addRoomCost, FLOOR3_LEVEL, floorsSummary, MAX_FLOORS } from '../../systems/expansion';
import { commonCost, hasCommon, upgradeBlocker, upgradeCost } from '../../systems/facilities';
import { store, useStore } from '../store';
import { Tabs } from '../Tabs';

function RoomsTab({ initialRoom }: { initialRoom?: string }) {
  const s = useStore();
  const g = s.state!;
  const rooms = allRooms(g);
  const [roomId, setRoomId] = useState(initialRoom ?? rooms[0]?.id ?? '');
  const room = findRoom(g, roomId) ?? rooms[0];
  if (!room) return null;
  const left = room.renovation ? Math.max(0, room.renovation.untilDay - g.clock.elapsedDays) : 0;
  return (
    <section>
      <label class="stack-label">
        {t('toko.pick_room')}
        <select value={room.id} onChange={(e) => setRoomId((e.target as HTMLSelectElement).value)}>
          {rooms.map((r) => <option value={r.id}>{r.name}{r.tenantId ? ` · ${g.tenants[r.tenantId]?.name ?? ''}` : ''}</option>)}
        </select>
      </label>
      <div class="card">
        <b>{t('toko.facilities')}</b>
        <div class="tags">
          {room.facilities.length === 0 && <small class="hint">{t('toko.none')}</small>}
          {room.facilities.map((f) => <span class="tag alt">{t(`facility.${f}`)}</span>)}
          <span class="tag">{t(`room.bath.${room.bathroom}`)}</span>
        </div>
        {room.renovation && <small class="neg">🚧 {t('toko.renovating', { what: `upgrade.${room.renovation.id}`, n: left })}</small>}
        {room.tenantId && <small class="hint">{t('toko.occupied_warn')}</small>}
      </div>
      <ul class="plain">
        {ROOM_UPGRADES.map((u) => {
          const blocked = upgradeBlocker(room, u);
          if (blocked === 'err.already_has' || blocked === 'err.upgrade_na') return null;
          const cost = upgradeCost(g, u);
          return (
            <li class="card">
              <div class="row between">
                <b>{u.icon} {t(`upgrade.${u.id}`)}</b>
                {u.days > 0 && <span class="tag">{t('toko.days', { n: u.days })}</span>}
              </div>
              <small class="hint">{t(`upgradedesc.${u.id}`)}</small>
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
          const cost = commonCost(g, c.id);
          return (
            <li class={`card ${has ? 'active' : ''}`}>
              <div class="row between">
                <b>{c.icon} {t(`common.${c.id}`)}</b>
                {has && <span class="tag">{t('toko.built')}</span>}
              </div>
              <small class="hint">{t(`commondesc.${c.id}`)}</small>
              {c.upkeep > 0 && <small class="hint">{t('toko.upkeep', { cost: c.upkeep })}</small>}
              {!has && (
                <button class="primary" disabled={g.finance.cash < cost} onClick={() => store.dispatch({ type: 'build_common', id: c.id })}>
                  {t('toko.build', { cost })}
                </button>
              )}
              {!has && g.finance.cash < cost && <small class="neg">{formatRupiah(cost)}</small>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function ExpandTab() {
  const s = useStore();
  const g = s.state!;
  const unlocked = gateOpen(g.progress.xp, 'ekspansi');
  const lv = levelOf(g.progress.xp);
  const floors = floorsSummary(g);
  const stdCost = addRoomCost(g, 'luar');
  const dlxCost = addRoomCost(g, 'dalam');
  const floorCost = addFloorCost(g);
  const canFloor3 = lv >= FLOOR3_LEVEL && floors.length < MAX_FLOORS;
  return (
    <section class="stack">
      {!unlocked && (
        <div class="card">
          <b>🔒 {t('expand.locked', { level: GATES.ekspansi })}</b>
          <small class="hint">{t('expand.locked_hint')}</small>
        </div>
      )}
      <ul class="plain">
        {floors.map((fl) => {
          const full = fl.count >= fl.max;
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
                    disabled={!unlocked || g.finance.cash < stdCost}
                    onClick={() => store.dispatch({ type: 'add_room', floor: fl.floor, bathroom: 'luar' })}
                  >
                    {t('expand.add_std', { cost: stdCost })}
                  </button>
                  <button
                    class="primary"
                    disabled={!unlocked || g.finance.cash < dlxCost}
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
      <div class={`card ${floors.length >= MAX_FLOORS ? 'active' : ''}`}>
        <div class="row between">
          <b>{t('expand.floor3_title')}</b>
          {floors.length >= MAX_FLOORS ? (
            <span class="tag gold">{t('expand.floor3_done')}</span>
          ) : (
            <span class="tag alt">{t('level.locked', { n: FLOOR3_LEVEL })}</span>
          )}
        </div>
        <small class="hint">{t('expand.floor3_desc')}</small>
        {floors.length < MAX_FLOORS && (
          <button
            class="primary"
            disabled={!canFloor3 || g.finance.cash < floorCost}
            onClick={() => store.dispatch({ type: 'add_floor' })}
          >
            {t('expand.add_floor3', { cost: floorCost })}
          </button>
        )}
      </div>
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
