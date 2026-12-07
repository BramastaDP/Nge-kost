import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { t } from '../../i18n';
import { flagActive } from '../../engine/events/conditions';
import { project, unproject } from '../../engine/iso';
import type { GameState } from '../../engine/types';
import { activeWorld, buildGrid, worldFeatures, type Walker, type WorldBuilding } from '../../data/world';
import type { CityId } from '../../engine/types';
import { branchCost, branchOf } from '../../systems/branches';
import { CITY_BY_ID } from '../../data/cities';
import { skyAt } from '../scene/palette';
import { LOTS, BUILDINGS, KOST_SPOT, PARKING, WORLD_H, WORLD_W } from '../../data/world';
import { cityThemeOf } from '../../data/cityThemes';
import { Vehicles, MrtTrain, setTrafficEnv, tickTraffic } from './vehicles';
import { tickAmbient } from './ambient';
import { quality, watchQuality, watchBattery, loadQualitySetting, applyQualitySetting, QUALITY_EVENT } from './quality';
import { compareDate } from '../../engine/calendar';
import { CfdOverlay, FloodWater, NightMarketOverlay, StreetBunting, WetRoads, type Marker } from './seasonal';
import { HeroRing, ParkingLot } from './progressDeco';
import { gradeAt, sunAt, tintSky, weatherAt } from './weather';
import { clampCamera, panBy, zoomAt, type Bounds, type Camera } from './camera';
import { hasCommon } from '../../systems/facilities';
import { cityMomentOf } from '../../systems/cityMoments';
import { isCfdActive, isNightMarketActive } from './jakartaInfo';
import { AbuOverlay, WisudaOverlay, isAbuActive, isWisudaActive } from './YogyaSeason';
import { JakartaFestivalOverlay, festivalActive } from './JakartaFestival';
import { FutsalWarga, TamanWarga } from './JakartaProjects';
import { BranchBuilding, CityMomentPin, Ground, LampGlows, MrtViaduct, ParkingSign, UtilityWires, interaction, ownership, standingItems } from './draw';
import { YogyaBackdrop } from './YogyaBackdrop';
import { isSekatenActive, isSunmorActive, SekatenOverlay, SunmorOverlay, YogyaNatureOverlay, YogyaStreetDecor } from './YogyaLiving';
import type { PondokActivityKind } from './JogloKost';
import { seasonOf } from '../../systems/cityEconomy';
import { MapLabels, branchWorldLabels, worldLabels } from './labels';
import { setViewport } from './viewport';
import { KostBuilding, KostGlow, kostFootprint } from './KostBuilding';
import { Birds, CloudShadows, Clouds } from './life';
import { setWorldClock, tickWalkers, walkerGesture, walkerHandlers } from './walkers';
import { TripManager, juraganWalker, kostDoor, staffWalkers } from './trips';
import { isWeekend } from '../../engine/helpers';

/** Batas geser kamera mengikuti ukuran dunia (piksel isometrik). */
const SEA = 640;
const WX0 = -WORLD_H * 32 - 60 - SEA;
const WW = (WORLD_W + WORLD_H) * 32 + 120 + SEA * 2;
const WH = (WORLD_W + WORLD_H) * 16 + 480 + 180 + SEA;
/** Margin ekstra di sekeliling layar agar saat menggeser peta tidak terlihat tepi kosong sebelum viewBox disinkronkan. */
const PAD = 260;

const BOUNDS: Bounds = { minX: -WORLD_H * 32 + 144, maxX: WORLD_W * 32 - 136, minY: 40, maxY: ((WORLD_W + WORLD_H) * 16) - 160 };

const MINI_COLORS: Record<string, string> = { '.': '#93cb72', '=': '#d9d5cb', '#': '#4b4f58', '~': '#4d8f86', s: '#d6c4a4', c: '#cfc9be', p: '#6eb558', g: '#7fbf66', d: '#c99b63', w: '#b9d977', b: '#9a4e47', x: '#5f6872' };
let savedCam: Camera | null = null;
let savedCamCity = 'jakarta';

interface Props {
  /** Peta tetap terpasang tetapi tersembunyi (tampilan dalam kost): animasi dihentikan. */
  paused?: boolean;
  g: GameState;
  hour: number;
  /** Panel samping terbuka (layar lebar): label menghindari area panel. */
  hasSheet?: boolean;
  /** Lembar yang sedang terbuka; kamera meluncur ke lahan/bangunan yang dibahas. */
  focus?: string | null;
  /** Ketuk penanda di atas kost. */
  onMarker?: (sheet: Marker['id']) => void;
  onEnter: () => void;
  onRoom: (id: string) => void;
  onBuilding: (b: WorldBuilding) => void;
  onLot: (id: string) => void;
  onParking: () => void;
  onMoment?: () => void;
  /** Ketuk penghuni, calon penghuni, atau juragan yang tampil di peta. */
  onWho?: (who: NonNullable<Walker['who']>) => void;
  /** Kota yang ditampilkan; selain kota asal (Jakarta) peta tampil sebagai kota cabang. */
  cityId?: CityId;
  /** Ketuk kost cabang atau labelnya di kota cabang. */
  onBranch?: () => void;
}

