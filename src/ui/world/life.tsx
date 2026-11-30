import { project } from '../../engine/iso';
import { WALKERS, type Walker } from '../../data/world';
import { hashStr } from '../scene/activity';

const HAIR_SHADES = ['#2b2420', '#4a3222', '#1d1d22', '#e8794f', '#5b7c99'] as const;

/** Ondel-ondel Betawi: boneka raksasa bertopeng merah dengan mahkota kembang kelapa, dipikul orang di dalamnya. */
function Ondel({ color }: { color: string }) {
  return (
    <g>
      <ellipse cx={4.5} cy={0.8} rx={5.2} ry={1.5} fill="#0000002c" />
      <path d="M-1 -17 L-3.4 -2 H12.4 L10 -17 Z" fill="#c0392b" />
      <path d="M0.2 -15 L-1.6 -4 H10.6 L8.8 -15 Z" fill="#f2c94c" opacity={0.55} />
      <rect x={-1.2} y={-9} width={12.4} height={1.2} fill="#f2c94c" />
      <circle cx={4.5} cy={-23} r={6.2} fill={color} stroke="#7a1a12" stroke-width={0.7} />
      <circle cx={2.4} cy={-23.4} r={1.1} fill="#fff" /><circle cx={6.6} cy={-23.4} r={1.1} fill="#fff" />
      <circle cx={2.4} cy={-23.4} r={0.5} fill="#222" /><circle cx={6.6} cy={-23.4} r={0.5} fill="#222" />
      <path d="M2 -20.2 q2.5 2 5 0" stroke="#fff" stroke-width={0.9} fill="none" />
      <path d="M-1.5 -27 L1 -34 L3 -28 L4.5 -36 L6 -28 L8 -34 L10.5 -27 Z" fill="#f4e9c1" stroke="#c9a23a" stroke-width={0.6} />
    </g>
  );
}

/** Pedagang keliling mendorong gerobak beratap payung. */
function Gerobak({ color }: { color: string }) {
  return (
    <g>
      <ellipse cx={7.5} cy={0.6} rx={6.4} ry={1.6} fill="#0000002c" />
      <rect x={3.6} y={-8} width={9} height={5.4} rx={0.8} fill="#a06c45" stroke="#6b4a33" stroke-width={0.6} />
      <rect x={4.4} y={-7.2} width={7.4} height={2} fill="#e9d8b2" />
      <circle cx={6} cy={-1.8} r={1.7} fill="#2b2f36" /><circle cx={11.2} cy={-1.8} r={1.7} fill="#2b2f36" />
      <line x1={8.2} y1={-8} x2={8.2} y2={-16} stroke="#4a525c" stroke-width={0.8} />
      <path d="M1 -14.6 q7.2 -6.4 14.4 0 Z" fill={color} stroke="#ffffffaa" stroke-width={0.6} />
    </g>
  );
}

function Person({ w, raining }: { w: Walker; raining: boolean }) {
  const a = project(w.from[0], w.from[1]);
  const b = project(w.to[0], w.to[1]);
  const right = b.sx >= a.sx;
  const h = hashStr(w.id);
  const hair = HAIR_SHADES[h % HAIR_SHADES.length]!;
  const hasBag = h % 2 === 0;
  return (
    <g transform={`translate(${a.sx},${a.sy})`} pointer-events="none">
      <g class="walk" style={`--dx:${b.sx - a.sx}px;--dy:${b.sy - a.sy}px;animation-duration:${w.dur}s;animation-delay:${w.delay}s`}>
        <g class="step" transform={right ? '' : 'scale(-1,1)'}>
          <ellipse cx={0} cy={0.6} rx={3.3} ry={1.2} fill="#0000002c" />
          {w.kind === 'ondel' && <Ondel color={w.shirt} />}
          {w.kind === 'pedagang' && <Gerobak color={w.shirt} />}
          {/* tas kecil di belakang punggung */}
          {hasBag && <rect x={-3.2} y={-9.5} width={1.8} height={4} rx={0.6} fill="#6b4a33" />}
          {/* kaki & sepatu */}
          <rect x={-1.6} y={-5.2} width={1.3} height={4.6} rx={0.5} fill="#3d4655" />
          <rect x={0.4} y={-5.2} width={1.3} height={4.6} rx={0.5} fill="#2f3743" />
          <ellipse cx={-1} cy={-0.3} rx={1.1} ry={0.55} fill="#222" />
          <ellipse cx={1.1} cy={-0.3} rx={1.1} ry={0.55} fill="#222" />
          {/* badan & lengan mengayun */}
          <line x1={-1.8} y1={-9.8} x2={-2.9} y2={-6.3} stroke={w.shirt} stroke-width={1.3} stroke-linecap="round" />
          <rect x={-2.3} y={-10.8} width={4.6} height={6.2} rx={1.7} fill={w.shirt} />
          <line x1={1.8} y1={-9.8} x2={2.9} y2={-6.4} stroke={w.shirt} stroke-width={1.3} stroke-linecap="round" />
          {/* leher & kepala */}
          <rect x={-0.7} y={-11.8} width={1.4} height={1.4} fill="#e7b48a" />
          <circle cx={0} cy={-13.2} r={2.2} fill="#e7b48a" />
          <path d="M-2.2 -13.6 q2.2 -3.4 4.4 0 z" fill={hair} />
          {/* payung saat hujan */}
          {raining && (
            <g>
              <line x1={1.6} y1={-8.5} x2={1.6} y2={-17.8} stroke="#4a525c" stroke-width={0.75} />
              <path d="M-5.2 -16.2 q6.8 -5.4 13.6 0 Z" fill={w.shirt} stroke="#ffffffaa" stroke-width={0.6} />
            </g>
          )}
        </g>
      </g>
    </g>
  );
}

