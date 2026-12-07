import type { JSX } from 'preact';
import { boxFaces, points, project, shade } from '../../engine/iso';
import type { WorldBuilding } from '../../data/world';
import { registerStall } from './ambient';

type P3 = readonly [number, number, number];

const WOOD = '#7a4a2a';

/** Atap limasan / joglo bertingkat bergaya Jawa untuk Pendopo Joglo & Grha Sabha Pramana. */
function JogloRoofTier({ x, y, w, d, z, rh, ridge, color, ov = 0.14 }: {
  x: number; y: number; w: number; d: number; z: number; rh: number; ridge: number; color: string; ov?: number;
}): JSX.Element {
  const A: P3 = [x - ov, y - ov, z];
  const B: P3 = [x + w + ov, y - ov, z];
  const C: P3 = [x + w + ov, y + d + ov, z];
  const D: P3 = [x - ov, y + d + ov, z];
  const cy = y + d / 2;
  const r = Math.max(0.05, Math.min(ridge, w / 2 - 0.05));
  const R1: P3 = [x + w / 2 - r, cy, z + rh];
  const R2: P3 = [x + w / 2 + r, cy, z + rh];
  return (
    <g pointer-events="none">
      <polygon points={points([A, B, R2, R1])} fill={shade(color, 0.72)} />
      <polygon points={points([A, D, R1])} fill={shade(color, 0.8)} />
      <polygon points={points([D, C, R2, R1])} fill={shade(color, 1.08)} />
      <polygon points={points([B, C, R2])} fill={shade(color, 0.88)} />
      {[0.28, 0.56, 0.8].map((k) => (
        <polyline
          key={k}
          points={points([
            [D[0] + (R1[0] - D[0]) * k, D[1] + (R1[1] - D[1]) * k, z + rh * k],
            [C[0] + (R2[0] - C[0]) * k, C[1] + (R2[1] - C[1]) * k, z + rh * k],
          ])}
          stroke={shade(color, 0.6)}
          stroke-width={0.6}
          opacity={0.55}
          fill="none"
        />
      ))}
      <polyline points={points([R1, R2])} stroke="#f3d89b" stroke-width={1.3} stroke-linecap="round" fill="none" />
    </g>
  );
}

