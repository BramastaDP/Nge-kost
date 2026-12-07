import type { JSX } from 'preact';
import { project } from '../../engine/iso';
import type { SeasonId } from '../../data/calendar';

/** Festival kampung di Lapangan Gang Mawar (Jakarta): hanya tampil saat musimnya dan pada jam yang sesuai. */
export type FestivalKind = 'agustusan' | 'ramadan' | 'imlek' | 'natal';

const HOURS: Record<FestivalKind, [number, number]> = { agustusan: [8, 17], ramadan: [15, 20.5], imlek: [10, 21.5], natal: [16, 23.5] };
const ORDER: FestivalKind[] = ['agustusan', 'ramadan', 'imlek', 'natal'];

export function festivalActive(festive: readonly SeasonId[], hour: number): FestivalKind | null {
  const h = ((hour % 24) + 24) % 24;
  for (const k of ORDER) {
    if (festive.includes(k) && h >= HOURS[k][0] && h < HOURS[k][1]) return k;
  }
  return null;
}

const CX = 2, CY = 21;

function Person({ x, y, c, i }: { x: number; y: number; c: string; i: number }): JSX.Element {
  const p = project(x, y);
  return (
    <g transform={`translate(${p.sx},${p.sy})`}>
      <ellipse cx={0} cy={1} rx={2.6} ry={1.1} fill="#00000025" />
      <g class="kbounce-soft" style={`animation-delay:${(i % 5) * 0.23}s`}>
        <rect x={-1.9} y={-8} width={3.8} height={7.5} rx={1.5} fill={c} />
        <circle cx={0} cy={-10} r={2} fill="#e8b88a" />
      </g>
    </g>
  );
}

const CROWD: [number, number, string][] = [[0.6, 19.6, '#e76f51'], [1.2, 22.2, '#2a9d8f'], [3.0, 19.8, '#f4c95d'], [3.3, 22.0, '#8e6bbf'], [0.4, 21.2, '#d9534f'], [3.5, 20.8, '#3b82f6'], [2.6, 22.4, '#10b981'], [1.7, 19.5, '#f59e0b']];

function Flags(): JSX.Element {
  const a = project(0.1, 19.2, 20), b = project(3.9, 19.2, 20), c = project(3.9, 22.9, 20), d = project(0.1, 22.9, 20);
  const flags: JSX.Element[] = [];
  const line = (p: { sx: number; sy: number }, q: { sx: number; sy: number }, key: string): void => {
    flags.push(<line key={`l${key}`} x1={p.sx} y1={p.sy} x2={q.sx} y2={q.sy} stroke="#7a5a3a" stroke-width={0.7} />);
    for (let i = 1; i < 7; i++) {
      const t = i / 7;
      const x = p.sx + (q.sx - p.sx) * t, y = p.sy + (q.sy - p.sy) * t + 1.5;
      flags.push(<polygon key={`f${key}${i}`} points={`${x - 2},${y} ${x + 2},${y} ${x},${y + 5}`} fill={i % 2 ? '#d9534f' : '#fff7e0'} stroke="#00000022" stroke-width={0.3} />);
    }
  };
  line(a, b, 'a'); line(b, c, 'b'); line(c, d, 'c'); line(d, a, 'd');
  return <g>{flags}</g>;
}

function Agustusan(): JSX.Element {
  const base = project(CX, CY, 0), top = project(CX, CY, 46);
  return (
    <g>
      <Flags />
      <ellipse cx={base.sx} cy={base.sy} rx={14} ry={6} fill="#6d4a2a" opacity={0.55} />
      <line x1={base.sx} y1={base.sy} x2={top.sx} y2={top.sy} stroke="#7a4a2a" stroke-width={3.4} stroke-linecap="round" />
      {[0.25, 0.45, 0.65, 0.85].map((k, i) => <line key={i} x1={base.sx - 2.4} y1={base.sy + (top.sy - base.sy) * k} x2={base.sx + 2.4} y2={base.sy + (top.sy - base.sy) * k} stroke="#9c6a40" stroke-width={0.9} />)}
      <g transform={`translate(${top.sx},${top.sy})`}>
        <rect x={-9} y={-3} width={18} height={4} rx={1} fill="#e63946" />
        <circle cx={-6} cy={-6} r={2.4} fill="#f4c95d" /><circle cx={0} cy={-7} r={2.4} fill="#2a9d8f" /><circle cx={6} cy={-6} r={2.4} fill="#8e6bbf" />
        <text y={-12} text-anchor="middle" font-size={5.6} font-weight={800} fill="#fff" stroke="#7a1f1f" stroke-width={0.4}>PANJAT PINANG</text>
      </g>
      {CROWD.map(([x, y, c], i) => <Person key={i} x={x} y={y} c={c} i={i} />)}
    </g>
  );
}

