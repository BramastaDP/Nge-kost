import { useState } from 'preact/hooks';
import { store, useStore } from './store';

/** Layar penuh yang memblokir permainan selama admin menyalakan mode pemeliharaan; hilang sendiri begitu dimatikan. */
export function MaintenanceGate() {
  const s = useStore();
  const [busy, setBusy] = useState(false);
  if (!s.maintenance.active) return null;
  const recheck = async (): Promise<void> => {
    setBusy(true);
    await store.pullConfig(true);
    setBusy(false);
  };
  return (
    <div class="maint-gate" role="alertdialog" aria-modal="true" aria-labelledby="maint-title">
      <div class="maint-card">
        <div class="maint-ico" aria-hidden="true">🛠️</div>
        <h2 id="maint-title">Sedang Pemeliharaan</h2>
        <p>{s.maintenance.message || 'Server sedang dalam pemeliharaan singkat. Progresmu aman tersimpan.'}</p>
        <small>Permainan dijeda dan akan lanjut otomatis begitu pemeliharaan selesai.</small>
        <button type="button" class="primary" disabled={busy} onClick={() => void recheck()}>{busy ? 'Memeriksa…' : 'Cek lagi'}</button>
      </div>
    </div>
  );
}