/** Pendopo Joglo (Balai Warga & Grha Sabha Pramana UGM): umpak batu, pilar kayu jati terbuka, atap joglo tumpang. */
export function JogloHall({ b, onTap }: { b: WorldBuilding; onTap: () => void }): JSX.Element {
  const roofCol = b.roof ?? '#8f4627';
  const baseH = 4;
  const colH = Math.max(13, b.h - 10);
  const plinth = boxFaces(b.x + 0.04, b.y + 0.04, b.w - 0.08, b.d - 0.08, baseH);
  const inner = boxFaces(b.x + 0.45, b.y + 0.35, b.w - 0.9, b.d - 0.85, colH, baseH);
  const lantern = project(b.x + b.w / 2, b.y + b.d - 0.35, baseH + colH - 3);
  const pillarCount = Math.max(3, Math.round(b.w) + 1);
  const pillars: JSX.Element[] = [];
  for (let i = 0; i < pillarCount; i++) {
    const px = b.x + 0.22 + (i * (b.w - 0.44)) / (pillarCount - 1);
    const bot = project(px, b.y + b.d - 0.16, baseH);
    const top = project(px, b.y + b.d - 0.16, baseH + colH);
    pillars.push(<line key={`pf${i}`} x1={bot.sx} y1={bot.sy} x2={top.sx} y2={top.sy} stroke={WOOD} stroke-width={2.1} stroke-linecap="round" />);
  }
  const sideBot = project(b.x + b.w - 0.16, b.y + b.d * 0.5, baseH);
  const sideTop = project(b.x + b.w - 0.16, b.y + b.d * 0.5, baseH + colH);
  const crown = project(b.x + b.w / 2, b.y + b.d / 2, baseH + colH + 22);

  return (
    <g class="tap" onClick={onTap}>
      <polygon
        class="bshadow"
        style="--bh:1.1"
        points={points([[b.x + 0.1, b.y + 0.1, 0], [b.x + b.w + 0.1, b.y + 0.1, 0], [b.x + b.w + 0.1, b.y + b.d + 0.1, 0], [b.x + 0.1, b.y + b.d + 0.1, 0]])}
        fill="#1a2a1a"
      />
      {/* Umpak / lantai pendopo */}
      <polygon points={plinth.left} fill="#c4b597" />
      <polygon points={plinth.right} fill="#a8987a" />
      <polygon points={plinth.top} fill="#e6dcc3" stroke="#b6a686" stroke-width={0.5} />
      {/* Ruang dalam kayu / dinding krem */}
      <polygon points={inner.left} fill={b.wall} stroke="#9c8a6a" stroke-width={0.4} />
      <polygon points={inner.right} fill={shade(b.wall, 0.84)} />
      {/* Pintu gebyok kayu di tengah */}
      <polygon
        points={points([
          [b.x + b.w / 2 - 0.35, b.y + b.d - 0.5, baseH],
          [b.x + b.w / 2 + 0.35, b.y + b.d - 0.5, baseH],
          [b.x + b.w / 2 + 0.35, b.y + b.d - 0.5, baseH + 10],
          [b.x + b.w / 2 - 0.35, b.y + b.d - 0.5, baseH + 10],
        ])}
        fill="#6b3d20"
        stroke="#e2c282"
        stroke-width={0.6}
      />
      {/* Tiang pendopo depan & samping */}
      {pillars}
      <line x1={sideBot.sx} y1={sideBot.sy} x2={sideTop.sx} y2={sideTop.sy} stroke={shade(WOOD, 0.85)} stroke-width={2} />
      {/* Lampu gantung hangat di teras pendopo */}
      <circle cx={lantern.sx} cy={lantern.sy} r={2.4} fill="#ffe599" opacity={0.9} />
      {/* Atap joglo tingkat 1 (lebar) & tingkat 2 (tajug/brumbungan tinggi) */}
      <JogloRoofTier x={b.x} y={b.y} w={b.w} d={b.d} z={baseH + colH - 1} rh={11} ridge={b.w * 0.32} color={roofCol} ov={0.22} />
      <JogloRoofTier
        x={b.x + b.w * 0.2}
        y={b.y + b.d * 0.22}
        w={b.w * 0.6}
        d={b.d * 0.56}
        z={baseH + colH + 8}
        rh={14}
        ridge={b.w * 0.14}
        color={shade(roofCol, 1.06)}
        ov={0.12}
      />
      {/* Mahkota mustaka emas kecil */}
      <circle cx={crown.sx} cy={crown.sy} r={1.8} fill="#e9b83a" stroke="#8a5a10" stroke-width={0.5} pointer-events="none" />
    </g>
  );
}

/**
 * Sentra Angkringan khas Yogyakarta (Angkringan Lik Man & sejenisnya):
 * gerobak pikul kayu beratap terpal biru, ceret kopi joss mengepul di atas anglo arang,
 * bangku kayu panjang, 2 tikar lesehan, dan untai lampu kuning hangat.
 */
