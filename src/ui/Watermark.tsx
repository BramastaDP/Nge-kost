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
      <div class="wm-pill">
        <span class="wm-brand">{WATERMARK_TEXT}</span>
        <span class="wm-sep" aria-hidden="true">·</span>
        <span class="wm-ver">Nge-Kost v{APP_VERSION}</span>
      </div>
      <div class="wm-links">
        {onFeedback && (
          <>
            <button type="button" class="wm-link-btn" onClick={onFeedback}>
              💬 Kotak Masukan
            </button>
            <span aria-hidden="true">·</span>
          </>
        )}
        <a href="./privasi.html" target="_blank" rel="noopener">{t('report.privacy')}</a>
        <span aria-hidden="true">·</span>
        <a href="./ketentuan.html" target="_blank" rel="noopener">{t('report.terms')}</a>
      </div>
    </footer>
  );
}
