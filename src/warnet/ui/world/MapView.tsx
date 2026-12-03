import { Camera } from '../Camera';
import { Icon } from '../Icon';
import { store, type Pop } from '../store';
import { Building, stationPoint } from './Building';
import { CityStatic } from './CityStatic';
import { Bike, Box, Car, Pawn } from './parts';
import { L, OX, OY, P, TH, TW, VBH, VBW, pts, toneOf } from './iso';
import { SIDE_BUSINESS } from '../../data/catalog';
import type { WarnetState } from '../../engine/types';

const PLOTS = [
  { id: 'pulsa', x: 8.6, y: 4.0, w: 1.4, d: 2.4 }, { id: 'fotokopi', x: 2.4, y: 6.4, w: 1.4, d: 1.8 },
  { id: 'kopi', x: 8.6, y: 7.4, w: 1.4, d: 2.2 }, { id: 'rental', x: 12.4, y: 9.0, w: 1.4, d: 1.0 },
] as const;

function Sign({ x, y, lines, color = '#fbbf24', ink = '#1e293b', onClick }: { x: number; y: number; lines: string[]; color?: string; ink?: string; onClick?: () => void }) {
  const w = Math.max(...lines.map((l) => l.length)) * 7.4 + 22; const h = lines.length * 15 + 12;
  return (
    <g onClick={onClick} style={onClick ? 'cursor:pointer' : undefined} class="msign">
      <line x1={x} x2={x} y1={y} y2={y - 18} stroke="#5b3a1e" stroke-width={2.5} />
      <rect x={x - w / 2} y={y - 18 - h} width={w} height={h} rx={5} fill={color} stroke={ink} stroke-width={2} />
      {lines.map((l, i) => <text key={i} x={x} y={y - 18 - h + 17 + i * 15} text-anchor="middle" font-size={i === 0 ? 12.5 : 10.5} font-weight={i === 0 ? 900 : 700} fill={ink} font-family="Fredoka Variable, sans-serif">{l}</text>)}
    </g>
  );
}

function Plot({ s, def, tone }: { s: WarnetState; def: (typeof PLOTS)[number]; tone: ReturnType<typeof toneOf> }) {
  const biz = SIDE_BUSINESS.find((b) => b.id === def.id)!;
  const owned = s.decor.includes(def.id);
  const open = () => { store.tokoTab = 'usaha'; store.openSheet('toko'); };
  const [sx, sy] = P(def.x + def.w * 0.5, def.y + def.d + 0.05, 0);
  return (
    <g>
      <polygon points={pts([P(def.x, def.y), P(def.x + def.w, def.y), P(def.x + def.w, def.y + def.d), P(def.x, def.y + def.d)])} fill={tone.c(owned ? '#cfd8c4' : '#c9a36d')} stroke="#7c5a2e" stroke-width={2} stroke-dasharray={owned ? undefined : '8 5'} />
      {owned && <Box x={def.x + 0.15} y={def.y + 0.15} w={def.w - 0.3} d={Math.min(1.1, def.d - 0.3)} h={46} color="#f3e6c8" tone={tone} roof={{ color: '#2f9e6b', h: 18 }} />}
      <Sign x={sx} y={sy} color={owned ? '#86efac' : '#fbbf24'} lines={owned ? [biz.name.replace('Jasa ', ''), `+Rp ${(biz.passive ?? 0) / 1000}rb/hari`] : ['DIJUAL', `${biz.name.split(' ').slice(0, 2).join(' ')} • Rp ${biz.cost >= 1_000_000 ? (biz.cost / 1_000_000).toFixed(1).replace('.0', '') + 'jt' : biz.cost / 1000 + 'rb'}`]} onClick={open} />
    </g>
  );
}

