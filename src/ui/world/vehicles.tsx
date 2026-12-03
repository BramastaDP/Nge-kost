import { inView } from './viewport';
import type { JSX } from 'preact';
import { boxFaces, project } from '../../engine/iso';
import { TRAFFIC, type VehicleKind } from '../../data/world';
import { crowdAt } from './crowd';
import { signalAt, TrafficSim, type Lamp } from './traffic';

const SIZE: Record<VehicleKind, [number, number]> = {
  sedan: [0.82, 0.38], mpv: [0.86, 0.4], angkot: [0.92, 0.42], motor: [0.42, 0.18], bajaj: [0.6, 0.36], bus: [1.5, 0.46],
};

/** Gambar satu kendaraan di titik asal; posisinya digeser oleh `tickTraffic` mengikuti simulasi. */
function VehicleSprite({ w, d, color, kind, reverse, lit }: { w: number; d: number; color: string; kind: VehicleKind; reverse?: boolean; lit?: boolean }) {
  const horiz = w > d;
  // Tinggi disesuaikan dengan skala orang (±10 px): mobil ±1,5 m, bus dan angkot lebih tinggi.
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
  // lampu rem di bagian belakang (berlawanan dengan arah lampu depan)
  const tail = project(horiz ? -beamSign * w * 0.5 : d * 0.1, horiz ? d * 0.1 : beamSign * d * 0.5 * 0 + -(-beamSign) * (kind === 'bus' ? w : d) * 0.5, 3.5);
  return (
    <g>
      <ellipse cx={0} cy={1.5} rx={kind === 'motor' ? 6.4 : kind === 'bus' ? 16 : 11.5} ry={kind === 'motor' ? 3 : 5.6} fill="#00000030" />
      {lit && <polygon points={beamP} fill="#ffe9a0" opacity={0.28} />}
      <g class="veh-ride">
        {kind === 'motor' ? (
          <>
            {wPos.map((wp, idx) => {
              const p = horiz ? project(wp, d * 0.45, 0.7) : project(w * 0.45, wp, 0.7);
              return (
                <g key={idx}>
                  <circle cx={p.sx} cy={p.sy} r={1.8} fill="#1b1f25" />
                  <circle cx={p.sx} cy={p.sy} r={0.7} fill="#cfd8df" />
                </g>
              );
            })}
            <polygon points={f.left} fill={color} />
            <polygon points={f.right} fill={color} opacity={0.82} />
            <polygon points={f.top} fill="#2e3743" />
            {/* pengendara berjaket & helm bervisor */}
            <path d="M-2.2 -3.6 Q-2.0 -7.2 0.2 -7.4 Q2.2 -7.2 2.2 -3.8 Z" fill="#2a8f6f" />
            <rect x={-1.9} y={-5.8} width={3.8} height={0.9} fill="#82e5ba" opacity={0.85} />
            <ellipse cx={0.1} cy={-9.0} rx={2.2} ry={2.05} fill="#1f8f4f" stroke="#114d2a" stroke-width={0.35} />
            <rect x={horiz ? (beamSign > 0 ? 0.4 : -2.1) : -1.5} y={-9.4} width={1.8} height={1.0} rx={0.35} fill="#1d2530" />
            {lit && <circle cx={horiz ? beamSign * 5.2 : -beamSign * 5.2} cy={beamSign * 1.4} r={1.5} fill="#ffe9a0" opacity={0.95} />}
          </>
        ) : (
          <>
            <polygon points={f.left} fill={color} />
            <polygon points={f.right} fill={color} opacity={0.8} />
            <polygon points={f.top} fill="#ffffff48" stroke="#0002" stroke-width={0.5} />
            {wPos.map((wp, idx) => {
              const p = horiz ? project(wp, d * 0.52, 0.8) : project(w * 0.52, wp, 0.8);
              return (
                <g key={idx}>
                  <circle cx={p.sx} cy={p.sy} r={2.3} fill="#1b1f25" />
                  <circle cx={p.sx} cy={p.sy} r={1.0} fill="#cfd8df" />
                </g>
              );
            })}
            <polygon points={cabin.left} fill="#a8d5ea" opacity={0.96} />
            <polygon points={cabin.right} fill="#7fb4ce" opacity={0.96} />
            <polygon points={cabin.left} fill="none" stroke="#ffffff66" stroke-width={0.6} />
            <polygon points={cabin.top} fill={kind === 'angkot' || kind === 'bus' ? '#fffaf0' : kind === 'bajaj' ? '#2b2f36' : color} stroke="#0002" stroke-width={0.4} />
            {kind === 'angkot' && <circle cx={0} cy={-h - ch * 0.3} r={1.2} fill="#e76f51" />}
            {kind === 'bus' && (
              <>
                <polygon points={f.left} fill="none" stroke="#ffffff" stroke-width={2.2} opacity={0.85} />
                <polygon points={cabin.top} fill="#ffffffcc" opacity={0.35} />
              </>
            )}
            {lit && <circle cx={horiz ? beamSign * 6.5 : -beamSign * 6.5} cy={beamSign * 2} r={2.1} fill="#ffe9a0" opacity={0.95} />}
            <circle class="brake" cx={tail.sx} cy={tail.sy} r={2.3} fill="#ff3b30" opacity={0} />
          </>
        )}
      </g>
    </g>
  );
}

