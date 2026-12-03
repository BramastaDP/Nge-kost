import { useState } from 'preact/hooks';
import { Icon, type IconName } from '../Icon';
import { BuyBtn, ItemCard, Sheet, Tabs, Thumb, rupiah, img } from '../kit';
import { store, useStore } from '../store';
import { expandCost, gearCost } from '../../engine/commands';
import { FACILITIES, FLOOR2_COST, FLOOR2_RATING, GEAR, MAX_REGULAR, WIFI_LEVELS } from '../../data/catalog';
import { ratingOk, regulars } from '../../engine/state';
import type { GearKey } from '../../engine/types';

type Tab = 'pc' | 'seat' | 'fac' | 'exp';
const GEAR_ICON: Record<GearKey, IconName> = { monitor: 'pc', pc: 'chart', input: 'keyboard', chair: 'chair', desk: 'desk' };

function GearCard({ k }: { k: GearKey }) {
  const s = useStore(); const g = s.state!;
  const lv = g.gear[k]; const def = GEAR[k];
  const next = def.levels[lv];
  const cost = gearCost(g, k);
  return (
    <ItemCard
      thumb={<Thumb icon={GEAR_ICON[k]} lv={lv} />}
      title={next ? next.name : def.levels[lv - 1]!.name}
      note={next ? next.note : 'Level tertinggi'}
      badge={<span class="chip lv">Lv.{next ? lv + 1 : lv}</span>}
      right={next && cost !== null ? <BuyBtn cost={cost} cash={g.cash} onClick={() => store.act({ type: 'upgrade', key: k }, `${next.name} terpasang!`)} /> : <span class="chip green">MAKS</span>}
    />
  );
}

export function UpgradeSheet() {
  const s = useStore(); const g = s.state!;
  const [tab, setTab] = useState<Tab>('pc');
  const wifiNext = WIFI_LEVELS[g.wifi];
  const n = regulars(g).length;
  return (
    <Sheet title="Upgrade Bilik & PC" icon="pc"
      tabs={<Tabs value={tab} onChange={setTab} items={[{ id: 'pc', label: 'PC & Monitor' }, { id: 'seat', label: 'Kursi & Meja' }, { id: 'fac', label: 'Fasilitas' }, { id: 'exp', label: 'Ekspansi' }]} />}>
      {tab === 'pc' && (['monitor', 'pc', 'input'] as GearKey[]).map((k) => <GearCard k={k} />)}
      {tab === 'seat' && (['chair', 'desk'] as GearKey[]).map((k) => <GearCard k={k} />)}
      {tab === 'fac' && (
        <>
          <ItemCard thumb={<Thumb icon="wifi" lv={g.wifi} />} title={wifiNext ? wifiNext.name : WIFI_LEVELS[g.wifi - 1]!.name} note={wifiNext ? `Mahasiswa betah • tagihan Rp ${wifiNext.daily.toLocaleString('id-ID')}/hari` : 'Level tertinggi'}
            right={wifiNext ? <BuyBtn cost={wifiNext.cost} cash={g.cash} onClick={() => store.act({ type: 'upgrade_wifi' }, `${wifiNext.name} terpasang!`)} /> : <span class="chip green">MAKS</span>} />
          {FACILITIES.map((f) => {
            const owned = g.facilities.includes(f.id as never);
            const locked = !ratingOk(g, f.ratingReq);
            return (
              <ItemCard locked={locked && !owned} lockText={`Butuh Reputasi ${f.ratingReq} ★`}
                thumb={f.id === 'ac' ? <Thumb src={img('item_ac')} /> : <Thumb icon={f.id === 'cctv' ? 'cam' : 'bolt'} />}
                title={f.name} note={f.note}
                right={owned ? <span class="chip green">Terpasang</span> : locked ? <span class="ibtn"><Icon n="lock" /></span> : <BuyBtn cost={f.cost} cash={g.cash} onClick={() => store.act({ type: 'buy_facility', id: f.id }, `${f.name} terpasang!`)} />} />
            );
          })}
        </>
      )}
      {tab === 'exp' && (
        <>
          <ItemCard thumb={<Thumb icon="pc" />} title="Tambah Bilik PC" note={`${n}/${MAX_REGULAR} bilik • lebih banyak pelanggan terlayani`}
            right={n >= MAX_REGULAR ? <span class="chip green">PENUH</span> : <BuyBtn cost={expandCost(g)} cash={g.cash} onClick={() => store.act({ type: 'expand' }, 'Bilik baru dibuka!')} />} />
          <ItemCard locked={!g.floor2 && !ratingOk(g, FLOOR2_RATING)} lockText={`Butuh Reputasi ${FLOOR2_RATING.toFixed(1)} ★`} thumb={<Thumb icon="diamond" />} title="Ruang VIP Lantai 2" note={`Tarif lebih tinggi • ${rupiah(FLOOR2_COST)}`}
            right={g.floor2 ? <button type="button" class="btn sm cyan" onClick={() => store.openSheet('vip')}>Buka</button> : <BuyBtn cost={FLOOR2_COST} cash={g.cash} onClick={() => store.act({ type: 'build_floor2' }, 'Lantai 2 VIP dibuka!')} />} />
        </>
      )}
    </Sheet>
  );
}
