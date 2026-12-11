import type { JSX } from 'preact';
import { ANIMALS, factoryUpgradeCost, GOODS, PROCESSORS } from './catalog';
import type { Animal, AnimalKind, GoodId, HelperPet, Pest, ProcessorId, ProcessorState, UpgradeId } from './types';

/** Ilustrasi vektor kustom untuk semua jenis hasil panen & olahan (tanpa emoji bulat polos). */
export function GoodVector({ good, scale = 1 }: { good: GoodId; scale?: number }): JSX.Element {
  return (
    <g transform={`scale(${scale})`} pointer-events="none">
      {good === 'telur' && (
        <g>
          <path d="M0 -11 C6 -11 9 -3 8 4 C7 10 3 11 0 11 C-3 11 -7 10 -8 4 C-9 -3 -6 -11 0 -11 Z" fill="#fef3c7" stroke="#92400e" stroke-width={1.6} />
          <ellipse cx={-2.5} cy={-4} rx={2.2} ry={3.8} fill="#fff" opacity={0.75} transform="rotate(-15 -2.5 -4)" />
          <circle cx={3} cy={3} r={1} fill="#d97706" opacity={0.55} />
          <circle cx={-1} cy={6} r={0.8} fill="#d97706" opacity={0.5} />
        </g>
      )}
      {good === 'telur_bebek' && (
        <g>
          <path d="M0 -11 C6.5 -11 9.5 -3 8.5 4 C7.5 10 3.5 11 0 11 C-3.5 11 -7.5 10 -8.5 4 C-9.5 -3 -6.5 -11 0 -11 Z" fill="#a5f3fc" stroke="#0e7490" stroke-width={1.6} />
          <ellipse cx={-2.8} cy={-4} rx={2.4} ry={4} fill="#ecfeff" opacity={0.85} transform="rotate(-14 -2.8 -4)" />
        </g>
      )}
      {good === 'susu' && (
        <g>
          {/* Botol susu kaca klasik */}
          <path d="M-4 -12 H4 V-7 L7 -2 V9 C7 11 5.5 12 4 12 H-4 C-5.5 12 -7 11 -7 9 V-2 L-4 -7 Z" fill="#f8fafc" stroke="#334155" stroke-width={1.6} />
          <rect x={-5.2} y={-1} width={10.4} height={7} rx={1.2} fill="#e0f2fe" />
          <rect x={-4.8} y={-14} width={9.6} height={3.5} rx={1.2} fill="#0284c7" stroke="#0c4a6e" stroke-width={1} />
          <line x1={-3.5} y1={-3} x2={-3.5} y2={8} stroke="#fff" stroke-width={1.4} opacity={0.9} />
        </g>
      )}
      {good === 'telur_asin' && (
        <g>
          <path d="M0 -11 C6.5 -11 9.5 -3 8.5 4 C7.5 10 3.5 11 0 11 C-3.5 11 -7.5 10 -8.5 4 C-9.5 -3 -6.5 -11 0 -11 Z" fill="#7dd3fc" stroke="#0369a1" stroke-width={1.6} />
          <circle cx={0} cy={1.5} r={4.5} fill="none" stroke="#1d4ed8" stroke-width={1.3} stroke-dasharray="2.5 1.5" />
          <circle cx={0} cy={1.5} r={1.8} fill="#1d4ed8" />
        </g>
      )}
      {good === 'kue_bolu' && (
        <g>
          {/* Kue Bolu Lapis Pandan-Kuning khas Nusantara dengan krim & ceri */}
          <ellipse cx={0} cy={8.5} rx={12} ry={4} fill="#fef3c7" stroke="#b45309" stroke-width={1.2} />
          <rect x={-10} y={1} width={20} height={7} rx={2} fill="#facc15" stroke="#854d0e" stroke-width={1.3} />
          <rect x={-10} y={-4} width={20} height={5.5} rx={1.5} fill="#4ade80" stroke="#166534" stroke-width={1.3} />
          <path d="M-10 -4 Q-5 -8 0 -4 Q5 -8 10 -4" fill="#fffbeb" stroke="#d97706" stroke-width={1.1} />
          <circle cx={0} cy={-8.5} r={3} fill="#ef4444" stroke="#991b1b" stroke-width={1} />
          <circle cx={-1} cy={-9.5} r={0.8} fill="#fecaca" />
        </g>
      )}
      {good === 'tepung_telur' && (
        <g>
          {/* Mangkuk adonan kuning */}
          <ellipse cx={0} cy={-2} rx={10} ry={4.5} fill="#fde047" stroke="#a16207" stroke-width={1.4} />
          <path d="M-10 -2 C-10 8 -5 11 0 11 C5 11 10 8 10 -2 Z" fill="#f97316" stroke="#7c2d12" stroke-width={1.6} />
          <path d="M-5 -2 Q0 -7 5 -2" fill="#fef08a" />
          <line x1={3} y1={-4} x2={9} y2={-12} stroke="#78350f" stroke-width={2} stroke-linecap="round" />
        </g>
      )}
      {good === 'martabak' && (
        <g>
          {/* Martabak lipat cokelat-keju */}
          <path d="M-12 3 Q0 -11 12 3 L10 9 Q0 12 -10 9 Z" fill="#d97706" stroke="#78350f" stroke-width={1.6} />
          <path d="M-9 2 Q0 -5 9 2" fill="none" stroke="#451a03" stroke-width={2.6} />
          <path d="M-6 2 H6" stroke="#fde047" stroke-width={1.8} stroke-dasharray="2 2" />
          <rect x={-11} y={4} width={22} height={4} rx={1.5} fill="#fef3c7" stroke="#92400e" stroke-width={0.9} />
        </g>
      )}
      {good === 'mentega' && (
        <g>
          {/* Balok mentega kuning di piring kayu */}
          <ellipse cx={0} cy={6} rx={12} ry={5} fill="#b45309" stroke="#78350f" stroke-width={1.4} />
          <polygon points="-8,4 7,4 9,-4 -6,-4" fill="#fde047" stroke="#a16207" stroke-width={1.4} />
          <polygon points="-6,-4 9,-4 6,-8 -9,-8" fill="#fef9c3" stroke="#a16207" stroke-width={1.2} />
        </g>
      )}
      {good === 'keju' && (
        <g>
          {/* Potongan keju Nusantara berlubang */}
          <polygon points="-11,8 11,8 11,-3 -11,-1" fill="#f59e0b" stroke="#92400e" stroke-width={1.6} />
          <polygon points="-11,-1 11,-3 1,-11" fill="#fde047" stroke="#92400e" stroke-width={1.5} />
          <circle cx={-3} cy={3} r={2.3} fill="#d97706" />
          <circle cx={5} cy={2} r={1.8} fill="#d97706" />
          <circle cx={1} cy={-4} r={1.6} fill="#eab308" />
        </g>
      )}
      {good === 'musang_kurung' && (
        <g>
          <rect x={-10} y={-9} width={20} height={18} rx={3} fill="#fef3c7" stroke="#78350f" stroke-width={1.8} />
          <circle cx={0} cy={1} r={5} fill="#78350f" />
          <line x1={-5} y1={-9} x2={-5} y2={9} stroke="#b45309" stroke-width={1.6} />
          <line x1={0} y1={-9} x2={0} y2={9} stroke="#b45309" stroke-width={1.6} />
          <line x1={5} y1={-9} x2={5} y2={9} stroke="#b45309" stroke-width={1.6} />
        </g>
      )}
    </g>
  );
}

