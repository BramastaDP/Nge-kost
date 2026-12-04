import type { JSX } from 'preact';
import { boxFaces, points, project, shade } from '../../engine/iso';
import type { GameState } from '../../engine/types';
import { PARKING } from '../../data/world';
import { hasCommon } from '../../systems/facilities';
import { hashStr } from '../scene/activity';

interface Fp { x: number; y: number; w: number; d: number }

/** Hasil belanja pemain yang tampak di peta: fasilitas bersama di sekitar kost. Murni gambar dari `state`. */
export function facilityIds(g: GameState): string[] {
  return ['cctv', 'wifi_cepat', 'mesin_cuci', 'dapur_bersama', 'jemuran', 'taman', 'parkir', 'ruang_tamu', 'gym', 'mushola', 'lift', 'rooftop'].filter((id) => hasCommon(g, id));
}

/** Kamera CCTV dan antena wifi di atap/fasad, jemuran di atap. */
export function RoofAndFacadeGear({ g, fp, H }: { g: GameState; fp: Fp; H: number }) {
  const out: JSX.Element[] = [];
  if (hasCommon(g, 'cctv')) {
    const p = project(fp.x + 0.12, fp.y + fp.d, H - 9);
    out.push(
      <g key="cctv" transform={`translate(${p.sx},${p.sy})`} pointer-events="none">
        <rect x={-1} y={-1} width={2} height={5} fill="#6b7782" />
        <rect x={-4} y={-4} width={8.5} height={4.2} rx={1.6} fill="#e6eaee" stroke="#6b7782" stroke-width={0.6} />
        <circle cx={3.2} cy={-1.9} r={1.1} fill="#2b3441" />
        <circle class="twinkle" cx={-2.6} cy={-1.9} r={0.8} fill="#e8403a" />
        <polygon points="3.6,-1.9 12,2 12,-6" fill="#ffffff" opacity={0.1} />
      </g>,
    );
  }
  if (hasCommon(g, 'wifi_cepat')) {
    const p = project(fp.x + fp.w * 0.55, fp.y + fp.d * 0.35, H);
    out.push(
      <g key="wifi" transform={`translate(${p.sx},${p.sy})`} pointer-events="none">
        <line x1={0} y1={0} x2={0} y2={-14} stroke="#6b7782" stroke-width={1.3} />
        <circle cx={0} cy={-15} r={1.6} fill="#2a9d8f" />
        {[5, 9, 13].map((r, i) => (
          <path key={r} class="wifi-wave" style={`animation-delay:${i * 0.3}s`} d={`M${-r} ${-15 - r * 0.45} a${r} ${r} 0 0 1 ${2 * r} 0`} fill="none" stroke="#2a9d8f" stroke-width={1.2} stroke-linecap="round" />
        ))}
      </g>,
    );
  }
  if (hasCommon(g, 'jemuran')) {
    const a = project(fp.x + fp.w * 0.12, fp.y + fp.d * 0.75, H);
    const b = project(fp.x + fp.w * 0.5, fp.y + fp.d * 0.75, H);
    const shirts = ['#e8794f', '#5b7c99', '#f6d36b', '#8e6bbf', '#f08fb0'];
    out.push(
      <g key="jemur" pointer-events="none">
        <line x1={a.sx} y1={a.sy} x2={a.sx} y2={a.sy - 9} stroke="#6b7782" stroke-width={1.1} />
        <line x1={b.sx} y1={b.sy} x2={b.sx} y2={b.sy - 9} stroke="#6b7782" stroke-width={1.1} />
        <line x1={a.sx} y1={a.sy - 9} x2={b.sx} y2={b.sy - 9} stroke="#4a4a4a" stroke-width={0.8} />
        {shirts.map((c, i) => {
          const t = (i + 0.7) / (shirts.length + 0.4);
          const x = a.sx + (b.sx - a.sx) * t;
          const y = a.sy - 9 + (b.sy - a.sy) * t;
          return <rect key={i} class="sway" style={`animation-delay:${i * 0.3}s`} x={x - 2.2} y={y} width={4.4} height={6.5} rx={0.8} fill={c} opacity={0.92} />;
        })}
      </g>,
    );
  }
  if (hasCommon(g, 'rooftop')) {
    const a = project(fp.x + fp.w * 0.58, fp.y + fp.d * 0.22, H);
    const b = project(fp.x + fp.w * 0.9, fp.y + fp.d * 0.22, H);
    out.push(
      <g key="rooftop" pointer-events="none">
        <line x1={a.sx} y1={a.sy} x2={a.sx} y2={a.sy - 13} stroke="#8a6a4a" stroke-width={1.4} />
        <line x1={b.sx} y1={b.sy} x2={b.sx} y2={b.sy - 13} stroke="#8a6a4a" stroke-width={1.4} />
        <line x1={a.sx - 2} y1={a.sy - 14} x2={b.sx + 2} y2={b.sy - 14} stroke="#a9783f" stroke-width={2.6} />
        {[0.15, 0.35, 0.55, 0.75, 0.9].map((t, i) => <circle key={i} class="twinkle" style={`animation-delay:${i * 0.3}s`} cx={a.sx + (b.sx - a.sx) * t} cy={a.sy - 11 + (b.sy - a.sy) * t + Math.sin(i * 2) * 1} r={1.1} fill="#ffe9a6" />)}
        <rect x={(a.sx + b.sx) / 2 - 5} y={(a.sy + b.sy) / 2 - 4} width={10} height={2} rx={0.6} fill="#8a6a4a" />
      </g>,
    );
  }
  if (hasCommon(g, 'mushola')) {
    const p = project(fp.x + fp.w * 0.28, fp.y + fp.d * 0.55, H);
    out.push(
      <g key="mushola" transform={`translate(${p.sx},${p.sy})`} pointer-events="none">
        <rect x={-7} y={-8} width={14} height={8} fill="#f4efe2" stroke="#a89f8a" stroke-width={0.6} />
        <path d="M-7 -8 Q0 -22 7 -8 Z" fill="#2f8f6b" stroke="#1f6b4f" stroke-width={0.6} />
        <line x1={0} y1={-18} x2={0} y2={-22} stroke="#c9a227" stroke-width={0.9} />
        <circle cx={0} cy={-23.2} r={1.5} fill="#e6c44a" />
        <path d="M-2 0 V-4 a2 2 0 0 1 4 0 V0 Z" fill="#3d6b58" />
      </g>,
    );
  }
  if (hasCommon(g, 'lift')) {
    const p = project(fp.x + fp.w * 0.82, fp.y + fp.d * 0.7, H);
    out.push(
      <g key="lift" transform={`translate(${p.sx},${p.sy})`} pointer-events="none">
        <rect x={-6} y={-9} width={12} height={9} rx={1} fill="#9fb0bc" stroke="#6b7782" stroke-width={0.7} />
        <rect x={-4} y={-7} width={8} height={5} fill="#cfe6f2" />
        <rect x={-7} y={-11} width={14} height={2.6} rx={0.8} fill="#6b7785" />
        <circle cx={0} cy={-13} r={0.9} fill="#e8403a" class="twinkle" />
      </g>,
    );
  }
  return <g>{out}</g>;
}

