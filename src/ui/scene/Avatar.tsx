import type { Gender, OccupationId, Religion } from '../../engine/types';
import { looks } from './Person';

interface Props {
  id: string;
  gender?: Gender;
  religion?: Religion;
  occupation?: OccupationId;
  size?: number;
  /** Kepuasan 0-100: memberi cincin berwarna dan wajah kecil di pojok. */
  mood?: number;
}

/** Golongan suasana hati untuk cincin avatar dan label kepuasan. */
export function moodOf(sat: number): 'ok' | 'mid' | 'bad' {
  return sat >= 70 ? 'ok' : sat >= 45 ? 'mid' : 'bad';
}

const MOOD_COLOR = { ok: '#2a9d8f', mid: '#f4c95d', bad: '#e76f51' } as const;

export function TenantAvatar({ id, gender, religion, occupation, size = 36, mood }: Props) {
  const lk = looks(id, gender, religion, occupation);
  const m = mood === undefined ? null : moodOf(mood);
  return (
    <svg class="tenant-avatar" width={size} height={size} viewBox="0 0 36 36" aria-hidden="true">
      <circle cx={18} cy={18} r={17} fill="#f4efe2" stroke={m ? MOOD_COLOR[m] : '#dfd3ba'} stroke-width={m ? 2.2 : 1.5} />
      <clipPath id={`av-${id}`}>
        <circle cx={18} cy={18} r={15.5} />
      </clipPath>
      <g clip-path={`url(#av-${id})`}>
        <circle cx={18} cy={12} r={13} fill="#fffaf0" opacity={0.72} />
        <ellipse cx={18} cy={31} rx={16} ry={8} fill="#e8dcc4" opacity={0.45} />
        {/* bahu berkontur & detail pakaian */}
        <path d="M5.2 36c1.5-8.4 6.2-11.4 12.8-11.4s11.3 3 12.8 11.4Z" fill={lk.shirt} />
        <path d="M18 24.6c6.6 0 11.3 3 12.8 11.4H18Z" fill="#00000012" />
        <path d="M14.4 25.0 Q18 27.6 21.6 25.0" fill="none" stroke="#0000001f" stroke-width={0.9} />
        {occupation === 'ojol' && (
          <>
            <path d="M6.8 30.2c2.2-3.4 6-5.2 11.2-5.2s9 1.8 11.2 5.2Z" fill="#1a242c" opacity={0.75} />
            <rect x={6} y={30.0} width={24} height={2.3} fill="#82e5ba" />
          </>
        )}
        {occupation === 'karyawan' && (
          <>
            <path d="M14.3 25 L18 29.2 L21.7 25" fill="none" stroke="#ffffffdd" stroke-width={1.25} />
            <path d="M17.3 29.2 H18.7 L19.1 35.8 H16.9 Z" fill="#2b3848" />
          </>
        )}
        {occupation === 'perawat' && <path d="M14.6 24.8 L18 29.6 L21.4 24.8 Z" fill="#ffffff" />}
        {/* leher dengan bayangan dagu */}
        <rect x={15.6} y={21.4} width={4.8} height={4.6} rx={1.5} fill={lk.skin} />
        <path d="M15.7 22.0 q2.3 1.5 4.6 0 v1.2 q-2.3 0.9 -4.6 0 Z" fill="#0000001a" />
        {/* rambut belakang atau kerudung */}
        {lk.style === 'panjang' && <path d="M9.0 15.8c0 9.4-1.5 15.4-1.5 15.4h21s-1.5-6-1.5-15.4Z" fill={lk.hair} />}
        {lk.style === 'kerudung' && (
          <>
            <path d="M8.1 16.8a9.9 9.9 0 0 1 19.8 0v14.2H8.1Z" fill={lk.hijab} />
            <path d="M21 10.6a9.9 9.9 0 0 1 6.9 6.2v14.2h-6.6Z" fill="#00000014" />
          </>
        )}
        {/* telinga & wajah oval berkontur */}
        {lk.style !== 'kerudung' && (
          <>
            <ellipse cx={11.0} cy={16.8} rx={1.5} ry={1.85} fill={lk.skin} />
            <ellipse cx={25.0} cy={16.8} rx={1.5} ry={1.85} fill={lk.skin} />
          </>
        )}
        <path d="M11.1 15.6 C11.1 9.6, 24.9 9.6, 24.9 15.6 C24.9 20.9, 21.6 23.8, 18 23.8 C14.4 23.8, 11.1 20.9, 11.1 15.6 Z" fill={lk.skin} />
        <path d="M21.4 11.4 C23.7 12.5, 24.9 14.0, 24.9 15.6 C24.9 20.6, 21.8 23.6, 18.6 23.8 C21.2 22.4, 23.1 19.3, 23.1 15.6 C23.1 13.8, 22.4 12.4, 21.4 11.4 Z" fill="#0000000e" />
        {/* rona pipi & hidung halus */}
        <ellipse cx={14.0} cy={18.7} rx={1.55} ry={0.8} fill="#e28575" opacity={0.3} />
        <ellipse cx={22.0} cy={18.7} rx={1.55} ry={0.8} fill="#e28575" opacity={0.3} />
        <path d="M18 16.6 v2.0 q0.55 0.35 0.95 0" fill="none" stroke="#8a5a3c" stroke-width={0.62} stroke-linecap="round" opacity={0.6} />
        {/* alis, mata berbinar & senyum */}
        <path d="M13.9 14.3 q1.5 -0.85 3.1 0M19.0 14.3 q1.5 -0.85 3.1 0" fill="none" stroke="#2b1d14" stroke-width={0.82} stroke-linecap="round" />
        <ellipse cx={15.4} cy={16.5} rx={1.08} ry={1.18} fill="#231f1d" />
        <ellipse cx={20.6} cy={16.5} rx={1.08} ry={1.18} fill="#231f1d" />
        <circle cx={15.8} cy={16.1} r={0.38} fill="#ffffff" />
        <circle cx={21.0} cy={16.1} r={0.38} fill="#ffffff" />
        <path d="M15.9 20.3 q2.1 1.45 4.2 0" fill="none" stroke="#8a523c" stroke-width={0.95} stroke-linecap="round" />
        {lk.glasses && (
          <g fill="none" stroke="#2b2f36" stroke-width={0.9}>
            <rect x={13.3} y={14.8} width={3.9} height={3.2} rx={0.85} />
            <rect x={18.8} y={14.8} width={3.9} height={3.2} rx={0.85} />
            <line x1={17.2} y1={16.4} x2={18.8} y2={16.4} />
          </g>
        )}
        {lk.style !== 'kerudung' && (
          <>
            <path
              d={
                lk.hairVariant === 0
                  ? 'M10.4 15.4c1-6.9 14.2-6.9 15.2 0-3-2.1-5.2-0.5-7.6-0.5s-4.6-1.6-7.6 0.5Z'
                  : lk.hairVariant === 1
                    ? 'M10.3 15.4c1-7.2 14.4-7.2 15.4 0-2.6-2.3-5.8-1.6-8.6-1.1-2.5 0.4-4.7 0.2-6.8 1.1Z'
                    : 'M10.4 15.2c1.4-6.8 13.8-6.8 15.2 0-3.4-2.0-5.4-1.3-7.6-1.3s-4.2-0.7-7.6 1.3Z'
              }
              fill={lk.hair}
            />
            <path d="M14.2 11.4 q3.8 -1.5 7.6 0.2" fill="none" stroke="#ffffff2b" stroke-width={0.9} stroke-linecap="round" />
          </>
        )}
        {lk.style === 'kerudung' && (
          <>
            <path d="M11 14.4c2.5-3.2 11.5-3.2 14 0" fill="none" stroke="#fffaf0" stroke-width={1.15} opacity={0.78} />
            <path d="M10.3 15.4c1-6.9 14.4-6.9 15.4 0-3.5-2.5-11.9-2.5-15.4 0Z" fill={lk.hijab} />
            <path d="M11.6 25.4 q6.4 2.8 12.8 -0.4" fill="none" stroke="#0000001e" stroke-width={0.85} />
            <circle cx={18} cy={24.4} r={0.95} fill="#f4c95d" stroke="#a67c1e" stroke-width={0.35} />
          </>
        )}
      </g>
      {m && (
        <g transform="translate(29.5,29.5)">
          <circle r={6.4} fill={MOOD_COLOR[m]} stroke="#fff" stroke-width={1.4} />
          <circle cx={-2.1} cy={-1.6} r={0.75} fill="#fff" />
          <circle cx={2.1} cy={-1.6} r={0.75} fill="#fff" />
          {m === 'ok' && <path d="M-2.8 1.2 q2.8 3 5.6 0" fill="none" stroke="#fff" stroke-width={1.1} stroke-linecap="round" />}
          {m === 'mid' && <line x1={-2.4} y1={2.2} x2={2.4} y2={2.2} stroke="#5a4300" stroke-width={1.1} stroke-linecap="round" />}
          {m === 'bad' && <path d="M-2.8 3.4 q2.8 -3 5.6 0" fill="none" stroke="#fff" stroke-width={1.1} stroke-linecap="round" />}
        </g>
      )}
    </svg>
  );
}
