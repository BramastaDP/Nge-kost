import { useEffect, useRef, useState } from 'preact/hooks';
import { Icon } from './Icon';
import { img } from './kit';
import { stationText } from './sceneHelpers';
import { Gamer, lookOf } from './Gamer';
import { store, type Pop } from './store';
import type { Customer, Op, Station, WarnetState } from '../engine/types';
import { stationLabel } from '../engine/state';
import { ORDER_TTL, opOnShift } from '../engine/sim';
import { ITEMS, MAX_REGULAR } from '../data/catalog';
import { expandCost } from '../engine/commands';

const W = 390;
const COLS = 3;
const SW = 118; // lebar sprite bilik
const PITCH_Y = 124;
const WALL = 178;
const AISLE = 50; // lorong antara dinding dan baris bilik
const Y0 = WALL + AISLE;
/** Satuan vertikal yang ikut lebar ruangan (1 satuan = 1 px pada lebar 390). */
const px = (n: number): string => `calc(${n} * var(--u))`;
const hash = (id: string): number => { let h = 0; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0; return Math.abs(h); };
const variant = (id: string): string => ['', ' v1', ' v2', ' v3'][hash(id) % 4]!;

/** Posisi duduk (tengah-bawah bahu, % sprite 440×400) dan layar monitor per tingkat sprite. */
const SEAT: Record<string, { x: number; y: number; w: number }> = {
  bilik_1: { x: 77, y: 63, w: 40 }, bilik_2: { x: 78, y: 54, w: 36 }, bilik_3: { x: 76, y: 58, w: 36 }, bilik_vip: { x: 80, y: 56, w: 38 },
};
const SCREEN: Record<string, { x: number; y: number; w: number; h: number; r: number }> = {
  bilik_1: { x: 42, y: 14, w: 18, h: 15, r: 2 }, bilik_2: { x: 27, y: 9, w: 28, h: 27, r: 0 }, bilik_3: { x: 10, y: 13, w: 57, h: 27, r: 0 }, bilik_vip: { x: 17, y: 10, w: 41, h: 29, r: 0 },
};

const KIND_IMG: Record<string, string> = { pelajar: 'cust_pelajar', mahasiswa: 'cust_mahasiswa', gamer: 'cust_gamer', bocil: 'cust_bocil' };

export function roomHeight(count: number): number {
  return Y0 + Math.max(2, Math.ceil(count / COLS)) * PITCH_Y + 64;
}

function skyFor(h: number): { top: string; bot: string; night: boolean } {
  if (h >= 7 && h < 17) return { top: '#8fd3f8', bot: '#dff3ff', night: false };
  if (h === 5 || h === 6) return { top: '#ffb27a', bot: '#ffe6bd', night: false };
  if (h >= 17 && h <= 18) return { top: '#ff9a76', bot: '#ffd9a3', night: false };
  return { top: '#16224f', bot: '#35539a', night: true };
}

function OpFigure({ op, x, y, boss }: { op: Pick<Op, 'name' | 'stamina'>; x: number; y: number; boss?: boolean }) {
  const tired = op.stamina < 15;
  return (
    <div class="opfig" style={`left:${(x / W) * 100}%;top:${px(y)};width:${(30 / W) * 100}%`} aria-label={`${op.name} berjaga`}>
      <svg viewBox="0 0 30 46" aria-hidden="true">
        <rect x={6} y={18} width={18} height={20} rx={5} fill={boss ? '#f59e0b' : '#22c55e'} stroke="#1e293b" stroke-width={1.6} />
        <rect x={9} y={36} width={5} height={9} fill="#334155" /><rect x={16} y={36} width={5} height={9} fill="#334155" />
        <circle cx={15} cy={10} r={7.5} fill="#f2c9a0" stroke="#1e293b" stroke-width={1.6} />
        <path d="M7.5 9a7.5 7.5 0 0115 0c-3-3-12-3-15 0z" fill="#3b2a1f" />
        <path d="M6.5 11a8.5 8.5 0 0117 0" fill="none" stroke="#1e293b" stroke-width={1.8} />
        <rect x={4.5} y={9} width={3} height={5} rx={1.2} fill="#1e293b" />
        {tired ? <path d="M11 11h3M17 11h3" stroke="#1e293b" stroke-width={1.4} /> : <><circle cx={12} cy={11} r={1} fill="#1e293b" /><circle cx={18} cy={11} r={1} fill="#1e293b" /></>}
      </svg>
      {tired && <span class="zz">z<small>z</small></span>}
      {boss && <span class="nm">Juragan</span>}
    </div>
  );
}