function Ramadan(): JSX.Element {
  const stalls: [number, number, string][] = [[0.8, 19.8, '#e8794f'], [2.4, 19.8, '#2a9d8f'], [3.6, 21.2, '#f4a261'], [0.8, 22.3, '#8e6bbf'], [2.5, 22.4, '#e76f51']];
  const lamps = [project(0.2, 19.4, 16), project(1.6, 19.4, 16), project(3.0, 19.4, 16), project(3.8, 20.8, 16), project(3.8, 22.4, 16), project(0.2, 22.8, 16)];
  const ctr = project(CX, CY, 0);
  return (
    <g>
      <ellipse cx={ctr.sx} cy={ctr.sy} rx={60} ry={30} fill="#ffd166" opacity={0.15} />
      {stalls.map(([x, y, col], i) => {
        const p = project(x, y);
        return (
          <g key={i} transform={`translate(${p.sx},${p.sy})`}>
            <ellipse cx={0} cy={2} rx={11} ry={4} fill="#00000030" />
            <rect x={-8.5} y={-10} width={1.2} height={10} fill="#8a6040" /><rect x={7.3} y={-10} width={1.2} height={10} fill="#8a6040" />
            <rect x={-8} y={-5} width={16} height={4.5} rx={0.8} fill="#fff3d6" stroke="#a06c45" stroke-width={0.5} />
            <circle cx={-3} cy={-6} r={1.2} fill="#f2994a" /><circle cx={0} cy={-6} r={1.2} fill="#7bc67e" /><circle cx={3} cy={-6} r={1.2} fill="#e63946" />
            <polygon points="-10,-10 10,-10 7,-15 -7,-15" fill={col} />
            {[-6, -2, 2, 6].map((sx) => <line key={sx} x1={sx} y1={-15} x2={sx + (sx < 0 ? -1 : 1) * 0.6} y2={-10} stroke="#fff" stroke-width={0.8} />)}
          </g>
        );
      })}
      {lamps.map((p, i) => <circle key={i} class="twinkle" style={`animation-delay:${i * 0.25}s`} cx={p.sx} cy={p.sy} r={1.7} fill="#ffe9a0" />)}
      {CROWD.slice(0, 6).map(([x, y, c], i) => <Person key={i} x={x} y={y} c={c} i={i} />)}
      <text x={ctr.sx} y={ctr.sy - 30} text-anchor="middle" font-size={6.4} font-weight={800} fill="#fff" stroke="#14532d" stroke-width={0.5}>🌙 BAZAR TAKJIL</text>
    </g>
  );
}

