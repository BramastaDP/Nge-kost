import { useEffect, useState } from 'preact/hooks';
import { t } from '../../i18n';
import { formatDateShort, formatRupiah } from '../../i18n/format';
import { parseIso } from '../../engine/calendar';
import type { CloudSaveMeta } from '../../online';
import { SLOTS } from '../../save';
import { decodeSaveCode, encodeSaveCode } from '../../save/code';
import { diagnostics } from '../errorLog';
import { sendReport } from '../../online/telemetry';
import { quality } from '../world/quality';
import { useStore } from '../store';

export function SavePanel() {
  const s = useStore();
  const g = s.state!;
  const [note, setNote] = useState('');
  const [cloudSaves, setCloudSaves] = useState<CloudSaveMeta[]>([]);
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState('');
  const [reportMsg, setReportMsg] = useState('');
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
      <div class="card stack" style="gap:6px;">
        <b>{t('code.title')}</b>
        <small class="hint">{t('code.hint')}</small>
        <textarea
          rows={3}
          value={code}
          placeholder="NK1:..."
          onInput={(e) => setCode((e.target as HTMLTextAreaElement).value)}
          style="width:100%;font-family:monospace;font-size:0.72rem;"
        />
        <div class="row wrap">
          <button
            type="button"
            onClick={async () => {
              const c = await encodeSaveCode(g);
              setCode(c);
              try { await navigator.clipboard.writeText(c); setNote(`✅ ${t('code.copied')}`); } catch { setNote(t('code.made')); }
            }}
          >
            📋 {t('code.make')}
          </button>
          <button
            type="button"
            disabled={code.trim().length < 8}
            onClick={async () => {
              try {
                const st = await decodeSaveCode(code);
                if (!confirm(t('code.confirm', { kost: st.properties[0]?.name ?? '-', days: st.clock.elapsedDays }))) return;
                s.loadState(st);
              } catch (e) {
                setNote(`⚠️ ${e instanceof Error ? e.message : t('err.network')}`);
              }
            }}
          >
            ⬇️ {t('code.load')}
          </button>
        </div>
      </div>
      <div class="card stack" style="gap:6px;">
        <b>{t('report.title')}</b>
        <small class="hint">{t('report.hint')}</small>
        <textarea
          rows={2}
          value={reportMsg}
          placeholder={t('report.msg_ph')}
          onInput={(e) => setReportMsg((e.target as HTMLTextAreaElement).value)}
          style="width:100%;font-size:0.82rem;"
        />
        <div class="row wrap">
          <button
            type="button"
            class="primary"
            disabled={busy}
            onClick={async () => {
              let ls: Storage | null = null;
              try { ls = window.localStorage; } catch { ls = null; }
              const text = diagnostics(ls, g, { 'Kecepatan': `${s.speed}×`, 'Kualitas grafis': `${quality.setting}${quality.low ? ' (hemat aktif)' : ''}` });
              setBusy(true);
              const ok = await sendReport(user && !user.isGuest ? user.accessToken ?? null : null, reportMsg, text);
              setBusy(false);
              setNote(ok ? `✅ ${t('report.sent')}` : t('report.send_fail'));
              if (ok) setReportMsg('');
            }}
          >
            📨 {t('report.send')}
          </button>
          <button
            type="button"
            onClick={async () => {
              let ls: Storage | null = null;
              try { ls = window.localStorage; } catch { ls = null; }
              const text = diagnostics(ls, g, { 'Kecepatan': `${s.speed}×`, 'Kualitas grafis': `${quality.setting}${quality.low ? ' (hemat aktif)' : ''}` });
              try { await navigator.clipboard.writeText(text); setNote(`✅ ${t('report.copied')}`); } catch { setNote(text); }
            }}
          >
            🛟 {t('report.copy')}
          </button>
          <a href="./privasi.html" target="_blank" rel="noopener">{t('report.privacy')}</a>
          <a href="./ketentuan.html" target="_blank" rel="noopener">{t('report.terms')}</a>
        </div>
      </div>
      {note && <p class="hint" style="white-space:pre-wrap;">{note}</p>}
    </section>
  );
}
