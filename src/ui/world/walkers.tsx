import { inView } from './viewport';
import type { JSX } from 'preact';
import { project } from '../../engine/iso';
import { WALKERS, onWorldChange, type Walker } from '../../data/world';
import { hashStr } from '../scene/activity';
import { crowdAt, inHours } from './crowd';
import { quality } from './quality';

/** Penghubung ketukan avatar ke permainan (diisi WorldMap). */
export const walkerHandlers = { onWho: (_who: NonNullable<Walker['who']>) => {} };
export const walkerGesture = { moved: false };

/** Jam permainan dan cuaca saat ini: menentukan siapa yang tampil (keramaian, jam kerja) dan siapa yang berpayung. */
const clock = { hour: 12, weekend: false, rain: 0 };
export function setWorldClock(hour: number, weekend: boolean, rain = 0): void {
  clock.hour = hour;
  clock.weekend = weekend;
  clock.rain = rain;
}

/** Skala tubuh: proporsi manusia realistis ±1,7 m sebanding dengan pintu dan kendaraan di peta. */
const PERSON_SCALE = 0.94;

const SKINS = ['#efc59c', '#e4b082', '#d29562', '#bc7e4b', '#f3cfa9'] as const;
const HAIRS = ['#1e1916', '#332319', '#16171d', '#4b3322', '#261e1a'] as const;
const PANTS = ['#344052', '#28313e', '#46566e', '#584839', '#25313b', '#3f4d5e'] as const;
const SHOES = ['#23272e', '#3a2d24', '#2c3d4f', '#523428'] as const;
const HIJABS = ['#f4efe4', '#e8d9c5', '#8e6bbf', '#3b7d75', '#d48b78', '#5b7c99'] as const;

/** Ondel-ondel Betawi: boneka raksasa berkebaya/baju adat dengan topeng berlukis dan mahkota kembang kelapa bergoyang. */
function Ondel({ color }: { color: string }) {
  return (
    <g transform="scale(0.64)">
      <ellipse class="step-shadow" cx={4.5} cy={0.9} rx={5.8} ry={1.7} fill="#00000030" />
      {/* kaki pembawa di bawah rok */}
      <rect class="leg l" x={2.1} y={-4.6} width={1.4} height={4.2} rx={0.5} fill="#252c36" />
      <rect class="leg r" x={5.4} y={-4.6} width={1.4} height={4.2} rx={0.5} fill="#1d222b" />
      {/* badan berhias selendang & motif Betawi */}
      <g class="torso-bob">
        <path d="M-1.2 -18 L-3.8 -2.2 H12.8 L10.2 -18 Z" fill="#b83227" stroke="#7a1a12" stroke-width={0.4} />
        <path d="M0.4 -16.5 L-1.4 -3.2 H10.4 L8.6 -16.5 Z" fill="#f4cb58" opacity={0.48} />
        <path d="M-1.5 -10.5 H10.5 M-2.2 -6.5 H11.2" stroke="#f7dc7a" stroke-width={1.1} />
        <path d="M0 -18 L8.5 -5.5" stroke="#2a9d8f" stroke-width={2.1} opacity={0.9} />
        {/* topeng wajah berlukis */}
        <ellipse cx={4.5} cy={-23.4} rx={5.8} ry={6.3} fill={color} stroke="#741a12" stroke-width={0.7} />
        <ellipse cx={2.2} cy={-22.2} rx={1.1} ry={0.7} fill="#ff8f8f" opacity={0.45} />
        <ellipse cx={6.8} cy={-22.2} rx={1.1} ry={0.7} fill="#ff8f8f" opacity={0.45} />
        <path d="M1.1 -25.4 q1.3 -1.1 2.6 -0.2 M5.3 -25.6 q1.3 -0.9 2.6 0.2" stroke="#1c1614" stroke-width={0.85} fill="none" stroke-linecap="round" />
        <ellipse cx={2.4} cy={-23.7} rx={1.25} ry={1.05} fill="#fff" />
        <ellipse cx={6.6} cy={-23.7} rx={1.25} ry={1.05} fill="#fff" />
        <circle cx={2.6} cy={-23.7} r={0.55} fill="#1c1614" /><circle cx={6.8} cy={-23.7} r={0.55} fill="#1c1614" />
        <path d="M4.5 -23.5 v1.8" stroke="#741a12" stroke-width={0.65} stroke-linecap="round" />
        <path d="M2.2 -20.2 q2.3 1.9 4.6 0" stroke="#fff" stroke-width={0.95} fill="none" stroke-linecap="round" />
        {/* mahkota kembang kelapa bergoyang */}
        <g class="sway-soft">
          <path d="M-1.6 -27.5 L0.6 -35.5 L2.8 -28.5 L4.5 -37.2 L6.2 -28.5 L8.4 -35.5 L10.6 -27.5 Z" fill="#f6e7b4" stroke="#c99c2e" stroke-width={0.55} />
          <circle cx={0.6} cy={-35.5} r={1.1} fill="#e76f51" />
          <circle cx={4.5} cy={-37.2} r={1.2} fill="#2a9d8f" />
          <circle cx={8.4} cy={-35.5} r={1.1} fill="#f4c95d" />
        </g>
      </g>
    </g>
  );
}

