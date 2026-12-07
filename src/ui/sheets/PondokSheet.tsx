import { useState } from 'preact/hooks';
import { formatRupiah } from '../../i18n/format';
import { t } from '../../i18n';
import { BRANCH_ACTIVITIES } from '../../data/branchOps';
import { CITY_BY_ID } from '../../data/cities';
import type { Branch, BranchProspect, BranchRoom, BranchRoomKind, BranchTenant, CityId } from '../../engine/types';
import { BRANCH_MAX_LEVEL, branchOf, branchUpgradeCost, managerWage } from '../../systems/branches';
import { branchActivityCost, branchActivityReady, branchCleanCost, branchDemand, branchMarketRent, prospectFits } from '../../systems/branchOps';
import { seasonOf } from '../../systems/cityEconomy';
import { Tabs } from '../Tabs';
import { OnceHint } from '../OnceHint';
import { store, useStore } from '../store';

const KIND_LABEL: Record<BranchRoomKind, string> = { bilik: 'Bilik', ac: 'Kamar AC', paviliun: 'Paviliun' };
const KIND_ICON: Record<BranchRoomKind, string> = { bilik: '🪵', ac: '❄️', paviliun: '🏯' };
const ACT_LABEL: Record<string, { icon: string; title: string; desc: string }> = {
  ngangkring: { icon: '🍵', title: 'Ngangkring Bareng', desc: 'Kopi joss & obrolan malam di angkringan depan pondok. Penghuni lebih betah.' },
  kerja_bakti: { icon: '🧹', title: 'Kerja Bakti', desc: 'Gotong royong bersihkan pondok. Gratis, semua bilik jadi lebih bersih.' },
  selamatan: { icon: '🍚', title: 'Selamatan Pondok', desc: 'Tumpengan syukuran. Kepuasan melonjak dan nama pondok makin harum.' },
};

const Lamps = ({ mood }: { mood: number }) => {
  const n = Math.max(0, Math.min(5, Math.round(mood / 20)));
  return <span class="pdk-lamps" title={`Kepuasan ${Math.round(mood)}`}>{'🪔'.repeat(n)}<span class="off">{'🪔'.repeat(5 - n)}</span></span>;
};

function RoomTile({ cityId, room, tenant, market, cash }: { cityId: CityId; room: BranchRoom; tenant?: BranchTenant; market: number; cash: number }) {
  const g = useStore().state!;
  const step = (d: number): void => { store.dispatch({ type: 'branch_rent', cityId, roomId: room.id, rent: room.rent + d }); };
  const cleanCost = branchCleanCost(g);
  return (
    <li class={`pdk-room ${tenant ? 'taken' : 'free'} k-${room.kind}`}>
      <div class="pdk-plate"><span>{KIND_ICON[room.kind]} {room.name}</span><small>{KIND_LABEL[room.kind]}</small></div>
      {tenant ? (
        <div class="pdk-who">
          <b>{tenant.name}</b>
          <small>{t(`occupation.${tenant.occupation}`)} · {Math.max(1, Math.round((g.clock.elapsedDays - tenant.sinceDay) / 30))} bln</small>
          <Lamps mood={tenant.mood} />
          {tenant.arrears > 0 && <span class="tag bad">menunggak</span>}
        </div>
      ) : (
        <div class="pdk-who empty"><span class="mat">🛖</span><small>Tikar tergelar, menunggu penghuni</small></div>
      )}
      <div class="pdk-clean" title={`Kebersihan ${Math.round(room.cleanliness)}%`}><i style={{ width: `${room.cleanliness}%` }} /></div>
      <div class="pdk-rent">
        <button type="button" aria-label="Turunkan sewa" onClick={() => step(-25_000)}>−</button>
        <b>{formatRupiah(room.rent)}</b>
        <button type="button" aria-label="Naikkan sewa" onClick={() => step(25_000)}>+</button>
      </div>
      <small class={`hint ${room.rent > market * 1.15 ? 'neg' : ''}`}>pasaran {formatRupiah(Math.round(market * ({ bilik: 0.75, ac: 1, paviliun: 1.4 }[room.kind])))}</small>
      <div class="pdk-acts">
        <button type="button" disabled={room.cleanliness >= 95 || cash < cleanCost} onClick={() => store.dispatch({ type: 'branch_clean', cityId, roomId: room.id })}>🧽 {formatRupiah(cleanCost)}</button>
        {tenant && <button type="button" class="ghost" onClick={() => { if (confirm(`Minta ${tenant.name} pindah?`)) store.dispatch({ type: 'branch_evict', cityId, roomId: room.id }); }}>Pindah</button>}
      </div>
    </li>
  );
}

