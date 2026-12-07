import type { JSX } from 'preact';
import { weekday, type GameDate } from '../../engine/calendar';
import { points, project } from '../../engine/iso';

/** Sunmor UGM (Sunday Morning Market): setiap Minggu pukul 06.00 – 11.00 di koridor Jl. Persatuan depan UGM. */
export function isSunmorActive(date: GameDate, hour: number): boolean {
  const h = ((hour % 24) + 24) % 24;
  return weekday(date) === 0 && h >= 6 && h < 11;
}

/** Malam Sekaten & Lampion Angkringan: Jumat, Sabtu, Minggu malam pukul 18.00 – 23.00. */
export function isSekatenActive(date: GameDate, hour: number): boolean {
  const h = ((hour % 24) + 24) % 24;
  const w = weekday(date);
  return (w === 5 || w === 6 || w === 0) && h >= 18 && h < 23;
}

/**
 * Overlay hidup Sunmor UGM: gerbang spanduk di Jl. Persatuan depan UGM,
 * deretan tenda jajanan pagi warna-warni, dan pengunjung mahasiswa/warga.
 */
export function SunmorOverlay(): JSX.Element {
  const gateL = project(11, 18.2, 0);
  const gateR = project(11, 21.8, 0);
  const topL = project(11, 18.2, 22);
  const topR = project(11, 21.8, 22);
  const mid = project(11, 20, 22);

  const tents: [number, number, string][] = [
    [3.5, 18.5, '#e8794f'], [6.5, 18.5, '#2a9d8f'], [13.5, 18.5, '#f4a261'], [17.5, 18.5, '#3b82f6'],
    [4.5, 21.5, '#d9534f'], [7.5, 21.5, '#10b981'], [12.5, 21.5, '#f59e0b'], [16.5, 21.5, '#8b5cf6'],
  ];
  const crowd: [number, number, string][] = [
    [4.2, 19.6, '#e76f51'], [5.8, 20.1, '#2c5d8a'], [8.4, 19.5, '#2f7d4f'], [10.4, 20.3, '#f4a261'],
    [13.2, 19.7, '#2c5d8a'], [15.4, 20.2, '#d9534f'], [17.1, 19.6, '#8e6bbf'], [18.8, 20.1, '#2a9d8f'],
  ];

  return (
    <g pointer-events="none" class="sunmor-overlay">
      {/* Gerbang spanduk SUNMOR UGM */}
      <line x1={gateL.sx} y1={gateL.sy} x2={topL.sx} y2={topL.sy} stroke="#1f7a70" stroke-width={2.6} />
      <line x1={gateR.sx} y1={gateR.sy} x2={topR.sx} y2={topR.sy} stroke="#1f7a70" stroke-width={2.6} />
      <polygon
        points={`${topL.sx},${topL.sy - 2} ${topR.sx},${topR.sy - 2} ${topR.sx},${topR.sy + 9} ${topL.sx},${topL.sy + 9}`}
        fill="#f59e0b"
        stroke="#fff7d6"
        stroke-width={0.9}
      />
      <text x={mid.sx} y={mid.sy + 5.5} text-anchor="middle" font-size={5.2} font-weight={900} fill="#3b1d00">
        ☀️ SUNMOR UGM
      </text>

      {/* Deretan tenda kuliner & kerajinan pagi */}
      {tents.map(([tx, ty, col], i) => {
        const p = project(tx, ty);
        return (
          <g key={`st${i}`} transform={`translate(${p.sx},${p.sy})`}>
            <ellipse cx={0} cy={1.4} rx={8} ry={2.6} fill="#00000024" />
            <line x1={-6} y1={0} x2={-6} y2={-9} stroke="#6b4a33" stroke-width={0.9} />
            <line x1={6} y1={0} x2={6} y2={-9} stroke="#6b4a33" stroke-width={0.9} />
            <rect x={-6.2} y={-4.5} width={12.4} height={3.5} rx={0.5} fill="#c49562" />
            <polygon points="-8,-9 8,-9 5,-14 -5,-14" fill={col} stroke="#ffffffaa" stroke-width={0.5} />
          </g>
        );
      })}

      {/* Pengunjung berjalan santai */}
      {crowd.map(([cx, cy, sh], i) => {
        const p = project(cx, cy);
        return (
          <g key={`sc${i}`} transform={`translate(${p.sx},${p.sy})`}>
            <g class="bob-soft" style={`animation-delay:${-(i * 0.35).toFixed(2)}s`}>
              <ellipse cx={0} cy={1} rx={2.8} ry={1.1} fill="#00000026" />
              <rect x={-1.5} y={-6.4} width={3} height={4.8} rx={1.1} fill={sh} />
              <circle cx={0} cy={-8.2} r={1.6} fill="#efc39b" />
            </g>
          </g>
        );
      })}
    </g>
  );
}

