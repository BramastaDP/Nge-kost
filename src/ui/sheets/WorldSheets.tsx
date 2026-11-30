import { t } from '../../i18n';
import { formatRupiah } from '../../i18n/format';
import { gateOpen, GATES, levelOf } from '../../data/progress';
import { BUILDINGS, LOTS } from '../../data/world';
import { effectsOf } from '../../data/neighborhood';
import { allRooms } from '../../engine/helpers';
import type { GameState } from '../../engine/types';
import { currentTip } from '../tips';
import { districtUnlockCost, NORTH_MIN_REP } from '../../systems/expansion';
import { commonCost, hasCommon } from '../../systems/facilities';
import { LotActions } from '../panels/LotActions';
import { store, useStore } from '../store';

export function BuildingSheet({ id }: { id: string }) {
  const s = useStore();
  const g = s.state!;
  const b = BUILDINGS.find((x) => x.id === id);
  if (!b) return null;
  if (b.type === 'locked') {
    const unlocked = g.world?.unlockedNorth;
    const lv = levelOf(g.progress.xp);
    const needLv = GATES.kawasan;
    const cost = districtUnlockCost(g);
    const okLv = gateOpen(g.progress.xp, 'kawasan');
    const okRep = g.reputation >= NORTH_MIN_REP;
    const okCash = g.finance.cash >= cost;
    return (
      <section class="stack">
        <div class={`card ${unlocked ? 'active' : ''}`}>
          <div class="row between">
            <h3>{unlocked ? t('world.north_open_title') : t('world.name.locked')}</h3>
            <span class={`tag ${unlocked ? 'gold' : 'alt'}`}>{unlocked ? t('world.north_open_badge') : t('world.north_locked_badge')}</span>
          </div>
          <p>{unlocked ? t('world.north_open_desc') : t('world.north_locked_desc')}</p>
          <ul class="plain">
            <li><small>• {t('world.north_perk_1')}</small></li>
            <li><small>• {t('world.north_perk_2')}</small></li>
            <li><small>• {t('world.north_perk_3')}</small></li>
          </ul>
          {!unlocked && (
            <>
              <div class="stack">
                <small class={okLv ? 'pos' : 'neg'}>{okLv ? '✅' : '🔒'} {t('world.north_req_lv', { need: needLv, cur: lv })}</small>
                <small class={okRep ? 'pos' : 'neg'}>{okRep ? '✅' : '🔒'} {t('world.north_req_rep', { need: NORTH_MIN_REP, cur: Math.round(g.reputation) })}</small>
                <small class={okCash ? 'pos' : 'neg'}>{okCash ? '✅' : '🔒'} {t('world.north_req_cash', { cost })}</small>
              </div>
              <button
                class="primary"
                disabled={!okLv || !okRep || !okCash}
                onClick={() => store.dispatch({ type: 'unlock_district' })}
              >
                {t('world.north_unlock_btn', { cost: formatRupiah(cost) })}
              </button>
            </>
          )}
        </div>
      </section>
    );
  }
  return (
    <div class="card">
      <h3>{b.label ?? t(`world.name.${b.type}`)}</h3>
      {b.sub && <span class="tag">{b.sub}</span>}
      <p>{t(`world.type.${b.type}`)}</p>
      {effectsOf(b).length > 0 && (
        <div class="stack">
          <small class="hint">{t('world.effect_title')}</small>
          <div class="tags">
            {effectsOf(b).map((e) => <span class="tag alt">{t('world.effect_line', { occ: `occupation.${e.occupation}`, pct: e.pct })}</span>)}
          </div>
        </div>
      )}
    </div>
  );
}

export function LotSheet({ id }: { id: string }) {
  const s = useStore();
  const g = s.state!;
  const l = LOTS.find((x) => x.id === id);
  if (!l) return null;
  return (
    <div class="card">
      <h3>{l.name}</h3>
      <LotActions g={g} lot={l} />
    </div>
  );
}

export function ParkingSheet() {
  const s = useStore();
  const g = s.state!;
  const built = hasCommon(g, 'parkir');
  const cost = commonCost(g, 'parkir');
  return (
    <div class="card">
      <h3>{t('world.parking_title')}</h3>
      <p>{built ? t('world.parking_has') : t('world.parking_text')}</p>
      {!built && (
        <button class="primary" disabled={g.finance.cash < cost} onClick={() => store.dispatch({ type: 'build_common', id: 'parkir' })}>
          {t('world.parking_build', { cost })}
        </button>
      )}
    </div>
  );
}

export function TipsSheet({ g }: { g: GameState }) {
  const tip = currentTip(g);
  const steps = [
    { id: 1, done: (g.stats.roomManaged ?? 0) + (g.stats.rentSet ?? 0) >= 1 || allRooms(g).some((r) => r.cleanliness >= 95) },
    { id: 2, done: (g.stats.moveIns ?? 0) >= 1 || (g.stats.screens ?? 0) >= 1 },
    { id: 3, done: (g.stats.campaigns ?? 0) >= 1 },
    { id: 4, done: (g.stats.rulesChanged ?? 0) >= 1 },
    { id: 5, done: g.missions.claimed.length >= 1 },
  ];
  const doneCount = steps.filter((x) => x.done).length;
  return (
    <section class="stack">
      <div class={`card ${tip.urgent ? 'tip-urgent' : ''}`}>
        <p>💡 {t(tip.key, tip.params)}</p>
      </div>
      <div class="card">
        <div class="row between">
          <h3>{t('guide.title')}</h3>
          <span class={`tag ${doneCount === steps.length ? 'gold' : 'alt'}`}>{doneCount}/{steps.length}</span>
        </div>
        <small class="hint">{doneCount === steps.length ? t('guide.done') : t('guide.intro')}</small>
        <ul class="plain">
          {steps.map((st) => (
            <li class="row">
              <span>{st.done ? '✅' : '⬜'}</span>
              <small class={st.done ? 'hint' : ''}>{t(`guide.step.${st.id}`)}</small>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
