import type { Gender, OccupationId, Religion } from '../../engine/types';
import { looks } from './Person';

interface Props {
  id: string;
  gender?: Gender;
  religion?: Religion;
  occupation?: OccupationId;
  size?: number;
}

export function TenantAvatar({ id, gender, religion, occupation, size = 36 }: Props) {
  const lk = looks(id, gender, religion, occupation);
  return (
    <svg class="tenant-avatar" width={size} height={size} viewBox="0 0 36 36" aria-hidden="true">
      <circle cx={18} cy={18} r={17} fill="#f4efe2" stroke="#dfd3ba" stroke-width={1.5} />
      <clipPath id={`av-${id}`}>
        <circle cx={18} cy={18} r={15.5} />
      </clipPath>
      <g clip-path={`url(#av-${id})`}>
        <circle cx={18} cy={12} r={12} fill="#fffaf0" opacity={0.65} />
        {/* bahu & detail pakaian */}
        <path d="M5.5 36c1.5-8.2 6-11.2 12.5-11.2s11 3 12.5 11.2Z" fill={lk.shirt} />
        <path d="M18 24.8c6.5 0 11 3 12.5 11.2H18Z" fill="#00000010" />
        {occupation === 'ojol' && <rect x={6} y={29.5} width={24} height={2.4} fill="#88e0b8" />}
        {occupation === 'karyawan' && <path d="M14.5 25 L18 29 L21.5 25" fill="none" stroke="#ffffffcc" stroke-width={1.2} />}
        {/* leher */}
        <rect x={15.6} y={21.5} width={4.8} height={4.5} rx={1.5} fill={lk.skin} />
        {/* rambut belakang atau kerudung */}
        {lk.style === 'panjang' && <path d="M9.2 16c0 9-1.5 15-1.5 15h20.6s-1.5-6-1.5-15Z" fill={lk.hair} />}
        {lk.style === 'kerudung' && <path d="M8.2 17a9.8 9.8 0 0 1 19.6 0v13.5H8.2Z" fill={lk.hijab} />}
        {/* wajah & telinga */}
        <circle cx={10.8} cy={16.8} r={1.6} fill={lk.skin} />
        <circle cx={25.2} cy={16.8} r={1.6} fill={lk.skin} />
        <circle cx={18} cy={16.4} r={7.2} fill={lk.skin} />
        <path d="M14 14.3 q1.5 -0.8 3 0M19 14.3 q1.5 -0.8 3 0" fill="none" stroke="#2b1d14" stroke-width={0.8} stroke-linecap="round" />
        <circle cx={15.5} cy={16.6} r={1} fill="#2b2b2b" />
        <circle cx={20.5} cy={16.6} r={1} fill="#2b2b2b" />
        <circle cx={15.85} cy={16.25} r={0.35} fill="#ffffff" />
        <circle cx={20.85} cy={16.25} r={0.35} fill="#ffffff" />
        <path d="M16 19.8 q2 1.4 4 0" fill="none" stroke="#8a5a3c" stroke-width={1} stroke-linecap="round" />
        {lk.glasses && (
          <g fill="none" stroke="#2b2b2b" stroke-width={0.9}>
            <rect x={13.4} y={14.8} width={3.8} height={3.2} rx={0.8} />
            <rect x={18.8} y={14.8} width={3.8} height={3.2} rx={0.8} />
            <line x1={17.2} y1={16.4} x2={18.8} y2={16.4} />
          </g>
        )}
        {lk.style !== 'kerudung' && <path d="M10.4 15.5c1-6.8 14.2-6.8 15.2 0-3-2-5.2-0.5-7.6-0.5s-4.6-1.5-7.6 0.5Z" fill={lk.hair} />}
        {lk.style === 'kerudung' && (
          <>
            <path d="M11 14.6c2.5-3.2 11.5-3.2 14 0" fill="none" stroke="#fffaf0" stroke-width={1.1} opacity={0.7} />
            <path d="M10.3 15.5c1-6.8 14.4-6.8 15.4 0-3.5-2.5-11.9-2.5-15.4 0Z" fill={lk.hijab} />
          </>
        )}
      </g>
    </svg>
  );
}
