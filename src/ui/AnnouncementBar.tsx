import { useState } from 'preact/hooks';
import { t } from '../i18n';
import { useStore } from './store';

const seenKey = (id: string): string => `nge-kost:ann:${id}`;

/** Bilah pengumuman dari admin (info, peringatan, atau pemeliharaan); bisa ditutup per pengumuman, kecuali pemeliharaan. */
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
      {items.map((a) => (
        <div class={`ann ann-${a.kind}`}>
          <span class="ann-ico" aria-hidden="true">{a.kind === 'maintenance' ? '🛠️' : a.kind === 'warn' ? '⚠️' : '📣'}</span>
          <span class="ann-text">{a.message}</span>
          {a.kind !== 'maintenance' && (
            <button class="ann-x" aria-label={t('ann.close')} onClick={() => { try { window.localStorage.setItem(seenKey(a.id), '1'); } catch { /* tak tersedia */ } bump((n) => n + 1); }}>✕</button>
          )}
        </div>
      ))}
    </div>
  );
}