function Letter({ cityId, p, rooms }: { cityId: CityId; p: BranchProspect; rooms: BranchRoom[] }) {
  const fit = rooms.filter((r) => prospectFits(p, r));
  const [pick, setPick] = useState('');
  const chosen = fit.find((r) => r.id === pick) ?? fit[0];
  const g = useStore().state!;
  const left = Math.max(0, p.expiresDay - g.clock.elapsedDays);
  return (
    <li class="pdk-letter">
      <div class="stamp">LAMARAN</div>
      <b>{p.name}</b>
      <small>{t(`occupation.${p.occupation}`)} · {p.gender === 'L' ? 'putra' : 'putri'}</small>
      <div class="pdk-lines">
        <span>Anggaran sewa <b>{formatRupiah(p.budget)}</b></span>
        <span>Mencari <b>{p.wants ? KIND_LABEL[p.wants] : 'bebas'}</b></span>
        <span class={left <= 1 ? 'neg' : ''}>Berlaku <b>{left} hari lagi</b></span>
      </div>
      {fit.length > 0 ? (
        <select value={chosen?.id} onChange={(e) => setPick((e.target as HTMLSelectElement).value)}>
          {fit.map((r) => <option value={r.id}>{r.name} · {formatRupiah(r.rent)}</option>)}
        </select>
      ) : <small class="neg">Tidak ada kamar kosong yang cocok (harga/jenis). Turunkan sewa bilik untuk menarik calon ini.</small>}
      <div class="row">
        <button class="primary" disabled={!chosen} onClick={() => store.dispatch({ type: 'branch_accept', cityId, prospectId: p.id, roomId: chosen!.id })}>Terima</button>
        <button onClick={() => store.dispatch({ type: 'branch_reject', cityId, prospectId: p.id })}>Tolak</button>
      </div>
    </li>
  );
}

