import type { JSX } from 'preact';
import { buildGrid, BUNTING_SPANS, WORLD_H, WORLD_W } from '../../data/world';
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
    <g transform={`translate(${x},${y})`} pointer-events="none" class="sway-soft">
      <line x1={0} y1={0} x2={0} y2={4} stroke="#6b5a46" stroke-width={0.8} />
      <rect x={-1.8} y={4} width={3.6} height={1.6} fill="#e9b949" />
      <ellipse cx={0} cy={9.6} rx={4.8} ry={4.4} fill={color} stroke="#00000030" stroke-width={0.5} />
      <rect x={-1.8} y={13.6} width={3.6} height={1.4} fill="#e9b949" />
      <line x1={0} y1={15} x2={0} y2={19} stroke="#e9b949" stroke-width={0.9} />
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

/** Kedalaman genangan menurut letak: makin ke selatan (dekat kanal) makin dalam dan banjir lebih dulu. */
export function floodDepth(y: number): number {
  return Math.max(0, Math.min(1, (y - 9) / 16));
}

let floodCache: JSX.Element | null = null;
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
      if ((x * 7 + y * 3) % 4 === 0) {
        const p = project(x + 0.3, y + 0.5, z + 0.2);
        out.push(<path key={`r${x}_${y}`} class="ripple" d={`M${p.sx} ${p.sy} q4 -2 8 0 t8 0`} stroke="#e8f6ff" stroke-width={1} fill="none" opacity={0.8} />);
      }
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
  const puddles: JSX.Element[] = [];
  if (rain > 0.25) {
    const g = buildGrid();
    for (let y = 0; y < WORLD_H; y++) for (let x = 0; x < WORLD_W; x++) {
      const c = g[y]![x];
      if (c !== '#' && c !== '=') continue;
      const h = (x * 131 + y * 71) % 11;
      if (h !== 0) continue;
      const p = project(x + 0.5, y + 0.5, 0.2);
      puddles.push(<ellipse key={`pd${x}_${y}`} cx={p.sx} cy={p.sy} rx={6 + rain * 6} ry={2.6 + rain * 2.4} fill="#9ecbe8" opacity={0.32 + rain * 0.25} />);
    }
  }
  return (
    <g style={`--wet:${rain.toFixed(2)}`}>
      <g opacity={Math.min(0.42, rain * 0.5)}>{wetCache}</g>
      {puddles}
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
