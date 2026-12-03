import { Bar, Sheet, Thumb, img, rupiah, toneOf } from '../kit';
import { Icon } from '../Icon';
import { store, useStore } from '../store';
import { ITEM_BY_ID, GEAR, GAME_REQ } from '../../data/catalog';
import { repairCost, serviceCost } from '../../engine/commands';
import { stationLabel } from '../../engine/state';

const KIND_IMG: Record<string, string> = { pelajar: 'cust_pelajar', mahasiswa: 'cust_mahasiswa', gamer: 'cust_gamer', bocil: 'cust_bocil' };
const PKG_TEXT = { jam: 'Per Jam', begadang: 'Paket Begadang', pelajar: 'Paket Pelajar' };
const hh = (h: number): string => `${String(h).padStart(2, '0')}:00:00`;

export function BilikSheet({ id }: { id: string }) {
  const s = useStore(); const g = s.state!;
  const st = g.stations.find((x) => x.id === id);
  if (!st) { store.openSheet(null); return null; }
  const c = g.customers.find((x) => x.id === st.customerId);
  const order = g.orders.find((o) => o.stationId === st.id);
  const label = stationLabel(g, st);
  const statusText = st.status === 'rusak' ? 'RUSAK' : c ? 'AKTIF' : 'KOSONG';
  const lvl = st.vip ? 'VIP' : `Lv.${Math.max(g.gear.monitor, g.gear.pc)}`;
  return (
    <Sheet title={`${label} • ${statusText}`} icon="pc" coin={false}>
      {c ? (
        <article class="card row" style="justify-content:space-between">
          <div class="row" style="min-width:0"><div class="thumb" style="background:var(--amber)"><img src={img(KIND_IMG[c.kind]!)} alt="" /></div><div style="min-width:0"><div class="title" style="overflow:hidden;text-overflow:ellipsis">{c.name}</div><div class="small muted">Main: {c.game} • {PKG_TEXT[c.pkg]}</div><div class="row" style="gap:4px;flex-wrap:wrap;margin-top:2px">{c.regular && <span class="chip lv">Langganan</span>}{(GAME_REQ[c.game] ?? 1) > g.gear.pc && <span class="chip red">Game berat, PC kurang kuat</span>}{c.satisfaction < 40 && <span class="chip red">Kesal</span>}</div></div></div>
          <div style="text-align:right"><div class="small muted">Sisa Waktu</div><div class="h2 num" style="color:var(--cyan-deep)">{hh(c.hoursLeft).slice(0, 5)}</div></div>
        </article>
      ) : st.status === 'rusak' ? (
        <article class="card row"><div class="thumb"><img src={img('bubble_wifi')} alt="" /></div><div class="grow"><div class="title">PC mati total</div><div class="small muted">Butuh perbaikan sebelum bisa dipakai pelanggan.</div></div></article>
      ) : <article class="card muted small">Bilik kosong, menunggu pelanggan berikutnya.</article>}

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
        <article class="card col" style="gap:6px"><div class="row" style="justify-content:space-between"><span class="small">Kondisi PC ({lvl})</span><b class="num small">{Math.round(st.condition)}%</b></div><Bar pct={st.condition} tone={toneOf(st.condition)} /><span class="small muted">{GEAR.monitor.levels[g.gear.monitor - 1]!.name} • {GEAR.input.levels[g.gear.input - 1]!.name}</span></article>
        <article class="card col" style="gap:6px"><div class="row" style="justify-content:space-between"><span class="small">Kebersihan Meja</span><b class="num small">{Math.round(st.cleanliness)}%</b></div><Bar pct={st.cleanliness} tone={toneOf(st.cleanliness)} /><span class="small muted">{st.cleanliness < 55 ? 'Ada gelas dan sisa kuah mie' : 'Meja bersih'}</span></article>
      </div>

      {order && (
        <article class="card row" style="background:#fef3c7">
          <div class="thumb"><img src={img(`item_${order.item}`)} alt="" /></div>
          <div class="grow"><div class="title">Pesanan: {ITEM_BY_ID[order.item].name}</div><div class="small muted">Antar sekarang untuk +{rupiah(ITEM_BY_ID[order.item].price)} & +Kepuasan</div></div>
          <button type="button" class="btn sm green" onClick={() => store.act({ type: 'deliver', orderId: order.id }, 'Pesanan diantar!')}>Antar</button>
        </article>
      )}

      <div class="col" style="gap:8px">
        {c && <button type="button" class="btn block cyan" onClick={() => store.act({ type: 'extend', stationId: st.id }, '+1 jam billing')}><Icon n="clock" />+1 Jam Billing</button>}
        {st.status === 'rusak' && <button type="button" class="btn block green num" onClick={() => store.act({ type: 'repair', stationId: st.id }, 'PC diperbaiki!')}><Icon n="wrench" />Perbaiki PC ({rupiah(repairCost(g))})</button>}
        {st.status !== 'rusak' && st.condition < 95 && <button type="button" class="btn block white num" onClick={() => store.act({ type: 'service', stationId: st.id }, 'PC diservis')}><Icon n="wrench" />Servis PC ({rupiah(serviceCost())})</button>}
        <button type="button" class="btn block white" disabled={st.cleanliness >= 100} onClick={() => store.act({ type: 'clean', stationId: st.id }, 'Bilik dibersihkan')}><Icon n="broom" />Bersihkan Meja</button>
        {c && <button type="button" class="btn block red" onClick={() => { store.act({ type: 'end_session', stationId: st.id }, 'Sesi diakhiri'); store.openSheet(null); }}><Icon n="power" />Akhiri Sesi</button>}
      </div>
    </Sheet>
  );
}
export { Thumb };
