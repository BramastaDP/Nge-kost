import { Icon } from './Icon';
import { rupiah } from './kit';
import { store, useStore } from './store';
import { EVENT_BY_ID } from '../data/events';

/** Kejadian darurat: permainan berhenti sampai pemain memilih. */
export function EventModal() {
  const s = useStore(); const g = s.state!;
  const ev = g.pendingEvent;
  if (!ev) return null;
  if (ev.type === 'misc') {
    const def = EVENT_BY_ID[ev.id];
    if (!def) return null;
    return (
      <div class="scrim" style="align-items:center;padding:16px">
        <section class="sheet" style="border-radius:22px;border-bottom:2px solid var(--ink);box-shadow:0 4px 0 var(--ink);gap:14px" role="alertdialog" aria-label={def.title}>
          <span class="chip red" style="align-self:flex-start;padding:4px 12px"><Icon n="alert" /> KEJADIAN!</span>
          <div class="row" style="gap:12px"><div class="thumb" style="width:64px;height:64px;font-size:34px;background:#fee2e2"><Icon n={def.icon} /></div><h2 class="h2 fd" style="margin:0">{def.title}</h2></div>
          <p style="margin:0;font-weight:500">{def.text(g)}</p>
          <div class="col">
            {def.options.map((o, i) => <button type="button" class={`btn block ${i === 0 ? 'cyan' : 'white'}`} disabled={!!o.cost && g.cash < o.cost} onClick={() => store.act({ type: 'resolve_event', choice: `o${i}` })}>{o.label}</button>)}
          </div>
        </section>
      </div>
    );
  }
  const razia = ev.type === 'razia';
  return (
    <div class="scrim" style="align-items:center;padding:16px">
      <section class="sheet" style="border-radius:22px;border-bottom:2px solid var(--ink);box-shadow:0 4px 0 var(--ink);gap:14px" role="alertdialog" aria-label="Kejadian darurat">
        <span class="chip red" style="align-self:flex-start;padding:4px 12px"><Icon n="alert" /> {razia ? 'EVENT DARURAT!' : 'GANGGUAN TEKNIS!'}</span>
        <div class="row" style="gap:12px"><div class="thumb" style="width:64px;height:64px;font-size:34px;background:#fee2e2"><Icon n={razia ? 'shield' : 'bolt'} /></div>
          <h2 class="h2 fd" style="margin:0">{razia ? 'RAZIA SATPOL PP!' : 'MATI LAMPU SE-KECAMATAN!'}</h2></div>
        <p style="margin:0;font-weight:500">{razia
          ? `Ada ${ev.type === 'razia' ? ev.count : 3} anak berseragam SMA masih main di jam sekolah! Mobil patroli baru saja parkir di depan.`
          : `Listrik PLN mendadak padam saat ${Math.max(3, g.customers.filter((c) => c.state === 'main').length)} anak lagi push rank! Segera ambil tindakan sebelum pelanggan minta refund.`}</p>
        <div class="col">
          {razia ? (
            <>
              <button type="button" class="btn block white" onClick={() => store.act({ type: 'resolve_event', choice: 'sembunyi' })}><Icon n="run" />Sembunyikan ke Pintu Belakang (Peluang 70% Aman)</button>
              <button type="button" class="btn block cyan" onClick={() => store.act({ type: 'resolve_event', choice: 'denda' })}><Icon n="coin" />Bayar Denda & Peringatan (-{rupiah(150_000)}, Reputasi Aman)</button>
            </>
          ) : (
            <>
              <button type="button" class="btn block green" disabled={g.cash < 75_000} onClick={() => store.act({ type: 'resolve_event', choice: 'genset' })}><Icon n="bolt" />Nyalakan Genset Cadangan (-{rupiah(75_000)} BBM • Semua Aman)</button>
              <button type="button" class="btn block white" onClick={() => store.act({ type: 'resolve_event', choice: 'tunggu' })}><Icon n="clock" />Tunggu PLN Nyala (Gratis • Reputasi -0.3 ★)</button>
            </>
          )}
        </div>
      </section>
    </div>
  );
}

/** Hadiah harian: naik tiap hari berturut-turut. */
export function DailyModal() {
  const s = useStore();
  const d = s.daily;
  if (!d || s.sheet || s.state?.pendingEvent || s.welcome || s.confirmBox) return null;
  return (
    <div class="scrim" style="align-items:center;padding:16px;z-index:84">
      <section class="sheet" style="border-radius:22px;border-bottom:2px solid var(--ink);box-shadow:0 4px 0 var(--ink);max-width:420px;gap:12px" role="dialog" aria-label="Hadiah harian">
        <h2 class="h2 fd" style="margin:0">Hadiah Harian!</h2>
        <div class="row" style="gap:6px;justify-content:center">{[1, 2, 3, 4, 5, 6, 7].map((i) => <span class="chip" style={`padding:6px 8px;${i <= d.streak ? 'background:var(--amber)' : ''}`}>{i}</span>)}</div>
        <p class="muted" style="margin:0;text-align:center;font-weight:500">Hari ke-{d.streak} berturut-turut. Main tiap hari untuk hadiah makin besar (maks. hari ke-7).</p>
        <button type="button" class="btn block green" onClick={() => store.claimDaily()}><Icon n="coin" />KLAIM {rupiah(d.reward)}</button>
      </section>
    </div>
  );
}

