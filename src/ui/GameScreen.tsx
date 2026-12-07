import type { FunctionComponent, JSX } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { GameState } from '../engine/types';
import { t } from '../i18n';
import { seasonsOn } from '../data/calendar';
import { flagActive } from '../engine/events/conditions';
import { Gate, lightStep, visualHour } from './Gate';
import { EndingModal, endingKey } from './modals/EndingModal';
import { reachedLegend } from '../systems/career';
import { SeasonSheet } from './sheets/SeasonSheet';
import { StarterPill } from './StarterPill';
import { AnnouncementBar } from './AnnouncementBar';
import { CollectSheet } from './sheets/CollectSheet';
import { phaseToHour } from './scene/activity';
import { skyAt } from './scene/palette';
import { WorldMap } from './world/WorldMap';
import { quality } from './world/quality';
import { Tutorial } from './Tutorial';
import { CloudConflictModal } from './modals/CloudConflictModal';
import { tutorialDone } from './tutorialSteps';
import { Hud } from './Hud';
import { Sheet } from './Sheet';
import { store, useStore } from './store';
import { FinancePanel } from './panels/FinancePanel';
import { InboxPanel } from './panels/InboxPanel';
import { SavePanel } from './panels/SavePanel';
import { TenantsPanel } from './panels/TenantsPanel';
import { JuraganSheet } from './sheets/JuraganSheet';
import { ProspectsSheet } from './sheets/ProspectsSheet';
import { RoomSheet } from './sheets/RoomSheet';
import { DecorSheet } from './sheets/DecorSheet';
import { MissionsSheet } from './sheets/MissionsSheet';
import { AsetSheet, type AsetTab } from './sheets/AsetSheet';
import { BuyFloorSheet, BuyRoomSheet } from './sheets/TokoSheet';
import { OnlineSheet } from './sheets/OnlineSheet';
import { DailyRewardModal } from './modals/DailyRewardModal';
import { RedeemModal } from './modals/RedeemModal';
import { CitySwitch } from './CitySwitch';
import { Cities } from './sheets/InvestSheet';
import { PondokSheet } from './sheets/PondokSheet';
import { CITY_BY_ID } from '../data/cities';
import { branchOf } from '../systems/branches';
import type { CityId } from '../engine/types';
import { WhatsNewModal } from './modals/WhatsNewModal';
import { AwayModal } from './modals/AwayModal';
import { track } from '../online/analytics';
import { seenVersion, shouldShowWhatsNew } from '../data/changelog';
import { UsahaSheet } from './sheets/UsahaSheet';
import { EventSheet } from './sheets/EventSheet';
import { BuildingSheet, CityMomentSheet, LotSheet, ParkingSheet, TipsSheet } from './sheets/WorldSheets';
import { DiamondShopSheet } from './sheets/DiamondShopSheet';
import { FeedbackBox } from './FeedbackBox';

type SceneProps = {
  g: GameState;
  hour: number;
  selectedRoom: string | null;
  hasSheet?: boolean;
  onRoom: (id: string) => void;
  onShop?: (roomId: string) => void;
  onBuyRoom?: (floor: number) => void;
  onBuyFloor?: (floor: number) => void;
};
let cachedScene: FunctionComponent<SceneProps> | null = null;
let scenePromise: Promise<FunctionComponent<SceneProps>> | null = null;
function loadScene(): Promise<FunctionComponent<SceneProps>> {
  if (cachedScene) return Promise.resolve(cachedScene);
  if (!scenePromise) {
    scenePromise = import('./scene/Scene').then((m) => {
      cachedScene = m.Scene;
      return m.Scene;
    });
  }
  return scenePromise;
}

function LazyScene(props: SceneProps) {
  const [Comp, setComp] = useState<FunctionComponent<SceneProps> | null>(() => cachedScene);
  useEffect(() => {
    if (Comp) return;
    let alive = true;
    void loadScene().then((c) => { if (alive) setComp(() => c); });
    return () => { alive = false; };
  }, [Comp]);
  if (!Comp) return <div class="boot-splash"><div class="boot-card"><b>🏠 Memuat Tampilan Dalam Kost...</b></div></div>;
  return <Comp {...props} />;
}

