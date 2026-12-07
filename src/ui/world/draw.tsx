import type { JSX } from 'preact';
import { DagoKost, TunjunganKost } from './CityKosts';
import { JogloKost, type PondokActivityKind } from './JogloKost';
import { AngkringanPlaza, AngkringanStall, JogloHall, SawahSaung, Scarecrow, YogyaMonument } from './YogyaLandmarks';
import { boxFaces, depthKey, points, project, shade } from '../../engine/iso';
import {
  BUILDINGS, GUARD_POST, LOTS, PARKED, PARKING, STAFF_SPOTS, POLES, SIGNALS, STALLS, TREES, WIRES, WORLD_H, WORLD_W, activeWorldId, buildGrid, lampPositions, propList, roadAxis, solidFootprints,
  type Landmark, type Prop, type Walker, type WorldBuilding,
} from '../../data/world';
import { hashStr } from '../scene/activity';
import { cityThemeOf } from '../../data/cityThemes';
import type { BranchRoom, CityId } from '../../engine/types';
import { walkerItems } from './walkers';
import { registerSignal } from './vehicles';
import { registerStall, registerTower } from './ambient';
import { NORTH_BUILDINGS, NORTH_EXTRA_TREES } from './jakartaInfo';

export const GROUND = {
  grass: ['#9bd37a', '#93cb72'], sidewalk: '#ebe6d8', road: '#4b4f58', water: '#6fa39a', sand: '#cfd3cb',
  dirt: '#b98a5c', park: ['#7fbf66', '#78b860'], field: '#58ad66', locked: '#5f6872', plate: '#8b6a4b',
  paving: ['#d9d5cb', '#d2cec4'], busway: '#9a4e47',
} as const;

/** Penghubung klik di peta ke logika permainan; diisi oleh WorldMap. */
export const interaction = {
  moved: false,
  onBuilding: (_b: WorldBuilding) => {},
  onLot: (_id: string) => {},
  onParking: () => {},
  onBranch: () => {},
};

/** Lahan milik pemain & status kawasan live (diisi WorldMap). */
export const ownership: {
  byLot: Record<string, string | null>;
  levelByLot: Record<string, number>;
  incomeByLot: Record<string, number>;
  promoRivals: Set<string>;
  warnetLinked: boolean;
  activePromoName: string | null;
  ownedLandmarks: Set<'bioskop' | 'jembatan' | 'embung'>;
} = {
  byLot: {},
  levelByLot: {},
  incomeByLot: {},
  promoRivals: new Set(),
  warnetLinked: false,
  activePromoName: null,
  ownedLandmarks: new Set(),
};

const tap = (fn: () => void) => () => {
  if (!interaction.moved) fn();
};

/**
 * Tanah digambar dengan sangat sedikit elemen: semua petak sewarna digabung menjadi satu <path>, begitu juga semua garis
 * (marka jalan, tepi trotoar, rumput). Dulu ±3.000 elemen terpisah; kini puluhan, sehingga penataan gaya dan penggambaran
 * di HP jauh lebih ringan.
 */