interface VNode { el: SVGGElement | null; brake: SVGElement | null }
const nodes = new Map<string, VNode>();
const sim = new TrafficSim();
let lastTick = 0;
const signals = new Map<string, { el: SVGGElement; phase: number; last: Lamp | null }>();
/** Daftarkan satu lampu lalu lintas supaya `tickTraffic` mengganti warnanya mengikuti siklus yang sama dengan kendaraan. */
export function registerSignal(key: string, el: SVGGElement | null, phase: number): void {
  if (el) signals.set(key, { el, phase, last: null });
  else signals.delete(key);
}

/** Keadaan lingkungan untuk simulasi lalu lintas (diisi WorldMap). */
export const trafficEnv = { hour: 12, weekend: false, slow: 1 };
export function setTrafficEnv(hour: number, weekend: boolean, flooded: boolean, rain: number): void {
  trafficEnv.hour = hour;
  trafficEnv.weekend = weekend;
  trafficEnv.slow = flooded ? 0.5 : 1 - Math.min(0.25, rain * 0.3);
}

const reducedMotion = (): boolean => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Majukan simulasi dan perbarui posisi, lampu rem, dan lampu lalu lintas. */
export function tickTraffic(nowMs: number): void {
  const dt = lastTick ? Math.min(0.1, (nowMs - lastTick) / 1000) : 0;
  lastTick = nowMs;
  const t = nowMs / 1000;
  if (!reducedMotion()) sim.step(dt, { t, crowd: crowdAt(trafficEnv.hour, trafficEnv.weekend), slow: trafficEnv.slow });
  for (const v of sim.vehicles) {
    const n = nodes.get(v.route.id);
    if (!n?.el) continue;
    if (!v.active) { n.el.style.display = 'none'; continue; }
    const { x, y } = sim.pos(v);
    const s = project(x, y);
    if (!inView(s.sx, s.sy)) { n.el.style.display = 'none'; continue; } // di luar layar: tak digambar
    n.el.style.display = '';
    n.el.setAttribute('transform', `translate(${s.sx.toFixed(1)},${s.sy.toFixed(1)})`);
    n.brake?.setAttribute('opacity', v.braking || v.v < 0.05 ? '0.95' : '0');
  }
  const sig = signalAt(t);
  for (const l of signals.values()) {
    const st = l.phase === 0 ? sig.a : sig.b;
    if (l.last === st) continue;
    l.last = st;
    l.el.querySelector('.sig-r')?.setAttribute('opacity', st === 'red' ? '1' : '0.16');
    l.el.querySelector('.sig-y')?.setAttribute('opacity', st === 'yellow' ? '1' : '0.16');
    l.el.querySelector('.sig-g')?.setAttribute('opacity', st === 'green' ? '1' : '0.16');
  }
}

/** Semua kendaraan peta: dibuat sekali; geraknya lewat `tickTraffic`. */
export function Vehicles({ lit }: { lit: boolean }): JSX.Element {
  return (
    <g pointer-events="none">
      {TRAFFIC.map((r) => {
        const [long, short] = SIZE[r.kind];
        const horiz = r.axis === 'x';
        return (
          <g
            key={r.id}
            style="display:none"
            ref={(el: SVGGElement | null) => {
              if (el) nodes.set(r.id, { el, brake: el.querySelector('.brake') });
              else nodes.delete(r.id);
            }}
          >
            <VehicleSprite w={horiz ? long : short} d={horiz ? short : long} color={r.color} kind={r.kind} reverse={r.reverse} lit={lit} />
          </g>
        );
      })}
    </g>
  );
}
