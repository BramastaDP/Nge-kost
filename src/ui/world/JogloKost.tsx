import type { JSX } from 'preact';
import { boxFaces, points, project, shade } from '../../engine/iso';

type P3 = readonly [number, number, number];

/**
 * Kost cabang Yogyakarta bergaya rumah Jawa: pendopo joglo terbuka di depan (tiang kayu jati, atap tumpang dua tingkat
 * berpuncak brumbungan) dan sayap kamar dua lantai berdinding bata ekspos beratap limasan genteng tanah liat, dikelilingi
 * pagar bata rendah dan taman. Sengaja berbeda dari kost Jakarta (kotak modern bergaya apartemen).
 */
const WOOD = '#7a4a2a';
const BRICK = '#c4724a';
const CLAY = '#b4532f';

function Hip({ x, y, w, d, z, rh, ridge, color, ov = 0.1 }: { x: number; y: number; w: number; d: number; z: number; rh: number; ridge: number; color: string; ov?: number }): JSX.Element {
  const A: P3 = [x - ov, y - ov, z], B: P3 = [x + w + ov, y - ov, z], C: P3 = [x + w + ov, y + d + ov, z], D: P3 = [x - ov, y + d + ov, z];
  const cy = y + d / 2, r = Math.min(ridge, w / 2 - 0.05);
  const R1: P3 = [x + w / 2 - r, cy, z + rh], R2: P3 = [x + w / 2 + r, cy, z + rh];
  return (
    <g pointer-events="none">
      <polygon points={points([A, B, R2, R1])} fill={shade(color, 0.7)} />
      <polygon points={points([A, D, R1])} fill={shade(color, 0.78)} />
      <polygon points={points([D, C, R2, R1])} fill={shade(color, 1.08)} />
      <polygon points={points([B, C, R2])} fill={shade(color, 0.86)} />
      {[0.25, 0.5, 0.75].map((k) => (
        <polyline key={k} points={points([[D[0] + (R1[0] - D[0]) * k, D[1] + (R1[1] - D[1]) * k, z + rh * k], [C[0] + (R2[0] - C[0]) * k, C[1] + (R2[1] - C[1]) * k, z + rh * k]])} stroke={shade(color, 0.6)} stroke-width={0.6} opacity={0.6} fill="none" />
      ))}
      <polyline points={points([R1, R2])} stroke={shade(color, 1.4)} stroke-width={1.3} stroke-linecap="round" fill="none" />
    </g>
  );
}

