import { clamp, stationText } from './sceneHelpers';
import { Icon } from './Icon';
import { img } from './kit';
import { store } from './store';
import type { Customer, Station, WarnetState } from '../engine/types';
import { stationLabel } from '../engine/state';

const W = 390;
const COLS = 3;
const SW = 112; // lebar sprite bilik
const PITCH_Y = 122;
const WALL = 178;

const KIND_IMG: Record<string, string> = { pelajar: 'cust_pelajar', mahasiswa: 'cust_mahasiswa', gamer: 'cust_gamer', bocil: 'cust_bocil' };

export function roomHeight(count: number): number {
  return WALL + Math.max(2, Math.ceil(count / COLS)) * PITCH_Y + 64;
}

function RoomBg({ s, H, vip }: { s: WarnetState; H: number; vip: boolean }) {
  const night = s.hour >= 19 || s.hour < 5;
  const dusk = s.hour === 18 || s.hour === 5;
  const planks = [];
  for (let y = WALL + 10; y < H; y += 26) planks.push(<line key={y} x1={0} x2={W} y1={y} y2={y} stroke={vip ? '#a58bd0' : '#d9ab6c'} stroke-width={1.5} opacity={0.7} />);
  const has = (id: string) => s.decor.includes(id);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" class="room-bg" aria-hidden="true">
      <rect width={W} height={WALL} fill={vip ? '#e9defa' : '#fff1d0'} />
      {Array.from({ length: 14 }, (_, i) => <rect key={i} x={i * 30} y={0} width={14} height={WALL} fill={vip ? '#dfd2f5' : '#ffe9bd'} opacity={0.6} />)}
      <rect y={WALL - 8} width={W} height={10} fill={vip ? '#8c6fc0' : '#c58b52'} stroke="#1e293b" stroke-width={1.5} />
      <rect y={WALL + 2} width={W} height={H - WALL - 2} fill={vip ? '#c9b3ea' : '#ecc68c'} />
      {planks}
      {/* jendela */}
      {[70, 170].map((x) => (
        <g key={x}>
          <rect x={x} y={26} width={80} height={86} rx={5} fill={night ? '#243a63' : '#9bd6f7'} stroke="#1e293b" stroke-width={2.5} />
          <path d={`M${x + 40} 26V112M${x} 69H${x + 80}`} stroke="#1e293b" stroke-width={2} />
          {!night && <ellipse cx={x + 22} cy={46} rx={14} ry={7} fill="#fff" opacity={0.85} />}
          {night && <circle cx={x + 60} cy={46} r={8} fill="#fde68a" />}
        </g>
      ))}
      {/* pintu */}
      <rect x={330} y={52} width={50} height={WALL - 52} rx={3} fill="#a9642e" stroke="#1e293b" stroke-width={2.5} />
      <rect x={338} y={62} width={34} height={34} rx={3} fill="#bfe8ff" stroke="#1e293b" stroke-width={2} />
      <circle cx={340} cy={WALL - 44} r={3} fill="#fbbf24" stroke="#1e293b" />
      {/* poster */}
      <rect x={282} y={30} width={38} height={52} rx={2} fill="#fecaca" stroke="#1e293b" stroke-width={2} />
      <path d="M290 44h22M290 54h22M290 64h14" stroke="#1e293b" stroke-width={2} />
      {has('poster') && <g><rect x={20} y={30} width={36} height={48} rx={2} fill="#bbf7d0" stroke="#1e293b" stroke-width={2} /><circle cx={38} cy={46} r={7} fill="#fbbf24" stroke="#1e293b" /><path d="M26 66h24" stroke="#1e293b" stroke-width={2} /></g>}
      {has('neon') && <g><rect x={150} y={4} width={96} height={20} rx={10} fill="#1e293b" /><text x={198} y={19} text-anchor="middle" font-size={14} font-weight={900} fill="#f472b6" font-family="Fredoka Variable, sans-serif" letter-spacing="2">WARNET</text></g>}
      {/* kasir */}
      <g>
        <rect x={6} y={116} width={104} height={WALL - 116 + 6} rx={4} fill="#c58b52" stroke="#1e293b" stroke-width={2.5} />
        <rect x={2} y={110} width={112} height={12} rx={3} fill="#e6b27a" stroke="#1e293b" stroke-width={2.5} />
        <rect x={20} y={88} width={26} height={20} rx={2} fill="#bfe8ff" stroke="#1e293b" stroke-width={2} />
        <rect x={30} y={108} width={6} height={4} fill="#1e293b" />
        <text x={58} y={150} text-anchor="middle" font-size={11} font-weight={700} fill="#fffdf7" font-family="Fredoka Variable, sans-serif">KASIR</text>
      </g>
      {has('tanaman') && <g><rect x={122} y={140} width={18} height={26} rx={3} fill="#d97706" stroke="#1e293b" stroke-width={2} /><circle cx={131} cy={132} r={13} fill="#4ade80" stroke="#1e293b" stroke-width={2} /></g>}
      {has('dispenser') && <g><rect x={266} y={106} width={26} height={60} rx={4} fill="#e2e8f0" stroke="#1e293b" stroke-width={2} /><rect x={270} y={90} width={18} height={22} rx={8} fill="#7dd3fc" stroke="#1e293b" stroke-width={2} /></g>}
      {s.facilities.includes('cctv') && <g><rect x={236} y={WALL - 150} width={22} height={11} rx={3} fill="#475569" stroke="#1e293b" stroke-width={2} /><circle cx={250} cy={WALL - 144} r={3} fill="#dc2626" /></g>}
      <rect width={W} height={H} fill="#1e2a5a" opacity={night ? 0.32 : dusk ? 0.14 : 0} />
    </svg>
  );
}

