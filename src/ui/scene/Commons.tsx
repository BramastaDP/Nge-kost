import type { GameState } from '../../engine/types';
import { hasCommon } from '../../systems/facilities';
import { tierOf } from '../../data/decor';

interface Geo { bx: number; kostW: number; bTop: number; yGround: number; floorH: number; roomH: number; floors: number; night: number }

/**
 * Fasilitas bersama yang sudah dibangun, digambar di tampilan dalam: antena wifi dan jemuran di atap, kamera CCTV di
 * dinding, mesin cuci dan dapur bersama di sisi kiri, serta taman di depan bangunan. Hanya yang dimiliki yang tampak.
 */
export function SceneCommons({ g, geo }: { g: GameState; geo: Geo }) {
  const { bx, kostW, bTop, yGround, night } = geo;
  const leftRoom = bx >= 56;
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
