import { t } from '../../i18n';
import { seasonEffects } from '../../data/calendar';
import { useStore } from '../store';

/** Musim yang sedang berlangsung beserta pengaruhnya ke minat calon penghuni. */
export function SeasonSheet() {
  const g = useStore().state!;
  const list = seasonEffects(g.clock.date);
  if (list.length === 0) return <p class="hint">{t('season.none')}</p>;
  return (
    <ul class="plain">
      {list.map((e) => (
        <li class="card">
          <div class="row between">
            <b>{t(`season.${e.id}`)}</b>
            {e.prospect !== 1 && <span class={`tag ${e.prospect > 1 ? 'gold' : 'bad'}`}>{t('season.prospect', { mult: String(e.prospect).replace('.', ',') })}</span>}
          </div>
          <small class="hint">{t(`seasondesc.${e.id}`)}</small>
        </li>
      ))}
    </ul>
  );
}
