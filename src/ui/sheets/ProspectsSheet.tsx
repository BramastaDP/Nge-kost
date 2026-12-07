import { useState } from 'preact/hooks';
import { t } from '../../i18n';
import { formatDateShort, formatRupiah } from '../../i18n/format';
import { findRoom } from '../../engine/helpers';
import type { Prospect } from '../../engine/types';
import { rulesAgainst } from '../../data/rules';
import { expectedProspectsPerDay, hassleLevel, roomsForProspect } from '../../systems/prospects';
import { diffDays } from '../../engine/calendar';
import { allRooms } from '../../engine/helpers';
import { prospectOffer, prospectBudget } from '../../systems/tenants';
import type { GameState } from '../../engine/types';
import { TenantAvatar } from '../scene/Avatar';
import { store, useStore } from '../store';
import { Tabs } from '../Tabs';
import { MarketingPanel } from '../panels/MarketingPanel';

function ProspectCard({ g, p }: { g: GameState; p: Prospect }) {
  const [pick, setPick] = useState(p.roomId);
  const options = roomsForProspect(g, p);
  const chosen = findRoom(g, options.some((r) => r.id === pick) ? pick : p.roomId);
  const offerFor = chosen ? prospectOffer(chosen.rent, prospectBudget(g, p.profile)) : p.offer;
  const daysLeft = Math.max(0, diffDays(p.expires, g.clock.date));
  const room = findRoom(g, p.roomId);
  const pr = p.profile;
  const sc = p.screened;
  const broken = sc ? sc.habits.filter((h) => rulesAgainst(g.rules, h).length > 0) : [];
  return (
    <li class="card">
      <div class="row between">
        <span class="row">
          <TenantAvatar id={p.id} gender={pr.gender} religion={pr.religion} occupation={pr.occupation} size={34} />
          <b>{pr.name}</b>
        </span>
        <span class="tag">{t(`occupation.${pr.occupation}`)}</span>
      </div>
      <small class="hint">{pr.age} {t('tenants.years')} · {t(`region.${pr.region}`)} · {t(`religion.${pr.religion}`)}</small>
      <div class="kv">
        <span>{t('tenants.room')}: <b>{room?.name}</b></span>
        <span>{t('prospect.list_price')}: <b>{room ? formatRupiah(room.rent) : '-'}</b></span>
        <span class={offerFor < (chosen?.rent ?? 0) ? 'neg' : ''}>{t('prospect.offer')}: <b>{formatRupiah(offerFor)}</b></span>
        <span>{t('prospect.budget')}: <b>{formatRupiah(pr.budget)}</b></span>
        <span>{t('prospect.until')}: <b>{formatDateShort(p.expires)}</b> <small class={daysLeft <= 1 ? 'neg' : 'hint'}>({t('prospect.days_left', { n: daysLeft })})</small></span>
        <span>{t('prospect.source')}: <b>{p.source ? t(`channel.${p.source}`) : t('prospect.source.organik')}</b></span>
      </div>
      {sc ? (
        <div class="screen">
          <small class="hint">{t('prospect.screened')}</small>
          <div class="tags">
            <span class={`tag ${sc.reliability === 'ragu' ? 'bad' : ''}`}>{t('prospect.reliability')}: {t(`prospect.reliability.${sc.reliability}`)}</span>
            <span class={`tag ${hassleLevel(pr) === 'repot' ? 'bad' : hassleLevel(pr) === 'sedang' ? 'alt' : ''}`}>{t('prospect.hassle')}: {t(`prospect.hassle.${hassleLevel(pr)}`)}</span>
            {sc.traits.map((x) => <span class="tag">{t(`trait.${x}`)}</span>)}
            {sc.habits.map((h) => <span class="tag alt">{t(`habit.${h}`)}</span>)}
            {sc.traits.length === 0 && sc.habits.length === 0 && <span class="tag">{t('prospect.unknown')}</span>}
          </div>
          {broken.length > 0 && <small class="neg">⚠ {t('prospect.breaks_rule')}: {broken.map((h) => t(`habit.${h}`)).join(', ')}</small>}
        </div>
      ) : (
        <button title={t('prospect.screen_hint')} onClick={() => store.dispatch({ type: 'screen_prospect', id: p.id })}>🔎 {t('prospect.screen')}</button>
      )}
      {options.length > 1 && (
        <label class="stack-label">
          {t('prospect.pick_room')}
          <select value={chosen?.id} onChange={(e) => setPick((e.target as HTMLSelectElement).value)}>
            {options.map((r) => <option value={r.id}>{r.name} · {formatRupiah(r.rent)}</option>)}
          </select>
        </label>
      )}
      <div class="row">
        <button class="primary" disabled={!chosen || !!chosen.tenantId || !!chosen.renovation} onClick={() => store.dispatch({ type: 'accept_prospect', id: p.id, roomId: chosen?.id })}>{t('prospect.accept_room', { room: chosen?.name ?? '' })}</button>
        <button onClick={() => store.dispatch({ type: 'reject_prospect', id: p.id })}>{t('inbox.reject')}</button>
      </div>
    </li>
  );
}

function Summary({ g }: { g: GameState }) {
  const vacant = allRooms(g).filter((r) => !r.tenantId).length;
  const rate = expectedProspectsPerDay(g);
  const closed = !!g.registrationClosed;
  return (
    <div class="card">
      <div class="kv">
        <span><b>{vacant}</b> {t('prospect.sum_vacant')}</span>
        <span><b>{g.prospects.length}</b> {t('prospect.sum_waiting')}</span>
        <span><b>{closed ? '—' : `±${rate.toFixed(1).replace('.', ',')}`}</b> {t('prospect.sum_rate')}</span>
      </div>
      <div class="row wrap">
        <button onClick={() => store.dispatch({ type: 'set_registration', closed: !closed })}>
          {closed ? t('prospect.open_reg') : t('prospect.close_reg')}
        </button>
        {g.prospects.length > 1 && (
          <button onClick={() => { for (const p of [...g.prospects]) store.dispatch({ type: 'reject_prospect', id: p.id }); }}>{t('prospect.reject_all')}</button>
        )}
      </div>
      <small class="hint">{closed ? t('prospect.reg_closed_hint') : t('prospect.reg_open_hint')}</small>
      {g.world?.autoScreen && (
        <small style="color:#0369a1;font-weight:700;">🕶️ Kacamata Detektif Aktif — sifat, kebiasaan tersembunyi &amp; keandalan calon langsung terbongkar otomatis!</small>
      )}
    </div>
  );
}

export function ProspectsSheet({ initialTab = 'calon' }: { initialTab?: 'calon' | 'iklan' }) {
  const s = useStore();
  const g = s.state!;
  const [tab, setTab] = useState<string>(initialTab);
  return (
    <Tabs
      active={tab}
      onChange={setTab}
      tabs={[{ id: 'calon', label: t('tab.calon'), badge: g.prospects.length }, { id: 'iklan', label: t('tab.iklan') }]}
    >
      {tab === 'iklan' ? <MarketingPanel /> : (
        <>
          <Summary g={g} />
          {g.prospects.length === 0
            ? <p class="hint">{t('prospect.none')}</p>
            : <ul class="plain">{g.prospects.map((p) => <ProspectCard g={g} p={p} />)}</ul>}
        </>
      )}
    </Tabs>
  );
}
