import type { JSX } from 'preact';
import { boxFaces, points, project, shade } from '../../engine/iso';
import type { BranchRoom } from '../../engine/types';

type P3 = readonly [number, number, number];

export type PondokActivityKind = 'ngangkring' | 'kerja_bakti' | 'selamatan';

export interface JogloKostProps {
  fp: { x: number; y: number; w: number; d: number };
  level: number;
  hour?: number;
  occ?: { occupied: number; total: number };
  rooms?: BranchRoom[];
  alerts?: { prospects: number; dirty: number; arrears: number };
  activity?: PondokActivityKind | null;
}

const WALL_CREAM = '#ebe6da';
const WALL_SIDE = '#d3cdc0';
const RAIL_DARK = '#2e3842';
const SLAB_TOP = '#d4d9de';
const SLAB_EDGE = '#7f8994';
const WOOD = '#7c5030';
const DOOR = '#8f6544';
const CLAY = '#b65432';

function HipRoof({ x, y, w, d, z, rh, ridge, color, ov = 0.1 }: {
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
      <polygon points={points([D, C, R2, R1])} fill={shade(color, 1.06)} />
      <polygon points={points([B, C, R2])} fill={shade(color, 0.88)} />
      <polyline points={points([R1, R2])} stroke="#f3d89b" stroke-width={1.2} stroke-linecap="round" fill="none" />
    </g>
  );
}

/**
 * Kost cabang Yogyakarta modern-Jawa:
 * Memadukan arsitektur kost bertingkat bersih berkoridor balkon panjang + tangga luar zig-zag berpagar hitam
 * (di sisi kiri) + 8 bilik nyata berjendela & pintu kayu (lantai dasar terlihat tempat tidur di dalam) + papan
 * "TERIMA KOS" kuning-gelap yang tajam di atap, dipadukan dengan sentuhan hangat Yogyakarta: pendopo ruang bersama
 * di halaman kanan, kolam ikan koi, aksen atap limasan terakota (Lv 2+), serta efek perayaan kegiatan pondok.
 */
