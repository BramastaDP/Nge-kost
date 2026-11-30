import { t } from '../../i18n';
import { formatRupiah } from '../../i18n/format';
import { CAREER_TIERS } from '../../data/career';
import { careerProgress, criteriaFor, nextTier } from '../../systems/career';
import { useStore } from '../store';

const show = (key: string, n: number): string => (key === 'netWorth' ? formatRupiah(n) : key === 'reputation' ? `${n}/100` : String(n));

/** Jenjang karier: tujuan jangka panjang dengan syarat dan hadiah tiap tingkat. */
export function CareerPanel() {
  const s = useStore();
  const g = s.state!;
  const tier = CAREER_TIERS[g.career.tier]!;
  const next = nextTier(g);
  return (
    <section class="stack">
      <p class="hint">{t('career.intro')}</p>
      <div class="card active">
        <div class="row between">
          <h3>{t(`career.${tier.id}`)}</h3>
          <span class="tag gold">{t('career.current')}</span>
        </div>
        {next ? (
          <small class="hint">{t('career.next')}: <b>{t(`career.${next.id}`)}</b> · {careerProgress(g)}%</small>
        ) : (
          <small class="pos">🏆 {t('career.done')}</small>
        )}
        {next && <div class="bar wide"><span>{t('career.next')}</span><i><b style={{ width: `${careerProgress(g)}%` }} /></i></div>}
      </div>
      {next && (
        <div class="card">
          <h3>{t(`career.${next.id}`)}</h3>
          <ul class="plain">
            {criteriaFor(g, next).map((c) => (
              <li class="row between">
                <span class={c.met ? 'pos' : ''}>{c.met ? '✅' : '🔒'} {t(`career.req.${c.key}`)}</span>
                <b>{show(c.key, c.have)} / {show(c.key, c.need)}</b>
              </li>
            ))}
          </ul>
          <small class="hint">{t('career.reward', next.reward)}</small>
        </div>
      )}
      <ul class="plain">
        {CAREER_TIERS.slice(1).map((c, i) => {
          const done = g.career.tier >= i + 1;
          return (
            <li class={`card ${done ? 'active' : ''}`}>
              <div class="row between"><b>{done ? '🏅' : '⬜'} {t(`career.${c.id}`)}</b>{done && <span class="tag">{t('career.reached', { day: g.career.reached[c.id] ?? 0 })}</span>}</div>
              <small class="hint">{t('career.reward', c.reward)}</small>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
