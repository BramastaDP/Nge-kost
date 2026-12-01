import { t } from '../../i18n';
import { formatRupiah } from '../../i18n/format';
import type { GameState } from '../../engine/types';
import { endingSummary } from '../../systems/career';

export const endingKey = (g: GameState): string => `nge-kost:ending:${g.meta.seed}`;

/** Layar tamat: muncul sekali saat pemain mencapai Juragan Legenda; pilih lanjut main atau wariskan kost. */
export function EndingModal({ g, onContinue, onLegacy }: { g: GameState; onContinue: () => void; onLegacy: () => void }) {
  const s = endingSummary(g);
  return (
    <div class="online-modal-backdrop">
      <div class="online-welcome-card" role="dialog" aria-label={t('ending.title')} style="max-width:460px;padding:22px;width:92%;">
        <h2 class="auth-hero-title">🏆 {t('ending.title')}</h2>
        <p class="auth-hero-subtitle">{t('ending.body', { kost: g.properties[0]?.name ?? '' })}</p>
        <ul class="plain ending-stats">
          <li><span>{t('ending.time')}</span><b>{t('ending.time_val', { years: s.years, days: s.days })}</b></li>
          <li><span>{t('ending.networth')}</span><b>{formatRupiah(s.netWorth)}</b></li>
          <li><span>{t('ending.rooms')}</span><b>{s.rooms}</b></li>
          <li><span>{t('ending.branches')}</span><b>{s.branches}</b></li>
          <li><span>{t('ending.reputation')}</span><b>{s.reputation}</b></li>
          <li><span>{t('ending.tenants')}</span><b>{s.tenants}</b></li>
        </ul>
        <div class="stack" style="gap:8px;">
          <button class="primary" onClick={onContinue}>{t('ending.continue')}</button>
          <button onClick={onLegacy}>{t('ending.legacy')}</button>
        </div>
      </div>
    </div>
  );
}