export function Ground({ unlockedNorth = false, cityId }: { unlockedNorth?: boolean; cityId?: CityId }) {
  const theme = cityThemeOf(cityId);
  const g = buildGrid();
  const solid = solidFootprints();
  const th = 16;
  const fills = new Map<string, string>();
  const lines = new Map<string, string>();
  const dots = new Map<string, string>();
  const ripples: JSX.Element[] = [];
  const fmt = (n: number): string => (Math.round(n * 10) / 10).toString();
  const tile = (x: number, y: number, fill: string): void => {
    const p = [project(x, y), project(x + 1, y), project(x + 1, y + 1), project(x, y + 1)];
    fills.set(fill, (fills.get(fill) ?? '') + `M${fmt(p[0]!.sx)} ${fmt(p[0]!.sy)}L${fmt(p[1]!.sx)} ${fmt(p[1]!.sy)}L${fmt(p[2]!.sx)} ${fmt(p[2]!.sy)}L${fmt(p[3]!.sx)} ${fmt(p[3]!.sy)}Z`);
  };
  const line = (a: [number, number], b: [number, number], opacity: number, width: number, color = '#fff'): void => {
    const p = project(a[0], a[1]);
    const q = project(b[0], b[1]);
    const key = `${color}|${width}|${opacity}`;
    lines.set(key, (lines.get(key) ?? '') + `M${fmt(p.sx)} ${fmt(p.sy)}L${fmt(q.sx)} ${fmt(q.sy)}`);
  };
  const out: JSX.Element[] = [
    <polygon key="island-shadow" points={points([[0.4, WORLD_H + 0.5, -th - 6], [WORLD_W + 0.5, WORLD_H + 0.5, -th - 6], [WORLD_W + 0.5, 0.4, -th - 6], [0.4, 0.4, -th - 6]])} fill="#0e1c24" opacity={0.18} />,
    <polygon key="plate-l" points={points([[0, WORLD_H, 0], [WORLD_W, WORLD_H, 0], [WORLD_W, WORLD_H, -th], [0, WORLD_H, -th]])} fill={shade(GROUND.plate, 0.95)} />,
    <polygon key="plate-r" points={points([[WORLD_W, 0, 0], [WORLD_W, WORLD_H, 0], [WORLD_W, WORLD_H, -th], [WORLD_W, 0, -th]])} fill={shade(GROUND.plate, 0.78)} />,
  ];
  for (let sdiag = 0; sdiag <= WORLD_W + WORLD_H - 2; sdiag++) {
    for (let y = 0; y < WORLD_H; y++) {
      const x = sdiag - y;
      if (x < 0 || x >= WORLD_W) continue;
      const c = g[y]![x]!;
      const alt = (x + y) % 2;
      switch (c) {
        case '#': {
          tile(x, y, GROUND.road);
          const ax = roadAxis(g, x, y);
          if (ax === 'cross') {
            for (const k of [0.2, 0.4, 0.6, 0.8]) {
              line([x + k, y + 0.04], [x + k, y + 0.28], 0.8, 2);
              line([x + 0.04, y + k], [x + 0.28, y + k], 0.8, 2);
            }
          } else if (ax === 'x') {
            line([x + 0.25, y + 0.5], [x + 0.75, y + 0.5], 0.78, 1.6);
            line([x, y + 0.06], [x + 1, y + 0.06], 0.2, 0.9);
            line([x, y + 0.94], [x + 1, y + 0.94], 0.2, 0.9);
          } else {
            line([x + 0.5, y + 0.25], [x + 0.5, y + 0.75], 0.78, 1.6);
            line([x + 0.06, y], [x + 0.06, y + 1], 0.2, 0.9);
            line([x + 0.94, y], [x + 0.94, y + 1], 0.2, 0.9);
          }
          break;
        }
        case '=': {
          tile(x, y, alt ? GROUND.sidewalk : '#e5dfd0');
          if (g[y + 1]?.[x] === '#') line([x, y + 0.98], [x + 1, y + 0.98], 0.45, 1.1, '#bbb39f');
          if (g[y]?.[x + 1] === '#') line([x + 0.98, y], [x + 0.98, y + 1], 0.45, 1.1, '#bbb39f');
          break;
        }
        case '~': {
          tile(x, y, theme.water);
          if (g[y - 1]?.[x] === 's') line([x, y + 0.06], [x + 1, y + 0.06], 0.52, 1.5, '#dff3fc');
          if (g[y + 1]?.[x] === 's') line([x, y + 0.94], [x + 1, y + 0.94], 0.42, 1.3, '#cfe8f5');
          if (g[y]?.[x - 1] === 's') line([x + 0.06, y], [x + 0.06, y + 1], 0.5, 1.4, '#d9effb');
          const wh = hashStr(`w${x}_${y}`);
          if (wh % 3 === 0) {
            const p = project(x + 0.28, y + 0.48);
            ripples.push(
              <path
                key={`wv${x}_${y}`}
                class="ripple"
                style={`animation-delay:${-((wh % 7) * 0.55).toFixed(2)}s`}
                d={`M${fmt(p.sx)} ${fmt(p.sy)} q4 -2 8 0 t8 0`}
                stroke="#e8f7ff"
                stroke-width={1.05}
                fill="none"
                opacity={0.48}
              />,
            );
          }
          break;
        }
        case 's': tile(x, y, GROUND.sand); break;
        case 'c': tile(x, y, theme.paving[alt]!); break;
        case 'b': {
          // jalur Transjakarta: aspal merah bata bergaris putih, terpisah dari lajur umum
          tile(x, y, GROUND.busway);
          line([x, y + 0.08], [x + 1, y + 0.08], 0.55, 1.1);
          line([x, y + 0.92], [x + 1, y + 0.92], 0.55, 1.1);
          break;
        }
        case 'd': tile(x, y, GROUND.dirt); break;
        case 'p': {
          tile(x, y, shade(theme.park[alt]!, 0.97 + (hashStr(`pt${x}_${y}`) % 7) / 100));
          const ph = hashStr(`pf${x}_${y}`);
          if (ph % 3 === 0 && !solid.some((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.d)) {
            const fp = project(x + 0.35 + ((ph >> 2) % 3) * 0.14, y + 0.35 + ((ph >> 5) % 3) * 0.14);
            const col = ['#f6a6c1', '#ffd76b', '#ffffff', '#e88d67'][(ph >> 7) % 4]!;
            const r = 1.25;
            dots.set(col, (dots.get(col) ?? '') + `M${fmt(fp.sx - r)} ${fmt(fp.sy)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`);
          }
          break;
        }
        case 'g': tile(x, y, GROUND.field); break;
        case 'w': {
          // sawah khas Sleman/Yogya: 3 fase tanam (bajak berair, padi muda hijau, padi menguning panen) dalam petak 3×2 berpematang
          const plot = hashStr(`plot_${Math.floor(x / 3)}_${Math.floor(y / 2)}`) % 4;
          const wh = hashStr(`sw${x}_${y}`);
          if (plot === 0) {
            // petak bajak berair memantulkan langit + bibit padi muda
            tile(x, y, alt ? '#8ab995' : '#82b08d');
            line([x + 0.16, y + 0.45], [x + 0.78, y + 0.45], 0.48, 1.1, '#d9f4fa');
            for (let k = 0; k < 2; k++) {
              const gp = project(x + 0.25 + k * 0.42, y + 0.35 + ((wh >> (k * 3)) % 3) * 0.14);
              lines.set('#4c8f41|0.75|0.85|round', (lines.get('#4c8f41|0.75|0.85|round') ?? '') + `M${fmt(gp.sx)} ${fmt(gp.sy)}l.2 -2.2M${fmt(gp.sx + 1.8)} ${fmt(gp.sy + 0.4)}l-.2 -2.1`);
            }
          } else if (plot === 3) {
            // padi menguning siap panen
            tile(x, y, alt ? '#dac963' : '#d0be57');
            for (let k = 0; k < 3; k++) {
              const gp = project(x + 0.2 + ((wh >> (k * 3)) % 5) * 0.13, y + 0.24 + ((wh >> (k * 3 + 1)) % 5) * 0.13);
              lines.set('#9e7821|0.85|0.9|round', (lines.get('#9e7821|0.85|0.9|round') ?? '') + `M${fmt(gp.sx - 1.5)} ${fmt(gp.sy)}q.6 -2.6 1.5 -2.9M${fmt(gp.sx)} ${fmt(gp.sy)}q.3 -3 1.2 -3.3M${fmt(gp.sx + 1.5)} ${fmt(gp.sy)}q0 -2.4 .9 -2.7`);
            }
          } else {
            // padi hijau subur
            tile(x, y, alt ? '#b7d970' : '#aad064');
            for (let k = 0; k < 3; k++) {
              const gp = project(x + 0.22 + ((wh >> (k * 3)) % 5) * 0.12, y + 0.25 + ((wh >> (k * 3 + 1)) % 5) * 0.12);
              lines.set('#4f8a3b|0.8|0.9|round', (lines.get('#4f8a3b|0.8|0.9|round') ?? '') + `M${fmt(gp.sx - 1.6)} ${fmt(gp.sy)}q.4 -2.4 .8 -2.8M${fmt(gp.sx)} ${fmt(gp.sy)}q0 -3 .3 -3.4M${fmt(gp.sx + 1.6)} ${fmt(gp.sy)}q-.4 -2.4 -.8 -2.8`);
            }
          }
          // pematang lebih tegas di batas petak sawah 3×2
          const bundY = y % 2 === 0;
          const bundX = x % 3 === 0;
          line([x, y + 0.04], [x + 1, y + 0.04], bundY ? 0.72 : 0.34, bundY ? 1.8 : 0.9, bundY ? '#7c8f47' : '#7a9a4a');
          line([x + 0.04, y], [x + 0.04, y + 1], bundX ? 0.72 : 0.34, bundX ? 1.8 : 0.9, bundX ? '#7c8f47' : '#7a9a4a');
          break;
        }
        case 'x': {
          const isNorthLot = unlockedNorth && LOTS.some((l) => l.requiresNorth && x >= l.x && x < l.x + l.w && y >= l.y && y < l.y + l.d);
          tile(x, y, isNorthLot ? GROUND.dirt : unlockedNorth ? (alt ? '#c4ddb2' : '#cde4bc') : GROUND.locked);
          break;
        }
        default: {
          // Nada rumput sedikit berbeda tiap petak supaya tidak tampak seperti papan catur.
          tile(x, y, shade(theme.grass[alt]!, 0.96 + (hashStr(`gt${x}_${y}`) % 9) / 100));
          const hh = hashStr(`gd${x}_${y}`);
          if (hh % 4 === 0 && !solid.some((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.d)) {
            const gp = project(x + 0.25 + ((hh >> 3) % 5) / 10, y + 0.3 + ((hh >> 6) % 4) / 10);
            lines.set('#5aa85c|0.9|1|round', (lines.get('#5aa85c|0.9|1|round') ?? '') + `M${fmt(gp.sx - 2.4)} ${fmt(gp.sy)}q.6 -3 1 -3.6M${fmt(gp.sx)} ${fmt(gp.sy)}q0 -4 .4 -4.6M${fmt(gp.sx + 2.4)} ${fmt(gp.sy)}q-.4 -3 -.8 -3.4`);
            if (hh % 8 === 0) {
              const col = ['#f08fb0', '#f6d36b', '#ffffff', '#c7a0e8'][(hh >> 5) % 4]!;
              const cx = gp.sx + 3.2, cy = gp.sy - 1.4, r = 1.1;
              dots.set(col, (dots.get(col) ?? '') + `M${fmt(cx - r)} ${fmt(cy)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`);
            }
          }
        }
      }
    }
  }
  for (const [fill, d] of fills) out.push(<path key={`f${fill}`} d={d} fill={fill} stroke={fill} stroke-width={0.9} stroke-linejoin="round" />);
  for (const [key, d] of lines) {
    const [color, width, opacity, cap] = key.split('|');
    out.push(<path key={`l${key}`} d={d} fill="none" stroke={color} stroke-width={Number(width)} opacity={Number(opacity)} stroke-linecap={cap === 'round' ? 'round' : undefined} />);
  }
  for (const [col, d] of dots) out.push(<path key={`d${col}`} d={d} fill={col} />);
  out.push(...ripples);
  // Lintasan jogging terakota di Taman Tebet Eco Park (utara & selatan) + perahu kecil di Kanal Banjir (khusus peta Jakarta)
  if (activeWorldId() === 'jakarta') {
    out.push(
      <polygon
        key="ecopark-track-n"
        points={points([[23.5, 32.35, 0], [32.5, 32.35, 0], [32.5, 33.65, 0], [23.5, 33.65, 0]])}
        fill="none"
        stroke="#d9895b"
        stroke-width={2.1}
        stroke-linejoin="round"
        opacity={0.78}
      />,
      <polygon
        key="ecopark-track-s"
        points={points([[23.6, 37.35, 0], [33.4, 37.35, 0], [33.4, 39.55, 0], [23.6, 39.55, 0]])}
        fill="none"
        stroke="#d9895b"
        stroke-width={2.1}
        stroke-linejoin="round"
        opacity={0.78}
      />,
    );
    for (const [bx, by, col] of [[12.6, 28.4, '#e67e22'], [32.8, 28.6, '#2a9d8f']] as const) {
      const bp = project(bx, by);
      out.push(
        <g key={`boat_${bx}`} transform={`translate(${bp.sx.toFixed(1)},${bp.sy.toFixed(1)})`} pointer-events="none">
          {/* animasi di <g> dalam: animasi CSS ber-transform menimpa atribut transform, jadi tak boleh sekelas dengan translate posisi */}
          <g class="bob-soft">
            <ellipse cx={0} cy={2.4} rx={11} ry={3.2} fill="#e8f7ff" opacity={0.32} />
            <path d="M-9 0 L-5.5 3.6 L5.5 3.6 L9 0 L5.5 -2.2 L-5.5 -2.2 Z" fill={col} stroke="#1d3540" stroke-width={0.6} />
            <rect x={-3.4} y={-2} width={6.8} height={2.4} rx={0.6} fill="#f7efe1" />
            <circle cx={0.8} cy={-3.4} r={1.35} fill="#f3c69f" />
            <rect x={-0.6} y={-2.2} width={2.8} height={2.4} rx={0.6} fill="#f4c20d" />
          </g>
        </g>,
      );
    }
  }
  // garis lapangan: tiap area 'g' terhubung digambar kotak lapangan, garis tengah, dan lingkaran tengahnya sendiri
  const seenField = new Set<string>();
  let fieldIdx = 0;
  for (let sy = 0; sy < WORLD_H; sy++) {
    for (let sx = 0; sx < WORLD_W; sx++) {
      if (g[sy]![sx] !== 'g' || seenField.has(`${sx},${sy}`)) continue;
      let fx0 = sx, fy0 = sy, fx1 = sx + 1, fy1 = sy + 1;
      const q: [number, number][] = [[sx, sy]];
      seenField.add(`${sx},${sy}`);
      while (q.length > 0) {
        const [cx, cy] = q.pop()!;
        fx0 = Math.min(fx0, cx); fy0 = Math.min(fy0, cy);
        fx1 = Math.max(fx1, cx + 1); fy1 = Math.max(fy1, cy + 1);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          const nx = cx + dx, ny = cy + dy;
          if (g[ny]?.[nx] === 'g' && !seenField.has(`${nx},${ny}`)) { seenField.add(`${nx},${ny}`); q.push([nx, ny]); }
        }
      }
      const id = fieldIdx++;
      out.push(<polygon key={`fieldline_${id}`} points={points([[fx0 + 0.3, fy0 + 0.3, 0], [fx1 - 0.3, fy0 + 0.3, 0], [fx1 - 0.3, fy1 - 0.3, 0], [fx0 + 0.3, fy1 - 0.3, 0]])} fill="none" stroke="#fff" stroke-width={1.5} opacity={0.82} />);
      const mid = project(fx0 + 0.3, (fy0 + fy1) / 2), mid2 = project(fx1 - 0.3, (fy0 + fy1) / 2);
      out.push(<line key={`fieldmid_${id}`} x1={mid.sx} y1={mid.sy} x2={mid2.sx} y2={mid2.sy} stroke="#fff" stroke-width={1.5} opacity={0.82} />);
      const ctr = project((fx0 + fx1) / 2, (fy0 + fy1) / 2);
      out.push(<ellipse key={`fieldctr_${id}`} cx={ctr.sx} cy={ctr.sy} rx={12} ry={6} fill="none" stroke="#fff" stroke-width={1.2} opacity={0.72} />);
    }
  }
  return <g>{out}</g>;
}

const TONES: Record<Landmark['tone'], string> = { green: '#2f7d4f', dark: '#3a4350', blue: '#2e6fa8', red: '#d9534f', lock: '#2b2f36' };

export function Pill({ x, y, z, text, sub, tone = 'dark' }: { x: number; y: number; z: number; text: string; sub?: string; tone?: Landmark['tone'] }) {
  const p = project(x, y, z);
  const w = Math.max(text.length, (sub?.length ?? 0) * 0.85) * 5.6 + 18;
  const h = sub ? 22 : 15;
  return (
    <g transform={`translate(${p.sx},${p.sy})`} pointer-events="none">
      <rect x={-w / 2} y={-h} width={w} height={h} rx={h / 2} fill={TONES[tone]} stroke="#fff" stroke-width={1.2} opacity={0.95} />
      <text y={sub ? -11.5 : -4.5} text-anchor="middle" font-size={8} font-weight={800} fill="#fff">{tone === 'lock' ? '🔒 ' : ''}{text}</text>
      {sub && <text y={-3} text-anchor="middle" font-size={6.3} fill="#e9eef3">{sub}</text>}
    </g>
  );
}

function Box({ b, unlockedNorth = false }: { b: WorldBuilding; unlockedNorth?: boolean }) {
  const f = boxFaces(b.x, b.y, b.w, b.d, b.h);
  const locked = b.type === 'locked' && !unlockedNorth;
  const northInfo = b.type === 'locked' && unlockedNorth ? NORTH_BUILDINGS[b.id] : undefined;
  const wallColor = northInfo ? northInfo.wall : b.wall;
  const rows = Math.max(1, Math.floor(b.h / 14));
  const cls = (face: string, r: number, c: number): string =>
    locked ? 'win dark' : hashStr(`${b.id}${face}${r}${c}`) % 100 < 42 ? 'win lit' : 'win';

  // Jendela berbingkai & refleksi kaca
  const win: JSX.Element[] = [];
  if (b.type === 'halte' || b.type === 'mrt' || b.type === 'kolonial') {
    // kaca khusus digambar di bagian detail tipe
  } else if (b.type === 'tower' || northInfo?.style === 'tower') {
    // gedung kaca: pita jendela per lantai dan sirip vertikal, jauh lebih hemat daripada jendela satuan
    const floors = Math.max(3, Math.floor(b.h / 9));
    for (let r = 0; r < floors; r++) {
      const z = 5 + r * 9;
      for (const [face, a, c] of [['l', [b.x + 0.08, b.y + b.d], [b.x + b.w - 0.08, b.y + b.d]], ['r', [b.x + b.w, b.y + 0.08], [b.x + b.w, b.y + b.d - 0.08]]] as const) {
        win.push(<polygon key={`tw${face}${r}`} class="win" data-r={hashStr(`${b.id}${face}${r}`) % 100} points={points([[a[0], a[1], z], [c[0], c[1], z], [c[0], c[1], z + 5.6], [a[0], a[1], z + 5.6]])} />);
      }
    }
    for (let i = 1; i < b.w * 2; i++) win.push(<polyline key={`mx${i}`} points={points([[b.x + i * 0.5, b.y + b.d, 4], [b.x + i * 0.5, b.y + b.d, b.h - 2]])} stroke={shade(wallColor, 0.7)} stroke-width={0.7} opacity={0.8} />);
    for (let i = 1; i < b.d * 2; i++) win.push(<polyline key={`my${i}`} points={points([[b.x + b.w, b.y + i * 0.5, 4], [b.x + b.w, b.y + i * 0.5, b.h - 2]])} stroke={shade(wallColor, 0.6)} stroke-width={0.7} opacity={0.8} />);
  } else if (!b.roof) {
    for (let r = 0; r < rows; r++) {
      const z = 6 + r * 14;
      for (let c = 0; c < b.w * 2; c++) {
        const u = c * 0.5 + 0.12;
        if ((b.type === 'cinema' || b.type === 'mall') && r === 0) continue; // lantai dasar pakai lobi kaca lebar
        win.push(
          <g key={`wl${r}_${c}`}>
            <polygon class={cls('l', r, c)} points={points([[b.x + u, b.y + b.d, z], [b.x + u + 0.27, b.y + b.d, z], [b.x + u + 0.27, b.y + b.d, z + 7.5], [b.x + u, b.y + b.d, z + 7.5]])} stroke={shade(wallColor, 0.72)} stroke-width={0.6} />
            {!locked && <polyline points={points([[b.x + u + 0.04, b.y + b.d, z + 5.8], [b.x + u + 0.21, b.y + b.d, z + 2]])} stroke="#ffffff55" stroke-width={0.7} />}
          </g>,
        );
      }
      for (let c = 0; c < b.d * 2; c++) {
        const u = c * 0.5 + 0.12;
        win.push(
          <g key={`wr${r}_${c}`}>
            <polygon class={cls('r', r, c)} points={points([[b.x + b.w, b.y + u, z], [b.x + b.w, b.y + u + 0.27, z], [b.x + b.w, b.y + u + 0.27, z + 7.5], [b.x + b.w, b.y + u, z + 7.5]])} stroke={shade(wallColor, 0.65)} stroke-width={0.6} />
            {!locked && <polyline points={points([[b.x + b.w, b.y + u + 0.04, z + 5.8], [b.x + b.w, b.y + u + 0.21, z + 2]])} stroke="#ffffff44" stroke-width={0.7} />}
          </g>,
        );
      }
    }
  } else {
    for (const [i, u] of [0.18, b.w - 0.5].entries()) {
      win.push(
        <g key={`hw${i}`}>
          <polygon class={cls('h', 0, i)} points={points([[b.x + u, b.y + b.d, 6], [b.x + u + 0.3, b.y + b.d, 6], [b.x + u + 0.3, b.y + b.d, 12.2], [b.x + u, b.y + b.d, 12.2]])} stroke="#6d482d" stroke-width={0.8} />
          <polyline points={points([[b.x + u - 0.04, b.y + b.d, 6], [b.x + u + 0.34, b.y + b.d, 6]])} stroke="#8a5a3c" stroke-width={1.2} />
        </g>,
      );
    }
  }

  // Detail arsitektur per tipe bangunan
  let extras: JSX.Element | null = null;
  if (b.type === 'campus') {
    extras = (
      <g pointer-events="none">
        {Array.from({ length: b.w - 1 }, (_, i) => (
          <polyline key={`pil${i}`} points={points([[b.x + i + 1, b.y + b.d, 2], [b.x + i + 1, b.y + b.d, b.h - 2]])} stroke={shade(wallColor, 0.85)} stroke-width={1.4} />
        ))}
        {/* kanopi lobi kampus */}
        <polygon points={points([[b.x + 1.4, b.y + b.d, 11], [b.x + 2.6, b.y + b.d, 11], [b.x + 2.6, b.y + b.d + 0.28, 9.5], [b.x + 1.4, b.y + b.d + 0.28, 9.5]])} fill="#2e6fa8" />
      </g>
    );
  } else if (b.type === 'cinema' || b.type === 'mall') {
    const ownedBioskop = b.id === 'bioskop' && ownership.ownedLandmarks.has('bioskop');
    const bp = ownedBioskop ? project(b.x + b.w / 2, b.y + b.d / 2, b.h + 2) : null;
    extras = (
      <g pointer-events="none">
        {/* lobi kaca lantai bawah & strip marquee */}
        <polygon class="win lit" points={points([[b.x + 0.2, b.y + b.d, 1], [b.x + b.w - 0.2, b.y + b.d, 1], [b.x + b.w - 0.2, b.y + b.d, 8.5], [b.x + 0.2, b.y + b.d, 8.5]])} stroke="#415d78" stroke-width={0.8} />
        <polygon points={points([[b.x, b.y + b.d, b.h - 4], [b.x + b.w, b.y + b.d, b.h - 4], [b.x + b.w, b.y + b.d, b.h], [b.x, b.y + b.d, b.h]])} fill={ownedBioskop ? '#f4c95d' : '#e76f51'} />
        {ownedBioskop && bp && (
          <g transform={`translate(${bp.sx},${bp.sy})`}>
            {/* sorot lampu VIP di atap bioskop milik juragan */}
            <polygon class="sway-soft" points="-14,0 -44,-54 -20,-58 -8,0" fill="#ffe9a0" opacity={0.22} />
            <polygon class="sway-soft" points="14,0 20,-58 44,-54 8,0" fill="#ffe9a0" opacity={0.22} />
            <rect x={-26} y={-15} width={52} height={11} rx={3} fill="#1d2b3a" stroke="#f4c95d" stroke-width={1.1} />
            <text y={-7.5} text-anchor="middle" font-size={5.6} font-weight={900} fill="#f4c95d">★ VIP JURAGAN</text>
          </g>
        )}
      </g>
    );
  } else if (northInfo) {
    const cx = b.x + b.w / 2, cy = b.y + b.d / 2;
    const topC = project(cx, cy, b.h + 2);
    if (northInfo.style === 'tower') {
      const ant = project(cx, cy, b.h + 10);
      const crown = boxFaces(b.x + 0.24, b.y + 0.24, b.w - 0.48, b.d - 0.48, 8, b.h);
      const hasHeli = b.h >= 80;
      const hp = project(cx, cy, b.h + 8.5);
      extras = (
        <g pointer-events="none">
          <polygon points={crown.left} fill={shade(wallColor, 0.9)} />
          <polygon points={crown.right} fill={shade(wallColor, 0.72)} />
          <polygon points={crown.top} fill={shade(wallColor, 1.12)} stroke={northInfo.accent} stroke-width={0.9} />
          {hasHeli && (
            <g transform={`translate(${hp.sx},${hp.sy})`}>
              <ellipse cx={0} cy={0} rx={11} ry={5.5} fill="#36414d" stroke="#f4c95d" stroke-width={1} />
              <text y={2.1} text-anchor="middle" font-size={5.8} font-weight={900} fill="#fff7d6">H</text>
            </g>
          )}
          <line x1={ant.sx} y1={ant.sy} x2={ant.sx} y2={ant.sy - 18} stroke="#4e5d6c" stroke-width={1.1} />
          <circle class="beacon-pulse" cx={ant.sx} cy={ant.sy - 19} r={1.8} fill="#ff4d4d" />
        </g>
      );
    } else if (northInfo.style === 'flat') {
      // Apartemen hijau: garis balkon + taman atap rindang
      extras = (
        <g pointer-events="none">
          {[14, 28, 42].map((z) => (
            <polyline key={`nb${z}`} points={points([[b.x + 0.08, b.y + b.d + 0.06, z], [b.x + b.w - 0.08, b.y + b.d + 0.06, z]])} stroke={northInfo.accent} stroke-width={1.4} />
          ))}
          <polygon points={points([[b.x + 0.25, b.y + 0.25, b.h + 0.6], [b.x + b.w - 0.25, b.y + 0.25, b.h + 0.6], [b.x + b.w - 0.25, b.y + b.d - 0.25, b.h + 0.6], [b.x + 0.25, b.y + b.d - 0.25, b.h + 0.6]])} fill="#5cb86a" stroke="#2f7d4f" stroke-width={0.8} />
          <circle cx={topC.sx - 8} cy={topC.sy - 1} r={4.5} fill="#3a9a5a" />
          <circle cx={topC.sx + 7} cy={topC.sy + 1} r={4} fill="#4aa664" />
        </g>
      );
    } else if (northInfo.style === 'mall') {
      extras = (
        <g pointer-events="none">
          <polygon class="win lit" points={points([[b.x + 0.2, b.y + b.d, 1], [b.x + b.w - 0.2, b.y + b.d, 1], [b.x + b.w - 0.2, b.y + b.d, 10], [b.x + 0.2, b.y + b.d, 10]])} stroke="#415d78" stroke-width={0.8} />
          <polygon points={points([[b.x, b.y + b.d, b.h - 5], [b.x + b.w, b.y + b.d, b.h - 5], [b.x + b.w, b.y + b.d, b.h], [b.x, b.y + b.d, b.h]])} fill={northInfo.accent} />
        </g>
      );
    } else if (northInfo.style === 'wellness') {
      const sign = project(b.x + b.w / 2, b.y + b.d + 0.03, b.h - 8);
      extras = (
        <g pointer-events="none">
          <polygon points={points([[b.x, b.y + b.d, b.h - 4], [b.x + b.w, b.y + b.d, b.h - 4], [b.x + b.w, b.y + b.d, b.h], [b.x, b.y + b.d, b.h]])} fill={northInfo.accent} />
          <g transform={`translate(${sign.sx},${sign.sy})`}>
            <circle cx={0} cy={0} r={5.4} fill="#ffffff" stroke={northInfo.accent} stroke-width={1.1} />
            <rect x={-1.1} y={-3.4} width={2.2} height={6.8} fill={northInfo.accent} />
            <rect x={-3.4} y={-1.1} width={6.8} height={2.2} fill={northInfo.accent} />
          </g>
        </g>
      );
    } else {
      // Co-working & Kafe Utara: papan nama warna aksen + awning bergaris
      extras = (
        <g pointer-events="none">
          <polygon points={points([[b.x + 0.06, b.y + b.d + 0.02, 11], [b.x + b.w - 0.06, b.y + b.d + 0.02, 11], [b.x + b.w - 0.06, b.y + b.d + 0.02, 16], [b.x + 0.06, b.y + b.d + 0.02, 16]])} fill={northInfo.accent} stroke="#fff" stroke-width={0.6} />
          {Array.from({ length: Math.max(3, Math.floor(b.w * 4)) }, (_, i) => (
            <polygon key={`naw${i}`} points={points([[b.x + i * 0.25, b.y + b.d, 10], [b.x + (i + 1) * 0.25, b.y + b.d, 10], [b.x + (i + 1) * 0.25, b.y + b.d + 0.22, 7.6], [b.x + i * 0.25, b.y + b.d + 0.22, 7.6]])} fill={i % 2 ? '#ffffff' : northInfo.accent} />
          ))}
        </g>
      );
    }
  } else if (b.type === 'rival') {
    const promo = ownership.promoRivals.has(b.id);
    const bp = promo ? project(b.x + b.w / 2, b.y + b.d / 2, b.h + 24) : null;
    extras = (
      <g pointer-events="none">
        <polyline points={points([[b.x + 0.1, b.y + b.d, 13.5], [b.x + b.w - 0.1, b.y + b.d, 13.5]])} stroke="#8e6bbf" stroke-width={1.5} />
        <polygon points={points([[b.x + 0.45, b.y + b.d, 15], [b.x + b.w - 0.45, b.y + b.d, 15], [b.x + b.w - 0.45, b.y + b.d, 20], [b.x + 0.45, b.y + b.d, 20]])} fill="#fffaf0" stroke="#8e6bbf" stroke-width={0.7} />
        {bp && (
          <g transform={`translate(${bp.sx},${bp.sy})`}>
            <g class="kbounce">
              <rect x={-19} y={-8} width={38} height={13} rx={6.5} fill="#e74c3c" stroke="#fff7cc" stroke-width={1} />
              <text y={1.5} text-anchor="middle" font-size={6.2} font-weight={900} fill="#fff">🔥 PROMO</text>
            </g>
          </g>
        )}
      </g>
    );
  } else if (b.id === 'ruko1' && ownership.warnetLinked) {
    const wp = project(b.x + b.w / 2, b.y + b.d, b.h + 7);
    extras = (
      <g pointer-events="none" transform={`translate(${wp.sx},${wp.sy})`}>
        <rect x={-21} y={-7.5} width={42} height={12} rx={3} fill="#162636" stroke="#38ef7d" stroke-width={1.1} />
        <text y={1.2} text-anchor="middle" font-size={6.2} font-weight={900} fill="#5efce8">WARNET</text>
      </g>
    );
  } else if (b.type === 'tower') {
    const ant = project(b.x + b.w / 2, b.y + b.d / 2, b.h + 10);
    const crown = boxFaces(b.x + 0.28, b.y + 0.28, b.w - 0.56, b.d - 0.56, 10, b.h);
    const tall = b.h >= 120;
    const hp = tall ? project(b.x + b.w / 2, b.y + b.d / 2, b.h + 10.4) : null;
    const c1 = tall ? project(b.x + 0.25, b.y + 0.25, b.h + 1) : null;
    const c2 = tall ? project(b.x + b.w - 0.25, b.y + b.d - 0.25, b.h + 1) : null;
    extras = (
      <g pointer-events="none">
        <polygon points={crown.left} fill={shade(wallColor, 0.9)} />
        <polygon points={crown.right} fill={shade(wallColor, 0.72)} />
        <polygon points={crown.top} fill={shade(wallColor, 1.15)} stroke={shade(wallColor, 0.6)} stroke-width={0.6} />
        {hp && (
          <g transform={`translate(${hp.sx},${hp.sy})`}>
            <ellipse cx={0} cy={0} rx={13} ry={6.5} fill="#2e3944" stroke="#f4c95d" stroke-width={1.1} />
            <ellipse cx={0} cy={0} rx={9.5} ry={4.6} fill="none" stroke="#fff7d6" stroke-width={0.6} stroke-dasharray="2.5 2" />
            <text y={2.4} text-anchor="middle" font-size={6.5} font-weight={900} fill="#f4c95d">H</text>
          </g>
        )}
        {c1 && <circle class="beacon-pulse" cx={c1.sx} cy={c1.sy} r={1.4} fill="#ff4d4d" />}
        {c2 && <circle class="beacon-pulse" cx={c2.sx} cy={c2.sy} r={1.4} fill="#ff4d4d" />}
        <line x1={ant.sx} y1={ant.sy} x2={ant.sx} y2={ant.sy - 24} stroke="#4e5d6c" stroke-width={1.2} />
        <circle class="beacon-pulse" cx={ant.sx} cy={ant.sy - 25} r={tall ? 2.1 : 1.7} fill="#ff3b30" />
      </g>
    );
  } else if (b.type === 'mrt') {
    const roofF = boxFaces(b.x - 0.05, b.y - 0.05, b.w + 0.1, b.d + 0.12, 2, b.h);
    const sign = project(b.x + b.w / 2, b.y + b.d + 0.04, b.h + 7);
    extras = (
      <g pointer-events="none">
        <polygon class="win lit" points={points([[b.x + 0.25, b.y + b.d, 1], [b.x + b.w - 0.25, b.y + b.d, 1], [b.x + b.w - 0.25, b.y + b.d, b.h - 4], [b.x + 0.25, b.y + b.d, b.h - 4]])} stroke="#415d78" stroke-width={0.8} />
        {Array.from({ length: Math.floor(b.w * 2) - 1 }, (_, i) => <polyline key={`mm${i}`} points={points([[b.x + 0.75 + i * 0.5, b.y + b.d, 1], [b.x + 0.75 + i * 0.5, b.y + b.d, b.h - 4]])} stroke="#415d78" stroke-width={0.7} />)}
        <polygon points={roofF.left} fill="#2d6fb3" />
        <polygon points={roofF.right} fill="#1f5688" />
        <polygon points={roofF.top} fill="#3a82c8" />
        <circle cx={sign.sx} cy={sign.sy} r={6.4} fill="#fff" stroke="#c0392b" stroke-width={1.6} />
        <text x={sign.sx} y={sign.sy + 3.2} text-anchor="middle" font-size={8.6} font-weight={900} fill="#c0392b">M</text>
      </g>
    );
  } else if (b.type === 'halte') {
    const roofF = boxFaces(b.x - 0.05, b.y - 0.12, b.w + 0.1, b.d + 0.34, 1.6, b.h);
    extras = (
      <g pointer-events="none">
        <polygon class="win lit" points={points([[b.x + 0.1, b.y + b.d, 1.5], [b.x + b.w - 0.1, b.y + b.d, 1.5], [b.x + b.w - 0.1, b.y + b.d, b.h - 1], [b.x + 0.1, b.y + b.d, b.h - 1]])} stroke="#4a7d96" stroke-width={0.7} />
        {Array.from({ length: Math.floor(b.w) }, (_, i) => <polyline key={`hh${i}`} points={points([[b.x + 0.5 + i, b.y + b.d, 1.5], [b.x + 0.5 + i, b.y + b.d, b.h - 1]])} stroke="#4a7d96" stroke-width={0.7} />)}
        <polygon points={roofF.left} fill="#1d5fa8" />
        <polygon points={roofF.right} fill="#164a86" />
        <polygon points={roofF.top} fill="#2d77c4" />
        <polygon points={points([[b.x + b.w * 0.3, b.y + b.d + 0.2, b.h + 1], [b.x + b.w * 0.7, b.y + b.d + 0.2, b.h + 1], [b.x + b.w * 0.7, b.y + b.d + 0.2, b.h - 1], [b.x + b.w * 0.3, b.y + b.d + 0.2, b.h - 1]])} fill="#fff" />
      </g>
    );
  } else if (b.type === 'ruko') {
    // ruko tiga lantai: rolling door di bawah, papan nama berwarna, balkon berpagar di tiap lantai atas
    const sign = ['#d9534f', '#2a9d8f', '#e9b83a', '#5b7c99'][hashStr(b.id) % 4]!;
    extras = (
      <g pointer-events="none">
        <polygon points={points([[b.x + 0.12, b.y + b.d, 0], [b.x + b.w - 0.12, b.y + b.d, 0], [b.x + b.w - 0.12, b.y + b.d, 10], [b.x + 0.12, b.y + b.d, 10]])} fill="#9aa3ab" stroke="#6d757c" stroke-width={0.6} />
        {Array.from({ length: 5 }, (_, i) => <polyline key={`sh${i}`} points={points([[b.x + 0.12, b.y + b.d, 2 + i * 2], [b.x + b.w - 0.12, b.y + b.d, 2 + i * 2]])} stroke="#6d757c" stroke-width={0.5} />)}
        <polygon points={points([[b.x + 0.05, b.y + b.d + 0.02, 10.5], [b.x + b.w - 0.05, b.y + b.d + 0.02, 10.5], [b.x + b.w - 0.05, b.y + b.d + 0.02, 15.5], [b.x + 0.05, b.y + b.d + 0.02, 15.5]])} fill={sign} stroke="#fff" stroke-width={0.6} />
        {[1, 2].map((f) => (
          <polyline key={`bl${f}`} points={points([[b.x + 0.05, b.y + b.d + 0.08, f * 11.5 + 5.5], [b.x + b.w - 0.05, b.y + b.d + 0.08, f * 11.5 + 5.5]])} stroke="#4a525c" stroke-width={1.1} />
        ))}
      </g>
    );
  } else if (b.type === 'kolonial') {
    // gedung kolonial: jendela berlengkung, tiang putih, dan profil atap berhias dengan jam di puncaknya
    const arches: JSX.Element[] = [];
    for (let fl = 0; fl < 2; fl++) {
      for (let c = 0; c < b.w * 2; c++) {
        const cx = b.x + 0.25 + c * 0.5;
        const z0 = 5 + fl * 14;
        const l0 = project(cx - 0.12, b.y + b.d, z0), l1 = project(cx + 0.12, b.y + b.d, z0);
        const top = project(cx, b.y + b.d, z0 + 11);
        arches.push(<path key={`ar${fl}_${c}`} d={`M${l0.sx} ${l0.sy} L${l0.sx} ${top.sy + 3} Q${top.sx} ${top.sy - 3} ${l1.sx} ${top.sy + 3} L${l1.sx} ${l1.sy} Z`} fill="#5f7f93" stroke="#fffdf4" stroke-width={0.9} />);
      }
    }
    const clock = project(b.x + b.w / 2, b.y + b.d + 0.02, b.h - 6);
    extras = (
      <g pointer-events="none">
        {arches}
        {Array.from({ length: b.w + 1 }, (_, i) => <polyline key={`cl${i}`} points={points([[b.x + i * (b.w / Math.max(1, b.w)), b.y + b.d + 0.02, 0], [b.x + i * (b.w / Math.max(1, b.w)), b.y + b.d + 0.02, b.h - 3]])} stroke="#fffdf4" stroke-width={1.5} />)}
        <polyline points={points([[b.x - 0.03, b.y + b.d + 0.03, b.h - 3], [b.x + b.w + 0.03, b.y + b.d + 0.03, b.h - 3]])} stroke="#cdbf9d" stroke-width={2.4} />
        <circle cx={clock.sx} cy={clock.sy} r={4.6} fill="#fffdf4" stroke="#7a6a45" stroke-width={0.9} />
        <line x1={clock.sx} y1={clock.sy} x2={clock.sx} y2={clock.sy - 3} stroke="#2b2f36" stroke-width={0.8} />
        <line x1={clock.sx} y1={clock.sy} x2={clock.sx + 2.2} y2={clock.sy + 0.6} stroke="#2b2f36" stroke-width={0.8} />
      </g>
    );
  } else if (b.type === 'masjid') {
    const c = project(b.x + b.w * 0.42, b.y + b.d * 0.5, b.h);
    const r = Math.min(b.w, b.d) * 12 + 4;
    const mn = boxFaces(b.x + b.w - 0.62, b.y + 0.1, 0.5, 0.5, b.h + 34, 0);
    const cap = project(b.x + b.w - 0.37, b.y + 0.35, b.h + 40);
    extras = (
      <g pointer-events="none">
        {/* kubah hijau berpucuk emas */}
        <path d={`M${c.sx - r} ${c.sy} A${r} ${r * 0.95} 0 0 1 ${c.sx + r} ${c.sy} Z`} fill="#2f9e8f" stroke="#1d7467" stroke-width={0.8} />
        <path d={`M${c.sx - r * 0.55} ${c.sy - r * 0.55} A${r * 0.8} ${r * 0.8} 0 0 1 ${c.sx + r * 0.2} ${c.sy - r * 0.86}`} fill="none" stroke="#ffffff66" stroke-width={1.2} />
        <line x1={c.sx} y1={c.sy - r * 0.95} x2={c.sx} y2={c.sy - r * 0.95 - 7} stroke="#e9b83a" stroke-width={1.2} />
        <circle cx={c.sx} cy={c.sy - r * 0.95 - 8} r={1.6} fill="#e9b83a" />
        {/* menara */}
        <polygon points={mn.left} fill="#f7f3e8" stroke="#cfc8b4" stroke-width={0.5} />
        <polygon points={mn.right} fill="#d8d1be" stroke="#b9b29d" stroke-width={0.5} />
        <polygon points={`${cap.sx - 6},${cap.sy + 1} ${cap.sx + 6},${cap.sy + 1} ${cap.sx},${cap.sy - 12}`} fill="#2f9e8f" stroke="#1d7467" stroke-width={0.6} />
        <circle cx={cap.sx} cy={cap.sy - 14} r={1.2} fill="#e9b83a" />
      </g>
    );
  } else if (b.type === 'shop') {
    const bp = project(b.x + 0.5, b.y + b.d + 0.34, 0);
    extras = (
      <g transform={`translate(${bp.sx},${bp.sy})`} pointer-events="none">
        <rect x={-5} y={-3} width={10} height={3} rx={0.6} fill="#a06c45" />
      </g>
    );
  }

  // Pintu + kanopi kecil di sisi depan; awning bergaris untuk toko & bioskop.
  const du = Math.min(b.w - 0.3, b.w / 2 - 0.12);
  const door = locked ? null : (
    <g>
      <polygon points={points([[b.x + du, b.y + b.d, 0], [b.x + du + 0.26, b.y + b.d, 0], [b.x + du + 0.26, b.y + b.d, 10.5], [b.x + du, b.y + b.d, 10.5]])} fill="#6b4a33" />
      <polygon points={points([[b.x + du - 0.04, b.y + b.d, 10.5], [b.x + du + 0.3, b.y + b.d, 10.5], [b.x + du + 0.3, b.y + b.d + 0.12, 9.7], [b.x + du - 0.04, b.y + b.d + 0.12, 9.7]])} fill={shade(wallColor, 0.58)} />
    </g>
  );
  const awning = b.type === 'shop' || b.type === 'cinema' || b.type === 'mall' ? (
    <g>
      {Array.from({ length: Math.max(2, Math.floor(b.w * 4)) }, (_, i) => (
        <polygon key={`aw${i}`} points={points([[b.x + i * 0.25, b.y + b.d, 10], [b.x + (i + 1) * 0.25, b.y + b.d, 10], [b.x + (i + 1) * 0.25, b.y + b.d + 0.2, 7.8], [b.x + i * 0.25, b.y + b.d + 0.2, 7.8]])} fill={i % 2 ? '#ffffff' : '#d9534f'} />
      ))}
    </g>
  ) : null;

  // Bayangan mengikuti matahari (variabel CSS dari WorldMap): pagi ke kiri, sore ke kanan, makin panjang untuk gedung tinggi.
  const bh = Math.min(2.4, 0.5 + b.h / 45);
  const shadow = (
    <polygon
      class="bshadow"
      style={`--bh:${bh.toFixed(2)}`}
      points={points([[b.x + 0.1, b.y + 0.1, 0], [b.x + b.w + 0.1, b.y + 0.1, 0], [b.x + b.w + 0.1, b.y + b.d + 0.1, 0], [b.x + 0.1, b.y + b.d + 0.1, 0]])}
      fill="#1a2a1a"
    />
  );

  // Atap datar: tandon Penguin biru & unit AC berkisi kipas (plus tiang bendera kampus / taman atap distrik utara)
  let rooftop: JSX.Element | null = null;
  if (!b.roof && !locked && !northInfo && !['tower', 'halte', 'mrt', 'masjid'].includes(b.type)) {
    const h = hashStr(`roof${b.id}`);
    const t = project(b.x + b.w * 0.3, b.y + b.d * 0.4, b.h);
    const ac = project(b.x + b.w * 0.72, b.y + b.d * 0.55, b.h);
    const flagP = b.type === 'campus' ? project(b.x + b.w * 0.5, b.y + b.d * 0.3, b.h) : null;
    rooftop = (
      <g pointer-events="none">
        {h % 2 === 0 && (
          <g transform={`translate(${t.sx},${t.sy})`}>
            <line x1={-2.5} y1={0} x2={-2.5} y2={-2} stroke="#4e5d6c" stroke-width={1} />
            <line x1={2.5} y1={0} x2={2.5} y2={-2} stroke="#4e5d6c" stroke-width={1} />
            <rect x={-3.8} y={-10} width={7.6} height={8} rx={1} fill="#4d8eb8" />
            <ellipse cx={0} cy={-10} rx={3.8} ry={1.8} fill="#88bddc" />
          </g>
        )}
        <g transform={`translate(${ac.sx},${ac.sy})`}>
          <rect x={-5.5} y={-4.5} width={6.5} height={4.5} fill="#dfe5ea" stroke="#0002" stroke-width={0.5} />
          <circle cx={-3.2} cy={-2.2} r={1.3} fill="#5c6c78" />
          <rect x={1.5} y={-3.5} width={4.5} height={3.5} fill="#cdd5dc" stroke="#0002" stroke-width={0.5} />
          <circle cx={3.2} cy={-1.8} r={1} fill="#5c6c78" />
        </g>
        {flagP && (
          <g transform={`translate(${flagP.sx},${flagP.sy})`}>
            <line x1={0} y1={0} x2={0} y2={-15} stroke="#4e5d6c" stroke-width={1.1} />
            <rect x={0.4} y={-14.5} width={7} height={2.5} fill="#d9534f" />
            <rect x={0.4} y={-12} width={7} height={2.5} fill="#ffffff" />
          </g>
        )}
      </g>
    );
  }

  let roof: JSX.Element | null = null;
  type P3 = readonly [number, number, number];
  let tinGeom: { a: P3; b: P3; c: P3; d: P3 } | null = null;
  if (b.roof) {
    const ov = 0.08;
    const rh = 12 + Math.min(10, b.w * 3);
    const A = [b.x - ov, b.y - ov, b.h] as const, B = [b.x + b.w + ov, b.y - ov, b.h] as const;
    const C = [b.x + b.w + ov, b.y + b.d + ov, b.h] as const, D = [b.x - ov, b.y + b.d + ov, b.h] as const;
    const E = [b.x + b.w / 2, b.y + b.d / 2, b.h + rh] as const;
    const mid1 = [(D[0] + E[0]) / 2, (D[1] + E[1]) / 2, b.h + rh * 0.5] as const;
    const mid2 = [(C[0] + E[0]) / 2, (C[1] + E[1]) / 2, b.h + rh * 0.5] as const;
    // Variasi bentuk atap: sebagian rumah beratap pelana (dua sisi miring), sebagian limas.
    const gable = hashStr(`gable${b.id}`) % 2 === 1;
    const alongX = b.w >= b.d;
    const gh = 10 + Math.min(8, (alongX ? b.d : b.w) * 4);
    const R1 = (alongX ? [b.x - ov, b.y + b.d / 2, b.h + gh] : [b.x + b.w / 2, b.y - ov, b.h + gh]) as readonly [number, number, number];
    const R2 = (alongX ? [b.x + b.w + ov, b.y + b.d / 2, b.h + gh] : [b.x + b.w / 2, b.y + b.d + ov, b.h + gh]) as readonly [number, number, number];
    tinGeom = gable ? (alongX ? { a: D, b: R1, c: C, d: R2 } : { a: B, b: R1, c: C, d: R2 }) : { a: D, b: E, c: C, d: E };
    roof = gable ? (
      <g>
        {alongX ? (
          <>
            <polygon points={points([B, C, R2])} fill={shade(wallColor, 0.82)} />
            <polygon points={points([D, C, R2, R1])} fill={shade(b.roof, 1.05)} />
          </>
        ) : (
          <>
            <polygon points={points([D, C, R2])} fill={wallColor} />
            <polygon points={points([B, C, R2, R1])} fill={shade(b.roof, 0.9)} />
          </>
        )}
        <polyline points={points([R1, R2])} fill="none" stroke={shade(b.roof, 1.35)} stroke-width={1.1} stroke-linecap="round" />
        <polyline points={points(alongX ? [D, C] : [B, C])} fill="none" stroke={shade(b.roof, 0.6)} stroke-width={0.8} />
      </g>
    ) : (
      <g>
        <polygon points={points([A, B, E])} fill={shade(b.roof, 0.75)} />
        <polygon points={points([A, D, E])} fill={shade(b.roof, 0.8)} />
        <polygon points={points([D, C, E])} fill={shade(b.roof, 1.05)} />
        <polygon points={points([B, C, E])} fill={shade(b.roof, 0.88)} />
        <polyline points={points([mid1, mid2])} fill="none" stroke={shade(b.roof, 0.8)} stroke-width={0.65} opacity={0.5} />
        <polyline points={points([D, E])} fill="none" stroke={shade(b.roof, 1.25)} stroke-width={0.8} />
        <polyline points={points([C, E])} fill="none" stroke={shade(b.roof, 0.6)} stroke-width={0.8} />
      </g>
    );
  }
  if (roof && b.tin && tinGeom) {
    const lerp = (p: readonly [number, number, number], q: readonly [number, number, number], k: number) => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k] as const;
    const g0 = tinGeom;
    const base = b.roof!;
    roof = (
      <g>
        {roof}
        {[1, 2, 3, 4, 5].map((k) => (
          <polyline key={`tin${k}`} points={points([lerp(g0.a, g0.b, k / 6), lerp(g0.c, g0.d, k / 6)])} fill="none" stroke={shade(base, 0.55)} stroke-width={0.7} opacity={0.7} />
        ))}
      </g>
    );
  }
  const wall = locked ? '#677483' : wallColor;
  const construction = locked ? <ConstructionGear b={b} /> : null;
  const mist = locked ? project(b.x + b.w * 0.5, b.y + b.d * 0.5, b.h + 4) : null;
  return (
    <g class="tap" onClick={tap(() => interaction.onBuilding(b))}>
      {shadow}
      <polygon points={f.left} fill={wall} />
      <polygon points={f.right} fill={shade(wall, 0.82)} />
      {/* plint dasar bangunan */}
      <polygon points={points([[b.x, b.y + b.d, 0], [b.x + b.w, b.y + b.d, 0], [b.x + b.w, b.y + b.d, 2.2], [b.x, b.y + b.d, 2.2]])} fill={shade(wall, 0.7)} />
      <polygon points={points([[b.x + b.w, b.y, 0], [b.x + b.w, b.y + b.d, 0], [b.x + b.w, b.y + b.d, 2.2], [b.x + b.w, b.y, 2.2]])} fill={shade(wall, 0.58)} />
      {b.type === 'tower' ? <g ref={(el: SVGGElement | null) => registerTower(b.id, el)}>{win}</g> : win}
      {extras}
      {door}
      {awning}
      {roof ?? <polygon points={f.top} fill={shade(wall, 1.1)} stroke={shade(wall, 0.7)} stroke-width={0.9} />}
      {rooftop}
      {construction}
      {mist && (
        <g pointer-events="none" opacity={0.45}>
          <ellipse cx={mist.sx - 8} cy={mist.sy} rx={16} ry={7} fill="#eef3f8" />
          <ellipse cx={mist.sx + 9} cy={mist.sy + 3} rx={14} ry={6} fill="#eef3f8" />
        </g>
      )}
    </g>
  );
}

