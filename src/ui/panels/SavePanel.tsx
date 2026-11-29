import { useEffect, useState } from 'preact/hooks';
import { t } from '../../i18n';
import { formatDateShort, formatRupiah } from '../../i18n/format';
import { parseIso } from '../../engine/calendar';
import type { CloudSaveMeta } from '../../online';
import { SLOTS } from '../../save';
import { useStore } from '../store';

export function SavePanel() {
  const s = useStore();
  const g = s.state!;
  const [note, setNote] = useState('');
  const [cloudSaves, setCloudSaves] = useState<CloudSaveMeta[]>([]);
  const [busy, setBusy] = useState(false);
  const user = s.online.currentUser();

  const refreshCloud = async () => {
    if (!user || user.isGuest) {
      setCloudSaves([]);
      return;
    }
    setBusy(true);
    const r = await s.online.listCloudSaves();
    setBusy(false);
    if (r.ok) setCloudSaves(r.data ?? []);
    else setNote(t(r.error ?? 'err.network'));
  };

  useEffect(() => {
    void refreshCloud();
  }, [user?.id]);

  const cloudMap = new Map(cloudSaves.map((c) => [c.slot, c]));
  const syncLabel = !s.isOnline
    ? '📡 Koneksi terputus — perubahan menunggu sambungan internet.'
    : s.cloudSyncState === 'syncing'
      ? '☁️ Sedang menyinkronkan ke server Supabase...'
      : s.cloudSyncState === 'error'
        ? '⚠️ Gagal sinkron terakhir, klik Sinkron Sekarang untuk mencoba ulang.'
        : '☁️ Cloud Save Online aktif — progres tersimpan ke server Supabase.';

  return (
    <section class="stack" style="gap:10px;">
      <div class="row between" style="align-items:center;">
        <h2>{t('save.title')} (Cloud)</h2>
        <button type="button" disabled={busy} onClick={() => void refreshCloud()} style="padding:4px 10px;font-size:0.78rem;">
          ↻ Segarkan
        </button>
      </div>
      <small class="hint">{syncLabel}</small>
      <ul class="plain">
        {SLOTS.map((slot) => {
          const cs = cloudMap.get(slot);
          return (
            <li class="card row between">
              <span>
                <b>{t(`slot.${slot}`, { n: slot })}</b>
                <br />
                <small class="hint">
                  {cs
                    ? `${cs.kostName} · ${t(`city.${cs.cityId}`)} · ${formatDateShort(parseIso(cs.gameDate))} · ${formatRupiah(cs.netWorth)}`
                    : t('save.empty')}
                </small>
              </span>
              <span class="row">
                {slot !== 'auto' && (
                  <button
                    disabled={busy || !user || user.isGuest}
                    onClick={async () => {
                      setBusy(true);
                      s.saves.save(slot, g);
                      const r = await s.syncCloud(slot);
                      setNote(r.ok ? `✅ ${t('cloud.uploaded', { slot })}` : t(r.error ?? 'err.network'));
                      await refreshCloud();
                    }}
                  >
                    {t('save.save')}
                  </button>
                )}
                {cs && (
                  <button
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      const r = await s.online.downloadCloudSave(slot);
                      setBusy(false);
                      if (!r.ok || !r.data) setNote(t(r.error ?? 'err.cloud_missing'));
                      else s.loadState(r.data);
                    }}
                  >
                    {t('save.load')}
                  </button>
                )}
                {cs && slot !== 'auto' && (
                  <button
                    class="danger"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      const r = await s.online.deleteCloudSave(slot);
                      setNote(r.ok ? t('save.deleted') : t(r.error ?? 'err.network'));
                      await refreshCloud();
                    }}
                  >
                    {t('save.delete')}
                  </button>
                )}
              </span>
            </li>
          );
        })}
      </ul>
      <div class="row wrap">
        {user && !user.isGuest && (
          <button
            class="primary"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              const r = await s.syncCloud('auto');
              setNote(r.ok ? `✅ ${t('cloud.uploaded', { slot: 'auto' })}` : t(r.error ?? 'err.network'));
              await refreshCloud();
            }}
          >
            ☁️ {t('cloud.quick_sync')}
          </button>
        )}
        <button class="danger" onClick={() => { if (confirm(t('save.quit_confirm'))) s.quit(); }}>{t('save.quit')}</button>
      </div>
      {note && <p class="hint">{note}</p>}
    </section>
  );
}
