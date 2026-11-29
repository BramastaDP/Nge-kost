import type { Gender, OccupationId, Religion } from '../../engine/types';
import { C } from './palette';
import { hashStr, type Activity } from './activity';

export const ACTIVITY_ICON: Record<Activity, string> = {
  tidur: '💤', sakit: '🤒', hp: '📱', masak: '🍜', kerja: '💻', gitar: '🎸', musik: '🎵', belajar: '📚', tamu: '💬',
};

export interface PersonLooks {
  skin: string;
  shirt: string;
  pants: string;
  hair: string;
  style: 'pendek' | 'panjang' | 'kerudung';
  hijab: string;
  glasses: boolean;
  skirt: boolean;
}

const PANTS_COLORS = ['#2e3a4a', '#3f4b5b', '#4d463e', '#263238', '#485460'] as const;

export function looks(
  id: string,
  gender?: Gender,
  religion?: Religion,
  occupation?: OccupationId,
): PersonLooks {
  const h = hashStr(id);
  const style: PersonLooks['style'] =
    gender === 'P' && religion === 'islam' && (h >> 8) % 10 < 6
      ? 'kerudung'
      : gender === 'P'
        ? 'panjang'
        : 'pendek';
  const shirt =
    occupation === 'ojol'
      ? '#2f8c6e'
      : occupation === 'perawat'
        ? '#e8f4f6'
        : C.baju[(h >> 3) % C.baju.length]!;
  return {
    skin: C.kulit[h % C.kulit.length]!,
    shirt,
    pants: occupation === 'perawat' ? '#5897a6' : PANTS_COLORS[(h >> 5) % PANTS_COLORS.length]!,
    hair: ['#2b1d14', '#3b2a1e', '#1b1b1b', '#5a3a22'][(h >> 6) % 4]!,
    style,
    hijab: ['#e8794f', '#5b7c99', '#2a9d8f', '#8e6bbf', '#d49a22'][(h >> 10) % 5]!,
    glasses: (h >> 12) % 4 === 0,
    skirt: style === 'kerudung' || (style === 'panjang' && (h >> 14) % 2 === 0),
  };
}

function ThoughtBubble({ activity }: { activity: Activity }) {
  return (
    <g transform="translate(0,-42)">
      <circle cx={-1} cy={8.5} r={1.3} fill="#fffaf0" stroke="#00000028" stroke-width={0.6} />
      <rect x={-8} y={-4.5} width={16} height={11.5} rx={5.75} fill="#fffaf0" stroke="#00000033" stroke-width={0.7} />
      {activity === 'musik' || activity === 'gitar' ? (
        <path d="M-2 3.5V-1l4-1v4.5M-2 3.5a1.3 1.3 0 1 1-1.6-1M2 2.5a1.3 1.3 0 1 1-1.6-1" fill="none" stroke="#2a9d8f" stroke-width={1.1} stroke-linecap="round" />
      ) : activity === 'kerja' ? (
        <path d="M-3.5 3h7M-2.5-1h5v3.5h-5Z" fill="none" stroke="#415d78" stroke-width={1} />
      ) : activity === 'belajar' ? (
        <path d="M-3.5 3V-1h3.5v4Zm3.5 0V-1h3.5v4Z" fill="none" stroke="#8a5a3c" stroke-width={1} />
      ) : activity === 'masak' ? (
        <path d="M-3 1.5h6a2.5 2.5 0 0 1-6 0ZM-1.5-2q1 1.2 0 2.4M1.5-2q1 1.2 0 2.4" fill="none" stroke="#e76f51" stroke-width={1} stroke-linecap="round" />
      ) : activity === 'hp' ? (
        <rect x={-2} y={-2} width={4} height={6.5} rx={0.8} fill="#5b7c99" />
      ) : activity === 'tamu' ? (
        <>
          <circle cx={-2.5} cy={1.5} r={0.9} fill="#2a9d8f" />
          <circle cx={0} cy={1.5} r={0.9} fill="#2a9d8f" />
          <circle cx={2.5} cy={1.5} r={0.9} fill="#2a9d8f" />
        </>
      ) : (
        <text y={3.8} text-anchor="middle" font-size={6.5} font-weight={800} fill="#5b7c99">zZ</text>
      )}
    </g>
  );
}

interface Props {
  id: string;
  x: number;
  y: number; // posisi kaki
  activity: Activity | null;
  sleeping: boolean;
  delay: number;
  gender?: Gender;
  religion?: Religion;
  occupation?: OccupationId;
}