/** Kawasan konstruksi: perancah, jalur bahaya di dasar, dan derek menara pada beberapa blok. */
function ConstructionGear({ b }: { b: WorldBuilding }) {
  const out: JSX.Element[] = [];
  const z1 = Math.min(b.h - 4, 44);
  // perancah silang di sisi depan-kiri dan depan-kanan
  for (let k = 0; k < Math.floor(b.w * 2); k++) {
    const u = k * 0.5;
    out.push(<polyline key={`sx${k}`} points={points([[b.x + u, b.y + b.d + 0.02, 4], [b.x + u + 0.5, b.y + b.d + 0.02, z1]])} fill="none" stroke="#c9a15a" stroke-width={0.8} opacity={0.75} />);
    out.push(<polyline key={`sy${k}`} points={points([[b.x + u + 0.5, b.y + b.d + 0.02, 4], [b.x + u, b.y + b.d + 0.02, z1]])} fill="none" stroke="#c9a15a" stroke-width={0.8} opacity={0.75} />);
  }
  for (let k = 0; k < Math.floor(b.d * 2); k++) {
    const u = k * 0.5;
    out.push(<polyline key={`rx${k}`} points={points([[b.x + b.w + 0.02, b.y + u, 4], [b.x + b.w + 0.02, b.y + u + 0.5, z1]])} fill="none" stroke="#b08a48" stroke-width={0.8} opacity={0.7} />);
  }
  for (const z of [14, 28, 42]) {
    if (z < z1) out.push(<polyline key={`sh${z}`} points={points([[b.x, b.y + b.d + 0.02, z], [b.x + b.w, b.y + b.d + 0.02, z]])} fill="none" stroke="#9a7a3c" stroke-width={1} opacity={0.8} />);
  }
  // jalur kuning-hitam di dasar
  for (let k = 0; k < Math.floor(b.w * 4); k++) {
    out.push(<polygon key={`hz${k}`} points={points([[b.x + k * 0.25, b.y + b.d + 0.04, 0], [b.x + (k + 1) * 0.25, b.y + b.d + 0.04, 0], [b.x + (k + 1) * 0.25, b.y + b.d + 0.04, 3], [b.x + k * 0.25, b.y + b.d + 0.04, 3]])} fill={k % 2 ? '#2b2b2b' : '#f2b01e'} />);
  }
  // derek menara pada blok bernomor ganjil
  if (/[13]$/.test(b.id)) {
    const base = project(b.x + 0.35, b.y + 0.35, b.h);
    out.push(
      <g key="crane" transform={`translate(${base.sx},${base.sy})`} pointer-events="none">
        <line x1={0} y1={0} x2={0} y2={-38} stroke="#f2b01e" stroke-width={2.4} />
        <line x1={-3} y1={0} x2={-3} y2={-38} stroke="#d99a10" stroke-width={0.7} />
        <g class="crane-jib">
          <line x1={-12} y1={-40} x2={34} y2={-40} stroke="#f2b01e" stroke-width={2} />
          <line x1={0} y1={-46} x2={34} y2={-40} stroke="#d99a10" stroke-width={0.8} />
          <line x1={0} y1={-46} x2={-12} y2={-40} stroke="#d99a10" stroke-width={0.8} />
          <rect x={-15} y={-42} width={5} height={5} fill="#7a7f88" />
          <line x1={26} y1={-40} x2={26} y2={-24} stroke="#2b2b2b" stroke-width={0.7} />
          <rect x={23.5} y={-24} width={5} height={3.4} fill="#d9322f" />
        </g>
        <circle class="twinkle" cx={0} cy={-47} r={1.6} fill="#e8403a" />
      </g>,
    );
  }
  return <g pointer-events="none">{out}</g>;
}

