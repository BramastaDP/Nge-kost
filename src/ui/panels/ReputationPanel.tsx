import { t } from '../../i18n';
import { formatDateShort } from '../../i18n/format';
import { reputationFactors, reviewAverage } from '../../systems/reputation';
import { useStore } from '../store';

export function ReputationPanel() {
  const s = useStore();
  const g = s.state!;
  const { target, factors } = reputationFactors(g);
  const avg = reviewAverage(g);
  const level = Math.min(4, Math.floor(g.reputation / 20));
  const reviews = [...g.reviews].reverse().slice(0, 8);
  return (
    <section>
      <div class="card">
        <h3>{t('rep.title')}: {Math.round(g.reputation)}/100</h3>
        <div class="bar wide"><span>{t(`rep.level.${level}`)}</span><i><b style={{ width: `${Math.round(g.reputation)}%` }} /></i></div>
        <small class="hint">{t('rep.target')}: <b>{Math.round(target)}</b>. {t('rep.hint')}</small>
        <ul class="plain factors">
          {factors.filter((f) => Math.abs(f.value) >= 0.5).sort((a, b) => a.value - b.value).map((f) => (
            <li class={f.value < 0 ? 'neg' : 'pos'}>{f.value > 0 ? '+' : ''}{f.value.toFixed(1)} {t(f.key)}</li>
          ))}
        </ul>
      </div>
      <h3>{t('rep.reviews_title')}{avg !== null && <small class="hint"> · {t('rep.avg', { n: avg.toFixed(1) })}</small>}</h3>
      {reviews.length === 0 && <p class="hint">{t('rep.no_reviews')}</p>}
      <ul class="plain">
        {reviews.map((r) => (
          <li class="card">
            <div class="row between">
              <b>{r.name}</b>
              <span class="stars">{'★'.repeat(r.stars)}<i>{'★'.repeat(5 - r.stars)}</i></span>
            </div>
            <small>{t(r.textKey)}</small>
            <small class="hint">{formatDateShort(r.date)}</small>
          </li>
        ))}
      </ul>
    </section>
  );
}