export function AngkringanPlaza({ b, onTap }: { b: WorldBuilding; onTap: () => void }): JSX.Element {
  const tarp = b.roof ?? '#2c6aa0';
  const deck = boxFaces(b.x + 0.05, b.y + 0.05, b.w - 0.1, b.d - 0.1, 1.4);
  // Gerobak kayu di bagian utara/belakang kavling
  const gx = b.x + 0.35;
  const gy = b.y + 0.25;
  const gw = Math.min(1.6, b.w * 0.55);
  const gd = 0.65;
  const cart = boxFaces(gx, gy, gw, gd, 7.5, 1.4);
  const canopy = boxFaces(gx - 0.2, gy - 0.12, gw + 0.4, gd + 0.32, 1.8, 13.5);
  const pSmoke = project(gx + gw - 0.25, gy + gd * 0.5, 11);
  const pBulb1 = project(gx + 0.2, gy + gd + 0.15, 13.2);
  const pBulb2 = project(gx + gw - 0.2, gy + gd + 0.15, 13.2);
  const pSign = project(b.x + b.w * 0.5, b.y + b.d * 0.22, 17);

  // Tiang kayu gerobak
  const cartPosts: [number, number][] = [
    [gx - 0.05, gy], [gx + gw + 0.05, gy], [gx - 0.05, gy + gd], [gx + gw + 0.05, gy + gd],
  ];

  return (
    <g class="tap" onClick={onTap}>
      {/* Pelataran paving hangat */}
      <polygon points={deck.left} fill="#b8a88a" />
      <polygon points={deck.right} fill="#9f9075" />
      <polygon points={deck.top} fill="#ded3bc" stroke="#b9ab8e" stroke-width={0.6} />

      {/* 2 tikar lesehan anyaman di sisi depan & kanan */}
      <polygon
        points={points([[b.x + 0.25, b.y + 1.12, 1.7], [b.x + 1.4, b.y + 1.12, 1.7], [b.x + 1.4, b.y + b.d - 0.18, 1.7], [b.x + 0.25, b.y + b.d - 0.18, 1.7]])}
        fill="#d9a05b"
        stroke="#8f5d28"
        stroke-width={0.7}
      />
      <polygon
        points={points([[b.x + 1.65, b.y + 1.08, 1.7], [b.x + b.w - 0.2, b.y + 1.08, 1.7], [b.x + b.w - 0.2, b.y + b.d - 0.18, 1.7], [b.x + 1.65, b.y + b.d - 0.18, 1.7]])}
        fill="#c85a3b"
        stroke="#7d321c"
        stroke-width={0.7}
      />
      {/* Meja lesehan pendek + gelas kopi joss & gorengan */}
      <polygon
        points={points([[b.x + 0.55, b.y + 1.32, 3.3], [b.x + 1.12, b.y + 1.32, 3.3], [b.x + 1.12, b.y + 1.65, 3.3], [b.x + 0.55, b.y + 1.65, 3.3]])}
        fill="#8d5a34"
        stroke="#5c391f"
        stroke-width={0.5}
      />
      <polygon
        points={points([[b.x + 1.9, b.y + 1.28, 3.3], [b.x + 2.5, b.y + 1.28, 3.3], [b.x + 2.5, b.y + 1.62, 3.3], [b.x + 1.9, b.y + 1.62, 3.3]])}
        fill="#8d5a34"
        stroke="#5c391f"
        stroke-width={0.5}
      />

      {/* Bangku kayu panjang di samping kanan gerobak */}
      <polygon
        points={points([[b.x + 2.05, b.y + 0.45, 4.2], [b.x + b.w - 0.18, b.y + 0.45, 4.2], [b.x + b.w - 0.18, b.y + 0.78, 4.2], [b.x + 2.05, b.y + 0.78, 4.2]])}
        fill="#a36b3e"
        stroke="#6b4222"
        stroke-width={0.5}
      />

      {/* Gerobak kayu pikul khas Jogja */}
      <polygon points={cart.left} fill="#9c6438" stroke="#6b4222" stroke-width={0.5} />
      <polygon points={cart.right} fill="#7d4e2a" />
      <polygon points={cart.top} fill="#c48a54" />
      {/* Nasi kucing & bungkusan lauk di atas gerobak */}
      <polygon
        points={points([[gx + 0.18, gy + 0.16, 9.2], [gx + 0.72, gy + 0.16, 9.2], [gx + 0.72, gy + 0.5, 9.2], [gx + 0.18, gy + 0.5, 9.2]])}
        fill="#f2e4c4"
      />
      {/* Anglo arang membara + ceret kopi joss */}
      <circle cx={pSmoke.sx} cy={pSmoke.sy + 3} r={2.8} fill="#4a3c36" />
      <circle cx={pSmoke.sx} cy={pSmoke.sy + 2.6} r={1.4} fill="#ff6b2b" class="twinkle" />
      <rect x={pSmoke.sx - 2.4} y={pSmoke.sy - 2.6} width={4.8} height={3.8} rx={1} fill="#b8c2c8" stroke="#5b666e" stroke-width={0.5} />
      {/* Kepulan uap tipis dari ceret kopi joss */}
      <g class="bob-soft" pointer-events="none" opacity={0.68}>
        <circle cx={pSmoke.sx + 0.5} cy={pSmoke.sy - 6} r={2.2} fill="#ffffff" opacity={0.75} />
        <circle cx={pSmoke.sx + 2.2} cy={pSmoke.sy - 10.5} r={2.8} fill="#ffffff" opacity={0.5} />
      </g>

      {/* Tiang gerobak & atap terpal khas angkringan */}
      {cartPosts.map(([px, py], i) => {
        const a = project(px, py, 2);
        const c = project(px, py, 14);
        return <line key={`cp${i}`} x1={a.sx} y1={a.sy} x2={c.sx} y2={c.sy} stroke={WOOD} stroke-width={1.2} />;
      })}
      <polygon points={canopy.left} fill={shade(tarp, 0.92)} stroke={shade(tarp, 0.65)} stroke-width={0.5} />
      <polygon points={canopy.right} fill={shade(tarp, 0.78)} />
      <polygon points={canopy.top} fill={tarp} stroke={shade(tarp, 0.7)} stroke-width={0.5} />

      {/* Lampu bohlam kuning hangat di bawah terpal */}
      <g pointer-events="none">
        <circle cx={pBulb1.sx} cy={pBulb1.sy} r={4.5} fill="#ffe082" opacity={0.32} />
        <circle cx={pBulb1.sx} cy={pBulb1.sy} r={1.8} fill="#fff3b0" />
        <circle cx={pBulb2.sx} cy={pBulb2.sy} r={4.5} fill="#ffe082" opacity={0.32} />
        <circle cx={pBulb2.sx} cy={pBulb2.sy} r={1.8} fill="#fff3b0" />
      </g>

      {/* Papan spanduk kecil "KOPI JOSS" */}
      <g transform={`translate(${pSign.sx},${pSign.sy})`} pointer-events="none">
        <rect x={-16} y={-5.5} width={32} height={9.5} rx={2} fill="#f4b942" stroke="#6b3e10" stroke-width={0.6} />
        <text y={1.5} text-anchor="middle" font-size={4.4} font-weight={900} fill="#3d1f05">ANGKRINGAN</text>
      </g>
    </g>
  );
}

