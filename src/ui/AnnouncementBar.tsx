import { useState } from 'preact/hooks';
import { t } from '../i18n';
import { useStore } from './store';

const seenKey = (id: string): string => `nge-kost:ann:${id}`;

const KIND_BADGE: Record<string, { icon: string; label: string }> = {
  info: { icon: '📣', label: 'LIVE INFO' },
  warn: { icon: '⚠️', label: 'PERINGATAN' },
  maintenance: { icon: '🛠️', label: 'MAINTENANCE' },
};

/** Bilah pengumuman live teks berjalan (marquee) dari admin; bisa ditutup kecuali pemeliharaan. */
export function AnnouncementBar({ inGame = false }: { inGame?: boolean }) {
  const s = useStore();
  const [, bump] = useState(0);
  const items = s.announcements.filter((a) => {
    if (a.kind === 'maintenance') return true;
    try { return window.localStorage.getItem(seenKey(a.id)) !== '1'; } catch { return true; }
  });
  if (items.length === 0) return null;
  return (
    <div class={`ann-stack ${inGame ? 'in-game' : ''}`} role="status" aria-live="polite">
      {items.map((a) => {
        const meta = KIND_BADGE[a.kind] ?? KIND_BADGE.info!;
        const dur = `${Math.max(11, Math.min(28, 7 + a.message.length * 0.14)).toFixed(1)}s`;
        return (
          <div key={a.id} class={`ann ann-${a.kind}`}>
            <span class="ann-badge">
              <i class="ann-live-dot" aria-hidden="true" />
              <span aria-hidden="true">{meta.icon}</span>
              <b>{meta.label}</b>
            </span>
            <div class="ann-track" title={a.message}>
              <div class="ann-marquee" style={`--ann-dur:${dur}`}>
                <span class="ann-text">{a.message}</span>
                <span class="ann-sep" aria-hidden="true">✦</span>
                <span class="ann-text" aria-hidden="true">{a.message}</span>
                <span class="ann-sep" aria-hidden="true">✦</span>
              </div>
            </div>
            {a.kind !== 'maintenance' && (
              <button
                type="button"
                class="ann-x"
                aria-label={t('ann.close')}
                onClick={() => {
                  try { window.localStorage.setItem(seenKey(a.id), '1'); } catch { /* tak tersedia */ }
                  bump((n) => n + 1);
                }}
              >
                ✕
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
