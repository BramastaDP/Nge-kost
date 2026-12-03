import { useEffect, useRef, useState } from 'preact/hooks';
import { Icon } from './Icon';
import { img } from './kit';
import { stationText } from './sceneHelpers';
import { store, type Pop } from './store';
import type { Customer, Op, Station, WarnetState } from '../engine/types';
import { stationLabel } from '../engine/state';
import { ORDER_TTL, opOnShift } from '../engine/sim';
import { ITEMS } from '../data/catalog';

const W = 390;
const COLS = 3;
const SW = 112; // lebar sprite bilik
const PITCH_Y = 122;
const WALL = 178;

const KIND_IMG: Record<string, string> = { pelajar: 'cust_pelajar', mahasiswa: 'cust_mahasiswa', gamer: 'cust_gamer', bocil: 'cust_bocil' };

export function roomHeight(count: number): number {
  return WALL + Math.max(2, Math.ceil(count / COLS)) * PITCH_Y + 64;
}

function skyFor(h: number): { top: string; bot: string; night: boolean } {
  if (h >= 7 && h < 17) return { top: '#8fd3f8', bot: '#dff3ff', night: false };
  if (h === 5 || h === 6) return { top: '#ffb27a', bot: '#ffe6bd', night: false };
  if (h >= 17 && h <= 18) return { top: '#ff9a76', bot: '#ffd9a3', night: false };
  return { top: '#16224f', bot: '#35539a', night: true };
}

function OpFigure({ op, x, y }: { op: Op; x: number; y: number }) {
  const tired = op.stamina < 15;
  return (
    <div class="opfig" style={`left:${(x / W) * 100}%;top:${y}px;width:${(30 / W) * 100}%`} aria-label={`${op.name} berjaga`}>
      <svg viewBox="0 0 30 46" aria-hidden="true">
        <rect x={6} y={18} width={18} height={20} rx={5} fill="#22c55e" stroke="#1e293b" stroke-width={1.6} />
        <rect x={9} y={36} width={5} height={9} fill="#334155" /><rect x={16} y={36} width={5} height={9} fill="#334155" />
        <circle cx={15} cy={10} r={7.5} fill="#f2c9a0" stroke="#1e293b" stroke-width={1.6} />
        <path d="M7.5 9a7.5 7.5 0 0115 0c-3-3-12-3-15 0z" fill="#3b2a1f" />
        <path d="M6.5 11a8.5 8.5 0 0117 0" fill="none" stroke="#1e293b" stroke-width={1.8} />
        <rect x={4.5} y={9} width={3} height={5} rx={1.2} fill="#1e293b" />
        {tired ? <path d="M11 11h3M17 11h3" stroke="#1e293b" stroke-width={1.4} /> : <><circle cx={12} cy={11} r={1} fill="#1e293b" /><circle cx={18} cy={11} r={1} fill="#1e293b" /></>}
      </svg>
      {tired && <span class="zz">z<small>z</small></span>}
    </div>
  );
}

