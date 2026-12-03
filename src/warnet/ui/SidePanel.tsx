import { Bar, rupiah, toneOf } from './kit';
import { Icon } from './Icon';
import { store, useStore } from './store';
import { ITEMS, MISSION_TEMPLATES } from '../data/catalog';
import { missionProgress } from '../engine/commands';
import { itemUnlocked } from '../engine/state';

/** Panel samping untuk layar lebar (desktop). */
export function SidePanel() {
  const s = useStore(); const g = s.state!;
  return (
    <aside class="side">
      <article class="card col" style="gap:6px">
        <div class="title">Hari ini</div>
        <div class="row small" style="justify-content:space-between"><span>Billing</span><b class="num">{rupiah(g.today.billing)}</b></div>
        <div class="row small" style="justify-content:space-between"><span>Kantin</span><b class="num">{rupiah(g.today.kantin)}</b></div>
        <div class="row small" style="justify-content:space-between"><span>Pelanggan</span><b class="num">{g.today.customers}</b></div>
        <div class="row small" style="justify-content:space-between"><span>Langganan</span><b class="num">{g.regulars.length}</b></div>
        {g.season && <span class="chip lv" style="align-self:flex-start">Musim aktif</span>}
      </article>
      <article class="card col" style="gap:6px">
        <div class="title">Pesanan aktif</div>
        {!g.orders.length && <span class="small muted">Tidak ada pesanan.</span>}
        {g.orders.slice(0, 5).map((o) => <button type="button" class="btn sm white" onClick={() => store.act({ type: 'deliver', orderId: o.id }, 'Pesanan diantar!')}><Icon n="ramen" />Antar {o.item}</button>)}
      </article>
      <article class="card col" style="gap:6px">
        <div class="title">Stok kantin</div>
        {ITEMS.filter((i) => itemUnlocked(g, i.id)).map((i) => <div class="row small"><span style="width:92px" class="muted">{i.name.split(' ')[0]}</span><div class="grow"><Bar pct={(g.stock[i.id] / i.max) * 100} tone={toneOf((g.stock[i.id] / i.max) * 100)} /></div><b class="num">{g.stock[i.id]}</b></div>)}
      </article>
      <article class="card col" style="gap:6px">
        <div class="title">Misi harian</div>
        {g.missions.map((m) => { const t = MISSION_TEMPLATES.find((x) => x.kind === m.kind)!; const p = Math.min(m.target, missionProgress(g, m.kind)); return <div class="small"><div class="row" style="justify-content:space-between"><span>{t.text.replace(m.kind === 'billing' ? 'Rp {n}' : '{n}', m.kind === 'billing' ? rupiah(m.target) : String(m.target))}</span><b class="num">{m.claimed ? '✓' : `${m.kind === 'billing' ? Math.round((p / m.target) * 100) + '%' : `${p}/${m.target}`}`}</b></div><Bar pct={(p / m.target) * 100} /></div>; })}
      </article>
    </aside>
  );
}