export function JogloKost({ fp, level, hour = 12, occ }: { fp: { x: number; y: number; w: number; d: number }; level: number; hour?: number; occ?: { occupied: number; total: number } }): JSX.Element {
  const { x, y, w } = fp;
  const night = hour >= 18 || hour < 5;
  const wallH = 30 + Math.min(level, 3) * 4;
  // sayap kamar (belakang)
  const wx = x + 0.2, wy = y + 0.1, ww = w - 0.4, wd = 1.05;
  const wing = boxFaces(wx, wy, ww, wd, wallH);
  const band = boxFaces(wx, wy, ww, wd, 2.2, wallH / 2 - 1);
  const win: JSX.Element[] = [];
  for (let f = 0; f < 2; f++) {
    const z = 5 + f * (wallH / 2);
    for (let c = 0; c < 6; c++) {
      const u = wx + 0.3 + c * ((ww - 0.6) / 6);
      const lit = night ? (c + f) % 3 !== 0 : false;
      win.push(
        <g key={`w${f}${c}`}>
          <polygon points={points([[u, wy + wd, z], [u + 0.36, wy + wd, z], [u + 0.36, wy + wd, z + 9], [u, wy + wd, z + 9]])} fill={lit ? '#ffd877' : '#6b8a96'} stroke={WOOD} stroke-width={1} />
          <polyline points={points([[u + 0.18, wy + wd, z], [u + 0.18, wy + wd, z + 9]])} stroke={WOOD} stroke-width={0.7} />
        </g>,
      );
    }
    // teralis kayu lantai atas
    if (f === 1) {
      win.push(<polyline key="rail" points={points([[wx + 0.15, wy + wd + 0.08, z - 2], [wx + ww - 0.15, wy + wd + 0.08, z - 2]])} stroke={WOOD} stroke-width={1.6} fill="none" />);
    }
  }
  // pendopo joglo (depan)
  const px = x + w / 2 - 1.15, py = y + 1.2, pw = 2.3, pd = 0.8;
  const floor = boxFaces(px - 0.1, py - 0.05, pw + 0.2, pd + 0.1, 2.5);
  const colsAt: [number, number][] = [[px + 0.1, py + 0.1], [px + pw - 0.1, py + 0.1], [px + 0.1, py + pd - 0.1], [px + pw - 0.1, py + pd - 0.1]];
  const colH = 17;
  const sign = project(x + w / 2, y + 1.6, wallH + 38);
  const gx = x + 0.1, gy = y + 1.55;
  return (
    <g>
      {/* halaman & pagar bata rendah */}
      <polygon points={points([[x, y, 0.3], [x + w, y, 0.3], [x + w, y + 2, 0.3], [x, y + 2, 0.3]])} fill="#d9c9a3" stroke="#8a6a3c" stroke-width={0.8} pointer-events="none" />
      <polygon points={points([[x + 0.1, y + 1.95, 0.4], [x + w - 0.1, y + 1.95, 0.4], [x + w - 0.1, y + 1.95, 4], [x + 0.1, y + 1.95, 4]])} fill={shade(BRICK, 0.95)} stroke={shade(BRICK, 0.6)} stroke-width={0.5} pointer-events="none" />
      <polygon points={points([[x + w - 0.02, y, 0.4], [x + w - 0.02, y + 1.95, 0.4], [x + w - 0.02, y + 1.95, 4], [x + w - 0.02, y, 4]])} fill={shade(BRICK, 0.78)} pointer-events="none" />
      {/* sayap kamar */}
      <polygon points={wing.right} fill={shade(BRICK, 0.8)} />
      <polygon points={wing.left} fill={BRICK} />
      {Array.from({ length: 5 }, (_, i) => (
        <polyline key={`br${i}`} points={points([[wx, wy + wd, 6 + i * (wallH / 5.4)], [wx + ww, wy + wd, 6 + i * (wallH / 5.4)]])} stroke={shade(BRICK, 0.82)} stroke-width={0.5} opacity={0.55} fill="none" pointer-events="none" />
      ))}
      <polygon points={band.left} fill="#e7d9b8" pointer-events="none" />
      <polygon points={band.right} fill="#cdbd98" pointer-events="none" />
      {win}
      <Hip x={wx} y={wy} w={ww} d={wd} z={wallH} rh={13} ridge={ww / 2 - 0.5} color={CLAY} ov={0.18} />
      {/* pendopo joglo */}
      <polygon points={floor.right} fill="#a89878" />
      <polygon points={floor.left} fill="#c9b994" />
      <polygon points={floor.top} fill="#e2d5b5" />
      {colsAt.slice(0, 2).map(([cx, cy], i) => (
        <polyline key={`cb${i}`} points={points([[cx, cy, 2.5], [cx, cy, 2.5 + colH]])} stroke={shade(WOOD, 0.8)} stroke-width={2.2} stroke-linecap="round" pointer-events="none" />
      ))}
      <polygon points={points([[px, py, 2.5 + colH], [px + pw, py, 2.5 + colH], [px + pw, py + pd, 2.5 + colH], [px, py + pd, 2.5 + colH]])} fill={shade(WOOD, 0.7)} pointer-events="none" />
      {colsAt.slice(2).map(([cx, cy], i) => (
        <polyline key={`cf${i}`} points={points([[cx, cy, 2.5], [cx, cy, 2.5 + colH]])} stroke={WOOD} stroke-width={2.4} stroke-linecap="round" pointer-events="none" />
      ))}
      {/* lampu gantung pendopo */}
      {night && <circle cx={project(px + pw / 2, py + pd / 2, 2.5 + colH - 3).sx} cy={project(px + pw / 2, py + pd / 2, 2.5 + colH - 3).sy} r={3.2} fill="#ffd877" opacity={0.95} pointer-events="none" />}
      <Hip x={px - 0.12} y={py - 0.12} w={pw + 0.24} d={pd + 0.24} z={2.5 + colH} rh={7} ridge={0.5} color={CLAY} ov={0.16} />
      <Hip x={px + 0.45} y={py + 0.05} w={pw - 0.9} d={pd - 0.1} z={2.5 + colH + 6} rh={7} ridge={0.15} color={shade(CLAY, 1.1)} ov={0.1} />
      {/* brumbungan (puncak) */}
      {(() => { const t = project(px + pw / 2, py + pd / 2, 2.5 + colH + 13.5); return <polygon points={`${t.sx - 2.2},${t.sy + 1.5} ${t.sx},${t.sy - 4} ${t.sx + 2.2},${t.sy + 1.5}`} fill="#e3b94f" stroke="#7a5a00" stroke-width={0.5} pointer-events="none" />; })()}
      {/* gapura kecil & pot tanaman */}
      <polygon points={points([[gx, gy, 0.4], [gx + 0.28, gy, 0.4], [gx + 0.28, gy, 14], [gx, gy, 14]])} fill={shade(BRICK, 1.05)} pointer-events="none" />
      <polygon points={points([[gx - 0.06, gy, 14], [gx + 0.34, gy, 14], [gx + 0.17, gy, 18], [gx + 0.0, gy, 17]])} fill={CLAY} pointer-events="none" />
      {[x + 1.1].map((tx, i) => { const p = project(tx, y + 1.65, 0.5); return (
        <g key={`pl${i}`} pointer-events="none">
          <ellipse cx={p.sx} cy={p.sy} rx={4} ry={2} fill="#7a4a2a" />
          <circle cx={p.sx} cy={p.sy - 5} r={4.6} fill="#3f8f4c" />
          <circle cx={p.sx - 2} cy={p.sy - 6.5} r={2.6} fill="#58ab60" />
        </g>
      ); })}
      {/* kolam ikan koi di halaman */}
      {(() => { const p = project(x + w - 1.0, y + 1.65, 0.5); return (
        <g pointer-events="none">
          <ellipse cx={p.sx} cy={p.sy} rx={9} ry={4.5} fill="#a89878" />
          <ellipse cx={p.sx} cy={p.sy} rx={7.4} ry={3.6} fill="#4aa3b8" />
          <ellipse cx={p.sx - 2} cy={p.sy - 0.5} rx={2} ry={0.9} fill="#f2994a" />
          <ellipse cx={p.sx + 2.4} cy={p.sy + 0.8} rx={1.7} ry={0.8} fill="#fff1d6" />
          <circle cx={p.sx + 4} cy={p.sy - 1} r={1.3} fill="#58ab60" />
        </g>
      ); })()}
      {/* papan nama kayu */}
      <g transform={`translate(${sign.sx},${sign.sy})`} pointer-events="none">
        <rect x={-48} y={-11} width={96} height={20} rx={3} fill="#5a3418" stroke="#e3b94f" stroke-width={1.2} />
        <text y={-2} text-anchor="middle" font-size={6.6} font-weight={800} fill="#f6e3a8">KOST JOGLO{level > 0 ? ' ' + '★'.repeat(level) : ''}</text>
        <text y={5.8} text-anchor="middle" font-size={5.2} fill="#e8c88a">{occ && occ.total > 0 ? `Terisi ${occ.occupied}/${occ.total} · Ketuk untuk kelola` : 'Pondok Mahasiswa · Yogyakarta'}</text>
      </g>
    </g>
  );
}
