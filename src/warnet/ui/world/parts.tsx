import { L, P, pts, shade, type Pt, type Tone } from './iso';

/** Titik pada sisi kiri-bawah (gy = y+d), u 0..1 sepanjang gx. */
const leftPt = (x: number, y: number, w: number, d: number, u: number, z: number): Pt => P(x + u * w, y + d, z);
/** Titik pada sisi kanan-bawah (gx = x+w), u 0..1 sepanjang gy. */
const rightPt = (x: number, y: number, w: number, d: number, u: number, z: number): Pt => P(x + w, y + u * d, z);

export interface BoxProps {
  x: number; y: number; w: number; d: number; h: number; color: string; tone: Tone;
  windows?: boolean; roof?: { color: string; h: number }; stroke?: string; base?: number;
}

/** Balok isometrik dengan jendela dan atap pelana opsional. */
export function Box({ x, y, w, d, h, color, tone, windows = true, roof, stroke = '#1e293b', base = 0 }: BoxProps) {
  const c = tone.c;
  const left = c(color); const right = c(shade(color, -0.16)); const top = c(shade(color, 0.12));
  const win = tone.night ? '#fde68a' : '#bfe1f5';
  const rows = Math.max(1, Math.floor((h - 14) / 30));
  const lc = Math.max(1, Math.floor(w * 2)); const rc = Math.max(1, Math.floor(d * 2));
  const quad = (f: (u: number, z: number) => Pt, u0: number, u1: number, z0: number, z1: number) => pts([f(u0, z0), f(u1, z0), f(u1, z1), f(u0, z1)]);
  const lf = (u: number, z: number) => leftPt(x, y, w, d, u, z + base);
  const rf = (u: number, z: number) => rightPt(x, y, w, d, u, z + base);
  const wins: preact.JSX.Element[] = [];
  if (windows) {
    for (let r = 0; r < rows; r++) {
      const z0 = 12 + r * 30; const z1 = z0 + 17;
      for (let k = 0; k < lc; k++) wins.push(<polygon key={`l${r}-${k}`} points={quad(lf, (k + 0.22) / lc, (k + 0.78) / lc, z0, z1)} fill={win} stroke="#475569" stroke-width={0.8} />);
      for (let k = 0; k < rc; k++) wins.push(<polygon key={`r${r}-${k}`} points={quad(rf, (k + 0.22) / rc, (k + 0.78) / rc, z0, z1)} fill={tone.night ? '#f6d86a' : '#a9cfe6'} stroke="#475569" stroke-width={0.8} />);
    }
  }
  const H = h + base;
  return (
    <g>
      <polygon points={pts([P(x, y + d, base), P(x + w, y + d, base), P(x + w, y + d, H), P(x, y + d, H)])} fill={left} stroke={stroke} stroke-width={1.4} stroke-linejoin="round" />
      <polygon points={pts([P(x + w, y, base), P(x + w, y + d, base), P(x + w, y + d, H), P(x + w, y, H)])} fill={right} stroke={stroke} stroke-width={1.4} stroke-linejoin="round" />
      {!roof && <polygon points={pts([P(x, y, H), P(x + w, y, H), P(x + w, y + d, H), P(x, y + d, H)])} fill={top} stroke={stroke} stroke-width={1.4} stroke-linejoin="round" />}
      {wins}
      {roof && (
        <g>
          <polygon points={pts([P(x - 0.06, y + d + 0.08, H), P(x + w + 0.06, y + d + 0.08, H), P(x + w + 0.06, y + d / 2, H + roof.h), P(x - 0.06, y + d / 2, H + roof.h)])} fill={c(roof.color)} stroke={stroke} stroke-width={1.4} stroke-linejoin="round" />
          <polygon points={pts([P(x + w + 0.06, y - 0.08, H), P(x + w + 0.06, y + d + 0.08, H), P(x + w + 0.06, y + d / 2, H + roof.h)])} fill={c(shade(roof.color, -0.2))} stroke={stroke} stroke-width={1.4} stroke-linejoin="round" />
          <polygon points={pts([P(x - 0.06, y - 0.08, H), P(x + w + 0.06, y - 0.08, H), P(x + w + 0.06, y + d / 2, H + roof.h), P(x - 0.06, y + d / 2, H + roof.h)])} fill={c(shade(roof.color, 0.08))} stroke={stroke} stroke-width={1.2} stroke-linejoin="round" opacity={0.0} />
        </g>
      )}
    </g>
  );
}

