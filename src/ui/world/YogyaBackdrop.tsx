import type { JSX } from 'preact';
import { points, project } from '../../engine/iso';
import { WORLD_H, WORLD_W } from '../../data/world';

interface Props {
  wx0: number;
  ww: number;
  wh: number;
  hour: number;
  night: number;
}

/**
 * Latar pedalaman Yogyakarta (pengganti lautan biru Jakarta):
 * - Lembah persawahan terasering jauh mengelilingi tepi pulau agar tidak terasa mengambang di laut.
 * - Siluet megah Gunung Merapi (tepat di ujung utara Jl. Kaliurang, lengkap dengan kepulan asap tipis)
 *   berdampingan dengan Gunung Merbabu di barat laut dan Perbukitan Menoreh di tepi barat.
 * - Warna lereng gunung mengikuti cahaya fajar, siang, senja, dan malam.
 */
export function YogyaBackdrop({ wx0, ww, wh, hour, night }: Props): JSX.Element {
  const golden = (hour >= 5.5 && hour <= 7.8) || (hour >= 16.4 && hour <= 18.4);
  const valleyTop = night > 0.45 ? '#354f3d' : golden ? '#8ab065' : '#85b368';
  const valleyBot = night > 0.45 ? '#263a2e' : golden ? '#6a8e50' : '#658f50';

  const merapiLit = night > 0.45 ? '#3d4c63' : golden ? '#7f7894' : '#6c879c';
  const merapiShade = night > 0.45 ? '#2b364a' : golden ? '#5b5875' : '#536c82';
  const merapiFoot = night > 0.45 ? '#2d4436' : golden ? '#5f8054' : '#5b8459';
  const distantHill = night > 0.45 ? '#324256' : golden ? '#7c829b' : '#7b98aa';
  const menorehHill = night > 0.45 ? '#2d3f4d' : golden ? '#70848a' : '#6e948c';
  const mistColor = night > 0.45 ? '#546b82' : golden ? '#ffe0b5' : '#e6f4f0';

  // Jalur sawah terasering jauh di luar batas utara (y = -8..0) & barat (x = -7..0) & selatan-barat (y = 40..47)
  const terraceColors = night > 0.45
    ? ['#3d5c3e', '#466842', '#4f6d3f', '#395543']
    : ['#9bc66a', '#b8d671', '#d6cc6e', '#86b868'];

  const outerTerraces: JSX.Element[] = [];
  // Sawah kaki Merapi (utara pulau, y = -7..0)
  for (let row = 0; row < 4; row++) {
    const y0 = -row * 2 - 2;
    const y1 = -row * 2;
    for (let seg = 0; seg < 9; seg++) {
      const x0 = seg * 6;
      const x1 = Math.min(WORLD_W, x0 + 6);
      const col = terraceColors[(row * 3 + seg) % terraceColors.length]!;
      outerTerraces.push(
        <polygon
          key={`tn_${row}_${seg}`}
          points={points([[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]])}
          fill={col}
          stroke="#6b8f48"
          stroke-width={1.2}
          opacity={Math.max(0.35, 0.88 - row * 0.16)}
        />,
      );
    }
  }
  // Sawah & perbukitan luar sisi barat (x = -6..0)
  for (let colIdx = 0; colIdx < 3; colIdx++) {
    const x0 = -colIdx * 2 - 2;
    const x1 = -colIdx * 2;
    for (let seg = 0; seg < 7; seg++) {
      const y0 = seg * 6;
      const y1 = Math.min(WORLD_H, y0 + 6);
      const col = terraceColors[(colIdx * 2 + seg + 1) % terraceColors.length]!;
      outerTerraces.push(
        <polygon
          key={`tw_${colIdx}_${seg}`}
          points={points([[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]])}
          fill={col}
          stroke="#6b8f48"
          stroke-width={1.1}
          opacity={Math.max(0.32, 0.84 - colIdx * 0.18)}
        />,
      );
    }
  }
  // Hamparan sawah luar sisi selatan (y = 40..46)
  for (let row = 0; row < 3; row++) {
    const y0 = WORLD_H + row * 2;
    const y1 = y0 + 2;
    for (let seg = 0; seg < 8; seg++) {
      const x0 = seg * 7;
      const x1 = Math.min(WORLD_W, x0 + 7);
      const col = terraceColors[(row + seg + 2) % terraceColors.length]!;
      outerTerraces.push(
        <polygon
          key={`ts_${row}_${seg}`}
          points={points([[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]])}
          fill={col}
          stroke="#6b8f48"
          stroke-width={1}
          opacity={Math.max(0.28, 0.78 - row * 0.18)}
        />,
      );
    }
  }

  // Titik acuan gunung di horizon utara tepat di belakang Jl. Kaliurang (x=22.5, y=0 -> sx=720, sy=360)
  const kaliurangNorth = project(22.5, -1, 0); // ~(752, 344)
  const mx = kaliurangNorth.sx + 20; // ~772
  const my = kaliurangNorth.sy - 20; // ~324
  const peakX = mx + 6;
  const peakY = my - 248; // ~76 — terlihat jelas saat kamera di Sawah / Kaliurang / UGM

  // Puncak Merbabu di kiri-belakang Merapi (di belakang Embung Sinduadi)
  const mbX = 290;
  const mbY = 12;

  return (
    <g pointer-events="none" class="yogya-backdrop">
      <defs>
        <linearGradient id="ygValleyGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color={mistColor} stop-opacity="0.45" />
          <stop offset="22%" stop-color={valleyTop} />
          <stop offset="100%" stop-color={valleyBot} />
        </linearGradient>
        <linearGradient id="ygMerapiMist" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color={mistColor} stop-opacity="0" />
          <stop offset="65%" stop-color={mistColor} stop-opacity="0.34" />
          <stop offset="100%" stop-color={merapiFoot} stop-opacity="0.88" />
        </linearGradient>
      </defs>

      {/* Dasar lembah hijau pedalaman */}
      <rect x={wx0 - 600} y={-500} width={ww + 1200} height={wh + 1600} fill="url(#ygValleyGrad)" />

      {/* Hamparan sawah terasering luar */}
      <g>{outerTerraces}</g>

      {/* Perbukitan Menoreh di horizon barat (di belakang sisi x=0) */}
      <path
        d="M -1460 580 Q -1180 340 -940 310 Q -720 190 -480 185 Q -260 60 -60 75 L 60 140 L -1340 740 Z"
        fill={menorehHill}
        opacity={0.78}
      />
      <path
        d="M -1380 620 Q -1080 410 -830 375 Q -560 250 -310 255 L -40 160 L -1280 760 Z"
        fill={merapiFoot}
        opacity={0.62}
      />

      {/* Gunung Merbabu (barat laut, lebih lembut & berkabut) */}
      <g opacity={0.86}>
        <path
          d={`M -110 245 Q 85 110 ${mbX - 55} ${mbY + 26} Q ${mbX} ${mbY - 12} ${mbX + 58} ${mbY + 28} Q 465 135 660 280 L 580 340 L -80 280 Z`}
          fill={distantHill}
        />
        <path
          d={`M ${mbX} ${mbY - 4} Q ${mbX + 58} ${mbY + 28} 660 280 L 420 265 Q ${mbX + 18} ${mbY + 95} ${mbX} ${mbY - 4} Z`}
          fill="#ffffff"
          opacity={night > 0.45 ? 0.05 : 0.14}
        />
      </g>

      {/* Perbukitan Kaliurang & Prambanan di timur laut */}
      <path
        d="M 1060 440 Q 1240 285 1390 365 Q 1560 390 1760 565 Q 1920 650 2060 790 L 1820 920 L 980 520 Z"
        fill={distantHill}
        opacity={0.76}
      />

      {/* Gunung Merapi (ikon utama Yogyakarta — tepat di ujung utara Jl. Kaliurang) */}
      <g>
        {/* Sisi gelap (barat) */}
        <path
          d={`M ${mx - 420} ${my + 25} Q ${mx - 220} ${my - 70} ${mx - 105} ${my - 155} L ${peakX - 18} ${peakY + 8} Q ${peakX} ${peakY - 4} ${peakX + 18} ${peakY + 10} L ${mx + 140} ${my - 120} Q ${mx + 290} ${my + 15} ${mx + 470} ${my + 190} L ${mx + 390} ${my + 270} L ${mx - 380} ${my + 90} Z`}
          fill={merapiShade}
        />
        {/* Sisi tersinari matahari (timur) */}
        <path
          d={`M ${peakX} ${peakY} L ${peakX + 18} ${peakY + 10} L ${mx + 140} ${my - 120} Q ${mx + 290} ${my + 15} ${mx + 470} ${my + 190} L ${mx + 170} ${my + 120} Q ${mx + 45} ${my - 25} ${peakX} ${peakY} Z`}
          fill={merapiLit}
        />
        {/* Garis punggungan kawah & alur lahar halus */}
        <path
          d={`M ${peakX - 16} ${peakY + 9} Q ${peakX} ${peakY + 17} ${peakX + 17} ${peakY + 11}`}
          fill="none"
          stroke={night > 0.45 ? '#7a8ea8' : '#e6dcc8'}
          stroke-width={2}
          opacity={0.55}
        />
        <path
          d={`M ${peakX - 4} ${peakY + 16} Q ${mx - 35} ${my - 90} ${mx - 95} ${my - 15}`}
          fill="none"
          stroke="#2b3847"
          stroke-width={1.6}
          opacity={0.28}
        />
        <path
          d={`M ${peakX + 12} ${peakY + 24} Q ${mx + 75} ${my - 75} ${mx + 155} ${my + 18}`}
          fill="none"
          stroke="#ffffff"
          stroke-width={1.5}
          opacity={night > 0.45 ? 0.08 : 0.22}
        />
        {/* Sabuk hutan & kabut lembut di kaki gunung */}
        <path
          d={`M ${mx - 420} ${my + 25} Q ${mx - 150} ${my - 45} ${mx + 40} ${my + 25} Q ${mx + 240} ${my + 85} ${mx + 470} ${my + 190} L ${mx + 390} ${my + 270} L ${mx - 380} ${my + 90} Z`}
          fill="url(#ygMerapiMist)"
        />
        {/* Kepulan asap putih tipis khas puncak Merapi */}
        <g opacity={night > 0.45 ? 0.28 : 0.68}>
          <g class="bob-soft">
            <ellipse cx={peakX + 8} cy={peakY - 12} rx={16} ry={9} fill={mistColor} opacity={0.78} />
            <ellipse cx={peakX + 28} cy={peakY - 26} rx={24} ry={12} fill={mistColor} opacity={0.6} />
            <ellipse cx={peakX + 56} cy={peakY - 38} rx={32} ry={14} fill={mistColor} opacity={0.42} />
            <ellipse cx={peakX + 90} cy={peakY - 46} rx={38} ry={15} fill={mistColor} opacity={0.24} />
          </g>
        </g>
      </g>

      {/* Pita kabut lembah tipis di belakang garis pantai utara pulau */}
      <polygon
        points={points([[-2, -2.2, 0], [WORLD_W + 2, -2.2, 0], [WORLD_W + 2, 0.2, 0], [-2, 0.2, 0]])}
        fill={mistColor}
        opacity={0.24}
      />
    </g>
  );
}
