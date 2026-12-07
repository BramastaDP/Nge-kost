import type { JSX } from 'preact';
import { buildGrid, BUNTING_SPANS, onWorldChange, WORLD_H, WORLD_W } from '../../data/world';
import type { SeasonId } from '../../data/calendar';
import { points, project, type Pt } from '../../engine/iso';
import { interaction } from './draw';

/** Titik-titik pada tali yang melorot di antara dua titik layar. */
function strand(a: Pt, b: Pt, n: number, sag: number): { x: number; y: number }[] {
  return Array.from({ length: n }, (_, i) => {
    const t = (i + 0.5) / n;
    return { x: a.sx + (b.sx - a.sx) * t, y: a.sy + (b.sy - a.sy) * t + sag * 4 * t * (1 - t) };
  });
}

const rope = (a: Pt, b: Pt, sag: number): string => `M${a.sx} ${a.sy} Q${(a.sx + b.sx) / 2} ${(a.sy + b.sy) / 2 + sag * 2} ${b.sx} ${b.sy}`;

/** Bendera segitiga merah-putih: tali dan umbul-umbul. */
function Bunting({ a, b, n = 12, sag = 7 }: { a: Pt; b: Pt; n?: number; sag?: number }) {
  return (
    <g pointer-events="none">
      <path d={rope(a, b, sag)} fill="none" stroke="#6b5a46" stroke-width={0.9} />
      {strand(a, b, n, sag).map((p, i) => (
        <polygon key={i} points={`${p.x - 3.3},${p.y} ${p.x + 3.3},${p.y} ${p.x},${p.y + 7.5}`} fill={i % 2 ? '#ffffff' : '#d9322f'} stroke="#00000022" stroke-width={0.4} />
      ))}
    </g>
  );
}

/** Untaian lampu kecil. */
function Lights({ a, b, n = 14, sag = 5, colors }: { a: Pt; b: Pt; n?: number; sag?: number; colors: string[] }) {
  return (
    <g pointer-events="none">
      <path d={rope(a, b, sag)} fill="none" stroke="#4a4a4a" stroke-width={0.8} />
      {strand(a, b, n, sag).map((p, i) => (
        <circle key={i} class="twinkle" style={`animation-delay:${(i % 5) * 0.35}s`} cx={p.x} cy={p.y + 1.6} r={1.9} fill={colors[i % colors.length]} stroke="#00000030" stroke-width={0.3} />
      ))}
    </g>
  );
}

function Lantern({ x, y, color = '#d9322f' }: { x: number; y: number; color?: string }) {
  return (
    <g transform={`translate(${x},${y})`} pointer-events="none">
      <g class="sway-soft">
        <line x1={0} y1={0} x2={0} y2={4} stroke="#6b5a46" stroke-width={0.8} />
        <rect x={-1.8} y={4} width={3.6} height={1.6} fill="#e9b949" />
        <ellipse cx={0} cy={9.6} rx={4.8} ry={4.4} fill={color} stroke="#00000030" stroke-width={0.5} />
        <rect x={-1.8} y={13.6} width={3.6} height={1.4} fill="#e9b949" />
        <line x1={0} y1={15} x2={0} y2={19} stroke="#e9b949" stroke-width={0.9} />
      </g>
    </g>
  );
}