export function WorldMap({ paused = false, g, hour, hasSheet = false, focus = null, onMarker, onEnter, onRoom, onBuilding, onLot, onParking, onMoment, onWho, cityId = 'jakarta', onBranch }: Props) {
  const branchMode = cityId !== 'jakarta';
  const activeCity = branchMode ? cityId : g.meta.cityId;
  const isYogya = activeCity === 'yogyakarta';
  const mapBounds: Bounds = isYogya ? { ...BOUNDS, minY: -60 } : BOUNDS;
  const feat = worldFeatures();
  if (savedCamCity !== cityId) { savedCam = null; savedCamCity = cityId; }
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 390, h: 800 });
  const fp = branchMode ? { x: KOST_SPOT.x, y: KOST_SPOT.y, w: 5, d: KOST_SPOT.d, floors: 2, cols: 5, unlockedFloors: 2, unlockedCols: 5 } : kostFootprint(g);
  const home = useMemo(() => {
    // Hanya untuk pemeriksaan tampilan (npm run dev): ?at=x,y memusatkan kamera ke petak tertentu.
    const at = import.meta.env.DEV ? new URLSearchParams(window.location.search).get('at')?.split(',').map(Number) : undefined;
    const p = at && at.length === 2 && at.every(Number.isFinite) ? project(at[0]!, at[1]!, 20) : project(fp.x + fp.w / 2, fp.y + fp.d / 2, 40);
    const dev = import.meta.env.DEV ? Number(new URLSearchParams(window.location.search).get('zoom')) : 0;
    // Layar lebar menampilkan peta lebih besar: perbesar sedikit supaya kost tidak tampak kecil.
    // Layar HP: mulai dekat ke bangunan kost (lebarnya ±82% layar) agar bangunan jadi pusat perhatian, bukan satu kawasan kecil.
    const wide = window.innerWidth >= 900
      ? Math.min(1.35, Math.max(1, window.innerHeight / 760))
      : Math.max(1, Math.min(1.9, (window.innerWidth * 0.82) / ((fp.w + fp.d) * 32)));
    return { x: p.sx, y: p.sy, zoom: dev > 0 ? dev : wide };
  }, [fp.x, fp.y, fp.w, fp.d]);
  const [cam, setCam] = useState<Camera>(() => savedCam ?? home);
  const [showMini, setShowMini] = useState(false);
  const camRef = useRef(cam);
  const baseCamRef = useRef(cam);
  baseCamRef.current = cam;
  // `camRef` selalu yang terbaru (geser/zoom instan lewat delta CSS); saat berhenti, `cam` menyinkronkan viewBox SVG agar selalu tajam penuh vektor.
  const sizeRef = useRef(size);
  sizeRef.current = size;
  const svgRef = useRef<SVGSVGElement>(null);
  const commitTimer = useRef<number | null>(null);
  const settleTimer = useRef<number | null>(null);

  /** Delta transform CSS dari kamera basis `base` (viewBox SVG) ke kamera live `c`. Saat sama, kosong (tanpa transform GPU → tajam maksimal). */
  const cssDelta = (c: Camera, base: Camera): string => {
    const sz = sizeRef.current;
    const s = c.zoom / base.zoom;
    const tx = (sz.w / 2 + PAD) * (1 - s) + (base.x - c.x) * c.zoom;
    const ty = (sz.h / 2 + PAD) * (1 - s) + (base.y - c.y) * c.zoom;
    if (Math.abs(s - 1) < 1e-4 && Math.abs(tx) < 0.05 && Math.abs(ty) < 0.05) return '';
    return `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${s.toFixed(4)})`;
  };
  useLayoutEffect(() => {
    if (svgRef.current) svgRef.current.style.transform = cssDelta(camRef.current, cam);
  }, [cam, size.w, size.h]);

  /** Tandai peta sedang digeser/di-zoom: pakai transform GPU halus, lalu setelah berhenti sinkronkan viewBox agar vektor kembali tajam. */
  const markMoving = (): void => {
    box.current?.classList.add('moving');
    if (settleTimer.current !== null) window.clearTimeout(settleTimer.current);
    settleTimer.current = window.setTimeout(() => {
      settleTimer.current = null;
      if (ptrs.current.size > 0 || glide.current !== null) return;
      box.current?.classList.remove('moving');
      setCam({ ...camRef.current }); // sinkronkan viewBox, label, dan tingkat detail (hapus scale CSS → tajam 100%)
    }, 140);
  };
  const update = (c: Camera): void => {
    const n = clampCamera(c, mapBounds);
    savedCam = n;
    camRef.current = n;
    setViewport(n.x, n.y, sizeRef.current.w, sizeRef.current.h, n.zoom);
    if (box.current) box.current.dataset.near = n.zoom >= 0.72 ? '1' : '0'; // gerak kaki/tangan aktif sejak zoom sedang/normal
    const base = baseCamRef.current;
    const s = n.zoom / base.zoom;
    const sz = sizeRef.current;
    const tx = (sz.w / 2 + PAD) * (1 - s) + (base.x - n.x) * n.zoom;
    const ty = (sz.h / 2 + PAD) * (1 - s) + (base.y - n.y) * n.zoom;
    if (svgRef.current) svgRef.current.style.transform = cssDelta(n, base);
    markMoving();
    // Selama jari masih menyeret atau kamera sedang meluncur, tahan render ulang viewBox kecuali mendekati tepi PAD.
    const activeGesture = ptrs.current.size > 0 || glide.current !== null;
    if (Math.abs(tx) > PAD * 0.85 || Math.abs(ty) > PAD * 0.85 || s > 1.38 || s < 0.72) {
      if (commitTimer.current !== null) { window.clearTimeout(commitTimer.current); commitTimer.current = null; }
      setCam({ ...n });
    } else if (!activeGesture && commitTimer.current === null) {
      commitTimer.current = window.setTimeout(() => { commitTimer.current = null; setCam({ ...camRef.current }); }, 160);
    }
  };

  // Luncur halus ke kamera tujuan (pan dan zoom), dibatalkan bila pemain menyentuh peta.
  const glide = useRef<number | null>(null);
  const stopGlide = (): void => {
    if (glide.current !== null) cancelAnimationFrame(glide.current);
    glide.current = null;
  };
  const glideTo = (to: Camera, ms = 420): void => {
    stopGlide();
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { update(to); return; }
    const from = camRef.current;
    const t0 = performance.now();
    const step = (now: number): void => {
      const k = Math.min(1, (now - t0) / ms);
      const e = 1 - Math.pow(1 - k, 3);
      glide.current = k < 1 ? requestAnimationFrame(step) : null;
      update({ x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, zoom: from.zoom + (to.zoom - from.zoom) * e });
    };
    glide.current = requestAnimationFrame(step);
  };

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => { setSize({ w: el.clientWidth, h: el.clientHeight }); setViewport(camRef.current.x, camRef.current.y, el.clientWidth, el.clientHeight, camRef.current.zoom); });
    ro.observe(el);
    setSize({ w: el.clientWidth, h: el.clientHeight });
    setViewport(camRef.current.x, camRef.current.y, el.clientWidth, el.clientHeight, camRef.current.zoom);
    return () => ro.disconnect();
  }, []);

  interaction.onBuilding = onBuilding;
  interaction.onLot = onLot;
  interaction.onParking = onParking;
  interaction.onBranch = () => onBranch?.();

  // Geser (1 jari / mouse) dan cubit (2 jari).
  const ptrs = useRef(new Map<number, { x: number; y: number }>());
  const start = useRef({ x: 0, y: 0, dist: 0 });
  const onDown = (e: PointerEvent): void => {
    stopGlide();
    ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    start.current = { x: e.clientX, y: e.clientY, dist: 0 };
    interaction.moved = false;
    walkerGesture.moved = false;
  };
  const onMove = (e: PointerEvent): void => {
    const p = ptrs.current.get(e.pointerId);
    if (!p) return;
    const rect = box.current!.getBoundingClientRect();
    const prev = { ...p };
    p.x = e.clientX;
    p.y = e.clientY;
    if (ptrs.current.size === 1) {
      if (Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > 6) interaction.moved = true;
      walkerGesture.moved = interaction.moved;
      if (interaction.moved) update(panBy(camRef.current, e.clientX - prev.x, e.clientY - prev.y));
    } else if (ptrs.current.size === 2) {
      interaction.moved = true;
      const [a, b] = [...ptrs.current.values()] as [{ x: number; y: number }, { x: number; y: number }];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (start.current.dist > 0) {
        update(zoomAt(camRef.current, dist / start.current.dist, (a.x + b.x) / 2 - rect.left, (a.y + b.y) / 2 - rect.top, size.w, size.h));
      }
      start.current.dist = dist;
    }
  };
  const onUp = (e: PointerEvent): void => {
    ptrs.current.delete(e.pointerId);
    start.current.dist = 0;
    if (ptrs.current.size === 0 && interaction.moved) markMoving();
  };
  const wheelRef = useRef<(e: WheelEvent) => void>(() => {});
  wheelRef.current = (e: WheelEvent): void => {
    e.preventDefault();
    stopGlide();
    const rect = box.current!.getBoundingClientRect();
    update(zoomAt(camRef.current, Math.exp(-e.deltaY * 0.0015), e.clientX - rect.left, e.clientY - rect.top, sizeRef.current.w, sizeRef.current.h));
  };
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const handler = (e: WheelEvent) => wheelRef.current(e);
    el.addEventListener('wheel', handler, { passive: false });
    return () => el.removeEventListener('wheel', handler);
  }, []);

  // Gerakkan pejalan kaki (posisi dan urutan kedalaman dihitung per frame, tanpa render ulang) dan
  // mulai perjalanan penghuni begitu jadwal mereka berganti antara di kost dan keluar.
  const trips = useRef(new TripManager());
  const [tripVer, setTripVer] = useState(0);
  const live = useRef({ g, hour });
  live.current = { g, hour };
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const env = useRef({ flood: false, rain: 0 });
  walkerHandlers.onWho = (who) => onWho?.(who);
  useEffect(() => {
    const paint = (): void => { if (box.current) { box.current.dataset.quality = quality.low ? 'low' : 'normal'; box.current.dataset.near = camRef.current.zoom >= 0.72 ? '1' : '0'; } };
    let ls: Storage | null = null;
    try { ls = window.localStorage; } catch { ls = null; }
    applyQualitySetting(loadQualitySetting(ls));
    paint();
    window.addEventListener(QUALITY_EVENT, paint);
    const stopBattery = watchBattery(paint);
    return () => { stopBattery(); window.removeEventListener(QUALITY_EVENT, paint); };
  }, []);

  useEffect(() => {
    if (paused) return;
    let raf = 0, last = 0, n = 0;
    let stopped = false;
    const paint = (): void => { if (box.current) { box.current.dataset.quality = quality.low ? 'low' : 'normal'; box.current.dataset.near = camRef.current.zoom >= 0.72 ? '1' : '0'; } };
    const loop = (now: number): void => {
      if (stopped || document.visibilityState === 'hidden') { raf = 0; return; }
      // mode hemat: tiap dua frame (30 fps); waktu 8×/24×: tiap tiga frame (20 fps) agar HP tak kewalahan menggambar ulang
      const every = quality.fast ? 3 : quality.low ? 2 : 1;
      if (++n % every === 0) { tickWalkers(now); tickTraffic(now); }
      if (now - last > 250) {
        last = now;
        const { g: gg, hour: hh } = live.current;
        setWorldClock(hh, isWeekend(gg.clock.date), env.current.rain);
        tickAmbient(hh, isWeekend(gg.clock.date));
        setTrafficEnv(hh, isWeekend(gg.clock.date), env.current.flood, env.current.rain, feat.cfd && isCfdActive(gg.clock.date, hh));
        const f = kostFootprint(gg);
        const door = kostDoor(f);
        if (!branchMode && !quality.fast) { // saat dipercepat, perjalanan penghuni ditahan (tak ada yang sempat terlihat) dan peta tak dibangun ulang
          const a = trips.current.sync(gg, hh, door, now);
          const b = trips.current.syncProspects(gg, door, now);
          if (a || b) setTripVer((v) => v + 1);
        }
      }
      raf = requestAnimationFrame(loop);
    };
    const startLoop = (): void => {
      if (!stopped && raf === 0 && document.visibilityState !== 'hidden') raf = requestAnimationFrame(loop);
    };
    const onVis = (): void => { if (document.visibilityState === 'visible') startLoop(); };
    document.addEventListener('visibilitychange', onVis);
    startLoop();
    const stopWatch = watchQuality(paint);
    return () => {
      stopped = true;
      if (raf) cancelAnimationFrame(raf);
      stopWatch();
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [paused]);

  // Lahan milik pemain, promo saingan, iklan aktif, proyek landmark, & koneksi Warnet ikut menentukan gambar peta.
  const promoIds = g.rivals.filter((r) => r.promoUntilDay > g.clock.elapsedDays).map((r) => r.id);
  const hasPlayerPromo = g.campaigns.some((c) => c.untilDay > g.clock.elapsedDays);
  const activePromoName = hasPlayerPromo ? (g.properties[0]?.name || 'KOST') : null;
  const ownedLandmarks = new Set<'bioskop' | 'jembatan' | 'embung'>();
  if (g.world?.landmarks?.bioskop) ownedLandmarks.add('bioskop');
  if (g.world?.landmarks?.jembatan) ownedLandmarks.add('jembatan');
  if (g.world?.landmarks?.embung) ownedLandmarks.add('embung');
  const warnetLinked = (() => {
    try { return !!window.localStorage?.getItem('warnet:save:v1') || window.localStorage?.getItem('nge-kost:warnet-cloud') === '1'; } catch { return false; }
  })();
  const ownKey = `${g.holdings.map((h) => `${h.lotId}:${h.building ?? ''}:${h.level ?? 1}:${h.lastIncome}`).join(',')}|${promoIds.join(',')}|${warnetLinked ? 1 : 0}|${activePromoName ?? ''}|${[...ownedLandmarks].join(',')}`;
  ownership.byLot = Object.fromEntries(g.holdings.map((h) => [h.lotId, h.building]));
  ownership.levelByLot = Object.fromEntries(g.holdings.map((h) => [h.lotId, h.level ?? 1]));
  ownership.incomeByLot = Object.fromEntries(g.holdings.map((h) => [h.lotId, h.lastIncome]));
  ownership.promoRivals = new Set(promoIds);
  ownership.warnetLinked = warnetLinked;
  ownership.activePromoName = activePromoName;
  ownership.ownedLandmarks = ownedLandmarks;
  const unlockedNorth = !!g.world?.unlockedNorth;
  // Tingkat detail: dekat (1), sedang (0,8), jauh (0,5: tanpa semak, motor terparkir, dan tiang lampu agar lebih ringan digambar).
  const zoomBucket = cam.zoom >= 0.95 ? 1 : cam.zoom >= 0.65 ? 0.8 : 0.5;
  const rainingNow = weatherAt(g.clock.date, hour, { banjir: flagActive(g, 'banjir'), mati_listrik: flagActive(g, 'mati_listrik') }).rain > 0.05;
  const staffKey = `${g.staff.map((s) => `${s.role}:${s.id}`).join(',')}|${g.projects.length > 0 ? 1 : 0}`;
  const branch = branchMode ? branchOf(g, cityId) : undefined;
  const branchOps = branch?.ops;
  const branchTenantsKey = branchOps ? branchOps.tenants.map((tn) => `${tn.id}:${Math.round(tn.mood / 25)}`).join(',') : '';
  const branchWalkers = useMemo<Walker[]>(() => {
    if (!branchMode || !isYogya || !branchOps || branchOps.tenants.length === 0) return [];
    // Penghuni Pondok Joglo nyata berjalan di sekitar trotoar Pogung, Jl. Kaliurang, UGM, dan Angkringan
    const paths: [[number, number], [number, number]][] = [
      [[25.5, 18.4], [33.2, 18.4]],
      [[24.5, 11.4], [24.5, 18.2]],
      [[33.5, 11.2], [33.5, 22.5]],
      [[15.5, 18.6], [24.2, 18.6]],
      [[35.5, 21.4], [43.2, 21.4]],
      [[24.5, 18.6], [31.5, 18.6]],
    ];
    const shirts = ['#2c5d8a', '#e8794f', '#2f7d4f', '#8e6bbf', '#d9534f', '#3b9585'];
    return branchOps.tenants.slice(0, 6).map((tn, idx) => {
      const [from, to] = paths[idx % paths.length]!;
      const mood: 'ok' | 'meh' | 'bad' = tn.mood >= 65 ? 'ok' : tn.mood >= 40 ? 'meh' : 'bad';
      return {
        id: `bt_${tn.id}`,
        from,
        to,
        dur: 22 + (idx % 4) * 5,
        delay: -(idx * 4.5),
        shirt: shirts[idx % shirts.length]!,
        kind: tn.occupation === 'mahasiswa' ? 'mahasiswa' : undefined,
        who: { id: tn.id, name: tn.name, female: tn.gender === 'P', hijab: tn.gender === 'P' && idx % 2 === 0, mood, role: 'penghuni' },
      };
    });
  }, [branchMode, isYogya, branchTenantsKey]);
  const layers = useMemo(() => standingItems(fp, zoomBucket, unlockedNorth, rainingNow, branchMode ? branchWalkers : [...trips.current.walkers(), juraganWalker(g), ...staffWalkers(g)], { guarded: !branchMode && g.staff.some((s) => s.role === 'satpam'), building: !branchMode && g.projects.length > 0, branch: branchMode }), [fp.x, fp.y, fp.w, fp.d, ownKey, zoomBucket, unlockedNorth, rainingNow, tripVer, g.player.name, staffKey, branchWalkers]);
  const cityTheme = cityThemeOf(branchMode ? cityId : g.meta.cityId);
  const ground = useMemo(() => <Ground unlockedNorth={unlockedNorth} cityId={branchMode ? cityId : g.meta.cityId} />, [unlockedNorth, g.meta.cityId, cityId]);
  const sky = skyAt(hour);
  const night = sky.dark / 0.5;
  const weather = weatherAt(g.clock.date, hour, { banjir: flagActive(g, 'banjir'), mati_listrik: flagActive(g, 'mati_listrik') });
  const sun = sunAt(Math.round(hour * 4) / 4); // bayangan berubah tiap 15 menit permainan, bukan tiap detik
  const grade = gradeAt(hour);
  const dark = night > 0.04 && !weather.blackout;
  const markerCounts = {
    events: g.events.pending.length,
    prospects: g.prospects.length,
    overdue: g.invoices.filter((i) => i.status === 'open' && compareDate(i.due, g.clock.date) < 0).length,
  };
  const vehicles = useMemo(() => <Vehicles lit={night > 0.15} />, [night > 0.15]);
  const mrtTrain = useMemo(() => <MrtTrain lit={night > 0.15} />, [night > 0.15]);
  const mrtViaduct = useMemo(() => <MrtViaduct />, []);
  const utilityWires = useMemo(() => <UtilityWires />, []);
  const cloudShadows = useMemo(() => <CloudShadows />, []);
  const heroRing = useMemo(() => <HeroRing fp={fp} />, [fp.x, fp.y, fp.w, fp.d]);
  const hasParkir = hasCommon(g, 'parkir');
  const parkirLv = g.properties[0]?.commonLevel?.parkir ?? 0;
  const tenantCount = Object.keys(g.tenants).length;
  const parkingLot = useMemo(() => (branchMode ? null : <ParkingLot g={g} />), [hasParkir, parkirLv, g.clock.elapsedDays, tenantCount, branchMode]);
  const parkingSign = useMemo(() => branchMode ? null : (
    <ParkingSign
      label={hasParkir ? t('world.parking_built') : t('world.parking')}
      hint={hasParkir ? t('world.parking_built_hint') : t('world.parking_hint')}
    />
  ), [hasParkir, branchMode]);
  const kostZoom = cam.zoom >= 1.05 ? 1.1 : cam.zoom >= 0.8 ? 0.85 : 0.5;
  const cfdActive = feat.cfd && isCfdActive(g.clock.date, hour) && !weather.flood && weather.rain < 0.35;
  const nightMarketActive = feat.nightMarket && isNightMarketActive(g.clock.date, hour) && !weather.flood && !weather.blackout;
  const sunmorActive = isYogya && isSunmorActive(g.clock.date, hour) && weather.rain < 0.35;
  const jktFestival = !branchMode && !nightMarketActive && !weather.flood && weather.rain < 0.5 ? festivalActive(weather.festive, hour) : null;
  const wisudaActive = isYogya && isWisudaActive(g.clock.date.m, hour) && weather.rain < 0.35;
  const sekatenActive = isYogya && isSekatenActive(g.clock.date, hour) && !weather.blackout;
  const moment = (!branchMode || isYogya) ? cityMomentOf(g, activeCity) : null;
  const branchTitle = branchMode ? CITY_BY_ID[cityId].name : '';
  const branchAlerts = branchOps ? {
    prospects: branchOps.prospects.length,
    dirty: branchOps.rooms.filter((r) => r.cleanliness < 55).length,
    arrears: branchOps.tenants.filter((tn) => tn.arrears > 0).length,
  } : undefined;
  const branchActivity: PondokActivityKind | null = (() => {
    const ad = branchOps?.activityDay;
    if (!ad) return null;
    let best: PondokActivityKind | null = null;
    let bestDay = -999;
    for (const k of ['selamatan', 'ngangkring', 'kerja_bakti'] as const) {
      const d = ad[k];
      if (typeof d === 'number' && g.clock.elapsedDays - d <= 3 && d >= bestDay) {
        bestDay = d;
        best = k;
      }
    }
    return best;
  })();
  const yogyaSeason = isYogya ? seasonOf('yogyakarta', g.clock.date.m) : null;
  const SEASON_BADGE: Record<string, { icon: string; label: string }> = {
    maba: { icon: '🌸', label: 'Musim Maba (+30%)' },
    genap: { icon: '📚', label: 'Semester Genap (+15%)' },
    ujian: { icon: '📝', label: 'Musim Ujian' },
    kuliah: { icon: '🎓', label: 'Masa Kuliah' },
    libur_panjang: { icon: '🏖️', label: 'Libur Wisata' },
    libur_akhir: { icon: '🎆', label: 'Libur Akhir Tahun' },
  };
  env.current = { flood: weather.flood, rain: weather.rain };
  const raining = weather.rain > 0.05;
  const svgW = size.w + PAD * 2;
  const svgH = size.h + PAD * 2;
  const vbX = cam.x - (size.w / 2 + PAD) / cam.zoom;
  const vbY = cam.y - (size.h / 2 + PAD) / cam.zoom;
  const vbW = svgW / cam.zoom;
  const vbH = svgH / cam.zoom;
  // Lapisan cahaya seukuran layar (bukan seukuran peta): hanya menggambar lampu yang tampak dan diperbarui saat kamera berhenti.
  const glowView = { x: cam.x - size.w / 2 / cam.zoom, y: cam.y - size.h / 2 / cam.zoom, w: size.w / cam.zoom, h: size.h / cam.zoom };
  const labels = useMemo(
    () => (branchMode ? branchWorldLabels(g, cityId, branchTitle, !!branch) : worldLabels(g, unlockedNorth)),
    [branchMode, cityId, !!branch, g.clock.elapsedDays, ownKey, unlockedNorth, g.prospects.length, g.events.pending.length, markerCounts.overdue, g.properties[0]?.name, hasParkir, moment?.id],
  );
  const wide = size.w >= 900 && size.h >= 540;
  const drawer = wide && hasSheet ? Math.min(460, size.w * 0.42) + 16 : 0;
  const inset = wide ? { top: 150, bottom: 100, left: 96, right: 96 + drawer } : { top: 182, bottom: 92, left: 72, right: 72 };

  // Kamera meluncur ke lahan/bangunan yang sedang dibahas di panel (digeser agar tidak tertutup panel).
  useEffect(() => {
    if (!focus) return;
    const target = focusPoint(focus, fp);
    if (!target) return;
    const zoom = Math.max(camRef.current.zoom, 1.1);
    glideTo({ x: target.sx + (drawer > 0 ? drawer / 2 / zoom : 0), y: target.sy, zoom });
    return stopGlide;
  }, [focus, drawer > 0]);

  const skyTop = tintSky(sky.top, weather.rain);
  const skyBot = tintSky(sky.bot, weather.rain);
  const isBandung = branchMode && cityId === 'bandung';
  const bgMid = isYogya ? (night > 0.45 ? '#354f3d' : '#85b368') : isBandung ? (night > 0.45 ? '#2f4a3a' : '#7db37f') : cityTheme.water;
  const bgBot = isYogya ? (night > 0.45 ? '#263a2e' : '#658f50') : isBandung ? (night > 0.45 ? '#233a2c' : '#5e9a62') : cityTheme.seaBot;
  const rainDrops = Math.round(14 + 44 * weather.rain);
  const shadowAlpha = sun.alpha * (1 - weather.rain * 0.7);

  return (
    <div
      class={`world ${weather.blackout ? 'blackout' : ''}`}
      ref={box}
      style={{
        background: `linear-gradient(180deg, ${skyTop} 0%, ${skyBot} 38%, ${bgMid} 46%, ${bgBot} 100%)`,
        '--night': night.toFixed(2),
        '--shx': sun.dx.toFixed(1),
        '--shy': sun.dy.toFixed(1),
        '--shs': sun.scale.toFixed(2),
        '--sha': shadowAlpha.toFixed(3),
      } as never}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onPointerLeave={onUp}
    >
      <Clouds night={night} />
      <Birds night={night} rain={weather.rain} />
      <svg
        ref={svgRef}
        class="world-svg"
        width={svgW}
        height={svgH}
        viewBox={`${vbX.toFixed(2)} ${vbY.toFixed(2)} ${vbW.toFixed(2)} ${vbH.toFixed(2)}`}
        style={{ left: `${-PAD}px`, top: `${-PAD}px` }}
        role="img"
        aria-label={t('world.aria')}
      >
        <defs>{layers.defs}</defs>
        <g>
          {isYogya ? (
            <YogyaBackdrop wx0={WX0} ww={WW} wh={WH} hour={hour} night={night} />
          ) : (
            <rect x={WX0 - 600} y={-150} width={WW + 1200} height={WH + 1200} fill={isBandung ? (night > 0.45 ? '#2f4a3a' : '#7db37f') : cityTheme.water} />
          )}
          {ground}
          {cloudShadows}
          {weather.rain > 0.08 && <WetRoads rain={Math.min(1, weather.rain)} />}
          {feat.flood && weather.flood && <FloodWater />}
          {heroRing}
          {parkingLot}
          {vehicles}
          {cfdActive && <CfdOverlay />}
          {nightMarketActive && <NightMarketOverlay />}
          {isYogya && <YogyaNatureOverlay hour={hour} embungOwned={ownedLandmarks.has('embung')} />}
          {isYogya && <YogyaStreetDecor />}
          {sunmorActive && <SunmorOverlay />}
          {sekatenActive && <SekatenOverlay />}
          {wisudaActive && <WisudaOverlay />}
          {isYogya && isAbuActive(g.world?.abuUntilDay, g.clock.elapsedDays) && <AbuOverlay />}
          {jktFestival && <JakartaFestivalOverlay kind={jktFestival} />}
          {!branchMode && g.world?.landmarks?.taman && <TamanWarga />}
          {!branchMode && g.world?.landmarks?.futsal && <FutsalWarga />}
          {feat.mrt && mrtViaduct}
          {feat.mrt && mrtTrain}
          {layers.behind}
          {parkingSign}
          {branchMode ? (
            <BranchBuilding
              fp={fp}
              owned={!!branch}
              level={branch?.level ?? 0}
              income={branch?.lastIncome ?? 0}
              manager={!!branch?.manager}
              openCost={branchCost(g, cityId)}
              title={branchTitle}
              cityId={cityId}
              hour={hour}
              {...(branchOps ? { occ: { occupied: branchOps.tenants.length, total: branchOps.rooms.length }, rooms: branchOps.rooms } : {})}
              {...(branchAlerts ? { alerts: branchAlerts } : {})}
              {...(branchActivity ? { activity: branchActivity } : {})}
            />
          ) : (
            <KostBuilding g={g} hour={hour} night={night} zoom={kostZoom} onRoom={onRoom} onEnter={onEnter} festive={weather.festive} blackout={weather.blackout} counts={markerCounts} onMarker={onMarker} />
          )}
          {layers.front}
          {utilityWires}
          {weather.festive.includes('agustusan') && <StreetBunting />}
          {moment && onMoment && <CityMomentPin x={moment.x} y={moment.y} icon={moment.icon} label={moment.title} onTap={onMoment} />}
        </g>
      </svg>
      <div class="grade" style={{ background: `rgba(${grade.color},${grade.alpha.toFixed(3)})` }} />
      <div class="rain-tint" style={{ opacity: weather.rain * 0.34 }} />
      {weather.fog > 0.02 && <div class="fog" style={{ opacity: weather.fog }} />}
      <div class="night" style={{ opacity: sky.dark * 0.7 }} />
      {weather.storm && <div class="lightning" />}
      <MapLabels labels={labels} cam={cam} size={size} inset={inset} onAction={(a) => onMarker?.(a as never)} />
      {dark && (
        <svg class="glow-layer world-glow" width={size.w} height={size.h} viewBox={`${glowView.x} ${glowView.y} ${glowView.w} ${glowView.h}`} aria-hidden="true">
          <defs>
            <radialGradient id="lampGlow"><stop offset="0" stop-color="#ffe9a0" stop-opacity="0.85" /><stop offset="1" stop-color="#ffe9a0" stop-opacity="0" /></radialGradient>
          </defs>
          <g opacity={Math.min(1, night * 1.2)}>
            <LampGlows opacity={1} view={glowView} />
            {!branchMode && <KostGlow g={g} hour={hour} />}
          </g>
        </svg>
      )}
      {raining && (
        <svg class="glow-layer rain-layer" width={size.w} height={size.h} aria-hidden="true">
          <g opacity={0.2 + weather.rain * 0.3}>
            {Array.from({ length: rainDrops }, (_, i) => {
              const rx = ((i * 79 + 17) % Math.max(100, size.w));
              const ry = ((i * 61 + 13) % Math.max(100, size.h));
              return (
                <line
                  key={i}
                  class="rain-drop"
                  x1={rx}
                  y1={ry}
                  x2={rx - 7}
                  y2={ry + 18}
                  stroke="#dbeeff"
                  stroke-width={1.1}
                  stroke-linecap="round"
                  style={{ animationDelay: `${-(i % 7) * 0.14}s` }}
                />
              );
            })}
          </g>
        </svg>
      )}
      <div class="map-nav" onPointerDown={(e) => e.stopPropagation()}>
        {showMini && (() => {
          const cur = unproject(cam.x, cam.y);
          const ownedLots = new Set(g.holdings.map((h) => h.lotId));
          const jumpTile = (tx: number, ty: number, z = Math.max(camRef.current.zoom, 0.95)) => {
            const pt = project(tx, ty, 16);
            glideTo({ x: pt.sx, y: pt.sy, zoom: z });
          };
          return (
            <div class="minimap" role="region" aria-label="Peta mini">
              {branchMode ? (
                <svg
                  viewBox={`0 0 ${WORLD_W} ${WORLD_H}`}
                  width={152}
                  height={Math.round((152 * WORLD_H) / WORLD_W)}
                  onClick={(e) => {
                    const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
                    jumpTile(((e.clientX - r.left) / r.width) * WORLD_W, ((e.clientY - r.top) / r.height) * WORLD_H);
                  }}
                >
                  {buildGrid().flatMap((row, y) => row.map((c, x) => (
                    <rect key={`${x}_${y}`} x={x} y={y} width={1.02} height={1.02} fill={MINI_COLORS[c] ?? '#93cb72'} />
                  )))}
                  {isYogya && (
                    <>
                      {/* Jembatan Selokan Mataram & proyek Embung Wisata */}
                      <rect x={22} y={24} width={2} height={4} fill="#d6c4a4" />
                      <rect x={45} y={27} width={2} height={4} fill="#d6c4a4" />
                      <rect x={12} y={3} width={2.4} height={2.4} fill={ownedLandmarks.has('embung') ? '#38bdf8' : '#a78bfa'} stroke="#fff" stroke-width={0.35} />
                      {/* Ikon Monjali, Bundaran UGM, Sentra Angkringan */}
                      <circle cx={46.5} cy={3.5} r={1.4} fill="#f8fafc" stroke="#94a3b8" stroke-width={0.4} />
                      <circle cx={18} cy={15} r={1.25} fill="#38bdf8" stroke="#fff" stroke-width={0.35} />
                      <circle cx={40.5} cy={23} r={1.3} fill="#f59e0b" stroke="#fff" stroke-width={0.35} />
                      {sunmorActive && <rect x={3} y={19} width={16} height={2} fill="#f59e0b" opacity={0.85} />}
                      {sekatenActive && <circle cx={27.5} cy={36.5} r={1.8} fill="#ef4444" stroke="#fde047" stroke-width={0.5} />}
                    </>
                  )}
                  {LOTS.map((l) => <rect key={l.id} x={l.x} y={l.y} width={l.w} height={l.d} fill={ownedLots.has(l.id) ? '#2a9d8f' : '#c99b63'} />)}
                  {BUILDINGS.filter((b) => b.type === 'rival').map((b) => <rect key={b.id} x={b.x} y={b.y} width={b.w} height={b.d} fill="#e76f51" />)}
                  {moment && <circle cx={moment.x} cy={moment.y} r={1.8} fill="#fde047" stroke="#b45309" stroke-width={0.6} />}
                  <rect x={fp.x} y={fp.y} width={fp.w} height={fp.d} fill="#f4c95d" stroke="#1f7a70" stroke-width={0.8} />
                  <circle cx={Math.max(1, Math.min(WORLD_W - 1, cur.x))} cy={Math.max(1, Math.min(WORLD_H - 1, cur.y))} r={2.2} fill="none" stroke="#ffffff" stroke-width={0.9} />
                  <circle cx={Math.max(1, Math.min(WORLD_W - 1, cur.x))} cy={Math.max(1, Math.min(WORLD_H - 1, cur.y))} r={1} fill="#ffffff" />
                </svg>
              ) : (
              <svg
                  viewBox={`0 0 ${WORLD_W} ${WORLD_H}`}
                  width={152}
                  height={Math.round((152 * WORLD_H) / WORLD_W)}
                  onClick={(e) => {
                    const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
                    const tx = ((e.clientX - r.left) / r.width) * WORLD_W;
                    const ty = ((e.clientY - r.top) / r.height) * WORLD_H;
                    jumpTile(tx, ty);
                  }}
                >
                  <rect x={0} y={0} width={WORLD_W} height={WORLD_H} fill="#93cb72" />
                  <rect x={23} y={0} width={31} height={26} fill="#cfc9be" />
                  <rect x={0} y={0} width={19} height={4} fill={unlockedNorth ? '#bde0a8' : '#5f6872'} />
                  {/* taman */}
                  <rect x={23} y={9} width={6} height={3} fill="#6eb558" />
                  <rect x={45} y={10} width={4} height={3} fill="#6eb558" />
                  <rect x={23} y={32} width={10} height={2} fill="#6eb558" />
                  <rect x={23} y={37} width={11} height={3} fill="#6eb558" />
                  {/* kanal & jalan utama */}
                  <rect x={0} y={27} width={WORLD_W} height={3} fill="#4d8f86" />
                  <rect x={0} y={5} width={WORLD_W} height={1} fill="#4b4f58" />
                  <rect x={0} y={14} width={WORLD_W} height={3} fill="#4b4f58" />
                  <rect x={0} y={15} width={WORLD_W} height={1} fill="#9a4e47" />
                  <rect x={0} y={24} width={WORLD_W} height={1} fill="#4b4f58" />
                  <rect x={0} y={35} width={WORLD_W} height={1} fill="#4b4f58" />
                  <rect x={20} y={0} width={2} height={WORLD_H} fill="#4b4f58" />
                  <rect x={30} y={0} width={1} height={26} fill="#4b4f58" />
                  <rect x={42} y={0} width={2} height={WORLD_H} fill="#4b4f58" />
                  {/* jembatan & proyek landmark */}
                  <rect x={20} y={26} width={2} height={5} fill={ownedLandmarks.has('jembatan') ? '#38bdf8' : '#d6c4a4'} />
                  <rect x={42} y={26} width={2} height={5} fill="#d6c4a4" />
                  <rect x={23} y={21} width={3} height={2} fill={ownedLandmarks.has('bioskop') ? '#38bdf8' : '#a78bfa'} />
                  {/* Infinity Link Bridge Tebet Eco Park & Bundaran Tugu */}
                  <rect x={28} y={33} width={1.4} height={5} fill="#e86f34" />
                  <circle cx={26} cy={11} r={1.3} fill="#38bdf8" stroke="#fff" stroke-width={0.4} />
                  {/* kavling & saingan */}
                  {LOTS.filter((l) => !l.requiresNorth || unlockedNorth).map((l) => (
                    <rect key={l.id} x={l.x} y={l.y} width={l.w} height={l.d} fill={ownedLots.has(l.id) ? '#2a9d8f' : '#c99b63'} />
                  ))}
                  {BUILDINGS.filter((b) => b.type === 'rival').map((b) => (
                    <rect key={b.id} x={b.x} y={b.y} width={b.w} height={b.d} fill="#e76f51" />
                  ))}
                  {/* momen acak kota */}
                  {moment && <circle cx={moment.x} cy={moment.y} r={1.8} fill="#fde047" stroke="#b45309" stroke-width={0.6} />}
                  {/* kost pemain */}
                  <rect x={fp.x} y={fp.y} width={fp.w} height={fp.d} fill="#f4c95d" stroke="#1f7a70" stroke-width={0.8} />
                  {/* posisi kamera saat ini */}
                  <circle cx={Math.max(1, Math.min(WORLD_W - 1, cur.x))} cy={Math.max(1, Math.min(WORLD_H - 1, cur.y))} r={2.2} fill="none" stroke="#ffffff" stroke-width={0.9} />
                  <circle cx={Math.max(1, Math.min(WORLD_W - 1, cur.x))} cy={Math.max(1, Math.min(WORLD_H - 1, cur.y))} r={1} fill="#ffffff" />
                </svg>
              )}
              <div class="minimap-legend" aria-hidden="true">
                <span><i style={{ background: '#f4c95d' }} />Kost</span>
                <span><i style={{ background: '#2a9d8f' }} />Milik</span>
                <span><i style={{ background: '#c99b63' }} />Kavling</span>
                <span><i style={{ background: '#e76f51' }} />Saingan</span>
                <span><i style={{ background: '#38bdf8' }} />Proyek</span>
              </div>
              <small>Ketuk peta untuk berpindah</small>
            </div>
          );
        })()}
        <div class="district-jumps">
          <button type="button" onClick={() => glideTo(home)}>{branchMode ? '🏢' : '🏠'} <span>{branchMode ? 'Cabang' : 'Kost'}</span></button>
          {branchMode ? (activeWorld().jumps ?? []).map((j) => (
            <button key={j.label} type="button" onClick={() => { const p = project(j.x, j.y, 20); glideTo({ x: p.sx, y: p.sy, zoom: 0.95 }); }}>{j.icon} <span>{j.label}</span></button>
          )) : (
            <>
              <button type="button" onClick={() => { const p = project(9, 2, 24); glideTo({ x: p.sx, y: p.sy, zoom: 0.95 }); }}>{unlockedNorth ? '✨' : '🔒'} <span>Utara</span></button>
              <button type="button" onClick={() => { const p = project(47, 15, 24); glideTo({ x: p.sx, y: p.sy, zoom: 0.92 }); }}>🏙️ <span>{cityTheme.jumps.east}</span></button>
              <button type="button" onClick={() => { const p = project(26, 35, 16); glideTo({ x: p.sx, y: p.sy, zoom: 0.92 }); }}>🌳 <span>{cityTheme.jumps.south}</span></button>
            </>
          )}
          {cfdActive && (
            <button type="button" class="event-jump" title="Lihat Car Free Day Jl. Sudirman" onClick={() => { const p = project(17, 15.5, 12); glideTo({ x: p.sx, y: p.sy, zoom: 1.05 }); }}>
              🏃 <span>CFD</span>
            </button>
          )}
          {nightMarketActive && (
            <button type="button" class="event-jump" title="Lihat Pasar Malam Gang Mawar" onClick={() => { const p = project(2, 21, 12); glideTo({ x: p.sx, y: p.sy, zoom: 1.25 }); }}>
              🎡 <span>Pasar Malam</span>
            </button>
          )}
          {sunmorActive && (
            <button type="button" class="event-jump" title="Lihat Sunmor UGM (Minggu Pagi)" onClick={() => { const p = project(11, 19.5, 12); glideTo({ x: p.sx, y: p.sy, zoom: 1.1 }); }}>
              ☀️ <span>Sunmor</span>
            </button>
          )}
          {sekatenActive && (
            <button type="button" class="event-jump" title="Lihat Malam Sekaten & Lampion Angkringan" onClick={() => { const p = project(27.5, 36.5, 12); glideTo({ x: p.sx, y: p.sy, zoom: 1.15 }); }}>
              🏮 <span>Sekaten</span>
            </button>
          )}
          {wisudaActive && (
            <button type="button" class="event-jump" title="Lihat Wisuda UGM di depan Rektorat" onClick={() => { const p = project(12.7, 13.5, 16); glideTo({ x: p.sx, y: p.sy, zoom: 1.15 }); }}>
              🎓 <span>Wisuda</span>
            </button>
          )}
          {yogyaSeason && SEASON_BADGE[yogyaSeason.id] && (
            <button type="button" title="Musim ekonomi Yogyakarta saat ini — ketuk untuk kelola Pondok" onClick={() => onBranch?.()}>
              {SEASON_BADGE[yogyaSeason.id]!.icon} <span>{SEASON_BADGE[yogyaSeason.id]!.label}</span>
            </button>
          )}
          {moment && onMoment && (
            <button
              type="button"
              class="moment-jump"
              title={`Lihat momen kota: ${moment.title}`}
              onClick={() => {
                const p = project(moment.x, moment.y, 18);
                glideTo({ x: p.sx, y: p.sy, zoom: 1.2 });
                onMoment();
              }}
            >
              {moment.icon} <span>Momen!</span>
            </button>
          )}
          {promoIds.length > 0 && (() => {
            const rvB = BUILDINGS.find((b) => b.id === promoIds[0]);
            if (!rvB) return null;
            return (
              <button
                type="button"
                class="promo-jump"
                title="Lihat saingan yang sedang promo"
                onClick={() => {
                  const p = project(rvB.x + rvB.w / 2, rvB.y + rvB.d / 2, rvB.h / 2);
                  glideTo({ x: p.sx, y: p.sy, zoom: 1.25 });
                  onBuilding(rvB);
                }}
              >
                🔥 <span>Promo!</span>
              </button>
            );
          })()}
          <button type="button" class={showMini ? 'on' : ''} aria-label="Buka peta mini" onClick={() => setShowMini((v) => !v)}>🗺️</button>
        </div>
      </div>
      <div class="zoomctl">
        <button aria-label={t('world.zoom_in')} onClick={() => update(zoomAt(camRef.current, 1.3, size.w / 2, size.h / 2, size.w, size.h))}>＋</button>
        <button aria-label={t('world.zoom_out')} onClick={() => update(zoomAt(camRef.current, 1 / 1.3, size.w / 2, size.h / 2, size.w, size.h))}>－</button>
        <button aria-label={t('world.center')} onClick={() => glideTo(home)}>⌖</button>
      </div>
    </div>
  );
}

/** Titik layar yang dituju kamera untuk lembar tertentu (lahan, bangunan, parkir, kost). */
export function focusPoint(focus: string, fp: { x: number; y: number; w: number; d: number }): { sx: number; sy: number } | null {
  if (focus.startsWith('lot:')) {
    const l = LOTS.find((x) => x.id === focus.slice(4));
    return l ? { ...project(l.x + l.w / 2, l.y + l.d / 2, 8) } : null;
  }
  if (focus.startsWith('obj:')) {
    const b = BUILDINGS.find((x) => x.id === focus.slice(4));
    return b ? { ...project(b.x + b.w / 2, b.y + b.d / 2, b.h / 2) } : null;
  }
  if (focus === 'parking') return { ...project(PARKING.x + PARKING.w / 2, PARKING.y + PARKING.d / 2, 4) };
  if (focus.startsWith('room:') || focus.startsWith('toko:')) return { ...project(fp.x + fp.w / 2, fp.y + fp.d / 2, 30) };
  return null;
}