export function Tree({ gx, gy, s = 1, tone }: { gx: number; gy: number; s?: number; tone: Tone }) {
  const [x, y] = P(gx, gy, 0);
  const c = tone.c;
  return (
    <g>
      <ellipse cx={x} cy={y} rx={14 * s} ry={6 * s} fill="#00000026" />
      <rect x={x - 2.4 * s} y={y - 20 * s} width={4.8 * s} height={20 * s} fill={c('#7a5233')} stroke="#1e293b" stroke-width={1} />
      <ellipse cx={x} cy={y - 32 * s} rx={17 * s} ry={19 * s} fill={c('#3f9a5b')} stroke="#1e293b" stroke-width={1.2} />
      <ellipse cx={x - 5 * s} cy={y - 38 * s} rx={9 * s} ry={11 * s} fill={c('#58b873')} />
    </g>
  );
}

/** Mobil kecil yang bergerak di jalan (disusun di dalam <g> yang dianimasikan). */
export function Car({ color, along, tone }: { color: string; along: 'x' | 'y'; tone: Tone }) {
  const l = 0.55; const w = 0.3; const h = 13;
  const [a, b] = along === 'x' ? [l, w] : [w, l];
  const c = tone.c;
  const top = (z: number) => pts([L(0, 0, z), L(a, 0, z), L(a, b, z), L(0, b, z)]);
  return (
    <g>
      <polygon points={pts([L(0, b, 0), L(a, b, 0), L(a, b, h), L(0, b, h)])} fill={c(color)} stroke="#1e293b" stroke-width={1.2} />
      <polygon points={pts([L(a, 0, 0), L(a, b, 0), L(a, b, h), L(a, 0, h)])} fill={c(shade(color, -0.18))} stroke="#1e293b" stroke-width={1.2} />
      <polygon points={top(h)} fill={c(shade(color, 0.12))} stroke="#1e293b" stroke-width={1.2} />
      <polygon points={pts([L(a * 0.28, b * 0.2, h), L(a * 0.72, b * 0.2, h), L(a * 0.72, b * 0.8, h), L(a * 0.28, b * 0.8, h)].map(([x, y]) => [x, y - 6] as Pt))} fill={c('#bfe1f5')} stroke="#1e293b" stroke-width={1} />
    </g>
  );
}

/** Motor parkir (bentuk sederhana). */
export function Bike({ gx, gy, color, tone }: { gx: number; gy: number; color: string; tone: Tone }) {
  const [x, y] = P(gx, gy, 0);
  return (
    <g>
      <ellipse cx={x} cy={y + 1} rx={9} ry={3.4} fill="#00000026" />
      <rect x={x - 8} y={y - 7} width={16} height={5} rx={2.5} fill={tone.c(color)} stroke="#1e293b" stroke-width={1} />
      <circle cx={x - 7} cy={y - 1.5} r={2.8} fill="#1e293b" /><circle cx={x + 7} cy={y - 1.5} r={2.8} fill="#1e293b" />
      <rect x={x - 2} y={y - 11} width={5} height={5} rx={1.5} fill={tone.c('#334155')} />
    </g>
  );
}

/** Orang kecil berjalan. */
export function Pawn({ color, skin = '#f2c9a0', tone }: { color: string; skin?: string; tone: Tone }) {
  return (
    <g>
      <ellipse cx={0} cy={0} rx={5.5} ry={2.2} fill="#00000026" />
      <rect x={-3} y={-12} width={6} height={9} rx={2.4} fill={tone.c(color)} stroke="#1e293b" stroke-width={0.9} />
      <circle cx={0} cy={-16} r={3.6} fill={tone.c(skin)} stroke="#1e293b" stroke-width={0.9} />
      <rect x={-2.4} y={-3} width={2} height={4} fill="#334155" /><rect x={0.6} y={-3} width={2} height={4} fill="#334155" />
    </g>
  );
}