/** Unit AC kecil di bawah jendela kamar ber-AC. */
export function FacadeAC({ g, fp }: { g: GameState; fp: Fp }) {
  const prop = g.properties[0]!;
  const out: JSX.Element[] = [];
  const floors = [...new Set(prop.rooms.map((r) => r.floor))];
  for (const fl of floors) {
    prop.rooms
      .filter((r) => r.floor === fl)
      .sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }))
      .forEach((r, c) => {
        if (!r.facilities.includes('ac')) return;
        const z = (fl - 1) * 34 + 2.5;
        const y = fp.y + fp.d;
        const u = c + 0.55;
        out.push(
          <g key={r.id} pointer-events="none">
            <polygon points={points([[fp.x + u, y, z], [fp.x + u + 0.34, y, z], [fp.x + u + 0.34, y, z + 5], [fp.x + u, y, z + 5]])} fill="#eef2f5" stroke="#00000030" stroke-width={0.5} />
            <polyline points={points([[fp.x + u + 0.03, y, z + 1.6], [fp.x + u + 0.31, y, z + 1.6]])} stroke="#9aa7ad" stroke-width={0.6} />
          </g>,
        );
      });
  }
  return <g>{out}</g>;
}

/** Dapur bersama, mesin cuci, dan taman di sisi kanan/kiri kost. */
export function SideStructures({ g, fp }: { g: GameState; fp: Fp }) {
  const out: JSX.Element[] = [];
  if (hasCommon(g, 'dapur_bersama')) {
    const f = boxFaces(fp.x + fp.w + 0.14, fp.y + 0.1, 0.6, 0.7, 12);
    const chim = project(fp.x + fp.w + 0.55, fp.y + 0.3, 12);
    out.push(
      <g key="dapur" pointer-events="none">
        <polygon points={f.left} fill="#f3e6cf" stroke="#8a5a3c" stroke-width={0.5} />
        <polygon points={f.right} fill="#dccdb1" />
        <polygon points={f.top} fill="#c9573b" stroke="#9b3f29" stroke-width={0.5} />
        <rect x={chim.sx - 1.4} y={chim.sy - 7} width={2.8} height={7} fill="#7a6a5a" />
        <g class="steam"><circle cx={chim.sx} cy={chim.sy - 10} r={2.2} fill="#ffffff" opacity={0.7} /><circle cx={chim.sx + 2} cy={chim.sy - 14} r={1.8} fill="#ffffff" opacity={0.5} /></g>
      </g>,
    );
  }
  if (hasCommon(g, 'mesin_cuci')) {
    const p = project(fp.x + fp.w + 1.05, fp.y + 0.45, 0);
    out.push(
      <g key="cuci" transform={`translate(${p.sx},${p.sy})`} pointer-events="none">
        <ellipse cx={0} cy={1} rx={7} ry={2.4} fill="#00000025" />
        <rect x={-5.5} y={-11} width={11} height={11} rx={1.4} fill="#f4f7fa" stroke="#9aa7ad" stroke-width={0.7} />
        <circle cx={0} cy={-5} r={3.5} fill="#8fc3dc" stroke="#6b7782" stroke-width={0.8} />
        <circle class="spin" cx={0} cy={-5} r={1.3} fill="#ffffffaa" />
        <rect x={-4} y={-9.6} width={3} height={1.4} rx={0.5} fill="#2a9d8f" />
      </g>,
    );
  }
  if (hasCommon(g, 'gym')) {
    const p = project(fp.x + fp.w + 1.1, fp.y + fp.d * 0.95, 0);
    out.push(
      <g key="gym" transform={`translate(${p.sx},${p.sy})`} pointer-events="none">
        <ellipse cx={0} cy={1} rx={8} ry={2.6} fill="#00000022" />
        <rect x={-6} y={-5} width={12} height={2.4} rx={0.8} fill="#4a5560" /><rect x={-5} y={-3} width={1.6} height={3} fill="#4a5560" /><rect x={3.4} y={-3} width={1.6} height={3} fill="#4a5560" />
        <line x1={-5} y1={-10} x2={5} y2={-10} stroke="#2f3b45" stroke-width={1.2} /><rect x={-7} y={-12} width={2.4} height={4} rx={0.6} fill="#e8403a" /><rect x={4.6} y={-12} width={2.4} height={4} rx={0.6} fill="#e8403a" />
      </g>,
    );
  }
  if (hasCommon(g, 'ruang_tamu')) {
    const p = project(fp.x + fp.w + 1.1, fp.y + fp.d * 0.08, 0);
    out.push(
      <g key="tamu" transform={`translate(${p.sx},${p.sy})`} pointer-events="none">
        <ellipse cx={0} cy={1} rx={8.5} ry={2.6} fill="#00000022" />
        <rect x={-7} y={-8} width={14} height={6} rx={1.6} fill="#b8604a" stroke="#8a4636" stroke-width={0.5} />
        <rect x={-7} y={-6} width={3} height={6} rx={1} fill="#a2523e" /><rect x={4} y={-6} width={3} height={6} rx={1} fill="#a2523e" />
        <line x1={10} y1={0} x2={10} y2={-13} stroke="#6b5a48" stroke-width={0.9} /><path d="M7.5 -13 h5 l-1 -3.4 h-3 Z" fill="#f6d36b" />
      </g>,
    );
  }
  if (hasCommon(g, 'taman')) {
    for (const [i, [ox, oy]] of [[-0.5, -0.25], [-0.78, 0.15], [-0.3, 0.45]].entries()) {
      const p = project(fp.x + ox!, fp.y + fp.d + oy!, 0);
      const colors = ['#e8403a', '#f6d36b', '#f08fb0', '#ffffff'];
      out.push(
        <g key={`tm${i}`} transform={`translate(${p.sx},${p.sy})`} pointer-events="none">
          <ellipse cx={0} cy={1} rx={8} ry={3} fill="#00000020" />
          <ellipse cx={-3} cy={-3} rx={5.5} ry={4.2} fill="#3f9a5b" />
          <ellipse cx={3} cy={-3.4} rx={5.5} ry={4.4} fill="#52b36e" />
          {[0, 1, 2, 3, 4].map((k) => <circle key={k} cx={-5 + k * 2.6} cy={-5 + (k % 2) * 2} r={1.1} fill={colors[(k + i) % colors.length]} />)}
        </g>,
      );
    }
  }
  return <g>{out}</g>;
}

