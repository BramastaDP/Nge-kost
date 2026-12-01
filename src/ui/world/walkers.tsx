import { inView } from './viewport';
import type { JSX } from 'preact';
import { project } from '../../engine/iso';
import { WALKERS, type Walker } from '../../data/world';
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

/** Skala tubuh: orang setinggi ±1,7 m ≈ 10 px, sedikit lebih rendah dari daun pintu (10,5) dan sebanding dengan mobil. */
const PERSON_SCALE = 0.78;

const SKINS = ['#e7b48a', '#d9a066', '#c68642', '#f1c9a0'] as const;
const HAIRS = ['#2b2420', '#4a3222', '#1d1d22', '#3a2a1e'] as const;
const PANTS = ['#3d4655', '#2f3743', '#4a5a73', '#5a4a3a', '#26303d'] as const;

/** Ondel-ondel Betawi: boneka raksasa bertopeng merah dengan mahkota kembang kelapa, dipikul orang di dalamnya. */
function Ondel({ color }: { color: string }) {
  return (
    <g transform="scale(0.62)">
      <ellipse cx={4.5} cy={0.8} rx={5.2} ry={1.5} fill="#0000002c" />
      <path d="M-1 -17 L-3.4 -2 H12.4 L10 -17 Z" fill="#c0392b" />
      <path d="M0.2 -15 L-1.6 -4 H10.6 L8.8 -15 Z" fill="#f2c94c" opacity={0.55} />
      <rect x={-1.2} y={-9} width={12.4} height={1.2} fill="#f2c94c" />
      <circle cx={4.5} cy={-23} r={6.2} fill={color} stroke="#7a1a12" stroke-width={0.7} />
      <circle cx={2.4} cy={-23.4} r={1.1} fill="#fff" /><circle cx={6.6} cy={-23.4} r={1.1} fill="#fff" />
      <circle cx={2.4} cy={-23.4} r={0.5} fill="#222" /><circle cx={6.6} cy={-23.4} r={0.5} fill="#222" />
      <path d="M2 -20.2 q2.5 2 5 0" stroke="#fff" stroke-width={0.9} fill="none" />
      <path d="M-1.5 -27 L1 -34 L3 -28 L4.5 -36 L6 -28 L8 -34 L10.5 -27 Z" fill="#f4e9c1" stroke="#c9a23a" stroke-width={0.6} />
    </g>
  );
}

/** Pedagang keliling mendorong gerobak beratap payung. */
function Gerobak({ color }: { color: string }) {
  return (
    <g>
      <ellipse cx={7.5} cy={0.6} rx={6.4} ry={1.6} fill="#0000002c" />
      <rect x={3.6} y={-8} width={9} height={5.4} rx={0.8} fill="#a06c45" stroke="#6b4a33" stroke-width={0.6} />
      <rect x={4.4} y={-7.2} width={7.4} height={2} fill="#e9d8b2" />
      <circle cx={6} cy={-1.8} r={1.7} fill="#2b2f36" /><circle cx={11.2} cy={-1.8} r={1.7} fill="#2b2f36" />
      <line x1={8.2} y1={-8} x2={8.2} y2={-16} stroke="#4a525c" stroke-width={0.8} />
      <path d="M1 -14.6 q7.2 -6.4 14.4 0 Z" fill={color} stroke="#ffffffaa" stroke-width={0.6} />
    </g>
  );
}