/** Penghuni bergaya vektor berdetail proporsi manusia, pakaian profesi, ekspresi, dan prop aktivitas. */
export function Person({ id, x, y, activity, sleeping, delay, gender, religion, occupation }: Props) {
  const lk = looks(id, gender, religion, occupation);

  if (sleeping) {
    return (
      <g transform={`translate(${x},${y})`}>
        {/* bantal + kepala rebah + selimut berlipat */}
        <rect x={-16} y={-11.5} width={10} height={6} rx={2.5} fill="#ffffff" stroke="#d7d0be" stroke-width={0.7} />
        {lk.style === 'kerudung' && <circle cx={-10.5} cy={-9} r={6} fill={lk.hijab} />}
        <circle cx={-10.5} cy={-9} r={4.8} fill={lk.skin} />
        <path d="M-12.5 -9.3 q1.1 0.9 2.2 0M-9.3 -9.3 q1 0.8 2 0" fill="none" stroke="#2b2b2b" stroke-width={0.65} stroke-linecap="round" />
        {lk.style !== 'kerudung' && <path d="M-15.4 -10.8 q5 -6.2 10 0 z" fill={lk.hair} />}
        <rect x={-6.5} y={-12} width={22} height={9.5} rx={3} fill={lk.shirt} />
        <rect x={-6.5} y={-12} width={4.5} height={9.5} rx={1.5} fill="#fffaf0" opacity={0.45} />
        <path d="M-1 -9.5 h13 M1 -6.5 h11" stroke="#00000018" stroke-width={0.9} stroke-linecap="round" />
        <g class="z-float" style={{ animationDelay: `${delay}s` }}>
          <text x={8} y={-16.5} font-size={7.5} font-weight={800} fill="#5b7c99">zZ</text>
        </g>
      </g>
    );
  }

  if (activity === 'sakit') {
    return (
      <g transform={`translate(${x},${y})`}>
        <rect x={-16} y={-11.5} width={10} height={6} rx={2.5} fill="#ffffff" stroke="#d7d0be" stroke-width={0.7} />
        {lk.style === 'kerudung' && <circle cx={-10.5} cy={-9} r={6} fill={lk.hijab} />}
        <circle cx={-10.5} cy={-9} r={4.8} fill={lk.skin} />
        <path d="M-12.5 -9 q1 -0.8 2 0M-9.5 -9 q1 -0.8 2 0" fill="none" stroke="#2b2b2b" stroke-width={0.7} stroke-linecap="round" />
        {/* kompres demam biru muda */}
        <rect x={-13.2} y={-12.8} width={5.5} height={2.3} rx={0.9} fill="#9cd0f0" stroke="#5b9cc2" stroke-width={0.5} />
        <circle cx={-6.2} cy={-11} r={1} fill="#88c9f2" />
        {lk.style !== 'kerudung' && <path d="M-15.4 -10.8 q5 -6.2 10 0 z" fill={lk.hair} />}
        <rect x={-6.5} y={-12} width={22} height={9.5} rx={3} fill="#e7eef5" stroke="#c3d2df" stroke-width={0.6} />
        <line x1={-6.5} y1={-7.5} x2={14} y2={-7.5} stroke="#b6c6d4" stroke-width={0.8} />
      </g>
    );
  }

  const holdingItem = activity === 'hp' || activity === 'kerja' || activity === 'belajar' || activity === 'masak';

  return (
    <g transform={`translate(${x},${y})`}>
      <ellipse cx={0} cy={0.5} rx={6.5} ry={1.8} fill="#00000024" />
      <g class="bob" style={{ animationDelay: `${delay}s` }}>
        {/* sepatu & kaki / rok */}
        {lk.skirt ? (
          <>
            <path d="M-5.2 -10.5 L5.2 -10.5 L6.2 -1.6 L-6.2 -1.6 Z" fill={lk.pants} />
            <ellipse cx={-2.4} cy={-0.9} rx={2.1} ry={1.1} fill="#252830" />
            <ellipse cx={2.4} cy={-0.9} rx={2.1} ry={1.1} fill="#252830" />
          </>
        ) : (
          <>
            <rect x={-4.4} y={-10.5} width={3.6} height={9.2} rx={1.1} fill={lk.pants} />
            <rect x={0.8} y={-10.5} width={3.6} height={9.2} rx={1.1} fill={lk.pants} />
            <path d="M-4.8 -1.4 h4.2 v1.2 q0 0.7 -1 0.7 h-2.5 q-0.7 0 -0.7 -0.7 Z" fill="#252830" />
            <path d="M0.6 -1.4 h4.2 v1.2 q0 0.7 -0.7 0.7 h-2.5 q-1 0 -1 -0.7 Z" fill="#252830" />
          </>
        )}

        {/* lengan kiri & kanan */}
        <path d="M-5.6 -21.5 q-2.6 4.5 -1.4 9" fill="none" stroke={lk.shirt} stroke-width={2.6} stroke-linecap="round" />
        <circle cx={-6.8} cy={-12} r={1.25} fill={lk.skin} />
        {activity === 'tamu' ? (
          <>
            <path d="M5.6 -21.5 q3.2 -2.2 4.2 -5.5" fill="none" stroke={lk.shirt} stroke-width={2.6} stroke-linecap="round" />
            <circle cx={9.9} cy={-27.3} r={1.25} fill={lk.skin} />
          </>
        ) : holdingItem ? (
          <>
            <path d="M5.6 -21.5 q1.5 4.2 -1.2 6.8" fill="none" stroke={lk.shirt} stroke-width={2.6} stroke-linecap="round" />
            <circle cx={4.1} cy={-14.5} r={1.25} fill={lk.skin} />
          </>
        ) : (
          <>
            <path d="M5.6 -21.5 q2.6 4.5 1.4 9" fill="none" stroke={lk.shirt} stroke-width={2.6} stroke-linecap="round" />
            <circle cx={6.8} cy={-12} r={1.25} fill={lk.skin} />
          </>
        )}

        {/* badan dengan bahu melengkung & detail profesi */}
        <path d="M-5.8 -21.5 q0 -1.8 2.8 -2.1 h6 q2.8 0.3 2.8 2.1 v11.3 h-11.6 Z" fill={lk.shirt} />
        <path d="M1.8 -23.4 h1.6 q2.4 0.3 2.4 2 v11.2 h-4 Z" fill="#00000012" />
        {occupation === 'ojol' && (
          <>
            <path d="M-5.8 -21.5 q0 -1.8 2.8 -2.1 h6 q2.8 0.3 2.8 2.1 v2.5 h-11.6 Z" fill="#1e272e" />
            <rect x={-5.8} y={-17} width={11.6} height={1.8} fill="#88e0b8" />
          </>
        )}
        {occupation === 'perawat' && (
          <>
            <path d="M-2.2 -23.5 L0 -19.5 L2.2 -23.5 Z" fill="#ffffff" />
            <rect x={1.6} y={-18} width={2.8} height={3} rx={0.4} fill="#cde3e8" stroke="#5897a6" stroke-width={0.5} />
          </>
        )}
        {occupation === 'karyawan' && (
          <>
            <path d="M-2.3 -23.5 L0 -20.5 L2.3 -23.5" fill="none" stroke="#ffffffcc" stroke-width={0.8} />
            <line x1={0} y1={-20.5} x2={0} y2={-13} stroke="#2e3a4a" stroke-width={1.1} />
          </>
        )}
        {occupation === 'mahasiswa' && (
          <>
            <line x1={-3.6} y1={-23.4} x2={-3.8} y2={-10.5} stroke="#3a3f4a" stroke-width={1.2} />
            <line x1={3.6} y1={-23.4} x2={3.8} y2={-10.5} stroke="#3a3f4a" stroke-width={1.2} />
          </>
        )}

        {/* leher */}
        <rect x={-1.6} y={-25.2} width={3.2} height={2.3} rx={0.8} fill={lk.skin} />

        {/* rambut belakang atau kerudung */}
        {lk.style === 'panjang' && <path d="M-6.4 -29.5 q0 10 -1.2 14.2 h15.2 q-1.2 -4.2 -1.2 -14.2 Z" fill={lk.hair} />}
        {lk.style === 'kerudung' && (
          <path d="M-7 -29 a7 7 0 0 1 14 0 v8.2 q-7 3.8 -14 0 Z" fill={lk.hijab} />
        )}

        {/* kepala, telinga & ekspresi wajah */}
        <circle cx={-5.3} cy={-28.5} r={1.2} fill={lk.skin} />
        <circle cx={5.3} cy={-28.5} r={1.2} fill={lk.skin} />
        <circle cx={0} cy={-29} r={5.3} fill={lk.skin} />
        <path d="M-3 -30.8 q1.2 -0.6 2.2 0M0.8 -30.8 q1.2 -0.6 2.2 0" fill="none" stroke="#2b1d14" stroke-width={0.55} stroke-linecap="round" />
        <circle cx={-1.9} cy={-28.8} r={0.75} fill="#2b2b2b" />
        <circle cx={1.9} cy={-28.8} r={0.75} fill="#2b2b2b" />
        <circle cx={-1.65} cy={-29.05} r={0.25} fill="#ffffff" />
        <circle cx={2.15} cy={-29.05} r={0.25} fill="#ffffff" />
        <path d="M-1.5 -26.3 q1.5 1.1 3 0" fill="none" stroke="#8a5a3c" stroke-width={0.75} stroke-linecap="round" />
        {lk.glasses && (
          <g fill="none" stroke="#2b2b2b" stroke-width={0.7}>
            <rect x={-3.5} y={-30.2} width={2.9} height={2.4} rx={0.6} />
            <rect x={0.6} y={-30.2} width={2.9} height={2.4} rx={0.6} />
            <line x1={-0.6} y1={-29} x2={0.6} y2={-29} />
          </g>
        )}
        {lk.style !== 'kerudung' && <path d="M-5.8 -30.2 q5.8 -8.2 11.6 0 q-3.4 -2 -6.2 -0.5 q-2.6 -1.5 -5.4 0.5 z" fill={lk.hair} />}
        {lk.style === 'kerudung' && (
          <>
            <path d="M-5.4 -30.5 q5.4 -4.5 10.8 0" fill="none" stroke="#fffaf0" stroke-width={0.9} opacity={0.7} />
            <path d="M-5.8 -29.2 q5.8 -8.4 11.6 0 q-5.8 -2.8 -11.6 0 Z" fill={lk.hijab} />
          </>
        )}

        {/* prop aktivitas di tangan */}
        {activity === 'hp' && (
          <g transform="translate(2.5,-17)">
            <rect x={0} y={0} width={3.2} height={5} rx={0.7} fill="#2b333d" stroke="#00000033" stroke-width={0.4} />
            <rect x={0.5} y={0.6} width={2.2} height={3.6} rx={0.3} fill="#9ee5ff" />
          </g>
        )}
        {activity === 'gitar' && (
          <g transform="translate(2,-14.5) rotate(-25)">
            <ellipse cx={0} cy={0} rx={4.5} ry={3.2} fill="#c4714a" stroke="#7d4023" stroke-width={0.6} />
            <circle cx={-1} cy={0} r={1.1} fill="#3d2010" />
            <rect x={1.8} y={-1.2} width={0.9} height={2.4} fill="#3d2010" />
            <rect x={-8.2} y={-0.8} width={6.8} height={1.4} fill="#5a3a24" />
          </g>
        )}
        {activity === 'kerja' && (
          <g transform="translate(-4.5,-16)">
            <rect x={0} y={2.5} width={9.5} height={1.4} rx={0.5} fill="#8a96a3" />
            <path d="M1 2.5 L2 -1.2 H8.5 L7.5 2.5 Z" fill="#dce4ec" stroke="#415d78" stroke-width={0.5} />
          </g>
        )}
        {activity === 'belajar' && (
          <g transform="translate(-4.5,-15.5)">
            <path d="M0 0.5 q2.2 -1 4.5 0 q2.2 -1 4.5 0 v3.5 q-2.2 -1 -4.5 0 q-2.2 -1 -4.5 0 Z" fill="#fffaf0" stroke="#8a5a3c" stroke-width={0.6} />
            <line x1={4.5} y1={0.5} x2={4.5} y2={4} stroke="#8a5a3c" stroke-width={0.6} />
          </g>
        )}
        {activity === 'masak' && (
          <g transform="translate(1,-15)">
            <path d="M0 0 h6.5 a3 3 0 0 1 -6.5 0 Z" fill="#e76f51" stroke="#9e432b" stroke-width={0.5} />
            <path class="steam" d="M2 -1.2 q0.8 -1.5 0 -3" fill="none" stroke="#ffffffcc" stroke-width={0.9} stroke-linecap="round" />
            <path class="steam" d="M4.5 -1 q0.8 -1.5 0 -3" fill="none" stroke="#ffffffcc" stroke-width={0.9} stroke-linecap="round" style={{ animationDelay: '0.8s' }} />
          </g>
        )}
        {activity && <ThoughtBubble activity={activity} />}
      </g>
    </g>
  );
}