/**
 * Overlay malam Sekaten & Lampion Angkringan:
 * untaian lampion hangat di area Angkringan & Lapangan Desa, bianglala mini, dan panggung karawitan/akustik.
 */
export function SekatenOverlay(): JSX.Element {
  const wheel = project(27.5, 36.2, 0);
  const stage = project(41.2, 25.3, 0);
  const lampSpans: [[number, number], [number, number]][] = [
    [[38.6, 24.2], [43.4, 24.2]],
    [[38.6, 26.2], [43.4, 26.2]],
    [[25.2, 35.3], [29.8, 35.3]],
    [[25.2, 37.6], [29.8, 37.6]],
  ];
  const booths: [number, number, string][] = [
    [25.6, 36.8, '#e8794f'], [26.8, 37.4, '#f59e0b'], [28.6, 37.4, '#2a9d8f'], [29.4, 36.4, '#d9534f'],
  ];

  return (
    <g pointer-events="none" class="sekaten-overlay">
      {/* Untaian lampion kuning-merah hangat */}
      {lampSpans.map(([a, b], idx) => {
        const pa = project(a[0], a[1], 16);
        const pb = project(b[0], b[1], 16);
        return (
          <g key={`sp${idx}`}>
            <path d={`M${pa.sx} ${pa.sy} Q${(pa.sx + pb.sx) / 2} ${(pa.sy + pb.sy) / 2 + 8} ${pb.sx} ${pb.sy}`} fill="none" stroke="#6b4a33" stroke-width={0.9} />
            {Array.from({ length: 7 }, (_, i) => {
              const t = (i + 0.5) / 7;
              const x = pa.sx + (pb.sx - pa.sx) * t;
              const y = pa.sy + (pb.sy - pa.sy) * t + 16 * t * (1 - t);
              const col = i % 2 ? '#f59e0b' : '#ef4444';
              return (
                <g key={i}>
                  <circle cx={x} cy={y + 2} r={4.8} fill="#ffe082" opacity={0.28} />
                  <circle class="twinkle" style={`animation-delay:${(i * 0.25).toFixed(2)}s`} cx={x} cy={y + 2} r={2.2} fill={col} stroke="#fff3b0" stroke-width={0.45} />
                </g>
              );
            })}
          </g>
        );
      })}

      {/* Panggung akustik / karawitan di ruang terbuka Angkringan */}
      <g transform={`translate(${stage.sx},${stage.sy})`}>
        <ellipse cx={0} cy={2} rx={15} ry={5.5} fill="#00000030" />
        <polygon points="-14,0 0,-6 14,0 0,6" fill="#8f5b34" stroke="#5c381c" stroke-width={0.7} />
        <line x1={-10} y1={-1} x2={-10} y2={-14} stroke="#6b4222" stroke-width={1.2} />
        <line x1={10} y1={-1} x2={10} y2={-14} stroke="#6b4222" stroke-width={1.2} />
        <polygon points="-12,-14 0,-20 12,-14 0,-11" fill="#c0392b" stroke="#f5c542" stroke-width={0.6} />
        {/* Musisi & lampu sorot */}
        <circle cx={-3} cy={-6} r={1.6} fill="#efc39b" />
        <rect x={-4.5} y={-4.5} width={3} height={4} rx={0.8} fill="#2c5d8a" />
        <circle cx={3} cy={-6} r={1.6} fill="#efc39b" />
        <rect x={1.5} y={-4.5} width={3} height={4} rx={0.8} fill="#e8794f" />
        <circle cx={0} cy={-13} r={2.2} fill="#fff3b0" class="twinkle" />
      </g>

      {/* Bianglala mini Sekaten di Lapangan Desa */}
      <g transform={`translate(${wheel.sx},${wheel.sy})`}>
        <ellipse cx={0} cy={3} rx={18} ry={6.5} fill="#00000030" />
        <line x1={-10} y1={2} x2={0} y2={-22} stroke="#cbd5e1" stroke-width={2} />
        <line x1={10} y1={2} x2={0} y2={-22} stroke="#cbd5e1" stroke-width={2} />
        <circle cx={0} cy={-22} r={15} fill="none" stroke="#fde047" stroke-width={1.6} />
        <circle cx={0} cy={-22} r={9} fill="none" stroke="#f59e0b" stroke-width={0.9} opacity={0.8} />
        {Array.from({ length: 8 }, (_, i) => {
          const ang = (i * Math.PI) / 4;
          const gx = Math.cos(ang) * 15;
          const gy = -22 + Math.sin(ang) * 15;
          const colors = ['#ef4444', '#38bdf8', '#f59e0b', '#10b981'];
          return (
            <g key={i}>
              <line x1={0} y1={-22} x2={gx} y2={gy} stroke="#fef08a" stroke-width={0.6} opacity={0.7} />
              <rect x={gx - 2.4} y={gy - 1} width={4.8} height={4} rx={1} fill={colors[i % colors.length]} stroke="#fff" stroke-width={0.4} />
            </g>
          );
        })}
        <circle cx={0} cy={-22} r={3} fill="#fff3b0" class="twinkle" />
      </g>

      {/* Stan jajanan Sekaten */}
      {booths.map(([bx, by, col], i) => {
        const p = project(bx, by);
        return (
          <g key={`sb${i}`} transform={`translate(${p.sx},${p.sy})`}>
            <rect x={-5.5} y={-5} width={11} height={4.5} fill="#9c6438" />
            <polygon points="-7,-5 7,-5 5,-10 -5,-10" fill={col} />
            <circle cx={0} cy={-6.5} r={1.4} fill="#fff3b0" />
          </g>
        );
      })}

      {/* Lampion terbang lembut di langit malam Sekaten */}
      {[[28, 34, 58], [32, 32, 72], [40, 23, 64], [24, 29, 80], [36, 26, 70]].map(([lx, ly, lz], i) => {
        const p = project(lx!, ly!, lz!);
        return (
          <g key={`sl${i}`} transform={`translate(${p.sx},${p.sy})`}>
            <g class="bob-soft" style={`animation-delay:${-(i * 0.55).toFixed(2)}s`}>
              <circle cx={0} cy={0} r={7} fill="#fde047" opacity={0.22} />
              <ellipse cx={0} cy={0} rx={2.8} ry={3.8} fill="#fb923c" stroke="#fef08a" stroke-width={0.6} />
              <circle cx={0} cy={2.4} r={1.2} fill="#fffbeb" />
            </g>
          </g>
        );
      })}
    </g>
  );
}