/** Hewan ternak ekspresif dengan animasi langkah, balon pikiran lapar, & mode jual ternak. */
export function AnimalVector({ a, x, y, sellMode = false, onSell }: {
  a: Animal; x: number; y: number; sellMode?: boolean; onSell?: (e: MouseEvent) => void;
}): JSX.Element {
  const hungry = a.hunger < 55;
  const critical = a.hunger < 26;
  const flip = a.facing < 0 ? -1 : 1;
  const refund = Math.round(ANIMALS[a.kind].cost * 0.6);

  return (
    <g
      transform={`translate(${x.toFixed(1)},${y.toFixed(1)})`}
      pointer-events={sellMode ? 'auto' : 'none'}
      class={sellMode ? 'tk-tap' : undefined}
      onClick={sellMode ? onSell : undefined}
    >
      {sellMode && <circle cx={0} cy={0} r={28} fill="#facc15" fill-opacity={0.22} stroke="#eab308" stroke-width={2} stroke-dasharray="4 3" />}
      <ellipse cx={0} cy={13} rx={a.kind === 'sapi' ? 23 : 15} ry={6.2} fill="#14532d" opacity={0.22} />
      <g transform={`scale(${flip},1)`} class={a.eating ? 'tk-eat' : 'tk-bob'}>
        {a.kind === 'ayam' && (
          <g>
            {/* Kaki berayun */}
            <line x1={-3} y1={9} x2={-4} y2={14.5} stroke="#d97706" stroke-width={2} stroke-linecap="round" />
            <line x1={4} y1={9} x2={5} y2={14.5} stroke="#d97706" stroke-width={2} stroke-linecap="round" />
            {/* Badan ayam kampung krem hangat */}
            <ellipse cx={0} cy={2} rx={12.5} ry={9.5} fill="#fff7ed" stroke="#78350f" stroke-width={1.7} />
            <path d="M-6 2 Q-1 7 5 3" fill="none" stroke="#fed7aa" stroke-width={2.6} stroke-linecap="round" />
            <path d="M-12 0 Q-17 -8 -9 -6" fill="#fdba74" stroke="#78350f" stroke-width={1.4} />
            {/* Kepala & jengger */}
            <circle cx={9.5} cy={-5.5} r={6.2} fill="#fff7ed" stroke="#78350f" stroke-width={1.6} />
            <path d="M7 -11.5 Q9.5 -17 11.5 -11.5 Q14 -15.5 14 -10" fill="#dc2626" stroke="#7f1d1d" stroke-width={0.9} />
            <ellipse cx={12.5} cy={-1.5} rx={1.6} ry={2.4} fill="#dc2626" />
            <polygon points="14.5,-6 20,-4 14.5,-2" fill="#f59e0b" stroke="#92400e" stroke-width={0.9} />
            <circle cx={11.5} cy={-6.5} r={1.5} fill="#1f2937" />
            <circle cx={12} cy={-7} r={0.5} fill="#fff" />
          </g>
        )}
        {a.kind === 'bebek' && (
          <g>
            <line x1={-3} y1={10} x2={-4} y2={14.5} stroke="#ea580c" stroke-width={2} stroke-linecap="round" />
            <line x1={4} y1={10} x2={5} y2={14.5} stroke="#ea580c" stroke-width={2} stroke-linecap="round" />
            <ellipse cx={-1} cy={3} rx={14.5} ry={9.2} fill="#d6b286" stroke="#5c3d22" stroke-width={1.7} />
            <ellipse cx={-3} cy={4} rx={8.5} ry={5} fill="#b88b5a" opacity={0.8} />
            <path d="M8.5 0 Q10.5 -10 12.5 -11.5" fill="none" stroke="#d6b286" stroke-width={5.6} stroke-linecap="round" />
            <circle cx={12.5} cy={-10.5} r={5.8} fill="#15803d" stroke="#14532d" stroke-width={1.5} />
            <ellipse cx={19} cy={-9.5} rx={4.6} ry={2.2} fill="#f59e0b" stroke="#92400e" stroke-width={1} />
            <circle cx={14} cy={-11.5} r={1.4} fill="#fff" />
            <circle cx={14.4} cy={-11.5} r={0.8} fill="#111" />
          </g>
        )}
        {a.kind === 'sapi' && (
          <g>
            {/* Ekor */}
            <path d="M-18 -2 Q-24 2 -22 8" fill="none" stroke="#334155" stroke-width={1.8} stroke-linecap="round" />
            <circle cx={-22} cy={9} r={2} fill="#1e293b" />
            {/* Kaki */}
            <line x1={-12} y1={9} x2={-13} y2={17} stroke="#334155" stroke-width={3} stroke-linecap="round" />
            <line x1={-4} y1={9} x2={-4} y2={17} stroke="#334155" stroke-width={3} stroke-linecap="round" />
            <line x1={6} y1={9} x2={6} y2={17} stroke="#334155" stroke-width={3} stroke-linecap="round" />
            <line x1={12} y1={9} x2={13} y2={17} stroke="#334155" stroke-width={3} stroke-linecap="round" />
            {/* Badan belang */}
            <rect x={-18} y={-9.5} width={34} height={20.5} rx={9} fill="#f8fafc" stroke="#334155" stroke-width={1.8} />
            <ellipse cx={-6} cy={-2} rx={6.5} ry={4.8} fill="#1e293b" />
            <ellipse cx={7} cy={4} rx={5.2} ry={3.8} fill="#1e293b" />
            <ellipse cx={-1} cy={10} rx={5} ry={2.6} fill="#fda4af" />
            {/* Kepala & lonceng emas */}
            <circle cx={13} cy={2} r={2.4} fill="#facc15" stroke="#a16207" stroke-width={0.9} />
            <rect x={12} y={-13.5} width={14.5} height={13.5} rx={5} fill="#f8fafc" stroke="#334155" stroke-width={1.7} />
            <ellipse cx={22.5} cy={-4} rx={5.4} ry={3.8} fill="#fda4af" stroke="#be123c" stroke-width={1} />
            <circle cx={20.5} cy={-4} r={0.9} fill="#9f1239" />
            <circle cx={24.2} cy={-4} r={0.9} fill="#9f1239" />
            <path d="M14 -13.5 L11.5 -19 M22.5 -13.5 L25 -19" stroke="#e2e8f0" stroke-width={2.2} stroke-linecap="round" />
            <circle cx={18} cy={-9.2} r={1.5} fill="#0f172a" />
            <circle cx={18.5} cy={-9.7} r={0.5} fill="#fff" />
          </g>
        )}
      </g>

      {/* Balon pikiran lapar + bar lapar, atau label harga saat mode jual ternak */}
      {sellMode ? (
        <g transform="translate(0,-26)">
          <rect x={-26} y={-9} width={52} height={16} rx={8} fill="#b45309" stroke="#fef08a" stroke-width={1.3} />
          <text y={2} text-anchor="middle" font-size={8.5} font-weight={900} fill="#fff">💰 +{refund}</text>
        </g>
      ) : hungry && (
        <g transform="translate(0,-24)">
          <rect x={-14} y={-17} width={28} height={13} rx={6.5} fill="#fffbeb" stroke={critical ? '#dc2626' : '#d97706'} stroke-width={1.3} />
          <path d="M-2 -4 L0 -1 L3 -4" fill="#fffbeb" stroke={critical ? '#dc2626' : '#d97706'} stroke-width={1} />
          <path d="M-5 -8 Q-3 -13 -1 -9 Q1 -14 3 -8" fill="none" stroke="#16a34a" stroke-width={1.8} stroke-linecap="round" />
          <text x={7} y={-8} text-anchor="middle" font-size={8} font-weight={900} fill={critical ? '#dc2626' : '#b45309'}>!</text>
          <rect x={-14} y={1} width={28} height={5} rx={2.5} fill="#1e293b" stroke="#fff" stroke-width={0.7} />
          <rect x={-13} y={2} width={Math.max(2, (a.hunger / 100) * 26)} height={3} rx={1.5} fill={critical ? '#ef4444' : '#f59e0b'} />
        </g>
      )}
    </g>
  );
}

