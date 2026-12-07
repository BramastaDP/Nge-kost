import type { JSX } from 'preact';
import { boxFaces, points, project, shade } from '../../engine/iso';

type Fp = { x: number; y: number; w: number; d: number };
type Occ = { occupied: number; total: number };

function Sign({ fp, z, title, sub, bg, fg, border }: { fp: Fp; z: number; title: string; sub: string; bg: string; fg: string; border: string }): JSX.Element {
  const p = project(fp.x + fp.w / 2, fp.y + fp.d + 0.4, z);
  return (
    <g transform={`translate(${p.sx},${p.sy})`} pointer-events="none">
      <rect x={-50} y={-11} width={100} height={21} rx={4} fill={bg} stroke={border} stroke-width={1.2} />
      <text y={-2} text-anchor="middle" font-size={6.6} font-weight={800} fill={fg}>{title}</text>
      <text y={6} text-anchor="middle" font-size={5.2} fill={fg} opacity={0.85}>{sub}</text>
    </g>
  );
}

/**
 * Kost cabang Bandung: vila Dago modern bergaya "tropis sejuk": dinding kayu hangat berpadu kaca lebar,
 * atap miring (shed) abu tua, teras hijau bertingkat, dan pohon pinus di belakang. Beda dari joglo Yogyakarta dan kotak Jakarta.
 */
export function DagoKost({ fp, level, hour = 12, occ }: { fp: Fp; level: number; hour?: number; occ?: Occ }): JSX.Element {
  const night = hour >= 18 || hour < 5;
  const H = 32 + Math.min(level, 3) * 4;
  const x = fp.x + 0.2, y = fp.y + 0.1, w = fp.w - 0.4, d = fp.d - 0.2;
  const f = boxFaces(x, y, w, d, H);
  const glass = night ? '#ffd877' : '#8fb7c9';
  const wood = '#b07a4c';
  const slabH = 2.4;
  const slab = boxFaces(x - 0.1, y - 0.1, w + 0.2, d + 0.2, slabH, H / 2);
  const win: JSX.Element[] = [];
  for (let fl = 0; fl < 2; fl++) {
    const z = 4 + fl * (H / 2);
    for (let c = 0; c < 4; c++) {
      const u = x + 0.25 + c * ((w - 0.5) / 4);
      win.push(<polygon key={`g${fl}${c}`} points={points([[u, y + d, z], [u + 0.78, y + d, z], [u + 0.78, y + d, z + H / 2 - 7], [u, y + d, z + H / 2 - 7]])} fill={glass} stroke="#3a2f27" stroke-width={0.9} />);
    }
  }
  // atap shed: sisi depan lebih rendah, sisi belakang lebih tinggi
  const lo = H + 2, hi = H + 9;
  const roofTop = points([[x - 0.15, y - 0.15, hi], [x + w + 0.15, y - 0.15, hi], [x + w + 0.15, y + d + 0.15, lo], [x - 0.15, y + d + 0.15, lo]]);
  const roofFront = points([[x - 0.15, y + d + 0.15, lo], [x + w + 0.15, y + d + 0.15, lo], [x + w + 0.15, y + d + 0.15, lo - 1.6], [x - 0.15, y + d + 0.15, lo - 1.6]]);
  const roofSide = points([[x + w + 0.15, y - 0.15, hi], [x + w + 0.15, y + d + 0.15, lo], [x + w + 0.15, y + d + 0.15, lo - 1.6], [x + w + 0.15, y - 0.15, hi - 1.6]]);
  const pines: [number, number][] = [[fp.x + 0.5, fp.y - 0.5], [fp.x + 2.2, fp.y - 0.7], [fp.x + 4.3, fp.y - 0.5]];
  return (
    <g>
      <polygon points={points([[fp.x, fp.y, 0.4], [fp.x + fp.w, fp.y, 0.4], [fp.x + fp.w, fp.y + fp.d + 0.7, 0.4], [fp.x, fp.y + fp.d + 0.7, 0.4]])} fill="#a9d79a" stroke="#6aa062" stroke-width={0.8} pointer-events="none" />
      {pines.map(([px, py], i) => { const p = project(px, py, 0.5); return (
        <g key={`pn${i}`} transform={`translate(${p.sx},${p.sy})`} pointer-events="none">
          <rect x={-0.9} y={-4} width={1.8} height={5} fill="#6b4a2b" />
          <polygon points="-6,-4 6,-4 0,-16" fill="#2f7d4f" /><polygon points="-5,-10 5,-10 0,-21" fill="#3a9a5e" /><polygon points="-3.6,-16 3.6,-16 0,-26" fill="#46ad6a" />
        </g>
      ); })}
      <polygon points={f.right} fill={shade(wood, 0.78)} />
      <polygon points={f.left} fill={wood} />
      {Array.from({ length: 12 }, (_, i) => <polyline key={`pl${i}`} points={points([[x + 0.1 + i * (w / 12), y + d, 1], [x + 0.1 + i * (w / 12), y + d, H - 1]])} stroke={shade(wood, 0.85)} stroke-width={0.5} opacity={0.6} fill="none" pointer-events="none" />)}
      {win}
      <polygon points={slab.right} fill="#4b5563" pointer-events="none" /><polygon points={slab.left} fill="#6b7280" pointer-events="none" /><polygon points={slab.top} fill="#9aa3ad" pointer-events="none" />
      <polygon points={roofTop} fill="#4a525c" stroke="#2f353c" stroke-width={0.6} pointer-events="none" />
      <polygon points={roofSide} fill="#363c44" pointer-events="none" /><polygon points={roofFront} fill="#2b3037" pointer-events="none" />
      {/* teras hijau */}
      {[0.4, 1.9, 3.4].map((u) => { const p = project(fp.x + u, fp.y + d + 0.5, 0.6); return <g key={`tr${u}`} transform={`translate(${p.sx},${p.sy})`} pointer-events="none"><ellipse rx={5} ry={2.2} fill="#7a4a2a" /><circle cy={-4} r={4.2} fill="#3f8f4c" /><circle cx={-2} cy={-5.5} r={2.4} fill="#58ab60" /></g>; })}
      <Sign fp={fp} z={H + 16} title={`KOST DAGO${level > 0 ? ' ' + '★'.repeat(level) : ''}`} sub={occ && occ.total > 0 ? `Terisi ${occ.occupied}/${occ.total} · Ketuk untuk kelola` : 'Sejuk & Asri · Bandung'} bg="#2f3b35" fg="#e8f3df" border="#9bd08a" />
    </g>
  );
}