function StationView({ s, st, x, y, vipRoom }: { s: WarnetState; st: Station; x: number; y: number; vipRoom: boolean }) {
  const cust = s.customers.find((c) => c.id === st.customerId);
  const tier = vipRoom ? 'bilik_vip' : s.gear.monitor >= 4 || s.gear.pc >= 3 ? 'bilik_3' : s.gear.monitor >= 2 || s.gear.pc >= 2 ? 'bilik_2' : 'bilik_1';
  const order = s.orders.find((o) => o.stationId === st.id);
  let bubble: 'bubble_wifi' | 'bubble_mie' | 'bubble_clean' | 'bubble_star' | null = null;
  let quick: (() => void) | null = null;
  if (st.status === 'rusak') { bubble = 'bubble_wifi'; quick = () => store.openSheet(`bilik:${st.id}`); }
  else if (order) { bubble = 'bubble_mie'; quick = () => store.act({ type: 'deliver', orderId: order.id }, 'Pesanan diantar!'); }
  else if (st.cleanliness < 45 && cust !== undefined || st.cleanliness < 35) { bubble = 'bubble_clean'; quick = () => store.act({ type: 'clean', stationId: st.id }, 'Bilik dibersihkan'); }
  else if (cust && cust.satisfaction > 88 && (s.day + st.id.length + s.hour) % 4 === 0) bubble = 'bubble_star';
  const left = (x / W) * 100;
  return (
    <>
      <button type="button" class={`st${st.status === 'rusak' ? ' broken' : ''}`} style={`left:${left}%;top:var(--t);width:${(SW / W) * 100}%;--t:${y}px`} aria-label={`${stationLabel(s, st)} ${stationText(st, cust)}`} onClick={() => store.openSheet(`bilik:${st.id}`)}>
        <img src={img(tier)} alt="" draggable={false} />
        {cust && (
          <span class="bust"><img src={img(KIND_IMG[cust.kind]!)} alt="" draggable={false} /></span>
        )}
        <span class="tag num">{stationLabel(s, st).replace('Bilik ', '').replace('VIP ', 'V')}</span>
        {cust && <span class="left num">{cust.hoursLeft}j</span>}
        {st.cleanliness < 55 && st.status !== 'rusak' && <span class="dirt" />}
      </button>
      {bubble && (
        <button type="button" class="bub" style={`left:${((x + SW * 0.66) / W) * 100}%;top:${y - 6}px;width:${(SW * 0.38 / W) * 100}%`} aria-label="Aksi cepat" onClick={(e) => { e.stopPropagation(); quick?.(); }}>
          <img src={img(bubble)} alt="" draggable={false} />
        </button>
      )}
    </>
  );
}

function Queue({ list, H }: { list: Customer[]; H: number }) {
  if (!list.length) return null;
  return (
    <div class="queue" style={`top:${H - 70}px`}>
      <span class="chip">Antre {list.length}</span>
      {list.slice(0, 4).map((c) => <img key={c.id} src={img(KIND_IMG[c.kind]!)} alt="" draggable={false} />)}
    </div>
  );
}

export function Scene({ s, floor }: { s: WarnetState; floor: 1 | 2 }) {
  const list = s.stations.filter((x) => (floor === 2 ? x.vip : !x.vip));
  const H = roomHeight(list.length);
  const queued = s.customers.filter((c) => c.state === 'antre');
  const gx = (W - COLS * SW) / (COLS + 1);
  return (
    <div class="room" style={`aspect-ratio:${W}/${H}`}>
      <RoomBg s={s} H={H} vip={floor === 2} />
      {floor === 1 && s.decor.includes('arcade') && <img class="deco" src={img('item_arcade')} alt="" style={`left:${(292 / W) * 100}%;top:${(WALL - 70)}px;width:${(58 / W) * 100}%`} />}
      {floor === 1 && s.facilities.includes('ac') && <img class="deco" src={img('item_ac')} alt="" style={`left:${(214 / W) * 100}%;top:6px;width:${(66 / W) * 100}%`} />}
      {list.map((st, i) => {
        const col = i % COLS; const row = Math.floor(i / COLS);
        return <StationView key={st.id} s={s} st={st} x={gx + col * (SW + gx)} y={WALL + 6 + row * PITCH_Y} vipRoom={floor === 2} />;
      })}
      {floor === 1 && <Queue list={queued} H={H} />}
      {!list.length && <div class="empty card">Belum ada bilik di sini.</div>}
    </div>
  );
}
export { Icon, clamp };
