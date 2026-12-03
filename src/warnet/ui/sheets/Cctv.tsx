import { Sheet, rupiah } from '../kit';
import { Icon, type IconName } from '../Icon';
import { store, useStore } from '../store';
import { absHour, stationLabel } from '../../engine/state';

export function CctvSheet() {
  const s = useStore(); const g = s.state!;
  if (!g.facilities.includes('cctv')) {
    return (
      <Sheet title="Pantauan CCTV & Keamanan" icon="cam" coin={false}>
        <article class="card col" style="align-items:center;text-align:center"><div class="thumb"><Icon n="lock" /></div><div class="title">CCTV belum terpasang</div><p class="small muted" style="margin:0">Pasang CCTV (Upgrade → Fasilitas) untuk memantau bocil kabur dan orang usil.</p>
          <button type="button" class="btn" onClick={() => store.openSheet('upgrade')}>Ke Upgrade</button></article>
      </Sheet>
    );
  }
  const kabur = g.incidents.find((i) => i.type === 'kabur');
  const casing = g.incidents.find((i) => i.type === 'casing');
  const st = (id?: string) => g.stations.find((x) => x.id === id);
  const locked = absHour(g) < g.lockUntil;
  const cam = (n: number, title: string, level: 'AMAN' | 'WASPADA' | 'BAHAYA', icon: IconName, text: string, action?: { label: string; on: () => void }) => (
    <article class="card col" style={level === 'BAHAYA' ? 'background:#fee2e2' : level === 'WASPADA' ? 'background:#fef3c7' : ''}>
      <div class="row" style="justify-content:space-between"><span class="title">CAM {String(n).padStart(2, '0')} • {title}</span><span class={`chip ${level === 'AMAN' ? 'green' : level === 'WASPADA' ? 'lv' : 'red'}`}>{level}</span></div>
      <div class="row small"><Icon n={icon} /><span>{text}</span></div>
      {action && <button type="button" class={`btn sm ${level === 'BAHAYA' ? 'red' : ''}`} onClick={action.on}>{action.label}</button>}
    </article>
  );
  return (
    <Sheet title="Pantauan CCTV & Keamanan" icon="cam" coin={false}>
      <span class="chip green" style="align-self:flex-start">4 Kamera Aktif</span>
      {cam(1, 'Pintu Depan', kabur ? 'WASPADA' : 'AMAN', 'run', kabur ? `Bocil ${stationLabel(g, st(kabur.stationId) ?? g.stations[0]!)} mengendap keluar! Belum bayar billing ${rupiah(kabur.amount)}.` : 'Tidak ada yang mencurigakan.', kabur ? { label: 'TANGKAP & TAGIH BILLING', on: () => store.act({ type: 'catch', incidentId: kabur.id }, 'Bocil tertangkap dan bayar!') } : undefined)}
      {cam(2, casing ? `Bilik PC #${String(g.stations.findIndex((x) => x.id === casing.stationId) + 1).padStart(2, '0')}` : 'Area Bilik', casing ? 'BAHAYA' : 'AMAN', 'pc', casing ? 'Pelanggan mencurigakan mencoba membuka casing CPU & RAM!' : 'Semua PC aman.', casing ? { label: 'TEGUR LEWAT SPEKER', on: () => store.act({ type: 'scold', incidentId: casing.id }, 'Orang usil ditegur') } : undefined)}
      {cam(3, 'Kasir & Kantin', 'AMAN', 'store', g.ops.find((o) => o.shift === (g.hour >= 6 && g.hour < 18 ? 'pagi' : 'malam')) ? 'Aman • OP berjaga.' : 'Aman • Kasir sepi.')}
      {cam(4, 'Parkiran Depan', 'AMAN', 'home', `Aman • ${g.customers.filter((c) => c.state === 'main').length} motor terparkir`)}
      <div class="row" style="gap:8px;flex-wrap:wrap">
        <button type="button" class={`btn sm ${locked ? 'green' : 'white'} grow`} onClick={() => store.act({ type: 'lock_door' }, 'Pintu terkunci 4 jam (pelanggan berkurang)')}><Icon n="lock" />{locked ? 'Pintu Terkunci' : 'Kunci Pintu Otomatis'}</button>
        <button type="button" class="btn sm white grow" onClick={() => store.act({ type: 'alarm' }, 'Alarm berbunyi!')}><Icon n="bell" />Bunyikan Alarm</button>
      </div>
    </Sheet>
  );
}
