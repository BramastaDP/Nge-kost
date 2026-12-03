import { t } from '../i18n';
import { APP_VERSION } from '../online/telemetry';

export const DEVELOPER_NAME = 'Bramasta Dhuanda Prastiko';
export const WATERMARK_YEAR = '2026';
export const WATERMARK_TEXT = `Developed by ${DEVELOPER_NAME} | ${WATERMARK_YEAR}`;

interface WatermarkProps {
  variant?: 'footer' | 'hud' | 'compact';
  onFeedback?: () => void;
}

export function Watermark({ variant = 'footer', onFeedback }: WatermarkProps) {
  if (variant === 'hud') {
    return (
      <div class="wm-hud" aria-label={WATERMARK_TEXT}>
        <span class="wm-hud-text">{WATERMARK_TEXT}</span>
        {onFeedback && (
          <button
            type="button"
            class="wm-hud-fb"
            onClick={onFeedback}
            title="Kirim masukan tentang game Nge-Kost"
            aria-label="Kirim masukan tentang game"
          >
            💬 Masukan
          </button>
        )}
      </div>
    );
  }

  if (variant === 'compact') {
    return (
      <div class="wm-compact" aria-label={WATERMARK_TEXT}>
        <span>{WATERMARK_TEXT}</span>
      </div>
    );
  }

  return (
    <footer class="wm-footer">
      <div class="wm-card">
        <div class="wm-id">
          <span class="wm-logo" aria-hidden="true">🏠</span>
          <div class="wm-name">
            <b>Nge-Kost</b>
            <small>Simulasi juragan kost</small>
          </div>
          <span class="wm-ver">v{APP_VERSION}</span>
        </div>
        <p class="wm-credit" aria-label={WATERMARK_TEXT}>Dibuat oleh <b>{DEVELOPER_NAME}</b> · {WATERMARK_YEAR}</p>
        <nav class="wm-links" aria-label="Tautan">
          {onFeedback && <button type="button" class="wm-chip fb" onClick={onFeedback}><span aria-hidden="true">💬</span> Kotak masukan</button>}
          <a class="wm-chip" href="./privasi.html" target="_blank" rel="noopener"><span aria-hidden="true">🔒</span> {t('report.privacy')}</a>
          <a class="wm-chip" href="./ketentuan.html" target="_blank" rel="noopener"><span aria-hidden="true">📄</span> {t('report.terms')}</a>
          <a class="wm-chip" href="/"><span aria-hidden="true">🎮</span> Game lain</a>
        </nav>
      </div>
    </footer>
  );
}