/** Pejalan kaki yang mondar-mandir di trotoar (membawa payung saat hujan). */
export function Walkers({ raining = false }: { raining?: boolean }) {
  return <g>{WALKERS.map((w) => <Person key={w.id} w={w} raining={raining} />)}</g>;
}

const CLOUDS = [
  { top: 6, scale: 0.9, dur: 150, delay: -20 },
  { top: 13, scale: 0.7, dur: 190, delay: -90 },
  { top: 21, scale: 1.05, dur: 170, delay: -50 },
] as const;

/** Awan tipis yang melintas pelan di langit atas peta (siang saja). */
export function Clouds({ night }: { night: number }) {
  return (
    <div class="clouds" style={{ opacity: Math.max(0, 1 - night * 1.4) * 0.42 }} aria-hidden="true">
      {CLOUDS.map((c, i) => (
        <svg key={i} class="cloud" viewBox="0 0 120 50" width={120 * c.scale} height={50 * c.scale} style={`top:${c.top}%;animation-duration:${c.dur}s;animation-delay:${c.delay}s`}>
          <ellipse cx={34} cy={32} rx={28} ry={14} fill="#fff" />
          <ellipse cx={62} cy={24} rx={26} ry={18} fill="#fff" />
          <ellipse cx={88} cy={33} rx={24} ry={13} fill="#fff" />
        </svg>
      ))}
    </div>
  );
}

const SHADOWS = [
  { x: -8, y: 3, dur: 170, delay: -30, s: 1 },
  { x: -10, y: 11, dur: 210, delay: -120, s: 1.3 },
  { x: -7, y: 18, dur: 190, delay: -70, s: 0.9 },
] as const;

/** Bayangan awan yang lewat di tanah (di bawah bangunan); hilang saat malam lewat variabel CSS `--night`. */
export function CloudShadows() {
  return (
    <g pointer-events="none" class="cshadows">
      <defs>
        <radialGradient id="cshade"><stop offset="0" stop-color="#10202a" stop-opacity="0.2" /><stop offset="1" stop-color="#10202a" stop-opacity="0" /></radialGradient>
      </defs>
      {SHADOWS.map((c, i) => {
        const a = project(c.x, c.y);
        return (
          <g key={i} transform={`translate(${a.sx},${a.sy})`}>
            <g class="cshadow" style={`--dx:${24 * 32}px;--dy:${24 * 16}px;animation-duration:${c.dur}s;animation-delay:${c.delay}s`}>
              <ellipse cx={0} cy={0} rx={150 * c.s} ry={62 * c.s} fill="url(#cshade)" />
              <ellipse cx={70 * c.s} cy={14 * c.s} rx={96 * c.s} ry={40 * c.s} fill="url(#cshade)" />
            </g>
          </g>
        );
      })}
    </g>
  );
}

const FLOCKS = [
  { top: 13, dur: 52, delay: -10, s: 1, n: 3 },
  { top: 27, dur: 70, delay: -38, s: 0.8, n: 4 },
  { top: 8, dur: 84, delay: -60, s: 0.65, n: 2 },
] as const;

/** Kawanan burung melintas di atas peta saat siang yang tidak hujan. */
export function Birds({ night, rain }: { night: number; rain: number }) {
  const opacity = Math.max(0, 1 - night * 1.6) * Math.max(0, 1 - rain * 2.2);
  if (opacity < 0.05) return null;
  return (
    <div class="birds" style={{ opacity }} aria-hidden="true">
      {FLOCKS.map((f, i) => (
        <svg key={i} class="flock" viewBox="0 0 60 30" width={60 * f.s} height={30 * f.s} style={`top:${f.top}%;animation-duration:${f.dur}s;animation-delay:${f.delay}s`}>
          {Array.from({ length: f.n }, (_, k) => (
            <path key={k} class="bird" style={`animation-delay:${k * 0.18}s`} transform={`translate(${6 + k * 15},${8 + (k % 2) * 9})`} d="M0 0 q3.5 -5 7 0 q3.5 -5 7 0" fill="none" stroke="#2b3441" stroke-width={1.4} stroke-linecap="round" />
          ))}
        </svg>
      ))}
    </div>
  );
}