/** Pedagang keliling mendorong gerobak kaca beratap payung dengan uap hangat dan penjual berjalan di belakang. */
function Gerobak({ color }: { color: string }) {
  return (
    <g>
      <ellipse cx={5.4} cy={0.7} rx={8.6} ry={1.8} fill="#0000002c" />
      {/* penjual berjalan mendorong dari belakang */}
      <g transform="translate(-1.6,0) scale(0.86)">
        <path class="leg r" d="M0.1 -5.6 L1.5 -5.6 L1.8 -0.6 L0.2 -0.6 Z" fill="#344052" opacity={0.85} />
        <path class="leg l" d="M-1.4 -5.6 L0 -5.6 L0.2 -0.6 L-1.4 -0.6 Z" fill="#344052" />
        <g class="torso-bob">
          <path d="M-2 -11.4 q0 -1.1 2 -1.2 q2 0.1 2 1.2 v6.2 h-4 Z" fill="#f3efe4" />
          <path d="M0.8 -10.5 L4.6 -8.8" stroke="#e4b082" stroke-width={1.25} stroke-linecap="round" />
          <ellipse cx={0.2} cy={-14.2} rx={1.85} ry={2.1} fill="#e4b082" />
          <path d="M-1.8 -14.8 q2 -2.8 4 0 l1.4 0.4 h-5.4 z" fill="#3a4c61" />
        </g>
      </g>
      {/* gerobak kayu + etalase kaca + mangkuk & uap */}
      <g class="torso-bob">
        <line x1={1.8} y1={-7.8} x2={3.8} y2={-7.6} stroke="#6b4a33" stroke-width={0.9} stroke-linecap="round" />
        <rect x={3.4} y={-9.2} width={9.6} height={6.5} rx={0.9} fill="#a87046" stroke="#684329" stroke-width={0.55} />
        <line x1={3.6} y1={-5.2} x2={12.8} y2={-5.2} stroke="#7c5030" stroke-width={0.5} />
        {/* etalase kaca dengan mangkuk bakso/mie */}
        <rect x={4.1} y={-8.7} width={8.2} height={3.1} rx={0.4} fill="#d7eff7" stroke="#6c8fa1" stroke-width={0.4} />
        <path d="M5.1 -6.2 h2.4 a1.2 1.1 0 0 1 -2.4 0 Z" fill="#ffffff" />
        <path d="M8.6 -6.2 h2.6 a1.3 1.1 0 0 1 -2.6 0 Z" fill="#e8794f" />
        <path class="steam" d="M6.3 -9.4 q0.6 -1.4 0 -2.6" fill="none" stroke="#ffffffcc" stroke-width={0.7} stroke-linecap="round" />
        <path class="steam" d="M9.8 -9.6 q0.6 -1.4 0 -2.6" fill="none" stroke="#ffffffcc" stroke-width={0.7} stroke-linecap="round" style={{ animationDelay: '0.7s' }} />
        {/* roda berjari-jari */}
        <circle cx={5.8} cy={-1.8} r={1.9} fill="#252930" /><circle cx={5.8} cy={-1.8} r={0.75} fill="#cbd4dc" />
        <circle cx={11.2} cy={-1.8} r={1.9} fill="#252930" /><circle cx={11.2} cy={-1.8} r={0.75} fill="#cbd4dc" />
        {/* payung tenda */}
        <line x1={8.2} y1={-9.2} x2={8.2} y2={-17.2} stroke="#4a525c" stroke-width={0.85} />
        <path d="M0.6 -15.6 q7.6 -6.8 15.2 0 Z" fill={color} stroke="#ffffffcc" stroke-width={0.55} />
        <path d="M4.8 -15.6 q3.4 -5.4 6.8 0 Z" fill="#ffffff40" />
      </g>
    </g>
  );
}

