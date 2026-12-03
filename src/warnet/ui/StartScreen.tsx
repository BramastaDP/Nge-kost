import { Icon } from './Icon';
import { img } from './kit';
import { store, useStore } from './store';
import { online } from '../online';

export function StartScreen() {
  useStore();
  const has = store.hasSave();
  return (
    <div class="start">
      <header class="row" style="justify-content:space-between">
        <span class="pill"><span class="dot" style="position:static;display:inline-block;width:10px;height:10px;background:var(--green)" />v1.0 • Server Indo</span>
        <a class="ibtn" href="/" aria-label="Pilih game" style="text-decoration:none;color:inherit"><Icon n="home" /></a>
      </header>
      <main class="start-main">
        <div class="col" style="align-items:center;gap:10px">
          <div class="logo"><h1 class="fd"><span>NGE-</span><b>WARNET</b></h1></div>
          <span class="chip" style="padding:4px 14px;background:var(--cyan);letter-spacing:.08em">SIMULATOR TYCOON</span>
        </div>
        <div class="hero card"><img src={img('hero')} alt="Warnet ramai di malam hari" /></div>
        <article class="card cream col" style="gap:12px">
          <div>
            <h2 class="h2">Siap Jadi Juragan?</h2>
            <p class="small muted" style="margin:4px 0 0">Kelola bilik PC, kantin Indomie, dan hadapi razia Satpol PP langsung dari browser.</p>
          </div>
          {has && <button type="button" class="btn block" onClick={() => { if (!store.load()) store.newGame(); }}><Icon n="play" />LANJUTKAN</button>}
          <button type="button" class={`btn block${has ? ' white' : ''}`} onClick={() => { if (has) store.ask({ title: 'Mulai baru?', text: 'Progres yang tersimpan akan ditimpa.', yes: 'Mulai baru', danger: true, onYes: () => store.newGame() }); else store.newGame(); }}><Icon n={has ? 'refresh' : 'play'} />{has ? 'MULAI BARU' : 'MAIN SEKARANG'}</button>
          <button type="button" class="btn block white" onClick={() => store.openSheet('akun')}><Icon n="user" />{online.user() ? `Akun: ${online.user()!.username} • Cloud Save` : 'Masuk / Daftar (Simpan Progres)'}</button>
          <p class="small muted" style="margin:0;text-align:center">Progres tersimpan otomatis di browser kamu{store.legacy().runs > 0 ? ` • Warisan juragan: +Rp ${store.legacy().bonus.toLocaleString('id-ID')} modal awal` : ''}</p>
        </article>
      </main>
      <footer class="small muted" style="text-align:center">Dibuat untuk Juragan Warnet Nusantara</footer>
    </div>
  );
}
