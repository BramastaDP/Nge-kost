import type { GameState } from '../../engine/types';
import { hasCommon } from '../../systems/facilities';
import { tierOf } from '../../data/decor';

interface Geo { bx: number; kostW: number; bTop: number; yGround: number; floorH: number; roomH: number; floors: number; night: number; viewW?: number }

/**
 * Fasilitas bersama yang sudah dibangun, digambar di tampilan dalam: antena wifi dan jemuran di atap, kamera CCTV di
 * dinding, mesin cuci dan dapur bersama di sisi kiri, serta taman di depan bangunan. Hanya yang dimiliki yang tampak.
 */
export function SceneCommons({ g, geo }: { g: GameState; geo: Geo }) {
  const { bx, kostW, bTop, yGround, night, viewW } = geo;
  const leftRoom = bx >= 56;
  const rightX = bx + kostW;
  // Slot tanah di luar bangunan untuk Pojok gym & Ruang tamu: sisi kanan dulu, lalu sisi kiri setelah dapur/mesin cuci.
  const slots = [
    ...[rightX + (hasCommon(g, 'lift') ? 42 : 30), rightX + (hasCommon(g, 'lift') ? 68 : 56), rightX + 94].filter((x) => viewW === undefined || x + 14 < viewW),
    ...[bx - 74, bx - 96].filter((x) => x >= 14),
  ];
  const ground = (['gym', 'ruang_tamu'] as const).filter((id) => hasCommon(g, id));
  return (
    <g pointer-events="none">
      {hasCommon(g, 'wifi_cepat') && (
        <g transform={`translate(${bx + kostW * 0.5 - 52},${bTop - 18})`}>
          <rect x={-5} y={-3} width={10} height={3} rx={0.8} fill="#2f3b45" />
          <line x1={0} y1={-3} x2={0} y2={-17} stroke="#3a4650" stroke-width={1.4} />
          <circle cx={0} cy={-18} r={1.5} fill={night > 0.2 ? '#7cf7a6' : '#2ecc71'} />
          {[5, 9, 13].map((r, i) => <path key={r} d={`M${-r} -18 a${r} ${r} 0 0 1 ${2 * r} 0`} fill="none" stroke="#4d8eb8" stroke-width={1} opacity={0.75 - i * 0.2} class="wifi-wave" style={{ animationDelay: `${i * 0.3}s` }} />)}
        </g>
      )}
      {hasCommon(g, 'jemuran') && (
        <g transform={`translate(${bx + kostW * 0.3},${bTop - 18})`}>
          <line x1={0} y1={0} x2={0} y2={-14} stroke="#6b7785" stroke-width={1.6} />
          <line x1={44} y1={0} x2={44} y2={-14} stroke="#6b7785" stroke-width={1.6} />
          <path d="M0 -13 Q22 -9 44 -13" fill="none" stroke="#8a95a0" stroke-width={0.9} />
          {[7, 17, 27, 36].map((x, i) => <rect key={x} x={x} y={-12 + (i % 2)} width={6.5} height={9} rx={1} fill={['#e8794f', '#5b9bd5', '#f4c95d', '#8e6bbf'][i]} class="sway" style={{ animationDelay: `${i * 0.35}s` }} />)}
        </g>
      )}
      {hasCommon(g, 'cctv') && (
        <g transform={`translate(${bx - 9},${bTop + 12})`}>
          <rect x={-8} y={-3} width={9} height={6} rx={1.4} fill="#e3e8ec" stroke="#8a97a0" stroke-width={0.7} />
          <circle cx={-6} cy={0} r={1.6} fill="#1c2630" />
          <circle cx={-0.4} cy={-1.4} r={0.9} fill="#e74c3c" class={night > 0.15 ? 'twinkle' : ''} />
          <line x1={1} y1={0} x2={5} y2={0} stroke="#8a97a0" stroke-width={1.4} />
        </g>
      )}
      {leftRoom && hasCommon(g, 'mesin_cuci') && (
        <g transform={`translate(${bx - 30},${yGround})`}>
          <rect x={-8} y={-19} width={16} height={19} rx={2} fill="#f2f6f9" stroke="#9fb0bc" stroke-width={0.9} />
          <circle cx={0} cy={-8} r={5.2} fill="#cfe6f2" stroke="#7da0b8" stroke-width={1} />
          <circle cx={0} cy={-8} r={2.6} fill="#a9d2ea" class="spin" />
          <rect x={-5} y={-17} width={5} height={2} rx={0.6} fill="#4d8eb8" />
        </g>
      )}
      {leftRoom && hasCommon(g, 'dapur_bersama') && (
        <g transform={`translate(${bx - 50},${yGround})`}>
          <rect x={-9} y={-14} width={18} height={14} rx={1.4} fill="#c99a6a" stroke="#7a5233" stroke-width={0.8} />
          <rect x={-8} y={-17} width={16} height={3} rx={0.8} fill="#8d949b" />
          <circle cx={-3} cy={-19} r={2.4} fill="#3a4350" /><rect x={-4.5} y={-17.6} width={3} height={1} fill="#3a4350" />
          <path d="M-3 -22 q-2 -3 0 -5 M2 -22 q-2 -3 0 -5" fill="none" stroke="#ffffffcc" stroke-width={1} class="steam" />
          <rect x={-6} y={-10} width={5} height={6} fill="#a9783f" /><rect x={1} y={-10} width={5} height={6} fill="#a9783f" />
        </g>
      )}
      {hasCommon(g, 'rooftop') && (
        <g transform={`translate(${bx + kostW * 0.62},${bTop})`}>
          <line x1={0} y1={0} x2={0} y2={-24} stroke="#8a6a4a" stroke-width={2} />
          <line x1={50} y1={0} x2={50} y2={-24} stroke="#8a6a4a" stroke-width={2} />
          <rect x={-5} y={-28} width={60} height={3.5} rx={1} fill="#a9783f" />
          {[2, 12, 22, 32, 42].map((x) => <rect key={x} x={x} y={-31} width={4} height={3} fill="#c99a6a" />)}
          <path d="M0 -24 Q25 -17 50 -24" fill="none" stroke="#6b5a48" stroke-width={0.8} />
          {[8, 17, 25, 33, 42].map((x, i) => <circle key={x} cx={x} cy={-21 + Math.sin(i) * 1.2 + 3} r={1.5} fill={night > 0.2 ? '#ffe9a6' : '#f6d36b'} class={night > 0.15 ? 'twinkle' : ''} style={{ animationDelay: `${i * 0.3}s` }} />)}
          <rect x={14} y={-10} width={22} height={2.6} rx={0.8} fill="#8a6a4a" /><rect x={16} y={-8} width={2} height={8} fill="#6b5a48" /><rect x={32} y={-8} width={2} height={8} fill="#6b5a48" />
          <rect x={20} y={-15} width={4} height={5} rx={1} fill="#e8794f" /><rect x={28} y={-14} width={5} height={4} rx={1} fill="#5b9bd5" />
          <g transform="translate(-14,0)"><rect x={-5} y={-6} width={10} height={6} rx={1} fill="#b5654a" /><ellipse cx={0} cy={-10} rx={6} ry={5} fill="#3f9a5b" /></g>
        </g>
      )}
      {hasCommon(g, 'mushola') && (
        <g transform={`translate(${bx + kostW * 0.84},${bTop})`}>
          <rect x={-13} y={-15} width={26} height={15} fill="#f4efe2" stroke="#a89f8a" stroke-width={0.9} />
          <path d="M-13 -15 Q0 -38 13 -15 Z" fill="#2f8f6b" stroke="#1f6b4f" stroke-width={0.9} />
          <line x1={0} y1={-33} x2={0} y2={-38} stroke="#c9a227" stroke-width={1.2} />
          <path d="M-2.6 -39.5 a3 3 0 1 0 5 1.6 a2.4 2.4 0 1 1 -5 -1.6 Z" fill="#e6c44a" />
          <path d="M-4 0 V-8 a4 4 0 0 1 8 0 V0 Z" fill="#3d6b58" />
          <rect x={-11} y={-11} width={4} height={5} rx={2} fill="#a9d2ea" /><rect x={7} y={-11} width={4} height={5} rx={2} fill="#a9d2ea" />
        </g>
      )}
      {hasCommon(g, 'lift') && (
        <g transform={`translate(${rightX + 9},0)`}>
          <rect x={0} y={bTop - 8} width={13} height={yGround - bTop + 8} rx={1.5} fill="#dfeaf0" fill-opacity={0.75} stroke="#7d93a1" stroke-width={1} />
          <rect x={-1} y={bTop - 12} width={15} height={5} rx={1.2} fill="#6b7785" />
          <line x1={6.5} y1={bTop - 7} x2={6.5} y2={yGround} stroke="#9fb0bc" stroke-width={0.8} stroke-dasharray="2 2" />
          <g class="lift-cab" style={{ '--travel': `${Math.max(10, yGround - bTop - 22)}px` } as Record<string, string>}>
            <rect x={1.5} y={bTop - 4} width={10} height={15} rx={1.4} fill="#4d8eb8" stroke="#2f6b8f" stroke-width={0.8} />
            <rect x={3} y={bTop - 1.5} width={7} height={9} fill="#cfe6f2" /><line x1={6.5} y1={bTop - 1.5} x2={6.5} y2={bTop + 7.5} stroke="#4d8eb8" stroke-width={0.8} />
          </g>
        </g>
      )}
      {ground.map((id, i) => {
        const x = slots[i];
        if (x === undefined) return null;
        return id === 'gym' ? (
          <g key="gym" transform={`translate(${x},${yGround})`}>
            <ellipse cx={0} cy={0.5} rx={13} ry={2.6} fill="#00000022" />
            <rect x={-10} y={-8} width={20} height={3.2} rx={1} fill="#4a5560" /><rect x={-9} y={-5} width={2.2} height={5} fill="#4a5560" /><rect x={6.8} y={-5} width={2.2} height={5} fill="#4a5560" />
            <line x1={-8} y1={-15} x2={8} y2={-15} stroke="#2f3b45" stroke-width={1.6} /><rect x={-11} y={-18} width={3.4} height={6} rx={0.8} fill="#e8403a" /><rect x={7.6} y={-18} width={3.4} height={6} rx={0.8} fill="#e8403a" />
            <line x1={-6} y1={-15} x2={-6} y2={-8} stroke="#8a95a0" stroke-width={1} /><line x1={6} y1={-15} x2={6} y2={-8} stroke="#8a95a0" stroke-width={1} />
          </g>
        ) : (
          <g key="tamu" transform={`translate(${x},${yGround})`}>
            <ellipse cx={0} cy={0.5} rx={14} ry={2.6} fill="#00000022" />
            <rect x={-12} y={-12} width={24} height={9} rx={2.4} fill="#b8604a" stroke="#8a4636" stroke-width={0.7} />
            <rect x={-12} y={-9} width={5} height={9} rx={1.6} fill="#a2523e" /><rect x={7} y={-9} width={5} height={9} rx={1.6} fill="#a2523e" />
            <rect x={-6} y={-8} width={12} height={5} rx={1.4} fill="#d17a63" />
            <line x1={16} y1={0} x2={16} y2={-20} stroke="#6b5a48" stroke-width={1.2} /><path d="M12 -20 h8 l-1.6 -5 h-4.8 Z" fill="#f6d36b" stroke="#c9a227" stroke-width={0.6} />
            {night > 0.2 && <circle cx={16} cy={-18} r={9} fill="#ffe9a6" opacity={0.18} />}
          </g>
        );
      })}
      {hasCommon(g, 'taman') && (
        <g transform={`translate(0,${yGround})`}>
          {Array.from({ length: Math.max(3, Math.floor(kostW / 38)) }, (_, i) => {
            const x = bx + 6 + i * (kostW / Math.max(3, Math.floor(kostW / 38)));
            return (
              <g key={i} transform={`translate(${x},0)`}>
                <ellipse cx={0} cy={-3} rx={11} ry={5.5} fill="#3f9a5b" />
                <ellipse cx={6} cy={-5} rx={7} ry={4.5} fill="#52b36e" />
                {[-5, 1, 8].map((fx, k) => <circle key={k} cx={fx} cy={-6 - (k % 2) * 2} r={1.4} fill={['#f2c2d6', '#f6d36b', '#ffffff'][k]} />)}
              </g>
            );
          })}
        </g>
      )}
    </g>
  );
}