/** Satu orang berproporsi realistis: kontur bahu, lengan-kaki terartikulasi, wajah ekspresif, gaya rambut/hijab berlapis, dan detail peran. */
function PersonBody({ w, raining }: { w: Walker; raining: boolean }) {
  const h = hashStr(w.who?.id ?? w.id);
  const skin = SKINS[h % SKINS.length]!;
  const hair = HAIRS[(h >> 2) % HAIRS.length]!;
  const pants = w.kind === 'siswa' ? '#b83227' : w.kind === 'ojol' ? '#232c38' : w.kind === 'guard' ? '#1f2d3d' : PANTS[(h >> 4) % PANTS.length]!;
  const shoe = w.kind === 'siswa' ? '#1d2026' : SHOES[(h >> 7) % SHOES.length]!;
  const female = w.who ? w.who.female : (h >> 6) % 2 === 0;
  const hijab = w.who ? w.who.hijab : female && (h >> 8) % 3 !== 0;
  const hijabColor = w.shirt === '#f6d36b' ? '#7b5ba6' : HIJABS[(h >> 10) % HIJABS.length]!;
  const cap = !female && !w.kind && (h >> 9) % 4 === 0;
  const glasses = (h >> 13) % 5 === 0;
  const bag = w.kind === 'siswa' || w.kind === 'mahasiswa' || (!w.kind && (h >> 11) % 2 === 0);
  const longSkirt = female && (hijab || (h >> 12) % 2 === 0);
  const hairStyle = (h >> 14) % 3;
  const jacket = !w.kind && (h >> 15) % 3 === 0;

  return (
    <g>
      <ellipse class="step-shadow" cx={0} cy={0.7} rx={3.7} ry={1.35} fill="#0000002d" />

      {/* kaki belakang & depan (terartikulasi lengkap dengan sepatu bersol) */}
      {longSkirt ? (
        <>
          <g class="leg r">
            <rect x={0.2} y={-2.5} width={1.3} height={2.1} rx={0.4} fill={skin} opacity={0.85} />
            <path d="M0 -0.8 h2.1 q0.5 0 0.5 0.5 v0.3 h-2.6 Z" fill={shoe} />
          </g>
          <g class="leg l">
            <rect x={-1.4} y={-2.5} width={1.3} height={2.1} rx={0.4} fill={skin} />
            <path d="M-1.5 -0.8 h2.1 q0.5 0 0.5 0.5 v0.3 h-2.6 Z" fill={shoe} />
          </g>
          <path d="M-2.2 -6.4 H2.2 L3.1 -1.2 Q0 -0.7 -3.1 -1.2 Z" fill={pants} />
          <path d="M0.4 -6.4 H2.2 L3.1 -1.2 L0.8 -1.0 Z" fill="#00000018" />
        </>
      ) : (
        <>
          <g class="leg r">
            <path d="M0.1 -6.3 L1.7 -6.3 L1.9 -1.0 L0.4 -1.0 Z" fill={pants} opacity={0.84} />
            <path d="M0.2 -1.2 h2.1 q0.6 0 0.6 0.6 v0.45 h-2.7 Z" fill={shoe} />
            <line x1={0.2} y1={-0.2} x2={2.8} y2={-0.2} stroke="#eceff3" stroke-width={0.35} />
          </g>
          <g class="leg l">
            <path d="M-1.7 -6.3 L-0.1 -6.3 L0.1 -1.0 L-1.5 -1.0 Z" fill={pants} />
            <path d="M-1.6 -1.2 h2.1 q0.6 0 0.6 0.6 v0.45 h-2.7 Z" fill={shoe} />
            <line x1={-1.6} y1={-0.2} x2={1.0} y2={-0.2} stroke="#eceff3" stroke-width={0.35} />
          </g>
        </>
      )}

      {/* tubuh atas, lengan, kepala (ikut gerak langkah & napas halus saat diam) */}
      <g class="torso-bob">
        {/* tas ransel di punggung (sisi belakang -x) */}
        {bag && (
          <g>
            <rect x={-3.5} y={-11.1} width={2.1} height={4.5} rx={0.85} fill={w.kind === 'siswa' ? '#2c5d8a' : '#6e4d37'} stroke="#0003" stroke-width={0.28} />
            <rect x={-3.3} y={-9.0} width={1.5} height={1.6} rx={0.4} fill="#0000001c" />
          </g>
        )}

        {/* lengan belakang */}
        <g class="arm r">
          <path d="M1.4 -11.4 L2.4 -8.8" stroke={w.shirt} stroke-width={1.45} stroke-linecap="round" opacity={0.88} />
          <path d="M2.4 -8.8 L2.9 -6.8" stroke={skin} stroke-width={1.1} stroke-linecap="round" opacity={0.9} />
          <circle cx={3.0} cy={-6.6} r={0.58} fill={skin} />
        </g>

        {/* badan berkontur bahu & pinggang */}
        <path d="M-2.3 -11.4 Q-2.2 -12.6 0 -12.6 Q2.2 -12.6 2.3 -11.4 L2.1 -6.1 H-2.1 Z" fill={w.shirt} />
        {/* bayangan sisi & kilau kain */}
        <path d="M-2.3 -11.4 Q-2.2 -12.4 -0.6 -12.6 L-0.8 -6.1 H-2.1 Z" fill="#00000018" />
        <path d="M0.4 -12.2 Q1.6 -12.0 1.8 -10.8 L1.6 -6.8 H0.5 Z" fill="#ffffff18" />
        {/* garis pinggang / ikat pinggang */}
        <rect x={-2.1} y={-6.6} width={4.2} height={0.65} fill="#1f252d" opacity={0.7} />
        {/* detail kerah / jaket / seragam */}
        {jacket && <path d="M-1.1 -12.5 L0 -10.2 L1.1 -12.5" fill="none" stroke="#ffffffaa" stroke-width={0.55} />}
        {w.kind === 'siswa' && (
          <>
            <path d="M-1.2 -12.5 L0 -10.6 L1.2 -12.5 Z" fill="#e8eef3" />
            <path d="M-0.25 -11.2 L0.25 -11.2 L0.45 -8.5 L0 -8.0 L-0.45 -8.5 Z" fill="#b83227" />
          </>
        )}
        {w.kind === 'ojol' && (
          <>
            <path d="M-2.3 -11.4 Q-2.2 -12.6 0 -12.6 Q2.2 -12.6 2.3 -11.4 v1.8 h-4.6 Z" fill="#18222a" />
            <rect x={-2.2} y={-9.2} width={4.4} height={0.95} fill="#7ce5b6" />
          </>
        )}
        {w.who?.role === 'juragan' && (
          <>
            <path d="M-2.2 -12.2 H2.2 L2.5 -6.1 H-2.5 Z" fill="#f7e7c1" opacity={0.92} />
            <path d="M-1.2 -12.3 L0 -10.1 L1.2 -12.3" fill="none" stroke="#8a5a3c" stroke-width={0.6} />
            <line x1={0} y1={-10.1} x2={0} y2={-6.3} stroke="#b68947" stroke-width={0.5} />
          </>
        )}

        {/* lengan depan (lengan baju + lengan bawah kulit + tangan) */}
        <g class="arm l">
          <path d="M-1.5 -11.4 L-2.4 -8.8" stroke={w.shirt} stroke-width={1.5} stroke-linecap="round" />
          <path d="M-2.4 -8.8 L-2.1 -6.7" stroke={skin} stroke-width={1.1} stroke-linecap="round" />
          <circle cx={-2.05} cy={-6.5} r={0.6} fill={skin} />
        </g>

        {/* leher dengan bayangan dagu */}
        <rect x={-0.65} y={-13.6} width={1.3} height={1.4} rx={0.45} fill={skin} />
        <rect x={-0.65} y={-13.6} width={1.3} height={0.45} fill="#0000001e" />

        {/* rambut belakang / lapisan jilbab */}
        {female && !hijab && (
          hairStyle === 0
            ? <path d="M-2.4 -15.6 q-0.7 2.2 -0.2 4.3 h1.7 v-4.1 Z" fill={hair} />
            : <ellipse cx={-2.4} cy={-15.2} rx={1.1} ry={1.4} fill={hair} />
        )}
        {hijab && (
          <path d="M-2.55 -15.5 q0 -3.2 2.55 -3.2 q2.55 0 2.55 3.2 q0 2.8 -0.8 4.2 q-1.75 0.9 -3.5 0 q-0.8 -1.4 -0.8 -4.2 Z" fill={hijabColor} stroke="#0000001f" stroke-width={0.28} />
        )}

        {/* kepala oval realistis, telinga & wajah ekspresif */}
        {!hijab && <circle cx={-1.95} cy={-15.4} r={0.55} fill={skin} />}
        <ellipse cx={0.15} cy={-15.6} rx={2.05} ry={2.35} fill={skin} />
        {/* bayangan sisi wajah & rona pipi halus */}
        <path d="M-1.8 -15.9 a2.05 2.35 0 0 0 1.4 2.5 a2.2 2.4 0 0 1 -1.4 -2.5 Z" fill="#00000012" />
        <ellipse cx={1.15} cy={-14.8} rx={0.55} ry={0.3} fill="#e08070" opacity={0.3} />

        {/* mata, alis, senyum */}
        <path d="M-0.3 -16.35 h0.75 M0.95 -16.35 h0.75" stroke="#2a1d15" stroke-width={0.32} stroke-linecap="round" />
        <g class="eye-blink">
          <circle cx={0.1} cy={-15.55} r={0.34} fill="#1f1c1a" />
          <circle cx={1.3} cy={-15.55} r={0.34} fill="#1f1c1a" />
          <circle cx={0.2} cy={-15.66} r={0.11} fill="#fff" />
          <circle cx={1.4} cy={-15.66} r={0.11} fill="#fff" />
        </g>
        <path d="M0.35 -14.35 q0.45 0.42 0.9 0" fill="none" stroke="#8a523c" stroke-width={0.35} stroke-linecap="round" />

        {glasses && (
          <g fill="none" stroke="#2b2f36" stroke-width={0.32}>
            <rect x={-0.45} y={-16.05} width={1.1} height={0.95} rx={0.25} />
            <rect x={0.78} y={-16.05} width={1.1} height={0.95} rx={0.25} />
            <line x1={0.65} y1={-15.6} x2={0.78} y2={-15.6} />
          </g>
        )}

        {/* rambut atas berlapis / lipatan hijab depan */}
        {hijab ? (
          <>
            <path d="M-1.75 -16.6 q1.8 -1.6 3.7 -0.1" fill="none" stroke="#fffaf0" stroke-width={0.45} opacity={0.72} />
            <path d="M-2.2 -15.8 q2.2 -3.3 4.5 -0.2 q-2.2 -1.2 -4.5 0.2 Z" fill={hijabColor} />
            <path d="M-1.6 -12.6 q1.6 0.9 3.2 -0.2" fill="none" stroke="#0000001c" stroke-width={0.35} />
          </>
        ) : (
          <>
            <path
              d={
                female
                  ? 'M-2.25 -15.8 q0.3 -2.9 2.4 -2.8 q2.1 0.1 2.2 2.5 q-1.2 -1.1 -2.3 -0.5 q-1.2 -0.6 -2.3 0.8 Z'
                  : hairStyle === 1
                    ? 'M-2.15 -15.9 q0.2 -2.8 2.3 -2.7 q2.1 0.1 2.1 2.1 q-1.4 -0.9 -2.5 -0.3 q-1.0 -0.4 -1.9 0.9 Z'
                    : 'M-2.1 -15.7 q0.1 -2.7 2.2 -2.6 q2.0 0.1 2.1 1.9 q-1.5 -0.7 -4.3 0.7 Z'
              }
              fill={hair}
            />
            <path d="M-0.9 -17.7 q1.2 -0.5 2.2 0.2" fill="none" stroke="#ffffff33" stroke-width={0.4} stroke-linecap="round" />
          </>
        )}

        {cap && (
          <g>
            <path d="M-2.2 -16.6 q2.2 -2.5 4.4 0 l1.5 0.45 h-5.9 z" fill="#2c5985" />
            <line x1={-1.6} y1={-16.5} x2={2.2} y2={-16.5} stroke="#ffffff40" stroke-width={0.35} />
          </g>
        )}

        {/* perlengkapan khusus sesuai peran */}
        {w.who?.role === 'calon' && (
          <g>
            <rect x={3.2} y={-5.8} width={4.6} height={4.7} rx={0.7} fill="#8a5a3c" stroke="#5a3a24" stroke-width={0.45} />
            <line x1={3.4} y1={-3.5} x2={7.6} y2={-3.5} stroke="#5a3a24" stroke-width={0.35} />
            <rect x={4.4} y={-7.0} width={2.2} height={1.4} rx={0.5} fill="none" stroke="#5a3a24" stroke-width={0.45} />
            <circle cx={4.1} cy={-0.9} r={0.55} fill="#23272e" /><circle cx={6.9} cy={-0.9} r={0.55} fill="#23272e" />
          </g>
        )}
        {w.who && w.who.role !== 'juragan' && w.who.role !== 'staff' && (
          <circle cx={0.15} cy={-20.4} r={1.45} fill={w.who.mood === 'ok' ? '#3ddc84' : w.who.mood === 'meh' ? '#ffcf3d' : '#ff5d4d'} stroke="#fff" stroke-width={0.55} />
        )}
        {w.kind === 'ojol' && (
          <g>
            <path d="M-2.3 -16.2 q2.4 -3.2 4.8 0 v1.2 h-4.8 z" fill="#1b8a4b" stroke="#0003" stroke-width={0.3} />
            <rect x={0.4} y={-16.2} width={2.0} height={1.0} rx={0.3} fill="#1f2833" opacity={0.85} />
            <g transform="translate(7.4,0)">
              <ellipse cx={0} cy={0.8} rx={6.8} ry={1.9} fill="#0000002c" />
              <circle cx={-4.6} cy={-1.8} r={1.9} fill="#1f2329" /><circle cx={-4.6} cy={-1.8} r={0.75} fill="#cbd4dc" />
              <circle cx={4.6} cy={-1.8} r={1.9} fill="#1f2329" /><circle cx={4.6} cy={-1.8} r={0.75} fill="#cbd4dc" />
              <path d="M-4.6 -2 L-1.8 -5.8 H3.1 L5.2 -2.5 Z" fill="#1f8f4f" stroke="#0003" stroke-width={0.4} />
              <rect x={-2.5} y={-7.1} width={4.2} height={1.6} rx={0.8} fill="#252a32" />
              <line x1={3.0} y1={-5.8} x2={4.1} y2={-8.8} stroke="#4a525c" stroke-width={0.85} />
              <circle cx={4.8} cy={-5.3} r={0.75} fill="#ffe9a0" />
              <rect x={-6.4} y={-8.8} width={4.4} height={3.5} rx={0.6} fill="#1b8a4b" stroke="#115c31" stroke-width={0.35} />
            </g>
          </g>
        )}
        {w.kind === 'guard' && (
          <g>
            <path d="M-2.3 -16.4 q2.4 -2.8 4.8 0 l1.5 0.45 h-7.4 z" fill="#223447" stroke="#0003" stroke-width={0.3} />
            <rect x={-0.3} y={-16.9} width={1.2} height={0.8} fill="#f4c95d" />
            <rect x={-1.4} y={-10.8} width={1.1} height={0.85} fill="#f4c95d" />
            <line class="tool-swing" x1={2.8} y1={-8.2} x2={5.8} y2={-4.8} stroke="#1c1c1c" stroke-width={0.95} stroke-linecap="round" />
          </g>
        )}
        {w.kind === 'cleaner' && (
          <g>
            <path d="M-2.3 -16.5 q2.4 -2.5 4.8 0 v0.85 h-4.8 z" fill="#f6efe0" stroke="#0002" stroke-width={0.3} />
            <g class="tool-swing sweep">
              <line x1={4.2} y1={-12.5} x2={6.5} y2={-1} stroke="#8a5a3c" stroke-width={0.9} stroke-linecap="round" />
              <path d="M5.1 -2.6 L8.7 -2.6 L9.5 -0.4 L4.5 -0.4 Z" fill="#d9b24c" stroke="#8a6a1c" stroke-width={0.3} />
            </g>
          </g>
        )}
        {w.kind === 'builder' && (
          <g>
            <path d="M-2.6 -16.5 q2.6 -3.5 5.2 0 v0.95 h-5.2 z" fill="#f4c20d" stroke="#0003" stroke-width={0.3} />
            <rect x={-2.2} y={-10.8} width={4.4} height={1.0} fill="#fff7d6" opacity={0.88} />
            <g class="tool-swing hammer">
              <line x1={3.4} y1={-8.8} x2={6.4} y2={-11.8} stroke="#6b4a33" stroke-width={0.9} stroke-linecap="round" />
              <rect x={5.2} y={-13.6} width={3.2} height={1.8} rx={0.3} fill="#7a828c" transform="rotate(-40 6.8 -12.7)" />
            </g>
          </g>
        )}
        {w.kind === 'manager' && (
          <g>
            <rect x={2.6} y={-10.2} width={3.6} height={4.6} rx={0.4} fill="#f4efe4" stroke="#6b4a33" stroke-width={0.4} />
            {[0, 1, 2].map((i) => <line key={i} x1={3.3} y1={-9 + i * 1.2} x2={5.5} y2={-9 + i * 1.2} stroke="#8a8a8a" stroke-width={0.35} />)}
            <path d="M-1.2 -12.4 L0 -10.0 L1.2 -12.4" fill="none" stroke="#ffffffcc" stroke-width={0.65} />
          </g>
        )}
        {w.kind === 'asongan' && (
          <g>
            <rect x={2.2} y={-8.8} width={6.4} height={3.6} rx={0.6} fill="#a06c45" stroke="#6b4a33" stroke-width={0.4} />
            {[0, 1, 2, 3].map((i) => <circle key={i} cx={3.4 + i * 1.5} cy={-9.7} r={0.95} fill={['#ff6b4a', '#ffd23f', '#3ddc84', '#5b9bd5'][i]} />)}
          </g>
        )}
        {raining && (
          <g>
            <line x1={1.6} y1={-9.2} x2={1.6} y2={-20.2} stroke="#4a525c" stroke-width={0.75} />
            <path d="M-5.4 -18.6 q7 -5.6 14 0 Z" fill={w.shirt} stroke="#ffffffbb" stroke-width={0.55} />
            <path d="M-1.2 -18.6 q2.8 -4.4 5.6 0 Z" fill="#ffffff2c" />
          </g>
        )}
      </g>
    </g>
  );
}