function RoomBg({ s, H, vip }: { s: WarnetState; H: number; vip: boolean }) {
  const rainy = (s.day * 3 + Math.floor(s.hour / 6)) % 7 === 2 && s.hour >= 7 && s.hour < 19;
  const sk0 = skyFor(s.hour);
  const sk = rainy ? { top: '#8a97a8', bot: '#c3ccd6', night: sk0.night } : sk0;
  const rows = Math.max(1, Math.round((H - Y0 - 64) / PITCH_Y));
  const doorKey = s.stats.pelanggan * 3 + s.customers.length;
  const planks = [];
  for (let y = WALL + 10; y < H; y += 26) planks.push(<line key={y} x1={0} x2={W} y1={y} y2={y} stroke={vip ? '#a58bd0' : '#d9ab6c'} stroke-width={1.5} opacity={0.7} />);
  const has = (id: string) => s.decor.includes(id);
  const stars = [[132, 44], [160, 62], [214, 40], [246, 70], [178, 90], [140, 96]];
  const shelf = ITEMS.filter((i) => s.stock[i.id] > 0 || i.unlockLevel <= 1);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" class="room-bg" aria-hidden="true">
      <defs>
        <linearGradient id="skyg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color={sk.top} /><stop offset="1" stop-color={sk.bot} /></linearGradient>
        <radialGradient id="vig" cx="0.5" cy="0.5" r="0.75"><stop offset="0.55" stop-color="#3b2410" stop-opacity="0" /><stop offset="1" stop-color="#3b2410" stop-opacity="0.24" /></radialGradient>
      </defs>
      <rect width={W} height={WALL} fill={vip ? '#e9defa' : '#fff1d0'} />
      {Array.from({ length: 14 }, (_, i) => <rect key={i} x={i * 30} y={0} width={14} height={WALL} fill={vip ? '#dfd2f5' : '#ffe9bd'} opacity={0.6} />)}
      <rect y={WALL - 52} width={W} height={44} fill={vip ? '#d4c4ee' : '#f4d9a0'} />
      <rect y={WALL - 54} width={W} height={4} fill={vip ? '#8c6fc0' : '#d9a066'} stroke="#1e293b" stroke-width={1} />
      {Array.from({ length: 13 }, (_, i) => <line key={i} x1={i * 32 + 16} x2={i * 32 + 16} y1={WALL - 50} y2={WALL - 8} stroke={vip ? '#bfa9e3' : '#e6c487'} stroke-width={1.2} />)}
      <rect y={WALL - 8} width={W} height={10} fill={vip ? '#8c6fc0' : '#c58b52'} stroke="#1e293b" stroke-width={1.5} />
      <rect y={WALL + 2} width={W} height={H - WALL - 2} fill={vip ? '#c9b3ea' : '#ecc68c'} />
      {planks}
      {/* rak kantin */}
      {!vip && (
        <g>
          <rect x={6} y={16} width={106} height={86} rx={4} fill="#d9a066" stroke="#1e293b" stroke-width={2.5} />
          {[0, 1].map((r) => <rect key={r} x={10} y={50 + r * 26} width={98} height={5} fill="#a8692f" />)}
          <text x={59} y={13} text-anchor="middle" font-size={9} font-weight={700} fill="#1e293b" font-family="Fredoka Variable, sans-serif" opacity={0}>KANTIN</text>
          {shelf.map((it, i) => {
            const col = i % 2; const row = Math.floor(i / 2);
            const left = s.stock[it.id];
            return (
              <g key={it.id} opacity={left > 0 ? 1 : 0.35}>
                <image href={img(`item_${it.id}`)} x={14 + col * 48} y={22 + row * 26} width={26} height={26} />
                <rect x={36 + col * 48} y={44 + row * 26 - 4} width={16} height={10} rx={5} fill={left <= 4 ? '#fecaca' : '#fff'} stroke="#1e293b" stroke-width={1.2} />
                <text x={44 + col * 48} y={44 + row * 26 + 4} text-anchor="middle" font-size={8} font-weight={700} fill="#1e293b" font-family="JetBrains Mono Variable, monospace">{left}</text>
              </g>
            );
          })}
        </g>
      )}
      {/* jendela */}
      {[124, 204].map((x) => (
        <g key={x}>
          <rect x={x} y={30} width={66} height={76} rx={5} fill="url(#skyg)" stroke="#1e293b" stroke-width={2.5} />
          <path d={`M${x + 33} 30V106M${x} 68H${x + 66}`} stroke="#1e293b" stroke-width={2} />
          {!sk.night && s.hour >= 7 && s.hour < 17 && <ellipse cx={x + 20} cy={46} rx={12} ry={6} fill="#fff" opacity={0.85} />}
          {sk.night && <><circle cx={x + 50} cy={46} r={7} fill="#fde68a" />{stars.filter((p) => p[0]! > x && p[0]! < x + 66).map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={1.4} fill="#fff" />)}</>}
        </g>
      ))}
      {/* papan tarif (kapur) */}
      {!vip && (
        <g>
          <rect x={140} y={112} width={122} height={52} rx={4} fill="#24473a" stroke="#8a5a3c" stroke-width={3} />
          <text x={201} y={127} text-anchor="middle" font-size={9} fill="#e2e8f0" font-family="Fredoka Variable, sans-serif" letter-spacing="1.5">TARIF WARNET</text>
          <text x={201} y={146} text-anchor="middle" font-size={16} font-weight={700} fill="#fde68a" font-family="JetBrains Mono Variable, monospace">Rp {s.tariff.toLocaleString('id-ID')}<tspan font-size={8} fill="#e2e8f0">/jam</tspan></text>
          <text x={201} y={158} text-anchor="middle" font-size={8} fill="#bbf7d0" font-family="Plus Jakarta Sans Variable, sans-serif">{s.promos.begadang ? 'Begadang Rp 25rb' : s.promos.pelajar ? 'Paket Pelajar Rp 12rb' : 'Ada promo? Ketuk Promo'}</text>
        </g>
      )}
      {/* tirai jendela */}
      {[124, 204].map((x) => (
        <g key={x} opacity={0.88}>
          <path d={`M${x - 2} 28 L${x + 14} 28 Q${x + 6} 60 ${x + 12} 106 L${x - 2} 106z`} fill={vip ? '#a78bfa' : '#f87171'} stroke="#1e293b" stroke-width={1.5} />
          <path d={`M${x + 68} 28 L${x + 52} 28 Q${x + 60} 60 ${x + 54} 106 L${x + 68} 106z`} fill={vip ? '#a78bfa' : '#f87171'} stroke="#1e293b" stroke-width={1.5} />
        </g>
      ))}
      {/* pemandangan jalan di jendela */}
      <defs>{[124, 204].map((x, i) => <clipPath id={`wc${i}`} key={x}><rect x={x + 2} y={32} width={62} height={72} /></clipPath>)}</defs>
      {[124, 204].map((x, i) => (
        <g key={x} clip-path={`url(#wc${i})`}>
          <g class={`pass p${i}`}>
            <circle cx={x + 8} cy={92} r={3.2} fill={sk.night ? '#0b1230' : '#475569'} /><rect x={x + 5.5} y={95} width={5} height={9} rx={2} fill={sk.night ? '#0b1230' : '#64748b'} />
          </g>
          {i === 1 && <g class="pass bike"><rect x={x + 6} y={94} width={12} height={4} rx={2} fill={sk.night ? '#0b1230' : '#dc2626'} /><circle cx={x + 8} cy={100} r={3} fill="#1e293b" /><circle cx={x + 17} cy={100} r={3} fill="#1e293b" /></g>}
        </g>
      ))}
      {/* hujan di jendela */}
      {rainy && [124, 204].map((x, i) => (
        <g key={x} clip-path={`url(#wc${i})`} class="rain" stroke="#e2e8f0" stroke-width={1.2} opacity={0.75}>
          {Array.from({ length: 9 }, (_, k) => <line key={k} x1={x + 6 + k * 7} y1={30 + (k * 13) % 30} x2={x + 3 + k * 7} y2={42 + (k * 13) % 30} class="drop" style={`animation-delay:-${(k * 0.17).toFixed(2)}s`} />)}
        </g>
      ))}
      {/* karpet tiap baris */}
      {Array.from({ length: rows }, (_, r) => (
        <g key={r} opacity={0.5}>
          <rect x={16} y={Y0 + r * PITCH_Y + 74} width={W - 32} height={40} rx={12} fill={vip ? '#8c6fc0' : '#b5452f'} opacity={0.12} />
          <rect x={22} y={Y0 + r * PITCH_Y + 80} width={W - 44} height={28} rx={9} fill="none" stroke="#fff" stroke-width={1.2} stroke-dasharray="5 6" opacity={0.7} />
        </g>
      ))}
      {/* kipas langit-langit */}
      {!s.facilities.includes('ac') && (
        <g>
          <line x1={262} x2={262} y1={0} y2={7} stroke="#1e293b" stroke-width={2} />
          <g class="fan"><ellipse cx={262} cy={9} rx={22} ry={3.6} fill="#e2e8f0" stroke="#1e293b" stroke-width={1.5} /><ellipse cx={262} cy={9} rx={3.6} ry={22} fill="#e2e8f0" stroke="#1e293b" stroke-width={1.5} opacity={0.0} /></g>
          <circle cx={262} cy={9} r={4} fill="#475569" stroke="#1e293b" stroke-width={1.5} />
        </g>
      )}
      {/* lampu gantung */}
      {[60, 206, 318].map((x) => (
        <g key={x}>
          <line x1={x} x2={x} y1={0} y2={11} stroke="#1e293b" stroke-width={1.5} />
          <path d={`M${x - 11} 22 Q${x} 6 ${x + 11} 22z`} fill="#fbbf24" stroke="#1e293b" stroke-width={1.6} />
          <ellipse cx={x} cy={30} rx={34} ry={22} fill="#fde68a" opacity={sk.night ? 0.28 : 0.1} />
        </g>
      ))}
      {/* jam dinding */}
      <circle cx={356} cy={30} r={12} fill="#fff" stroke="#1e293b" stroke-width={2} />
      <line x1={356} y1={30} x2={356 + 6 * Math.sin(((s.hour % 12) * 30 * Math.PI) / 180)} y2={30 - 6 * Math.cos(((s.hour % 12) * 30 * Math.PI) / 180)} stroke="#1e293b" stroke-width={2} stroke-linecap="round" />
      <line x1={356} y1={30} x2={356} y2={21.5} stroke="#dc2626" stroke-width={1.4} stroke-linecap="round" />
      {/* karpet lorong */}
      <rect x={0} y={WALL + 4} width={W} height={AISLE - 14} fill="#e0715f" opacity={0.3} />
      <line x1={0} x2={W} y1={WALL + 6} y2={WALL + 6} stroke="#fff" stroke-width={1.4} stroke-dasharray="6 5" opacity={0.7} />
      <line x1={0} x2={W} y1={WALL + AISLE - 12} y2={WALL + AISLE - 12} stroke="#fff" stroke-width={1.4} stroke-dasharray="6 5" opacity={0.7} />
      {/* pintu (berayun saat ada yang masuk/keluar) */}
      <polygon points={`330,${WALL - 4} 380,${WALL - 4} 396,${WALL + 40} 322,${WALL + 40}`} fill="#fde68a" opacity={0.0} key={`beam${doorKey}`} class="beam" />
      <g class="door" key={`door${doorKey}`}>
        <rect x={330} y={52} width={50} height={WALL - 52} rx={3} fill="#a9642e" stroke="#1e293b" stroke-width={2.5} />
        <rect x={338} y={62} width={34} height={34} rx={3} fill="#bfe8ff" stroke="#1e293b" stroke-width={2} />
        <circle cx={340} cy={WALL - 44} r={3} fill="#fbbf24" stroke="#1e293b" />
        <rect x={337} y={WALL - 34} width={36} height={4} fill="#7c4a1d" opacity={0.5} />
      </g>
      {/* poster */}
      <rect x={282} y={30} width={38} height={52} rx={2} fill={has('poster') ? '#bbf7d0' : '#fecaca'} stroke="#1e293b" stroke-width={2} />
      {has('poster') ? <><circle cx={301} cy={50} r={8} fill="#fbbf24" stroke="#1e293b" /><path d="M289 70h24" stroke="#1e293b" stroke-width={2} /></> : <path d="M290 44h22M290 54h22M290 64h14" stroke="#1e293b" stroke-width={2} />}
      {has('neon') && <g><rect x={118} y={3} width={82} height={20} rx={10} fill="#1e293b" /><text x={159} y={18} text-anchor="middle" font-size={13} font-weight={900} fill="#f472b6" font-family="Fredoka Variable, sans-serif" letter-spacing="2">WARNET</text></g>}
      {has('tv') && <g><rect x={290} y={92} width={32} height={22} rx={2} fill="#1e293b" /><rect x={293} y={95} width={26} height={16} fill="#38bdf8" /></g>}
      {/* kasir */}
      <g>
        <rect x={6} y={118} width={104} height={WALL - 118 + 6} rx={4} fill="#c58b52" stroke="#1e293b" stroke-width={2.5} />
        <rect x={2} y={112} width={112} height={12} rx={3} fill="#e6b27a" stroke="#1e293b" stroke-width={2.5} />
        <rect x={74} y={92} width={26} height={19} rx={2} fill="#bfe8ff" stroke="#1e293b" stroke-width={2} />
        <rect x={84} y={110} width={6} height={4} fill="#1e293b" />
        <text x={40} y={152} text-anchor="middle" font-size={11} font-weight={700} fill="#fffdf7" font-family="Fredoka Variable, sans-serif">KASIR</text>
        <g>
          <ellipse cx={104} cy={106} rx={7} ry={8} fill="#fff" stroke="#1e293b" stroke-width={1.6} />
          <circle cx={104} cy={95} r={6} fill="#fff" stroke="#1e293b" stroke-width={1.6} /><path d="M99 91l2-5 3 3M109 91l-2-5-3 3" fill="#fff" stroke="#1e293b" stroke-width={1.4} />
          <circle cx={102} cy={95} r={0.9} fill="#1e293b" /><circle cx={106} cy={95} r={0.9} fill="#1e293b" /><circle cx={104} cy={103} r={2} fill="#fbbf24" stroke="#1e293b" stroke-width={0.8} />
          <g class="cat-arm"><rect x={109} y={92} width={3.4} height={10} rx={1.7} fill="#fff" stroke="#1e293b" stroke-width={1.3} /></g>
        </g>
      </g>
      {has('tanaman') && <g><rect x={122} y={140} width={18} height={26} rx={3} fill="#d97706" stroke="#1e293b" stroke-width={2} /><circle cx={131} cy={132} r={13} fill="#4ade80" stroke="#1e293b" stroke-width={2} /></g>}
      {has('dispenser') && <g><rect x={266} y={106} width={26} height={60} rx={4} fill="#e2e8f0" stroke="#1e293b" stroke-width={2} /><rect x={270} y={90} width={18} height={22} rx={8} fill="#7dd3fc" stroke="#1e293b" stroke-width={2} /></g>}
      {has('sofa') && <g><rect x={300} y={WALL - 2} width={64} height={26} rx={8} fill="#a78bfa" stroke="#1e293b" stroke-width={2} /><rect x={304} y={WALL - 12} width={56} height={14} rx={6} fill="#c4b5fd" stroke="#1e293b" stroke-width={2} /></g>}
      {s.facilities.includes('cctv') && <g><rect x={236} y={4} width={22} height={11} rx={3} fill="#475569" stroke="#1e293b" stroke-width={2} /><circle cx={250} cy={10} r={3} fill="#dc2626" /></g>}
      {/* kabel di lantai */}
      <path d={`M60 ${WALL + 10} C90 ${WALL + 30} 140 ${WALL + 18} 190 ${WALL + 38} S300 ${WALL + 30} 360 ${WALL + 40}`} fill="none" stroke="#475569" stroke-width={2} opacity={0.35} stroke-linecap="round" />
      <rect width={W} height={H} fill="url(#vig)" />
      <rect width={W} height={H} fill="#1e2a5a" opacity={sk.night ? 0.3 : s.hour === 18 || s.hour === 5 ? 0.12 : 0} />
    </svg>
  );
}