/**
 * Gerobak Angkringan pinggir trotoar (buka sore hingga dini hari):
 * gerobak kayu pikul + terpal + tikar lesehan kecil + ceret kopi joss + lampu teplok/bohlam hangat.
 */
export function AngkringanStall({ x, y, color, hours, label }: {
  x: number; y: number; color: string; hours: [number, number][]; label?: string;
}): JSX.Element {
  const p = project(x, y);
  return (
    <g
      transform={`translate(${p.sx},${p.sy})`}
      pointer-events="none"
      class="stall"
      data-open="1"
      ref={(el: SVGGElement | null) => registerStall(`${x}_${y}`, el, hours)}
    >
      <ellipse cx={0} cy={2} rx={14} ry={4.2} fill="#00000028" />
      {/* Tikar lesehan di samping gerobak (hanya tampak saat buka) */}
      <g class="stall-wares">
        <polygon points="6,1 17,-2 20,2 9,5" fill="#d99d55" stroke="#8a5a26" stroke-width={0.5} />
        <rect x={10.5} y={-0.6} width={4.5} height={2.2} rx={0.4} fill="#8a552e" />
      </g>
      {/* Roda kayu & badan gerobak angkringan */}
      <circle cx={-5.5} cy={-0.5} r={2.2} fill="#4d321c" stroke="#2c1b0e" stroke-width={0.5} />
      <circle cx={4.5} cy={-0.5} r={2.2} fill="#4d321c" stroke="#2c1b0e" stroke-width={0.5} />
      <rect x={-9.5} y={-8.2} width={17.5} height={7} rx={0.8} fill="#9c6438" stroke="#5e3a1e" stroke-width={0.55} />
      {/* Tiang kayu penyangga terpal */}
      <rect x={-8.8} y={-15.5} width={1} height={14.5} fill="#6b4222" />
      <rect x={6.5} y={-15.5} width={1} height={14.5} fill="#6b4222" />
      {/* Nasi kucing, ceret kopi joss & bara anglo (tampak saat buka) */}
      <g class="stall-wares">
        <rect x={-7.5} y={-10.2} width={5} height={2} rx={0.5} fill="#f2e4c4" />
        <rect x={-1.5} y={-10.2} width={3.6} height={2} rx={0.5} fill="#f4c542" />
        <circle cx={4.5} cy={-9.2} r={1.6} fill="#ff6b2b" />
        <rect x={3.2} y={-12.5} width={2.8} height={2.6} rx={0.5} fill="#c8d0d6" />
        {/* Bohlam hangat */}
        <circle cx={-1} cy={-14.2} r={3.6} fill="#ffe082" opacity={0.38} />
        <circle cx={-1} cy={-14.2} r={1.3} fill="#fff5b8" />
      </g>
      {/* Atap terpal biru/oranye khas angkringan */}
      <g class="stall-awning">
        <polygon points="-11.5,-15 9.5,-15 7.5,-20.5 -9.5,-20.5" fill={color} stroke={shade(color, 0.7)} stroke-width={0.6} />
        <polygon points="-11.5,-15 -9.5,-11.5 9.5,-11.5 9.5,-15" fill={shade(color, 0.82)} opacity={0.9} />
      </g>
      {/* Penjual angkringan */}
      <g class="stall-staff">
        <rect x={-3.4} y={-14.5} width={2.5} height={4.6} rx={1} fill="#3a6b8c" />
        <circle cx={-2.1} cy={-15.8} r={1.5} fill="#e7b48a" />
      </g>
      {/* Penutup terpal saat tutup (siang hari) */}
      <rect class="stall-shutter" x={-9.5} y={-15} width={18} height={13} rx={0.8} fill={shade(color, 0.72)} />
      {label && <title>{label}</title>}
    </g>
  );
}