// ---- Gerak dan urutan kedalaman ----

interface Occluder { x: number; y: number; w: number; d: number; key: number }

/** Satu salinan pejalan yang hanya terlihat selama kakinya berada di rentang kedalaman [lo, hi). */
export interface WalkerBand { lo: number; hi: number; key: number }

const NEAR = 2.6;

/** Jarak terdekat (petak) antara persegi dan ruas garis a→b. */
function distToSegment(o: Occluder, a: [number, number], b: [number, number]): number {
  let best = Infinity;
  for (let i = 0; i <= 12; i++) {
    const px = a[0] + ((b[0] - a[0]) * i) / 12, py = a[1] + ((b[1] - a[1]) * i) / 12;
    const dx = Math.max(o.x - px, 0, px - (o.x + o.w)), dy = Math.max(o.y - py, 0, py - (o.y + o.d));
    best = Math.min(best, Math.hypot(dx, dy));
  }
  return best;
}

/**
 * Pembagi kedalaman untuk satu pejalan: kakinya (x+y) melewati kunci kedalaman benda tinggi di dekat jalurnya
 * (bangunan, pohon, kost). Tiap pita menjadi satu salinan yang digambar tepat di antara benda-benda itu, sehingga
 * pejalan tampak di belakang bangunan di sisi utara dan di depannya di sisi selatan, tidak lagi menembus dinding.
 */
