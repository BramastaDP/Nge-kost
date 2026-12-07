import type { JSX } from 'preact';
import { project } from '../../engine/iso';

/** Wisuda UGM berlangsung Februari, Mei, Agustus, dan November (sinkron dengan kejadian "wisuda" di cityEvents). */
export const WISUDA_MONTHS: readonly number[] = [2, 5, 8, 11];

export function isWisudaActive(month: number, hour: number): boolean {
  const h = ((hour % 24) + 24) % 24;
  return WISUDA_MONTHS.includes(month) && h >= 8 && h < 15;
}

const GRADS: [number, number, string][] = [[11.4, 13.7, '#1f2430'], [12.3, 14.0, '#1f2430'], [13.1, 13.7, '#1f2430'], [13.9, 14.0, '#1f2430'], [12.7, 14.6, '#1f2430']];
const BALLOONS: [number, number, string][] = [[10.9, 13.3, '#e76f51'], [11.1, 13.6, '#f4c95d'], [10.7, 13.7, '#2a9d8f'], [14.8, 13.4, '#8e6bbf'], [15.0, 13.8, '#e76f51']];

/** Suasana wisuda di depan Rektorat UGM: lulusan berjubah dan bertoga, buket, dan balon warna-warni. */
export function WisudaOverlay(): JSX.Element {
  return (
    <g pointer-events="none" class="wisuda-overlay">
      {BALLOONS.map(([x, y, c], i) => {
        const p = project(x, y, 0);
        return (
          <g key={`bl${i}`} transform={`translate(${p.sx},${p.sy})`}>
            <g class="kbounce-soft">
              <line x1={0} y1={0} x2={0} y2={-14} stroke="#ffffffaa" stroke-width={0.6} />
              <ellipse cx={0} cy={-19} rx={4.2} ry={5} fill={c} stroke="#00000030" stroke-width={0.5} />
              <ellipse cx={-1.4} cy={-20.6} rx={1.1} ry={1.5} fill="#ffffff80" />
            </g>
          </g>
        );
      })}
      {GRADS.map(([x, y, c], i) => {
        const p = project(x, y, 0);
        return (
          <g key={`gr${i}`} transform={`translate(${p.sx},${p.sy})`}>
            <ellipse cx={0} cy={1} rx={3} ry={1.3} fill="#00000025" />
            <rect x={-2.2} y={-9} width={4.4} height={9} rx={1.6} fill={c} />
            <circle cx={0} cy={-11} r={2.2} fill="#e8b88a" />
            <polygon points="-3.6,-12.3 0,-14.3 3.6,-12.3 0,-10.7" fill="#14171f" />
            <line x1={3} y1={-12.3} x2={3.6} y2={-9.5} stroke="#f4c95d" stroke-width={0.7} />
            {i % 2 === 0 && <circle cx={2.6} cy={-5} r={1.4} fill="#e76f51" />}
          </g>
        );
      })}
      {(() => {
        const p = project(12.7, 12.7, 38);
        return (
          <g transform={`translate(${p.sx},${p.sy})`}>
            <rect x={-26} y={-9} width={52} height={12} rx={3} fill="#1f2430" stroke="#f4c95d" stroke-width={1} />
            <text y={0} text-anchor="middle" font-size={6} font-weight={800} fill="#f4c95d">🎓 WISUDA UGM</text>
          </g>
        );
      })()}
    </g>
  );
}

export const isAbuActive = (abuUntilDay: number | undefined, elapsedDays: number): boolean => abuUntilDay !== undefined && elapsedDays <= abuUntilDay;

/** Hujan abu Merapi: kabut kelabu tipis dan butiran abu yang jatuh pelan di atas kota. */
export function AbuOverlay(): JSX.Element {
  const a = project(-6, -6), b = project(62, -6), c = project(62, 48), d = project(-6, 48);
  const grains = Array.from({ length: 36 }, (_, i) => {
    const x = (i * 7.3) % 52, y = (i * 11.9) % 38;
    const p = project(x, y, 22);
    return { sx: p.sx, sy: p.sy, delay: (i % 9) * 0.45, r: 0.9 + (i % 3) * 0.4 };
  });
  return (
    <g pointer-events="none">
      <polygon points={`${a.sx},${a.sy} ${b.sx},${b.sy} ${c.sx},${c.sy} ${d.sx},${d.sy}`} fill="#7b7b80" opacity={0.22} />
      {grains.map((g, i) => (
        <g key={i} transform={`translate(${g.sx},${g.sy})`}>
          <g class="rain-drop" style={`animation-delay:${g.delay}s;animation-duration:3.2s`}>
            <circle r={g.r} fill="#d8d6d2" opacity={0.85} />
          </g>
        </g>
      ))}
    </g>
  );
}