/** Lahan parkir yang sudah dibangun: aspal, garis petak, dan beberapa kendaraan. */
export function ParkingLot({ g }: { g: GameState }) {
  if (!hasCommon(g, 'parkir')) return null;
  const { x, y, w, d } = PARKING;
  const slots = 4;
  const cars: JSX.Element[] = [];
  for (let i = 0; i < slots; i++) {
    const sx = x + 0.1 + (i * (w - 0.2)) / slots;
    const car = hashStr(`prk${i}`) % 3 === 0;
    const colors = ['#e8794f', '#5b7c99', '#f6d36b', '#3b9585', '#d9534f', '#8e6bbf'];
    const col = colors[hashStr(`pc${i}`) % colors.length]!;
    if (i === 2) continue; // satu petak dibiarkan kosong
    const f = boxFaces(sx + 0.05, y + d * 0.35, car ? 0.38 : 0.2, car ? 0.7 : 0.55, car ? 7 : 4.5, 0.5);
    cars.push(
      <g key={i} pointer-events="none">
        <polygon points={f.left} fill={col} /><polygon points={f.right} fill={shade(col, 0.78)} /><polygon points={f.top} fill={shade(col, 1.18)} stroke="#0002" stroke-width={0.4} />
      </g>,
    );
  }
  return (
    <g pointer-events="none">
      <polygon points={points([[x, y, 0.5], [x + w, y, 0.5], [x + w, y + d, 0.5], [x, y + d, 0.5]])} fill="#6a6f78" stroke="#4a4f58" stroke-width={0.8} />
      {Array.from({ length: slots + 1 }, (_, i) => (
        <polyline key={i} points={points([[x + 0.1 + (i * (w - 0.2)) / slots, y + 0.15, 0.7], [x + 0.1 + (i * (w - 0.2)) / slots, y + d - 0.15, 0.7]])} stroke="#ffffffcc" stroke-width={1} fill="none" />
      ))}
      {cars}
    </g>
  );
}

