import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { t } from '../../i18n';
import { flagActive } from '../../engine/events/conditions';
import { boxFaces, project } from '../../engine/iso';
import type { GameState } from '../../engine/types';
import { seasonsOn } from '../../data/calendar';
import { LANDMARKS, type WorldBuilding } from '../../data/world';
import { skyAt } from '../scene/palette';
import { clampCamera, panBy, zoomAt, type Bounds, type Camera } from './camera';
import { hasCommon } from '../../systems/facilities';
import { Ground, LampGlows, ParkingSign, Pill, interaction, ownership, standingItems } from './draw';
import { KostBuilding, KostGlow, kostFootprint } from './KostBuilding';
import { Clouds, Walkers } from './life';

const BOUNDS: Bounds = { minX: -560, maxX: 760, minY: 40, maxY: 640 };

type VehKind = 'sedan' | 'mpv' | 'angkot' | 'motor';

function Vehicle({ sx, sy, dx, dy, w, d, color, kind, dur, delay, reverse, lit }: { sx: number; sy: number; dx: number; dy: number; w: number; d: number; color: string; kind: VehKind; dur: number; delay: number; reverse?: boolean; lit?: boolean }) {
  const horiz = w > d;
  const h = kind === 'angkot' ? 9.5 : kind === 'motor' ? 4.5 : 6.2;
  const ch = kind === 'angkot' ? 5.2 : 4.2;
  const f = boxFaces(-w / 2, -d / 2, w, d, h, 1.5);
  const cabin = kind === 'angkot'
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
            <polygon points={cabin.top} fill={kind === 'angkot' ? '#fffaf0' : color} stroke="#0002" stroke-width={0.4} />
            {kind === 'angkot' && <circle cx={0} cy={-h - ch * 0.3} r={1.1} fill="#e76f51" />}
            {lit && <circle cx={horiz ? beamSign * 6.5 : -beamSign * 6.5} cy={beamSign * 2} r={2} fill="#ffe9a0" opacity={0.95} />}
          </>
        )}
      </g>
    </g>
  );
}

function Vehicles({ lit }: { lit: boolean }) {
  const a = project(0, 10.4);
  const b = project(0, 10.7);
  const c = project(14.35, 0);
  const d = project(14.65, 0);
  const dxA = 28 * 32, dyA = 28 * 16;
  const dxB = -22 * 32, dyB = 22 * 16;
  return (
    <g>
      <Vehicle sx={a.sx} sy={a.sy} dx={dxA} dy={dyA} w={0.86} d={0.4} color="#e8794f" kind="mpv" dur={26} delay={0} lit={lit} />
      <Vehicle sx={b.sx} sy={b.sy} dx={dxA} dy={dyA} w={0.42} d={0.18} color="#266d5c" kind="motor" dur={20} delay={-9} reverse lit={lit} />
      <Vehicle sx={a.sx} sy={a.sy} dx={dxA} dy={dyA} w={0.92} d={0.42} color="#2a9d8f" kind="angkot" dur={34} delay={-15} lit={lit} />
      <Vehicle sx={c.sx} sy={c.sy} dx={dxB} dy={dyB} w={0.4} d={0.84} color="#d9534f" kind="sedan" dur={30} delay={-4} lit={lit} />
      <Vehicle sx={d.sx} sy={d.sy} dx={dxB} dy={dyB} w={0.18} d={0.42} color="#f6d36b" kind="motor" dur={22} delay={-12} reverse lit={lit} />
    </g>
  );
}

let savedCam: Camera | null = null;

interface Props {
  g: GameState;
  hour: number;
  onEnter: () => void;
  onRoom: (id: string) => void;
  onBuilding: (b: WorldBuilding) => void;
  onLot: (id: string) => void;
  onParking: () => void;
}

export function WorldMap({ g, hour, onEnter, onRoom, onBuilding, onLot, onParking }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 390, h: 800 });
  const fp = kostFootprint(g);
  const home = useMemo(() => {
    const p = project(fp.x + fp.w / 2, fp.y + fp.d / 2, 40);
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
    const rect = box.current!.getBoundingClientRect();
    update(zoomAt(camRef.current, Math.exp(-e.deltaY * 0.0015), e.clientX - rect.left, e.clientY - rect.top, size.w, size.h));
  };
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  });

  // Lahan milik pemain ikut menentukan gambar; kunci ini memicu gambar ulang saat beli, bangun, atau jual.
  const ownKey = g.holdings.map((h) => `${h.lotId}:${h.building ?? ''}`).join(',');
  ownership.byLot = Object.fromEntries(g.holdings.map((h) => [h.lotId, h.building]));
  const unlockedNorth = !!g.world?.unlockedNorth;
  const zoomBucket = cam.zoom >= 0.95 ? 1 : 0;
  const layers = useMemo(() => standingItems(fp, zoomBucket ? 1 : 0.8, unlockedNorth), [fp.x, fp.y, fp.w, fp.d, ownKey, zoomBucket, unlockedNorth]);
  const ground = useMemo(() => <Ground unlockedNorth={unlockedNorth} />, [unlockedNorth]);
  const sky = skyAt(hour);
  const night = sky.dark / 0.5;
  const vehicles = useMemo(() => <Vehicles lit={night > 0.15} />, [night > 0.15]);
  const raining = seasonsOn(g.clock.date).has('hujan') || flagActive(g, 'banjir');
  const walkers = useMemo(() => <Walkers raining={raining} />, [raining]);
  const tx = size.w / 2 - cam.x * cam.zoom;
  const ty = size.h / 2 - cam.y * cam.zoom;
  const lm = useMemo(
    () =>
      LANDMARKS.filter((l) => zoomBucket === 1 || l.tone !== 'dark').map((l) =>
        l.id === 'baru' && unlockedNorth
          ? <Pill key={l.id} x={l.x} y={l.y} z={l.z} text={t('world.north_open_pill')} tone="green" />
          : <Pill key={l.id} x={l.x} y={l.y} z={l.z} text={l.text} tone={l.tone} />,
      ),
    [zoomBucket, unlockedNorth],
  );

  return (
    <div
      class="world"
      ref={box}
      style={{ background: `linear-gradient(180deg, ${sky.top} 0%, ${sky.bot} 100%)`, '--night': night.toFixed(2) } as never}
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
          {vehicles}
          {layers.behind}
          <ParkingSign label={hasCommon(g, 'parkir') ? t('world.parking_built') : t('world.parking')} hint={hasCommon(g, 'parkir') ? t('world.parking_built_hint') : t('world.parking_hint')} />
          <KostBuilding g={g} hour={hour} night={night} zoom={cam.zoom} onRoom={onRoom} onEnter={onEnter} />
          {layers.front}
          {walkers}
          {lm}
        </g>
      </svg>
      <div class="night" style={{ opacity: sky.dark * 0.7 }} />
      {night > 0.04 && (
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
        <svg class="glow-layer" width={size.w} height={size.h} aria-hidden="true">
          <g opacity={0.38}>
            {Array.from({ length: 32 }, (_, i) => {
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
        <button aria-label={t('world.center')} onClick={() => update(home)}>⌖</button>
      </div>
    </div>
  );
}