function Palm({ s, delay }: { s: number; delay: number }) {
  return (
    <g transform={`scale(${s})`}>
      <ellipse cx={0} cy={1.2} rx={8.5} ry={3.4} fill="#00000024" />
      <path d="M-1.7 0 Q-3 -14 1.2 -27 L3 -26.4 Q-0.2 -14 1.7 0 Z" fill="#8a6a45" />
      <path d="M-1.1 -6 L1.4 -5.8 M-1.4 -12 L1.2 -11.7 M-1 -18 L1.6 -17.6" stroke="#6c4f31" stroke-width={0.65} opacity={0.6} />
      <g class="tree-sway" style={`animation-delay:${delay}s`}>
        {[[-12.5, -4], [-9.2, -9.5], [-3, -12.5], [5.2, -11.5], [11.5, -6], [13.2, -1]].map(([dx, dy], i) => (
          <path key={i} d={`M2 -27 Q${(dx as number) * 0.6 + 2} ${-27 + (dy as number) - 6} ${(dx as number) + 2} ${-27 + (dy as number) + 4}`} fill="none" stroke={i % 2 ? '#45a764' : '#2f8a4f'} stroke-width={3.3} stroke-linecap="round" />
        ))}
        <circle cx={1} cy={-26} r={1.8} fill="#7a5233" /><circle cx={3.6} cy={-25.5} r={1.6} fill="#6b4426" />
      </g>
    </g>
  );
}