function ChristmasTree({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x},${y})`} pointer-events="none">
      <ellipse cx={0} cy={1} rx={7} ry={2.4} fill="#00000025" />
      <rect x={-1.4} y={-5} width={2.8} height={5} fill="#7a5233" />
      <polygon points="0,-30 -8,-12 8,-12" fill="#2f8a4f" />
      <polygon points="0,-24 -10,-6 10,-6" fill="#3a9a5a" />
      <polygon points="0,-19 -12,-3 12,-3" fill="#46ab66" />
      <polygon points="0,-36 1.6,-31.5 6,-31.5 2.4,-28.8 3.8,-24.5 0,-27.2 -3.8,-24.5 -2.4,-28.8 -6,-31.5 -1.6,-31.5" fill="#f4c95d" stroke="#d49a22" stroke-width={0.4} />
      {[[-4, -14, '#d9322f'], [4, -10, '#5b9bd5'], [-6, -6, '#f4c95d'], [1, -20, '#d9322f'], [7, -5, '#9a6bd0']].map(([bx, by, c], i) => (
        <circle key={i} class="twinkle" style={`animation-delay:${i * 0.3}s`} cx={bx as number} cy={by as number} r={1.5} fill={c as string} />
      ))}
    </g>
  );
}

function Flag({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x},${y})`} pointer-events="none">
      <rect x={-0.7} y={-30} width={1.4} height={30} fill="#9aa4ab" />
      <g class="flag-wave">
        <rect x={0.7} y={-30} width={15} height={5} fill="#d9322f" />
        <rect x={0.7} y={-25} width={15} height={5} fill="#ffffff" stroke="#00000022" stroke-width={0.3} />
      </g>
      <circle cx={0} cy={-30.5} r={1.1} fill="#e9b949" />
    </g>
  );
}

/** Hiasan musim perayaan di kost: 17-an, Ramadan, Lebaran, Natal, Imlek. */
export function SeasonDecor({ fp, H, festive }: { fp: { x: number; y: number; w: number; d: number }; H: number; festive: SeasonId[] }) {
  if (festive.length === 0) return null;
  const a = project(fp.x, fp.y + fp.d, H - 3);
  const b = project(fp.x + fp.w, fp.y + fp.d, H - 3);
  const out: JSX.Element[] = [];
  const has = (s: SeasonId): boolean => festive.includes(s);
  if (has('agustusan')) {
    out.push(<Bunting key="bunting" a={a} b={b} n={Math.max(10, fp.w * 4)} />);
    const pole = project(fp.x + fp.w + 0.12, fp.y + fp.d, 0);
    out.push(<Flag key="flag" x={pole.sx} y={pole.sy} />);
  }
  if (has('ramadan') || has('lebaran')) {
    out.push(<Lights key="lamps" a={a} b={b} n={Math.max(12, fp.w * 5)} colors={['#ffd56a', '#ffb84a']} />);
    out.push(<Lantern key="fanous" x={a.sx + 14} y={a.sy + 2} color="#e9a23b" />);
    if (has('lebaran')) {
      for (const t of [0.35, 0.65]) {
        const x = a.sx + (b.sx - a.sx) * t;
        const y = a.sy + (b.sy - a.sy) * t + 6;
        out.push(<polygon key={`kt${t}`} points={`${x},${y} ${x + 4},${y + 6} ${x},${y + 12} ${x - 4},${y + 6}`} fill="#3a9a5a" stroke="#1f6b3a" stroke-width={0.6} />);
      }
    }
  }
  if (has('natal')) {
    out.push(<Lights key="xlights" a={a} b={b} n={Math.max(12, fp.w * 5)} colors={['#d9322f', '#3a9a5a', '#f4c95d', '#5b9bd5']} />);
    const tr = project(fp.x + fp.w + 0.55, fp.y + fp.d + 0.5, 0);
    out.push(<ChristmasTree key="tree" x={tr.sx} y={tr.sy} />);
  }
  if (has('imlek')) {
    for (const t of [0.12, 0.5, 0.88]) {
      const x = a.sx + (b.sx - a.sx) * t;
      const y = a.sy + (b.sy - a.sy) * t;
      out.push(<Lantern key={`il${t}`} x={x} y={y} />);
    }
  }
  return <g pointer-events="none">{out}</g>;
}

/** Umbul-umbul di seberang jalan utama saat 17-an. */
export function StreetBunting() {
  return (
    <g>
      {BUNTING_SPANS.map(([a, b], i) => (
        <Bunting key={i} a={project(a[0], a[1], 30)} b={project(b[0], b[1], 30)} n={Math.max(8, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) * 4))} sag={8} />
      ))}
    </g>
  );
}

