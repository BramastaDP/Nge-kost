import { RT_RANKS, rtRank, rtRep } from '../../systems/cityMoments';
import type { GameState } from '../../engine/types';
import { OnceHint } from '../OnceHint';

/** Kartu reputasi lingkungan: kepercayaan warga RT yang menambah minat calon penghuni (maks. +8%). */
export function RtCard({ g }: { g: GameState }) {
  const v = Math.round(rtRep(g));
  const r = rtRank(g);
  const next = r.next;
  const pct = Math.min(100, v);
  return (
    <div class="card" style="margin-top:10px;">
      <OnceHint id="rt_intro" title="Reputasi Lingkungan">
        Warga RT makin percaya padamu tiap kali kamu ikut momen kota dan festival kampung. Semakin tinggi, semakin banyak calon penghuni tertarik.
      </OnceHint>
      <div class="row between">
        <b>🏘️ Reputasi Lingkungan</b>
        <span class="tag gold">{r.title}</span>
      </div>
      <div class="pdk-clean" style="height:8px;margin:8px 0;" title={`${v}/100`}><i style={{ width: `${pct}%` }} /></div>
      <small class="hint">
        {v}/100 · minat calon penghuni +{((v / 100) * 8).toFixed(1).replace('.', ',')}%.
        {next !== null ? ` Berikutnya: ${RT_RANKS.find((x) => x.min === next)?.title} di ${next}.` : ' Peringkat tertinggi.'}
        {' '}Ikuti momen kota dan festival kampung untuk menaikkannya.
      </small>
    </div>
  );
}