function initialView(): 'dunia' | 'dalam' {
  try {
    return new URLSearchParams(window.location.search).get('view') === 'dalam' ? 'dalam' : 'dunia';
  } catch {
    return 'dunia';
  }
}

function initialSheet(): string | null {
  try {
    return new URLSearchParams(window.location.search).get('sheet');
  } catch {
    return null;
  }
}

function buildSheet(sheet: string | null, g: GameState, setSheet: (s: string | null) => void): { title: string; body: JSX.Element | null } {
  const close = () => setSheet(null);
  const roomId = sheet?.startsWith('room:') ? sheet.slice(5) : null;
  let title = '';
  let body: JSX.Element | null = null;
  if (roomId) { title = t('sheet.room'); body = <RoomSheet roomId={roomId} open={setSheet} />; }
  else if (sheet?.startsWith('buyroom:')) { const fl = Number(sheet.slice(8)) || 1; title = `Beli Kamar · Lantai ${fl}`; body = <BuyRoomSheet floor={fl} onClose={close} />; }
  else if (sheet?.startsWith('buyfloor:')) { const fl = Number(sheet.slice(9)) || 2; title = `Upgrade Lantai ${fl}`; body = <BuyFloorSheet floor={fl} onClose={close} />; }
  else if (sheet?.startsWith('obj:')) { title = t('nav.peta'); body = <BuildingSheet id={sheet.slice(4)} open={setSheet} />; }
  else if (sheet?.startsWith('lot:')) { title = t('world.lot_title'); body = <LotSheet id={sheet.slice(4)} />; }
  else if (sheet === 'parking') { title = t('world.parking_title'); body = <ParkingSheet />; }
  else if (sheet === 'moment') { title = '✨ Momen Kota'; body = <CityMomentSheet onClose={close} />; }
  else if (sheet === 'berlian') { title = '💎 Toko Berlian'; body = <DiamondShopSheet open={setSheet} />; }
  else if (sheet === 'tips') { title = t('tips.title'); body = <TipsSheet g={g} />; }
  else if (sheet === 'calon' || sheet === 'iklan') { title = t('nav.calon'); body = <ProspectsSheet initialTab={sheet === 'iklan' ? 'iklan' : 'calon'} />; }
  else if (sheet?.startsWith('tenant:')) { title = t('nav.penghuni'); body = <TenantsPanel initialTab="daftar" initialQuery={g.tenants[sheet.slice(7)]?.name ?? ''} />; }
  else if (sheet === 'penghuni' || sheet === 'hubungan' || sheet === 'acara') { title = t('nav.penghuni'); body = <TenantsPanel initialTab={sheet === 'penghuni' ? 'daftar' : sheet} />; }
  else if (sheet === 'aset' || sheet?.startsWith('aset:')) { title = t('aset.title'); body = <AsetSheet initialTab={(sheet.slice(5) || 'aset') as AsetTab} open={setSheet} />; }
  else if (sheet === 'fasilitas') { title = t('aset.title'); body = <AsetSheet initialTab="rawat" open={setSheet} />; }
  else if (sheet === 'keuangan' || sheet === 'ringkasan' || sheet === 'pinjaman' || sheet === 'investasi' || sheet === 'pasar' || sheet === 'peringkat') {
    title = t('nav.keuangan');
    body = <FinancePanel initialTab={sheet === 'keuangan' ? 'kas' : (sheet as 'ringkasan' | 'pinjaman' | 'investasi' | 'pasar' | 'peringkat')} />;
  }
  else if (sheet === 'pesan') { title = t('tab.pesan'); body = <InboxPanel onOpenEvent={(id) => setSheet(`event:${id}`)} />; }
  else if (sheet?.startsWith('event:')) { title = t('tab.pesan'); body = <EventSheet pendingId={sheet.slice(6)} onClose={close} />; }
  else if (sheet === 'menu') { title = t('side.menu'); body = <SavePanel />; }
  else if (sheet === 'masukan') { title = '💬 Kotak Masukan'; body = <FeedbackBox />; }
  else if (sheet === 'misi' || sheet === 'medali' || sheet === 'cerita') { title = t('side.misi'); body = <MissionsSheet initialTab={sheet} open={setSheet} />; }
  // Note: sheet === 'online' is rendered directly as a standalone modal overlay below
  else if (sheet === 'warung') { title = t('aset.title'); body = <AsetSheet initialTab="warung" open={setSheet} />; }
  else if (sheet === 'stok') {
    title = t('side.usaha');
    body = <UsahaSheet initialTab="stok" />;
  }
  else if (sheet === 'hias') { title = t('side.hias'); body = <DecorSheet />; }
  else if (sheet === 'tagih') { title = t('collect.title'); body = <CollectSheet />; }
  else if (sheet === 'musim') { title = t('season.title'); body = <SeasonSheet />; }
  else if (sheet?.startsWith('pondok:')) { const cid = sheet.slice(7) as CityId; title = cid === 'yogyakarta' ? 'Pondok Joglo' : `Pondok ${CITY_BY_ID[cid].name}`; body = <PondokSheet cityId={cid} onCities={() => setSheet('cabang')} />; }
  else if (sheet === 'cabang') { title = t('aset.group.cabang'); body = <Cities onPondok={(id) => setSheet(`pondok:${id}`)} />; }
  else if (sheet === 'ekspansi') { title = t('aset.title'); body = <AsetSheet initialTab="aset" open={setSheet} />; }
  else if (sheet === 'toko' || sheet === 'bersama') { title = t('aset.title'); body = <AsetSheet initialTab={sheet === 'bersama' ? 'fasilitas' : 'kamar'} open={setSheet} />; }
  else if (sheet?.startsWith('toko:')) { title = t('aset.title'); body = <AsetSheet initialTab="kamar" roomId={sheet.slice(5)} open={setSheet} />; }
  else if (sheet === 'juragan' || sheet === 'karier' || sheet === 'catatan' || sheet === 'reputasi' || sheet === 'aturan' || sheet === 'karyawan') {
    title = t('side.juragan');
    body = <JuraganSheet initialTab={sheet === 'juragan' ? 'profil' : sheet} />;
  }

  return { title, body };
}