/** Kedalaman genangan menurut letak: makin dekat Kanal Banjir (utara maupun selatan) makin dalam. */
export function floodDepth(y: number): number {
  if (y >= 30) return Math.max(0, Math.min(1, (40 - y) / 12));
  return Math.max(0, Math.min(1, (y - 9) / 16));
}

let floodCache: JSX.Element | null = null;
onWorldChange(() => { floodCache = null; wetCache = null; });
/** Genangan saat banjir: bertingkat, paling dalam di dekat Kanal Banjir; ikut merendam halaman dan paving di dataran rendah. */
export function FloodWater() {
  if (floodCache) return floodCache;
  const g = buildGrid();
  const out: JSX.Element[] = [];
  for (let y = 0; y < WORLD_H; y++) {
    for (let x = 0; x < WORLD_W; x++) {
      const c = g[y]![x];
      const lowland = y >= 17 && (c === '.' || c === 'p' || c === 'g' || c === 's');
      if (c !== '#' && c !== '=' && c !== 'b' && c !== 'c' && !lowland) continue;
      const depth = floodDepth(y);
      if (depth <= 0.02) continue;
      const z = 0.8 + depth * 1.6;
      out.push(<polygon key={`f${x}_${y}`} points={points([[x, y, z], [x + 1, y, z], [x + 1, y + 1, z], [x, y + 1, z]])} fill={depth > 0.6 ? '#5da0c7' : '#6fb1d6'} opacity={0.3 + depth * 0.4} />);
    }
  }
  floodCache = <g pointer-events="none">{out}</g>;
  return floodCache;
}

let wetCache: JSX.Element | null = null;
/** Aspal basah saat hujan: lapisan gelap kebiruan di semua jalan dan trotoar, plus genangan kecil yang melebar menurut deras hujan. */
export function WetRoads({ rain }: { rain: number }) {
  if (!wetCache) {
    const g = buildGrid();
    let road = '', walk = '';
    const quad = (x: number, y: number): string => {
      const p = [project(x, y), project(x + 1, y), project(x + 1, y + 1), project(x, y + 1)];
      return `M${p.map((q) => `${q.sx.toFixed(1)} ${q.sy.toFixed(1)}`).join('L')}Z`;
    };
    for (let y = 0; y < WORLD_H; y++) for (let x = 0; x < WORLD_W; x++) {
      const c = g[y]![x];
      if (c === '#' || c === 'b') road += quad(x, y);
      else if (c === '=' || c === 'c') walk += quad(x, y);
    }
    wetCache = (
      <g pointer-events="none">
        <path class="wet-road" d={road} fill="#1c3550" />
        <path class="wet-walk" d={walk} fill="#3a5a78" />
      </g>
    );
  }
  return (
    <g style={`--wet:${rain.toFixed(2)}`}>
      <g opacity={Math.min(0.42, rain * 0.5)}>{wetCache}</g>
    </g>
  );
}

export interface MarkerCounts { events: number; prospects: number; overdue: number }

export interface Marker { id: 'pesan' | 'calon' | 'keuangan'; count: number; color: string; glyph: string }

/** Penanda di atas kost: kejadian menunggu jawaban, calon penghuni, tagihan telat. */
export function markersOf(c: MarkerCounts): Marker[] {
  const out: Marker[] = [];
  if (c.events > 0) out.push({ id: 'pesan', count: c.events, color: '#e76f51', glyph: '!' });
  if (c.prospects > 0) out.push({ id: 'calon', count: c.prospects, color: '#2a9d8f', glyph: '+' });
  if (c.overdue > 0) out.push({ id: 'keuangan', count: c.overdue, color: '#d9a21b', glyph: 'Rp' });
  return out;
}