interface Pos { x: number; y: number }

function StationView({ s, st, x, y, vipRoom, flip }: { s: WarnetState; st: Station; x: number; y: number; vipRoom: boolean; flip: boolean }) {
  const cust = s.customers.find((c) => c.id === st.customerId);
  const tier = vipRoom ? 'bilik_vip' : s.gear.monitor >= 4 || s.gear.pc >= 3 ? 'bilik_3' : s.gear.monitor >= 2 || s.gear.pc >= 2 ? 'bilik_2' : 'bilik_1';
  const order = s.orders.find((o) => o.stationId === st.id);
  let bubble: 'bubble_wifi' | 'bubble_mie' | 'bubble_clean' | 'bubble_star' | null = null;
  let quick: (() => void) | null = null;
  if (st.status === 'rusak') { bubble = 'bubble_wifi'; quick = () => store.openSheet(`bilik:${st.id}`); }
  else if (order) { bubble = 'bubble_mie'; quick = () => store.act({ type: 'deliver', orderId: order.id }, 'Pesanan diantar!'); }
  else if ((st.cleanliness < 45 && cust !== undefined) || st.cleanliness < 35) { bubble = 'bubble_clean'; quick = () => store.act({ type: 'clean', stationId: st.id }, 'Bilik dibersihkan'); }
  else if (cust && cust.satisfaction > 88 && (s.day + st.id.length + s.hour) % 4 === 0) bubble = 'bubble_star';
  const ttl = order ? Math.max(0, 1 - order.age / (ORDER_TTL * Math.max(1, s.speed))) : 0;
  const mad = cust && cust.satisfaction < 40;
  return (
    <>
      <button type="button" class={`st${flip ? ' flip' : ''}${st.status === 'rusak' ? ' broken' : ''}`} style={`left:${(x / W) * 100}%;top:${px(y)};width:${(SW / W) * 100}%;z-index:${Math.round(y / 10)}`} aria-label={`${stationLabel(s, st)} ${stationText(st, cust)}`} onClick={() => store.openSheet(`bilik:${st.id}`)}>
        <span class="shadow" />
        {cust && <i class="glow" />}
        <img class="spr" src={img(tier)} alt="" draggable={false} />
        {!vipRoom && s.gear.input >= 2 && <i class="rgb" />}
        {!vipRoom && s.gear.chair >= 3 && <span class="gold"><Icon n="star" /></span>}
        {cust && <i class="scr" style={`left:${SCREEN[tier]!.x}%;top:${SCREEN[tier]!.y}%;width:${SCREEN[tier]!.w}%;height:${SCREEN[tier]!.h}%;--r:${SCREEN[tier]!.r}deg`} />}
        {cust && (
          <span class={`gm${mad ? ' mad' : ''}`} key={cust.id} style={`left:${SEAT[tier]!.x - SEAT[tier]!.w / 2}%;top:${SEAT[tier]!.y - SEAT[tier]!.w * (56 / 60) * 1.1}%;width:${SEAT[tier]!.w}%`}>
            <Gamer look={lookOf(cust.id, cust.kind)} mad={mad} />
          </span>
        )}
        {cust?.regular && <span class="reg"><Icon n="star" /></span>}
        <span class="tag num">{stationLabel(s, st).replace('Bilik ', '').replace('VIP ', 'V')}</span>
        {cust && <span class="left num">{cust.hoursLeft}j</span>}
        {st.cleanliness < 55 && st.status !== 'rusak' && <span class="dirt"><i /><i /></span>}
        {st.status === 'rusak' && <span class="smoke"><i /><i /><i /></span>}
      </button>
      {bubble && (
        <button type="button" class="bub" style={`left:${((x + SW * 0.6) / W) * 100}%;top:${px(y - 10)};width:${((SW * 0.4) / W) * 100}%`} aria-label="Aksi cepat" onClick={(e) => { e.stopPropagation(); quick?.(); }}>
          <img src={img(bubble)} alt="" draggable={false} />
          {order && <i class="ttl"><b style={`width:${ttl * 100}%;background:${ttl > 0.5 ? '#22c55e' : ttl > 0.25 ? '#fbbf24' : '#dc2626'}`} /></i>}
        </button>
      )}
    </>
  );
}

