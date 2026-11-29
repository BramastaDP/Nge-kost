import { useState } from 'preact/hooks';
import { t } from '../../i18n';
import { formatDateShort, formatRupiah } from '../../i18n/format';
import { LEGACY_PERKS, RETIRE_MIN_DAYS, RETIRE_MIN_LEVEL } from '../../data/legacy';
import { computeUnlockedPerks } from '../../save/legacy';
import { buildLegacyRecord, canRetire, legacySummary } from '../../systems/legacy';
import { store, useStore } from '../store';

export function LegacyPanel() {
  const s = useStore();
  const g = s.state!;
  const [confirm, setConfirm] = useState(false);
  const [err, setErr] = useState('');
  const sum = legacySummary(g);
  const previewRec = g.legacy.record ?? buildLegacyRecord(g);
  const willUnlock = computeUnlockedPerks(previewRec, g);
  const archive = store.legacy.load();
  const eligible = canRetire(g);

  const doRetire = () => {
    if (!confirm) {
      setConfirm(true);
      return;
    }
    const r = store.retire();
    if (!r.ok && r.error) setErr(t(r.error));
    setConfirm(false);
  };

  return (
    <section class="stack">
      <div class="card">
        <div class="row between">
          <h3>{t('legacy.title')}</h3>
          <span class="tag gold">{t(`grade.${sum.grade}`)}</span>
        </div>
        <div class="kv">
          <span>{t('legacy.generation', { n: g.legacy.generation })}</span>
          <span>{t('legacy.score')}: <b>{sum.score}/1000</b></span>
        </div>
        <ul class="plain factors">
          <li>{t('legacy.f_wealth')}: <b>+{sum.wealth}</b></li>
          <li>{t('legacy.f_rep')}: <b>+{sum.reputation}</b></li>
          <li>{t('legacy.f_ach')}: <b>+{sum.achievements}</b></li>
          <li>{t('legacy.f_stories')}: <b>+{sum.stories}</b></li>
          <li>{t('legacy.f_alumni')}: <b>+{sum.alumni}</b></li>
          <li>{t('legacy.f_tenure')}: <b>+{sum.tenure}</b></li>
        </ul>
      </div>

      <div class="card">
        <h3>{t('legacy.perks_title')}</h3>
        <small class="hint">{t('legacy.perks_hint')}</small>
        <ul class="plain">
          {LEGACY_PERKS.map((p) => {
            const active = g.legacy.perks.includes(p.id);
            const ready = archive.unlockedPerks.includes(p.id) || willUnlock.includes(p.id);
            return (
              <li class="row between">
                <div>
                  <b>{t(`perk.${p.id}`)}</b>
                  <div><small class="hint">{t(`perkdesc.${p.id}`)} ({t(p.unlockKey)})</small></div>
                </div>
                <span class={`tag ${active ? '' : ready ? 'gold' : 'alt'}`}>
                  {active ? t('legacy.perk_active') : ready ? t('legacy.perk_ready') : t('ach.locked')}
                </span>
              </li>
            );
          })}
        </ul>
      </div>

      {g.legacy.retired && g.legacy.record ? (
        <div class="card active">
          <h3>{t('legacy.retired_title')}</h3>
          <small>
            {t('legacy.retired_desc', {
              grade: t(`grade.${g.legacy.record.grade}`),
              score: g.legacy.record.score,
              date: formatDateShort(g.legacy.record.retiredAt),
            })}
          </small>
          <button class="primary" onClick={() => store.quit()}>{t('legacy.start_next')}</button>
        </div>
      ) : (
        <div class="card">
          <h3>{t('legacy.retire_title')}</h3>
          <small class="hint">{t('legacy.retire_hint', { days: RETIRE_MIN_DAYS, level: RETIRE_MIN_LEVEL })}</small>
          <div class="row wrap">
            <button class="primary" disabled={!eligible} onClick={doRetire}>
              {confirm ? t('legacy.retire_confirm') : t('legacy.retire_btn')}
            </button>
            {confirm && <button onClick={() => setConfirm(false)}>{t('legacy.cancel')}</button>}
          </div>
          {err && <p class="error">{err}</p>}
        </div>
      )}

      {archive.history.length > 0 && (
        <div class="card">
          <h3>{t('legacy.history_title')}</h3>
          <ul class="plain">
            {archive.history.map((h) => (
              <li class="row between">
                <span>
                  <b>Gen {h.generation}: {h.kostName}</b> · {h.playerName}
                  <div><small class="hint">{t(`grade.${h.grade}`)} · {t(`style.${h.style}`)} · {formatRupiah(h.netWorth)}</small></div>
                </span>
                <b>{h.score}</b>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
