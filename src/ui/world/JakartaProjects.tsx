import type { JSX } from 'preact';
import { points, project } from '../../engine/iso';

/** Taman Warga di kantong taman SCBD timur (x 46–50, y 10–13). */
export function TamanWarga(): JSX.Element {
  const lawn = points([[46.2, 10.2, 0.6], [49.8, 10.2, 0.6], [49.8, 12.8, 0.6], [46.2, 12.8, 0.6]]);
  const path = points([[47.6, 10.2, 0.8], [48.4, 10.2, 0.8], [48.4, 12.8, 0.8], [47.6, 12.8, 0.8]]);
  const gz = project(48, 11.5, 0);
  const benches: [number, number][] = [[46.8, 11.0], [46.8, 12.2], [49.2, 11.0], [49.2, 12.2]];
  const lamps: [number, number][] = [[47.3, 10.4], [48.7, 10.4], [47.3, 12.6], [48.7, 12.6]];
  const flowers: [number, number, string][] = [[46.6, 10.6, '#e76f51'], [49.4, 10.6, '#f4c95d'], [46.6, 12.5, '#c084fc'], [49.4, 12.5, '#fb7185']];
  const lbl = project(48, 11.5, 40);
  return (
    <g pointer-events="none" class="jkt-taman">
      <polygon points={lawn} fill="#7fcf8a" stroke="#4aa664" stroke-width={1} />
      <polygon points={path} fill="#e8dcc0" />
      {flowers.map(([x, y, c], i) => { const p = project(x, y, 1); return <g key={i} transform={`translate(${p.sx},${p.sy})`}><ellipse rx={5} ry={2.4} fill="#4aa664" /><circle cx={-1.5} cy={-1.5} r={1.4} fill={c} /><circle cx={1.8} cy={-0.8} r={1.4} fill={c} /></g>; })}
      {benches.map(([x, y], i) => { const p = project(x, y, 1); return <g key={i} transform={`translate(${p.sx},${p.sy})`}><rect x={-5} y={-3} width={10} height={2.4} fill="#7a4a2a" /><rect x={-4.4} y={-1} width={1.2} height={2.6} fill="#5a3418" /><rect x={3.2} y={-1} width={1.2} height={2.6} fill="#5a3418" /></g>; })}
      <g transform={`translate(${gz.sx},${gz.sy})`}>
        <ellipse cx={0} cy={1} rx={11} ry={4.4} fill="#00000025" />
        {[-7, 7].map((x) => <rect key={x} x={x - 0.7} y={-13} width={1.4} height={13} fill="#8a6040" />)}
        <polygon points="-11,-13 11,-13 0,-22" fill="#d9534f" stroke="#fff" stroke-width={0.6} />
        <rect x={-6} y={-4} width={12} height={1.8} fill="#7a4a2a" />
      </g>
      {lamps.map(([x, y], i) => { const p = project(x, y, 1); return <g key={i} transform={`translate(${p.sx},${p.sy})`}><rect x={-0.5} y={-13} width={1} height={13} fill="#4b5563" /><circle cy={-14} r={1.8} fill="#ffe9a0" /></g>; })}
      <g transform={`translate(${lbl.sx},${lbl.sy})`}>
        <rect x={-34} y={-8} width={68} height={12} rx={6} fill="#2f7d4f" stroke="#fff" stroke-width={0.8} />
        <text y={0.5} text-anchor="middle" font-size={5.4} font-weight={800} fill="#fff">🌳 TAMAN WARGA</text>
      </g>
    </g>
  );
}

/** Lapangan Futsal Warga di petak kosong Tebet (x 34–42, y 32–34). */
export function FutsalWarga(): JSX.Element {
  const court = points([[34.4, 32.2, 0.6], [41.6, 32.2, 0.6], [41.6, 33.8, 0.6], [34.4, 33.8, 0.6]]);
  const line = points([[34.7, 32.4, 0.8], [41.3, 32.4, 0.8], [41.3, 33.6, 0.8], [34.7, 33.6, 0.8]]);
  const midA = project(38, 32.4, 0.9), midB = project(38, 33.6, 0.9);
  const c = project(38, 33, 0.9);
  const goalA = project(34.7, 33, 0), goalB = project(41.3, 33, 0);
  const posts: [number, number][] = [[34.3, 32.1], [41.7, 32.1], [41.7, 33.9], [34.3, 33.9], [38, 32.1], [38, 33.9]];
  const lbl = project(38, 33, 34);
  return (
    <g pointer-events="none" class="jkt-futsal">
      <polygon points={court} fill="#3f9a6b" stroke="#2f7d4f" stroke-width={1} />
      <polygon points={line} fill="none" stroke="#fff" stroke-width={1} opacity={0.9} />
      <line x1={midA.sx} y1={midA.sy} x2={midB.sx} y2={midB.sy} stroke="#fff" stroke-width={1} opacity={0.9} />
      <ellipse cx={c.sx} cy={c.sy} rx={6} ry={3} fill="none" stroke="#fff" stroke-width={0.9} opacity={0.9} />
      {[goalA, goalB].map((g, i) => <g key={i} transform={`translate(${g.sx},${g.sy})`}><rect x={-1.4} y={-8} width={2.8} height={8} fill="none" stroke="#fff" stroke-width={0.9} /></g>)}
      {posts.map(([x, y], i) => { const p = project(x, y, 0.8); return <line key={i} x1={p.sx} y1={p.sy} x2={p.sx} y2={p.sy - 12} stroke="#9ca3af" stroke-width={0.9} />; })}
      <g transform={`translate(${lbl.sx},${lbl.sy})`}>
        <rect x={-46} y={-8} width={92} height={12} rx={6} fill="#1d5fa8" stroke="#fff" stroke-width={0.8} />
        <text y={0.5} text-anchor="middle" font-size={5.4} font-weight={800} fill="#fff">⚽ FUTSAL WARGA TEBET</text>
      </g>
    </g>
  );
}
