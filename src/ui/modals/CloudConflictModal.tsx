import { useState } from 'preact/hooks';
import { t } from '../../i18n';
import type { CloudSaveMeta } from '../../online';
import { store } from '../store';

/** Muncul bila simpanan Cloud berubah dari perangkat lain: pemain memilih pakai Cloud, menimpa, atau menunda. */
export function CloudConflictModal({ meta }: { meta: CloudSaveMeta }) {
  const [busy, setBusy] = useState(false);
  const pick = async (choice: 'cloud' | 'local' | 'later'): Promise<void> => {
    if (choice === 'later') { store.cloudConflictDismissed = true; store.notifyOnline(); return; }
    setBusy(true);
    await store.resolveConflict(choice);
    setBusy(false);
  };
  if (store.cloudConflictDismissed) return null;
  return (
    <div class="online-modal-backdrop">
      <div class="online-welcome-card" role="alertdialog" aria-label={t('conflict.title')} style="max-width:460px;padding:22px;width:92%;">
        <h2 class="auth-hero-title">⚠️ {t('conflict.title')}</h2>
        <p class="auth-hero-subtitle">{t('conflict.body', { kost: meta.kostName, days: meta.elapsedDays, nw: meta.netWorth })}</p>
        <div class="stack" style="gap:8px;">
          <button class="primary" disabled={busy} onClick={() => void pick('cloud')}>{t('conflict.use_cloud')}</button>
          <button disabled={busy} onClick={() => void pick('local')}>{t('conflict.use_local')}</button>
          <button class="tut-skip" onClick={() => void pick('later')}>{t('conflict.later')}</button>
        </div>
      </div>
    </div>
  );
}