/** Hama Musang & Babi Hutan vektor kustom + kerangkeng bambu bertahap. */
export function PestVector({ p, x, y, onTap }: { p: Pest; x: number; y: number; onTap: (e: MouseEvent) => void }): JSX.Element {
  const flip = p.facing < 0 ? -1 : 1;
  const bars = p.caged ? 5 : p.tapsDone;

  return (
    <g transform={`translate(${x.toFixed(1)},${y.toFixed(1)})`} class="tk-tap" onClick={onTap}>
      <circle cx={0} cy={0} r={34} fill="transparent" />
      {!p.caged && <circle cx={0} cy={0} r={27} fill="#ef4444" opacity={0.26} class="tk-pulse" />}
      <ellipse cx={0} cy={16} rx={20} ry={7} fill="#14532d" opacity={0.28} />

      <g transform={`scale(${flip},1)`} class={p.caged ? '' : 'tk-bob'}>
        {p.kind === 'musang' ? (
          <g>
            {/* Debu kaki saat berlari */}
            {!p.caged && <circle cx={-19} cy={12} r={4} fill="#fef3c7" opacity={0.65} />}
            {/* Ekor panjang belang cokelat-hitam */}
            <path d="M-12 2 Q-25 -3 -22 -12" fill="none" stroke="#451a03" stroke-width={5.5} stroke-linecap="round" />
            <path d="M-16 0 Q-23 -4 -22 -9" fill="none" stroke="#d97706" stroke-width={2.6} stroke-dasharray="3 3" stroke-linecap="round" />
            {/* Badan musang */}
            <ellipse cx={-1} cy={3} rx={14} ry={8.5} fill="#78350f" stroke="#291002" stroke-width={1.6} />
            <ellipse cx={1} cy={5} rx={8} ry={4.5} fill="#b45309" opacity={0.7} />
            {/* Kepala runcing & topeng mata */}
            <ellipse cx={13} cy={-2} rx={8.5} ry={6.5} fill="#92400e" stroke="#291002" stroke-width={1.5} />
            <polygon points="8,-7 11,-14 14,-7" fill="#451a03" />
            <polygon points="14,-7 18,-13 19,-6" fill="#451a03" />
            <ellipse cx={15} cy={-3} rx={4.5} ry={2.4} fill="#1f2937" />
            <circle cx={15.8} cy={-3.3} r={1.3} fill="#fef08a" />
            <circle cx={21.5} cy={-1} r={1.7} fill="#111" />
          </g>
        ) : (
          <g>
            {/* Babi Hutan garang bertaring putih */}
            {!p.caged && <circle cx={-21} cy={13} r={4.8} fill="#fef3c7" opacity={0.68} />}
            <line x1={-11} y1={9} x2={-12} y2={16} stroke="#1f2937" stroke-width={3.2} stroke-linecap="round" />
            <line x1={8} y1={9} x2={9} y2={16} stroke="#1f2937" stroke-width={3.2} stroke-linecap="round" />
            <ellipse cx={-1} cy={2} rx={17} ry={11.5} fill="#44403c" stroke="#1c1917" stroke-width={1.8} />
            {/* Surai punggung */}
            <path d="M-12 -8 L-7 -13 L-2 -9 L3 -14 L8 -9" fill="#1c1917" />
            {/* Kepala & taring melengkung */}
            <ellipse cx={14} cy={1} rx={9} ry={8} fill="#57534e" stroke="#1c1917" stroke-width={1.6} />
            <ellipse cx={22} cy={3} rx={3.6} ry={4.2} fill="#fca5a5" stroke="#7f1d1d" stroke-width={1} />
            <path d="M18 5 Q23 0 21 -4" fill="none" stroke="#fffbeb" stroke-width={2.6} stroke-linecap="round" />
            <circle cx={15} cy={-2} r={1.6} fill="#ef4444" />
          </g>
        )}
      </g>

      {/* Kerangkeng bambu bertali */}
      {bars > 0 && (
        <g pointer-events="none">
          <rect x={-23} y={-19} width={46} height={36} rx={4} fill="#fef3c7" fill-opacity={p.caged ? 0.25 : 0.12} stroke="#92400e" stroke-width={3} />
          <line x1={-23} y1={-1} x2={23} y2={-1} stroke="#b45309" stroke-width={2.2} />
          {Array.from({ length: Math.min(5, bars) }, (_, i) => (
            <line key={i} x1={-16 + i * 8} y1={-19} x2={-16 + i * 8} y2={17} stroke="#d97706" stroke-width={2.6} />
          ))}
        </g>
      )}

      <rect x={-35} y={-35} width={70} height={15} rx={7.5} fill={p.caged ? '#16a34a' : '#dc2626'} stroke="#fff" stroke-width={1.1} />
      <text y={-24.5} text-anchor="middle" font-size={8.6} font-weight={900} fill="#fff">
        {p.caged ? 'TAP SIMPAN!' : `TAP ${p.tapsDone}/${p.tapsNeeded}`}
      </text>
    </g>
  );
}