export function walkerBands(w: Walker, occluders: Occluder[]): WalkerBand[] {
  const d0 = w.from[0] + w.from[1], d1 = w.to[0] + w.to[1];
  const lo = Math.min(d0, d1), hi = Math.max(d0, d1);
  const cuts = [...new Set(occluders.filter((o) => distToSegment(o, w.from, w.to) <= NEAR && o.key > lo && o.key <= hi).map((o) => o.key))].sort((a, b) => a - b);
  const edges = [-Infinity, ...cuts, Infinity];
  const bands: WalkerBand[] = [];
  for (let i = 0; i < edges.length - 1; i++) {
    const a = edges[i]!, b = edges[i + 1]!;
    bands.push({ lo: a, hi: b, key: Number.isFinite(a) ? a + 0.001 : lo - 1 });
  }
  return bands;
}

interface Node { w: Walker; lo: number; hi: number; el: SVGGElement | null; flip: SVGGElement | null; shown: boolean; lastTx: string }
const nodes = new Map<string, Node>();
/** Badan tiap pejalan, digambar sekali di <defs>; salinan hanya memakainya lewat <use> (jauh lebih hemat simpul). */
const bodies = new Map<string, SVGGElement>();
const lastIdle = new Map<string, boolean>();
let cachedReduced: boolean | null = null;
const reduced = (): boolean => {
  if (cachedReduced !== null) return cachedReduced;
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  cachedReduced = mq.matches;
  mq.addEventListener?.('change', (e) => { cachedReduced = e.matches; });
  return cachedReduced;
};
let t0 = typeof performance !== 'undefined' ? performance.now() : 0;
let lastFlip = new Map<string, boolean>();

