import { Bar, Sheet, Thumb, img, rupiah, toneOf } from '../kit';
import { Icon } from '../Icon';
import { store, useStore } from '../store';
import { restockCost } from '../../engine/commands';
import { ITEMS } from '../../data/catalog';
import { itemUnlocked, level } from '../../engine/state';

export function KantinSheet() {
  const s = useStore(); const g = s.state!;
  const total = ITEMS.filter((i) => itemUnlocked(g, i.id)).reduce((a, i) => a + restockCost(g, i.id), 0);
  const avg = Math.round(ITEMS.filter((i) => itemUnlocked(g, i.id)).reduce((a, i) => a + (1 - i.cost / i.price), 0) / ITEMS.filter((i) => itemUnlocked(g, i.id)).length * 100);
  return (
    <Sheet title="Kantin Warnet" icon="ramen">
      <div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap">
        <span class="chip green" style="padding:4px 10px"><Icon n="chart" /> Margin Profit: +{avg}%</span>
        <button type="button" class={`btn sm ${g.autoAntar ? 'green' : 'white'}`} onClick={() => store.act({ type: 'auto_antar', on: !g.autoAntar })}><Icon n="headset" />Auto-Antar (OP): {g.autoAntar ? 'ON' : 'OFF'}</button>
      </div>
      {g.autoAntar && !g.ops.length && <p class="small muted" style="margin:0">Auto-antar butuh OP yang sedang berjaga. Rekrut di menu OP.</p>}
      {ITEMS.map((it) => {
        const open = itemUnlocked(g, it.id);
        const stock = g.stock[it.id];
        const pct = (stock / it.max) * 100;
        return (
          <article class={`card upg${open ? '' : ' locked'}`}>
            <div class="row">
              <Thumb src={img(`item_${it.id}`)} />
              <div class="grow">
                <div class="row" style="gap:6px"><span class="title">{it.name}</span>{open && stock <= 4 && <span class="chip red">Tipis!</span>}</div>
                {open ? (
                  <>
                    <div class="small muted">Jual: {rupiah(it.price)} • Stok: <b class="num">{stock}/{it.max}</b></div>
                    <Bar pct={pct} tone={toneOf(pct)} />
                  </>
                ) : <div class="small" style="color:var(--amber-lip);font-weight:700">Buka Lv. {it.unlockLevel} (kamu Lv. {level(g)})</div>}
              </div>
              {open ? <button type="button" class="btn sm green num" disabled={restockCost(g, it.id) <= 0} onClick={() => store.act({ type: 'restock', item: it.id }, `${it.name} direstok`)}>{restockCost(g, it.id) > 0 ? `Restok ${rupiah(restockCost(g, it.id))}` : 'Penuh'}</button> : <span class="ibtn"><Icon n="lock" /></span>}
            </div>
          </article>
        );
      })}
      <button type="button" class="btn block cyan" disabled={total <= 0} onClick={() => store.act({ type: 'restock_all' }, 'Semua stok terisi')}><Icon n="bag" />RESTOK SEMUA ({rupiah(total)})</button>
    </Sheet>
  );
}