function RoomBg({ s, H, vip }: { s: WarnetState; H: number; vip: boolean }) {
  const sk = skyFor(s.hour);
  const planks = [];
  for (let y = WALL + 10; y < H; y += 26) planks.push(<line key={y} x1={0} x2={W} y1={y} y2={y} stroke={vip ? '#a58bd0' : '#d9ab6c'} stroke-width={1.5} opacity={0.7} />);
  const has = (id: string) => s.decor.includes(id);
  const stars = [[132, 44], [160, 62], [214, 40], [246, 70], [178, 90], [140, 96]];
  const shelf = ITEMS.filter((i) => s.stock[i.id] > 0 || i.unlockLevel <= 1);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" class="room-bg" aria-hidden="true">
      <defs>
        <linearGradient id="skyg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color={sk.top} /><stop offset="1" stop-color={sk.bot} /></linearGradient>
      </defs>
      <rect width={W} height={WALL} fill={vip ? '#e9defa' : '#fff1d0'} />
      {Array.from({ length: 14 }, (_, i) => <rect key={i} x={i * 30} y={0} width={14} height={WALL} fill={vip ? '#dfd2f5' : '#ffe9bd'} opacity={0.6} />)}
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
      {/* pintu */}
      <rect x={330} y={52} width={50} height={WALL - 52} rx={3} fill="#a9642e" stroke="#1e293b" stroke-width={2.5} />
      <rect x={338} y={62} width={34} height={34} rx={3} fill="#bfe8ff" stroke="#1e293b" stroke-width={2} />
      <circle cx={340} cy={WALL - 44} r={3} fill="#fbbf24" stroke="#1e293b" />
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
      </g>
      {has('tanaman') && <g><rect x={122} y={140} width={18} height={26} rx={3} fill="#d97706" stroke="#1e293b" stroke-width={2} /><circle cx={131} cy={132} r={13} fill="#4ade80" stroke="#1e293b" stroke-width={2} /></g>}
      {has('dispenser') && <g><rect x={266} y={106} width={26} height={60} rx={4} fill="#e2e8f0" stroke="#1e293b" stroke-width={2} /><rect x={270} y={90} width={18} height={22} rx={8} fill="#7dd3fc" stroke="#1e293b" stroke-width={2} /></g>}
      {has('sofa') && <g><rect x={300} y={WALL - 2} width={64} height={26} rx={8} fill="#a78bfa" stroke="#1e293b" stroke-width={2} /><rect x={304} y={WALL - 12} width={56} height={14} rx={6} fill="#c4b5fd" stroke="#1e293b" stroke-width={2} /></g>}
      {s.facilities.includes('cctv') && <g><rect x={236} y={4} width={22} height={11} rx={3} fill="#475569" stroke="#1e293b" stroke-width={2} /><circle cx={250} cy={10} r={3} fill="#dc2626" /></g>}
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
      <button type="button" class={`st${flip ? ' flip' : ''}${st.status === 'rusak' ? ' broken' : ''}`} style={`left:${(x / W) * 100}%;top:${y}px;width:${(SW / W) * 100}%`} aria-label={`${stationLabel(s, st)} ${stationText(st, cust)}`} onClick={() => store.openSheet(`bilik:${st.id}`)}>
        <img class="spr" src={img(tier)} alt="" draggable={false} />
        {!vipRoom && s.gear.input >= 2 && <i class="rgb" />}
        {!vipRoom && s.gear.chair >= 3 && <span class="gold"><Icon n="star" /></span>}
        {cust && <span class={`bust${mad ? ' mad' : ''}`} key={cust.id}><img src={img(KIND_IMG[cust.kind]!)} alt="" draggable={false} /></span>}
        {cust?.regular && <span class="reg"><Icon n="star" /></span>}
        <span class="tag num">{stationLabel(s, st).replace('Bilik ', '').replace('VIP ', 'V')}</span>
        {cust && <span class="left num">{cust.hoursLeft}j</span>}
        {st.cleanliness < 55 && st.status !== 'rusak' && <span class="dirt"><i /><i /></span>}
        {st.status === 'rusak' && <span class="smoke"><i /><i /><i /></span>}
      </button>
      {bubble && (
        <button type="button" class="bub" style={`left:${((x + SW * 0.6) / W) * 100}%;top:${y - 10}px;width:${((SW * 0.4) / W) * 100}%`} aria-label="Aksi cepat" onClick={(e) => { e.stopPropagation(); quick?.(); }}>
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
    <div class="queue" style={`top:${H - 74}px`}>
      <span class="chip">Antre {list.length}</span>
      {list.slice(0, 4).map((c, i) => <img key={c.id} style={`animation-delay:${i * 0.2}s`} src={img(KIND_IMG[c.kind]!)} alt="" draggable={false} />)}
    </div>
  );
}

interface Ghost { id: number; kind: string; x: number; y: number }

export function Scene({ s, floor, pops }: { s: WarnetState; floor: 1 | 2; pops: Pop[] }) {
  const list = s.stations.filter((x) => (floor === 2 ? x.vip : !x.vip));
  const H = roomHeight(list.length);
  const queued = s.customers.filter((c) => c.state === 'antre');
  const gx = (W - COLS * SW) / (COLS + 1);
  const pos = new Map<string, Pos>();
  list.forEach((st, i) => pos.set(st.id, { x: gx + (i % COLS) * (SW + gx), y: WALL + 6 + Math.floor(i / COLS) * PITCH_Y }));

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
  const opSpots: Pos[] = [{ x: 60, y: 84 }, { x: 122, y: WALL - 58 }, { x: 338, y: WALL - 62 }];
  return (
    <div class="room" style={`aspect-ratio:${W}/${H}`}>
      <RoomBg s={s} H={H} vip={floor === 2} />
      {floor === 1 && <button type="button" class="hit" aria-label="Buka kantin" style={`left:${(6 / W) * 100}%;top:16px;width:${(106 / W) * 100}%;height:86px`} onClick={() => store.openSheet('kantin')} />}
      {floor === 1 && s.decor.includes('arcade') && <img class="deco" src={img('item_arcade')} alt="" style={`left:${(292 / W) * 100}%;top:${WALL - 70}px;width:${(58 / W) * 100}%`} />}
      {floor === 1 && s.facilities.includes('ac') && <img class="deco" src={img('item_ac')} alt="" style={`left:${(212 / W) * 100}%;top:-6px;width:${(70 / W) * 100}%`} />}
      {ops.map((o, i) => <OpFigure key={o.id} op={o} x={opSpots[i % 3]!.x} y={opSpots[i % 3]!.y} />)}
      {list.map((st, i) => {
        const p = pos.get(st.id)!;
        return <StationView key={st.id} s={s} st={st} x={p.x} y={p.y} vipRoom={floor === 2} flip={(i + Math.floor(i / COLS)) % 2 === 1} />;
      })}
      {ghosts.map((g) => <img key={g.id} class="ghost" src={img(KIND_IMG[g.kind]!)} alt="" style={`left:${((g.x + SW * 0.5) / W) * 100}%;top:${g.y + 8}px;width:${((SW * 0.36) / W) * 100}%`} />)}
      {floor === 1 && <Queue list={queued} H={H} />}
      {pops.map((p) => {
        const at = p.stationId ? pos.get(p.stationId) : undefined;
        if (!at) return null;
        return <span key={p.id} class={`pop k-${p.k}`} style={`left:${((at.x + SW * 0.1) / W) * 100}%;top:${at.y + 10}px`}><Icon n={p.k === 'clean' ? 'broom' : p.k === 'fix' ? 'wrench' : p.k === 'warn' ? 'alert' : p.k === 'star' ? 'star' : 'coin'} />{p.text}</span>;
      })}
      {!list.length && <div class="empty card">Belum ada bilik di sini.</div>}
    </div>
  );
}