/**
 * Detail arsitektur jalan & aliran air khas Yogyakarta:
 * - Gapura Bata "GANG POGUNG" di mulut Gang Pogung (x=34, y=18).
 * - Gerbang Batu "KAMPUS UGM" di mulut Jl. Bulaksumur (x=9, y=18).
 * - Papan petunjuk hijau "↑ MERAPI · KALIURANG" di Jl. Kaliurang (x=24.4, y=11.5).
 * - Garis riak arus halus mengikuti belokan S-curve Selokan Mataram.
 */
export function YogyaStreetDecor(): JSX.Element {
  // Gapura Gang Pogung
  const gpL = project(33.2, 18.2, 0);
  const gpR = project(35.8, 18.2, 0);
  const gpLT = project(33.2, 18.2, 19);
  const gpRT = project(35.8, 18.2, 19);
  const gpM = project(34.5, 18.2, 20);

  // Gerbang Kampus UGM
  const ugL = project(8.2, 18.2, 0);
  const ugR = project(10.8, 18.2, 0);
  const ugLT = project(8.2, 18.2, 18);
  const ugRT = project(10.8, 18.2, 18);
  const ugM = project(9.5, 18.2, 19);

  // Papan petunjuk Jl. Kaliurang arah Merapi
  const signBase = project(24.45, 11.4, 0);
  const signTop = project(24.45, 11.4, 18);

  // Aliran riak S-curve Selokan Mataram
  const flowPts: [number, number][] = [
    [6, 25.9], [15, 25.9], [27.9, 26.8], [28.0, 28.5], [36, 28.9], [50, 28.9],
  ];

  return (
    <g pointer-events="none" class="yogya-street-decor">
      {/* Riak arus mengikuti belokan S-curve Selokan Mataram */}
      {flowPts.map(([fx, fy], i) => {
        const p = project(fx, fy, 0.3);
        return (
          <path
            key={`fl${i}`}
            class="ripple"
            style={`animation-delay:${-(i * 0.45).toFixed(2)}s`}
            d={`M${p.sx - 8} ${p.sy} q4 -2.2 8 0 t8 0`}
            fill="none"
            stroke="#e0f7ff"
            stroke-width={1.25}
            opacity={0.55}
          />
        );
      })}

      {/* Gapura Bata "GANG POGUNG" */}
      <line x1={gpL.sx} y1={gpL.sy} x2={gpLT.sx} y2={gpLT.sy} stroke="#b4532f" stroke-width={3.6} stroke-linecap="round" />
      <line x1={gpR.sx} y1={gpR.sy} x2={gpRT.sx} y2={gpRT.sy} stroke="#b4532f" stroke-width={3.6} stroke-linecap="round" />
      <polygon
        points={`${gpLT.sx - 2},${gpLT.sy - 2} ${gpRT.sx + 2},${gpRT.sy - 2} ${gpRT.sx + 2},${gpRT.sy + 7} ${gpLT.sx - 2},${gpLT.sy + 7}`}
        fill="#8f3f22"
        stroke="#f3d89b"
        stroke-width={0.9}
      />
      <text x={gpM.sx} y={gpM.sy + 4} text-anchor="middle" font-size={4.4} font-weight={900} fill="#fef3c7">GANG POGUNG</text>

      {/* Gerbang Batu Kampus UGM */}
      <line x1={ugL.sx} y1={ugL.sy} x2={ugLT.sx} y2={ugLT.sy} stroke="#dfd6c0" stroke-width={4} stroke-linecap="round" />
      <line x1={ugR.sx} y1={ugR.sy} x2={ugRT.sx} y2={ugRT.sy} stroke="#dfd6c0" stroke-width={4} stroke-linecap="round" />
      <polygon
        points={`${ugLT.sx - 2},${ugLT.sy - 2} ${ugRT.sx + 2},${ugRT.sy - 2} ${ugRT.sx + 2},${ugRT.sy + 6.5} ${ugLT.sx - 2},${ugLT.sy + 6.5}`}
        fill="#1e3a5f"
        stroke="#f4c95d"
        stroke-width={0.9}
      />
      <text x={ugM.sx} y={ugM.sy + 3.6} text-anchor="middle" font-size={4.4} font-weight={900} fill="#fde68a">KAMPUS UGM</text>

      {/* Papan petunjuk hijau "↑ MERAPI" di tepi Jl. Kaliurang */}
      <line x1={signBase.sx} y1={signBase.sy} x2={signTop.sx} y2={signTop.sy} stroke="#64748b" stroke-width={1.6} />
      <g transform={`translate(${signTop.sx},${signTop.sy - 5})`}>
        <rect x={-21} y={-6} width={42} height={11} rx={2} fill="#15803d" stroke="#ffffff" stroke-width={0.85} />
        <text y={1.5} text-anchor="middle" font-size={4.4} font-weight={900} fill="#ffffff">↑ MERAPI · JAKAL</text>
      </g>
    </g>
  );
}