function Cemara({ s, delay }: { s: number; delay: number }) {
  return (
    <g transform={`scale(${s})`}>
      <ellipse cx={0} cy={1.2} rx={8.5} ry={3.4} fill="#00000024" />
      <rect x={-1.3} y={-6} width={2.6} height={6} fill="#6b4a2e" />
      <g class="tree-sway" style={`animation-delay:${delay}s`}>
        <polygon points="0,-21 -12,-4 12,-4" fill="#3a975a" />
        <polygon points="0,-21 0,-4 12,-4" fill="#2e7f4a" opacity={0.45} />
        <polygon points="0,-30 -10,-10 10,-10" fill="#328850" />
        <polygon points="0,-30 0,-10 10,-10" fill="#277041" opacity={0.45} />
        <polygon points="0,-39 -8,-18 8,-18" fill="#44a866" />
      </g>
    </g>
  );
}

function Tree({ x, y }: { x: number; y: number }) {
  const p = project(x + 0.5, y + 0.5);
  const h = hashStr(`t${x}_${y}`);
  const s = 0.86 + (h % 4) * 0.1;
  const delay = -((h % 11) * 0.42);
  const kind = hashStr(`k${x}_${y}`) % 6;
  if (kind === 0 || kind === 1) {
    return <g transform={`translate(${p.sx},${p.sy})`} pointer-events="none"><Palm s={s} delay={delay} /></g>;
  }
  if (kind === 2) {
    return <g transform={`translate(${p.sx},${p.sy})`} pointer-events="none"><Cemara s={s} delay={delay} /></g>;
  }
  return (
    <g transform={`translate(${p.sx},${p.sy}) scale(${s})`} pointer-events="none">
      <ellipse cx={0} cy={1.2} rx={9.5} ry={3.9} fill="#00000024" />
      <path d="M-2.2 0 L-1.4 -14 H1.4 L2.2 0 Z" fill="#744c2e" />
      <path d="M0 -13 L0 0" stroke="#5b3a22" stroke-width={0.9} opacity={0.5} />
      <g class="tree-sway" style={`animation-delay:${delay}s`}>
        <ellipse cx={-4.8} cy={-17.8} rx={6.8} ry={6.1} fill="#317e49" />
        <ellipse cx={4.8} cy={-18.3} rx={6.8} ry={6.1} fill="#399055" />
        <ellipse cx={0} cy={-21.5} rx={8.8} ry={8.3} fill="#46a863" />
        <ellipse cx={-2.9} cy={-24.2} rx={5.2} ry={5} fill="#66c47e" />
        <ellipse cx={-4.2} cy={-25.5} rx={2.5} ry={2.2} fill="#82d496" opacity={0.65} />
      </g>
    </g>
  );
}

function Lamp({ x, y }: { x: number; y: number }) {
  const p = project(x, y);
  return (
    <g transform={`translate(${p.sx},${p.sy})`} pointer-events="none">
      <ellipse cx={0} cy={1} rx={3} ry={1.2} fill="#00000025" />
      <rect x={-1.4} y={-3} width={2.8} height={3} fill="#3d454f" />
      <rect x={-0.8} y={-27} width={1.6} height={25} fill="#4a525c" />
      <path d="M0 -27 q3.5 -2.2 6 0.6" fill="none" stroke="#4a525c" stroke-width={1.4} stroke-linecap="round" />
      <circle cx={5.8} cy={-26.2} r={2} fill="#fff3c4" stroke="#4a525c" stroke-width={0.6} />
    </g>
  );
}

/** Cahaya lampu: digambar di atas lapisan gelap malam. */
export function LampGlows({ opacity, view }: { opacity: number; view?: { x: number; y: number; w: number; h: number } }) {
  return (
    <g opacity={opacity} pointer-events="none">
      {lampPositions().map(([x, y]) => {
        const p = project(x, y);
        if (view && (p.sx + 5.8 < view.x - 40 || p.sx + 5.8 > view.x + view.w + 40 || p.sy - 26 < view.y - 40 || p.sy - 26 > view.y + view.h + 40)) return null;
        return <circle key={`g${x}_${y}`} cx={p.sx + 5.8} cy={p.sy - 26.2} r={activeWorldId() === 'jakarta' ? 36 : 22} fill="url(#lampGlow)" opacity={activeWorldId() === 'jakarta' ? 1 : 0.7} />;
      })}
      {STALLS.filter((s) => s.kind === 'angkringan').map((s, i) => {
        const p = project(s.x, s.y);
        if (view && (p.sx < view.x - 45 || p.sx > view.x + view.w + 45 || p.sy - 14 < view.y - 45 || p.sy - 14 > view.y + view.h + 45)) return null;
        return <circle key={`ga${i}`} cx={p.sx} cy={p.sy - 14} r={32} fill="url(#lampGlow)" opacity={0.85} />;
      })}
      {BUILDINGS.filter((b) => b.type === 'angkringan').map((b) => {
        const p = project(b.x + b.w / 2, b.y + b.d / 2, 12);
        if (view && (p.sx < view.x - 60 || p.sx > view.x + view.w + 60 || p.sy < view.y - 60 || p.sy > view.y + view.h + 60)) return null;
        return <circle key={`gab_${b.id}`} cx={p.sx} cy={p.sy} r={54} fill="url(#lampGlow)" opacity={0.95} />;
      })}
    </g>
  );
}

function PropView({ p }: { p: Prop }) {
  const c = project(p.x, p.y);
  const seed = hashStr(`${p.kind}${p.x}${p.y}`);
  return (
    <g transform={`translate(${c.sx},${c.sy})`} pointer-events="none">
      {p.kind === 'bush' && (
        <g>
          <ellipse cx={0} cy={1} rx={7} ry={3} fill="#00000020" />
          <ellipse cx={-3} cy={-3} rx={5} ry={4.2} fill={seed % 2 ? '#3f9a5b' : '#4aa664'} />
          <ellipse cx={3} cy={-3.5} rx={5} ry={4.4} fill="#52b36e" />
          {seed % 3 === 0 && <circle cx={2} cy={-6} r={1.2} fill="#f2c2d6" />}
        </g>
      )}
      {p.kind === 'bench' && (
        <g>
          <ellipse cx={0} cy={1.5} rx={8} ry={2.5} fill="#00000020" />
          <rect x={-7} y={-6} width={14} height={2.2} fill="#8a5a3c" />
          <rect x={-7} y={-3.5} width={14} height={2} fill="#a06c45" />
          <rect x={-6} y={-2} width={1.6} height={3.5} fill="#5a3a24" /><rect x={4.4} y={-2} width={1.6} height={3.5} fill="#5a3a24" />
        </g>
      )}
      {p.kind === 'bin' && (
        <g>
          <ellipse cx={0} cy={1} rx={3.5} ry={1.4} fill="#00000025" />
          <rect x={-2.5} y={-8} width={5} height={8} rx={1} fill="#4f7f62" />
          <rect x={-3} y={-9} width={6} height={1.6} rx={0.8} fill="#3a6048" />
        </g>
      )}
    </g>
  );
}

function Bridge({ b }: { b: WorldBuilding }) {
  const f = boxFaces(b.x, b.y, b.w, b.d, 3);
  const owned = b.id === 'jembatan' && ownership.ownedLandmarks.has('jembatan');
  const a0 = project(b.x, b.y + 0.3, 14);
  const a1 = project(b.x, b.y + b.d - 0.3, 14);
  const peakL = project(b.x, b.y + b.d / 2, 46);
  const b0 = project(b.x + b.w, b.y + 0.3, 14);
  const b1 = project(b.x + b.w, b.y + b.d - 0.3, 14);
  const peakR = project(b.x + b.w, b.y + b.d / 2, 46);
  return (
    <g class="tap" onClick={tap(() => interaction.onBuilding(b))}>
      <polygon points={f.left} fill="#a89377" />
      <polygon points={f.right} fill="#8c7a60" />
      <polygon points={f.top} fill={b.wall} stroke="#8c7a60" stroke-width={0.6} />
      {Array.from({ length: Math.floor(b.w) + 1 }, (_, i) => {
        const a = project(b.x + i, b.y + b.d, 3);
        const t = project(b.x + i, b.y + b.d, 14);
        return <line key={i} x1={a.sx} y1={a.sy} x2={t.sx} y2={t.sy} stroke={owned ? '#f4c95d' : '#e8d9b0'} stroke-width={1.6} />;
      })}
      <polyline points={points([[b.x, b.y + b.d, 14], [b.x + b.w, b.y + b.d, 14]])} fill="none" stroke={owned ? '#f4c95d' : '#e8d9b0'} stroke-width={2} />
      {owned && (
        <g pointer-events="none">
          {/* Lengkungan & lampu hias jembatan ikonik saat sudah dimiliki juragan */}
          <path d={`M${a0.sx} ${a0.sy} Q${peakL.sx} ${peakL.sy} ${a1.sx} ${a1.sy}`} fill="none" stroke="#f4c95d" stroke-width={2.6} />
          <path d={`M${b0.sx} ${b0.sy} Q${peakR.sx} ${peakR.sy} ${b1.sx} ${b1.sy}`} fill="none" stroke="#f4c95d" stroke-width={2.6} />
          {[0.2, 0.4, 0.5, 0.6, 0.8].map((u, idx) => {
            const pL = project(b.x, b.y + 0.3 + u * (b.d - 0.6), 14 + Math.sin(u * Math.PI) * 18);
            const pR = project(b.x + b.w, b.y + 0.3 + u * (b.d - 0.6), 14 + Math.sin(u * Math.PI) * 18);
            const dL = project(b.x, b.y + 0.3 + u * (b.d - 0.6), 14);
            const dR = project(b.x + b.w, b.y + 0.3 + u * (b.d - 0.6), 14);
            return (
              <g key={`bl_${idx}`}>
                <line x1={dL.sx} y1={dL.sy} x2={pL.sx} y2={pL.sy} stroke="#ffe9a0" stroke-width={0.75} opacity={0.75} />
                <line x1={dR.sx} y1={dR.sy} x2={pR.sx} y2={pR.sy} stroke="#ffe9a0" stroke-width={0.75} opacity={0.75} />
                <circle class="twinkle" style={`animation-delay:${idx * 0.25}s`} cx={pL.sx} cy={pL.sy} r={2} fill="#fff3b0" />
                <circle class="twinkle" style={`animation-delay:${(idx + 2) * 0.25}s`} cx={pR.sx} cy={pR.sy} r={2} fill="#fff3b0" />
              </g>
            );
          })}
        </g>
      )}
    </g>
  );
}

