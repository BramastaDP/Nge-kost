import { t } from '../../i18n';
import { averageAffinity, livingRelations, relationKind } from '../../systems/social';
import { useStore } from '../store';

export function RelationsPanel() {
  const s = useStore();
  const g = s.state!;
  const rs = livingRelations(g)
    .map((r) => ({ r, a: g.tenants[r.a]!, b: g.tenants[r.b]! }))
    .sort((x, y) => y.r.affinity - x.r.affinity);
  const friends = rs.filter((x) => x.r.affinity >= 15);
  const rivals = rs.filter((x) => x.r.affinity <= -15).reverse();
  const rest = rs.filter((x) => Math.abs(x.r.affinity) < 15);

  const row = ({ r, a, b }: (typeof rs)[number]) => {
    const kind = relationKind(r.affinity);
    const pct = Math.round(Math.abs(r.affinity));
    return (
      <li class="card rel">
        <div class="row between">
          <b>{a.name} · {b.name}</b>
          <span class={`tag ${r.affinity <= -15 ? 'bad' : ''}`}>{t(`rel.${kind}`)}</span>
        </div>
        <div class="relbar" title={`${Math.round(r.affinity)}`}>
          <i class={r.affinity < 0 ? 'neg' : 'pos'} style={{ width: `${pct / 2}%`, [r.affinity < 0 ? 'right' : 'left']: '50%' }} />
        </div>
      </li>
    );
  };

  return (
    <section>
      <p class="hint">{t('social.intro')}</p>
      {rs.length === 0 ? <p class="hint">{t('social.none')}</p> : (
        <>
          <div class="card"><b>{t('social.avg', { n: Math.round(averageAffinity(g)) })}</b></div>
          {friends.length > 0 && <><h3>{t('social.friends')}</h3><ul class="plain">{friends.map(row)}</ul></>}
          {rivals.length > 0 && <><h3>{t('social.rivals')}</h3><ul class="plain">{rivals.map(row)}</ul></>}
          {rest.length > 0 && <><h3>{t('social.neutral')}</h3><ul class="plain">{rest.map(row)}</ul></>}
        </>
      )}
    </section>
  );
}
