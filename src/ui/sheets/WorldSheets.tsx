import { t } from '../../i18n';
import { formatRupiah } from '../../i18n/format';
import { gateOpen, GATES, levelOf } from '../../data/progress';
import { BUILDINGS, allLots } from '../../data/world';
import { effectsOf } from '../../data/neighborhood';
import { allRooms, isWeekend } from '../../engine/helpers';
import type { GameState } from '../../engine/types';
import { phaseToHour } from '../scene/activity';
import { currentTip } from '../tips';
import { CITY_PROJECTS, districtUnlockCost, hasLandmark, NORTH_MIN_REP } from '../../systems/expansion';
import { commonBlocker, commonCost, hasCommon } from '../../systems/facilities';
import { LotActions } from '../panels/LotActions';
import { store, useStore } from '../store';
import { cityMomentOf } from '../../systems/cityMoments';
import { RtCard } from './RtCard';
import { CITY_MOMENT_DIAMONDS, formatDiamonds } from '../../systems/diamonds';
import { buildingActivity, NORTH_BUILDINGS, promoHintForBuilding, tenantsAtBuilding } from '../world/jakartaInfo';
import { branchMarketRent } from '../../systems/branchOps';

const YOGYA_RIVAL_PROFILES: Record<string, { mult: number; rep: number; rooms: number; note: string }> = {
  rv_pogung1: { mult: 0.95, rep: 72, rooms: 10, note: 'Kost putri ramah mahasiswa di dekat Jl. Kaliurang, sering penuh saat musim maba.' },
  rv_pogung2: { mult: 0.82, rep: 64, rooms: 12, note: 'Kost ekonomis favorit mahasiswa semester awal di dalam Gang Pogung.' },
  rv_merapi: { mult: 1.05, rep: 76, rooms: 10, note: 'Kost putra bersih dengan pemandangan lereng Merapi dan parkir motor luas.' },
  rv_selatan: { mult: 1.38, rep: 84, rooms: 8, note: 'Kost eksklusif dekat Hartono Mall & Jl. Monjali, menyasar pekerja & perantau.' },
};

function hasWarnetSave(): boolean {
  try {
    return typeof localStorage !== 'undefined' && (!!localStorage.getItem('warnet:save:v1') || localStorage.getItem('nge-kost:warnet-cloud') === '1');
  } catch {
    return false;
  }
}