/**
 * Kehidupan alam pedesaan Yogyakarta (ringan & responsif waktu):
 * - Bebek berenang di Embung Sinduadi & bangau putih di sawah.
 * - Petani bertopi caping saat pagi (05.30–10.00) & sore (15.00–17.30).
 * - Kabut tipis pagi di sawah kaki Merapi (05.00–07.30).
 * - Kunang-kunang berpendar di sawah & Selokan Mataram pada malam hari (19.00–05.00).
 */
export function YogyaNatureOverlay({ hour, embungOwned = false }: { hour: number; embungOwned?: boolean }): JSX.Element {
  const h = ((hour % 24) + 24) % 24;
  const isNight = h >= 19 || h < 5;
  const isDawn = h >= 5 && h < 7.5;
  const isFarmerTime = (h >= 5.5 && h < 10) || (h >= 15 && h < 17.5);

  const ducks: [number, number][] = [[7.4, 4.2], [8.8, 4.8], [9.9, 3.9]];
  const herons: [number, number][] = [[4.2, 1.4], [28.4, 6.2], [14.3, 30.4]];
  const farmers: [number, number, string][] = [[1.6, 2.5, '#3b74ad'], [14.5, 6.3, '#2f7d4f'], [33.5, 5.2, '#b4532f'], [9.5, 34.8, '#5b7c99']];
  const fireflies: [number, number][] = [
    [2.5, 1.8], [13.5, 2.4], [18.4, 5.2], [27.5, 4.8], [32.4, 6.4], [38.2, 2.2],
    [5.2, 25.4], [16.5, 25.6], [28.2, 28.3], [40.5, 28.4], [6.4, 30.2], [13.2, 37.4],
  ];

  return (
    <g pointer-events="none" class="yogya-nature">
      {/* Bebek kecil di Embung Sinduadi */}
      {ducks.map(([dx, dy], i) => {
        const p = project(dx, dy);
        return (
          <g key={`dk${i}`} transform={`translate(${p.sx},${p.sy})`}>
            <g class="bob-soft" style={`animation-delay:${-(i * 0.6).toFixed(2)}s`}>
              <ellipse cx={0} cy={1.2} rx={3.5} ry={1.2} fill="#e8f7ff" opacity={0.45} />
              <ellipse cx={0} cy={0} rx={2.2} ry={1.3} fill="#fff7e6" stroke="#8a6a3c" stroke-width={0.35} />
              <circle cx={1.8} cy={-1.1} r={1} fill="#fff7e6" />
              <polygon points="2.6,-1.1 3.9,-0.8 2.6,-0.5" fill="#f59e0b" />
            </g>
          </g>
        );
      })}

      {/* Burung bangau / kuntul putih di pematang sawah */}
      {!isNight && herons.map(([hx, hy], i) => {
        const p = project(hx, hy);
        return (
          <g key={`hr${i}`} transform={`translate(${p.sx},${p.sy})`}>
            <line x1={-0.6} y1={0} x2={-0.6} y2={-3.5} stroke="#7a6845" stroke-width={0.55} />
            <line x1={0.8} y1={0} x2={0.8} y2={-3.5} stroke="#7a6845" stroke-width={0.55} />
            <ellipse cx={0} cy={-4.6} rx={2.4} ry={1.5} fill="#ffffff" stroke="#cbd5e1" stroke-width={0.35} />
            <path d="M1.6 -5.2 Q3 -7.6 2.2 -8.6" fill="none" stroke="#ffffff" stroke-width={1.1} stroke-linecap="round" />
            <polygon points="2.5,-8.8 4.4,-8.4 2.5,-8" fill="#f59e0b" />
          </g>
        );
      })}

      {/* Petani bertopi caping bekerja di sawah pagi & sore */}
      {isFarmerTime && farmers.map(([fx, fy, sh], i) => {
        const p = project(fx, fy);
        return (
          <g key={`fm${i}`} transform={`translate(${p.sx},${p.sy})`}>
            <ellipse cx={0} cy={1} rx={3.2} ry={1.2} fill="#00000024" />
            <rect x={-1.6} y={-6} width={3.2} height={4.4} rx={1} fill={sh} />
            <circle cx={0} cy={-7.3} r={1.4} fill="#d9a579" />
            <polygon points="-4.6,-7.7 4.6,-7.7 0,-11.2" fill="#d8b46a" stroke="#8a662b" stroke-width={0.45} />
          </g>
        );
      })}

      {/* Revitalisasi Embung Wisata Sinduadi (muncul setelah proyek landmark embung diakuisisi) */}
      {embungOwned && <EmbungTourismUpgrade isNight={isNight} />}

      {/* Kabut tipis fajar di atas sawah kaki Merapi */}
      {isDawn && (
        <g opacity={0.42}>
          <polygon points={points([[0, 0, 2], [21, 0, 2], [21, 8, 2], [0, 8, 2]])} fill="#edf7f5" />
          <polygon points={points([[25, 0, 2], [44, 0, 2], [44, 7, 2], [25, 7, 2]])} fill="#edf7f5" opacity={0.75} />
        </g>
      )}

      {/* Kunang-kunang berpendar lembut di sawah & Selokan Mataram pada malam hari */}
      {isNight && fireflies.map(([fx, fy], i) => {
        const p = project(fx, fy, 6 + (i % 3) * 3);
        return (
          <g key={`ff${i}`} transform={`translate(${p.sx},${p.sy})`}>
            <circle class="twinkle" style={`animation-delay:${(i * 0.31).toFixed(2)}s`} cx={0} cy={0} r={3.6} fill="#d9f99d" opacity={0.28} />
            <circle class="twinkle" style={`animation-delay:${(i * 0.31).toFixed(2)}s`} cx={0} cy={0} r={1.3} fill="#bef264" />
          </g>
        );
      })}
    </g>
  );
}