function LotView({ id, zoom = 1 }: { id: string; zoom?: number }) {
  const l = LOTS.find((x) => x.id === id)!;
  const c = project(l.x + l.w / 2, l.y + l.d / 2);
  const compact = zoom < 0.95;
  if (id in ownership.byLot) {
    const building = ownership.byLot[id];
    const lv = ownership.levelByLot[id] ?? 1;
    const inc = ownership.incomeByLot[id] ?? 0;
    const incLabel = inc >= 1_000_000 ? `+${(inc / 1_000_000).toFixed(1).replace(/\.0$/, '')}jt` : inc >= 1000 ? `+${Math.round(inc / 1000)}rb` : '';
    const stars = lv > 1 ? ` ${'★'.repeat(lv)}` : '';
    const shortTag = building === 'cabang' ? 'CABANG' : building === 'kontrakan' ? 'KONTRAKAN' : building === 'laundry' ? 'LAUNDRY' : building === 'minimarket' ? 'MART 24J' : building === 'kafe' ? 'KAFE' : building === 'angkringan' ? 'ANGKRINGAN' : building === 'burjo' ? 'BURJO' : building === 'fotokopi' ? 'FOTOKOPI' : building === 'rental_motor' ? 'RENTAL' : building === 'homestay' ? 'HOMESTAY' : 'MILIKMU';
    return (
      <g class="tap" onClick={tap(() => interaction.onLot(id))}>
        <polygon points={points([[l.x, l.y, 0.4], [l.x + l.w, l.y, 0.4], [l.x + l.w, l.y + l.d, 0.4], [l.x, l.y + l.d, 0.4]])} fill="#6fb36a66" stroke="#2f7d4f" stroke-width={2} />
        {building === 'cabang' && (
          <>
            <Box b={{ id: `own_${id}`, type: 'flat', x: l.x + 0.2, y: l.y + 0.2, w: l.w - 0.4, d: l.d - 0.4, h: 36 + lv * 6, wall: '#bfe3d0' }} />
            <polygon points={points([[l.x + 0.2, l.y + l.d - 0.18, 32 + lv * 6], [l.x + l.w - 0.2, l.y + l.d - 0.18, 32 + lv * 6], [l.x + l.w - 0.2, l.y + l.d - 0.18, 36 + lv * 6], [l.x + 0.2, l.y + l.d - 0.18, 36 + lv * 6]])} fill="#2a7f77" pointer-events="none" />
          </>
        )}
        {building === 'kontrakan' && (
          <>
            <Box b={{ id: `own_${id}_a`, type: 'house', x: l.x + 0.2, y: l.y + 0.2, w: (l.w - 0.5) / 2, d: l.d - 0.4, h: 15 + lv * 3, wall: '#f0dcb0', roof: '#c0392b', tin: true }} />
            <Box b={{ id: `own_${id}_b`, type: 'house', x: l.x + 0.3 + (l.w - 0.5) / 2, y: l.y + 0.2, w: (l.w - 0.5) / 2, d: l.d - 0.4, h: 15 + lv * 3, wall: '#d9e8c9', roof: '#e67e22', tin: true }} />
          </>
        )}
        {building === 'laundry' && (
          <>
            <Box b={{ id: `own_${id}`, type: 'shop', x: l.x + 0.2, y: l.y + 0.2, w: l.w - 0.4, d: l.d - 0.4, h: 18 + lv * 4, wall: '#d5f1f8', roof: '#2c82c9' }} />
            <polygon points={points([[l.x + 0.25, l.y + l.d - 0.18, 12 + lv * 4], [l.x + l.w - 0.25, l.y + l.d - 0.18, 12 + lv * 4], [l.x + l.w - 0.25, l.y + l.d - 0.18, 16 + lv * 4], [l.x + 0.25, l.y + l.d - 0.18, 16 + lv * 4]])} fill="#38bdf8" pointer-events="none" />
          </>
        )}
        {building === 'minimarket' && (
          <>
            <Box b={{ id: `own_${id}`, type: 'shop', x: l.x + 0.18, y: l.y + 0.18, w: l.w - 0.36, d: l.d - 0.36, h: 20 + lv * 4, wall: '#f8fafc' }} />
            <polygon points={points([[l.x + 0.18, l.y + l.d - 0.17, 17 + lv * 4], [l.x + l.w - 0.18, l.y + l.d - 0.17, 17 + lv * 4], [l.x + l.w - 0.18, l.y + l.d - 0.17, 20 + lv * 4], [l.x + 0.18, l.y + l.d - 0.17, 20 + lv * 4]])} fill="#dc2626" pointer-events="none" />
            <polygon points={points([[l.x + 0.18, l.y + l.d - 0.17, 15 + lv * 4], [l.x + l.w - 0.18, l.y + l.d - 0.17, 15 + lv * 4], [l.x + l.w - 0.18, l.y + l.d - 0.17, 17 + lv * 4], [l.x + 0.18, l.y + l.d - 0.17, 17 + lv * 4]])} fill="#2563eb" pointer-events="none" />
          </>
        )}
        {building === 'angkringan' && (
          <AngkringanPlaza
            b={{ id: `own_${id}`, type: 'angkringan', x: l.x + 0.08, y: l.y + 0.08, w: l.w - 0.16, d: l.d - 0.16, h: 12 + lv * 2, wall: '#e8d3a8', roof: lv >= 3 ? '#c45b2c' : '#2c6aa0' }}
            onTap={() => interaction.onLot(id)}
          />
        )}
        {building === 'burjo' && (
          <>
            <Box b={{ id: `own_${id}`, type: 'shop', x: l.x + 0.2, y: l.y + 0.2, w: l.w - 0.4, d: l.d - 0.4, h: 18 + lv * 3, wall: '#e3f1d4', roof: '#2f7d4f' }} />
            <polygon points={points([[l.x + 0.2, l.y + l.d - 0.17, 14 + lv * 3], [l.x + l.w - 0.2, l.y + l.d - 0.17, 14 + lv * 3], [l.x + l.w - 0.2, l.y + l.d - 0.17, 18 + lv * 3], [l.x + 0.2, l.y + l.d - 0.17, 18 + lv * 3]])} fill="#2f9e5a" pointer-events="none" />
          </>
        )}
        {building === 'fotokopi' && (
          <>
            <Box b={{ id: `own_${id}`, type: 'ruko', x: l.x + 0.2, y: l.y + 0.2, w: l.w - 0.4, d: l.d - 0.4, h: 20 + lv * 4, wall: '#e3ecf7' }} />
            <polygon points={points([[l.x + 0.2, l.y + l.d - 0.17, 15 + lv * 4], [l.x + l.w - 0.2, l.y + l.d - 0.17, 15 + lv * 4], [l.x + l.w - 0.2, l.y + l.d - 0.17, 19 + lv * 4], [l.x + 0.2, l.y + l.d - 0.17, 19 + lv * 4]])} fill="#2c6bb3" pointer-events="none" />
          </>
        )}
        {building === 'rental_motor' && (
          <>
            <Box b={{ id: `own_${id}`, type: 'shop', x: l.x + 0.2, y: l.y + 0.2, w: l.w - 0.4, d: l.d - 0.4, h: 16 + lv * 3, wall: '#fde8c8', roof: '#e8794f' }} />
            <polygon points={points([[l.x + 0.2, l.y + l.d - 0.17, 12 + lv * 3], [l.x + l.w - 0.2, l.y + l.d - 0.17, 12 + lv * 3], [l.x + l.w - 0.2, l.y + l.d - 0.17, 16 + lv * 3], [l.x + 0.2, l.y + l.d - 0.17, 16 + lv * 3]])} fill="#e8403a" pointer-events="none" />
          </>
        )}
        {building === 'homestay' && (
          <>
            <Box b={{ id: `own_${id}`, type: 'house', x: l.x + 0.15, y: l.y + 0.15, w: l.w - 0.3, d: l.d - 0.3, h: 24 + lv * 4, wall: '#efe0bf', roof: '#7a5233' }} />
            <polygon points={points([[l.x + 0.25, l.y + l.d - 0.14, 14 + lv * 4], [l.x + l.w - 0.25, l.y + l.d - 0.14, 14 + lv * 4], [l.x + l.w - 0.25, l.y + l.d - 0.14, 18 + lv * 4], [l.x + 0.25, l.y + l.d - 0.14, 18 + lv * 4]])} fill="#8a5a3c" pointer-events="none" />
          </>
        )}
        {building === 'kafe' && (
          <>
            <Box b={{ id: `own_${id}`, type: 'ruko', x: l.x + 0.2, y: l.y + 0.2, w: l.w - 0.4, d: l.d - 0.4, h: 22 + lv * 5, wall: '#f3d7b3' }} />
            <polygon points={points([[l.x + 0.2, l.y + l.d - 0.17, 16 + lv * 5], [l.x + l.w - 0.2, l.y + l.d - 0.17, 16 + lv * 5], [l.x + l.w - 0.2, l.y + l.d - 0.17, 20 + lv * 5], [l.x + 0.2, l.y + l.d - 0.17, 20 + lv * 5]])} fill="#6b3f23" pointer-events="none" />
          </>
        )}
        {building && incLabel && (
          <g transform={`translate(${c.sx + 26},${c.sy - (compact ? 48 : 64)})`}>
            <g class="kbounce-soft">
              <rect x={-18} y={-7} width={36} height={12} rx={6} fill="#f4c95d" stroke="#7a5a00" stroke-width={0.8} />
              <text y={1.5} text-anchor="middle" font-size={5.8} font-weight={900} fill="#3a2b00">{incLabel}</text>
            </g>
          </g>
        )}
        {compact ? (
          <g transform={`translate(${c.sx},${c.sy - (building ? 38 : 16)})`}>
            <rect x={-26} y={-7} width={52} height={13} rx={6.5} fill="#2f7d4f" stroke="#fff" stroke-width={0.9} />
            <text y={2} text-anchor="middle" font-size={5.8} font-weight={800} fill="#fff">
              {shortTag}{stars}
            </text>
          </g>
        ) : (
          <g transform={`translate(${c.sx},${c.sy - (building ? 48 : 30)})`}>
            <rect x={-36} y={-10} width={72} height={20} rx={3} fill="#2f7d4f" stroke="#fff" stroke-width={1} />
            <text y={-1} text-anchor="middle" font-size={6.3} font-weight={800} fill="#fff">{shortTag}{stars}</text>
            <text y={6.5} text-anchor="middle" font-size={5.4} fill="#d4f0dd">{l.name}</text>
          </g>
        )}
      </g>
    );
  }
  return (
    <g class="tap" onClick={tap(() => interaction.onLot(id))}>
      <polygon points={points([[l.x, l.y, 0.4], [l.x + l.w, l.y, 0.4], [l.x + l.w, l.y + l.d, 0.4], [l.x, l.y + l.d, 0.4]])} fill="#ffffff01" stroke="#8a5a3c" stroke-width={2} stroke-dasharray="5 3" />
      {compact ? (
        <g transform={`translate(${c.sx},${c.sy - 8})`}>
          <rect x={-21} y={-8} width={42} height={13} rx={6.5} fill="#f2c040" stroke="#7a5a00" stroke-width={0.9} />
          <text y={1} text-anchor="middle" font-size={6.4} font-weight={800} fill="#3a2b00">Rp {Math.round(l.price / 1_000_000)}jt</text>
        </g>
      ) : (
        <>
          <rect x={c.sx - 1} y={c.sy - 24} width={2} height={22} fill="#6b5a46" />
          <g transform={`translate(${c.sx},${c.sy - 32})`}>
            <rect x={-34} y={-11} width={68} height={22} rx={3} fill="#f2c040" stroke="#7a5a00" stroke-width={1} />
            <text y={-1.5} text-anchor="middle" font-size={6.5} font-weight={800} fill="#3a2b00">DIJUAL</text>
            <text y={7} text-anchor="middle" font-size={5.8} fill="#3a2b00">{l.name}</text>
          </g>
          <g transform={`translate(${c.sx},${c.sy - 8})`}>
            <rect x={-22} y={-7} width={44} height={11} rx={5.5} fill="#fff7d6" stroke="#7a5a00" stroke-width={0.8} />
            <text y={1.2} text-anchor="middle" font-size={6.2} font-weight={800} fill="#3a2b00">Rp {Math.round(l.price / 1_000_000)}jt</text>
          </g>
        </>
      )}
    </g>
  );
}

/** Tugu di taman kota: kolam air mancur bundaran, alas bertingkat, tiang menjulang, dan api emas di puncaknya (ikon Jakarta). */
function Monument({ b }: { b: WorldBuilding }) {
  const cx = b.x + b.w / 2, cy = b.y + b.d / 2;
  const pool = project(cx, cy, 0.5);
  const base = boxFaces(b.x + 0.16, b.y + 0.16, b.w - 0.32, b.d - 0.32, 3);
  const step = boxFaces(b.x + 0.4, b.y + 0.4, b.w - 0.8, b.d - 0.8, 3, 3);
  const col = boxFaces(cx - 0.17, cy - 0.17, 0.34, 0.34, b.h - 8, 6);
  const top = project(cx, cy, b.h);
  return (
    <g class="tap" onClick={tap(() => interaction.onBuilding(b))}>
      <polygon class="bshadow" style="--bh:1.6" points={points([[b.x + 0.2, b.y + 0.2, 0], [b.x + b.w + 0.2, b.y + 0.2, 0], [b.x + b.w + 0.2, b.y + b.d + 0.2, 0], [b.x + 0.2, b.y + b.d + 0.2, 0]])} fill="#1a2a1a" />
      {/* Kolam air mancur Bundaran Tugu */}
      <g transform={`translate(${pool.sx},${pool.sy})`} pointer-events="none">
        <ellipse cx={0} cy={2} rx={48} ry={24} fill="#dcd5c3" stroke="#9f9784" stroke-width={1.6} />
        <ellipse cx={0} cy={1.2} rx={43} ry={20.5} fill="#4fa8c4" stroke="#7dd0e8" stroke-width={1} />
        <ellipse class="ripple" cx={0} cy={1.2} rx={36} ry={16.5} fill="none" stroke="#dff6ff" stroke-width={1} opacity={0.65} />
        {/* Semburan air mancur berkilau */}
        {[-26, -15, 15, 26].map((dx, i) => (
          <path
            key={`jet${i}`}
            class="twinkle"
            style={`animation-delay:${i * 0.22}s`}
            d={`M${dx} ${i === 1 || i === 2 ? 7 : 3} Q${dx * 0.65} -12 ${dx * 0.32} -4`}
            fill="none"
            stroke="#e8faff"
            stroke-width={1.25}
            stroke-linecap="round"
            opacity={0.85}
          />
        ))}
      </g>
      <polygon points={base.left} fill="#c9c1ac" /><polygon points={base.right} fill="#aaa28d" /><polygon points={base.top} fill="#e2dcc9" />
      <polygon points={step.left} fill="#d6cfba" /><polygon points={step.right} fill="#b8b09b" /><polygon points={step.top} fill="#ece6d4" />
      <polygon points={col.left} fill="#f1ecdc" stroke="#d3ccb7" stroke-width={0.5} />
      <polygon points={col.right} fill="#d2cbb6" stroke="#b9b29d" stroke-width={0.5} />
      <polygon points={col.top} fill="#f6f1e2" />
      <g transform={`translate(${top.sx},${top.sy})`} pointer-events="none">
        <ellipse cx={0} cy={-8} rx={9} ry={11} fill="#ffe28a" opacity={0.35} />
        <path d="M0 -17 C5 -11 5 -5 0 0 C-5 -5 -5 -11 0 -17 Z" fill="#f4c542" stroke="#c9961a" stroke-width={0.7} />
      </g>
    </g>
  );
}

