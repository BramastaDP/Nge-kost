import { formatRupiah } from '../../i18n/format';
import { LIGA_DAYS, ligaReward, ligaStanding } from '../../systems/liga';
import type { GameState } from '../../engine/types';
import { OnceHint } from '../OnceHint';

const pct = (n: number): string => `${n >= 0 ? '+' : ''}${(n * 100).toFixed(1).replace('.', ',')}%`;

/** Liga Juragan: musim 90 hari, peringkat berdasarkan pertumbuhan kekayaan bersih dibanding juragan lain. */
export function LigaPanel({ g }: { g: GameState }) {
  const liga = g.liga;
  if (!liga) return <p class="hint">Liga Juragan dimulai setelah hari pertama.</p>;
  const rows = ligaStanding(g);
  const rank = rows.findIndex((r) => r.player) + 1;
  const left = Math.max(0, LIGA_DAYS - (g.clock.elapsedDays - liga.startDay));
  const rw = ligaReward(liga.startNW, Math.min(rank, 4));
  return (
    <section class="stack">
      <OnceHint id="liga_intro" title="Liga Juragan">
        Tiap musim 90 hari, kamu bersaing dengan juragan lain berdasarkan pertumbuhan kekayaan bersih (persen). Tiga besar mendapat uang, berlian, dan XP.
      </OnceHint>
      <div class="card">
        <div class="row between"><b>🏆 Musim {liga.season}</b><span class="tag gold">{left} hari lagi</span></div>
        <small class="hint">Kekayaan awal musim {formatRupiah(liga.startNW)}. Peringkat sementara kamu: <b>#{rank}</b>{rw.cash > 0 ? ` · hadiah saat ini ${formatRupiah(rw.cash)}` : ''}.</small>
        <ol class="plain" style="display:grid;gap:6px;margin-top:8px;">
          {rows.map((r, i) => (
            <li key={r.name} class="row between" style={`padding:6px 10px;border-radius:10px;${r.player ? 'background:#fff3c4;border:1.5px solid #d9b55a;font-weight:800;' : 'background:#00000008;'}`}>
              <span>{i + 1}. {r.player ? `${r.name} (kamu)` : r.name}</span>
              <b class={r.gain < 0 ? 'neg' : ''}>{pct(r.gain)}</b>
            </li>
          ))}
        </ol>
      </div>
      {liga.history.length > 0 && (
        <div class="card">
          <b>Riwayat musim</b>
          <ul class="plain" style="display:grid;gap:4px;margin-top:6px;">
            {[...liga.history].reverse().map((h) => (
              <li key={h.season} class="row between"><span>Musim {h.season}</span><span>#{h.rank} · {pct(h.gain)}{h.reward > 0 ? ` · ${formatRupiah(h.reward)}` : ''}</span></li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