/** Pondok cabang: kost sungguhan di kota cabang dengan bilik, penghuni, lamaran, dan kegiatan khas. Tampilannya sengaja berbeda dari kost Jakarta (nuansa joglo & batik). */
export function PondokSheet({ cityId, onCities }: { cityId: CityId; onCities?: () => void }) {
  const s = useStore();
  const g = s.state!;
  const b = branchOf(g, cityId) as Branch | undefined;
  const [tab, setTab] = useState('bilik');
  if (!b) return <p class="hint">Belum ada cabang di {CITY_BY_ID[cityId].name}.</p>;
  const ops = b.ops;
  if (!ops) return <p class="hint">Pondok sedang dipersiapkan. Lanjutkan waktu satu hari agar pondok siap dikelola.</p>;
  const market = branchMarketRent(g, cityId);
  const tenantOf = (id: string | null): BranchTenant | undefined => ops.tenants.find((x) => x.id === id);
  const season = seasonOf(cityId, g.clock.date.m);
  const up = branchUpgradeCost(g, cityId);
  const demand = branchDemand(g, b);
  const rep = Math.round(ops.reputation);
  return (
    <div class="pdk">
      <OnceHint id="pondok_intro" title="Cara mengelola pondok">
        Atur sewa tiap bilik (harga terlalu tinggi membuat peminat dan penghuni pergi), terima lamaran di tab Lamaran, jaga kebersihan, dan adakan kegiatan agar penghuni betah. Manajer bisa mengurus lamaran dan kebersihan untukmu.
      </OnceHint>
      <header class="pdk-hero">
        <div class="pdk-title">
          <small>Pondok Mahasiswa · {CITY_BY_ID[cityId].name}</small>
          <h3>{cityId === 'yogyakarta' ? 'Pondok Joglo' : `Pondok ${CITY_BY_ID[cityId].name}`}{b.level ? ' ' + '★'.repeat(b.level) : ''}</h3>
        </div>
        <div class="pdk-stats">
          <span><b>{ops.tenants.length}/{ops.rooms.length}</b> terisi</span>
          <span><b>{rep}</b> nama baik</span>
          <span><b>{Math.round(demand * 100)}%</b> peminat</span>
          {(ops.streak ?? 0) > 0 && <span title="Bulan berturut-turut terisi ≥7 dan penghuni betah. Bonus tiap 3 bulan."><b>🏅 {ops.streak}</b> bln teladan</span>}
        </div>
        {season && <small class="pdk-season">📅 {t(`season.name.${season.id}`)} · hunian ×{season.kost.toFixed(2).replace('.', ',')}</small>}
      </header>
      <Tabs
        tabs={[{ id: 'bilik', label: 'Bilik' }, { id: 'lamaran', label: 'Lamaran', badge: ops.prospects.length }, { id: 'kegiatan', label: 'Kegiatan' }, { id: 'kas', label: 'Buku Kas' }]}
        active={tab}
        onChange={setTab}
      >
        {tab === 'bilik' && (
          <ul class="pdk-rooms">
            {ops.rooms.map((r) => <RoomTile key={r.id} cityId={cityId} room={r} tenant={tenantOf(r.tenantId)} market={market} cash={g.finance.cash} />)}
          </ul>
        )}
        {tab === 'lamaran' && (
          <>
            {b.manager && <small class="hint">Manajer menerima lamaran yang cocok secara otomatis.</small>}
            <ul class="pdk-letters">
              {ops.prospects.length === 0 && <li class="hint">Belum ada lamaran. Jaga kebersihan, nama baik, dan harga yang wajar supaya peminat datang.</li>}
              {ops.prospects.map((p) => <Letter key={p.id} cityId={cityId} p={p} rooms={ops.rooms} />)}
            </ul>
          </>
        )}
        {tab === 'kegiatan' && (
          <ul class="pdk-acts-list">
            {BRANCH_ACTIVITIES.map((a) => {
              const meta = ACT_LABEL[a.id]!;
              const wait = branchActivityReady(g, b, a.id);
              const cost = branchActivityCost(g, a.id);
              return (
                <li class="pdk-activity">
                  <span class="ico">{meta.icon}</span>
                  <div><b>{meta.title}</b><small>{meta.desc}</small></div>
                  <button class="primary" disabled={wait > 0 || g.finance.cash < cost || ops.tenants.length === 0} onClick={() => store.dispatch({ type: 'branch_activity', cityId, activity: a.id })}>
                    {wait > 0 ? `${wait} hari lagi` : cost > 0 ? formatRupiah(cost) : 'Gratis'}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {tab === 'kas' && (
          <div class="pdk-kas">
            {ops.report ? (
              <div class="kv">
                <span>Sewa masuk bulan lalu <b>{formatRupiah(ops.report.revenue)}</b></span>
                <span>Biaya pondok <b>{formatRupiah(ops.report.cost)}</b></span>
                <span>Penghuni masuk / keluar <b>{ops.report.moveIns} / {ops.report.moveOuts}</b></span>
                <span>Terisi <b>{ops.report.occupied}/{ops.rooms.length}</b></span>
              </div>
            ) : <small class="hint">Laporan pertama muncul di awal bulan depan.</small>}
            <div class="row wrap" style="gap:6px;">
              <button onClick={() => store.dispatch({ type: 'branch_manager', cityId, hire: !b.manager })}>
                {b.manager ? 'Berhentikan manajer' : `Angkat manajer · ${formatRupiah(managerWage(g))}/bln`}
              </button>
              {up !== null
                ? <button class="primary" disabled={g.finance.cash < up} onClick={() => store.dispatch({ type: 'upgrade_branch', cityId })}>Renovasi pondok Lv {(b.level ?? 0) + 1} · {formatRupiah(up)}</button>
                : <small class="hint">Renovasi sudah maksimal (Lv {BRANCH_MAX_LEVEL}).</small>}
              {onCities && <button class="ghost" onClick={onCities}>Kota &amp; cabang</button>}
            </div>
            <small class="hint">Manajer merapikan bilik tiap hari dan menerima lamaran yang cocok. Renovasi menambah daya tarik pondok.</small>
          </div>
        )}
      </Tabs>
    </div>
  );
}