/** Jembatan penyeberangan orang (JPO) melintang di atas jalan raya, beratap dan bertangga di kedua ujung. */
function Jpo({ b }: { b: WorldBuilding }) {
  const z0 = 15, cx = b.x + b.w / 2;
  const deck = boxFaces(b.x + 0.15, b.y + 0.4, b.w - 0.3, b.d - 0.8, 2, z0);
  const roof = boxFaces(b.x + 0.1, b.y + 0.4, b.w - 0.2, b.d - 0.8, 1.2, z0 + 10);
  const pillar = (y: number): JSX.Element => {
    const f = boxFaces(cx - 0.09, y - 0.09, 0.18, 0.18, z0, 0);
    return <g key={`p${y}`}><polygon points={f.left} fill="#b9bec4" /><polygon points={f.right} fill="#979da4" /></g>;
  };
  const sa = project(cx, b.y - 0.2, 0), sb = project(cx, b.y + 0.7, z0 + 1);
  const ta = project(cx, b.y + b.d + 0.2, 0), tb = project(cx, b.y + b.d - 0.7, z0 + 1);
  return (
    <g class="tap" onClick={tap(() => interaction.onBuilding(b))} pointer-events="none">
      {pillar(b.y + 0.55)}{pillar(b.y + b.d - 0.55)}
      <line x1={sa.sx} y1={sa.sy} x2={sb.sx} y2={sb.sy} stroke="#8d949b" stroke-width={4} stroke-linecap="round" />
      <line x1={ta.sx} y1={ta.sy} x2={tb.sx} y2={tb.sy} stroke="#8d949b" stroke-width={4} stroke-linecap="round" />
      <polygon points={deck.left} fill="#c9cdd2" /><polygon points={deck.right} fill="#a2a8af" /><polygon points={deck.top} fill="#dfe2e6" />
      {Array.from({ length: Math.floor(b.d) + 1 }, (_, i) => {
        const p = project(cx, b.y + 0.4 + i * ((b.d - 0.8) / Math.max(1, Math.floor(b.d))), z0 + 2);
        return <line key={`jr${i}`} x1={p.sx} y1={p.sy} x2={p.sx} y2={p.sy - 8} stroke="#d9322f" stroke-width={1.2} />;
      })}
      <polygon points={roof.left} fill="#2d6fb3" opacity={0.92} /><polygon points={roof.right} fill="#1f5688" opacity={0.92} /><polygon points={roof.top} fill="#3a82c8" />
    </g>
  );
}

const BILLBOARD_ADS: Record<string, { title: string; sub: string; bg: string; fg: string }> = {
  bb1: { title: 'KOPI SORE', sub: 'RP 15RB', bg: '#e9c46a', fg: '#3b240b' },
  bb2: { title: 'NGE-KOST', sub: 'SETIABUDI', bg: '#2a9d8f', fg: '#ffffff' },
  bb3: { title: 'TRANS JKT', sub: 'KORIDOR 6', bg: '#d9534f', fg: '#ffffff' },
  bb4: { title: 'SCBD HUB', sub: 'JAKSEL', bg: '#264653', fg: '#f4c95d' },
};

/** Papan reklame raksasa di tiang tinggi (pemandangan khas jalan raya Jakarta; menampilkan iklan kost pemain saat promosi aktif). */
function Billboard({ b }: { b: WorldBuilding }) {
  const cx = b.x + b.w / 2;
  const x0 = b.x - 0.55, x1 = b.x + b.w + 0.55, y = b.y + b.d * 0.5;
  const pole = boxFaces(cx - 0.07, y - 0.07, 0.14, 0.14, b.h - 16, 0);
  const frame = points([[x0, y, b.h - 17], [x1, y, b.h - 17], [x1, y, b.h], [x0, y, b.h]]);
  const isPlayerAd = !!ownership.activePromoName && (b.id === 'bb1' || b.id === 'bb2');
  const ad = BILLBOARD_ADS[b.id] ?? { title: 'JAKARTA', sub: 'INFO', bg: b.wall, fg: '#ffffff' };
  const bg = isPlayerAd ? '#1f7a70' : ad.bg;
  const fg = isPlayerAd ? '#fff7d6' : ad.fg;
  const label = isPlayerAd ? ownership.activePromoName!.slice(0, 12).toUpperCase() : ad.title;
  const sub = isPlayerAd ? '★ TERIMA KOST' : ad.sub;
  const mid = project(cx, y, b.h - 8.5);
  return (
    <g pointer-events="none">
      <ellipse cx={project(cx, y).sx} cy={project(cx, y).sy + 1} rx={5} ry={2} fill="#00000025" />
      <polygon points={pole.left} fill="#59616b" /><polygon points={pole.right} fill="#3d454f" />
      <polygon points={frame} fill={bg} stroke={isPlayerAd ? '#f4c95d' : '#3d454f'} stroke-width={isPlayerAd ? 1.5 : 1.1} />
      <g transform={`translate(${mid.sx},${mid.sy}) skewY(26.5)`}>
        <text y={-1.8} text-anchor="middle" font-size={5.2} font-weight={900} fill={fg}>{label}</text>
        <text y={4.8} text-anchor="middle" font-size={4.1} font-weight={800} fill={isPlayerAd ? '#f4c95d' : fg} opacity={0.92}>{sub}</text>
      </g>
    </g>
  );
}

/** Infinity Link Bridge oranye ikonik Tebet Eco Park melengkung di atas Jl. Tebet Raya + gazebo taman. */
function TebetEcoParkBridge() {
  const n0 = project(27.6, 33.7, 1);
  const n1 = project(29.4, 33.7, 1);
  const s0 = project(27.6, 37.3, 1);
  const s1 = project(29.4, 37.3, 1);
  const midL = project(27.2, 35.5, 22);
  const midR = project(29.8, 35.5, 22);
  const pilN = boxFaces(28.35, 33.8, 0.3, 0.3, 12, 0);
  const pilS = boxFaces(28.35, 36.9, 0.3, 0.3, 12, 0);
  return (
    <g pointer-events="none">
      <polygon points={pilN.left} fill="#c85a2b" /><polygon points={pilN.right} fill="#9e421c" />
      <polygon points={pilS.left} fill="#c85a2b" /><polygon points={pilS.right} fill="#9e421c" />
      {/* Dek melengkung penghubung Eco Park Utara & Selatan */}
      <path d={`M${n0.sx} ${n0.sy} Q${midL.sx} ${midL.sy} ${s0.sx} ${s0.sy} L${s1.sx} ${s1.sy} Q${midR.sx} ${midR.sy} ${n1.sx} ${n1.sy} Z`} fill="#e86f34" stroke="#b34717" stroke-width={1} />
      <path d={`M${n0.sx} ${n0.sy - 6} Q${midL.sx} ${midL.sy - 7} ${s0.sx} ${s0.sy - 6}`} fill="none" stroke="#ff9f68" stroke-width={1.6} />
      <path d={`M${n1.sx} ${n1.sy - 6} Q${midR.sx} ${midR.sy - 7} ${s1.sx} ${s1.sy - 6}`} fill="none" stroke="#ff9f68" stroke-width={1.6} />
    </g>
  );
}

function TebetGazebo() {
  const c = project(25.5, 38.4);
  return (
    <g transform={`translate(${c.sx},${c.sy})`} pointer-events="none">
      <ellipse cx={0} cy={2} rx={13} ry={5} fill="#00000024" />
      <polygon points="-10,1 0,-4 10,1 0,6" fill="#d9c6a3" stroke="#8a6c44" stroke-width={0.6} />
      <line x1={-7} y1={0} x2={-7} y2={-11} stroke="#7a5233" stroke-width={1.4} />
      <line x1={7} y1={0} x2={7} y2={-11} stroke="#7a5233" stroke-width={1.4} />
      <line x1={0} y1={4} x2={0} y2={-8} stroke="#7a5233" stroke-width={1.4} />
      <polygon points="0,-20 -13,-10 0,-6 13,-10" fill="#c05a2b" stroke="#8a3714" stroke-width={0.7} />
      <polygon points="0,-20 0,-6 13,-10" fill="#9e431c" />
    </g>
  );
}

/** Tiang listrik dan kabel yang menjuntai di atas gang: lapisan atas peta, tanpa interaksi. */
export function UtilityWires() {
  const out: JSX.Element[] = [];
  const z = 40;
  WIRES.forEach(([a, c], i) => {
    const p = project(a![0], a![1], z), q = project(c![0], c![1], z);
    const sag = 5 + (i % 3) * 1.5;
    for (const off of [0, 2.4]) {
      out.push(<path key={`w${i}_${off}`} d={`M${p.sx} ${p.sy + off} Q${(p.sx + q.sx) / 2} ${(p.sy + q.sy) / 2 + off + sag} ${q.sx} ${q.sy + off}`} fill="none" stroke="#2b2f36" stroke-width={0.8} opacity={0.75} />);
    }
  });
  POLES.forEach(([x, y]) => {
    const g0 = project(x, y, 0), g1 = project(x, y, z + 3);
    out.push(
      <g key={`pole${x}_${y}`}>
        <ellipse cx={g0.sx} cy={g0.sy + 0.6} rx={2.6} ry={1} fill="#00000028" />
        <line x1={g0.sx} y1={g0.sy} x2={g1.sx} y2={g1.sy} stroke="#7a6b58" stroke-width={2.2} />
        <line x1={g1.sx - 6} y1={g1.sy + 2} x2={g1.sx + 6} y2={g1.sy + 2} stroke="#5a4d3f" stroke-width={1.5} />
      </g>,
    );
  });
  return <g pointer-events="none">{out}</g>;
}

/** Lampu lalu lintas: tiang di sudut persimpangan dengan tiga lampu yang bergantian merah, hijau, kuning. */
function TrafficLight({ x, y, phase }: { x: number; y: number; phase: number }) {
  const p = project(x + 0.5, y + 0.5);
  return (
    <g transform={`translate(${p.sx},${p.sy})`} pointer-events="none" ref={(el: SVGGElement | null) => registerSignal(`${x}_${y}`, el, phase)}>
      <ellipse cx={0} cy={1} rx={3} ry={1.2} fill="#00000025" />
      <rect x={-0.8} y={-24} width={1.6} height={24} fill="#4a525c" />
      <rect x={-2.8} y={-34} width={5.6} height={11} rx={1.3} fill="#2b2f36" stroke="#111" stroke-width={0.4} />
      <circle class="sig-r" cx={0} cy={-31.4} r={1.5} fill="#ff4d3d" opacity={0.16} />
      <circle class="sig-y" cx={0} cy={-28.4} r={1.5} fill="#ffcf3d" opacity={0.16} />
      <circle class="sig-g" cx={0} cy={-25.4} r={1.5} fill="#3ddc84" opacity={0.16} />
    </g>
  );
}

/** Motor terparkir. */
function ParkedMotor({ x, y, color, flip }: { x: number; y: number; color: string; flip?: boolean }) {
  const p = project(x, y);
  return (
    <g transform={`translate(${p.sx},${p.sy}) scale(${flip ? -1 : 1},1)`} pointer-events="none">
      <ellipse cx={0} cy={1} rx={7} ry={2.2} fill="#00000030" />
      <circle cx={-5} cy={-1.8} r={1.9} fill="#1f2329" /><circle cx={5} cy={-1.8} r={1.9} fill="#1f2329" />
      <path d="M-5 -2 L-2 -6 H3 L5.5 -2.6 Z" fill={color} stroke="#0003" stroke-width={0.4} />
      <rect x={-2.6} y={-7.6} width={4} height={1.8} rx={0.8} fill="#2b2f36" />
      <line x1={3.2} y1={-6} x2={4.4} y2={-9.2} stroke="#4a525c" stroke-width={0.9} />
      <circle cx={4.8} cy={-5.4} r={0.8} fill="#ffe9a0" />
    </g>
  );
}

/** Tenda/kios kaki lima beratap bergaris dengan meja dagangan; tutup di luar jam bukanya (kain penutup, tanpa penjual). */
function Stall({ x, y, color, hours, label }: { x: number; y: number; color: string; hours: [number, number][]; label?: string }) {
  const p = project(x, y);
  return (
    <g transform={`translate(${p.sx},${p.sy})`} pointer-events="none" class="stall" data-open="1" ref={(el: SVGGElement | null) => registerStall(`${x}_${y}`, el, hours)}>
      <ellipse cx={0} cy={1.5} rx={11} ry={3.4} fill="#00000028" />
      <rect x={-8} y={-12} width={1} height={12} fill="#7a5233" /><rect x={7} y={-12} width={1} height={12} fill="#7a5233" />
      <rect x={-8.5} y={-6.5} width={17} height={5} rx={0.8} fill="#a06c45" stroke="#6b4a33" stroke-width={0.5} />
      <g class="stall-wares">
        <rect x={-6.5} y={-8.2} width={4} height={1.8} rx={0.6} fill="#e9d8b2" /><rect x={-1.5} y={-8.2} width={3} height={1.8} rx={0.6} fill="#f2c94c" />
      </g>
      <g class="stall-awning">
        {[0, 1, 2, 3, 4, 5].map((i) => <polygon key={i} points={`${-10 + i * 3.4},-12 ${-6.6 + i * 3.4},-12 ${-6.6 + i * 3.4},-17 ${-10 + i * 3.4},-15`} fill={i % 2 ? '#ffffff' : color} />)}
        <path d="M-10 -15 L0 -19 L10 -15" fill="none" stroke={shade(color, 0.7)} stroke-width={0.8} />
      </g>
      <g class="stall-staff">
        <rect x={-1.2} y={-14.6} width={2.4} height={5} rx={1} fill="#e8794f" /><circle cx={0} cy={-16} r={1.5} fill="#e7b48a" />
      </g>
      <rect class="stall-shutter" x={-8.5} y={-12} width={17} height={11} rx={0.6} fill="#8d949b" />
      {label && <title>{label}</title>}
    </g>
  );
}

/** Pos satpam kecil di pojok halaman kost: atap, jendela menghadap jalan, dan papan "SATPAM"; jendela menyala bila dijaga. */
function GuardPostView({ guarded }: { guarded: boolean }) {
  const { x, y } = GUARD_POST;
  const f = boxFaces(x + 0.1, y + 0.1, 0.8, 0.8, 15);
  const roof = boxFaces(x - 0.02, y - 0.02, 1.04, 1.04, 2.2, 15);
  const win = (u0: number, u1: number, onLeft: boolean): string =>
    onLeft ? points([[x + 0.1 + u0 * 0.8, y + 0.9, 5], [x + 0.1 + u1 * 0.8, y + 0.9, 5], [x + 0.1 + u1 * 0.8, y + 0.9, 11], [x + 0.1 + u0 * 0.8, y + 0.9, 11]])
      : points([[x + 0.9, y + 0.1 + u0 * 0.8, 5], [x + 0.9, y + 0.1 + u1 * 0.8, 5], [x + 0.9, y + 0.1 + u1 * 0.8, 11], [x + 0.9, y + 0.1 + u0 * 0.8, 11]]);
  const c = project(x + 0.5, y + 0.9, 18);
  return (
    <g pointer-events="none" class="guard-post">
      <polygon points={boxFaces(x + 0.02, y + 0.02, 0.96, 0.96, 1.2).top} fill="#c9c3b3" />
      <polygon points={f.left} fill="#dfe6ea" /><polygon points={f.right} fill="#bcc7ce" />
      <polygon points={win(0.18, 0.82, true)} fill={guarded ? '#ffe8a3' : '#6f7d88'} stroke="#4a525c" stroke-width={0.5} />
      <polygon points={win(0.2, 0.8, false)} fill={guarded ? '#ffe8a3' : '#6f7d88'} stroke="#4a525c" stroke-width={0.5} />
      <polygon points={roof.left} fill="#2f5d8a" /><polygon points={roof.right} fill="#264a6e" /><polygon points={roof.top} fill="#3b74ad" />
      <text x={c.sx} y={c.sy + 4} text-anchor="middle" font-size={3.6} font-weight={800} fill="#fff">SATPAM</text>
    </g>
  );
}

