import { useState } from 'preact/hooks';
import { Icon, type IconName } from '../Icon';
import { BuyBtn, ItemCard, Sheet, Tabs, Thumb, rupiah, img } from '../kit';
import { store, useStore } from '../store';
import { DECOR, SIDE_BUSINESS, FLOOR2_COST, FLOOR2_RATING, VIP_COSTS, VIP_RATING, VIP_SLOTS } from '../../data/catalog';
import { ratingOk, vips } from '../../engine/state';

const DECOR_ICON: Record<string, IconName> = { poster: 'poster', tanaman: 'home', dispenser: 'drop', neon: 'bolt', arcade: 'gamepad' };

export function VipPanel() {
  const s = useStore(); const g = s.state!;
  const have = vips(g);
  if (!g.floor2) {
    return <ItemCard locked={!ratingOk(g, FLOOR2_RATING)} lockText={`Butuh Reputasi ${FLOOR2_RATING.toFixed(1)} ★`} thumb={<Thumb icon="diamond" />} title="Bilik VIP Lantai 2" note={`Terkunci • ${rupiah(FLOOR2_COST)} (isi 2 bilik VIP)`}
      right={ratingOk(g, FLOOR2_RATING) ? <BuyBtn cost={FLOOR2_COST} cash={g.cash} onClick={() => store.act({ type: 'build_floor2' }, 'Lantai 2 VIP dibuka!')} /> : <span class="ibtn"><Icon n="lock" /></span>} />;
  }
  const slots = Array.from({ length: VIP_SLOTS }, (_, i) => i);
  return (
    <>
      <div class="card row" style="justify-content:space-between"><div><div class="title">Tarif VIP: {rupiah(g.vipTariff)} / jam</div><div class="small muted">AC Dingin + Sofa Gaming</div></div><button type="button" class="btn sm cyan" onClick={() => { store.setFloor(2); store.openSheet(null); }}>Lihat</button></div>
      {slots.map((i) => {
        const st = have[i];
        if (st) {
          const c = g.customers.find((x) => x.id === st.customerId);
          return <article class="card upg"><div class="row"><Thumb src={img('bilik_vip')} /><div class="grow"><div class="title">VIP #{String(i + 1).padStart(2, '0')} {c ? `• ${c.name}` : '• Kosong'}</div><div class="small muted">{c ? `${c.game} • Sisa ${c.hoursLeft} jam` : 'Siap dipakai pelanggan VIP'}</div></div><span class={`chip ${c ? 'green' : ''}`}>{c ? 'Aktif' : 'Siap'}</span></div></article>;
        }
        const need = VIP_RATING[i]!; const locked = !ratingOk(g, need);
        return <ItemCard locked={locked} lockText={`Butuh Reputasi ${need.toFixed(1)} ★`} thumb={<Thumb icon="lock" />} title={`VIP #${String(i + 1).padStart(2, '0')} • Terkunci`} note="Buka bilik baru (+Rp 15rb/jam)"
          right={locked || i !== have.length ? <span class="ibtn"><Icon n="lock" /></span> : <BuyBtn cost={VIP_COSTS[i]!} cash={g.cash} onClick={() => store.act({ type: 'buy_vip' }, 'Bilik VIP dibuka!')} />} />;
      })}
    </>
  );
}

export function VipSheet() { return <Sheet title="Ruang VIP Lantai 2" icon="diamond"><VipPanel /></Sheet>; }

export function TokoSheet() {
  const s = useStore(); const g = s.state!;
  const [tab, setTab] = useState<'dekor' | 'usaha' | 'vip'>(store.tokoTab);
  return (
    <Sheet title="Toko & Ekspansi" icon="store" tabs={<Tabs value={tab} onChange={setTab} items={[{ id: 'dekor', label: 'Dekorasi & Hiburan' }, { id: 'usaha', label: 'Usaha Sampingan' }, { id: 'vip', label: 'Ruang VIP' }]} />}>
      {tab === 'dekor' && DECOR.map((d) => {
        const owned = g.decor.includes(d.id);
        return <ItemCard thumb={d.id === 'arcade' ? <Thumb src={img('item_arcade')} /> : <Thumb icon={DECOR_ICON[d.id] ?? 'star'} />} title={d.name} note={d.note}
          right={owned ? <span class="chip green">Dimiliki</span> : <BuyBtn cost={d.cost} cash={g.cash} label={`Beli ${rupiah(d.cost)}`} onClick={() => store.act({ type: 'buy_decor', id: d.id }, `${d.name} terpasang!`)} />} />;
      })}
      {tab === 'usaha' && (
        <>
          <p class="small muted" style="margin:0">Modal sekali bayar, untungnya mengalir tiap hari meski warnet sepi.</p>
          {SIDE_BUSINESS.map((d) => {
            const owned = g.decor.includes(d.id);
            return <ItemCard thumb={<Thumb icon="store" />} title={d.name} note={d.note}
              right={owned ? <span class="chip green">Berjalan</span> : <BuyBtn cost={d.cost} cash={g.cash} label={`Beli ${rupiah(d.cost)}`} onClick={() => store.act({ type: 'buy_decor', id: d.id }, `${d.name} dibuka!`)} />} />;
          })}
        </>
      )}
      {tab === 'vip' && <VipPanel />}
    </Sheet>
  );
}