/** Hewan pembantu vektor kustom: Kucing Oren belang & Anjing Penjaga berkalung merah. */
export function HelperVector({ h, x, y }: { h: HelperPet; x: number; y: number }): JSX.Element {
  const flip = h.facing < 0 ? -1 : 1;
  return (
    <g transform={`translate(${x.toFixed(1)},${y.toFixed(1)})`} pointer-events="none">
      <ellipse cx={0} cy={11} rx={13} ry={4.8} fill="#14532d" opacity={0.24} />
      <g transform={`scale(${flip},1)`} class="tk-bob">
        {h.kind === 'kucing' ? (
          <g>
            {/* Ekor oren melengkung */}
            <path d="M-10 2 Q-18 -5 -13 -12" fill="none" stroke="#f97316" stroke-width={3.6} stroke-linecap="round" />
            <ellipse cx={-1} cy={3} rx={10.5} ry={7} fill="#fb923c" stroke="#9a3412" stroke-width={1.5} />
            <path d="M-4 -2 V5 M1 -3 V5" stroke="#c2410c" stroke-width={1.8} />
            <circle cx={9} cy={-3.5} r={6} fill="#fb923c" stroke="#9a3412" stroke-width={1.5} />
            <polygon points="5,-8 7,-14 10,-9" fill="#f97316" stroke="#9a3412" stroke-width={1.1} />
            <polygon points="10,-9 13,-14 14,-8" fill="#f97316" stroke="#9a3412" stroke-width={1.1} />
            <circle cx={11} cy={-4} r={1.3} fill="#1f2937" />
            <circle cx={14.5} cy={-2} r={1} fill="#fb7185" />
          </g>
        ) : (
          <g>
            {/* Anjing Penjaga Kampung berkalung merah */}
            <path d="M-12 1 Q-19 -6 -16 -10" fill="none" stroke="#b45309" stroke-width={3.6} stroke-linecap="round" />
            <ellipse cx={-1} cy={3} rx={12.5} ry={8} fill="#d97706" stroke="#78350f" stroke-width={1.6} />
            {/* Kalung merah */}
            <line x1={6} y1={-3} x2={9} y2={5} stroke="#dc2626" stroke-width={3.2} stroke-linecap="round" />
            <circle cx={11} cy={-4} r={6.5} fill="#d97706" stroke="#78350f" stroke-width={1.6} />
            <ellipse cx={7} cy={-4} rx={2.5} ry={4.6} fill="#78350f" />
            <ellipse cx={16.5} cy={-2.5} rx={3.5} ry={2.5} fill="#fef3c7" stroke="#78350f" stroke-width={1} />
            <circle cx={19.5} cy={-3.2} r={1.4} fill="#111" />
            <circle cx={13} cy={-5.5} r={1.3} fill="#111" />
          </g>
        )}
      </g>
    </g>
  );
}