/** Tumpukan bahan bangunan dan rambu proyek di halaman kost selama tukang bekerja. */
function ConstructionPile() {
  const [bx, by] = STAFF_SPOTS.bahan;
  const p = project(bx, by);
  return (
    <g transform={`translate(${p.sx},${p.sy})`} pointer-events="none" class="construction-pile">
      <ellipse cx={0} cy={1.2} rx={9} ry={2.8} fill="#00000026" />
      <path d="M-8 0 L-3 -6 L3 -6 L8 0 Z" fill="#d8c28f" stroke="#a58c4c" stroke-width={0.4} />
      {[0, 1, 2].map((i) => <rect key={i} x={-6 + i * 4.2} y={-4 - (i % 2) * 2.6} width={3.8} height={2} fill="#b5523b" stroke="#7a2f20" stroke-width={0.3} />)}
      <rect x={6.6} y={-14} width={0.9} height={14} fill="#6b4a33" />
      <polygon points="3,-15 11,-15 11,-9 3,-9" fill="#f4c20d" stroke="#6b4a33" stroke-width={0.4} />
      <path d="M4.2 -10 L7 -14 L9.8 -10 Z" fill="none" stroke="#222" stroke-width={0.6} />
    </g>
  );
}

type Item = { key: number; el: JSX.Element };

/** Jalur layang MRT Setiabudi (x=18.5..32.5, y=6.85) tempat kereta MRT Ratangga melintas. */
export function MrtViaduct() {
  const deck = boxFaces(18.5, 6.55, 14.0, 0.65, 2.2, 18.2);
  const piers = [19.3, 22.8, 27.1, 31.6];
  return (
    <g pointer-events="none">
      {piers.map((px, i) => {
        const pf = boxFaces(px - 0.14, 6.72, 0.28, 0.28, 18.2, 0);
        return (
          <g key={`mp_${i}`}>
            <polygon points={pf.left} fill="#aeb8c2" />
            <polygon points={pf.right} fill="#8a95a0" />
          </g>
        );
      })}
      <polygon points={deck.left} fill="#c4cdd6" stroke="#8f9aa6" stroke-width={0.5} />
      <polygon points={deck.right} fill="#9ea8b3" />
      <polygon points={deck.top} fill="#dce3ea" stroke="#8f9aa6" stroke-width={0.5} />
      <polyline points={points([[18.5, 6.76, 20.5], [32.5, 6.76, 20.5]])} stroke="#5c6873" stroke-width={0.9} />
      <polyline points={points([[18.5, 6.98, 20.5], [32.5, 6.98, 20.5]])} stroke="#5c6873" stroke-width={0.9} />
    </g>
  );
}

/** Pin momen acak kota yang bisa diketuk pemain di peta untuk klaim bonus ringan harian. */
export function CityMomentPin({ x, y, icon, label, onTap }: { x: number; y: number; icon: string; label: string; onTap: () => void }) {
  const p = project(x, y, 22);
  return (
    <g transform={`translate(${p.sx},${p.sy})`} class="tap" onClick={tap(onTap)}>
      <g class="kbounce">
        <ellipse cx={0} cy={26} rx={9} ry={3} fill="#00000034" />
        <polygon points="-5,17 5,17 0,25" fill="#f59e0b" stroke="#fff" stroke-width={1.2} stroke-linejoin="round" />
        <circle cx={0} cy={6} r={14} fill="#f59e0b" stroke="#fff7d6" stroke-width={2.2} />
        <circle class="twinkle" cx={0} cy={6} r={17} fill="none" stroke="#fde047" stroke-width={1.2} opacity={0.75} />
        <text y={11} text-anchor="middle" font-size={13}>{icon}</text>
        <title>{label}</title>
      </g>
    </g>
  );
}

/** Benda berdiri terurut kedalaman, dipisah: di belakang kost dan di depan kost. */
export function standingItems(kost: { x: number; y: number; w: number; d: number }, zoom = 1, unlockedNorth = false, raining = false, dynamic: Walker[] = [], site: { guarded?: boolean; building?: boolean; branch?: boolean } = {}): { behind: JSX.Element[]; front: JSX.Element[]; defs: JSX.Element[] } {
  const items: Item[] = [];
  const jakarta = activeWorldId() === 'jakarta';
  const yogya = activeWorldId() === 'yogyakarta';
  for (const b of BUILDINGS) {
    const el = b.type === 'bridge' ? <Bridge b={b} />
      : b.type === 'monumen' ? (yogya ? <YogyaMonument b={b} onTap={tap(() => interaction.onBuilding(b))} /> : <Monument b={b} />)
      : b.type === 'joglo' ? <JogloHall b={b} onTap={tap(() => interaction.onBuilding(b))} />
      : b.type === 'angkringan' ? <AngkringanPlaza b={b} onTap={tap(() => interaction.onBuilding(b))} />
      : b.type === 'jpo' ? <Jpo b={b} />
      : b.type === 'billboard' ? <Billboard b={b} />
      : <Box b={b} unlockedNorth={unlockedNorth} />;
    items.push({ key: depthKey(b), el: <g key={b.id}>{el}</g> });
  }
  for (const [x, y] of TREES) items.push({ key: x + y + 1, el: <Tree key={`tr${x}_${y}`} x={x} y={y} /> });
  if (unlockedNorth) {
    for (const [x, y] of NORTH_EXTRA_TREES) items.push({ key: x + y + 1, el: <Tree key={`ntr${x}_${y}`} x={x} y={y} /> });
  }
  if (jakarta) items.push({ key: 28.5 + 37.5, el: <TebetEcoParkBridge key="tebet-link" /> });
  if (jakarta && (!zoom || zoom > 0.6)) items.push({ key: 25.5 + 38.4 + 0.5, el: <TebetGazebo key="tebet-gazebo" /> });
  if (yogya) {
    // Saung bambu & orang-orangan sawah di hamparan sawah kaki Merapi dan Karangwuni
    for (const [sx, sy] of [[3, 2], [29, 5], [6, 31]] as const) {
      items.push({ key: sx + sy + 1, el: <SawahSaung key={`sg_${sx}_${sy}`} x={sx} y={sy} /> });
    }
    if (!zoom || zoom > 0.6) {
      for (const [sx, sy, sh] of [[14, 6, '#e05a47'], [35, 1, '#3b74ad'], [8, 36, '#e89b3c']] as const) {
        items.push({ key: sx + sy + 0.9, el: <Scarecrow key={`sc_${sx}_${sy}`} x={sx} y={sy} shirt={sh} /> });
      }
    }
  }
  for (const l of LOTS) {
    if (l.requiresNorth && !unlockedNorth) continue;
    items.push({ key: depthKey(l) - 0.5, el: <LotView key={l.id} id={l.id} zoom={zoom} /> });
  }
  const far = zoom <= 0.6; // zoom jauh: benda kecil tak terlihat, jadi tak digambar
  if (!far) for (const [x, y] of lampPositions()) items.push({ key: x + y + 0.2, el: <Lamp key={`lp${x}_${y}`} x={x} y={y} /> });
  if (!far) for (const p of propList()) items.push({ key: p.x + p.y + 0.1, el: <PropView key={`pr${p.x}_${p.y}`} p={p} /> });
  for (const sg of SIGNALS) items.push({ key: sg.x + sg.y + 0.6, el: <TrafficLight key={`sg${sg.x}_${sg.y}`} {...sg} /> });
  if (!far) PARKED.forEach((m, i) => items.push({ key: m.x + m.y + 0.05, el: <ParkedMotor key={`pm${i}`} {...m} /> }));
  STALLS.forEach((st, i) => items.push({
    key: st.x + st.y + 0.05,
    el: st.kind === 'angkringan' ? <AngkringanStall key={`st${i}`} {...st} /> : <Stall key={`st${i}`} {...st} />,
  }));
  if (!site.branch) items.push({ key: GUARD_POST.x + GUARD_POST.y + 1.1, el: <GuardPostView key="guardpost" guarded={!!site.guarded} /> });
  if (site.building) items.push({ key: STAFF_SPOTS.bahan[0] + STAFF_SPOTS.bahan[1] + 0.02, el: <ConstructionPile key="pile" /> });
  // Pejalan: tiap salinan disisipkan di antara bangunan/pohon/kost sesuai kedalamannya, jadi bisa tertutup bangunan.
  const occluders = [
    ...BUILDINGS.filter((b) => b.type !== 'bridge').map((b) => ({ x: b.x, y: b.y, w: b.w, d: b.d, key: depthKey(b) })),
    ...TREES.map(([x, y]) => ({ x, y, w: 1, d: 1, key: x + y + 1 })),
    { x: kost.x, y: kost.y, w: kost.w, d: kost.d, key: depthKey(kost) },
  ];
  const wk = walkerItems(occluders, raining, dynamic);
  items.push(...wk.items);
  items.sort((a, b) => a.key - b.key);
  const kk = depthKey(kost);
  return { behind: items.filter((i) => i.key <= kk).map((i) => i.el), front: items.filter((i) => i.key > kk).map((i) => i.el), defs: wk.defs };
}

export function ParkingSign({ label, hint }: { label: string; hint: string }) {
  const c = project(PARKING.x + PARKING.w / 2, PARKING.y + PARKING.d / 2);
  // Lebar mengikuti teks terpanjang supaya tidak bocor keluar papan.
  const w = Math.max(72, Math.max(label.length * 4.9, hint.length * 3.7) + 16);
  return (
    <g transform={`translate(${c.sx},${c.sy})`} class="tap" onClick={tap(() => interaction.onParking())}>
      <rect x={-w / 2} y={-10} width={w} height={20} rx={3} fill="#2f7d4f" stroke="#fff" stroke-width={1} />
      <text y={-1} text-anchor="middle" font-size={6.5} font-weight={800} fill="#fff">{label}</text>
      <text y={6.5} text-anchor="middle" font-size={5.4} fill="#d4f0dd">{hint}</text>
    </g>
  );
}

/**
 * Kost cabang di kota lain: bila belum dibuka tampak sebagai lahan kosong bertanda "Buka cabang"; bila sudah dibuka tampak
 * sebagai bangunan kost dua lantai milik pemain dengan papan nama, bintang renovasi, dan pendapatan bulan lalu.
 */
export function BranchBuilding({ fp, owned, level, income, manager, openCost, title, cityId = 'jakarta', hour = 12, occ, rooms, alerts, activity }: {
  occ?: { occupied: number; total: number };
  rooms?: BranchRoom[];
  alerts?: { prospects: number; dirty: number; arrears: number };
  activity?: PondokActivityKind | null;
  cityId?: string;
  hour?: number;
  fp: { x: number; y: number; w: number; d: number };
  owned: boolean;
  level: number;
  income: number;
  manager: boolean;
  openCost: number;
  title: string;
}) {
  const c = project(fp.x + fp.w / 2, fp.y + fp.d / 2);
  const lot = points([[fp.x, fp.y, 0.4], [fp.x + fp.w, fp.y, 0.4], [fp.x + fp.w, fp.y + fp.d, 0.4], [fp.x, fp.y + fp.d, 0.4]]);
  const fmtJt = (n: number): string => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')} jt` : `${Math.round(n / 1000)} rb`);
  if (!owned) {
    return (
      <g class="tap" onClick={tap(() => interaction.onBranch())}>
        <polygon points={lot} fill="#2a9d8f22" stroke="#1f7a70" stroke-width={2.2} stroke-dasharray="6 4" />
        <g transform={`translate(${c.sx},${c.sy - 12})`}>
          <rect x={-46} y={-11} width={92} height={22} rx={4} fill="#1f7a70" stroke="#fff" stroke-width={1} />
          <text y={-1} text-anchor="middle" font-size={6.6} font-weight={800} fill="#fff">KOST CABANG · BUKA</text>
          <text y={6.6} text-anchor="middle" font-size={5.6} fill="#d4f0ea">{title} · Rp {fmtJt(openCost)}</text>
        </g>
      </g>
    );
  }
  const h = 34 + level * 6;
  const joglo = cityId === 'yogyakarta';
  return (
    <g class="tap" onClick={tap(() => interaction.onBranch())}>
      <polygon points={lot} fill="#6fb36a66" stroke="#2f7d4f" stroke-width={2} />
      {joglo ? (
        <JogloKost
          fp={fp}
          level={level}
          hour={hour}
          {...(occ ? { occ } : {})}
          {...(rooms ? { rooms } : {})}
          {...(alerts ? { alerts } : {})}
          {...(activity ? { activity } : {})}
        />
      ) : cityId === 'bandung' ? (
        <DagoKost fp={fp} level={level} hour={hour} {...(occ ? { occ } : {})} />
      ) : cityId === 'surabaya' ? (
        <TunjunganKost fp={fp} level={level} hour={hour} {...(occ ? { occ } : {})} />
      ) : (
        <>
          <Box b={{ id: 'branch_kost', type: 'rival', x: fp.x + 0.2, y: fp.y + 0.2, w: fp.w - 0.4, d: fp.d - 0.4, h, wall: '#bfe3d0', roof: '#2e8b6a' }} />
          <polygon points={points([[fp.x + 0.6, fp.y + fp.d - 0.18, 22], [fp.x + fp.w - 0.6, fp.y + fp.d - 0.18, 22], [fp.x + fp.w - 0.6, fp.y + fp.d - 0.18, 27], [fp.x + 0.6, fp.y + fp.d - 0.18, 27]])} fill="#1f7a70" stroke="#fff7e0" stroke-width={0.8} pointer-events="none" />
          <g transform={`translate(${c.sx},${c.sy - h - 22})`}>
            <rect x={-44} y={-10} width={88} height={20} rx={4} fill="#1f7a70" stroke="#fff" stroke-width={1} />
            <text y={-1} text-anchor="middle" font-size={6.4} font-weight={800} fill="#fff">KOST CABANG{level > 0 ? ' ' + '★'.repeat(level) : ''}</text>
            <text y={6.4} text-anchor="middle" font-size={5.4} fill="#d4f0ea">{title}{occ && occ.total > 0 ? ` · ${occ.occupied}/${occ.total}` : ''}{manager ? ' · manajer' : ''}</text>
          </g>
        </>
      )}
      {income > 0 && (
        <g transform={`translate(${c.sx + 34},${c.sy - h - 46})`}>
          <g class="kbounce-soft">
            <rect x={-20} y={-7} width={40} height={12} rx={6} fill="#f4c95d" stroke="#7a5a00" stroke-width={0.8} />
            <text y={1.5} text-anchor="middle" font-size={5.8} font-weight={900} fill="#3a2b00">+{fmtJt(income)}/bln</text>
          </g>
        </g>
      )}
    </g>
  );
}
