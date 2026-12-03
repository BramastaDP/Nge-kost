import { useEffect, useState } from 'preact/hooks';
import { Icon, type IconName } from './Icon';
import { Coin, ConfirmModal, WelcomeModal } from './kit';
import { Scene } from './Scene';
import { store, useStore } from './store';
import { SheetHost } from './sheets';
import { DailyModal, EndingModal, EventModal, ReportModal } from './modals';
import { Coach } from './Coach';
import { Camera } from './Camera';
import { MapView } from './world/MapView';
import { SidePanel } from './SidePanel';
import { allAlerts, idleHint } from '../engine/selectors';
import { missionProgress, tournamentAvailable, weeklyProgress, CLEAN_COST } from '../engine/commands';
import { SEASONS } from '../data/catalog';

function Clock() {
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 400); return () => clearInterval(t); }, []);
  const g = store.state!;
  const m = Math.floor(store.frac() * 60 / 5) * 5;
  return <span class="num">Hari {g.day} • {String(g.hour).padStart(2, '0')}:{String(m).padStart(2, '0')}</span>;
}

export function GameScreen() {
  const s = useStore();
  const g = s.state!;
  const alerts = allAlerts(g);
  const alert = alerts[0];
  const night = g.hour >= 18 || g.hour < 6;
  const claimable = g.missions.filter((m) => !m.claimed && missionProgress(g, m.kind) >= m.target).length + (g.weekly && !g.weekly.claimed && weeklyProgress(g) >= g.weekly.target ? 1 : 0);
  const dirty = g.stations.some((x) => x.cleanliness < 60 && x.status !== 'rusak');
  const season = g.season ? SEASONS.find((x) => x.id === g.season!.id) : undefined;

  const onAlert = () => {
    if (!alert) return;
    if (alert.kind === 'incident') store.openSheet('cctv');
    else if (alert.kind === 'kotor') store.act({ type: 'clean_all' }, 'Bilik dibersihkan');
    else if (alert.stationId) store.openSheet(`bilik:${alert.stationId}`);
  };

  const dock: { id: string; label: string; icon: IconName; badge?: number }[] = [
    { id: 'upgrade', label: 'Bilik', icon: 'pc' },
    { id: 'kantin', label: 'Kantin', icon: 'ramen' },
    { id: 'op', label: 'OP', icon: 'headset' },
    { id: 'misi', label: 'Misi', icon: 'list', badge: claimable },
    { id: 'toko', label: 'Toko', icon: 'bag' },
  ];

  return (
    <div class="gwrap">
      <div class="game">
        <header class="hud">
          <div class="grp">
            <Coin n={g.cash} />
            <span class={`pill${s.paused ? ' paused' : ''}`}><span style="color:var(--cyan-deep)"><Icon n={night ? 'moon' : 'sun'} /></span><Clock /><button type="button" aria-label="Ubah kecepatan" onClick={() => store.cycleSpeed()}>{s.paused ? 'Jeda' : `${s.speed}x`}</button></span>
          </div>
          <button type="button" class="pill" aria-label="Review pelanggan" onClick={() => store.openSheet('review')}><b class="num">{g.rating.toFixed(1)}</b><span style="color:var(--amber-lip)"><Icon n="star" /></span></button>
        </header>

        <button type="button" class={`alert${alert?.kind === 'event' ? ' ev' : alert ? '' : ' none'}`} onClick={onAlert}>
          <span class="row" style="gap:6px;min-width:0"><Icon n={alert ? 'bolt' : 'check'} /><span class="grow" style="overflow:hidden;text-overflow:ellipsis">{alert ? alert.text : idleHint(g)}</span></span>
          <span class="row" style="gap:6px">{alerts.length > 1 && <b class="chip" style="background:#fff">+{alerts.length - 1}</b>}{alert && <Icon n="chev" />}</span>
        </button>

        <main class="viewport">
          <div class="chipbar">
            <button type="button" class="pill" onClick={() => store.openSheet('profil')}><span class="dot" style="position:static;display:inline-block;width:9px;height:9px;background:var(--green)" />{g.name}</button>
            {season && <span class="chip lv" style="align-self:center">{season.name}</span>}
            {s.view === 'dalam' ? <button type="button" class="btn sm white" onClick={() => store.setView('peta')}>← Peta</button> : <button type="button" class="btn sm" onClick={() => { store.setFloor(1); store.setView('dalam'); }}><Icon n="home" />Masuk Warnet</button>}
          </div>
          <div class="topr">
            <button type="button" class="ibtn" aria-label="Kabar" style="position:relative" onClick={() => store.openSheet('kabar')}><Icon n="bell" />{g.journal.filter((j) => j.id > g.journalRead).length > 0 && <i class="dot" />}</button>
            <button type="button" class="ibtn amber" aria-label="Peringkat" onClick={() => store.openSheet('rank')}><Icon n="chart" /></button>
            <button type="button" class="ibtn" aria-label="Pengaturan" onClick={() => store.openSheet('setting')}><Icon n="gear" /></button>
          </div>
          {g.floor2 && s.view === 'dalam' && (
            <button type="button" class="btn sm white floorbtn" onClick={() => store.setFloor(s.floor === 1 ? 2 : 1)}><Icon n="diamond" />{s.floor === 1 ? 'Ke Lantai 2 VIP' : 'Ke Lantai 1'}</button>
          )}
          {s.view === 'peta' ? <MapView s={g} pops={s.pops} /> : <Camera><Scene s={g} floor={s.floor} pops={s.pops} /><div style="height:96px" /></Camera>}
          <aside class="quickbar" aria-label="Aksi cepat">
            <button type="button" class="q" onClick={() => store.act({ type: 'clean_all' }, 'Bilik terkotor dibersihkan')} title={`Rp ${CLEAN_COST.toLocaleString('id-ID')} per bilik`}><span class="ibtn" style="color:var(--cyan-deep)"><Icon n="broom" />{dirty && <i class="dot" />}</span><span class="lb">Bersihkan</span></button>
            <button type="button" class="q" onClick={() => store.openSheet('tarif')}><span class="ibtn amber"><Icon n="megaphone" /></span><span class="lb">Promo</span></button>
            <button type="button" class="q" onClick={() => store.openSheet('turnamen')}><span class="ibtn cyan"><Icon n="trophy" />{tournamentAvailable(g) && g.stations.length >= 6 && <i class="dot" />}</span><span class="lb">Mabar</span></button>
            <button type="button" class="q" onClick={() => store.openSheet('cctv')}><span class="ibtn"><Icon n="cam" />{g.incidents.length > 0 && <i class="dot" />}</span><span class="lb">CCTV</span></button>
          </aside>
          <Coach />
        </main>

        <nav class="dock" aria-label="Menu utama">
          {dock.map((d) => (
            <button type="button" class={s.sheet === d.id ? 'on' : ''} onClick={() => store.openSheet(d.id)}>
              <Icon n={d.icon} />{d.label}
              {d.badge ? <span class="badge">{d.badge}</span> : null}
            </button>
          ))}
        </nav>
      </div>
      <SidePanel />

      <SheetHost />
      <EventModal />
      <ReportModal />
      <WelcomeModal />
      <DailyModal />
      <EndingModal />
      <ConfirmModal />
      {s.toast && <div class={`toast${s.toast.bad ? ' bad' : ''}`} role="status">{s.toast.text}</div>}
    </div>
  );
}