/** Sumur air berevolusi (Lv 1–4) dengan animasi ember kerekan saat diisi ulang. */
export function WellVector({ water, maxWater, cost, level, wellAnim, onClick }: {
  water: number; maxWater: number; cost: number; level: number; wellAnim: number; onClick: () => void;
}): JSX.Element {
  const pct = Math.max(0, Math.min(1, water / maxWater));
  const dip = wellAnim > 0 ? Math.sin((wellAnim / 0.9) * Math.PI) * 14 : 0;
  return (
    <g transform="translate(400,62)" class={`tk-tap ${water < 1 ? 'tk-pulse' : ''}`} onClick={onClick}>
      <ellipse cx={0} cy={36} rx={42} ry={13} fill="#14532d" opacity={0.25} />
      {/* Menara tandon air otomatis saat Sumur Lv 4 */}
      {level >= 4 && (
        <g transform="translate(48,-6)">
          <line x1={-8} y1={34} x2={-5} y2={0} stroke="#475569" stroke-width={2.4} />
          <line x1={8} y1={34} x2={5} y2={0} stroke="#475569" stroke-width={2.4} />
          <rect x={-11} y={-18} width={22} height={20} rx={4} fill="#0284c7" stroke="#0c4a6e" stroke-width={1.6} />
          <ellipse cx={0} cy={-18} rx={11} ry={3.5} fill="#38bdf8" />
          <text y={-5} text-anchor="middle" font-size={7} font-weight={900} fill="#fff">AUTO</text>
        </g>
      )}
      {/* Tiang kayu & palang kerekan */}
      <rect x={-28} y={-22} width={5.5} height={44} fill="#78350f" />
      <rect x={22.5} y={-22} width={5.5} height={44} fill="#78350f" />
      <line x1={-26} y1={-11} x2={26} y2={-11} stroke="#92400e" stroke-width={3} />
      {/* Tali & ember bergerak turun-naik saat diisi */}
      <line x1={0} y1={-11} x2={0} y2={2 + dip} stroke="#fde68a" stroke-width={1.6} />
      <rect x={-5.5} y={1 + dip} width={11} height={9} rx={2} fill="#0284c7" stroke="#0c4a6e" stroke-width={1.2} />
      {/* Atap genteng sumur */}
      <polygon points="-37,-18 0,-44 37,-18" fill={level >= 3 ? '#b91c1c' : '#b45309'} stroke="#78350f" stroke-width={2.2} />
      <polygon points="-30,-18 0,-37 30,-18" fill={level >= 3 ? '#dc2626' : '#d97706'} />
      {/* Dinding batu sumur */}
      <rect x={-26} y={9} width={52} height={24} rx={7} fill="#cbd5e1" stroke="#475569" stroke-width={2.2} />
      <line x1={-25} y1={21} x2={25} y2={21} stroke="#94a3b8" stroke-width={1.2} />
      <ellipse cx={0} cy={11} rx={24} ry={7.5} fill="#0284c7" stroke="#475569" stroke-width={1.6} />
      {/* Bar air & label biaya */}
      <rect x={-32} y={36} width={64} height={9.5} rx={4.5} fill="#0f172a" stroke="#fff" stroke-width={1} />
      <rect x={-30} y={38} width={Math.max(0, pct * 60)} height={5.5} rx={2.5} fill={pct < 0.25 ? '#ef4444' : '#38bdf8'} />
      <rect x={-38} y={-52} width={76} height={16} rx={8} fill={water < 1 ? '#dc2626' : '#0369a1'} stroke="#fff" stroke-width={1.1} />
      <text y={-41} text-anchor="middle" font-size={8.8} font-weight={900} fill="#fff">
        🪣 {Math.floor(water)}/{maxWater} · Rp {cost}
      </text>
    </g>
  );
}