export function KostMarkers({ fp, H, counts, onOpen }: { fp: { x: number; y: number; w: number; d: number }; H: number; counts: MarkerCounts; onOpen: (sheet: Marker['id']) => void }) {
  const list = markersOf(counts);
  if (list.length === 0) return null;
  const c = project(fp.x + fp.w / 2, fp.y + fp.d / 2, H);
  const gap = 30;
  const x0 = c.sx - ((list.length - 1) * gap) / 2;
  return (
    <g>
      {list.map((m, i) => (
        <g key={m.id} transform={`translate(${x0 + i * gap},${c.sy - 70})`} class="tap" onClick={() => { if (!interaction.moved) onOpen(m.id); }}>
          <g class="kbounce" style={`animation-delay:${i * 0.25}s`}>
            <ellipse cx={0} cy={26} rx={7} ry={2.2} fill="#00000030" />
            <polygon points="-5,17 5,17 0,25" fill={m.color} stroke="#fff" stroke-width={1.2} stroke-linejoin="round" />
            <circle cx={0} cy={8} r={12} fill={m.color} stroke="#fff" stroke-width={2} />
            <text y={m.glyph === 'Rp' ? 11.5 : 13} text-anchor="middle" font-size={m.glyph === 'Rp' ? 9 : 16} font-weight={900} fill="#fff">{m.glyph}</text>
            {m.count > 1 && (
              <g transform="translate(9,-3)">
                <circle r={6.2} fill="#2b3441" stroke="#fff" stroke-width={1.2} />
                <text y={2.6} text-anchor="middle" font-size={7.5} font-weight={800} fill="#fff">{m.count > 9 ? '9+' : m.count}</text>
              </g>
            )}
          </g>
        </g>
      ))}
    </g>
  );
}

/** Suasana Car Free Day (CFD) Minggu pagi di Jl. Sudirman: kerucut pembatas, pelari/pesepeda, dan gapura CFD. */
export function CfdOverlay() {
  const archL = project(16.5, 13.8, 0);
  const archR = project(16.5, 17.1, 0);
  const archMid = project(16.5, 15.45, 22);
  const runners: [number, number, string, number][] = [
    [6.5, 14.4, '#e76f51', 0],
    [11.2, 16.4, '#2a9d8f', 0.4],
    [14.8, 14.5, '#f4a261', 0.8],
    [19.2, 16.5, '#3b82f6', 1.1],
    [24.4, 14.5, '#ec4899', 0.3],
    [28.2, 16.4, '#10b981', 0.7],
  ];
  const cones: [number, number][] = [[8.6, 14.2], [8.6, 16.8], [19.6, 14.2], [19.6, 16.8], [22.4, 14.2], [22.4, 16.8]];
  return (
    <g pointer-events="none">
      {cones.map(([x, y], i) => {
        const p = project(x, y);
        return (
          <g key={`cone_${i}`} transform={`translate(${p.sx},${p.sy})`}>
            <ellipse cx={0} cy={1} rx={3.2} ry={1.4} fill="#00000028" />
            <polygon points="-2.5,1 2.5,1 0,-5.5" fill="#f97316" stroke="#c2410c" stroke-width={0.4} />
            <line x1={-1.2} y1={-1.8} x2={1.2} y2={-1.8} stroke="#fff" stroke-width={0.9} />
          </g>
        );
      })}
      {runners.map(([x, y, shirt, d], i) => {
        const p = project(x, y);
        return (
          <g key={`cfd_r_${i}`} transform={`translate(${p.sx},${p.sy})`}>
            <g class="cfd-jog" style={`animation-delay:${d}s`}>
              <ellipse cx={0} cy={1.2} rx={4.2} ry={1.5} fill="#00000026" />
              <line x1={-1.5} y1={-2} x2={-2.8} y2={0.8} stroke="#2b3441" stroke-width={1.2} />
              <line x1={1.5} y1={-2} x2={2.8} y2={0.6} stroke="#2b3441" stroke-width={1.2} />
              <rect x={-2.2} y={-7.5} width={4.4} height={5.6} rx={1.6} fill={shirt} />
              <circle cx={0} cy={-9.6} r={2} fill="#f1c29b" />
            </g>
          </g>
        );
      })}
      <line x1={archL.sx} y1={archL.sy} x2={archL.sx} y2={archL.sy - 20} stroke="#2a9d8f" stroke-width={2.4} />
      <line x1={archR.sx} y1={archR.sy} x2={archR.sx} y2={archR.sy - 20} stroke="#2a9d8f" stroke-width={2.4} />
      <path d={`M${archL.sx} ${archL.sy - 20} Q${archMid.sx} ${archMid.sy - 14} ${archR.sx} ${archR.sy - 20}`} fill="none" stroke="#2a9d8f" stroke-width={3.6} />
      <g transform={`translate(${archMid.sx},${archMid.sy - 14})`}>
        <rect x={-28} y={-7} width={56} height={12} rx={6} fill="#1f7a70" stroke="#fff" stroke-width={1} />
        <text y={1.5} text-anchor="middle" font-size={5.8} font-weight={900} fill="#fff">🏃 CAR FREE DAY</text>
      </g>
    </g>
  );
}