export function GameScreen() {
  const s = useStore();
  const g = s.state!;
  const [sheet, setSheet] = useState<string | null>(initialSheet());
  const [view, setView] = useState<'dunia' | 'dalam'>(initialView());
  useEffect(() => { if (s.wantView) { setView(s.wantView); s.wantView = null; } }, [s.wantView]);
  const [, frame] = useState(0);
  // Muat bundel tampilan dalam kost secara diam-diam saat idle agar tombol "Masuk Kost" instan.
  useEffect(() => {
    if (cachedScene) return;
    const id = window.setTimeout(() => { void loadScene(); }, 2000);
    return () => window.clearTimeout(id);
  }, []);
  // Panduan muncul otomatis di permainan baru (sekali per perangkat) dan bisa dibuka lagi dari HP → Panduan.
  const [guide, setGuide] = useState(() => g.clock.elapsedDays === 0 && !tutorialDone((() => { try { return window.localStorage; } catch { return null; } })()));
  useEffect(() => { if (sheet === 'panduan') { setSheet(null); setGuide(true); } }, [sheet]);

  const [whatsNew, setWhatsNew] = useState(false);

  // Kejadian baru: buka percakapannya hanya bila pemain sedang tidak membuka apa pun. Kalau sedang di panel lain
  // (atau panduan), jangan merebut layarnya: kabar tetap menunggu di Pesan dan pemain diberi tahu lewat toast.
  useEffect(() => {
    if (!s.focusEvent) return;
    const id = s.focusEvent;
    s.focusEvent = null;
    if (sheet === null && !guide && !whatsNew) setSheet(`event:${id}`);
    else store.pushToast(t('toast.new_event'), 'info');
  }, [s.focusEvent, sheet, guide, whatsNew]);

  // Gerakkan jam dan animasi dengan mulus selagi waktu berjalan (hemat render ulang di kecepatan normal & mode hemat).
  useEffect(() => {
    if (!s.running) return;
    const stepMs = quality.low ? 1500 : s.speed >= 8 ? 500 : 1000;
    const id = window.setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      frame((n) => n + 1);
    }, stepMs);
    return () => window.clearInterval(id);
  }, [s.running, s.speed]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === '1') store.setSpeed(1);
      else if (e.key === '2') store.setSpeed(2);
      else if (e.key === '3') store.setSpeed(8);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Layar tamat: sekali per kost (per perangkat) saat Juragan Legenda tercapai.
  const [endingSeen, setEndingSeen] = useState(() => { try { return window.localStorage.getItem(endingKey(g)) === '1'; } catch { return false; } });
  const showEnding = reachedLegend(g) && !endingSeen && !guide;

  // "Yang Baru": sekali per versi, hanya bila tidak ada panduan, panel, atau modal lain (konflik Cloud, ending).
  useEffect(() => {
    if (guide || sheet !== null || s.cloudConflict || showEnding) return;
    const ls = (() => { try { return window.localStorage; } catch { return null; } })();
    if (shouldShowWhatsNew(seenVersion(ls), g.clock.elapsedDays)) setWhatsNew(true);
  }, [guide, sheet === null, !!s.cloudConflict, showEnding]);

  // Fitur apa yang dibuka pemain (hanya nama panel umum, tanpa id kamar/penghuni).
  useEffect(() => {
    if (sheet) track('sheet_open', { s: sheet.split(':')[0]! }, { day: g.clock.elapsedDays });
  }, [sheet]);

  // Modal informasi menjeda waktu supaya pemain tidak kehilangan hari saat membaca atau mengetik kode.
  const infoModal = whatsNew || sheet === 'whatsnew' || sheet === 'redeem' || sheet === 'hadiah';
  useEffect(() => {
    if (infoModal) store.hold('modal'); else store.release('modal');
    return () => store.release('modal');
  }, [infoModal]);

  const markEnding = (): void => { try { window.localStorage.setItem(endingKey(g), '1'); } catch { /* tak tersedia */ } setEndingSeen(true); };
  const hour = phaseToHour(s.phase());
  quality.fast = s.speed >= 2; // 2× dan 8×: hari berganti ≤ 30 detik, beban gambar dikurangi
  // Cahaya peta memakai jam sendiri yang lebih lambat (lihat `visualHour`); HUD tetap menampilkan jam permainan.
  const visualStart = useRef<{ hour: number; ms: number } | null>(null);
  if (!visualStart.current) visualStart.current = { hour, ms: performance.now() };
  const hourMap = lightStep(visualHour(visualStart.current.hour, visualStart.current.ms, performance.now()));
  const unread = g.inbox.filter((m) => !m.read).length;
  const openTotal = g.invoices
    .filter((i) => i.status === 'open' && (i.due.y * 10000 + i.due.m * 100 + i.due.d) <= (g.clock.date.y * 10000 + g.clock.date.m * 100 + g.clock.date.d))
    .reduce((a, i) => a + i.amount - i.paid, 0);

  const close = () => setSheet(null);
  const roomId = sheet?.startsWith('room:') ? sheet.slice(5) : null;

  // Panel dibangun ulang hanya saat panel berganti, bukan tiap detak jam: isi panel menyegarkan dirinya sendiri lewat
  // `useStore`, jadi daftar tidak melompat atau tersegarkan 8× per detik selagi waktu berjalan.
  const { title, body } = useMemo(() => buildSheet(sheet, g, setSheet), [sheet, g]);

  const sky = skyAt(hourMap);
  const raining = seasonsOn(g.clock.date).has('hujan') || flagActive(g, 'banjir');
  const night = sky.dark / 0.5;
  useEffect(() => {
    store.audio.setAmbienceMood(raining ? 'rain' : night > 0.25 ? 'night' : 'day');
  }, [raining, night > 0.25]);
  useEffect(() => () => store.audio.setAmbienceMood('off'), []);

  return (
    <div class={`phone ${body ? 'has-sheet' : ''}`} style={{ background: `linear-gradient(180deg, ${sky.top} 0%, ${sky.bot} 100%)` }}>
      {/* Peta tetap terpasang saat melihat dalam kost: berpindah tampilan tak perlu membangun ulang ratusan elemen (itu yang membuat layar kosong sesaat). */}
      {view === 'dunia' && !sheet && <CitySwitch />}
      <div class="view-stage" style={{ display: view === 'dunia' ? '' : 'none' }}>
        <Gate deps={[s.ver, hourMap, !!body, sheet]}>
          <WorldMap
            key={s.mapCity}
            cityId={s.mapCity}
            onBranch={() => setSheet(branchOf(g, s.mapCity) ? `pondok:${s.mapCity}` : 'cabang')}
            paused={view !== 'dunia'}
            g={g}
            hour={hourMap}
            hasSheet={!!body}
            focus={sheet}
            onMarker={(id) => setSheet(id)}
            onEnter={() => setView('dalam')}
            onRoom={(id) => setSheet(`room:${id}`)}
            onBuilding={(b) => setSheet(`obj:${b.id}`)}
            onLot={(id) => setSheet(`lot:${id}`)}
            onParking={() => setSheet('parking')}
            onMoment={() => setSheet('moment')}
            onWho={(who) => setSheet(who.role === 'juragan' ? 'juragan' : who.role === 'calon' ? 'calon' : who.role === 'staff' ? 'karyawan' : `tenant:${who.id}`)}
          />
        </Gate>
      </div>
      {view === 'dalam' && (
        <div class="view-stage" key="dalam">
          <Gate deps={[s.ver, hourMap, roomId, !!body]}>
            <LazyScene
              g={g}
              hour={hourMap}
              selectedRoom={roomId}
              hasSheet={!!body}
              onRoom={(id) => setSheet(`room:${id}`)}
              onShop={(id) => setSheet(`toko:${id}`)}
              onBuyRoom={(fl) => setSheet(`buyroom:${fl}`)}
              onBuyFloor={(fl) => setSheet(`buyfloor:${fl}`)}
            />
          </Gate>
        </div>
      )}
      {s.toasts.length > 0 && (
        <div class="float-toasts" aria-live="polite">
          {s.toasts.map((toast) => (
            <span key={toast.id} class={`float-toast ${toast.tone}`}>{toast.text}</span>
          ))}
        </div>
      )}
      <Hud g={g} hour={hour} speed={s.speed} unread={unread} prospects={g.prospects.length} openTotal={openTotal} sheet={sheet} view={view} setView={setView} open={setSheet} />
      <AnnouncementBar inGame />
      {!guide && !body && view === 'dunia' && <StarterPill g={g} open={setSheet} />}
      {guide && <Tutorial onClose={() => setGuide(false)} />}
      {showEnding && (
        <EndingModal
          g={g}
          onContinue={() => { markEnding(); }}
        />
      )}
      {s.cloudConflict && <CloudConflictModal meta={s.cloudConflict} />}
      {sheet === 'online' && <OnlineSheet onClose={close} />}
      {whatsNew && <WhatsNewModal onClose={() => setWhatsNew(false)} />}
      {!whatsNew && s.away && <AwayModal r={s.away} onClose={() => store.dismissAway()} open={setSheet} />}
      {sheet === 'whatsnew' && <WhatsNewModal onClose={close} />}
      {sheet === 'redeem' && <RedeemModal onClose={close} />}
      {sheet === 'hadiah' && <DailyRewardModal onClose={close} />}
      {body && <Sheet title={title} onClose={close}>{body}</Sheet>}
    </div>
  );
}