/** Posisi pejalan pada waktu `ms`: bolak-balik lurus dengan kecepatan tetap. */
export function walkerPosition(w: Walker, ms: number, origin = t0): { x: number; y: number; forward: boolean; u: number } {
  const elapsed = (ms - origin) / 1000 - w.delay;
  const cyc = (((elapsed / w.dur) % 2) + 2) % 2;
  const forward = cyc <= 1;
  const u = forward ? cyc : 2 - cyc;
  return { x: w.from[0] + (w.to[0] - w.from[0]) * u, y: w.from[1] + (w.to[1] - w.from[1]) * u, forward, u };
}

/**
 * Kehadiran pejalan statis berganti hanya di ujung jalurnya (tak ada orang yang tiba-tiba lenyap atau muncul di tengah trotoar).
 * `current` = keadaan tampil sekarang, `wanted` = yang diinginkan jam/keramaian, `u` = posisi di jalur (0..1).
 */
export function nextPresence(current: boolean | undefined, wanted: boolean, u: number): boolean {
  if (current === undefined) return wanted; // pertama kali: langsung sesuai keadaan, tanpa kedip
  if (current === wanted) return current;
  return u <= 0.04 || u >= 0.96 ? wanted : current;
}

const presence = new Map<string, boolean>();
onWorldChange(() => { nodes.clear(); bodies.clear(); lastIdle.clear(); lastFlip = new Map(); presence.clear(); });