function Queue({ list, H }: { list: Customer[]; H: number }) {
  if (!list.length) return null;
  return (
    <div class="queue" style={`top:${px(H - 74)}`}>
      <span class="chip">Antre {list.length}</span>
      {list.slice(0, 4).map((c, i) => <span key={c.id} class="qi" style={`animation-delay:${i * 0.2}s`}><img class={variant(c.id).trim()} src={img(KIND_IMG[c.kind]!)} alt="" draggable={false} /><b class="num">{i + 1}</b></span>)}
    </div>
  );
}

/** Orang berlalu-lalang di lorong supaya ruangan terasa hidup. */
function Walkers({ s }: { s: WarnetState }) {
  const present = s.customers.length + s.ops.length;
  const n = Math.min(4, Math.max(1, Math.floor(present / 2) + (s.hour >= 15 && s.hour <= 22 ? 1 : 0)));
  const kinds = ['pelajar', 'gamer', 'mahasiswa', 'bocil'];
  return (
    <>
      {Array.from({ length: n }, (_, i) => (
        <span key={i} class={`walker${i % 2 ? ' rev' : ''}`} style={`top:${px(WALL - 26 + (i % 2) * 7)};width:${(34 / W) * 100}%;animation-duration:${19 + i * 6}s;animation-delay:-${i * 8}s`}>
          <img class={`v${i % 4}`} src={img(`cust_${kinds[(i + s.day) % 4]}`)} alt="" draggable={false} />
        </span>
      ))}
    </>
  );
}

