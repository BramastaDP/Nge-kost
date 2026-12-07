import { t } from '../../i18n';
import { formatRupiah } from '../../i18n/format';
import type { GameState, Holding } from '../../engine/types';
import { bizCompetition, bizPromoCost, promoActive } from '../../systems/competition';
import { store } from '../store';

/** Kondisi persaingan satu usaha: pesaing di sekitar, pangsa pasar, dan tombol promo. */
export function BizCompetition({ g, h }: { g: GameState; h: Holding }) {
  if (!h.building) return null;
  const c = bizCompetition(g, h);
  const promoOn = promoActive(g, h);
  const cost = bizPromoCost(g, h);
  const pct = Math.round(c.share * 100);
  const tone = c.rivals.length === 0 ? 'gold' : c.mult >= 0.85 ? 'alt' : 'bad';
  return (
    <div class="stack" style="gap:4px;">
      <div class="row between" style="align-items:center;">
        <small><b>Persaingan:</b> {c.rivals.length === 0 ? 'belum ada pesaing' : `${c.rivals.length} pesaing · pangsamu ${pct}%`}</small>
        <span class={`tag ${tone}`}>Pendapatan ×{c.mult.toFixed(2).replace('.', ',')}</span>
      </div>
      {c.rivals.length > 0 && (
        <small class="hint">
          {c.rivals.map((r) => `${r.name}${(r.promoUntilDay ?? 0) > g.clock.elapsedDays ? ' 🔥 promo' : ''}`).join(' · ')}
        </small>
      )}
      <div class="row between" style="align-items:center;gap:8px;">
        <small class="hint">{promoOn ? `Promo aktif sampai hari ke-${h.promoUntilDay}` : 'Stok terjaga, tingkat bangunan, dan promo memperkuat usahamu.'}</small>
        <button disabled={promoOn || g.finance.cash < cost} onClick={() => store.dispatch({ type: 'biz_promo', lotId: h.lotId })} title={t('biz.promo_hint')}>
          📣 Promo ({formatRupiah(cost)})
        </button>
      </div>
    </div>
  );
}
