import type { CustomerKind } from '../engine/types';

const SKIN = ['#f2c9a0', '#e3b184', '#c98d5b', '#8d5a36'];
const HAIR = ['#2b1d14', '#3b2a1f', '#5a3a22', '#1e293b', '#7a2e1b'];
const SHIRT: Record<CustomerKind, string[]> = {
  pelajar: ['#ffffff', '#f1f5f9', '#e2e8f0'],
  mahasiswa: ['#3f7d4e', '#64748b', '#7c2d3a', '#2f5d8a'],
  gamer: ['#1f2937', '#b91c1c', '#111827', '#4338ca'],
  bocil: ['#1d3557', '#e76f51', '#2a9d8f', '#6d597a'],
};
const hash = (s: string): number => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); };

export interface Look { skin: string; hair: string; shirt: string; headset: boolean; cap: boolean; hood: boolean; long: boolean }

export function lookOf(id: string, kind: CustomerKind): Look {
  const h = hash(id);
  const shirts = SHIRT[kind];
  return {
    skin: SKIN[h % 4]!, hair: HAIR[(h >> 3) % 5]!, shirt: shirts[(h >> 5) % shirts.length]!,
    headset: kind === 'gamer' || (kind === 'bocil' && (h >> 7) % 2 === 0) || (kind === 'mahasiswa' && (h >> 7) % 3 === 0),
    cap: kind === 'bocil' && (h >> 9) % 3 === 0, hood: kind === 'mahasiswa', long: (kind === 'pelajar' || kind === 'mahasiswa') && (h >> 11) % 2 === 0,
  };
}

/** Orang duduk dilihat dari belakang (kepala dan bahu), menghadap monitor. */
export function Gamer({ look, mad }: { look: Look; mad?: boolean }) {
  const ink = '#1e293b';
  return (
    <svg viewBox="0 0 60 56" class={`gamer${mad ? ' mad' : ''}`} aria-hidden="true">
      <g class="body">
        <path d="M5 56 C5 37 14 31 30 31 C46 31 55 37 55 56 Z" fill={look.shirt} stroke={ink} stroke-width={1.8} stroke-linejoin="round" />
        {look.hood && <path d="M19 32 Q30 24 41 32 Q30 39 19 32z" fill={look.shirt} stroke={ink} stroke-width={1.5} opacity={0.9} />}
        <path d="M22 44 Q30 48 38 44" fill="none" stroke={ink} stroke-width={1.2} opacity={0.35} />
      </g>
      <g class="head">
        <rect x={25.5} y={25} width={9} height={9} rx={3} fill={look.skin} stroke={ink} stroke-width={1.5} />
        <circle cx={17.5} cy={19} r={3.2} fill={look.skin} stroke={ink} stroke-width={1.5} />
        <circle cx={42.5} cy={19} r={3.2} fill={look.skin} stroke={ink} stroke-width={1.5} />
        <circle cx={30} cy={17} r={13} fill={look.skin} stroke={ink} stroke-width={1.8} />
        <path d={look.long ? 'M16.2 18 C15 3 45 3 43.8 18 C45 30 40 33 36 30 C33 28 27 28 24 30 C20 33 15 30 16.2 18z' : 'M16.5 17 C16 3.5 44 3.5 43.5 17 C43.5 24 38 27.5 30 27.5 C22 27.5 16.5 24 16.5 17z'} fill={look.hair} stroke={ink} stroke-width={1.6} stroke-linejoin="round" />
        {look.cap && <><path d="M16.5 14 C17 3 43 3 43.5 14z" fill="#ef4444" stroke={ink} stroke-width={1.6} /><path d="M24 14 L36 14 L40 19 L20 19z" fill="#dc2626" stroke={ink} stroke-width={1.2} /></>}
        {look.headset && <><path d="M15.5 19 C14.5 1 45.5 1 44.5 19" fill="none" stroke={ink} stroke-width={2.6} stroke-linecap="round" /><rect x={12.2} y={14.5} width={5.6} height={11} rx={2.8} fill="#ef4444" stroke={ink} stroke-width={1.5} /><rect x={42.2} y={14.5} width={5.6} height={11} rx={2.8} fill="#ef4444" stroke={ink} stroke-width={1.5} /></>}
      </g>
    </svg>
  );
}
