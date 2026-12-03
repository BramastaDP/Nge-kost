import type { CustomerKind } from '../engine/types';

const SKIN = ['#f2c9a0', '#e3b184', '#c98d5b', '#9a6a43'];
const HAIR = ['#2b1d14', '#4a3222', '#6b4423', '#3a4a63', '#8b3a22'];
const SHIRT: Record<CustomerKind, string[]> = {
  pelajar: ['#ffffff', '#f1f5f9', '#e8eef6'],
  mahasiswa: ['#4f9d69', '#7b8fa8', '#c0566b', '#4a86c5'],
  gamer: ['#e04848', '#5b6bd6', '#2f3a52', '#e08a2e'],
  bocil: ['#3f7fd0', '#f08a5d', '#45b39d', '#9b7fc4'],
};
const hash = (s: string): number => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); };

export interface Look { skin: string; hair: string; shirt: string; sleeve: string; headset: boolean; cap: boolean; hood: boolean; long: boolean }

export function lookOf(id: string, kind: CustomerKind): Look {
  const h = hash(id);
  const shirts = SHIRT[kind];
  const shirt = shirts[(h >> 5) % shirts.length]!;
  return {
    skin: SKIN[h % 4]!, hair: HAIR[(h >> 3) % 5]!, shirt, sleeve: kind === 'pelajar' ? '#ffffff' : shirt,
    headset: kind === 'gamer' || (kind === 'bocil' && (h >> 7) % 2 === 0) || (kind === 'mahasiswa' && (h >> 7) % 3 === 0),
    cap: kind === 'bocil' && (h >> 9) % 3 === 0, hood: kind === 'mahasiswa', long: (kind === 'pelajar' || kind === 'mahasiswa') && (h >> 11) % 2 === 0,
  };
}

/**
 * Orang duduk dilihat dari belakang-kanan: kepala, punggung, dan kedua lengan menjulur ke papan ketik
 * (ke kiri). Digambar di atas kursi sprite, tepi bawah menyatu dengan dudukan.
 */
export function Gamer({ look, mad, at }: { look: Look; mad?: boolean; at?: { x: number; y: number; width: number; height: number } }) {
  const ink = '#1e293b';
  return (
    <svg viewBox="0 0 70 78" class={`gamer${mad ? ' mad' : ''}`} aria-hidden="true" {...at}>
      {/* lengan kiri (jauh) menuju papan ketik */}
      <g class="arm a1">
        <path d="M22 40 C12 40 6 38 -2 34" fill="none" stroke={ink} stroke-width={9} stroke-linecap="round" />
        <path d="M22 40 C12 40 6 38 -2 34" fill="none" stroke={look.sleeve} stroke-width={6.4} stroke-linecap="round" />
        <circle cx={-3} cy={33.5} r={3.2} fill={look.skin} stroke={ink} stroke-width={1.4} />
      </g>
      <g class="body">
        {/* punggung */}
        <path d="M14 78 C12 52 18 38 36 38 C54 38 60 52 58 78 Z" fill={look.shirt} stroke={ink} stroke-width={2} stroke-linejoin="round" />
        {look.hood && <path d="M22 40 Q36 31 50 40 Q36 48 22 40z" fill={look.shirt} stroke={ink} stroke-width={1.6} />}
        <path d="M30 56 Q36 62 42 56" fill="none" stroke={ink} stroke-width={1.3} opacity={0.3} />
      </g>
      {/* lengan kanan (dekat) */}
      <g class="arm a2">
        <path d="M54 42 C46 50 28 50 12 44" fill="none" stroke={ink} stroke-width={9.5} stroke-linecap="round" />
        <path d="M54 42 C46 50 28 50 12 44" fill="none" stroke={look.sleeve} stroke-width={6.8} stroke-linecap="round" />
        <circle cx={10.5} cy={43.4} r={3.4} fill={look.skin} stroke={ink} stroke-width={1.4} />
      </g>
      <g class="head">
        <rect x={31} y={30} width={10} height={10} rx={3.5} fill={look.skin} stroke={ink} stroke-width={1.6} />
        <circle cx={22.5} cy={22} r={3.4} fill={look.skin} stroke={ink} stroke-width={1.5} />
        <circle cx={49.5} cy={22} r={3.4} fill={look.skin} stroke={ink} stroke-width={1.5} />
        <circle cx={36} cy={20} r={14.5} fill={look.skin} stroke={ink} stroke-width={1.9} />
        <path d={look.long ? 'M21 20 C19.5 4 52.5 4 51 20 C52.5 34 46 38 41 34 C38 32 34 32 31 34 C26 38 19.5 34 21 20z' : 'M21.5 19 C21 4 51 4 50.5 19 C50.5 27 44 31 36 31 C28 31 21.5 27 21.5 19z'} fill={look.hair} stroke={ink} stroke-width={1.7} stroke-linejoin="round" />
        {look.cap && <><path d="M21.5 16 C22 4 50 4 50.5 16z" fill="#ef4444" stroke={ink} stroke-width={1.7} /><path d="M29 16 L43 16 L48 22 L24 22z" fill="#dc2626" stroke={ink} stroke-width={1.3} /></>}
        {look.headset && <><path d="M20.5 21 C19.5 1 52.5 1 51.5 21" fill="none" stroke={ink} stroke-width={2.8} stroke-linecap="round" /><rect x={17} y={16} width={6.4} height={12} rx={3.2} fill="#ef4444" stroke={ink} stroke-width={1.6} /><rect x={48.6} y={16} width={6.4} height={12} rx={3.2} fill="#ef4444" stroke={ink} stroke-width={1.6} /></>}
      </g>
    </svg>
  );
}
