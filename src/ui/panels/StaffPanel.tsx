import { t } from '../../i18n';
import { ROLES } from '../../data/staff';
import {
  isThrSeason, MAX_STAFF_SKILL, monthlyPayroll, roleIcon, staffEffects, thrTotal, trainCooldownLeft, trainStaffCost, unpaidThrStaff,
} from '../../systems/staff';
import { store, useStore } from '../store';

export function StaffPanel() {
  const s = useStore();
  const g = s.state!;
  const trainCost = trainStaffCost(g);
  const thrDue = g.staff.length > 0 && isThrSeason(g.clock.date);
  const thrUnpaid = unpaidThrStaff(g);
  const thrSum = thrTotal(g);

  return (
    <section>
      <p class="hint">{t('staff.intro')}</p>
      {thrDue && (
        <div class={`card ${thrUnpaid.length > 0 ? 'active' : ''}`}>
          <div class="row between">
            <b>🎁 {t('staff.thr_title')}</b>
            <span class={`tag ${thrUnpaid.length === 0 ? 'gold' : 'alt'}`}>
              {thrUnpaid.length === 0 ? t('staff.thr_paid') : t('staff.thr_due')}
            </span>
          </div>
          <small class="hint">{t('staff.thr_desc')}</small>
          {thrUnpaid.length > 0 && (
            <button
              class="primary"
              disabled={g.finance.cash < thrSum}
              onClick={() => store.dispatch({ type: 'pay_thr' })}
            >
              {t('staff.thr_btn', { cost: thrSum })}
            </button>
          )}
        </div>
      )}
      <h3>{t('staff.hired')}</h3>
      {g.staff.length === 0 ? <p class="hint">{t('staff.none')}</p> : (
        <>
          <div class="card"><b>{t('staff.payroll', { n: monthlyPayroll(g) })}</b></div>
          <ul class="plain">
            {g.staff.map((x) => {
              const cd = trainCooldownLeft(g, x);
              const maxed = x.skill >= MAX_STAFF_SKILL;
              return (
                <li class="card">
                  <div class="row between">
                    <b>{roleIcon(x.role)} {x.name}</b>
                    <span class="tag">{t(`role.${x.role}`)}</span>
                  </div>
                  <small class="hint">{t(`roledesc.${x.role}`)}</small>
                  <ul class="effects">{staffEffects(x.role, x.skill).map((e) => <li>✓ {t(e.key, e.params)}</li>)}</ul>
                  <div class="kv">
                    <span>{t('staff.wage', { wage: x.wage })}</span>
                    <span>{t('staff.skill', { n: x.skill.toFixed(2) })}</span>
                    <span>{t('staff.since', { n: x.hiredDay })}</span>
                  </div>
                  <div class="bar wide" title={`${Math.round(x.loyalty)}`}>
                    <span>{t('staff.loyalty')}</span>
                    <i><b style={{ width: `${Math.round(x.loyalty)}%` }} class={x.loyalty < 25 ? 'low' : x.loyalty < 50 ? 'mid' : ''} /></i>
                  </div>
                  <div class="row wrap">
                    <button onClick={() => store.dispatch({ type: 'raise_wage', staffId: x.id })}>{t('staff.raise')}</button>
                    <button
                      disabled={maxed || cd > 0 || g.finance.cash < trainCost}
                      onClick={() => store.dispatch({ type: 'train_staff', staffId: x.id })}
                    >
                      {maxed ? t('staff.train_max') : cd > 0 ? t('staff.train_cd', { days: cd }) : t('staff.train', { cost: trainCost })}
                    </button>
                    <button class="danger" onClick={() => { if (confirm(t('staff.fire_confirm', { name: x.name }))) store.dispatch({ type: 'fire_staff', staffId: x.id }); }}>{t('staff.fire')}</button>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}

      <h3>{t('staff.candidates')}</h3>
      {g.staffCandidates.length === 0 && <p class="hint">{t('staff.no_candidates')}</p>}
      <ul class="plain">
        {ROLES.map((r) => g.staffCandidates.filter((c) => c.role === r.id)).flat().map((c) => (
          <li class="card">
            <div class="row between">
              <b>{roleIcon(c.role)} {c.name}</b>
              <span class="tag">{t(`role.${c.role}`)}</span>
            </div>
            <small class="hint">{t(`roledesc.${c.role}`)}</small>
            <ul class="effects">{staffEffects(c.role, c.skill).map((e) => <li>✓ {t(e.key, e.params)}</li>)}</ul>
            <div class="kv">
              <span>{t('staff.wage', { wage: c.wage })}</span>
              <span>{t('staff.skill', { n: c.skill.toFixed(2) })}</span>
            </div>
            <button class="primary" onClick={() => store.dispatch({ type: 'hire_staff', candidateId: c.id })}>{t('staff.hire')}</button>
          </li>
        ))}
      </ul>
    </section>
  );
}
