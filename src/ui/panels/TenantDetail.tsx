import { t } from '../../i18n';
import { formatRupiah } from '../../i18n/format';
import { bondOf } from '../../engine/helpers';
import type { GameState, Tenant } from '../../engine/types';
import { HABITS, SCHEDULES } from '../../data/personality';
import { satisfactionFactors } from '../../systems/wellbeing';
import { store } from '../store';
import { relationKind, relationsOf } from '../../systems/social';
import { allRooms } from '../../engine/helpers';
import { roomFits } from '../../systems/tenants';
import { useState } from 'preact/hooks';

const Meter = ({ label, v, invert = false }: { label: string; v: number; invert?: boolean }) => {
  const bad = invert ? v > 66 : v < 34;
  const mid = invert ? v > 33 : v < 67;
  return (
    <div class="bar wide" title={`${label}: ${Math.round(v)}`}>
      <span>{label}</span>
      <i><b style={{ width: `${Math.round(v)}%` }} class={bad ? 'low' : mid ? 'mid' : ''} /></i>
    </div>
  );
};

const ICON = { home: '🏠', out: '🚶', sleep: '😴' } as const;

export function TenantDetail({ g, x }: { g: GameState; x: Tenant }) {
  const { target, factors } = satisfactionFactors(g, x);
  const [moveTo, setMoveTo] = useState('');
  const rels = relationsOf(g, x.id).filter((r) => Math.abs(r.affinity) >= 15).slice(0, 8);
  const vacant = allRooms(g).filter((r) => !r.tenantId && roomFits(r, x.gender));
  const knownHabits = x.habits.filter((h) => !HABITS[h].hidden || x.revealedHabits.includes(h));
  const sched = SCHEDULES[x.schedule];
  const row = (label: string, slots: readonly ('home' | 'out' | 'sleep')[]) => (
    <tr>
      <th>{label}</th>
      {slots.map((s, i) => <td title={`${t(`daypart.${i}`)}: ${t(`slotstatus.${s}`)}`}>{ICON[s]}</td>)}
    </tr>
  );
  return (
    <div class="detail">
      <div class="tags">
        {x.traits.map((tr) => <span class="tag">{t(`trait.${tr}`)}</span>)}
        {x.sickUntil && <span class="tag bad">{t('tenants.sick')}</span>}
        {x.pendingIncome && <span class="tag bad">{t('tenants.income_late')}</span>}
      </div>

      <Meter label={t('tenants.satisfaction')} v={x.satisfaction} />
      <Meter label={t('tenants.stress')} v={x.stress} invert />
      <Meter label={t('tenants.health')} v={x.health} />
      <Meter label={t('tenants.bond')} v={bondOf(x, g.clock.date)} />

      <div class="kv">
        <span>{t('tenants.patience')}: <b>{x.patience}</b></span>
        <span>{t('tenants.compliance')}: <b>{x.compliance}</b></span>
        <span>{t('tenants.sociability')}: <b>{x.sociability}</b></span>
        <span>{t('tenants.income')}: <b>{formatRupiah(x.monthlyIncome)}</b></span>
        <span>{t('tenants.cash')}: <b>{formatRupiah(x.cash)}</b></span>
      </div>
      <small class="hint">{t('tenants.record', { onTime: x.record.onTime, late: x.record.late })}</small>

      {x.openViolations.length > 0 && (
        <div class="row between">
          <small class="neg">{t('tenants.violations', { rules: x.openViolations.map((r) => t(`rule.${r}`)).join(', ') })}</small>
          <button onClick={() => store.dispatch({ type: 'warn_tenant', tenantId: x.id })}>{t('tenants.warn')}</button>
        </div>
      )}

      {x.status === 'tinggal' && (
        <div class="screen">
          <h4>{t('tenants.raise')}</h4>
          {x.rentNotice
            ? <small class="hint">{t('tenants.raise_notice', { rent: x.rentNotice.rent, date: `${x.rentNotice.on.y}-${String(x.rentNotice.on.m).padStart(2, '0')}-${String(x.rentNotice.on.d).padStart(2, '0')}` })}</small>
            : (
              <div class="row">
                {[5, 10, 15].map((p) => (
                  <button onClick={() => store.dispatch({ type: 'raise_rent', tenantId: x.id, pct: p / 100 })}>{t('tenants.raise_pct', { pct: p })}</button>
                ))}
              </div>
            )}
          <small class="hint">{t('tenants.raise_hint')}</small>
        </div>
      )}

      <h4>{t('tenants.relations')}</h4>
      {rels.length === 0
        ? <small class="hint">{t('tenants.no_relations')}</small>
        : (
          <div class="tags">
            {rels.map(({ other, affinity }) => (
              <span class={`tag ${affinity <= -15 ? 'bad' : affinity >= 15 ? '' : 'alt'}`} title={`${Math.round(affinity)}`}>
                {other.name} · {t(`rel.${relationKind(affinity)}`)}
              </span>
            ))}
          </div>
        )}
      {x.status === 'tinggal' && (
        <div class="screen">
          <h4>{t('tenants.move')}</h4>
          {vacant.length === 0
            ? <small class="hint">{t('tenants.move_none')}</small>
            : (
              <div class="row wrap">
                <select value={moveTo || vacant[0]!.id} onChange={(e) => setMoveTo((e.target as HTMLSelectElement).value)}>
                  {vacant.map((r) => <option value={r.id}>{r.name}</option>)}
                </select>
                <button onClick={() => store.dispatch({ type: 'move_tenant', tenantId: x.id, roomId: moveTo || vacant[0]!.id })}>{t('tenants.move')}</button>
              </div>
            )}
          <small class="hint">{t('tenants.move_hint')}</small>
        </div>
      )}

      <h4>{t('tenants.habits')}</h4>
      {knownHabits.length === 0
        ? <small class="hint">{t('tenants.no_habits')}</small>
        : <div class="tags">{knownHabits.map((h) => <span class="tag alt">{t(`habit.${h}`)}</span>)}</div>}

      <h4>{t('tenants.schedule')}: {t(`schedule.${x.schedule}`)}</h4>
      <table class="sched">
        <thead><tr><th /> {[0, 1, 2, 3].map((i) => <th>{t(`daypart.${i}`)}</th>)}</tr></thead>
        <tbody>{row(t('tenants.weekday'), sched.weekday)}{row(t('tenants.weekend'), sched.weekend)}</tbody>
      </table>

      <h4>{t('tenants.factors')} <small class="hint">({t('tenants.target')} {Math.round(target)}%)</small></h4>
      <ul class="plain factors">
        {factors.filter((f) => Math.abs(f.value) >= 0.5).sort((a, b) => a.value - b.value).map((f) => (
          <li class={f.value < 0 ? 'neg' : 'pos'}>{f.value > 0 ? '+' : ''}{f.value.toFixed(1)} {t(f.key)}</li>
        ))}
      </ul>
    </div>
  );
}