/** 6 Pabrik pengolahan dengan arsitektur khas + rantai resep jelas + tombol upgrade Lv 1→3. */
export function FactoryVector({ id, proc, hasInput, canAfford, coins, onClick, onUpgrade }: {
  id: ProcessorId;
  proc: ProcessorState;
  hasInput: boolean;
  canAfford: boolean;
  coins: number;
  onClick: () => void;
  onUpgrade?: () => void;
}): JSX.Element {
  const def = PROCESSORS[id];
  const cx = def.side === 'left' ? 64 : 736;
  const cy = 158 + def.slot * 102;
  const busy = proc.queue > 0 || proc.batch > 0;
  const pct = busy ? Math.min(1, proc.progress / proc.duration) : 0;
  const nextLv = proc.level + 1;
  const upCost = proc.level < 3 ? factoryUpgradeCost(id, nextLv) : 0;
  const canUpgrade = proc.built && proc.level < 3 && coins >= upCost;

  return (
    <g transform={`translate(${cx},${cy})`} class={`tk-tap ${proc.outputReady > 0 ? 'tk-pulse' : ''}`} onClick={onClick}>
      {!proc.built ? (
        <g opacity={canAfford ? 1 : 0.72}>
          <rect x={-55} y={-36} width={110} height={74} rx={12} fill="#fffbeb" fill-opacity={0.92} stroke={canAfford ? '#15803d' : '#64748b'} stroke-width={2.5} stroke-dasharray="6 4" />
          <g transform="translate(-17,-15)"><GoodVector good={def.input} scale={0.72} /></g>
          <text x={0} y={-11} text-anchor="middle" font-size={11} font-weight={900} fill="#475569">→</text>
          <g transform="translate(17,-15)"><GoodVector good={def.output} scale={0.82} /></g>
          <text y={9} text-anchor="middle" font-size={9.8} font-weight={900} fill="#1e293b">{def.shortName}</text>
          <rect x={-40} y={14} width={80} height={17} rx={8.5} fill={canAfford ? '#16a34a' : '#64748b'} />
          <text y={25.5} text-anchor="middle" font-size={9} font-weight={900} fill="#fff">Bangun {def.cost}</text>
        </g>
      ) : (
        <g>
          <ellipse cx={0} cy={33} rx={48} ry={11} fill="#14532d" opacity={0.26} />
          {/* Cerobong asap aktif */}
          <rect x={23} y={-40} width={11} height={24} rx={2} fill="#475569" stroke="#1e293b" stroke-width={1.2} />
          {busy && (
            <g class="tk-smoke">
              <circle cx={28} cy={-47} r={6} fill="#fff" opacity={0.85} />
              <circle cx={35} cy={-56} r={8.5} fill="#fff" opacity={0.55} />
            </g>
          )}
          {/* Badan pabrik dengan cahaya hijau halus saat bahan tersedia */}
          <rect
            x={-47}
            y={-18}
            width={94}
            height={49}
            rx={8}
            fill="#fffbeb"
            stroke={hasInput && !busy ? '#16a34a' : '#78350f'}
            stroke-width={hasInput && !busy ? 2.8 : 2.2}
          />
          {id === 'martabak_house' ? (
            <g>
              <polygon points="-51,-15 51,-15 44,-36 -44,-36" fill="#ea580c" stroke="#7c2d12" stroke-width={2} />
              {[-32, -16, 0, 16, 32].map((sx) => (
                <rect key={sx} x={sx - 5} y={-35} width={10} height={20} fill="#fef3c7" opacity={0.45} />
              ))}
              <ellipse cx={-20} cy={12} rx={12} ry={5} fill="#334155" stroke="#0f172a" stroke-width={1.3} />
            </g>
          ) : id === 'pabrik_keju' ? (
            <g>
              <path d="M-48 -16 Q0 -48 48 -16 Z" fill="#b45309" stroke="#451a03" stroke-width={2} />
              <circle cx={-26} cy={4} r={9} fill="#facc15" stroke="#854d0e" stroke-width={1.6} class={busy ? 'tk-spin' : ''} />
              <circle cx={-26} cy={4} r={3} fill="#78350f" />
            </g>
          ) : id === 'pengasin' ? (
            <g>
              <polygon points="-52,-16 0,-40 52,-16" fill="#0284c7" stroke="#0c4a6e" stroke-width={2} />
              <ellipse cx={-24} cy={12} rx={10} ry={11} fill="#c2410c" stroke="#7c2d12" stroke-width={1.5} />
              <ellipse cx={-24} cy={2} rx={7} ry={2.5} fill="#7c2d12" />
            </g>
          ) : id === 'toko_bolu' ? (
            // Dapur Kue Bolu: tenda hijau-krem & etalase kaca
            <g>
              <polygon points="-51,-15 51,-15 45,-37 -45,-37" fill="#16a34a" stroke="#14532d" stroke-width={2} />
              {[-30, -10, 10, 30].map((sx) => (
                <rect key={sx} x={sx - 5} y={-36} width={10} height={21} fill="#dcfce7" opacity={0.5} />
              ))}
              <rect x={-38} y={-4} width={28} height={22} rx={4} fill="#dcfce7" stroke="#15803d" stroke-width={1.4} />
              <circle cx={-24} cy={6} r={5} fill="#facc15" />
            </g>
          ) : (
            <polygon points="-52,-16 0,-40 52,-16" fill={def.accent} stroke="#431407" stroke-width={2} />
          )}

          {/* Bintang level pabrik di sudut kiri atas */}
          <text x={-42} y={-23} font-size={9} font-weight={900} fill="#fef08a" stroke="#451a03" stroke-width={2} paint-order="stroke">
            {'★'.repeat(proc.level)}
          </text>

          {/* Tombol Upgrade in-level (Lv 1 → Lv 2 → Lv 3) */}
          {proc.level < 3 && onUpgrade && (
            <g
              transform="translate(30,-28)"
              class="tk-tap"
              onClick={(e) => { e.stopPropagation(); onUpgrade(); }}
            >
              <rect
                x={-22}
                y={-9}
                width={44}
                height={16}
                rx={8}
                fill={canUpgrade ? '#eab308' : '#475569'}
                stroke="#fff"
                stroke-width={1.1}
              />
              <text y={2.5} text-anchor="middle" font-size={7.8} font-weight={900} fill={canUpgrade ? '#422006' : '#e2e8f0'}>
                ⬆{upCost}
              </text>
            </g>
          )}

          {/* Ikon vektor produk di tengah fasad */}
          <g transform="translate(10,5)"><GoodVector good={def.output} scale={1.06} /></g>

          {/* Label resep input → output */}
          <rect x={-48} y={-52} width={96} height={16} rx={8} fill="#1e293b" stroke="#fff" stroke-width={1} />
          <text y={-41} text-anchor="middle" font-size={8.4} font-weight={800} fill="#fef08a">
            {GOODS[def.input].icon}→{GOODS[def.output].icon} {def.shortName}
          </text>

          {/* Progress bar / status */}
          {busy ? (
            <g transform="translate(0,23)">
              <rect x={-40} y={-4} width={80} height={9} rx={4.5} fill="#1e293b" />
              <rect x={-38} y={-2.5} width={Math.max(4, pct * 76)} height={6} rx={3} fill="#38bdf8" />
              <text y={14} text-anchor="middle" font-size={8.4} font-weight={900} fill="#fff">
                Olah {proc.batch}× · Antre {proc.queue}
              </text>
            </g>
          ) : proc.outputReady > 0 ? (
            <g transform="translate(0,25)">
              <rect x={-40} y={-7} width={80} height={16} rx={8} fill="#16a34a" stroke="#fff" stroke-width={1} />
              <text y={4} text-anchor="middle" font-size={9} font-weight={900} fill="#fff">Ambil ({proc.outputReady})</text>
            </g>
          ) : (
            <g transform="translate(0,25)">
              <rect x={-40} y={-7} width={80} height={16} rx={8} fill={hasInput ? '#0284c7' : '#64748b'} />
              <text y={4} text-anchor="middle" font-size={8.4} font-weight={800} fill="#fff">
                {hasInput ? `Olah ${proc.level > 1 ? `(${proc.level}×)` : ''} ${GOODS[def.input].icon}` : `Butuh ${GOODS[def.input].icon}`}
              </text>
            </g>
          )}
        </g>
      )}
    </g>
  );
}

