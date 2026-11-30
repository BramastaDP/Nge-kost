import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { t } from '../../i18n';
import { flagActive } from '../../engine/events/conditions';
import { boxFaces, project } from '../../engine/iso';
import type { GameState } from '../../engine/types';
import type { WorldBuilding } from '../../data/world';
import { skyAt } from '../scene/palette';
import { LOTS, BUILDINGS, PARKING, TRAFFIC, WORLD_H, WORLD_W, type VehicleKind } from '../../data/world';
import { compareDate } from '../../engine/calendar';
import { FloodWater, StreetBunting, type Marker } from './seasonal';
import { HeroRing, ParkingLot } from './progressDeco';
import { gradeAt, sunAt, tintSky, weatherAt } from './weather';
import { clampCamera, panBy, zoomAt, type Bounds, type Camera } from './camera';
import { hasCommon } from '../../systems/facilities';
import { Ground, LampGlows, ParkingSign, UtilityWires, interaction, ownership, standingItems } from './draw';
import { MapLabels, worldLabels } from './labels';
import { KostBuilding, KostGlow, kostFootprint } from './KostBuilding';
import { Birds, Clouds, CloudShadows } from './life';
import { tickWalkers } from './walkers';

/** Batas geser kamera mengikuti ukuran dunia (piksel isometrik). */
const BOUNDS: Bounds = { minX: -WORLD_H * 32 + 144, maxX: WORLD_W * 32 - 136, minY: 40, maxY: ((WORLD_W + WORLD_H) * 16) - 160 };

function Vehicle({ sx, sy, dx, dy, w, d, color, kind, dur, delay, reverse, lit }: { sx: number; sy: number; dx: number; dy: number; w: number; d: number; color: string; kind: VehicleKind; dur: number; delay: number; reverse?: boolean; lit?: boolean }) {
  const horiz = w > d;
  // Tinggi disesuaikan dengan skala orang (±9 px): mobil ±1,5 m, bus dan angkot lebih tinggi.
  const h = kind === 'bus' ? 8 : kind === 'angkot' ? 6.6 : kind === 'bajaj' ? 5.2 : kind === 'motor' ? 3.6 : 4.3;
  const ch = kind === 'bus' ? 4 : kind === 'angkot' ? 3.6 : kind === 'bajaj' ? 3 : 3.1;
  const f = boxFaces(-w / 2, -d / 2, w, d, h, 1.5);
  const cabin = kind === 'angkot' || kind === 'bus'
    ? boxFaces(-w * 0.42, -d * 0.42, w * 0.84, d * 0.84, ch, h + 1.5)
    : boxFaces(-w * 0.25, -d * 0.34, w * 0.5, d * 0.68, ch, h + 1.5);
  const wPos = horiz ? [-w * 0.28, w * 0.28] : [-d * 0.28, d * 0.28];
  const beamSign = reverse ? -1 : 1;
  const beamP = horiz
    ? `${beamSign * 10},${beamSign * 5} ${beamSign * 30},${beamSign * 11} ${beamSign * 26},${beamSign * 19} ${beamSign * 8},${beamSign * 9}`
    : `${-beamSign * 10},${beamSign * 5} ${-beamSign * 30},${beamSign * 11} ${-beamSign * 26},${beamSign * 19} ${-beamSign * 8},${beamSign * 9}`;
  return (
    <g transform={`translate(${sx},${sy})`} pointer-events="none">
      <g class="veh" style={`--dx:${dx}px;--dy:${dy}px;animation-duration:${dur}s;animation-delay:${delay}s;animation-direction:${reverse ? 'reverse' : 'normal'}`}>
        {/* bayangan di aspal */}
        <ellipse cx={0} cy={1.5} rx={kind === 'motor' ? 6 : 11} ry={kind === 'motor' ? 3 : 5.5} fill="#0000002e" />
        {lit && <polygon points={beamP} fill="#ffe9a0" opacity={0.28} />}
        {kind === 'motor' ? (
          <>
            <polygon points={f.left} fill={color} />
            <polygon points={f.right} fill={color} opacity={0.82} />
            <polygon points={f.top} fill="#3a4350" />
            <circle cx={0} cy={-7} r={2.3} fill="#2a9d8f" />
            <rect x={-1.5} y={-5.2} width={3} height={3} rx={0.8} fill="#3b9585" />
          </>
        ) : (
          <>
            <polygon points={f.left} fill={color} />
            <polygon points={f.right} fill={color} opacity={0.8} />
            <polygon points={f.top} fill="#ffffff48" stroke="#0002" stroke-width={0.5} />
            {/* roda & velg */}
            {wPos.map((wp, idx) => {
              const p = horiz ? project(wp, d * 0.52, 0.8) : project(w * 0.52, wp, 0.8);
              return (
                <g key={idx}>
                  <circle cx={p.sx} cy={p.sy} r={2.2} fill="#1f2329" />
                  <circle cx={p.sx} cy={p.sy} r={0.9} fill="#cfd8df" />
                </g>
              );
            })}
            {/* kabin kaca & strip angkot */}
            <polygon points={cabin.left} fill="#a8d5ea" opacity={0.95} />
            <polygon points={cabin.right} fill="#84b8d1" opacity={0.95} />
            <polygon points={cabin.top} fill={kind === 'angkot' || kind === 'bus' ? '#fffaf0' : kind === 'bajaj' ? '#2b2f36' : color} stroke="#0002" stroke-width={0.4} />
            {kind === 'angkot' && <circle cx={0} cy={-h - ch * 0.3} r={1.1} fill="#e76f51" />}
            {kind === 'bus' && <polygon points={f.left} fill="none" stroke="#ffffff" stroke-width={2.2} opacity={0.85} />}
            {lit && <circle cx={horiz ? beamSign * 6.5 : -beamSign * 6.5} cy={beamSign * 2} r={2} fill="#ffe9a0" opacity={0.95} />}
          </>
        )}
      </g>
    </g>
  );
}

