import { useState } from 'preact/hooks';
import { Icon } from '../Icon';
import { Sheet, rupiah } from '../kit';
import { MiniChart } from '../chart';
import { store, useStore } from '../store';
import { errorLines } from '../../errorLog';
import { DAY_NAMES, dow, ratingOk } from '../../engine/state';
import { LOAN_OPTIONS, LOAN_DAYS } from '../../engine/commands';

export function KabarSheet() {
  const s = useStore(); const g = s.state!;
  return (
    <Sheet title="Kabar Warnet" icon="bell" coin={false}>
      {!g.journal.length && <div class="card muted small">Belum ada kabar. Kejadian penting di warnetmu akan tercatat di sini.</div>}
      {g.journal.map((j) => (
        <article class="card"><div class="small muted">Hari {j.day} • {String(j.hour).padStart(2, '0')}:00 • {DAY_NAMES[dow(j.day)]}</div><div style="font-weight:600">{j.text}</div></article>
      ))}
    </Sheet>
  );
}

export function KeuanganSheet() {
  const s = useStore(); const g = s.state!;
  const list = [...g.reports].reverse();
  const total = g.reports.reduce((a, r) => a + r.profit, 0);
  const avg = g.reports.length ? total / g.reports.length : 0;
  return (
    <Sheet title="Keuangan Warnet" icon="chart" coin={false}>
      {g.reports.length < 2 ? <div class="card muted small">Grafik muncul setelah 2 hari berjalan.</div> : (
        <article class="card col">
          <div class="row" style="justify-content:space-between"><span class="title">Laba bersih {g.reports.length} hari terakhir</span><span class="chip green num">rata-rata {rupiah(avg)}</span></div>
          <MiniChart values={list.map((r) => r.profit)} labels={list.map((r) => String(r.day))} />
        </article>
      )}
      <div class="card col" style="gap:4px">
        <div class="row small" style="justify-content:space-between"><b>Hari</b><b>Billing</b><b>Kantin</b><b>Biaya</b><b>Laba</b></div>
        {[...g.reports].map((r) => (
          <div class="row small num" style="justify-content:space-between"><span>{r.day}</span><span>{Math.round(r.billing / 1000)}rb</span><span>{Math.round(r.kantin / 1000)}rb</span><span>{Math.round((r.listrik + r.wifi + r.gaji) / 1000)}rb</span><b style={`color:${r.profit >= 0 ? 'var(--green-lip)' : 'var(--red)'}`}>{Math.round(r.profit / 1000)}rb</b></div>
        ))}
      </div>
      <h3 class="title" style="margin:6px 0 0">Pinjaman Usaha</h3>
      <p class="small muted" style="margin:0">Dana cepat untuk ekspansi. Dicicil tiap hari selama {LOAN_DAYS} hari dengan bunga 20%. Cicilan yang tidak terbayar menunggu sampai kas cukup (tanpa bangkrut).</p>
      {g.loans.map((l) => (
        <article class="card row"><div class="grow"><div class="title">Pinjaman {rupiah(l.principal)}</div><div class="small muted">Sisa {rupiah(l.remaining)} • cicilan {rupiah(l.daily)}/hari</div></div>
          <button type="button" class="btn sm white num" disabled={g.cash < l.remaining} onClick={() => store.act({ type: 'repay_loan', id: l.id }, 'Pinjaman dilunasi!')}>Lunasi</button></article>
      ))}
      {LOAN_OPTIONS.map((o) => {
        const ok = g.day >= o.minDay && ratingOk(g, o.minRating) && g.loans.length < 2;
        return (
          <article class={`card upg${ok ? '' : ' locked'}`}><div class="row"><div class="grow"><div class="title">{o.name} {rupiah(o.amount)}</div><div class="small muted">{o.minDay > g.day ? `Mulai Hari ${o.minDay}` : o.minRating ? `Butuh reputasi ${o.minRating} ★` : 'Tanpa syarat'}</div></div>
            <button type="button" class="btn sm green" disabled={!ok} onClick={() => store.act({ type: 'take_loan', amount: o.amount }, `Pinjaman ${rupiah(o.amount)} cair!`)}>Ajukan</button></div></article>
        );
      })}
      <p class="small muted" style="margin:0">Total cuan sepanjang main: <b class="num">{rupiah(g.stats.totalCuan)}</b></p>
    </Sheet>
  );
}

export function KodeSheet() {
  const s = useStore();
  const [text, setText] = useState('');
  const code = store.exportCode();
  const copy = async (t: string, ok: string) => { try { await navigator.clipboard.writeText(t); store.say(ok); } catch { store.say('Tidak bisa menyalin otomatis, salin manual dari kotak', true); } };
  return (
    <Sheet title="Kode Simpan" icon="refresh" coin={false}>
      <p class="small muted" style="margin:0">Salin kode ini untuk memindahkan progres ke perangkat lain, atau tempel kode untuk memuat. Memuat akan menimpa progres di perangkat ini.</p>
      <article class="card col">
        <b>Kode progres saat ini</b>
        <textarea class="inp" readOnly rows={3} value={code} onFocus={(e) => (e.target as HTMLTextAreaElement).select()} />
        <button type="button" class="btn block" onClick={() => copy(code, 'Kode disalin!')}><Icon n="check" />Salin Kode</button>
      </article>
      <article class="card col">
        <b>Muat dari kode</b>
        <textarea class="inp" rows={3} placeholder="Tempel kode WN1.… di sini" value={text} onInput={(e) => setText((e.target as HTMLTextAreaElement).value)} />
        <button type="button" class="btn block red" disabled={!text.trim()} onClick={() => store.ask({ title: 'Muat dari kode?', text: 'Progres di perangkat ini akan ditimpa.', yes: 'Muat', danger: true, onYes: () => { const r = store.importCode(text); if (!r.ok) store.say(r.err, true); else store.say('Progres dimuat!'); } })}><Icon n="refresh" />Muat Kode</button>
      </article>
      <button type="button" class="btn block white" onClick={() => copy(`Nge-Warnet v1 | ${navigator.userAgent}\nHari ${store.state!.day}, kas ${store.state!.cash}, bilik ${store.state!.stations.length}\n${errorLines().join('\n') || 'tanpa galat tercatat'}`, 'Info masalah disalin, tempel ke laporanmu')}><Icon n="alert" />Salin Info Masalah</button>
      {s.settings.notif && null}
    </Sheet>
  );
}
