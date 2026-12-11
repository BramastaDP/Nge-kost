import { useState } from 'preact/hooks';
import type { JSX } from 'preact';
import { ANIMALS, GOODS, LEVELS } from './catalog';
import type { Medal, TernakSave } from './types';

interface Props {
  save: TernakSave;
  onStartLevel: (id: number) => void;
}

const MEDAL_ICON: Record<Medal, string> = { gold: '🥇', silver: '🥈', bronze: '🥉' };

const fmtTime = (sec: number): string => {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

// 15 titik desa melingkar alami di atas peta pedesaan Nusantara (viewBox 920×410)
const NODE_POS: readonly [number, number][] = [
  [84, 326], [164, 286], [244, 330], [326, 274], [254, 206],
  [162, 166], [234, 102], [344, 134], [434, 204], [474, 312],
  [582, 330], [648, 250], [584, 152], [708, 126], [824, 198],
];

/** Peta Kampanye Desa Nusantara interaktif berjalur jalan tanah melengkung dari Level 1 hingga Level 15. */
export function CampaignMap({ save, onStartLevel }: Props): JSX.Element {
  const [selectedId, setSelectedId] = useState<number>(save.highestUnlocked);
  const selected = LEVELS.find((l) => l.id === selectedId) ?? LEVELS[0]!;
  const selUnlocked = selected.id <= save.highestUnlocked;
  const selRec = save.records[selected.id];

  const roadPath = NODE_POS.map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${x} ${y}`).join(' ');

  return (
    <section class="tk-map-board">
      <div class="tk-map-svg-wrap">
        <svg viewBox="0 0 920 410" class="tk-map-svg" role="img" aria-label="Peta Kampanye 15 Level Nge-Ternak">
          <defs>
            <linearGradient id="cmBg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#bae6fd" />
              <stop offset="22%" stop-color="#d9f99d" />
              <stop offset="100%" stop-color="#86efac" />
            </linearGradient>
          </defs>

          <rect x={0} y={0} width={920} height={410} rx={18} fill="url(#cmBg)" />

          {/* Gunung & bukit pedesaan di tepi atas peta */}
          <path d="M0 105 L110 20 L235 105 Z" fill="#648fa3" opacity={0.45} />
          <path d="M620 112 L755 16 L895 112 Z" fill="#648fa3" opacity={0.48} />
          <path d="M0 118 Q180 62 390 102 Q620 58 920 108 L920 410 L0 410 Z" fill="#8fd16c" />

          {/* Petak sawah & sungai kecil dekoratif */}
          <path d="M36 225 Q110 198 165 232 Q125 268 48 258 Z" fill="#a7dc6c" stroke="#6aa640" stroke-width={1.5} />
          <path d="M690 282 Q780 250 875 292 Q845 348 725 340 Z" fill="#d9d668" stroke="#9ea63a" stroke-width={1.5} />
          <path d="M405 100 Q420 210 385 305 Q365 360 398 410" fill="none" stroke="#38bdf8" stroke-width={22} stroke-linecap="round" opacity={0.55} />
          <path d="M405 100 Q420 210 385 305 Q365 360 398 410" fill="none" stroke="#e0f2fe" stroke-width={3} stroke-dasharray="10 14" opacity={0.8} />

          {/* Label 3 Wilayah Desa */}
          <g font-size={11} font-weight={900} fill="#14532d" opacity={0.7}>
            <text x={125} y={385} text-anchor="middle">🐔 DESA AYAM</text>
            <text x={245} y={76} text-anchor="middle">🦆 SAWAH BEBEK</text>
            <text x={715} y={88} text-anchor="middle">🐄 LERENG SAPI & KEJU</text>
          </g>

          {/* Jalur jalan tanah melengkung antar level */}
          <path d={roadPath} fill="none" stroke="#78350f" stroke-width={15} stroke-linecap="round" stroke-linejoin="round" opacity={0.35} />
          <path d={roadPath} fill="none" stroke="#e7cca0" stroke-width={11} stroke-linecap="round" stroke-linejoin="round" />
          <path d={roadPath} fill="none" stroke="#b45309" stroke-width={2} stroke-dasharray="6 8" stroke-linecap="round" opacity={0.65} />

          {/* 15 Pin Level Interaktif */}
          {LEVELS.map((lv, idx) => {
            const [nx, ny] = NODE_POS[idx]!;
            const unlocked = lv.id <= save.highestUnlocked;
            const current = lv.id === save.highestUnlocked;
            const isSel = lv.id === selected.id;
            const rec = save.records[lv.id];
            const fill = !unlocked ? '#94a3b8' : rec?.medal === 'gold' ? '#facc15' : rec?.medal === 'silver' ? '#e2e8f0' : rec?.medal === 'bronze' ? '#fdba74' : '#16a34a';
            const stroke = isSel ? '#0f172a' : unlocked ? '#78350f' : '#475569';

            return (
              <g
                key={lv.id}
                transform={`translate(${nx},${ny})`}
                class={unlocked ? 'tk-tap' : ''}
                onClick={() => {
                  setSelectedId(lv.id);
                  if (unlocked && isSel) onStartLevel(lv.id);
                }}
              >
                {current && <circle cx={0} cy={0} r={27} fill="#facc15" opacity={0.32} class="tk-pulse" />}
                {isSel && <circle cx={0} cy={0} r={24} fill="none" stroke="#fff" stroke-width={3.5} />}
                <ellipse cx={0} cy={17} rx={16} ry={5.5} fill="#14532d" opacity={0.28} />
                <circle cx={0} cy={0} r={19} fill={fill} stroke={stroke} stroke-width={isSel ? 3.2 : 2.4} />
                <text y={5} text-anchor="middle" font-size={13} font-weight={900} fill={!unlocked ? '#f8fafc' : rec ? '#1e293b' : '#ffffff'}>
                  {unlocked ? lv.id : '🔒'}
                </text>
                {rec && (
                  <text y={-23} text-anchor="middle" font-size={16}>{MEDAL_ICON[rec.medal]}</text>
                )}
                {!rec && current && (
                  <g class="tk-drop-bob">
                    <rect x={-22} y={-37} width={44} height={15} rx={7} fill="#dc2626" stroke="#fff" stroke-width={1} />
                    <text y={-26.5} text-anchor="middle" font-size={8.5} font-weight={900} fill="#fff">MAIN!</text>
                  </g>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Kartu Info Level Terpilih */}
      <div class="tk-sel-bar">
        <div class="tk-sel-info">
          <div class="tk-sel-title">
            <span class="tk-lv-num">Level {selected.id}</span>
            <strong>{selected.name}</strong>
            {selRec && <span class="tk-best">{MEDAL_ICON[selRec.medal]} Rekor {fmtTime(selRec.bestSec)}</span>}
          </div>
          <small>{selected.subtitle}</small>
          <div class="tk-lv-goals">
            {selected.goals.map((g, i) => (
              <span key={i}>
                {g.kind === 'coins' ? `💰 ${g.target} koin` : g.kind === 'animal' ? `${ANIMALS[g.animal!].icon} ${g.target} ${ANIMALS[g.animal!].name.split(' ')[0]}` : `${GOODS[g.good!].icon} ${g.target} ${GOODS[g.good!].name}`}
              </span>
            ))}
            <span>🥇 ≤ {fmtTime(selected.goldSec)} (+⭐{selected.starsGold})</span>
          </div>
        </div>
        <button
          type="button"
          class="tk-btn primary big"
          disabled={!selUnlocked}
          onClick={() => onStartLevel(selected.id)}
        >
          {selUnlocked ? `▶ Main Level ${selected.id}` : '🔒 Selesaikan Level Sebelumnya'}
        </button>
      </div>
    </section>
  );
}
