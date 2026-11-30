import { project } from '../../engine/iso';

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