/** Satu orang: warna kulit, rambut, jilbab/topi, dan celana beragam menurut id-nya. */
function PersonBody({ w, raining }: { w: Walker; raining: boolean }) {
  const h = hashStr(w.who?.id ?? w.id);
  const skin = SKINS[h % SKINS.length]!;
  const hair = HAIRS[(h >> 2) % HAIRS.length]!;
  const pants = w.kind === 'siswa' ? '#c0392b' : w.kind === 'ojol' ? '#26303d' : PANTS[(h >> 4) % PANTS.length]!;
  const female = w.who ? w.who.female : (h >> 6) % 2 === 0;
  const hijab = w.who ? w.who.hijab : female && (h >> 8) % 3 !== 0;
  const cap = !female && (h >> 9) % 4 === 0;
  const bag = w.kind === 'siswa' || (h >> 11) % 2 === 0;
  return (
    <g>
      <ellipse cx={0} cy={0.6} rx={3.3} ry={1.2} fill="#0000002c" />
      {bag && <rect x={-3.2} y={-9.5} width={1.8} height={4} rx={0.6} fill="#6b4a33" />}
      {/* kaki & sepatu (rok panjang untuk sebagian perempuan) */}
      {female && (h >> 12) % 2 === 0 ? (
        <path d="M-2.4 -5.4 H2.4 L3 -0.6 H-3 Z" fill={pants} />
      ) : (
        <>
          <rect class="leg l" x={-1.6} y={-5.2} width={1.3} height={4.6} rx={0.5} fill={pants} />
          <rect class="leg r" x={0.4} y={-5.2} width={1.3} height={4.6} rx={0.5} fill={pants} opacity={0.88} />
        </>
      )}
      <ellipse cx={-1} cy={-0.3} rx={1.1} ry={0.55} fill="#222" />
      <ellipse cx={1.1} cy={-0.3} rx={1.1} ry={0.55} fill="#222" />
      {/* badan & lengan */}
      <line class="arm l" x1={-1.8} y1={-9.8} x2={-2.9} y2={-6.3} stroke={w.shirt} stroke-width={1.3} stroke-linecap="round" />
      <rect x={-2.3} y={-10.8} width={4.6} height={6.2} rx={1.7} fill={w.shirt} />
      <line class="arm r" x1={1.8} y1={-9.8} x2={2.9} y2={-6.4} stroke={w.shirt} stroke-width={1.3} stroke-linecap="round" />
      {/* kepala */}
      <rect x={-0.7} y={-11.8} width={1.4} height={1.4} fill={skin} />
      <circle cx={0} cy={-13.2} r={2.2} fill={skin} />
      {hijab ? (
        <path d="M-2.5 -13 q0 -3.6 2.5 -3.6 q2.5 0 2.5 3.6 q0 2.4 -0.6 3.6 H-1.9 q-0.6 -1.2 -0.6 -3.6 Z" fill={w.shirt === '#f6d36b' ? '#8e6bbf' : '#f4efe4'} stroke="#0002" stroke-width={0.3} />
      ) : (
        <path d={female ? 'M-2.4 -13.4 q2.4 -3.8 4.8 0 v2.8 h-1 v-2 h-2.8 v2 h-1 z' : 'M-2.2 -13.6 q2.2 -3.4 4.4 0 z'} fill={hair} />
      )}
      {hijab && <circle cx={0.4} cy={-13} r={1.5} fill={skin} />}
      {cap && <path d="M-2.4 -14 q2.4 -2.6 4.8 0 l1.6 0.6 h-6.4 z" fill="#2f5d8a" />}
      {w.who?.role === 'calon' && (
        <g>
          <rect x={3.2} y={-5.4} width={4.6} height={4.4} rx={0.6} fill="#8a5a3c" stroke="#5a3a24" stroke-width={0.5} />
          <rect x={4.4} y={-6.4} width={2.2} height={1.2} rx={0.5} fill="none" stroke="#5a3a24" stroke-width={0.5} />
        </g>
      )}
      {w.who?.role === 'juragan' && <path d="M-2.3 -10.8 H2.3 L2.8 -5.6 H-2.8 Z" fill="#fff6e0" opacity={0.92} />}
      {w.who && w.who.role !== 'juragan' && w.who.role !== 'staff' && (
        <circle cx={0} cy={-18.4} r={1.5} fill={w.who.mood === 'ok' ? '#3ddc84' : w.who.mood === 'meh' ? '#ffcf3d' : '#ff5d4d'} stroke="#fff" stroke-width={0.6} />
      )}
      {w.kind === 'ojol' && (
        <g>
          <path d="M-2.4 -15 q2.4 -3.6 4.8 0 v1.2 h-4.8 z" fill="#1f8f4f" stroke="#0003" stroke-width={0.3} />
          <g transform="translate(7,0)">
            <ellipse cx={0} cy={0.8} rx={6.5} ry={1.8} fill="#0000002c" />
            <circle cx={-4.6} cy={-1.6} r={1.8} fill="#1f2329" /><circle cx={4.6} cy={-1.6} r={1.8} fill="#1f2329" />
            <path d="M-4.6 -1.8 L-1.8 -5.4 H3 L5 -2.4 Z" fill="#1f8f4f" stroke="#0003" stroke-width={0.4} />
            <rect x={-2.4} y={-6.8} width={4} height={1.6} rx={0.8} fill="#2b2f36" />
            <rect x={-6.4} y={-8.4} width={4.4} height={3.4} rx={0.6} fill="#1f8f4f" />
          </g>
        </g>
      )}
      {w.kind === 'guard' && (
        <g>
          <path d="M-2.5 -14.2 q2.5 -3 5 0 l1.4 0.5 h-7.8 z" fill="#27384c" stroke="#0003" stroke-width={0.3} />
          <rect x={-0.7} y={-14.6} width={1.4} height={0.9} fill="#f4c95d" />
          <rect x={-1.6} y={-9.6} width={1.2} height={0.9} fill="#f4c95d" />
          <line class="tool-swing" x1={3} y1={-7.2} x2={5.8} y2={-4} stroke="#1c1c1c" stroke-width={0.9} stroke-linecap="round" />
        </g>
      )}
      {w.kind === 'cleaner' && (
        <g>
          <path d="M-2.4 -14.4 q2.4 -2.6 4.8 0 v0.9 h-4.8 z" fill="#f6efe0" stroke="#0002" stroke-width={0.3} />
          <g class="tool-swing sweep">
            <line x1={4.4} y1={-12} x2={6.6} y2={-1} stroke="#8a5a3c" stroke-width={0.9} stroke-linecap="round" />
            <path d="M5.2 -2.4 L8.6 -2.4 L9.4 -0.4 L4.6 -0.4 Z" fill="#d9b24c" stroke="#8a6a1c" stroke-width={0.3} />
          </g>
        </g>
      )}
      {w.kind === 'builder' && (
        <g>
          <path d="M-2.7 -14.4 q2.7 -3.6 5.4 0 v1 h-5.4 z" fill="#f4c20d" stroke="#0003" stroke-width={0.3} />
          <rect x={-2.3} y={-10.2} width={4.6} height={1.1} fill="#fff7d6" opacity={0.85} />
          <g class="tool-swing hammer">
            <line x1={3.6} y1={-8.4} x2={6.6} y2={-11.4} stroke="#6b4a33" stroke-width={0.9} stroke-linecap="round" />
            <rect x={5.4} y={-13.2} width={3.2} height={1.8} rx={0.3} fill="#7a828c" transform="rotate(-40 7 -12.3)" />
          </g>
        </g>
      )}
      {w.kind === 'manager' && (
        <g>
          <rect x={2.8} y={-9.2} width={3.6} height={4.6} rx={0.4} fill="#f4efe4" stroke="#6b4a33" stroke-width={0.4} />
          {[0, 1, 2].map((i) => <line key={i} x1={3.5} y1={-8 + i * 1.2} x2={5.7} y2={-8 + i * 1.2} stroke="#8a8a8a" stroke-width={0.35} />)}
          <rect x={-2.3} y={-9.4} width={4.6} height={0.9} fill="#fff" opacity={0.8} />
        </g>
      )}
      {w.kind === 'asongan' && (
        <g>
          <rect x={2.2} y={-8} width={6.4} height={3.6} rx={0.6} fill="#a06c45" stroke="#6b4a33" stroke-width={0.4} />
          {[0, 1, 2, 3].map((i) => <circle key={i} cx={3.4 + i * 1.5} cy={-8.9} r={0.9} fill={['#ff6b4a', '#ffd23f', '#3ddc84', '#5b9bd5'][i]} />)}
        </g>
      )}
      {raining && (
        <g>
          <line x1={1.6} y1={-8.5} x2={1.6} y2={-17.8} stroke="#4a525c" stroke-width={0.75} />
          <path d="M-5.2 -16.2 q6.8 -5.4 13.6 0 Z" fill={w.shirt} stroke="#ffffffaa" stroke-width={0.6} />
        </g>
      )}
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

interface Node { w: Walker; lo: number; hi: number; el: SVGGElement | null; flip: SVGGElement | null }
const nodes = new Map<string, Node>();
/** Badan tiap pejalan, digambar sekali di <defs>; salinan hanya memakainya lewat <use> (jauh lebih hemat simpul). */
const bodies = new Map<string, SVGGElement>();
const reduced = (): boolean => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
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

/** Perbarui semua salinan pejalan: geser, balik arah hadap, dan tampilkan hanya salinan yang kedalamannya sesuai. */
export function tickWalkers(ms: number): void {
  const still = reduced();
  for (const n of nodes.values()) {
    if (!n.el) continue;
    const w = n.w;
    let x: number, y: number, right: boolean, moving = true;
    if (w.idle) {
      if (!presentNow(w, clock.hour, clock.weekend)) { n.el.style.display = 'none'; continue; }
      x = w.from[0]; y = w.from[1]; right = (w.face ?? 1) > 0; moving = false;
    } else if (w.once) {
      const st = onceStatus(w, ms);
      if (!st) { n.el.style.display = 'none'; continue; }
      x = st.x; y = st.y; moving = st.moving;
      right = w.to[0] - w.from[0] - (w.to[1] - w.from[1]) >= 0;
    } else {
      const p = walkerPosition(w, still ? t0 + (w.dur * 0.5 + w.delay) * 1000 : ms); // gerak dikurangi: berdiri di tengah jalur
      const shown = nextPresence(presence.get(w.id), presentNow(w, clock.hour, clock.weekend), p.u);
      presence.set(w.id, shown);
      if (!shown) { n.el.style.display = 'none'; continue; }
      x = p.x; y = p.y;
      right = (w.to[0] - w.from[0] - (w.to[1] - w.from[1])) * (p.forward ? 1 : -1) >= 0;
    }
    const depth = x + y;
    const visible = depth >= n.lo && depth < n.hi;
    n.el.style.display = visible ? '' : 'none';
    if (!visible) continue;
    const s = project(x, y);
    if (!inView(s.sx, s.sy)) { n.el.style.display = 'none'; continue; } // di luar layar: tak digambar
    n.el.setAttribute('transform', `translate(${s.sx.toFixed(1)},${s.sy.toFixed(1)})`);
    if (n.flip && lastFlip.get(n.w.id + n.lo) !== right) {
      n.flip.setAttribute('transform', right ? '' : 'scale(-1,1)');
      lastFlip.set(n.w.id + n.lo, right);
    }
    bodies.get(w.id)?.classList.toggle('idle', !moving);
  }
}

/** Badan pejalan (ditaruh di <defs>): ayunan kaki dan lompatan kecil berjalan di sini, dibagi semua salinan. */
function WalkerBody({ w, raining }: { w: Walker; raining: boolean }): JSX.Element {
  return (
    <g id={`wk_${w.id}`} class="step idle" ref={(el: SVGGElement | null) => { if (el) bodies.set(w.id, el); else bodies.delete(w.id); }}>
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
        if (el) nodes.set(id, { w, lo: band.lo, hi: band.hi, el, flip: el.querySelector(':scope > g.flip') as SVGGElement | null });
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
