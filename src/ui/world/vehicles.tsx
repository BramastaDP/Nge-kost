import { inView } from './viewport';
import type { JSX } from 'preact';
import { boxFaces, project } from '../../engine/iso';
import { TRAFFIC, onWorldChange, type VehicleKind } from '../../data/world';
import { crowdAt } from './crowd';
import { signalAt, TrafficSim, type Lamp } from './traffic';

const SIZE: Record<VehicleKind, [number, number]> = {
  sedan: [0.82, 0.38], mpv: [0.86, 0.4], angkot: [0.92, 0.42], motor: [0.42, 0.18], bajaj: [0.6, 0.36], bus: [1.5, 0.46], becak: [0.55, 0.3], andong: [1.0, 0.34], sepeda: [0.38, 0.16],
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
      <ellipse cx={0} cy={1.5} rx={kind === 'motor' || kind === 'sepeda' ? 6.4 : kind === 'bus' ? 16 : 11.5} ry={kind === 'motor' || kind === 'sepeda' ? 3 : 5.6} fill="#00000030" />
      {lit && kind !== 'sepeda' && <polygon points={beamP} fill="#ffe9a0" opacity={kind === 'andong' || kind === 'becak' ? 0.16 : 0.28} />}
      <g class="veh-ride">
        {kind === 'sepeda' ? (
          <>
            {wPos.map((wp, idx) => {
              const p = horiz ? project(wp, d * 0.3, 0.7) : project(w * 0.3, wp, 0.7);
              return <circle key={idx} cx={p.sx} cy={p.sy} r={2} fill="none" stroke="#222930" stroke-width={0.95} />;
            })}
            <line x1={-3.5} y1={-2} x2={3.5} y2={-2} stroke={color} stroke-width={1.1} />
            <path d="M-1.5 -3.6 L1.5 -3.6 L1.2 -7.4 L-1.2 -7.4 Z" fill="#2c5d8a" />
            <circle cx={0} cy={-8.8} r={1.65} fill="#efc39b" />
            <path d="M-1.8 -9.4 Q0 -11 1.8 -9.4 Z" fill="#2b2f36" />
          </>
        ) : kind === 'becak' ? (
          <>
            {/* Roda & rangka becak khas Jogja */}
            {wPos.map((wp, idx) => {
              const p = horiz ? project(wp, d * 0.45, 0.8) : project(w * 0.45, wp, 0.8);
              return <circle key={idx} cx={p.sx} cy={p.sy} r={2.2} fill="none" stroke="#1f252b" stroke-width={1.05} />;
            })}
            <polygon points={f.left} fill={color} stroke="#0003" stroke-width={0.4} />
            <polygon points={f.right} fill={color} opacity={0.82} />
            {/* Kanopi melengkung penumpang */}
            <path d="M-4.5 -5 Q-1 -11.5 4.2 -7.5 L4.2 -4.2 L-4.5 -4.2 Z" fill="#2c3e50" stroke="#ffffff55" stroke-width={0.5} />
            {/* Tukang becak di belakang */}
            <rect x={horiz ? -beamSign * 4.2 - 1.2 : beamSign * 3.2 - 1.2} y={-8.5} width={2.4} height={4.5} rx={0.8} fill="#d97706" />
            <circle cx={horiz ? -beamSign * 4.2 : beamSign * 3.2} cy={-9.8} r={1.5} fill="#d9a579" />
            <polygon points={`${(horiz ? -beamSign * 4.2 : beamSign * 3.2) - 3.2},-10.3 ${(horiz ? -beamSign * 4.2 : beamSign * 3.2) + 3.2},-10.3 ${horiz ? -beamSign * 4.2 : beamSign * 3.2},-12.3`} fill="#d8b46a" />
            {lit && <circle cx={horiz ? beamSign * 5 : -beamSign * 5} cy={beamSign * 1.2} r={1.4} fill="#ffe9a0" />}
          </>
        ) : kind === 'andong' ? (
          <>
            {/* Kereta dokar kayu + roda berjari + atap lengkung + kuda cokelat di depan */}
            {wPos.map((wp, idx) => {
              const p = horiz ? project(wp, d * 0.45, 0.9) : project(w * 0.45, wp, 0.9);
              return (
                <g key={idx}>
                  <circle cx={p.sx} cy={p.sy} r={2.7} fill="none" stroke="#5c3a1e" stroke-width={1.1} />
                  <circle cx={p.sx} cy={p.sy} r={0.9} fill="#d4a052" />
                </g>
              );
            })}
            <polygon points={f.left} fill="#7c4a24" stroke="#4a2b12" stroke-width={0.5} />
            <polygon points={f.right} fill="#633a1b" />
            {/* Atap lengkung andong */}
            <path d="M-8 -6.5 Q0 -13.5 7.5 -6.5 L7.5 -4 L-8 -4 Z" fill="#2c363f" stroke="#d4a052" stroke-width={0.65} />
            {/* Kusir berblangkon */}
            <rect x={-1.3} y={-9.2} width={2.6} height={4} rx={0.8} fill="#9c5a2b" />
            <circle cx={0} cy={-10.4} r={1.45} fill="#d9a579" />
            {/* Kuda penarik di sisi depan sesuai arah laju */}
            {(() => {
              const hx = horiz ? beamSign * 11 : -beamSign * 11;
              const hy = beamSign * 4.5 - 2;
              return (
                <g transform={`translate(${hx},${hy})`}>
                  <line x1={-3} y1={1} x2={-3} y2={4.5} stroke="#6b3e1d" stroke-width={1} />
                  <line x1={2.5} y1={1} x2={2.5} y2={4.5} stroke="#6b3e1d" stroke-width={1} />
                  <ellipse cx={0} cy={-0.6} rx={4.6} ry={2.4} fill="#8a5229" stroke="#542e12" stroke-width={0.45} />
                  <circle cx={horiz ? beamSign * 4.2 : -beamSign * 4.2} cy={-3.2} r={1.9} fill="#7a4620" />
                </g>
              );
            })()}
            {/* Lentera andong menyala hangat di malam hari */}
            {lit && (
              <>
                <circle cx={horiz ? beamSign * 5.8 : -beamSign * 5.8} cy={-5.8} r={4.2} fill="#ffe082" opacity={0.4} />
                <circle cx={horiz ? beamSign * 5.8 : -beamSign * 5.8} cy={-5.8} r={1.5} fill="#fff3b0" />
              </>
            )}
          </>
        ) : kind === 'motor' ? (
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
            <polygon points={cabin.top} fill={kind === 'angkot' || kind === 'bus' ? (color === '#2f8a4e' ? '#facc15' : '#fffaf0') : kind === 'bajaj' ? '#2b2f36' : color} stroke="#0002" stroke-width={0.4} />
            {kind === 'angkot' && <circle cx={0} cy={-h - ch * 0.3} r={1.2} fill="#e76f51" />}
            {kind === 'bus' && (
              <>
                <polygon points={f.left} fill="none" stroke={color === '#2f8a4e' ? '#facc15' : '#ffffff'} stroke-width={2.2} opacity={0.9} />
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

interface VNode { el: SVGGElement | null; brake: SVGElement | null; shown: boolean; lastTx: string; lastBrake: boolean }
const nodes = new Map<string, VNode>();
let sim = new TrafficSim();
onWorldChange(() => { sim = new TrafficSim(); nodes.clear(); signals.clear(); lastTick = 0; });
let lastTick = 0;
const signals = new Map<string, { el: SVGGElement; phase: number; last: Lamp | null }>();
/** Daftarkan satu lampu lalu lintas supaya `tickTraffic` mengganti warnanya mengikuti siklus yang sama dengan kendaraan. */
export function registerSignal(key: string, el: SVGGElement | null, phase: number): void {
  if (el) signals.set(key, { el, phase, last: null });
  else signals.delete(key);
}

/** Keadaan lingkungan untuk simulasi lalu lintas (diisi WorldMap). */
export const trafficEnv = { hour: 12, weekend: false, slow: 1, cfd: false };
export function setTrafficEnv(hour: number, weekend: boolean, flooded: boolean, rain: number, cfd = false): void {
  trafficEnv.hour = hour;
  trafficEnv.weekend = weekend;
  trafficEnv.slow = flooded ? 0.5 : 1 - Math.min(0.25, rain * 0.3);
  trafficEnv.cfd = cfd;
}

let cachedReduced: boolean | null = null;
const reducedMotion = (): boolean => {
  if (cachedReduced !== null) return cachedReduced;
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  cachedReduced = mq.matches;
  mq.addEventListener?.('change', (e) => { cachedReduced = e.matches; });
  return cachedReduced;
};

let mrtTrainEl: SVGGElement | null = null;
let mrtShown = false;
let mrtLastTx = '';
const MRT_CYCLE = 24; // detik per siklus pergi-berhenti-lanjut

/** Hitung posisi x kereta MRT Ratangga di jalur layang (x=18.5..32.5) dengan jeda berhenti di Stasiun MRT Setiabudi (x=25). */
export function mrtTrainX(tSec: number): { x: number; visible: boolean } {
  const c = ((tSec % MRT_CYCLE) + MRT_CYCLE) % MRT_CYCLE;
  // 0..7s: masuk dari barat (18.5 -> 25.0), 7..11.5s: berhenti di stasiun (25.0), 11.5..18.5s: melaju ke timur (25.0 -> 32.5), 18.5..24s: jeda antarkereta
  if (c < 7) {
    const k = c / 7;
    const ease = 1 - Math.pow(1 - k, 2);
    return { x: 18.5 + (25.0 - 18.5) * ease, visible: true };
  }
  if (c < 11.5) return { x: 25.0, visible: true };
  if (c < 18.5) {
    const k = (c - 11.5) / 7;
    const ease = k * k;
    return { x: 25.0 + (32.5 - 25.0) * ease, visible: true };
  }
  return { x: 33, visible: false };
}

/** Majukan simulasi dan perbarui posisi, lampu rem, kereta MRT, dan lampu lalu lintas. */
export function tickTraffic(nowMs: number): void {
  const dt = lastTick ? Math.min(0.1, (nowMs - lastTick) / 1000) : 0;
  lastTick = nowMs;
  const t = nowMs / 1000;
  const rm = reducedMotion();
  if (!rm) sim.step(dt, { t, crowd: crowdAt(trafficEnv.hour, trafficEnv.weekend), slow: trafficEnv.slow, cfd: trafficEnv.cfd });
  for (const v of sim.vehicles) {
    const n = nodes.get(v.route.id);
    if (!n?.el) continue;
    if (!v.active) {
      if (n.shown) { n.el.style.display = 'none'; n.shown = false; }
      continue;
    }
    const { x, y } = sim.pos(v);
    const s = project(x, y);
    if (!inView(s.sx, s.sy)) {
      if (n.shown) { n.el.style.display = 'none'; n.shown = false; }
      continue;
    }
    if (!n.shown) { n.el.style.display = ''; n.shown = true; }
    const tx = `translate(${s.sx.toFixed(1)},${s.sy.toFixed(1)})`;
    if (n.lastTx !== tx) { n.el.setAttribute('transform', tx); n.lastTx = tx; }
    const braking = v.braking || v.v < 0.05;
    if (n.brake && n.lastBrake !== braking) {
      n.brake.setAttribute('opacity', braking ? '0.95' : '0');
      n.lastBrake = braking;
    }
  }
  if (mrtTrainEl) {
    const m = rm ? { x: 25, visible: true } : mrtTrainX(t);
    const s = project(m.x, 6.85, 20.5);
    if (!m.visible || !inView(s.sx, s.sy)) {
      if (mrtShown) { mrtTrainEl.style.display = 'none'; mrtShown = false; }
    } else {
      if (!mrtShown) { mrtTrainEl.style.display = ''; mrtShown = true; }
      const tx = `translate(${s.sx.toFixed(1)},${s.sy.toFixed(1)})`;
      if (mrtLastTx !== tx) { mrtTrainEl.setAttribute('transform', tx); mrtLastTx = tx; }
    }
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

/** Kereta MRT Ratangga 3 gerbong melintas di jalur layang Stasiun MRT Setiabudi. */
export function MrtTrain({ lit }: { lit: boolean }): JSX.Element {
  const cars = [-1.45, 0, 1.45];
  return (
    <g
      pointer-events="none"
      style="display:none"
      ref={(el: SVGGElement | null) => { mrtTrainEl = el; mrtShown = false; mrtLastTx = ''; }}
    >
      {cars.map((dx, i) => {
        const f = boxFaces(dx - 0.62, -0.24, 1.24, 0.48, 7.5, 0);
        const stripe = boxFaces(dx - 0.62, -0.24, 1.24, 0.48, 2.1, 2.2);
        const win = boxFaces(dx - 0.52, -0.24, 1.04, 0.48, 2.4, 4.4);
        return (
          <g key={`car_${i}`}>
            <polygon points={f.left} fill="#e9eff4" stroke="#9eb0be" stroke-width={0.45} />
            <polygon points={f.right} fill="#cdd8e0" stroke="#8a9daa" stroke-width={0.45} />
            <polygon points={f.top} fill="#f8fbfd" stroke="#b6c6d2" stroke-width={0.45} />
            <polygon points={stripe.left} fill="#1d5fa8" />
            <polygon points={stripe.right} fill="#154780" />
            <polygon points={win.left} fill={lit ? '#ffe9a0' : '#4a7a9b'} opacity={0.92} />
            <polygon points={win.right} fill={lit ? '#ffd670' : '#355f7c'} opacity={0.92} />
          </g>
        );
      })}
      {lit && <polygon points="50,24 72,33 66,40 46,29" fill="#ffe9a0" opacity={0.34} />}
    </g>
  );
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
              if (el) nodes.set(r.id, { el, brake: el.querySelector('.brake'), shown: false, lastTx: '', lastBrake: false });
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