/**
 * Monumen khas Yogyakarta:
 * - `monjali`: Monumen Jogja Kembali berbentuk kerucut/tumpeng putih berundak dengan kolam refleksi.
 * - `bundaran` (dan monumen Yogya lain): Tugu Jogja Golong Gilig putih-emas di tengah taman bundaran.
 */
export function YogyaMonument({ b, onTap }: { b: WorldBuilding; onTap: () => void }): JSX.Element {
  const cx = b.x + b.w / 2;
  const cy = b.y + b.d / 2;

  if (b.id === 'monjali') {
    const base = project(cx, cy, 0);
    const pool = points([[b.x - 0.18, b.y - 0.18, 0.4], [b.x + b.w + 0.18, b.y - 0.18, 0.4], [b.x + b.w + 0.18, b.y + b.d + 0.18, 0.4], [b.x - 0.18, b.y + b.d + 0.18, 0.4]]);
    const plinth = boxFaces(b.x + 0.25, b.y + 0.25, b.w - 0.5, b.d - 0.5, 6);
    const apex = project(cx, cy, b.h * 0.84);
    const r0 = b.w * 20;
    const midY = base.sy - 6;

    return (
      <g class="tap" onClick={onTap}>
        {/* Kolam refleksi persegi khas Monjali */}
        <polygon points={pool} fill="#5ca9be" stroke="#c8bfa8" stroke-width={2} />
        {/* Jembatan masuk dari depan */}
        <polygon
          points={points([[cx - 0.35, b.y + b.d - 0.25, 1.2], [cx + 0.35, b.y + b.d - 0.25, 1.2], [cx + 0.35, b.y + b.d + 0.32, 1.2], [cx - 0.35, b.y + b.d + 0.32, 1.2]])}
          fill="#dfd7c4"
          stroke="#9c937f"
          stroke-width={0.6}
        />
        {/* Alas oktagonal/persegi */}
        <polygon points={plinth.left} fill="#d6d0c0" />
        <polygon points={plinth.right} fill="#bab3a2" />
        <polygon points={plinth.top} fill="#ece7da" />
        {/* Kerucut putih ikonik Monjali (sisi terang & sisi teduh) */}
        <polygon points={`${base.sx - r0},${midY} ${base.sx},${midY + r0 * 0.46} ${apex.sx},${apex.sy}`} fill="#f6f3ea" stroke="#d5cfc0" stroke-width={0.7} />
        <polygon points={`${base.sx},${midY + r0 * 0.46} ${base.sx + r0},${midY} ${apex.sx},${apex.sy}`} fill="#dcd6c6" stroke="#bfb8a6" stroke-width={0.7} />
        {/* Garis undak & sabuk jendela melingkar */}
        {[0.28, 0.54, 0.76].map((k) => {
          const w = r0 * (1 - k);
          const y = midY + (apex.sy - midY) * k;
          return (
            <path
              key={k}
              d={`M ${base.sx - w} ${y} Q ${base.sx} ${y + w * 0.44} ${base.sx + w} ${y}`}
              fill="none"
              stroke="#9a9382"
              stroke-width={1.1}
              opacity={0.7}
            />
          );
        })}
        {/* Puncak menara bendera Merah Putih */}
        <line x1={apex.sx} y1={apex.sy} x2={apex.sx} y2={apex.sy - 14} stroke="#9c8a62" stroke-width={1.2} />
        <rect x={apex.sx} y={apex.sy - 14} width={7} height={2.4} fill="#dc2626" />
        <rect x={apex.sx} y={apex.sy - 11.6} width={7} height={2.4} fill="#ffffff" />
      </g>
    );
  }

  // Tugu Jogja / Bundaran UGM: Tugu Golong Gilig putih dengan lis emas di taman bundaran bunga
  const center = project(cx, cy, 0.5);
  const base = boxFaces(b.x + 0.22, b.y + 0.22, b.w - 0.44, b.d - 0.44, 5);
  const mid = boxFaces(cx - 0.34, cy - 0.34, 0.68, 0.68, 9, 5);
  const shaft = boxFaces(cx - 0.2, cy - 0.2, 0.4, 0.4, b.h - 22, 14);
  const cap = boxFaces(cx - 0.25, cy - 0.25, 0.5, 0.5, 3, b.h - 8);
  const top = project(cx, cy, b.h);

  return (
    <g class="tap" onClick={onTap}>
      <polygon
        class="bshadow"
        style="--bh:1.4"
        points={points([[b.x + 0.2, b.y + 0.2, 0], [b.x + b.w + 0.2, b.y + 0.2, 0], [b.x + b.w + 0.2, b.y + b.d + 0.2, 0], [b.x + 0.2, b.y + b.d + 0.2, 0]])}
        fill="#1a2a1a"
      />
      {/* Taman bundaran rumput & cincin bunga */}
      <g transform={`translate(${center.sx},${center.sy})`} pointer-events="none">
        <ellipse cx={0} cy={2} rx={42} ry={21} fill="#dcd5c3" stroke="#9e9581" stroke-width={1.5} />
        <ellipse cx={0} cy={1.2} rx={37} ry={17.5} fill="#6cb359" />
        <ellipse cx={0} cy={1.2} rx={30} ry={13.5} fill="none" stroke="#f4c542" stroke-width={1.4} stroke-dasharray="3 4" />
      </g>
      {/* Umpak berundak putih & lis emas */}
      <polygon points={base.left} fill="#ebe5d5" /><polygon points={base.right} fill="#cfc8b6" /><polygon points={base.top} fill="#f7f3e8" />
      <polygon points={mid.left} fill="#f4efe2" /><polygon points={mid.right} fill="#d6cfbe" /><polygon points={mid.top} fill="#faf7ee" />
      {/* Badan tugu putih-emas khas Tugu Jogja */}
      <polygon points={shaft.left} fill="#fbf9f2" stroke="#d8be74" stroke-width={0.6} />
      <polygon points={shaft.right} fill="#e2dccb" stroke="#c5a858" stroke-width={0.6} />
      <polygon points={cap.left} fill="#e5b842" /><polygon points={cap.right} fill="#c49724" /><polygon points={cap.top} fill="#f7d875" />
      {/* Puncak runcing emas (Golong Gilig) */}
      <g transform={`translate(${top.sx},${top.sy})`} pointer-events="none">
        <circle cx={0} cy={-3} r={2.8} fill="#f4c542" stroke="#a67c14" stroke-width={0.6} />
        <polygon points="-2.4,-5 2.4,-5 0,-15" fill="#f7d875" stroke="#a67c14" stroke-width={0.5} />
      </g>
    </g>
  );
}