/** Posisi sekali jalan pada waktu `ms`: null bila belum mulai atau sudah selesai dan hilang. */
export function onceStatus(w: Walker, ms: number): { x: number; y: number; moving: boolean } | null {
  const o = w.once!;
  const el = (ms - o.startMs) / 1000;
  if (el < 0) return null;
  if (el >= w.dur) return o.after === 'stay' ? { x: w.to[0], y: w.to[1], moving: false } : null;
  const u = el / w.dur;
  return { x: w.from[0] + (w.to[0] - w.from[0]) * u, y: w.from[1] + (w.to[1] - w.from[1]) * u, moving: true };
}

/** Apakah pejalan statis ini sedang "ada" di kota menurut jam dan keramaian. */
export function presentNow(w: Walker, hour: number, weekend: boolean, rain = clock.rain): boolean {
  if (w.who) return true;
  if (w.kind === 'siswa' && weekend) return false; // sekolah libur akhir pekan
  if (!inHours(hour, w.hours)) return false;
  if (quality.low && w.crowd !== undefined && w.crowd > 0.4) return false; // mode hemat: separuh pejalan lebih sedikit
  // saat hujan deras banyak orang berteduh di dalam: keramaian jalan turun
  return w.crowd === undefined || crowdAt(hour, weekend) * (1 - 0.6 * Math.min(1, rain)) >= w.crowd;
}

interface WalkerFrame { x: number; y: number; sx: number; sy: number; depth: number; right: boolean; moving: boolean; inScreen: boolean; tx: string }

