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
  hairVariant: 0 | 1 | 2;
  shoe: string;
}

const PANTS_COLORS = ['#2e3a4a', '#3f4b5b', '#4d463e', '#263238', '#485460'] as const;
const SHOE_COLORS = ['#23272f', '#3d2e24', '#2a3c4f', '#4e3326'] as const;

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
    hair: ['#241a13', '#3a281c', '#18181c', '#543620'][(h >> 6) % 4]!,
    style,
    hijab: ['#e8794f', '#5b7c99', '#2a9d8f', '#8e6bbf', '#d49a22'][(h >> 10) % 5]!,
    glasses: (h >> 12) % 4 === 0,
    skirt: style === 'kerudung' || (style === 'panjang' && (h >> 14) % 2 === 0),
    hairVariant: ((h >> 15) % 3) as 0 | 1 | 2,
    shoe: SHOE_COLORS[(h >> 17) % SHOE_COLORS.length]!,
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

/** Penghuni bergaya ilustrasi realistis: proporsi anatomi halus, bayangan kain, wajah ekspresif berkedip, pakaian profesi, dan animasi aktivitas. */
export function Person({ id, x, y, activity, sleeping, delay, gender, religion, occupation }: Props) {
  const lk = looks(id, gender, religion, occupation);

  if (sleeping) {
    return (
      <g transform={`translate(${x},${y})`}>
        {/* bantal empuk berbayangan + kepala oval rebah + selimut bernapas halus */}
        <rect x={-16.8} y={-11.8} width={11.2} height={6.6} rx={3} fill="#ffffff" stroke="#d4ccb8" stroke-width={0.7} />
        <path d="M-15 -8.8 q4 1.2 8 0" fill="none" stroke="#e5dec9" stroke-width={0.7} />
        {lk.style === 'kerudung' && <ellipse cx={-10.6} cy={-9.2} rx={5.8} ry={5.4} fill={lk.hijab} />}
        <ellipse cx={-10.5} cy={-9} rx={4.6} ry={4.9} fill={lk.skin} />
        <ellipse cx={-8.8} cy={-8.2} rx={1.1} ry={0.6} fill="#e28575" opacity={0.28} />
        <path d="M-12.6 -9.3 q1.1 1.0 2.2 0M-9.3 -9.3 q1.0 0.9 2.0 0" fill="none" stroke="#2a1d14" stroke-width={0.65} stroke-linecap="round" />
        <path d="M-11.2 -7.0 q0.9 0.6 1.8 0" fill="none" stroke="#8a523c" stroke-width={0.55} stroke-linecap="round" />
        {lk.style !== 'kerudung' && (
          <>
            <path d="M-15.4 -10.8 q5 -6.2 10 0 q-3.5 -1.4 -6.5 -0.4 q-2 -0.8 -3.5 0.4 z" fill={lk.hair} />
            <path d="M-13.2 -13.2 q2.8 -1.2 5.4 0" fill="none" stroke="#ffffff26" stroke-width={0.6} stroke-linecap="round" />
          </>
        )}
        <g class="sleep-breathe" style={{ animationDelay: `${delay}s` }}>
          <path d="M-6.6 -11.8 Q5 -13.4 15.6 -11.4 V-2.6 Q5 -2.2 -6.6 -2.6 Z" fill={lk.shirt} />
          <path d="M-6.6 -11.8 h4.8 v9.2 h-4.8 Z" fill="#fffaf0" opacity={0.48} />
          <path d="M-0.8 -9.6 q6 -0.8 13.5 0 M1 -6.4 q5.5 -0.6 11.5 0" fill="none" stroke="#0000001a" stroke-width={0.9} stroke-linecap="round" />
        </g>
        <g class="z-float" style={{ animationDelay: `${delay}s` }}>
          <text x={8} y={-16.8} font-size={7.5} font-weight={800} fill="#5b7c99">zZ</text>
        </g>
      </g>
    );
  }

  if (activity === 'sakit') {
    return (
      <g transform={`translate(${x},${y})`}>
        <rect x={-16.8} y={-11.8} width={11.2} height={6.6} rx={3} fill="#ffffff" stroke="#d4ccb8" stroke-width={0.7} />
        {lk.style === 'kerudung' && <ellipse cx={-10.6} cy={-9.2} rx={5.8} ry={5.4} fill={lk.hijab} />}
        <ellipse cx={-10.5} cy={-9} rx={4.6} ry={4.9} fill={lk.skin} />
        <ellipse cx={-12.2} cy={-7.8} rx={1.1} ry={0.65} fill="#e66c5c" opacity={0.42} />
        <ellipse cx={-8.8} cy={-7.8} rx={1.1} ry={0.65} fill="#e66c5c" opacity={0.42} />
        <path d="M-12.5 -9 q1 -0.8 2 0M-9.5 -9 q1 -0.8 2 0" fill="none" stroke="#2b2b2b" stroke-width={0.7} stroke-linecap="round" />
        <path d="M-11.4 -6.6 q0.9 -0.6 1.8 0" fill="none" stroke="#8a523c" stroke-width={0.6} stroke-linecap="round" />
        {/* termometer kecil & kompres demam biru */}
        <line x1={-9.6} y1={-6.7} x2={-6.8} y2={-5.6} stroke="#f5f8fa" stroke-width={0.8} stroke-linecap="round" />
        <circle cx={-9.4} cy={-6.6} r={0.4} fill="#e74c3c" />
        <rect x={-13.2} y={-12.8} width={5.6} height={2.3} rx={0.9} fill="#9cd0f0" stroke="#5b9cc2" stroke-width={0.5} />
        <path d="M-6.2 -11.8 q0.8 1.2 0 2.0 q-0.8 -0.8 0 -2.0 Z" fill="#88c9f2" />
        {lk.style !== 'kerudung' && <path d="M-15.4 -10.8 q5 -6.2 10 0 z" fill={lk.hair} />}
        <g class="sleep-breathe" style={{ animationDelay: `${delay}s` }}>
          <path d="M-6.6 -11.8 Q5 -13.2 15.6 -11.4 V-2.6 Q5 -2.2 -6.6 -2.6 Z" fill="#e7eef5" stroke="#c3d2df" stroke-width={0.6} />
          <line x1={-6.4} y1={-7.5} x2={14.5} y2={-7.5} stroke="#b6c6d4" stroke-width={0.8} />
        </g>
      </g>
    );
  }

  const holdingItem = activity === 'hp' || activity === 'kerja' || activity === 'belajar' || activity === 'masak';

  return (
    <g transform={`translate(${x},${y})`}>
      <ellipse cx={0} cy={0.6} rx={7.2} ry={2.0} fill="#00000024" />
      <g class="bob" style={{ animationDelay: `${delay}s` }}>
        {/* kaki bertaper & sepatu bersol / rok lipit */}
        {lk.skirt ? (
          <>
            <rect x={-3.5} y={-3.5} width={2.1} height={2.8} rx={0.6} fill={lk.skin} />
            <rect x={1.4} y={-3.5} width={2.1} height={2.8} rx={0.6} fill={lk.skin} />
            <path d="M-5.2 -11.2 L5.2 -11.2 L6.6 -2.2 Q0 -1.3 -6.6 -2.2 Z" fill={lk.pants} />
            <path d="M1.2 -11.2 L5.2 -11.2 L6.6 -2.2 L2.1 -1.9 Z" fill="#00000018" />
            <path d="M-2.2 -11.0 L-2.8 -2.1 M0.4 -11.0 L0.6 -1.9" stroke="#ffffff1c" stroke-width={0.6} />
            <path d="M-4.3 -1.3 h3.8 q0.6 0 0.6 0.8 v0.4 h-4.4 Z" fill={lk.shoe} />
            <path d="M0.5 -1.3 h3.8 q0.6 0 0.6 0.8 v0.4 h-4.4 Z" fill={lk.shoe} />
          </>
        ) : (
          <>
            <path d="M-4.6 -11.2 H-0.6 L-0.9 -1.5 H-4.2 Z" fill={lk.pants} />
            <path d="M0.6 -11.2 H4.6 L4.2 -1.5 H0.9 Z" fill={lk.pants} />
            <path d="M2.6 -11.2 H4.6 L4.2 -1.5 H2.4 Z" fill="#00000018" />
            <line x1={-3.4} y1={-10.5} x2={-3.2} y2={-2.2} stroke="#ffffff1c" stroke-width={0.7} />
            <path d="M-4.9 -1.6 h4.3 v1.2 q0 0.7 -1 0.7 h-2.6 q-0.7 0 -0.7 -0.7 Z" fill={lk.shoe} />
            <path d="M0.6 -1.6 h4.3 v1.2 q0 0.7 -0.7 0.7 h-2.6 q-1 0 -1 -0.7 Z" fill={lk.shoe} />
            <line x1={-4.8} y1={0.1} x2={-0.8} y2={0.1} stroke="#eef1f4" stroke-width={0.55} />
            <line x1={0.8} y1={0.1} x2={4.8} y2={0.1} stroke="#eef1f4" stroke-width={0.55} />
          </>
        )}

        {/* lengan kiri & kanan terartikulasi (lengan baju + lengan bawah kulit + tangan) */}
        <g class={activity === 'kerja' ? 'hand-type' : undefined}>
          <path d="M-5.5 -21.8 q-2.2 2.4 -2.0 5.4" fill="none" stroke={lk.shirt} stroke-width={2.7} stroke-linecap="round" />
          <path d="M-7.5 -16.4 q-0.1 2.2 0.7 4.0" fill="none" stroke={lk.skin} stroke-width={2.0} stroke-linecap="round" />
          <circle cx={-6.7} cy={-12.1} r={1.25} fill={lk.skin} />
        </g>
        {activity === 'tamu' ? (
          <g class="hand-wave">
            <path d="M5.5 -21.8 q2.5 -1.4 3.4 -3.6" fill="none" stroke={lk.shirt} stroke-width={2.7} stroke-linecap="round" />
            <path d="M8.9 -25.4 q0.8 -1.4 1.1 -2.5" fill="none" stroke={lk.skin} stroke-width={2.0} stroke-linecap="round" />
            <circle cx={10.1} cy={-28.1} r={1.3} fill={lk.skin} />
          </g>
        ) : activity === 'gitar' ? (
          <g class="hand-strum">
            <path d="M5.5 -21.8 q1.8 3.2 -1.0 6.2" fill="none" stroke={lk.shirt} stroke-width={2.7} stroke-linecap="round" />
            <circle cx={4.2} cy={-15.3} r={1.25} fill={lk.skin} />
          </g>
        ) : holdingItem ? (
          <g class={activity === 'kerja' ? 'hand-type' : undefined}>
            <path d="M5.5 -21.8 q1.6 3.0 0.2 5.0" fill="none" stroke={lk.shirt} stroke-width={2.7} stroke-linecap="round" />
            <path d="M5.7 -16.8 q-0.8 1.2 -1.8 2.1" fill="none" stroke={lk.skin} stroke-width={2.0} stroke-linecap="round" />
            <circle cx={3.8} cy={-14.6} r={1.25} fill={lk.skin} />
          </g>
        ) : (
          <>
            <path d="M5.5 -21.8 q2.2 2.4 2.0 5.4" fill="none" stroke={lk.shirt} stroke-width={2.7} stroke-linecap="round" />
            <path d="M7.5 -16.4 q0.1 2.2 -0.7 4.0" fill="none" stroke={lk.skin} stroke-width={2.0} stroke-linecap="round" />
            <circle cx={6.7} cy={-12.1} r={1.25} fill={lk.skin} />
          </>
        )}

        {/* badan dengan bahu melengkung, pinggang natural, bayangan kain & detail profesi */}
        <path d="M-5.8 -21.6 Q-5.7 -23.7 -2.6 -24.0 H2.6 Q5.7 -23.7 5.8 -21.6 L5.2 -10.8 H-5.2 Z" fill={lk.shirt} />
        <path d="M1.6 -23.9 H2.6 Q5.7 -23.7 5.8 -21.6 L5.2 -10.8 H1.8 Z" fill="#00000014" />
        <path d="M-4.3 -22.6 Q-3.8 -23.2 -2.2 -23.3 L-2.6 -12.0 H-4.1 Z" fill="#ffffff18" />
        {/* garis sabuk / pinggang */}
        <rect x={-5.2} y={-11.7} width={10.4} height={1.1} fill="#1f252e" opacity={0.72} />
        <rect x={-0.8} y={-11.8} width={1.6} height={1.3} rx={0.2} fill="#d4b054" opacity={0.85} />
        {/* kerah leher halus */}
        <path d="M-2.2 -23.9 Q0 -22.3 2.2 -23.9" fill="none" stroke="#00000022" stroke-width={0.65} />

        {occupation === 'ojol' && (
          <>
            <path d="M-5.8 -21.6 Q-5.7 -23.7 -2.6 -24.0 H2.6 Q5.7 -23.7 5.8 -21.6 v2.6 h-11.6 Z" fill="#1a242c" />
            <rect x={-5.6} y={-17.2} width={11.2} height={1.7} fill="#82e5ba" />
            <line x1={0} y1={-23.6} x2={0} y2={-11.8} stroke="#141c22" stroke-width={0.5} opacity={0.55} />
          </>
        )}
        {occupation === 'perawat' && (
          <>
            <path d="M-2.3 -24.0 L0 -19.6 L2.3 -24.0 Z" fill="#ffffff" />
            <rect x={1.5} y={-18.2} width={2.8} height={3.1} rx={0.4} fill="#cde3e8" stroke="#5897a6" stroke-width={0.5} />
            <line x1={2.3} y1={-18.6} x2={2.3} y2={-17.3} stroke="#2e5984" stroke-width={0.55} />
          </>
        )}
        {occupation === 'karyawan' && (
          <>
            <path d="M-2.4 -24.0 L0 -20.6 L2.4 -24.0" fill="none" stroke="#ffffffdd" stroke-width={0.9} />
            <path d="M-0.45 -20.6 H0.45 L0.7 -13.6 L0 -12.6 L-0.7 -13.6 Z" fill="#2b3848" />
          </>
        )}
        {occupation === 'mahasiswa' && (
          <>
            <line x1={-3.6} y1={-23.8} x2={-3.9} y2={-11.5} stroke="#363c48" stroke-width={1.25} />
            <line x1={3.6} y1={-23.8} x2={3.9} y2={-11.5} stroke="#363c48" stroke-width={1.25} />
          </>
        )}

        {/* leher dengan bayangan dagu */}
        <rect x={-1.6} y={-25.8} width={3.2} height={2.5} rx={0.9} fill={lk.skin} />
        <path d="M-1.5 -25.4 q1.5 1.1 3.0 0 v0.8 q-1.5 0.6 -3.0 0 Z" fill="#0000001c" />

        {/* grup kepala (sedikit mengangguk saat dengar musik / bermain gitar) */}
        <g class={activity === 'musik' || activity === 'gitar' ? 'head-nod' : undefined}>
          {/* rambut belakang atau kerudung */}
          {lk.style === 'panjang' && (
            lk.hairVariant === 2
              ? <path d="M-6.2 -30.2 q-1.4 6.5 -0.4 12.2 h13.2 q1.0 -5.7 -0.4 -12.2 Z" fill={lk.hair} />
              : <path d="M-6.4 -29.8 q0 10.2 -1.2 14.5 h15.2 q-1.2 -4.3 -1.2 -14.5 Z" fill={lk.hair} />
          )}
          {lk.style === 'kerudung' && (
            <>
              <path d="M-7.1 -29.4 a7.1 7.1 0 0 1 14.2 0 v8.6 q-7.1 4.2 -14.2 0 Z" fill={lk.hijab} />
              <path d="M2.2 -33.8 a7.1 7.1 0 0 1 4.9 4.4 v8.6 q-2.2 1.2 -4.5 1.5 Z" fill="#00000014" />
            </>
          )}

          {/* telinga dengan detail dalam */}
          {lk.style !== 'kerudung' && (
            <>
              <ellipse cx={-5.0} cy={-29.2} rx={1.1} ry={1.35} fill={lk.skin} />
              <ellipse cx={5.0} cy={-29.2} rx={1.1} ry={1.35} fill={lk.skin} />
              <path d="M-5.1 -29.7 q-0.4 0.5 0 1.0 M5.1 -29.7 q0.4 0.5 0 1.0" stroke="#00000024" stroke-width={0.45} fill="none" />
            </>
          )}

          {/* kepala oval berkontur dagu natural */}
          <path d="M-4.9 -30.4 C-4.9 -34.6, 4.9 -34.6, 4.9 -30.4 C4.9 -26.5, 2.6 -24.1, 0 -24.1 C-2.6 -24.1, -4.9 -26.5, -4.9 -30.4 Z" fill={lk.skin} />
          <path d="M2.4 -33.4 C4.1 -32.6, 4.9 -31.5, 4.9 -30.4 C4.9 -26.8, 2.8 -24.4, 0.5 -24.1 C2.3 -25.1, 3.6 -27.5, 3.6 -30.4 C3.6 -31.6, 3.1 -32.6, 2.4 -33.4 Z" fill="#0000000f" />

          {/* rona pipi hangat & hidung halus */}
          <ellipse cx={-2.8} cy={-27.7} rx={1.1} ry={0.55} fill="#e28575" opacity={0.28} />
          <ellipse cx={2.8} cy={-27.7} rx={1.1} ry={0.55} fill="#e28575" opacity={0.28} />
          <path d="M0 -29.1 v1.4 q0.4 0.25 0.7 0" fill="none" stroke="#8a5a3c" stroke-width={0.45} stroke-linecap="round" opacity={0.65} />

          {/* alis & mata berkedip ekspresif */}
          <path d="M-3.1 -31.1 q1.2 -0.65 2.3 0M0.8 -31.1 q1.2 -0.65 2.3 0" fill="none" stroke="#2b1d14" stroke-width={0.58} stroke-linecap="round" />
          <g class="eye-blink" style={{ animationDelay: `${(delay * 1.3).toFixed(2)}s` }}>
            <ellipse cx={-1.95} cy={-29.3} rx={0.82} ry={0.88} fill="#231f1d" />
            <ellipse cx={1.95} cy={-29.3} rx={0.82} ry={0.88} fill="#231f1d" />
            <circle cx={-1.68} cy={-29.6} r={0.28} fill="#ffffff" />
            <circle cx={2.22} cy={-29.6} r={0.28} fill="#ffffff" />
          </g>

          {/* senyum ramah */}
          <path d="M-1.5 -26.4 q1.5 1.15 3 0" fill="none" stroke="#8a523c" stroke-width={0.72} stroke-linecap="round" />

          {lk.glasses && (
            <g fill="none" stroke="#2b2f36" stroke-width={0.68}>
              <rect x={-3.5} y={-30.6} width={2.9} height={2.35} rx={0.65} />
              <rect x={0.6} y={-30.6} width={2.9} height={2.35} rx={0.65} />
              <line x1={-0.6} y1={-29.4} x2={0.6} y2={-29.4} />
            </g>
          )}

          {/* rambut depan berlapis + kilau / kerudung berlipat + bros */}
          {lk.style !== 'kerudung' && (
            <>
              <path
                d={
                  lk.hairVariant === 0
                    ? 'M-5.4 -30.5 q5.4 -8.2 10.8 0 q-3.2 -2.1 -5.8 -0.5 q-2.4 -1.4 -5.0 0.5 z'
                    : lk.hairVariant === 1
                      ? 'M-5.5 -30.4 q5.5 -8.5 11.0 0 q-2.2 -1.9 -4.5 -1.4 q-3.2 0.2 -6.5 1.4 z'
                      : 'M-5.4 -30.6 q2.4 -5.8 5.4 -5.4 q3.4 -0.2 5.4 5.4 q-2.8 -1.8 -5.4 -1.2 q-2.6 -0.6 -5.4 1.2 z'
                }
                fill={lk.hair}
              />
              <path d="M-2.6 -33.2 q2.6 -1.1 5.2 0.1" fill="none" stroke="#ffffff2b" stroke-width={0.65} stroke-linecap="round" />
            </>
          )}
          {lk.style === 'kerudung' && (
            <>
              <path d="M-5.0 -31.0 q5.0 -4.2 10.0 0" fill="none" stroke="#fffaf0" stroke-width={0.9} opacity={0.78} />
              <path d="M-5.5 -29.8 q5.5 -8.2 11.0 0 q-5.5 -2.6 -11.0 0 Z" fill={lk.hijab} />
              <path d="M-4.6 -22.2 q4.6 2.1 9.2 -0.3" fill="none" stroke="#0000001e" stroke-width={0.65} />
              <circle cx={0} cy={-23.6} r={0.7} fill="#f4c95d" stroke="#a67c1e" stroke-width={0.25} />
            </>
          )}

          {/* headphone saat mendengarkan musik */}
          {activity === 'musik' && (
            <g>
              <path d="M-5.4 -29.8 a5.5 5.6 0 0 1 10.8 0" fill="none" stroke="#2d3748" stroke-width={1.1} />
              <rect x={-6.3} y={-30.5} width={1.5} height={3.0} rx={0.6} fill="#e76f51" />
              <rect x={4.8} y={-30.5} width={1.5} height={3.0} rx={0.6} fill="#e76f51" />
            </g>
          )}
        </g>

        {/* prop aktivitas di tangan */}
        {activity === 'hp' && (
          <g transform="translate(2.5,-17.2)">
            <rect x={0} y={0} width={3.3} height={5.2} rx={0.75} fill="#252d38" stroke="#00000033" stroke-width={0.4} />
            <rect x={0.5} y={0.6} width={2.3} height={3.8} rx={0.3} fill="#9ee5ff" />
            <line x1={0.9} y1={1.4} x2={2.3} y2={1.4} stroke="#ffffff" stroke-width={0.45} />
          </g>
        )}
        {activity === 'gitar' && (
          <g transform="translate(2,-14.6) rotate(-25)">
            <ellipse cx={0} cy={0} rx={4.6} ry={3.3} fill="#c8744b" stroke="#7d4023" stroke-width={0.6} />
            <circle cx={-1} cy={0} r={1.15} fill="#3d2010" stroke="#f0cca0" stroke-width={0.35} />
            <rect x={1.8} y={-1.2} width={0.95} height={2.4} fill="#3d2010" />
            <rect x={-8.4} y={-0.75} width={7.0} height={1.45} fill="#5a3a24" />
            <line x1={-8.2} y1={-0.25} x2={1.8} y2={-0.25} stroke="#f7ebd8" stroke-width={0.28} />
            <line x1={-8.2} y1={0.25} x2={1.8} y2={0.25} stroke="#f7ebd8" stroke-width={0.28} />
          </g>
        )}
        {activity === 'kerja' && (
          <g transform="translate(-4.6,-16.2)">
            <rect x={0} y={2.5} width={9.6} height={1.4} rx={0.5} fill="#8a96a3" />
            <path d="M1 2.5 L2 -1.3 H8.6 L7.6 2.5 Z" fill="#dff2ff" stroke="#415d78" stroke-width={0.5} />
            <line x1={2.8} y1={0.3} x2={7.2} y2={0.3} stroke="#6ea5cf" stroke-width={0.5} />
          </g>
        )}
        {activity === 'belajar' && (
          <g transform="translate(-4.6,-15.6)">
            <path d="M0 0.5 q2.3 -1 4.6 0 q2.3 -1 4.6 0 v3.6 q-2.3 -1 -4.6 0 q-2.3 -1 -4.6 0 Z" fill="#fffaf0" stroke="#8a5a3c" stroke-width={0.6} />
            <line x1={4.6} y1={0.5} x2={4.6} y2={4.1} stroke="#8a5a3c" stroke-width={0.6} />
            <line x1={1.1} y1={1.6} x2={3.6} y2={1.6} stroke="#b6a68d" stroke-width={0.45} />
            <line x1={5.6} y1={1.6} x2={8.1} y2={1.6} stroke="#b6a68d" stroke-width={0.45} />
          </g>
        )}
        {activity === 'masak' && (
          <g transform="translate(1,-15.2)">
            <path d="M0 0 h6.6 a3.1 3.1 0 0 1 -6.6 0 Z" fill="#e76f51" stroke="#9e432b" stroke-width={0.5} />
            <line x1={4.6} y1={-0.3} x2={6.8} y2={-3.4} stroke="#8a5a3c" stroke-width={0.6} stroke-linecap="round" />
            <path class="steam" d="M2 -1.2 q0.8 -1.5 0 -3" fill="none" stroke="#ffffffcc" stroke-width={0.9} stroke-linecap="round" />
            <path class="steam" d="M4.5 -1 q0.8 -1.5 0 -3" fill="none" stroke="#ffffffcc" stroke-width={0.9} stroke-linecap="round" style={{ animationDelay: '0.8s' }} />
          </g>
        )}
        {activity && <ThoughtBubble activity={activity} />}
      </g>
    </g>
  );
}