/** Ending: Warnet Legendaris tercapai. */
export function EndingModal() {
  const s = useStore();
  if (!s.ending || !s.state) return null;
  const g = s.state;
  const next = Math.min(3_000_000, (s.legacy().runs) * 500_000);
  return (
    <div class="scrim" style="align-items:center;padding:16px;z-index:95">
      <section class="sheet" style="border-radius:22px;border-bottom:2px solid var(--ink);box-shadow:0 4px 0 var(--ink);max-width:460px;gap:12px" role="dialog" aria-label="Warnet Legendaris">
        <span class="chip lv" style="align-self:flex-start;padding:4px 12px"><Icon n="trophy" /> GELAR TERTINGGI</span>
        <h2 class="h2 fd" style="margin:0">{g.name} jadi Warnet Legendaris!</h2>
        <p class="muted" style="margin:0;font-weight:500">Dari 4 bilik reyot sampai jadi buah bibir senusantara. Selamat, Juragan {g.juragan}!</p>
        <div class="card col" style="gap:4px">
          <div class="row" style="justify-content:space-between"><span>Hari bermain</span><b class="num">{g.day}</b></div>
          <div class="row" style="justify-content:space-between"><span>Total cuan</span><b class="num">{rupiah(g.stats.totalCuan)}</b></div>
          <div class="row" style="justify-content:space-between"><span>Pelanggan dilayani</span><b class="num">{g.stats.pelanggan}</b></div>
          <div class="row" style="justify-content:space-between"><span>Reputasi</span><b class="num">{g.rating.toFixed(2)} ★</b></div>
        </div>
        <p class="small muted" style="margin:0">Warisan juragan: warnet baru berikutnya mulai dengan modal tambahan <b>{rupiah(next)}</b>.</p>
        <button type="button" class="btn block" onClick={() => store.closeEnding()}>LANJUT MAIN (BEBAS)</button>
        <button type="button" class="btn block white" onClick={() => store.ask({ title: 'Mulai warnet baru?', text: 'Progres warnet ini disimpan dulu, lalu warnet baru dimulai dengan modal warisan.', yes: 'Mulai baru', onYes: () => { store.save(); store.newGame(); } })}>MULAI WARNET BARU + WARISAN</button>
      </section>
    </div>
  );
}

/** Laporan akhir hari. */
export function ReportModal() {
  const s = useStore();
  const r = s.report;
  if (!r || s.state?.pendingEvent) return null;
  const row = (label: string, v: number, good = v >= 0) => (
    <div class="row" style="justify-content:space-between"><span>{label}</span><b class="num" style={`color:${good ? 'var(--green-lip)' : 'var(--red)'}`}>{v >= 0 ? '+' : '-'}{rupiah(Math.abs(v))}</b></div>
  );
  return (
    <div class="scrim" style="align-items:center;padding:16px" onClick={(e) => { if (e.target === e.currentTarget) store.closeReport(); }}>
      <section class="sheet" style="border-radius:22px;border-bottom:2px solid var(--ink);box-shadow:0 4px 0 var(--ink);gap:12px" role="dialog" aria-label="Laporan harian">
        <header><h1><Icon n="receipt" />Laporan Harian • Hari {r.day}</h1><button type="button" class="x" aria-label="Tutup" onClick={() => store.closeReport()}><Icon n="close" /></button></header>
        <div class="card col" style="gap:8px">
          {row('Pendapatan Billing PC', r.billing)}
          {row('Penjualan Kantin', r.kantin)}
          {r.lain !== 0 && row('Lain-lain', r.lain)}
          {row('Tagihan Listrik', -r.listrik)}
          {row('Tagihan Wi-Fi', -r.wifi)}
          {(r.cicilan ?? 0) > 0 && row('Cicilan Pinjaman', -(r.cicilan ?? 0))}
          {r.gaji > 0 && row('Gaji OP Warnet', -r.gaji)}
        </div>
        <div class="card row" style={`justify-content:space-between;background:${r.profit >= 0 ? '#dcfce7' : '#fee2e2'}`}><span class="title">PROFIT BERSIH</span><b class="h2 num" style={`color:${r.profit >= 0 ? 'var(--green-lip)' : 'var(--red)'}`}>{r.profit >= 0 ? '+' : '-'}{rupiah(Math.abs(r.profit))}</b></div>
        <p class="small muted" style="margin:0;text-align:center">{r.customers} pelanggan dilayani hari ini • <button type="button" class="lnk" onClick={() => { store.closeReport(); store.openSheet('keuangan'); }}>Lihat grafik</button></p>
        <button type="button" class="btn block green" onClick={() => store.closeReport()}><Icon n="coin" />TERIMA CUAN</button>
      </section>
    </div>
  );
}