const CARS: { c: string; from: [number, number]; to: [number, number]; along: 'x' | 'y'; dur: number; delay: number }[] = [
  { c: '#dc2626', from: [-1, 11.25], to: [15, 11.25], along: 'x', dur: 26, delay: 0 },
  { c: '#2563eb', from: [15, 11.65], to: [-1, 11.65], along: 'x', dur: 34, delay: -12 },
  { c: '#f59e0b', from: [11.25, -1], to: [11.25, 15], along: 'y', dur: 30, delay: -6 },
  { c: '#16a34a', from: [11.65, 15], to: [11.65, -1], along: 'y', dur: 38, delay: -20 },
];
const SHIRTS = ['#e04848', '#3f7fd0', '#45b39d', '#f08a5d', '#9b7fc4', '#e0b13a', '#4f9d69'];

export function MapView({ s, pops }: { s: WarnetState; pops: Pop[] }) {
  const night = s.hour >= 19 || s.hour < 5; const dusk = s.hour === 18 || s.hour === 5;
  const rainy = (s.day * 3 + Math.floor(s.hour / 6)) % 7 === 2 && s.hour >= 7 && s.hour < 19;
  const tone = toneOf(night, dusk);
  const sky = night ? ['#0f1a44', '#2b4283'] : dusk ? ['#ff9a76', '#ffd9a3'] : rainy ? ['#8a97a8', '#c9d1db'] : ['#a9dcff', '#e6f5ff'];
  const t = Math.min(1, Math.max(0, (s.hour + 0.5 - 6) / 12));
  const sun: [number, number] = [160 + t * 1480, 250 - Math.sin(t * Math.PI) * 170];
  const waiting = s.customers.filter((c) => c.state === 'antre'); const inside = s.customers.filter((c) => c.state === 'main');
  const bikes = Math.min(10, s.customers.length + 1);
  const walkers = Math.max(2, Math.min(7, Math.floor(s.customers.length / 2) + 2));
  const focus = { x: 0.52, y: 0.5 };

  return (
    <Camera storageKey="warnet:mapzoom" min={1} max={7} initial={2.3} focus={focus} className="map">
      <svg class="mapsvg" viewBox={`0 0 ${VBW} ${VBH}`} width="100%" role="img" aria-label="Peta warnet">
        <defs><linearGradient id="mapsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color={sky[0]} /><stop offset="1" stop-color={sky[1]} /></linearGradient></defs>
        <rect width={VBW} height={VBH} fill="url(#mapsky)" />
        {/* matahari / bulan dan awan */}
        {night ? <g><circle cx={1480} cy={140} r={34} fill="#fde68a" /><circle cx={1494} cy={130} r={30} fill="#2b4283" opacity={0.35} />{[[200, 80], [420, 150], [640, 60], [900, 110], [1160, 70], [1300, 190], [120, 230], [760, 220]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={2.2} fill="#fff" class="twinkle" style={`animation-delay:${i * 0.4}s`} />)}</g>
          : <g><circle cx={sun[0]} cy={sun[1]} r={48} fill="#fff3a8" opacity={0.5} /><circle cx={sun[0]} cy={sun[1]} r={32} fill="#ffd93d" stroke="#f59e0b" stroke-width={2} /></g>}
        {[0, 1, 2].map((i) => <g key={i} class="mcloud" style={`animation-duration:${90 + i * 40}s;animation-delay:-${i * 38}s;--y:${60 + i * 70}px`} opacity={night ? 0.25 : 0.9}><ellipse cx={0} cy={0} rx={70} ry={22} fill="#fff" /><ellipse cx={-40} cy={8} rx={46} ry={16} fill="#fff" /><ellipse cx={46} cy={10} rx={52} ry={16} fill="#fff" /></g>)}

        <CityStatic night={night} dusk={dusk} />
        {/* plot dijual / usaha sampingan */}
        {PLOTS.map((p) => <Plot key={p.id} s={s} def={p} tone={tone} />)}
        {/* parkiran */}
        <polygon points={pts([P(4.2, 7.6), P(7.8, 7.6), P(7.8, 9.6), P(4.2, 9.6)])} fill={tone.c('#6b7078')} stroke="#1e293b" stroke-width={1.4} />
        {[0, 1, 2, 3, 4, 5, 6, 7].map((k) => <polyline key={k} points={pts([P(4.5 + k * 0.42, 7.7), P(4.5 + k * 0.42, 9.5)])} fill="none" stroke="#fff" stroke-width={1.2} opacity={0.5} />)}
        {Array.from({ length: bikes }, (_, k) => <Bike key={k} gx={4.7 + (k % 8) * 0.42} gy={k < 8 ? 8.4 : 9.1} color={SHIRTS[k % SHIRTS.length]!} tone={tone} />)}
        <Sign x={P(8.05, 9.7)[0]} y={P(8.05, 9.7)[1]} color="#38bdf8" lines={['PARKIR', `${Math.min(bikes, 10)}/16 motor`]} />

        <Building s={s} tone={tone} />

        {/* antrean di depan pintu */}
        {waiting.slice(0, 5).map((c, i) => { const [x, y] = P(8.3 + i * 0.18, 7.9 + i * 0.12, 0); return <g key={c.id} transform={`translate(${x} ${y})`} class="mwait"><Pawn color={SHIRTS[i % SHIRTS.length]!} tone={tone} /></g>; })}
        {/* orang di trotoar */}
        {Array.from({ length: walkers }, (_, i) => {
          const [x, y] = P(0.4, 10.55 + (i % 2) * 0.35, 0);
          return <g key={i} transform={`translate(${x} ${y})`}><g class={`mwalk${i % 2 ? ' back' : ''}`} style={`--dx:${12.8 * TW / 2}px;--dy:${12.8 * TH / 2}px;animation-duration:${44 + i * 9}s;animation-delay:-${i * 11}s`}><Pawn color={SHIRTS[(i + s.day) % SHIRTS.length]!} skin={['#f2c9a0', '#c98d5b', '#e3b184'][i % 3]} tone={tone} /></g></g>;
        })}
        {/* kendaraan */}
        {CARS.map((car, i) => {
          const [x0, y0] = P(car.from[0], car.from[1], 0); const [x1, y1] = P(car.to[0], car.to[1], 0);
          return <g key={i} transform={`translate(${x0} ${y0})`}><g class="mdrive" style={`--dx:${x1 - x0}px;--dy:${y1 - y0}px;animation-duration:${car.dur}s;animation-delay:${car.delay}s`}><Car color={car.c} along={car.along} tone={tone} /></g></g>;
        })}

        {/* angka melayang dari bilik */}
        {pops.map((p) => {
          const at = p.stationId ? stationPoint(s, p.stationId) : null;
          if (!at) return null;
          const w = p.text.length * 6.6 + 14;
          return <g key={p.id} transform={`translate(${at[0]} ${at[1]})`}><g class="mpop"><rect x={-w / 2} y={-11} width={w} height={20} rx={10} fill="#fff" stroke="#1e293b" stroke-width={1.8} /><text x={0} y={4} text-anchor="middle" font-size={11} font-weight={700} fill={p.k === 'warn' ? '#dc2626' : '#15803d'} font-family="JetBrains Mono Variable, monospace">{p.text}</text></g></g>;
        })}
        {rainy && <g class="mrain" pointer-events="none">{Array.from({ length: 60 }, (_, i) => <line key={i} x1={(i * 97) % VBW} y1={(i * 53) % 500} x2={((i * 97) % VBW) - 10} y2={((i * 53) % 500) + 26} stroke="#e2e8f0" stroke-width={1.4} opacity={0.65} style={`animation-delay:-${(i % 9) * 0.1}s`} />)}</g>}
        {night && <rect width={VBW} height={VBH} fill="#0a1236" opacity={0.0} />}
        <g transform={`translate(${OX} ${OY})`} opacity={0} />
        <text x={30} y={VBH - 20} font-size={14} fill="#1e293b88" font-family="Fredoka Variable, sans-serif">{inside.length} pelanggan di dalam • {waiting.length} mengantre</text>
      </svg>
    </Camera>
  );
}
export { Icon, L };