interface Ghost { id: number; kind: string; x: number; y: number }

export function Scene({ s, floor, pops }: { s: WarnetState; floor: 1 | 2; pops: Pop[] }) {
  const list = s.stations.filter((x) => (floor === 2 ? x.vip : !x.vip));
  const ghostCount = floor === 1 ? Math.max(0, Math.min(3, MAX_REGULAR - list.length)) : 0;
  const H = roomHeight(list.length + ghostCount);
  const night = s.hour >= 19 || s.hour < 5;
  const queued = s.customers.filter((c) => c.state === 'antre');
  const gx = (W - COLS * SW) / (COLS + 1);
  const pos = new Map<string, Pos>();
  list.forEach((st, i) => pos.set(st.id, { x: gx + (i % COLS) * (SW + gx), y: Y0 + Math.floor(i / COLS) * PITCH_Y }));

  // Pelanggan yang baru pergi berjalan keluar menuju pintu (hantu sesaat).
  const prev = useRef(new Map<string, { kind: string; x: number; y: number }>());
  const [ghosts, setGhosts] = useState<Ghost[]>([]);
  const gid = useRef(1);
  useEffect(() => {
    const now = new Map<string, { kind: string; x: number; y: number }>();
    for (const st of list) { const c = s.customers.find((x) => x.id === st.customerId); const p = pos.get(st.id); if (c && p) now.set(c.id, { kind: c.kind, x: p.x, y: p.y }); }
    const gone: Ghost[] = [];
    for (const [id, v] of prev.current) if (!now.has(id) && s.customers.every((c) => c.id !== id)) gone.push({ id: gid.current++, kind: v.kind, x: v.x, y: v.y });
    prev.current = now;
    if (gone.length) {
      setGhosts((g) => [...g, ...gone]);
      setTimeout(() => setGhosts((g) => g.filter((x) => !gone.some((y) => y.id === x.id))), 1000);
    }
  });

  const ops = floor === 1 ? s.ops.filter((o) => opOnShift(o, s.hour)) : [];
  const opSpots: Pos[] = [{ x: 60, y: 84 }, { x: 118, y: WALL - 56 }, { x: 296, y: WALL - 54 }];
  return (
    <div class={`room${night ? ' night' : ''}`} style={`aspect-ratio:${W}/${H}`}>
      <RoomBg s={s} H={H} vip={floor === 2} />
      {floor === 1 && <button type="button" class="hit" aria-label="Buka kantin" style={`left:${(6 / W) * 100}%;top:${px(16)};width:${(106 / W) * 100}%;height:${px(86)}`} onClick={() => store.openSheet('kantin')} />}
      {floor === 1 && s.decor.includes('arcade') && <img class="deco" src={img('item_arcade')} alt="" style={`left:${(292 / W) * 100}%;top:${px(WALL - 70)};width:${(58 / W) * 100}%`} />}
      {floor === 1 && s.facilities.includes('ac') && <img class="deco" src={img('item_ac')} alt="" style={`left:${(212 / W) * 100}%;top:${px(-6)};width:${(70 / W) * 100}%`} />}
      {floor === 1 && <Walkers s={s} />}
      {floor === 1 && <span class="cat" style={`top:${px(WALL + 10)}`}><svg viewBox="0 0 40 26" aria-hidden="true"><path d="M30 20 C38 20 38 8 33 9" fill="none" stroke="#1e293b" stroke-width="3.6" stroke-linecap="round" /><path d="M30 20 C38 20 38 8 33 9" fill="none" stroke="#f59e0b" stroke-width="2" stroke-linecap="round" /><ellipse cx="19" cy="17" rx="12" ry="7" fill="#f59e0b" stroke="#1e293b" stroke-width="1.8" /><circle cx="9" cy="12" r="6" fill="#f59e0b" stroke="#1e293b" stroke-width="1.8" /><path d="M5 8l1-5 3 3M12 8l-1-5-3 3" fill="#f59e0b" stroke="#1e293b" stroke-width="1.5" /><circle cx="7" cy="12" r="1" fill="#1e293b" /><circle cx="11" cy="12" r="1" fill="#1e293b" /><g class="legs"><rect x="11" y="21" width="3" height="5" rx="1.5" fill="#d97706" stroke="#1e293b" stroke-width="1.1" /><rect x="24" y="21" width="3" height="5" rx="1.5" fill="#d97706" stroke="#1e293b" stroke-width="1.1" /></g></svg></span>}
      {floor === 1 && !ops.length && <OpFigure op={{ name: 'Juragan', stamina: 100 }} boss x={60} y={84} />}
      {ops.map((o, i) => <OpFigure key={o.id} op={o} x={opSpots[i % 3]!.x} y={opSpots[i % 3]!.y} />)}
      {list.map((st, i) => {
        const p = pos.get(st.id)!;
        return <StationView key={st.id} s={s} st={st} x={p.x} y={p.y} vipRoom={floor === 2} flip={(i + Math.floor(i / COLS)) % 2 === 1} />;
      })}
      {ghosts.map((g) => <img key={g.id} class="ghost" src={img(KIND_IMG[g.kind]!)} alt="" style={`left:${((g.x + SW * 0.5) / W) * 100}%;top:${px(g.y + 8)};width:${((SW * 0.36) / W) * 100}%`} />)}
      {Array.from({ length: ghostCount }, (_, k) => {
        const i = list.length + k; const x = gx + (i % COLS) * (SW + gx); const y = Y0 + Math.floor(i / COLS) * PITCH_Y;
        const first = k === 0;
        return (
          <button key={`g${k}`} type="button" class={`slot${first ? '' : ' far'}`} aria-label={first ? 'Tambah bilik baru' : 'Bilik berikutnya'} style={`left:${(x / W) * 100}%;top:${px(y + 8)};width:${(SW / W) * 100}%;height:${px(SW * 0.82)}`} onClick={() => store.openSheet('upgrade')}>
            <Icon n={first ? 'plus' : 'lock'} />{first ? 'Tambah bilik' : 'Terkunci'}
            <small class="num">{`Rp ${expandCost(s) .toLocaleString('id-ID')}`}</small>
          </button>
        );
      })}
      {floor === 1 && <Queue list={queued} H={H} />}
      {pops.map((p) => {
        const at = p.stationId ? pos.get(p.stationId) : undefined;
        if (!at) return null;
        return <span key={p.id} class={`pop k-${p.k}`} style={`left:${((at.x + SW * 0.1) / W) * 100}%;top:${px(at.y + 10)}`}><Icon n={p.k === 'clean' ? 'broom' : p.k === 'fix' ? 'wrench' : p.k === 'warn' ? 'alert' : p.k === 'star' ? 'star' : 'coin'} />{p.text}</span>;
      })}
      {!list.length && <div class="empty card">Belum ada bilik di sini.</div>}
    </div>
  );
}