/** Pasar Malam akhir pekan di Lapangan Gang Mawar (x: 0..4, y: 19..23): tenda warna-warni, untaian lampu, dan bianglala mini. */
export function NightMarketOverlay() {
  const tents: [number, number, string][] = [
    [0.9, 20.0, '#e63946'],
    [2.9, 19.9, '#f4a261'],
    [0.9, 22.1, '#2a9d8f'],
    [2.9, 22.0, '#8e6bbf'],
  ];
  const center = project(2.0, 21.0, 0);
  const wheel = project(1.95, 20.6, 16);
  const la = project(0.3, 19.4, 14);
  const lb = project(3.7, 22.5, 14);
  const lc = project(3.7, 19.4, 14);
  const ld = project(0.3, 22.5, 14);
  return (
    <g pointer-events="none">
      <ellipse cx={center.sx} cy={center.sy} rx={66} ry={34} fill="#ffd166" opacity={0.16} />
      {tents.map(([x, y, col], i) => {
        const p = project(x, y);
        return (
          <g key={`pm_t_${i}`} transform={`translate(${p.sx},${p.sy})`}>
            <ellipse cx={0} cy={2} rx={12} ry={4.2} fill="#00000030" />
            <rect x={-9} y={-11} width={1.2} height={11} fill="#8a6040" />
            <rect x={7.8} y={-11} width={1.2} height={11} fill="#8a6040" />
            <rect x={-9} y={-6} width={18} height={5} rx={0.8} fill="#fff3d6" stroke="#a06c45" stroke-width={0.6} />
            <polygon points="-11,-11 11,-11 0,-18" fill={col} stroke="#fff" stroke-width={0.7} />
            <circle class="twinkle" style={`animation-delay:${i * 0.3}s`} cx={0} cy={-18.5} r={1.8} fill="#ffe9a0" />
          </g>
        );
      })}
      <g transform={`translate(${wheel.sx},${wheel.sy})`}>
        <line x1={-7} y1={14} x2={0} y2={0} stroke="#cbd5e1" stroke-width={1.6} />
        <line x1={7} y1={14} x2={0} y2={0} stroke="#cbd5e1" stroke-width={1.6} />
        <g class="ferris-spin">
          <circle cx={0} cy={0} r={11} fill="none" stroke="#f4c95d" stroke-width={1.4} />
          {[0, 60, 120, 180, 240, 300].map((deg, idx) => {
            const rad = (deg * Math.PI) / 180;
            const gx = Math.cos(rad) * 11;
            const gy = Math.sin(rad) * 11;
            return (
              <g key={`sp_${idx}`}>
                <line x1={0} y1={0} x2={gx} y2={gy} stroke="#e2e8f0" stroke-width={0.7} />
                <circle cx={gx} cy={gy} r={2.2} fill={['#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#ec4899', '#a855f7'][idx]!} stroke="#fff" stroke-width={0.5} />
              </g>
            );
          })}
        </g>
        <circle cx={0} cy={0} r={2} fill="#fff" />
      </g>
      <Lights a={la} b={lb} n={10} sag={4} colors={['#ff595e', '#ffca3a', '#8ac926', '#1982c4']} />
      <Lights a={lc} b={ld} n={10} sag={4} colors={['#ffca3a', '#ff595e', '#c77dff', '#5efce8']} />
    </g>
  );
}