function Imlek(): JSX.Element {
  const ctr = project(CX, CY, 0);
  const lanterns = [[0.2, 19.4], [1.2, 19.4], [2.2, 19.4], [3.2, 19.4], [3.9, 20.4], [3.9, 21.6], [3.9, 22.7]].map(([x, y]) => project(x!, y!, 18));
  return (
    <g>
      <ellipse cx={ctr.sx} cy={ctr.sy} rx={52} ry={26} fill="#ff4d4d" opacity={0.12} />
      {lanterns.map((p, i) => (
        <g key={i} transform={`translate(${p.sx},${p.sy})`}>
          <line x1={0} y1={-8} x2={0} y2={-2} stroke="#7a5a3a" stroke-width={0.6} />
          <g class="sway-soft"><ellipse cx={0} cy={2} rx={3.6} ry={4.4} fill="#e63946" stroke="#ffd166" stroke-width={0.6} /><line x1={0} y1={6.4} x2={0} y2={10} stroke="#ffd166" stroke-width={0.8} /></g>
        </g>
      ))}
      {/* barongsai menari */}
      <g transform={`translate(${ctr.sx},${ctr.sy})`}>
        <g class="kbounce-soft">
          <ellipse cx={0} cy={1} rx={9} ry={3} fill="#00000030" />
          <rect x={-8} y={-9} width={16} height={9} rx={4} fill="#e63946" />
          <circle cx={-8} cy={-12} r={5.4} fill="#f4c95d" stroke="#7a1f1f" stroke-width={0.8} />
          <circle cx={-9.6} cy={-13} r={1.3} fill="#fff" /><circle cx={-6.6} cy={-13} r={1.3} fill="#fff" />
          <circle cx={-9.6} cy={-13} r={0.6} fill="#111" /><circle cx={-6.6} cy={-13} r={0.6} fill="#111" />
          <path d="M 8 -6 Q 14 -12 12 -2" stroke="#e63946" stroke-width={2.4} fill="none" />
        </g>
      </g>
      {CROWD.slice(0, 6).map(([x, y, c], i) => <Person key={i} x={x} y={y} c={c} i={i} />)}
    </g>
  );
}

function Natal(): JSX.Element {
  const base = project(CX, CY, 0);
  const lights: [number, number, string][] = [[-6, -12, '#ffd166'], [5, -16, '#e63946'], [-3, -22, '#6ee7b7'], [4, -27, '#ffd166'], [-2, -32, '#e63946'], [0, -38, '#ffd166'], [-8, -8, '#e63946'], [8, -9, '#6ee7b7']];
  return (
    <g>
      <ellipse cx={base.sx} cy={base.sy - 18} rx={30} ry={30} fill="#ffe9a0" opacity={0.12} />
      <ellipse cx={base.sx} cy={base.sy} rx={13} ry={5} fill="#00000028" />
      <rect x={base.sx - 2} y={base.sy - 8} width={4} height={8} fill="#6d4a2a" />
      <polygon points={`${base.sx - 13},${base.sy - 6} ${base.sx + 13},${base.sy - 6} ${base.sx},${base.sy - 24}`} fill="#2f7d4f" />
      <polygon points={`${base.sx - 10},${base.sy - 18} ${base.sx + 10},${base.sy - 18} ${base.sx},${base.sy - 34}`} fill="#3a9a5e" />
      <polygon points={`${base.sx - 7},${base.sy - 29} ${base.sx + 7},${base.sy - 29} ${base.sx},${base.sy - 42}`} fill="#46ad6a" />
      <polygon class="twinkle" points={`${base.sx},${base.sy - 49} ${base.sx + 2.2},${base.sy - 43} ${base.sx + 8},${base.sy - 43} ${base.sx + 3.2},${base.sy - 39.5} ${base.sx + 5},${base.sy - 34} ${base.sx},${base.sy - 37.5} ${base.sx - 5},${base.sy - 34} ${base.sx - 3.2},${base.sy - 39.5} ${base.sx - 8},${base.sy - 43} ${base.sx - 2.2},${base.sy - 43}`} fill="#ffd166" />
      {lights.map(([dx, dy, c], i) => <circle key={i} class="twinkle" style={`animation-delay:${i * 0.2}s`} cx={base.sx + dx} cy={base.sy + dy} r={1.5} fill={c} />)}
      {CROWD.slice(0, 5).map(([x, y, c], i) => <Person key={i} x={x} y={y} c={c} i={i} />)}
    </g>
  );
}

export function JakartaFestivalOverlay({ kind }: { kind: FestivalKind }): JSX.Element {
  return (
    <g pointer-events="none" class="jkt-festival">
      {kind === 'agustusan' ? <Agustusan /> : kind === 'ramadan' ? <Ramadan /> : kind === 'imlek' ? <Imlek /> : <Natal />}
    </g>
  );
}