/**
 * Kost cabang Surabaya: bangunan art deco kolonial putih berpita horizontal, menara sudut bulat, jendela lengkung, dan alas bata merah,
 * dengan bendera merah-putih di atap datar berparapet. Mengingatkan pada gedung tua Tunjungan.
 */
export function TunjunganKost({ fp, level, hour = 12, occ }: { fp: Fp; level: number; hour?: number; occ?: Occ }): JSX.Element {
  const night = hour >= 18 || hour < 5;
  const H = 34 + Math.min(level, 3) * 4;
  const x = fp.x + 0.2, y = fp.y + 0.1, w = fp.w - 0.4, d = fp.d - 0.2;
  const wall = '#f3eee2';
  const f = boxFaces(x, y, w, d, H);
  const base = boxFaces(x - 0.05, y - 0.05, w + 0.1, d + 0.1, 6);
  const para = boxFaces(x - 0.1, y - 0.1, w + 0.2, d + 0.2, 3, H);
  const tower = boxFaces(x + w - 1.2, y - 0.1, 1.3, d + 0.3, 14, H);
  const bands: JSX.Element[] = [];
  for (const z of [H * 0.38, H * 0.72]) {
    bands.push(<polygon key={`b${z}`} points={points([[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + 2], [x, y + d, z + 2]])} fill="#cfc6b0" pointer-events="none" />);
  }
  const wins: JSX.Element[] = [];
  for (let fl = 0; fl < 2; fl++) {
    const z = 9 + fl * (H * 0.34);
    for (let c = 0; c < 5; c++) {
      const u = x + 0.35 + c * ((w - 1.7) / 5);
      const col = night && (c + fl) % 2 === 0 ? '#ffd877' : '#9fb8c7';
      wins.push(
        <g key={`w${fl}${c}`} pointer-events="none">
          <polygon points={points([[u, y + d, z], [u + 0.5, y + d, z], [u + 0.5, y + d, z + 8], [u, y + d, z + 8]])} fill={col} stroke="#6b5f4a" stroke-width={0.8} />
          <polygon points={points([[u - 0.04, y + d, z + 8], [u + 0.54, y + d, z + 8], [u + 0.25, y + d, z + 10.4]])} fill={col} stroke="#6b5f4a" stroke-width={0.8} />
        </g>,
      );
    }
  }
  const fl = project(x + w - 0.5, y + d / 2, H + 17);
  return (
    <g>
      <polygon points={points([[fp.x, fp.y, 0.4], [fp.x + fp.w, fp.y, 0.4], [fp.x + fp.w, fp.y + fp.d + 0.6, 0.4], [fp.x, fp.y + fp.d + 0.6, 0.4]])} fill="#d9d2c0" stroke="#a89f88" stroke-width={0.8} pointer-events="none" />
      <polygon points={f.right} fill={shade(wall, 0.82)} />
      <polygon points={f.left} fill={wall} />
      {bands}
      {wins}
      <polygon points={base.right} fill="#9c4a38" pointer-events="none" /><polygon points={base.left} fill="#b5573f" pointer-events="none" />
      <polygon points={para.right} fill="#d8d0bc" pointer-events="none" /><polygon points={para.left} fill="#e6dfcd" pointer-events="none" /><polygon points={para.top} fill="#f3eee2" pointer-events="none" />
      <polygon points={tower.right} fill={shade(wall, 0.78)} pointer-events="none" /><polygon points={tower.left} fill="#ece6d6" pointer-events="none" /><polygon points={tower.top} fill="#c9c0aa" pointer-events="none" />
      <g pointer-events="none">
        <line x1={fl.sx} y1={fl.sy} x2={fl.sx} y2={fl.sy - 12} stroke="#7a7466" stroke-width={0.9} />
        <g class="sway-soft"><polygon points={`${fl.sx},${fl.sy - 12} ${fl.sx + 9},${fl.sy - 12} ${fl.sx + 9},${fl.sy - 8} ${fl.sx},${fl.sy - 8}`} fill="#e63946" /><polygon points={`${fl.sx},${fl.sy - 8} ${fl.sx + 9},${fl.sy - 8} ${fl.sx + 9},${fl.sy - 4} ${fl.sx},${fl.sy - 4}`} fill="#ffffff" stroke="#00000022" stroke-width={0.3} /></g>
      </g>
      <Sign fp={fp} z={H + 20} title={`KOST TUNJUNGAN${level > 0 ? ' ' + '★'.repeat(level) : ''}`} sub={occ && occ.total > 0 ? `Terisi ${occ.occupied}/${occ.total} · Ketuk untuk kelola` : 'Kota Pahlawan · Surabaya'} bg="#7a1f25" fg="#fbeccb" border="#e3b94f" />
    </g>
  );
}