/** Lumbung Gudang berevolusi (Lv 1–4) dengan pintu silang X, silo, dan karung hasil panen. */
export function BarnVector({ used, cap, level, items, onClick }: {
  used: number; cap: number; level: number; items: [GoodId, number][]; onClick: () => void;
}): JSX.Element {
  const pct = Math.min(1, used / Math.max(1, cap));
  return (
    <g transform="translate(360,444)" class="tk-tap" onClick={onClick}>
      <ellipse cx={0} cy={27} rx={82} ry={10} fill="#451a03" opacity={0.25} />
      {/* Silo mini muncul saat Gudang Lv 3+ */}
      {level >= 3 && (
        <g transform="translate(82,-12)">
          <rect x={-14} y={-22} width={28} height={54} rx={4} fill="#e2e8f0" stroke="#64748b" stroke-width={1.8} />
          <path d="M-15 -20 Q0 -38 15 -20 Z" fill="#b45309" stroke="#78350f" stroke-width={1.6} />
        </g>
      )}
      {/* Tumpukan karung saat Lv 2+ */}
      {level >= 2 && (
        <g transform="translate(-82,12)">
          <ellipse cx={0} cy={8} rx={12} ry={7} fill="#d6b286" stroke="#78350f" stroke-width={1.4} />
          <ellipse cx={7} cy={11} rx={10} ry={6} fill="#e5c89f" stroke="#78350f" stroke-width={1.4} />
        </g>
      )}
      {/* Badan lumbung merah-kayu */}
      <rect x={-72} y={-26} width={144} height={50} rx={8} fill="#b91c1c" stroke="#7f1d1d" stroke-width={2.4} />
      <polygon points="-80,-24 0,-50 80,-24" fill="#991b1b" stroke="#450a0a" stroke-width={2.2} />
      {/* Pintu kayu silang X */}
      <rect x={-64} y={-10} width={30} height={33} rx={3} fill="#78350f" stroke="#fef3c7" stroke-width={1.6} />
      <line x1={-63} y1={-9} x2={-35} y2={22} stroke="#fef3c7" stroke-width={1.4} opacity={0.5} />
      <line x1={-35} y1={-9} x2={-63} y2={22} stroke="#fef3c7" stroke-width={1.4} opacity={0.5} />
      {/* Etalase isi lumbung */}
      <rect x={-28} y={-12} width={92} height={32} rx={6} fill="#fffbeb" stroke="#78350f" stroke-width={1.6} />
      <text x={18} y={-16} text-anchor="middle" font-size={9} font-weight={900} fill="#fef08a">
        LUMBUNG Lv{level} ({used}/{cap})
      </text>
      {items.length === 0 ? (
        <text x={18} y={8} text-anchor="middle" font-size={10} font-weight={800} fill="#94a3b8">Kosong</text>
      ) : (
        items.slice(0, 3).map(([gid, qty], i) => (
          <g key={gid} transform={`translate(${-12 + i * 30},3)`}>
            <GoodVector good={gid} scale={0.72} />
            <text x={10} y={7} font-size={8.5} font-weight={900} fill="#1e293b">×{qty}</text>
          </g>
        ))
      )}
      {/* Bar penuh lumbung */}
      <rect x={-64} y={24} width={128} height={5} rx={2.5} fill="#1e293b" />
      <rect x={-64} y={24} width={pct * 128} height={5} rx={2.5} fill={pct >= 0.9 ? '#ef4444' : '#22c55e'} />
    </g>
  );
}

/** 4 Wujud Kendaraan Pasar sesuai level upgrade (Gerobak → Pick-up L300 → Truk Engkel → Truk Box). */
export function VehicleVector({ level, status, cargoValue, whUsed, x, onClick }: {
  level: number; status: 'idle' | 'going' | 'returning'; cargoValue: number; whUsed: number; x: number; onClick: () => void;
}): JSX.Element {
  const moving = status !== 'idle';
  const labels = ['Gerobak', 'L300', 'Engkel', 'Truk Box'];
  const label = labels[level - 1] ?? 'Gerobak';

  return (
    <g transform={`translate(${x.toFixed(1)},446)`} class="tk-tap" onClick={onClick}>
      <ellipse cx={0} cy={22} rx={48} ry={8} fill="#451a03" opacity={0.25} />
      {/* Kepulan asap knalpot saat melaju */}
      {moving && level >= 2 && (
        <g class="tk-smoke" transform="translate(-52,12)">
          <circle cx={0} cy={0} r={5} fill="#e2e8f0" opacity={0.75} />
          <circle cx={-9} cy={-4} r={7} fill="#cbd5e1" opacity={0.5} />
        </g>
      )}

      {level === 1 ? (
        /* Lv 1: Gerobak Kayu Dorong bertenda biru */
        <g>
          <rect x={-38} y={-8} width={58} height={22} rx={3} fill="#92400e" stroke="#451a03" stroke-width={2} />
          <path d="M-40 -8 Q-9 -28 22 -8 Z" fill="#0284c7" stroke="#0c4a6e" stroke-width={1.8} />
          <line x1={20} y1={-2} x2={38} y2={-6} stroke="#78350f" stroke-width={3.2} stroke-linecap="round" />
          <circle cx={-18} cy={16} r={9} fill="#78350f" stroke="#fef3c7" stroke-width={2} />
          <circle cx={10} cy={16} r={9} fill="#78350f" stroke="#fef3c7" stroke-width={2} />
        </g>
      ) : level === 2 ? (
        /* Lv 2: Pick-up L300 klasik biru-hitam bermuatan peti */
        <g>
          <rect x={-46} y={-6} width={54} height={20} rx={3} fill="#1e3a5f" stroke="#0f172a" stroke-width={2} />
          <rect x={-40} y={-16} width={20} height={11} rx={2} fill="#d97706" stroke="#78350f" stroke-width={1.3} />
          <rect x={-18} y={-14} width={18} height={9} rx={2} fill="#f59e0b" stroke="#78350f" stroke-width={1.3} />
          <path d="M8 -16 L31 -16 L40 -2 L40 14 L8 14 Z" fill="#1e3a5f" stroke="#0f172a" stroke-width={2} />
          <polygon points="13,-12 28,-12 35,-2 13,-2" fill="#bae6fd" />
          <circle cx={-26} cy={15} r={8.5} fill="#1e293b" stroke="#cbd5e1" stroke-width={2} />
          <circle cx={24} cy={15} r={8.5} fill="#1e293b" stroke="#cbd5e1" stroke-width={2} />
        </g>
      ) : level === 3 ? (
        /* Lv 3: Truk Engkel kuning-hijau khas pasar desa */
        <g>
          <rect x={-48} y={-18} width={56} height={32} rx={4} fill="#15803d" stroke="#14532d" stroke-width={2} />
          <line x1={-46} y1={-8} x2={6} y2={-8} stroke="#fde047" stroke-width={2} />
          <path d="M8 -16 L34 -16 L44 -1 L44 14 L8 14 Z" fill="#facc15" stroke="#854d0e" stroke-width={2} />
          <polygon points="14,-11 31,-11 38,-1 14,-1" fill="#bae6fd" />
          <circle cx={-28} cy={15} r={9} fill="#1e293b" stroke="#fde047" stroke-width={2} />
          <circle cx={25} cy={15} r={9} fill="#1e293b" stroke="#fde047" stroke-width={2} />
        </g>
      ) : (
        /* Lv 4: Truk Box Nusantara putih-emas mengkilap */
        <g>
          <rect x={-52} y={-22} width={60} height={36} rx={5} fill="#f8fafc" stroke="#ca8a04" stroke-width={2.2} />
          <rect x={-48} y={-14} width={52} height={8} rx={2} fill="#eab308" />
          <path d="M8 -17 L35 -17 L46 -1 L46 14 L8 14 Z" fill="#0284c7" stroke="#0c4a6e" stroke-width={2} />
          <polygon points="14,-12 32,-12 39,-1 14,-1" fill="#e0f2fe" />
          <circle cx={-30} cy={15} r={9} fill="#1e293b" stroke="#facc15" stroke-width={2.2} />
          <circle cx={26} cy={15} r={9} fill="#1e293b" stroke="#facc15" stroke-width={2.2} />
        </g>
      )}

      {/* Papan status jual */}
      <rect x={-50} y={-40} width={96} height={17} rx={8.5} fill={status === 'idle' && whUsed > 0 ? '#16a34a' : '#334155'} stroke="#fff" stroke-width={1.1} />
      <text x={-2} y={-28.5} text-anchor="middle" font-size={8.8} font-weight={900} fill="#fff">
        {status === 'idle' ? `🚚 ${label} · Jual` : `💰 +${cargoValue}`}
      </text>
    </g>
  );
}