/** Saung / gubuk bambu beratap rumbia di tengah persawahan Sleman. */
export function SawahSaung({ x, y }: { x: number; y: number }): JSX.Element {
  const p = project(x + 0.5, y + 0.5);
  return (
    <g transform={`translate(${p.sx},${p.sy})`} pointer-events="none">
      <ellipse cx={0} cy={2} rx={12} ry={4.2} fill="#00000024" />
      {/* 4 tiang bambu */}
      <line x1={-7.5} y1={1} x2={-7.5} y2={-11} stroke="#8f6b3e" stroke-width={1.2} />
      <line x1={7.5} y1={1} x2={7.5} y2={-11} stroke="#8f6b3e" stroke-width={1.2} />
      <line x1={-3.5} y1={-1.5} x2={-3.5} y2={-12} stroke="#785832" stroke-width={1} />
      <line x1={3.5} y1={-1.5} x2={3.5} y2={-12} stroke="#785832" stroke-width={1} />
      {/* Bale-bale anyaman bambu */}
      <polygon points="-8.5,-4 0,-1 8.5,-4 0,-7" fill="#cfa66b" stroke="#8a6232" stroke-width={0.55} />
      {/* Atap rumbia / jerami */}
      <polygon points="-11.5,-10 0,-19 11.5,-10 0,-7" fill="#c4944c" stroke="#7d5824" stroke-width={0.6} />
      <polygon points="0,-19 11.5,-10 0,-7" fill="#a87b38" opacity={0.6} />
      <line x1={-6} y1={-13} x2={6} y2={-13} stroke="#8c6226" stroke-width={0.5} opacity={0.55} />
    </g>
  );
}

/** Orang-orangan sawah bertopi caping bambu di tengah petak padi. */
export function Scarecrow({ x, y, shirt = '#e05a47' }: { x: number; y: number; shirt?: string }): JSX.Element {
  const p = project(x + 0.5, y + 0.5);
  return (
    <g transform={`translate(${p.sx},${p.sy})`} pointer-events="none">
      <ellipse cx={0} cy={1} rx={4.5} ry={1.6} fill="#00000022" />
      <line x1={0} y1={1} x2={0} y2={-14} stroke="#7a542e" stroke-width={1.2} />
      <line x1={-6.5} y1={-9.5} x2={6.5} y2={-9.5} stroke="#7a542e" stroke-width={1.1} />
      {/* Baju berkibar */}
      <polygon points="-5,-10.5 5,-10.5 3.6,-4.8 -3.6,-4.8" fill={shirt} stroke="#00000028" stroke-width={0.4} />
      {/* Kepala & caping bambu khas petani Jawa */}
      <circle cx={0} cy={-12.6} r={1.8} fill="#e6cfa2" />
      <polygon points="-5.2,-13.2 5.2,-13.2 0,-16.8" fill="#d4b06a" stroke="#8a662b" stroke-width={0.5} />
    </g>
  );
}
