import { Sheet, rupiah } from '../kit';
import { Icon, type IconName } from '../Icon';
import { store, useStore } from '../store';
import { occupancy } from '../../engine/selectors';
import { gearBonus, priceFactor } from '../../engine/state';
import { PKG, TARIFF_STEP } from '../../data/catalog';

function Stepper({ label, value, onMinus, onPlus, unit = '/ jam' }: { label: string; value: number; onMinus: () => void; onPlus: () => void; unit?: string }) {
  return (
    <div class="card col">
      <span class="small muted">{label}</span>
      <div class="row" style="justify-content:space-between">
        <button type="button" class="ibtn" aria-label="Kurangi" onClick={onMinus}><Icon n="minus" /></button>
        <div style="text-align:center"><span class="h2 num">{rupiah(value)}</span> <span class="small muted">{unit}</span></div>
        <button type="button" class="ibtn amber" aria-label="Tambah" onClick={onPlus}><Icon n="plus" /></button>
      </div>
    </div>
  );
}

export function TarifSheet() {
  const s = useStore(); const g = s.state!;
  const pf = priceFactor(g);
  const demand = pf > 1.15 ? 'Murah, Antre Panjang' : pf > 0.85 ? 'Ramai Lancar' : pf > 0.6 ? 'Mulai Sepi' : 'Kemahalan, Sepi';
  const promo = (id: 'begadang' | 'pelajar' | 'happy', icon: IconName, title: string, sub: string) => (
    <article class="card upg">
      <div class="row">
        <div class="thumb" style="font-size:24px"><Icon n={icon} /></div>
        <div class="grow"><div class="title">{title}</div><div class="small muted">{sub}</div></div>
        <button type="button" class={`btn sm ${g.promos[id] ? 'green' : 'white'}`} onClick={() => store.act({ type: 'toggle_promo', promo: id })}>{g.promos[id] ? 'AKTIF' : 'MATI'}</button>
      </div>
    </article>
  );
  return (
    <Sheet title="Tarif & Promo Paket" icon="megaphone" coin={false}>
      <div class="row" style="justify-content:space-between"><span class="chip green">Okupansi: {Math.round(occupancy(g) * 100)}%</span><span class="chip">{demand}</span></div>
      <Stepper label="Tarif Reguler Per Jam" value={g.tariff} onMinus={() => store.act({ type: 'set_tariff', value: g.tariff - TARIFF_STEP })} onPlus={() => store.act({ type: 'set_tariff', value: g.tariff + TARIFF_STEP })} />
      <p class="small muted" style="margin:0">Tarif efektif dengan perangkatmu: <b class="num">{rupiah(g.tariff + gearBonus(g))}</b>/jam (bonus perangkat {rupiah(gearBonus(g))}).</p>
      {g.floor2 && <Stepper label="Tarif VIP Per Jam" value={g.vipTariff} onMinus={() => store.act({ type: 'set_vip_tariff', value: g.vipTariff - TARIFF_STEP })} onPlus={() => store.act({ type: 'set_vip_tariff', value: g.vipTariff + TARIFF_STEP })} />}
      <h3 class="title" style="margin:6px 0 0">Paket Promo Aktif</h3>
      {promo('begadang', 'moon', PKG.begadang.name, `22:00 - 06:00 • ${rupiah(PKG.begadang.price)}`)}
      {promo('pelajar', 'book', PKG.pelajar.name, `${PKG.pelajar.hours} Jam • ${rupiah(PKG.pelajar.price)}`)}
      {promo('happy', 'sun', 'Happy Hour Pagi (08:00 - 11:00)', 'Diskon 25% saat jam sepi • Tarik pelanggan pagi')}
    </Sheet>
  );
}
