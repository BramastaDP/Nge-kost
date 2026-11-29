import { t } from '../../i18n';
import { formatDateShort } from '../../i18n/format';
import { storyStatuses } from '../../systems/stories';
import { useStore } from '../store';

export function StoriesPanel() {
  const s = useStore();
  const g = s.state!;
  const rows = storyStatuses(g);
  const doneCount = rows.filter((r) => r.state === 'selesai').length;

  return (
    <section>
      <div class="card">
        <div class="row between">
          <b>{t('story.summary', { done: doneCount, total: rows.length })}</b>
        </div>
        <small class="hint">{t('story.intro')}</small>
      </div>
      <ul class="plain">
        {rows.map((r) => (
          <li class={`card ${r.state === 'berjalan' || r.state === 'selesai' ? 'active' : ''}`}>
            <div class="row between">
              <b>{t(`story.${r.def.id}`)}</b>
              <span class={`tag ${r.state === 'selesai' ? 'gold' : r.state === 'terputus' ? 'bad' : r.state === 'belum' ? 'alt' : ''}`}>
                {r.state === 'berjalan'
                  ? t('story.status.berjalan', { n: r.chaptersSeen, total: r.def.chapters.length })
                  : t(`story.status.${r.state}`)}
              </span>
            </div>
            <small class="hint">{t(`storydesc.${r.def.id}`)}</small>
            {r.ending && (
              <small>
                <b>{t('story.ending_label')}:</b> {t(`storyend.${r.def.id}.${r.ending}`)}
                {r.completedDate ? ` · ${formatDateShort(r.completedDate)}` : ''}
              </small>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
