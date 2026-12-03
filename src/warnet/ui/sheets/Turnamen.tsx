import { useState } from 'preact/hooks';
import { Sheet, rupiah } from '../kit';
import { Icon } from '../Icon';
import { store, useStore } from '../store';
import { tournamentAvailable } from '../../engine/commands';
import { regulars } from '../../engine/state';

const GAMES = ['Point Blank', 'Mobile Legends', 'Valorant'];

export function TurnamenSheet() {
  const s = useStore(); const g = s.state!;
  const [game, setGame] = useState(GAMES[0]!);
  const ready = regulars(g).filter((x) => x.status !== 'rusak').length;
  const avail = tournamentAvailable(g);
  const ticket = Math.round((ready * 120_000) / 10_000) * 10_000;
  return (
    <Sheet title="Turnamen Mabar Kampung" icon="trophy">
      <article class="card col">
        <span class="chip" style="align-self:flex-start">Event Mingguan</span>
        <div class="h2">PIALA {g.name} • 5v5</div>
        <p class="small muted" style="margin:0">Ajak tim RT sebelah adu mekanik di bilik PC kamu! Selama turnamen (19:00–23:00) pelanggan umum berkurang.</p>
        {g.tournament && <span class="chip green">Turnamen hari ini: {g.tournament.game}</span>}
      </article>
      <h3 class="title" style="margin:2px 0 0">Pilih Game Lomba</h3>
      <div class="row" style="gap:8px;flex-wrap:wrap">{GAMES.map((x) => <button type="button" class={`btn sm ${x === game ? '' : 'white'}`} onClick={() => setGame(x)}>{x}</button>)}</div>
      <p class="small muted" style="margin:0">Minimal 6 bilik PC siap pakai (kamu punya {ready}).</p>
      <article class="card col"><div class="title">Estimasi Cuan & Hadiah</div>
        <div class="row" style="justify-content:space-between"><span>Tiket & Kantin</span><b class="num" style="color:var(--green-lip)">+{rupiah(ticket)}</b></div>
        <div class="row" style="justify-content:space-between"><span>Bonus Reputasi</span><b>+0.1 ★</b></div>
        <div class="row" style="justify-content:space-between"><span>Trofi Pajangan</span><b>Piala Emas</b></div></article>
      <button type="button" class="btn block green" disabled={!avail || ready < 6 || !!g.tournament} onClick={() => { if (store.act({ type: 'start_tournament', game }, 'Turnamen dimulai malam ini!').ok) store.openSheet(null); }}><Icon n="trophy" />GELAR TURNAMEN ({rupiah(300_000)})</button>
      {!avail && !g.tournament && <p class="small muted" style="margin:0">Turnamen tersedia sekali tiap 7 hari, dari Hari 3, dan harus dimulai sebelum jam 18:00.</p>}
    </Sheet>
  );
}