const SIZE: Record<VehicleKind, [number, number]> = {
  sedan: [0.82, 0.38], mpv: [0.86, 0.4], angkot: [0.92, 0.42], motor: [0.42, 0.18], bajaj: [0.6, 0.36], bus: [1.5, 0.46],
};

function Vehicles({ lit }: { lit: boolean }) {
  return (
    <g>
      {TRAFFIC.map((r) => {
        const len = r.to - r.from;
        const start = r.axis === 'x' ? project(r.from, r.lane) : project(r.lane, r.from);
        const dx = r.axis === 'x' ? len * 32 : -len * 32;
        const dy = len * 16;
        const [long, short] = SIZE[r.kind];
        return (
          <Vehicle
            key={r.id} sx={start.sx} sy={start.sy} dx={dx} dy={dy}
            w={r.axis === 'x' ? long : short} d={r.axis === 'x' ? short : long}
            color={r.color} kind={r.kind} dur={r.dur} delay={r.delay} reverse={r.reverse} lit={lit}
          />
        );
      })}
    </g>
  );
}

let savedCam: Camera | null = null;

interface Props {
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
}

export function WorldMap({ g, hour, hasSheet = false, focus = null, onMarker, onEnter, onRoom, onBuilding, onLot, onParking }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 390, h: 800 });
  const fp = kostFootprint(g);
  const home = useMemo(() => {
    // Hanya untuk pemeriksaan tampilan (npm run dev): ?at=x,y memusatkan kamera ke petak tertentu.
    const at = import.meta.env.DEV ? new URLSearchParams(window.location.search).get('at')?.split(',').map(Number) : undefined;
    const p = at && at.length === 2 && at.every(Number.isFinite) ? project(at[0]!, at[1]!, 20) : project(fp.x + fp.w / 2, fp.y + fp.d / 2, 40);
    const dev = import.meta.env.DEV ? Number(new URLSearchParams(window.location.search).get('zoom')) : 0;
    // Layar lebar menampilkan peta lebih besar: perbesar sedikit supaya kost tidak tampak kecil.
    const wide = window.innerWidth >= 900 ? Math.min(1.35, Math.max(1, window.innerHeight / 760)) : 1;
    return { x: p.sx, y: p.sy, zoom: dev > 0 ? dev : wide };
  }, [fp.x, fp.y, fp.w, fp.d]);
  const [cam, setCam] = useState<Camera>(() => savedCam ?? home);
  const camRef = useRef(cam);
  camRef.current = cam;
  const update = (c: Camera): void => {
    const n = clampCamera(c, BOUNDS);
    savedCam = n;
    camRef.current = n;
    setCam(n);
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
      update({ x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, zoom: from.zoom + (to.zoom - from.zoom) * e });
      glide.current = k < 1 ? requestAnimationFrame(step) : null;
    };
    glide.current = requestAnimationFrame(step);
  };

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setSize({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);

  interaction.onBuilding = onBuilding;
  interaction.onLot = onLot;
  interaction.onParking = onParking;

  // Geser (1 jari / mouse) dan cubit (2 jari).
  const ptrs = useRef(new Map<number, { x: number; y: number }>());
  const start = useRef({ x: 0, y: 0, dist: 0 });
  const onDown = (e: PointerEvent): void => {
    stopGlide();
    ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    start.current = { x: e.clientX, y: e.clientY, dist: 0 };
    interaction.moved = false;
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
  };
  const onWheel = (e: WheelEvent): void => {
    e.preventDefault();
    stopGlide();
    const rect = box.current!.getBoundingClientRect();
    update(zoomAt(camRef.current, Math.exp(-e.deltaY * 0.0015), e.clientX - rect.left, e.clientY - rect.top, size.w, size.h));
  };
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  });

  // Gerakkan pejalan kaki (posisi dan urutan kedalaman dihitung per frame, tanpa render ulang).
  useEffect(() => {
    let raf = 0;
    const loop = (now: number): void => { tickWalkers(now); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  // Lahan milik pemain ikut menentukan gambar; kunci ini memicu gambar ulang saat beli, bangun, atau jual.
  const ownKey = g.holdings.map((h) => `${h.lotId}:${h.building ?? ''}`).join(',');
  ownership.byLot = Object.fromEntries(g.holdings.map((h) => [h.lotId, h.building]));
  const unlockedNorth = !!g.world?.unlockedNorth;
  const zoomBucket = cam.zoom >= 0.95 ? 1 : 0;
  const rainingNow = weatherAt(g.clock.date, hour, { banjir: flagActive(g, 'banjir'), mati_listrik: flagActive(g, 'mati_listrik') }).rain > 0.05;
  const layers = useMemo(() => standingItems(fp, zoomBucket ? 1 : 0.8, unlockedNorth, rainingNow), [fp.x, fp.y, fp.w, fp.d, ownKey, zoomBucket, unlockedNorth, rainingNow]);
  const ground = useMemo(() => <Ground unlockedNorth={unlockedNorth} />, [unlockedNorth]);
  const sky = skyAt(hour);
  const night = sky.dark / 0.5;
  const weather = weatherAt(g.clock.date, hour, { banjir: flagActive(g, 'banjir'), mati_listrik: flagActive(g, 'mati_listrik') });
  const sun = sunAt(hour);
  const grade = gradeAt(hour);
  const dark = night > 0.04 && !weather.blackout;
  const markerCounts = {
    events: g.events.pending.length,
    prospects: g.prospects.length,
    overdue: g.invoices.filter((i) => i.status === 'open' && compareDate(i.due, g.clock.date) < 0).length,
  };
  const vehicles = useMemo(() => <Vehicles lit={night > 0.15} />, [night > 0.15]);
  const raining = weather.rain > 0.05;
  const tx = size.w / 2 - cam.x * cam.zoom;
  const ty = size.h / 2 - cam.y * cam.zoom;
  const labels = worldLabels(g, unlockedNorth);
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
  const rainDrops = Math.round(14 + 44 * weather.rain);
  const shadowAlpha = sun.alpha * (1 - weather.rain * 0.7);

  return (
    <div
      class={`world ${weather.blackout ? 'blackout' : ''}`}
      ref={box}
      style={{
        background: `linear-gradient(180deg, ${skyTop} 0%, ${skyBot} 100%)`,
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
      <svg width={size.w} height={size.h} role="img" aria-label={t('world.aria')}>
        <g transform={`translate(${tx},${ty}) scale(${cam.zoom})`}>
          {ground}
          {weather.flood && <FloodWater />}
          <CloudShadows />
          <HeroRing fp={fp} />
          <ParkingLot g={g} />
          {vehicles}
          {layers.behind}
          <ParkingSign label={hasCommon(g, 'parkir') ? t('world.parking_built') : t('world.parking')} hint={hasCommon(g, 'parkir') ? t('world.parking_built_hint') : t('world.parking_hint')} />
          <KostBuilding g={g} hour={hour} night={night} zoom={cam.zoom} onRoom={onRoom} onEnter={onEnter} festive={weather.festive} blackout={weather.blackout} counts={markerCounts} onMarker={onMarker} />
          {layers.front}
          <UtilityWires />
          {weather.festive.includes('agustusan') && <StreetBunting />}
        </g>
      </svg>
      <Birds night={night} rain={weather.rain} />
      <div class="grade" style={{ background: `rgba(${grade.color},${grade.alpha.toFixed(3)})` }} />
      <div class="rain-tint" style={{ opacity: weather.rain * 0.34 }} />
      {weather.fog > 0.02 && <div class="fog" style={{ opacity: weather.fog }} />}
      <div class="night" style={{ opacity: sky.dark * 0.7 }} />
      {weather.storm && <div class="lightning" />}
      <MapLabels labels={labels} cam={cam} size={size} inset={inset} />
      {dark && (
        <svg class="glow-layer" width={size.w} height={size.h} aria-hidden="true">
          <defs>
            <radialGradient id="lampGlow"><stop offset="0" stop-color="#ffe9a0" stop-opacity="0.85" /><stop offset="1" stop-color="#ffe9a0" stop-opacity="0" /></radialGradient>
          </defs>
          <g transform={`translate(${tx},${ty}) scale(${cam.zoom})`} opacity={Math.min(1, night * 1.2)}>
            <LampGlows opacity={1} />
            <KostGlow g={g} hour={hour} />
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
      <div class="zoomctl">
        <button aria-label={t('world.zoom_in')} onClick={() => update(zoomAt(cam, 1.3, size.w / 2, size.h / 2, size.w, size.h))}>＋</button>
        <button aria-label={t('world.zoom_out')} onClick={() => update(zoomAt(cam, 1 / 1.3, size.w / 2, size.h / 2, size.w, size.h))}>－</button>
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