/** Lingkaran cahaya lembut di tanah di bawah kost supaya tokoh utama menonjol dari bangunan sekitar. */
export function HeroRing({ fp }: { fp: Fp }) {
  const pad = 0.45;
  return (
    <polygon
      class="hero-ring"
      points={points([[fp.x - pad, fp.y - pad, 0.3], [fp.x + fp.w + pad, fp.y - pad, 0.3], [fp.x + fp.w + pad, fp.y + fp.d + pad, 0.3], [fp.x - pad, fp.y + fp.d + pad, 0.3]])}
      fill="#fff3c4"
      stroke="#fff6d6"
      stroke-width={1.6}
      stroke-linejoin="round"
      pointer-events="none"
    />
  );
}

/** Motif dinding fasad (garis vertikal, bata ekspos, papan kayu): garis tipis di muka depan dan samping. */
export function FacadePattern({ fp, H, pattern, dark }: { fp: Fp; H: number; pattern?: 'garis' | 'bata' | 'kayu'; dark: string }) {
  if (!pattern) return null;
  const yF = fp.y + fp.d, xR = fp.x + fp.w;
  const lines: JSX.Element[] = [];
  const stroke = pattern === 'kayu' ? 1.1 : 0.7;
  const op = pattern === 'garis' ? 0.28 : 0.22;
  if (pattern === 'garis') {
    for (let u = 0.25; u < fp.w; u += 0.5) lines.push(<polyline key={`f${u}`} points={points([[fp.x + u, yF, 3], [fp.x + u, yF, H - 5]])} />);
    for (let u = 0.25; u < fp.d; u += 0.5) lines.push(<polyline key={`r${u}`} points={points([[xR, fp.y + u, 3], [xR, fp.y + u, H - 5]])} />);
  } else {
    const step = pattern === 'bata' ? 4 : 6;
    for (let z = step; z < H - 4; z += step) {
      lines.push(<polyline key={`fz${z}`} points={points([[fp.x, yF, z], [xR, yF, z]])} />);
      lines.push(<polyline key={`rz${z}`} points={points([[xR, yF, z], [xR, fp.y, z]])} />);
    }
    if (pattern === 'bata') {
      for (let z = step, row = 0; z < H - 4; z += step, row++) {
        for (let u = (row % 2) * 0.25 + 0.25; u < fp.w; u += 0.5) lines.push(<polyline key={`bf${z}_${u}`} points={points([[fp.x + u, yF, z], [fp.x + u, yF, z - step]])} />);
      }
    }
  }
  return <g pointer-events="none" stroke={dark} stroke-width={stroke} opacity={op} fill="none">{lines}</g>;
}

