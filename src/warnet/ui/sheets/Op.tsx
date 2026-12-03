import { Bar, Sheet, Thumb, rupiah, toneOf } from '../kit';
import { Icon } from '../Icon';
import { store, useStore } from '../store';
import { OP_UPGRADE_COST } from '../../engine/commands';
import { MAX_OPS, OP_CANDIDATES, OP_PERK_TEXT } from '../../data/catalog';
import { opOnShift } from '../../engine/sim';

export function OpSheet() {
  const s = useStore(); const g = s.state!;
  return (
    <Sheet title="Operator Warnet" icon="headset">
      <div class="row" style="justify-content:space-between"><span class="chip">Aktif: {g.ops.length}/{MAX_OPS} OP</span><span class="small muted">OP membersihkan bilik, mengantar pesanan, dan menjaga keamanan.</span></div>
      {!g.ops.length && <div class="card muted small">Belum ada OP. Rekrut kandidat di bawah supaya pesanan terantar otomatis.</div>}
      {g.ops.map((o) => (
        <article class="card col">
          <div class="row">
            <Thumb icon="user" />
            <div class="grow">
              <div class="row" style="gap:6px"><span class="title">{o.name}</span><span class="chip lv">Lv.{o.level}</span>{opOnShift(o, g.hour) && <span class="chip green">Berjaga</span>}</div>
              <div class="small muted">OP Shift {o.shift === 'pagi' ? 'Pagi (06-18)' : 'Malam (18-06)'} • Gaji {rupiah(o.wage)}/hari</div>
            </div>
          </div>
          <div class="row small"><span>Stamina</span><div class="grow"><Bar pct={o.stamina} tone={toneOf(o.stamina)} /></div><b class="num">{Math.round(o.stamina)}%</b></div>
          <div class="row" style="flex-wrap:wrap;gap:6px">{o.perks.map((p) => <span class="chip"><Icon n="bolt" /> {OP_PERK_TEXT[p]}</span>)}</div>
          <div class="row" style="gap:6px;flex-wrap:wrap">
            <button type="button" class="btn sm cyan" onClick={() => store.act({ type: 'set_shift', opId: o.id, shift: o.shift === 'pagi' ? 'malam' : 'pagi' })}>Ganti ke Shift {o.shift === 'pagi' ? 'Malam' : 'Pagi'}</button>
            {o.level < 3 && <button type="button" class="btn sm green num" onClick={() => store.act({ type: 'upgrade_op', opId: o.id }, `${o.name} naik level!`)}>Upgrade Lv.{o.level + 1} {rupiah(OP_UPGRADE_COST(o.level))}</button>}
            <button type="button" class="btn sm white" onClick={() => store.ask({ title: `Berhentikan ${o.name}?`, text: 'Biaya rekrut tidak dikembalikan.', yes: 'Berhentikan', danger: true, onYes: () => store.act({ type: 'fire', opId: o.id }) })}>Berhentikan</button>
          </div>
        </article>
      ))}
      <h3 class="title" style="margin:6px 0 0">Kandidat Rekrut</h3>
      {g.candidates.map((c) => {
        const hire = OP_CANDIDATES.find((x) => x.name === c.name)?.hire ?? 300_000;
        return (
          <article class="card upg">
            <div class="row">
              <Thumb icon="user" />
              <div class="grow"><div class="title">{c.name}</div><div class="small muted">Gaji: {rupiah(c.wage)}/hari</div><div class="small"><Icon n="bolt" /> {c.perks.map((p) => OP_PERK_TEXT[p]).join(' • ')}</div></div>
              <button type="button" class="btn sm green" disabled={g.ops.length >= MAX_OPS} onClick={() => store.act({ type: 'hire', candidateId: c.id }, `${c.name} bergabung!`)}>REKRUT<br /><span class="num small">{rupiah(hire)}</span></button>
            </div>
          </article>
        );
      })}
      {!g.candidates.length && <p class="small muted">Kandidat baru datang setiap 3 hari.</p>}
    </Sheet>
  );
}
