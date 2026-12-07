import { DANA_COOLDOWN_DAYS, DANA_TIERS, danaCost, RT_RANKS, rtRank, rtRep } from '../../systems/cityMoments';
import { formatRupiah } from '../../i18n/format';
import { store } from '../store';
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
      <div class="stack" style="gap:6px;margin-top:8px;">
        <b style="font-size:.85rem;">Dana Kampung</b>
        <small class="hint">Salurkan kekayaanmu untuk lingkungan. Jeda {DANA_COOLDOWN_DAYS} hari antar sumbangan.</small>
        {DANA_TIERS.map((t) => {
          const cost = danaCost(g, t.id);
          const wait = g.world.lastDonateDay === undefined ? 0 : Math.max(0, DANA_COOLDOWN_DAYS - (g.clock.elapsedDays - g.world.lastDonateDay));
          return (
            <button key={t.id} type="button" disabled={wait > 0 || g.finance.cash < cost} onClick={() => store.dispatch({ type: 'donate_dana', tier: t.id })} style="text-align:left;display:grid;gap:2px;">
              <span>{t.label} · {formatRupiah(cost)}</span>
              <small class="hint">{wait > 0 ? `${wait} hari lagi` : `🏘️ +${t.rt} · ⭐ +${t.rep}`}</small>
            </button>
          );
        })}
      </div>
    </div>
  );
}