/** Tampilan naik tingkat di dalam: tanaman pot di tiap pelat lantai (Nyaman) dan lis emas di atap (Premium). */
export function SceneTierDeco({ g, geo }: { g: GameState; geo: Geo }) {
  const tier = g.properties[0]?.tier ?? 0;
  if (tier <= 0) return null;
  const { bx, kostW, bTop, floorH, roomH, floors } = geo;
  const def = tierOf(tier);
  return (
    <g pointer-events="none" aria-label={def.id}>
      {Array.from({ length: floors }, (_, fi) => {
        const y = bTop + fi * floorH + roomH;
        return [0.18, 0.5, 0.82].map((u, k) => (
          <g key={`${fi}_${k}`} transform={`translate(${bx + kostW * u},${y - 1})`}>
            <rect x={-6} y={-5} width={12} height={5} rx={1} fill="#b5654a" />
            <ellipse cx={0} cy={-8} rx={6.5} ry={4.5} fill="#3f9a5b" /><circle cx={2} cy={-10} r={2.4} fill="#52b36e" />
            {tier >= 2 && <circle cx={-3} cy={-9} r={1.2} fill="#f2c2d6" />}
          </g>
        ));
      })}
      {tier >= 2 && <rect x={bx - 13} y={bTop - 12} width={kostW + 26} height={2.4} fill="#eab308" opacity={0.9} />}
    </g>
  );
}