/** Perbarui semua salinan pejalan: geser, balik arah hadap, dan tampilkan hanya salinan yang kedalamannya sesuai. */
export function tickWalkers(ms: number): void {
  const still = reduced();
  // Hitung posisi tiap pejalan sekali saja per frame (bukan berulang untuk tiap pita kedalaman).
  const frameCache = new Map<string, WalkerFrame | null>();
  for (const n of nodes.values()) {
    if (!n.el) continue;
    const w = n.w;
    let st = frameCache.get(w.id);
    if (st === undefined) {
      let x: number, y: number, right: boolean, moving = true;
      let active = true;
      if (w.idle) {
        if (!presentNow(w, clock.hour, clock.weekend)) active = false;
        else { x = w.from[0]; y = w.from[1]; right = (w.face ?? 1) > 0; moving = false; }
      } else if (w.once) {
        const os = onceStatus(w, ms);
        if (!os) active = false;
        else { x = os.x; y = os.y; moving = os.moving; right = w.to[0] - w.from[0] - (w.to[1] - w.from[1]) >= 0; }
      } else {
        const p = walkerPosition(w, still ? t0 + (w.dur * 0.5 + w.delay) * 1000 : ms);
        const shown = nextPresence(presence.get(w.id), presentNow(w, clock.hour, clock.weekend), p.u);
        presence.set(w.id, shown);
        if (!shown) active = false;
        else {
          x = p.x; y = p.y;
          right = (w.to[0] - w.from[0] - (w.to[1] - w.from[1])) * (p.forward ? 1 : -1) >= 0;
        }
      }
      if (!active) {
        st = null;
      } else {
        const s = project(x!, y!);
        const inScreen = inView(s.sx, s.sy);
        st = {
          x: x!, y: y!, sx: s.sx, sy: s.sy,
          depth: x! + y!, right: right!, moving, inScreen,
          tx: inScreen ? `translate(${s.sx.toFixed(1)},${s.sy.toFixed(1)})` : '',
        };
      }
      frameCache.set(w.id, st);
    }
    if (!st || !st.inScreen || st.depth < n.lo || st.depth >= n.hi) {
      if (n.shown) { n.el.style.display = 'none'; n.shown = false; }
      continue;
    }
    if (!n.shown) { n.el.style.display = ''; n.shown = true; }
    if (n.lastTx !== st.tx) {
      n.el.setAttribute('transform', st.tx);
      n.lastTx = st.tx;
    }
    const flipKey = n.w.id + n.lo;
    if (n.flip && lastFlip.get(flipKey) !== st.right) {
      n.flip.setAttribute('transform', st.right ? '' : 'scale(-1,1)');
      lastFlip.set(flipKey, st.right);
    }
    const wantIdle = !st.moving;
    if (lastIdle.get(w.id) !== wantIdle) {
      bodies.get(w.id)?.classList.toggle('idle', wantIdle);
      lastIdle.set(w.id, wantIdle);
    }
  }
}

/** Badan pejalan (ditaruh di <defs>): ayunan kaki dan lompatan kecil berjalan di sini, dibagi semua salinan. */
function WalkerBody({ w, raining }: { w: Walker; raining: boolean }): JSX.Element {
  return (
    <g id={`wk_${w.id}`} class="step idle" ref={(el: SVGGElement | null) => { if (el) { bodies.set(w.id, el); lastIdle.set(w.id, true); } else { bodies.delete(w.id); lastIdle.delete(w.id); } }}>
      <g transform={`scale(${PERSON_SCALE})`}>
        {w.kind === 'ondel' ? <Ondel color={w.shirt} /> : w.kind === 'pedagang' ? <Gerobak color={w.shirt} /> : <PersonBody w={w} raining={raining} />}
      </g>
    </g>
  );
}

/** Satu salinan: hanya pemakai badan lewat <use>; elemennya disimpan di registri supaya `tickWalkers` bisa menggeraknya. */
function WalkerClone({ w, band }: { w: Walker; band: WalkerBand }): JSX.Element {
  const id = `${w.id}@${band.lo}`;
  return (
    <g
      ref={(el: SVGGElement | null) => {
        if (el) nodes.set(id, { w, lo: band.lo, hi: band.hi, el, flip: el.querySelector(':scope > g.flip') as SVGGElement | null, shown: false, lastTx: '' });
        else nodes.delete(id);
      }}
      pointer-events={w.who ? 'all' : 'none'}
      class={w.who ? 'tap' : undefined}
      style="display:none"
      onClick={w.who ? () => { if (!walkerGesture.moved) walkerHandlers.onWho(w.who!); } : undefined}
    >
      {w.who && <title>{w.who.name}</title>}
      {w.who && <circle cx={0} cy={-6} r={8} fill="#ffffff01" />}
      <g class="flip"><use href={`#wk_${w.id}`} /></g>
    </g>
  );
}

/** Semua salinan pejalan sebagai benda berdiri (disisipkan ke daftar terurut kedalaman) dan badan-badannya untuk <defs>. */
export function walkerItems(occluders: Occluder[], raining: boolean, dynamic: Walker[] = []): { items: { key: number; el: JSX.Element }[]; defs: JSX.Element[] } {
  lastFlip = new Map();
  const items: { key: number; el: JSX.Element }[] = [];
  const defs: JSX.Element[] = [];
  const seen = new Set<string>();
  for (const w of [...WALKERS, ...dynamic]) {
    if (!seen.has(w.id)) { seen.add(w.id); defs.push(<WalkerBody key={`wb_${w.id}`} w={w} raining={raining} />); }
    for (const band of walkerBands(w, occluders)) items.push({ key: band.key, el: <WalkerClone key={`${w.id}@${band.lo}`} w={w} band={band} /> });
  }
  return { items, defs };
}