/** Visual proyek landmark Embung Wisata Sinduadi setelah diakuisisi: dermaga kayu, 2 perahu bebek wisata, gazebo & lampu taman. */
function EmbungTourismUpgrade({ isNight }: { isNight: boolean }): JSX.Element {
  const duck1 = project(7.5, 4.7);
  const duck2 = project(9.4, 4.1);
  const gazebo = project(11.3, 4.5);
  const lamps: [number, number][] = [[5.5, 2.5], [11.5, 2.5], [5.5, 6.5], [11.5, 6.5]];

  return (
    <g class="embung-upgrade">
      {/* Dermaga kayu menjorok ke air Embung */}
      <polygon
        points={points([[8.1, 5.2, 0.8], [9.1, 5.2, 0.8], [9.1, 6.6, 0.8], [8.1, 6.6, 0.8]])}
        fill="#a36b3e"
        stroke="#6b4222"
        stroke-width={0.7}
      />
      {/* Perahu bebek wisata kuning & merah muda */}
      {[[duck1, '#facc15'], [duck2, '#f472b6']].map(([pt, col], i) => {
        const p = pt as { sx: number; sy: number };
        return (
          <g key={`pb${i}`} transform={`translate(${p.sx},${p.sy})`}>
            <g class="bob-soft" style={`animation-delay:${i * 0.7}s`}>
              <ellipse cx={0} cy={2} rx={6.5} ry={2.2} fill="#e8f7ff" opacity={0.4} />
              <path d="M-5.5 0 Q0 3.2 5.5 0 L4 -2.2 L-4 -2.2 Z" fill={col as string} stroke="#78350f" stroke-width={0.45} />
              <circle cx={3.5} cy={-3.6} r={1.6} fill={col as string} />
              <polygon points="4.8,-3.8 6.8,-3.2 4.8,-2.8" fill="#f97316" />
            </g>
          </g>
        );
      })}
      {/* Gazebo pandang tepi timur Embung */}
      <g transform={`translate(${gazebo.sx},${gazebo.sy})`}>
        <ellipse cx={0} cy={2} rx={10} ry={3.8} fill="#00000028" />
        <line x1={-6} y1={0} x2={-6} y2={-11} stroke="#7a4a2a" stroke-width={1.2} />
        <line x1={6} y1={0} x2={6} y2={-11} stroke="#7a4a2a" stroke-width={1.2} />
        <polygon points="-9,-10 0,-18 9,-10 0,-7" fill="#b4532f" stroke="#f3d89b" stroke-width={0.6} />
        {isNight && <circle cx={0} cy={-9} r={2.2} fill="#ffe599" class="twinkle" />}
      </g>
      {/* Lampu taman tepi embung */}
      {lamps.map(([lx, ly], i) => {
        const p = project(lx, ly);
        return (
          <g key={`el${i}`} transform={`translate(${p.sx},${p.sy})`}>
            <line x1={0} y1={0} x2={0} y2={-10} stroke="#475569" stroke-width={1.1} />
            <circle cx={0} cy={-11} r={isNight ? 5 : 1.5} fill="#fde68a" opacity={isNight ? 0.35 : 0.7} />
            <circle cx={0} cy={-11} r={1.6} fill="#fffbeb" />
          </g>
        );
      })}
    </g>
  );
}