/** Ikon produk vektor mandiri untuk Modal Pasar & Panduan Rantai Produksi. */
export function GoodIconSvg({ good, size = 28 }: { good: GoodId; size?: number }): JSX.Element {
  return (
    <svg viewBox="-16 -16 32 32" width={size} height={size} class="tk-vec-ico" aria-hidden="true">
      <GoodVector good={good} scale={1} />
    </svg>
  );
}

/** Ikon hewan vektor mandiri untuk tombol beli & Panduan Rantai Produksi. */
export function AnimalIconSvg({ kind, size = 34 }: { kind: AnimalKind; size?: number }): JSX.Element {
  const dummy: Animal = {
    id: 0, kind, x: 0, y: 0, vx: 0, vy: 0, hunger: 100, produceTimer: 5, eating: false, facing: 1, targetGrassId: null,
  };
  return (
    <svg viewBox="-26 -24 56 44" width={size} height={Math.round(size * 0.8)} class="tk-vec-ico" aria-hidden="true">
      <AnimalVector a={dummy} x={0} y={2} />
    </svg>
  );
}

/** Pratinjau sprite vektor di Toko Upgrade agar tampil 100% konsisten dengan arena. */
export function UpgradePreviewSvg({ id, level }: { id: UpgradeId; level: number }): JSX.Element {
  const lv = Math.max(1, level);
  return (
    <svg viewBox="-56 -44 112 84" width={68} height={52} class="tk-up-preview" aria-hidden="true">
      {id === 'sumur' && (
        <g transform="scale(0.8) translate(-400,-56)">
          <WellVector water={10} maxWater={10} cost={14} level={lv} wellAnim={0} onClick={() => {}} />
        </g>
      )}
      {id === 'gudang' && (
        <g transform="scale(0.56) translate(-360,-440)">
          <BarnVector used={5} cap={16} level={lv} items={[['telur', 3], ['keju', 2]]} onClick={() => {}} />
        </g>
      )}
      {id === 'kendaraan' && (
        <g transform="scale(0.84) translate(0,-442)">
          <VehicleVector level={lv} status="idle" cargoValue={0} whUsed={4} x={0} onClick={() => {}} />
        </g>
      )}
      {id === 'kucing' && (
        <HelperVector
          h={{ id: 0, kind: 'kucing', x: 0, y: 0, vx: 0, vy: 0, facing: 1, cooldown: 0 }}
          x={0}
          y={4}
        />
      )}
      {id === 'anjing' && (
        <HelperVector
          h={{ id: 0, kind: 'anjing', x: 0, y: 0, vx: 0, vy: 0, facing: 1, cooldown: 0 }}
          x={0}
          y={4}
        />
      )}
      {id === 'pabrik' && (
        <g>
          <polygon points="-36,-10 0,-30 36,-10" fill="#b45309" stroke="#451a03" stroke-width={2} />
          <rect x={-32} y={-10} width={64} height={36} rx={6} fill="#fffbeb" stroke="#78350f" stroke-width={2} />
          <circle cx={-12} cy={8} r={10} fill="#facc15" stroke="#854d0e" stroke-width={2} class="tk-spin" />
          <circle cx={-12} cy={8} r={3.5} fill="#78350f" />
          <g transform="translate(15,8)"><GoodVector good="keju" scale={0.95} /></g>
        </g>
      )}
    </svg>
  );
}
