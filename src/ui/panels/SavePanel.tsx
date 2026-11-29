import { useState } from 'preact/hooks';
import { t } from '../../i18n';
import { formatDateShort } from '../../i18n/format';
import { parseIso } from '../../engine/calendar';
import { SLOTS } from '../../save';
import { store, useStore } from '../store';

export function SavePanel() {
  const s = useStore();
  const g = s.state!;
  const [note, setNote] = useState('');
  const metas = new Map(s.saves.list().map((m) => [m.slot, m]));
  const user = s.online.currentUser();

  const download = () => {
    const blob = new Blob([s.saves.exportJson(g)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `nge-kost-${g.meta.seed}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <section>
      <h2>{t('save.title')}</h2>
      <p class="hint">{t('save.seed_info', { seed: g.meta.seed })}</p>
      <ul class="plain">
        {SLOTS.map((slot) => {
          const m = metas.get(slot);
          return (
            <li class="card row between">
              <span>
                <b>{t(`slot.${slot}`, { n: slot })}</b>
                <br /><small class="hint">{m ? `${m.kostName} · ${formatDateShort(parseIso(m.date))}` : t('save.empty')}</small>
              </span>
              <span class="row">
                {slot !== 'auto' && <button onClick={() => { s.saves.save(slot, g); setNote(t('save.saved')); store.setSpeed(store.speed); }}>{t('save.save')}</button>}
                {m && <button onClick={() => { const st = s.saves.load(slot); if (st) s.loadState(st); }}>{t('save.load')}</button>}
                {m && slot !== 'auto' && <button class="danger" onClick={() => { s.saves.delete(slot); setNote(t('save.deleted')); store.setSpeed(store.speed); }}>{t('save.delete')}</button>}
              </span>
            </li>
          );
        })}
      </ul>
      <div class="row wrap">
        <button onClick={download}>{t('save.export')}</button>
        {user && !user.isGuest && (
          <button onClick={async () => { const r = await s.online.uploadCloudSave('auto', g); setNote(r.ok ? t('cloud.uploaded', { slot: 'auto' }) : t(r.error ?? 'err.network')); }}>
            ☁️ {t('cloud.quick_sync')}
          </button>
        )}
        <button class="danger" onClick={() => { if (confirm(t('save.quit_confirm'))) s.quit(); }}>{t('save.quit')}</button>
      </div>
      {note && <p class="hint">{note}</p>}
    </section>
  );
}