export function JogloKost({ fp, level, hour = 12, occ, rooms, alerts, activity }: JogloKostProps): JSX.Element {
  const { x, y, w } = fp;
  const night = hour >= 18 || hour < 5;
  const floors = level >= 3 ? 3 : 2;
  const floorH = 19;
  const totalH = floors * floorH + 3;

  // Badan utama kost (geser sedikit kanan dari x agar ada ruang tangga luar zig-zag di kiri)
  const bx = x + 0.62;
  const by = y + 0.06;
  const bw = w - 1.52; // ~3.48 petak (cukup lapang untuk 4 bilik/lantai)
  const bd = 1.08;
  const body = boxFaces(bx, by, bw, bd, totalH);
  const parapet = boxFaces(bx - 0.05, by - 0.05, bw + 0.1, bd + 0.1, 2.2, totalH);

  // Sisi kiri: tangga luar zig-zag berpagar gelap
  const sx0 = bx - 0.52;
  const sx1 = bx;
  const stairs: JSX.Element[] = [];
  for (let f = 0; f < floors; f++) {
    const z0 = f * floorH;
    const zMid = z0 + floorH * 0.5;
    const z1 = (f + 1) * floorH;
    // Platform bordes
    const land = boxFaces(sx0, by + 0.1, 0.52, 0.34, 1.2, zMid);
    stairs.push(
      <g key={`st${f}`} pointer-events="none">
        {/* Flight bawah (depan ke belakang) */}
        <polygon points={points([[sx0, by + bd - 0.05, z0], [sx0 + 0.26, by + bd - 0.05, z0], [sx0 + 0.26, by + 0.36, zMid], [sx0, by + 0.36, zMid]])} fill="#b9c0c7" stroke="#5d6770" stroke-width={0.5} />
        <polyline points={points([[sx0, by + bd - 0.05, z0 + 5], [sx0, by + 0.36, zMid + 5]])} stroke={RAIL_DARK} stroke-width={1.2} fill="none" />
        {/* Bordes tengah */}
        <polygon points={land.top} fill={SLAB_TOP} stroke="#737d87" stroke-width={0.5} />
        <polygon points={land.left} fill={SLAB_EDGE} />
        {/* Flight atas (belakang ke depan menuju koridor lantai atas) */}
        <polygon points={points([[sx0 + 0.24, by + 0.36, zMid], [sx1, by + 0.36, zMid], [sx1, by + bd + 0.08, z1], [sx0 + 0.24, by + bd + 0.08, z1]])} fill="#cfd5db" stroke="#5d6770" stroke-width={0.5} />
        <polyline points={points([[sx0 + 0.24, by + 0.36, zMid + 5], [sx0 + 0.24, by + bd + 0.08, z1 + 5]])} stroke={RAIL_DARK} stroke-width={1.2} fill="none" />
        {/* Tiang penyangga tangga */}
        <polyline points={points([[sx0 + 0.02, by + bd - 0.05, z0], [sx0 + 0.02, by + bd - 0.05, z1 + 5]])} stroke="#505a63" stroke-width={1} fill="none" />
      </g>,
    );
  }

  // Koridor balkon + 4 bilik per lantai (sinkron dengan 8 bilik nyata di branch.ops.rooms)
  const roomEls: JSX.Element[] = [];
  const cols = 4;
  const unitW = (bw - 0.24) / cols;
  for (let f = 0; f < floors; f++) {
    const z0 = f * floorH;
    const isUpper = f > 0;
    const slabD = 0.24;
    if (isUpper) {
      const balc = boxFaces(bx - 0.04, by + bd, bw + 0.08, slabD, 1.8, z0 - 0.5);
      roomEls.push(
        <g key={`bal${f}`} pointer-events="none">
          <polygon points={balc.left} fill={SLAB_EDGE} />
          <polygon points={balc.right} fill={shade(SLAB_EDGE, 0.85)} />
          <polygon points={balc.top} fill={SLAB_TOP} />
        </g>,
      );
    }

    for (let c = 0; c < cols; c++) {
      const idx = f * cols + c;
      const rm = rooms?.[idx];
      const occupied = rm ? !!rm.tenantId : (occ ? idx < occ.occupied : idx % 2 === 0);
      const dirty = rm ? rm.cleanliness < 55 : false;
      const u = bx + 0.12 + c * unitW;
      const doorX0 = u + 0.06;
      const doorX1 = u + unitW * 0.36;
      const winX0 = u + unitW * 0.42;
      const winX1 = u + unitW - 0.06;
      const lit = occupied && night;
      const winFill = lit ? '#ffe28f' : occupied ? '#cfe3ec' : '#9eb1bc';

      // Lantai dasar: jendela lebar menampilkan siluet kasur rapi di kamar terisi
      roomEls.push(
        <g key={`rm_${f}_${c}`} pointer-events="none">
          {/* Pintu kayu kamar */}
          <polygon
            points={points([[doorX0, by + bd + 0.01, z0 + 1], [doorX1, by + bd + 0.01, z0 + 1], [doorX1, by + bd + 0.01, z0 + 13.5], [doorX0, by + bd + 0.01, z0 + 13.5]])}
            fill={DOOR}
            stroke="#5c3e26"
            stroke-width={0.55}
          />
          {/* Jendela kaca berbingkai krem bersih */}
          <polygon
            points={points([[winX0, by + bd + 0.01, z0 + (f === 0 ? 2.5 : 4.2)], [winX1, by + bd + 0.01, z0 + (f === 0 ? 2.5 : 4.2)], [winX1, by + bd + 0.01, z0 + 14], [winX0, by + bd + 0.01, z0 + 14]])}
            fill={winFill}
            stroke="#f5f1e6"
            stroke-width={0.95}
          />
          {/* Siluet kasur di lantai dasar (khas referensi) */}
          {f === 0 && (
            <polygon
              points={points([[winX0 + 0.04, by + bd + 0.02, z0 + 2.8], [winX1 - 0.04, by + bd + 0.02, z0 + 2.8], [winX1 - 0.04, by + bd + 0.02, z0 + 6.2], [winX0 + 0.04, by + bd + 0.02, z0 + 6.2]])}
              fill={occupied ? '#f4f1e8' : '#cbd5e1'}
              stroke="#94a3b8"
              stroke-width={0.4}
              opacity={0.9}
            />
          )}
          {/* Tanda kecil bila bilik kotor */}
          {dirty && (() => {
            const dp = project((doorX0 + winX1) / 2, by + bd + 0.12, z0 + 15.5);
            return <circle cx={dp.sx} cy={dp.sy} r={2.2} fill="#f59e0b" stroke="#fff" stroke-width={0.6} />;
          })()}
          {/* Plat nomor bilik rapi di depan lantai dasar */}
          {f === 0 && (() => {
            const np = project(u + unitW / 2, by + bd + 0.14, 1.2);
            return (
              <g transform={`translate(${np.sx},${np.sy})`}>
                <rect x={-6.5} y={-2.8} width={13} height={5.2} rx={1.2} fill={occupied ? '#24323d' : '#64748b'} />
                <text y={1.1} text-anchor="middle" font-size={3.4} font-weight={800} fill="#f8fafc">10{c + 1}</text>
              </g>
            );
          })()}
        </g>,
      );
    }

    // Railing koridor atas (kaca tipis + palang atas gelap seperti gambar referensi)
    if (isUpper) {
      roomEls.push(
        <g key={`rl${f}`} pointer-events="none">
          <polygon
            points={points([[bx - 0.04, by + bd + slabD, z0 + 1.3], [bx + bw + 0.04, by + bd + slabD, z0 + 1.3], [bx + bw + 0.04, by + bd + slabD, z0 + 6.5], [bx - 0.04, by + bd + slabD, z0 + 6.5]])}
            fill="#8ba7b8"
            opacity={0.34}
          />
          <polyline points={points([[bx - 0.04, by + bd + slabD, z0 + 6.5], [bx + bw + 0.04, by + bd + slabD, z0 + 6.5]])} stroke={RAIL_DARK} stroke-width={1.5} fill="none" />
          <polyline points={points([[bx - 0.04, by + bd + slabD, z0 + 1.5], [bx + bw + 0.04, by + bd + slabD, z0 + 1.5]])} stroke={RAIL_DARK} stroke-width={0.9} fill="none" />
          {[0, 0.25, 0.5, 0.75, 1].map((k) => (
            <polyline key={k} points={points([[bx + bw * k, by + bd + slabD, z0 + 1.3], [bx + bw * k, by + bd + slabD, z0 + 6.5]])} stroke={RAIL_DARK} stroke-width={0.9} fill="none" />
          ))}
        </g>,
      );
    }
  }

  // Halaman kanan: Ruang Bersama & Pendopo Joglo kecil + Kolam Koi
  const rx = bx + bw + 0.08;
  const rw = Math.max(0.75, x + w - rx - 0.08);
  const pendFloor = boxFaces(rx, by + 0.1, rw, 0.95, 1.8);
  const koiPos = project(rx + rw * 0.48, y + 1.62, 0.5);

  // Papan nama "TERIMA KOS" bergaya referensi (kuning keemasan berbingkai gelap + tiang)
  const signPostBot = project(bx + bw * 0.5, by + bd * 0.45, totalH + (level >= 2 ? 12 : 2));
  const signPos = project(bx + bw * 0.5, by + bd * 0.45, totalH + (level >= 2 ? 27 : 18));

  // Badge notifikasi mengambang bila ada lamaran / bilik kotor / tunggakan
  const alertText = alerts && alerts.prospects > 0
    ? `📩 ${alerts.prospects} Lamaran Baru`
    : alerts && alerts.arrears > 0
      ? `⚠️ ${alerts.arrears} Menunggak`
      : alerts && alerts.dirty > 0
        ? `🧽 ${alerts.dirty} Bilik Kotor`
        : null;
  const alertBg = alerts && alerts.prospects > 0 ? '#f59e0b' : alerts && alerts.arrears > 0 ? '#dc2626' : '#0284c7';
  const alertPos = project(bx + bw * 0.85, by + bd * 0.4, totalH + (level >= 2 ? 36 : 26));

  return (
    <g>
      {/* Pelataran paving rapi + taman depan + pagar keliling (khas referensi) */}
      <polygon points={points([[x, y, 0.3], [x + w, y, 0.3], [x + w, y + 2, 0.3], [x, y + 2, 0.3]])} fill="#dcd7cc" stroke="#9ea6ae" stroke-width={0.7} pointer-events="none" />
      {/* Lahan parkir / halaman tanah samping depan */}
      <polygon points={points([[x + 0.6, y + 1.38, 0.35], [x + w - 1.05, y + 1.38, 0.35], [x + w - 1.05, y + 1.9, 0.35], [x + 0.6, y + 1.9, 0.35]])} fill="#c8b89a" stroke="#9d8d71" stroke-width={0.5} pointer-events="none" />
      {/* Pagar besi rapi di garis depan menghadap jalan */}
      <polyline points={points([[x + 0.08, y + 1.96, 3.6], [x + w - 0.08, y + 1.96, 3.6]])} stroke="#2f4f3e" stroke-width={1.4} fill="none" pointer-events="none" />
      {Array.from({ length: 11 }, (_, i) => {
        const fx = x + 0.12 + i * ((w - 0.24) / 10);
        return <polyline key={`fn${i}`} points={points([[fx, y + 1.96, 0.4], [fx, y + 1.96, 4.2]])} stroke="#2f4f3e" stroke-width={0.95} fill="none" pointer-events="none" />;
      })}

      {/* Tangga zig-zag eksterior sisi kiri */}
      {stairs}

      {/* Badan bangunan utama kost (krem bersih + bayangan sisi kanan) */}
      <polygon points={body.right} fill={WALL_SIDE} stroke="#aba497" stroke-width={0.5} />
      <polygon points={body.left} fill={WALL_CREAM} stroke="#bdb6a8" stroke-width={0.5} />
      <polygon points={body.top} fill="#f4f1ea" />
      {/* Parapet atap bersih */}
      <polygon points={parapet.left} fill="#dcd6c8" />
      <polygon points={parapet.right} fill="#c2bcb0" />
      <polygon points={parapet.top} fill="#f6f4ee" stroke="#c8c2b4" stroke-width={0.5} />

      {/* 8 Bilik nyata + koridor balkon + railing gelap */}
      {roomEls}

      {/* Aksen mahkota atap limasan Jogja terakota saat Pondok Lv 2+ */}
      {level >= 2 && (
        <HipRoof x={bx + 0.22} y={by + 0.08} w={bw - 0.44} d={bd - 0.16} z={totalH + 2.2} rh={11} ridge={bw * 0.32} color={CLAY} ov={0.14} />
      )}

      {/* Ruang Bersama / Pendopo Jogja di sisi kanan + Kolam Koi */}
      <g pointer-events="none">
        <polygon points={pendFloor.left} fill="#c4b597" />
        <polygon points={pendFloor.right} fill="#a8997d" />
        <polygon points={pendFloor.top} fill="#e6dcc6" />
        {[[rx + 0.08, by + 0.18], [rx + rw - 0.08, by + 0.18], [rx + 0.08, by + 0.96], [rx + rw - 0.08, by + 0.96]].map(([px, py], i) => (
          <polyline key={`pc${i}`} points={points([[px!, py!, 1.8], [px!, py!, 13]])} stroke={WOOD} stroke-width={1.8} fill="none" />
        ))}
        <HipRoof x={rx} y={by + 0.1} w={rw} d={0.95} z={13} rh={7} ridge={rw * 0.25} color={CLAY} ov={0.1} />
        {night && <circle cx={project(rx + rw / 2, by + 0.58, 11).sx} cy={project(rx + rw / 2, by + 0.58, 11).sy} r={3} fill="#ffe082" opacity={0.95} />}
        {/* Kolam ikan koi di pojok depan kanan */}
        <ellipse cx={koiPos.sx} cy={koiPos.sy} rx={9.5} ry={4.6} fill="#9ca3af" />
        <ellipse cx={koiPos.sx} cy={koiPos.sy} rx={7.8} ry={3.7} fill="#4aa3b8" />
        <ellipse cx={koiPos.sx - 2.1} cy={koiPos.sy - 0.4} rx={2} ry={0.9} fill="#f2994a" />
        <ellipse cx={koiPos.sx + 2.4} cy={koiPos.sy + 0.7} rx={1.7} ry={0.8} fill="#fff1d6" />
      </g>

      {/* Pohon kamboja / tanaman pot hias (makin rimbun saat Lv 1+) */}
      {level >= 1 && (() => {
        const tp = project(x + 0.35, y + 1.65, 0.5);
        return (
          <g pointer-events="none">
            <ellipse cx={tp.sx} cy={tp.sy} rx={4.5} ry={2.2} fill="#7a4a2a" />
            <circle cx={tp.sx} cy={tp.sy - 5.5} r={5} fill="#3f8f4c" />
            <circle cx={tp.sx - 2} cy={tp.sy - 7} r={1.4} fill="#fff3b0" />
            <circle cx={tp.sx + 2.2} cy={tp.sy - 5.2} r={1.3} fill="#fde68a" />
          </g>
        );
      })()}

      {/* Visual Perayaan Kegiatan Pondok (Selamatan / Ngangkring / Kerja Bakti) */}
      {activity === 'selamatan' && (() => {
        const j = project(x + 0.25, y + 1.9, 4);
        const t = project(rx + rw * 0.5, by + 0.65, 4);
        return (
          <g pointer-events="none">
            {/* Janur kuning melengkung di gerbang depan */}
            <path d={`M${j.sx} ${j.sy + 2} Q${j.sx - 4} ${j.sy - 14} ${j.sx + 10} ${j.sy - 16}`} fill="none" stroke="#eab308" stroke-width={2} stroke-linecap="round" />
            <path d={`M${j.sx + 6} ${j.sy - 15} L${j.sx + 9} ${j.sy - 10}`} stroke="#84cc16" stroke-width={1.2} />
            {/* Tumpeng kuning di pendopo */}
            <ellipse cx={t.sx} cy={t.sy} rx={4.2} ry={1.8} fill="#4d7c0f" />
            <polygon points={`${t.sx - 2.6},${t.sy} ${t.sx + 2.6},${t.sy} ${t.sx},${t.sy - 5.2}`} fill="#facc15" stroke="#a16207" stroke-width={0.45} />
          </g>
        );
      })()}
      {activity === 'ngangkring' && (() => {
        const l1 = project(bx + 0.4, by + bd + 0.2, 13);
        const l2 = project(bx + bw - 0.3, by + bd + 0.2, 13);
        return (
          <g pointer-events="none">
            <path d={`M${l1.sx} ${l1.sy} Q${(l1.sx + l2.sx) / 2} ${(l1.sy + l2.sy) / 2 + 5} ${l2.sx} ${l2.sy}`} fill="none" stroke="#6b4222" stroke-width={0.8} />
            {[0.2, 0.4, 0.6, 0.8].map((k) => {
              const cx = l1.sx + (l2.sx - l1.sx) * k;
              const cy = l1.sy + (l2.sy - l1.sy) * k + 8 * k * (1 - k);
              return <circle key={k} class="twinkle" cx={cx} cy={cy + 1.5} r={2} fill="#fde047" stroke="#f59e0b" stroke-width={0.5} />;
            })}
          </g>
        );
      })()}
      {activity === 'kerja_bakti' && (() => {
        const s1 = project(x + 1.8, y + 1.6, 4);
        const s2 = project(x + 3.2, y + 1.6, 6);
        return (
          <g pointer-events="none">
            <circle class="twinkle" cx={s1.sx} cy={s1.sy} r={2.6} fill="#38bdf8" opacity={0.85} />
            <circle class="twinkle" style="animation-delay:0.4s" cx={s2.sx} cy={s2.sy} r={2.2} fill="#fef08a" opacity={0.9} />
          </g>
        );
      })()}

      {/* Papan nama "TERIMA KOS" kuning-gelap bergaya gambar referensi */}
      <line x1={signPostBot.sx} y1={signPostBot.sy} x2={signPos.sx} y2={signPos.sy + 9} stroke={RAIL_DARK} stroke-width={1.5} pointer-events="none" />
      <g transform={`translate(${signPos.sx},${signPos.sy})`} pointer-events="none">
        <rect x={-46} y={-10.5} width={92} height={20} rx={3.2} fill="#e6b93d" stroke={RAIL_DARK} stroke-width={1.3} />
        <text y={-1.5} text-anchor="middle" font-size={6.5} font-weight={900} fill="#1f2937">TERIMA KOS · JOGJA{level > 0 ? ' ' + '★'.repeat(level) : ''}</text>
        <text y={6} text-anchor="middle" font-size={5.1} font-weight={700} fill="#374151">{occ && occ.total > 0 ? `Terisi ${occ.occupied}/${occ.total} bilik · Ketuk kelola` : 'Pondok Mahasiswa · Yogyakarta'}</text>
      </g>

      {/* Badge notifikasi mengambang (lamaran / tunggakan / bilik kotor) */}
      {alertText && (
        <g transform={`translate(${alertPos.sx},${alertPos.sy})`} pointer-events="none">
          <g class="kbounce-soft">
            <rect x={-32} y={-7.5} width={64} height={14} rx={7} fill={alertBg} stroke="#ffffff" stroke-width={1} />
            <text y={1.8} text-anchor="middle" font-size={5.5} font-weight={800} fill="#ffffff">{alertText}</text>
          </g>
        </g>
      )}
    </g>
  );
}