export function BuildingSheet({ id, open }: { id: string; open?: (sheet: string) => void }) {
  const s = useStore();
  const g = s.state!;
  const b = BUILDINGS.find((x) => x.id === id);
  if (!b) return null;
  const hour = phaseToHour(s.phase());
  const weekend = isWeekend(g.clock.date);
  const live = buildingActivity(b, hour, weekend, s.mapCity);
  const visitors = tenantsAtBuilding(g, b.id, hour);
  const promoHint = promoHintForBuilding(b);
  if (b.type === 'locked') {
    const unlocked = g.world?.unlockedNorth;
    const northInfo = unlocked ? NORTH_BUILDINGS[b.id] : undefined;
    const lv = levelOf(g.progress.xp);
    const needLv = GATES.kawasan;
    const cost = districtUnlockCost(g);
    const okLv = gateOpen(g.progress.xp, 'kawasan');
    const okRep = g.reputation >= NORTH_MIN_REP;
    const okCash = g.finance.cash >= cost;
    return (
      <section class="stack">
        {northInfo && (
          <div class="card active">
            <div class="row between">
              <h3>{northInfo.name}</h3>
              <span class={`tag ${live.tone}`}>{live.badge}</span>
            </div>
            <span class="tag gold">{northInfo.tag}</span>
            <p>{northInfo.desc}</p>
            <small class="hint">{live.note}</small>
            {open && promoHint && (
              <button class="primary" onClick={() => open('iklan')}>{promoHint}</button>
            )}
          </div>
        )}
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
  if (b.id === 'bioskop' || b.id === 'jembatan' || b.id === 'embung') {
    const def = CITY_PROJECTS[b.id];
    const owned = hasLandmark(g, b.id);
    const lv = levelOf(g.progress.xp);
    const okLv = lv >= def.minLevel;
    const okCash = g.finance.cash >= def.cost;
    return (
      <section class="stack">
        <div class={`card ${owned ? 'active' : ''}`}>
          <div class="row between">
            <h3>{def.name}</h3>
            <span class={`tag ${owned ? 'gold' : 'alt'}`}>{owned ? t('world.landmark_owned') : `Target Lv ${def.minLevel}`}</span>
          </div>
          <p>{t(`world.type.${b.type}`)}</p>
          <ul class="plain">
            {def.perks.map((p, i) => <li key={i}><small>• {p}</small></li>)}
          </ul>
          {!owned && (
            <>
              <div class="stack">
                <small class={okLv ? 'pos' : 'neg'}>{okLv ? '✅' : '🔒'} Level minimal {def.minLevel} (saat ini Lv {lv})</small>
                <small class={okCash ? 'pos' : 'neg'}>{okCash ? '✅' : '🔒'} Biaya proyek {formatRupiah(def.cost)}</small>
              </div>
              <button
                class="primary"
                disabled={!okLv || !okCash}
                onClick={() => store.dispatch({ type: 'acquire_landmark', id: b.id as 'bioskop' | 'jembatan' | 'embung' })}
              >
                {t(`world.landmark_btn_${b.id}`)} · {formatRupiah(def.cost)}
              </button>
            </>
          )}
        </div>
      </section>
    );
  }
  if (b.type === 'rival') {
    const rv = g.rivals.find((r) => r.id === b.id);
    const ygProf = !rv ? YOGYA_RIVAL_PROFILES[b.id] : undefined;
    const marketYg = ygProf ? branchMarketRent(g, 'yogyakarta') : 0;
    const rentShown = rv ? rv.rent : ygProf ? Math.round((marketYg * ygProf.mult) / 25_000) * 25_000 : 0;
    const repShown = rv ? Math.round(rv.reputation) : ygProf?.rep ?? 0;
    const roomsShown = rv ? rv.rooms : ygProf?.rooms ?? 0;
    const promo = rv ? rv.promoUntilDay > g.clock.elapsedDays : false;
    return (
      <section class="stack">
        <div class={`card ${promo ? 'tip-urgent' : ''}`}>
          <div class="row between">
            <h3>{b.label ?? rv?.name ?? t('world.name.rival')}</h3>
            <span class={`tag ${promo ? 'bad' : 'alt'}`}>{promo ? '🔥 Sedang Promo!' : ygProf ? 'Saingan Yogyakarta' : 'Kost Saingan'}</span>
          </div>
          <p>{ygProf ? ygProf.note : t('world.type.rival')}</p>
          {(rv || ygProf) && (
            <div class="juragan-stat-grid">
              <div class="juragan-stat-box"><small>Tarif Sewa</small><b>{formatRupiah(rentShown)}</b></div>
              <div class="juragan-stat-box"><small>Reputasi</small><b>{repShown} / 100</b></div>
              <div class="juragan-stat-box"><small>Kamar</small><b>{roomsShown} kamar</b></div>
              <div class="juragan-stat-box"><small>Status Promo</small><b>{promo ? `Aktif (${rv!.promoUntilDay - g.clock.elapsedDays} hr)` : 'Normal'}</b></div>
            </div>
          )}
          <div class="row">
            {ygProf && open && <button class="primary" onClick={() => open('cabang')}>🏯 Kelola Pondok Jogja</button>}
            {!ygProf && open && <button class="primary" onClick={() => open('iklan')}>📣 Balas Promo / Iklan</button>}
            {open && <button onClick={() => open('aset')}>🔧 Aset & Ekspansi</button>}
          </div>
        </div>
      </section>
    );
  }
  const warnetLink = b.id === 'ruko1' && hasWarnetSave();
  const typeDesc = b.type === 'halte' && s.mapCity === 'yogyakarta'
    ? 'Halte Trans Jogja koridor UGM – Kaliurang – Palagan. Akses nyaman bagi mahasiswa dan pekerja di Yogyakarta.'
    : t(`world.type.${b.type}`);
  return (
    <section class="stack">
      <div class={`card ${warnetLink ? 'active' : ''}`}>
        <div class="row between">
          <h3>{warnetLink ? 'Warnet Cabang Juragan' : (b.label ?? t(`world.name.${b.type}`))}</h3>
          {warnetLink ? <span class="tag gold">🎮 Sinergi Hub</span> : <span class={`tag ${live.tone}`}>{live.badge}</span>}
        </div>
        {b.sub && !warnetLink && <span class="tag">{b.sub}</span>}
        <p>{warnetLink ? 'Koneksi lintas-game aktif! Karena kamu juga mengelola Warnet di Hub, ruko Sudirman ini tampil sebagai cabang Warnet milikmu dan ramai dikunjungi anak kost.' : typeDesc}</p>
        <div class="building-live-bar">
          <small>⏱️ {live.note}</small>
        </div>
        {effectsOf(b).length > 0 && (
          <div class="stack">
            <small class="hint">{t('world.effect_title')}</small>
            <div class="tags">
              {effectsOf(b).map((e) => <span class="tag alt">{t('world.effect_line', { occ: `occupation.${e.occupation}`, pct: e.pct })}</span>)}
            </div>
          </div>
        )}
        {visitors.length > 0 && (
          <div class="stack">
            <small class="hint">👥 Penghuni kostmu di lokasi ini ({visitors.length}):</small>
            <div class="tenant-chips">
              {visitors.map((tn) => (
                <button
                  key={tn.id}
                  type="button"
                  class="tenant-chip"
                  onClick={() => open?.(`tenant:${tn.id}`)}
                >
                  {tn.name}
                </button>
              ))}
            </div>
          </div>
        )}
        {open && promoHint && (
          <button class="primary" onClick={() => open('iklan')}>{promoHint}</button>
        )}
      </div>
    </section>
  );
}

export function LotSheet({ id }: { id: string }) {
  const s = useStore();
  const g = s.state!;
  const l = allLots().find((x) => x.id === id);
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
  const blocker = built ? null : commonBlocker(g, 'parkir');
  const cost = commonCost(g, 'parkir');
  return (
    <div class="card">
      <h3>{t('world.parking_title')}</h3>
      <p>{built ? t('world.parking_has') : t('world.parking_text')}</p>
      {!built && (
        <button
          class="primary"
          disabled={!!blocker || g.finance.cash < cost}
          title={blocker ? t(blocker) : g.finance.cash < cost ? t('err.no_cash') : undefined}
          onClick={() => store.dispatch({ type: 'build_common', id: 'parkir' })}
        >
          {t('world.parking_build', { cost })}
        </button>
      )}
    </div>
  );
}

export function CityMomentSheet({ onClose }: { onClose?: () => void }) {
  const s = useStore();
  const g = s.state!;
  const viewCity = s.mapCity;
  const m = cityMomentOf(g, viewCity);
  if (!m) {
    return (
      <div class="card">
        <h3>✨ Momen Kota Hari Ini Selesai</h3>
        <p>Kamu sudah mengambil momen acak {viewCity === 'yogyakarta' ? 'Yogyakarta' : 'Jakarta'} hari ini. Tunggu esok hari untuk kejutan baru di sudut kota lainnya!</p>
        <RtCard g={g} />
      </div>
    );
  }
  return (
    <div class="card active">
      <div class="row between">
        <h3>{m.icon} {m.title}</h3>
        <span class="tag gold">{m.festival ? '🎉 Festival Tahunan' : 'Momen Harian'}</span>
      </div>
      <span class="tag alt">📍 {m.place}</span>
      <p>{m.desc}</p>
      <div class="tags">
        {m.cash > 0 && <span class="tag gold">💰 +{formatRupiah(m.cash)}</span>}
        {m.rep > 0 && <span class="tag alt">⭐ +{m.rep} Reputasi</span>}
        {m.xp > 0 && <span class="tag alt">✨ +{m.xp} XP</span>}
        <span class="tag gold">💎 +{formatDiamonds(CITY_MOMENT_DIAMONDS)} Berlian</span>
      </div>
      {m.choices ? (
        <div class="stack" style="gap:8px;">
          <b>Apa yang kamu lakukan?</b>
          {m.choices.map((c, i) => (
            <button
              key={c.label}
              class={i === 0 ? 'primary' : ''}
              style="text-align:left;display:grid;gap:2px;"
              onClick={() => { const r = store.dispatch({ type: 'claim_city_moment', cityId: viewCity, choice: i }); if (r.ok) onClose?.(); }}
            >
              <span>{c.label}</span>
              <small class="hint">{c.note}{c.cash > 0 ? ` · +${formatRupiah(c.cash)}` : ''}{c.rep > 0 ? ` · ⭐ +${c.rep}` : ''}{c.rt ? ` · 🏘️ +${c.rt}` : ''}</small>
            </button>
          ))}
        </div>
      ) : (
        <button
          class="primary"
          onClick={() => {
            const r = store.dispatch({ type: 'claim_city_moment', cityId: viewCity });
            if (r.ok) onClose?.();
          }}
        >
          ✨ Ambil Momen Kota
        </button>
      )}
      <RtCard g={g} />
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
