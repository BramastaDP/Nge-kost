import { t } from '../../i18n';
import { formatDateShort } from '../../i18n/format';
import { TIER_XP, type AchievementTier } from '../../data/achievements';
import { achievementStatuses } from '../../systems/achievements';
import { useStore } from '../store';

const TIER_CLASS: Record<AchievementTier, string> = {
  perunggu: 'bronze',
  perak: 'silver',
  emas: 'gold',
  legenda: 'gold',
};

export function AchievementsPanel() {
  const s = useStore();
  const g = s.state!;
  const rows = achievementStatuses(g).sort((a, b) => Number(b.unlocked) - Number(a.unlocked));
  const unlockedCount = rows.filter((r) => r.unlocked).length;

  return (
    <section>
      <div class="card">
        <div class="row between">
          <b>{t('ach.summary', { done: unlockedCount, total: rows.length })}</b>
          <span class="tag gold">{Math.round((unlockedCount / rows.length) * 100)}%</span>
        </div>
        <small class="hint">{t('ach.intro')}</small>
      </div>
      <ul class="plain">
        {rows.map((r) => (
          <li class={`card ${r.unlocked ? 'active' : ''}`}>
            <div class="row between">
              <b>{r.unlocked ? '🏅 ' : '🔒 '}{t(`ach.${r.def.id}`)}</b>
              <span class={`tag ${TIER_CLASS[r.def.tier]}`}>{t(`tier.${r.def.tier}`)}</span>
            </div>
            <small class="hint">{t(`achdesc.${r.def.id}`)}</small>
            <div class="row between">
              <small>{t('ach.xp', { xp: TIER_XP[r.def.tier] })}</small>
              <small class="hint">{r.date ? formatDateShort(r.date) : t('ach.locked')}</small>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