/** Tampilan naik tingkat di luar: pot tanaman di pagar balkon (Nyaman), plus tiang sudut, lis emas, dan lentera pintu (Premium). */
export function TierExterior({ g, fp, H }: { g: GameState; fp: Fp & { floors: number }; H: number }) {
  const tier = g.properties[0]?.tier ?? 0;
  if (tier <= 0) return null;
  const yF = fp.y + fp.d;
  const out: JSX.Element[] = [];
  for (let fl = 2; fl <= fp.floors; fl++) {
    for (let c = 0; c < fp.w; c++) {
      const p = project(fp.x + c + 0.5, yF + 0.05, (fl - 1) * 34 + 3);
      out.push(
        <g key={`pl${fl}_${c}`} transform={`translate(${p.sx},${p.sy})`}>
          <rect x={-4} y={-3} width={8} height={3} rx={0.6} fill="#b5654a" />
          <ellipse cx={0} cy={-4.5} rx={4.2} ry={2.6} fill="#3f9a5b" />
          {tier >= 2 && <circle cx={1.6} cy={-6} r={1} fill="#f2c2d6" />}
        </g>,
      );
    }
  }
  if (tier >= 2) {
    const pillar = (x: number): JSX.Element => {
      const b = boxFaces(x, yF - 0.02, 0.12, 0.14, H - 2);
      return <g key={`pi${x}`} pointer-events="none"><polygon points={b.left} fill="#f3f1ea" /><polygon points={b.right} fill="#d4cebd" /><polygon points={b.top} fill="#fff" /></g>;
    };
    out.push(pillar(fp.x - 0.04), pillar(fp.x + fp.w - 0.08));
    out.push(<polyline key="gold" points={points([[fp.x, yF + 0.01, H - 5], [fp.x + fp.w, yF + 0.01, H - 5]])} stroke="#eab308" stroke-width={1.6} fill="none" />);
    const door = project(fp.x + fp.w / 2, yF + 0.1, 12);
    out.push(<g key="lantern" transform={`translate(${door.sx - 14},${door.sy})`}><circle r={2.2} fill="#ffe9a0" stroke="#8a6a1a" stroke-width={0.5} /><circle cx={28} r={2.2} fill="#ffe9a0" stroke="#8a6a1a" stroke-width={0.5} /></g>);
  }
  return <g pointer-events="none">{out}</g>;
}
