import type { JSX } from 'preact';
import { GOODS, levelById, PROCESSOR_ORDER, PROCESSORS } from './catalog';
import { warehouseUsed } from './engine';
import type { Animal, FarmState, GoodId, ProcessorId } from './types';

interface Props {
  state: FarmState;
  onWater: (x: number, y: number) => void;
  onRefillWell: () => void;
  onCollectDrop: (id: number) => void;
  onTapPest: (id: number) => void;
  onProcessor: (id: ProcessorId) => void;
  onOpenMarket: () => void;
  onQuickSell: () => void;
}

// Koordinat arena padang rumput di dalam viewBox 800×500
const AX0 = 132;
const AY0 = 112;
const AW = 536;
const AH = 286;

const pxOf = (x: number): number => AX0 + (x / 100) * AW;
const pyOf = (y: number): number => AY0 + (y / 100) * AH;

function AnimalSprite({ a }: { a: Animal }): JSX.Element {
  const x = pxOf(a.x);
  const y = pyOf(a.y);
  const hungry = a.hunger < 50;
  const critical = a.hunger < 25;
  const flip = a.facing < 0 ? -1 : 1;

  return (
    <g transform={`translate(${x.toFixed(1)},${y.toFixed(1)})`} pointer-events="none">
      <ellipse cx={0} cy={12} rx={a.kind === 'sapi' ? 22 : 14} ry={6} fill="#14532d" opacity={0.22} />
      <g transform={`scale(${flip},1)`} class={a.eating ? 'tk-eat' : 'tk-bob'}>
        {a.kind === 'ayam' && (
          <g>
            {/* Ayam kampung gendut lucu */}
            <ellipse cx={0} cy={2} rx={12} ry={9.5} fill="#fff7ed" stroke="#78350f" stroke-width={1.6} />
            <path d="M-11 -1 Q-16 -7 -9 -5" fill="#fed7aa" stroke="#78350f" stroke-width={1.3} />
            <circle cx={9} cy={-5} r={6} fill="#fff7ed" stroke="#78350f" stroke-width={1.5} />
            {/* Jengger merah */}
            <path d="M7 -11 Q9 -16 11 -11 Q13 -15 13 -10" fill="#dc2626" stroke="#7f1d1d" stroke-width={0.9} />
            <polygon points="14,-5 19,-3.5 14,-2" fill="#f59e0b" stroke="#92400e" stroke-width={0.8} />
            <circle cx={11} cy={-6} r={1.3} fill="#1f2937" />
            <line x1={-3} y1={10} x2={-3} y2={14} stroke="#d97706" stroke-width={1.8} />
            <line x1={4} y1={10} x2={4} y2={14} stroke="#d97706" stroke-width={1.8} />
          </g>
        )}
        {a.kind === 'bebek' && (
          <g>
            {/* Bebek Brebes cokelat-krem */}
            <ellipse cx={-1} cy={3} rx={14} ry={9} fill="#d6b286" stroke="#5c3d22" stroke-width={1.6} />
            <ellipse cx={-2} cy={4} rx={8} ry={5} fill="#b88b5a" opacity={0.7} />
            <path d="M8 0 Q10 -10 12 -11" fill="none" stroke="#d6b286" stroke-width={5.5} stroke-linecap="round" />
            <circle cx={12} cy={-10} r={5.5} fill="#2f6f58" stroke="#1e4638" stroke-width={1.4} />
            <ellipse cx={18} cy={-9} rx={4.2} ry={2.1} fill="#f59e0b" stroke="#92400e" stroke-width={0.9} />
            <circle cx={13.5} cy={-11} r={1.2} fill="#fff" />
            <circle cx={13.8} cy={-11} r={0.7} fill="#111" />
          </g>
        )}
        {a.kind === 'sapi' && (
          <g>
            {/* Sapi perah belang hitam-putih */}
            <rect x={-18} y={-9} width={34} height={20} rx={8} fill="#f8fafc" stroke="#334155" stroke-width={1.8} />
            <ellipse cx={-6} cy={-2} rx={6} ry={4.5} fill="#1e293b" />
            <ellipse cx={7} cy={4} rx={5} ry={3.5} fill="#1e293b" />
            {/* Kepala & moncong pink */}
            <rect x={12} y={-13} width={14} height={13} rx={5} fill="#f8fafc" stroke="#334155" stroke-width={1.6} />
            <ellipse cx={22} cy={-4} rx={5} ry={3.5} fill="#fda4af" stroke="#be123c" stroke-width={0.9} />
            <path d="M14 -13 L12 -18 M22 -13 L24 -18" stroke="#cbd5e1" stroke-width={2} stroke-linecap="round" />
            <circle cx={18} cy={-9} r={1.3} fill="#0f172a" />
            {/* Kaki */}
            <line x1={-12} y1={10} x2={-12} y2={16} stroke="#334155" stroke-width={2.6} stroke-linecap="round" />
            <line x1={-4} y1={10} x2={-4} y2={16} stroke="#334155" stroke-width={2.6} stroke-linecap="round" />
            <line x1={7} y1={10} x2={7} y2={16} stroke="#334155" stroke-width={2.6} stroke-linecap="round" />
            <line x1={12} y1={10} x2={12} y2={16} stroke="#334155" stroke-width={2.6} stroke-linecap="round" />
          </g>
        )}
      </g>
      {hungry && (
        <g transform="translate(0,-20)">
          <rect x={-14} y={-4} width={28} height={5} rx={2.5} fill="#1e293b" stroke="#fff" stroke-width={0.8} />
          <rect x={-13} y={-3} width={Math.max(2, (a.hunger / 100) * 26)} height={3} rx={1.5} fill={critical ? '#ef4444' : '#f59e0b'} />
        </g>
      )}
    </g>
  );
}

export function FarmScene({ state, onWater, onRefillWell, onCollectDrop, onTapPest, onProcessor, onOpenMarket, onQuickSell }: Props): JSX.Element {
  const lv = levelById(state.levelId);
  const whUsed = warehouseUsed(state);
  const whItems = (Object.entries(state.warehouse) as [GoodId, number][]).filter(([, q]) => q > 0);
  const wellPct = Math.max(0, Math.min(1, state.water / state.maxWater));

  const onPastureClick = (e: MouseEvent): void => {
    const svg = (e.currentTarget as SVGRectElement).ownerSVGElement;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / rect.width) * 800;
    const sy = ((e.clientY - rect.top) / rect.height) * 500;
    const nx = ((sx - AX0) / AW) * 100;
    const ny = ((sy - AY0) / AH) * 100;
    onWater(nx, ny);
  };

  // Posisi kendaraan pasar di jalan bawah
  const truckBaseX = 678;
  const truckX = state.truck.status === 'idle'
    ? truckBaseX
    : state.truck.status === 'going'
      ? truckBaseX + state.truck.progress * 155
      : truckBaseX + (1 - state.truck.progress) * 155;
  const truckNames = ['Gerobak', 'L300', 'Engkel', 'Truk Box'];
  const truckName = truckNames[state.upgrades.kendaraan - 1] ?? 'Gerobak';

  return (
    <svg viewBox="0 0 800 500" class="tk-svg" role="application" aria-label="Arena peternakan Nge-Ternak">
      <defs>
        <linearGradient id="tkSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#38bdf8" />
          <stop offset="55%" stop-color="#bae6fd" />
          <stop offset="100%" stop-color="#fef3c7" />
        </linearGradient>
        <linearGradient id="tkField" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#86c963" />
          <stop offset="100%" stop-color="#65a844" />
        </linearGradient>
        <linearGradient id="tkPasture" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#a7d972" />
          <stop offset="100%" stop-color="#89c452" />
        </linearGradient>
      </defs>

      {/* Langit pagi & perbukitan desa Nusantara */}
      <rect x={0} y={0} width={800} height={115} fill="url(#tkSky)" />
      <circle cx={715} cy={38} r={24} fill="#fde047" opacity={0.85} />
      <path d="M0 98 Q110 40 245 84 Q380 28 530 78 Q665 36 800 84 L800 120 L0 120 Z" fill="#5da65a" />
      <path d="M0 108 Q160 66 320 96 Q490 62 670 98 Q750 82 800 94 L800 130 L0 130 Z" fill="#74b85e" />

      {/* Lahan hijau luar */}
      <rect x={0} y={100} width={800} height={330} fill="url(#tkField)" />

      {/* Jalan desa di bagian bawah untuk kendaraan pasar */}
      <rect x={0} y={422} width={800} height={78} fill="#b8986c" />
      <rect x={0} y={428} width={800} height={54} fill="#d6bc92" />
      <line x1={0} y1={455} x2={800} y2={455} stroke="#ffffff75" stroke-width={2.5} stroke-dasharray="18 18" />

      {/* Pagar kayu mengelilingi padang rumput */}
      <rect x={AX0 - 6} y={AY0 - 6} width={AW + 12} height={AH + 12} rx={20} fill="#966136" stroke="#5c381a" stroke-width={2.5} />
      <rect
        x={AX0}
        y={AY0}
        width={AW}
        height={AH}
        rx={15}
        fill="url(#tkPasture)"
        stroke="#4f7a2c"
        stroke-width={2}
        class="tk-pasture"
        onClick={onPastureClick}
      />

      {/* Petak rumput hijau yang disiram pemain */}
      {state.grass.map((g) => {
        const gx = pxOf(g.x);
        const gy = pyOf(g.y);
        const s = 0.5 + g.amount * 0.65;
        return (
          <g key={g.id} transform={`translate(${gx.toFixed(1)},${gy.toFixed(1)}) scale(${s.toFixed(2)})`} pointer-events="none">
            <ellipse cx={0} cy={4} rx={22} ry={11} fill="#4d8f29" opacity={0.48} />
            <ellipse cx={0} cy={2} rx={18} ry={9} fill="#5cb832" />
            <path d="M-12 2 Q-10 -9 -6 -10 M-3 3 Q-1 -11 2 -12 M6 3 Q9 -9 12 -9 M-8 6 Q-5 -4 -2 -4 M4 6 Q7 -4 10 -3" stroke="#2f6f18" stroke-width={2.2} stroke-linecap="round" fill="none" />
            <circle cx={-7} cy={-3} r={1.8} fill="#fef08a" />
            <circle cx={8} cy={1} r={1.6} fill="#fff" />
          </g>
        );
      })}

      {/* SUMUR AIR (atas tengah — klik untuk isi penuh) */}
      <g
        transform="translate(400,62)"
        class={`tk-tap ${state.water < 1 ? 'tk-pulse' : ''}`}
        onClick={onRefillWell}
      >
        <ellipse cx={0} cy={34} rx={38} ry={12} fill="#14532d" opacity={0.25} />
        {/* Tiang & atap genteng sumur */}
        <rect x={-26} y={-20} width={5} height={42} fill="#78350f" />
        <rect x={21} y={-20} width={5} height={42} fill="#78350f" />
        <polygon points="-34,-18 0,-42 34,-18" fill="#b45309" stroke="#78350f" stroke-width={2} />
        <polygon points="-28,-18 0,-36 28,-18" fill="#d97706" />
        {/* Dinding batu sumur */}
        <rect x={-25} y={8} width={50} height={24} rx={6} fill="#cbd5e1" stroke="#475569" stroke-width={2} />
        <ellipse cx={0} cy={10} rx={23} ry={7} fill="#0284c7" stroke="#475569" stroke-width={1.5} />
        {/* Bar air & label biaya isi */}
        <rect x={-30} y={35} width={60} height={9} rx={4.5} fill="#0f172a" stroke="#fff" stroke-width={1} />
        <rect x={-28} y={37} width={Math.max(0, wellPct * 56)} height={5} rx={2.5} fill={wellPct < 0.25 ? '#ef4444' : '#38bdf8'} />
        <rect x={-34} y={-50} width={68} height={15} rx={7} fill={state.water < 1 ? '#dc2626' : '#0369a1'} stroke="#fff" stroke-width={1} />
        <text y={-40} text-anchor="middle" font-size={8.5} font-weight={900} fill="#fff">
          🪣 {Math.floor(state.water)}/{state.maxWater} · {state.wellRefillCost}
        </text>
      </g>

      {/* PABRIK OLAHAN DI SISI KIRI & KANAN */}
      {PROCESSOR_ORDER.filter((pid) => lv.unlockedProcessors.includes(pid)).map((pid) => {
        const def = PROCESSORS[pid];
        const proc = state.processors[pid];
        const cx = def.side === 'left' ? 64 : 736;
        const cy = 158 + def.slot * 102;
        const hasInput = (state.warehouse[def.input] ?? 0) > 0;
        const busy = proc.queue > 0;
        const pct = busy ? Math.min(1, proc.progress / proc.duration) : 0;
        const canAfford = state.coins >= def.cost;

        return (
          <g
            key={pid}
            transform={`translate(${cx},${cy})`}
            class={`tk-tap ${proc.outputReady > 0 ? 'tk-pulse' : ''}`}
            onClick={() => onProcessor(pid)}
          >
            {!proc.built ? (
              <g opacity={canAfford ? 1 : 0.72}>
                <rect x={-52} y={-34} width={104} height={68} rx={12} fill="#fffbeb" fill-opacity={0.88} stroke={canAfford ? '#15803d' : '#64748b'} stroke-width={2.5} stroke-dasharray="6 4" />
                <text y={-10} text-anchor="middle" font-size={19}>{def.icon}</text>
                <text y={8} text-anchor="middle" font-size={10} font-weight={900} fill="#1e293b">{def.shortName}</text>
                <rect x={-36} y={14} width={72} height={16} rx={8} fill={canAfford ? '#16a34a' : '#64748b'} />
                <text y={25} text-anchor="middle" font-size={9} font-weight={900} fill="#fff">Bangun {def.cost}</text>
              </g>
            ) : (
              <g>
                {/* Bangunan pabrik Nusantara */}
                <ellipse cx={0} cy={32} rx={48} ry={10} fill="#14532d" opacity={0.25} />
                <rect x={-46} y={-18} width={92} height={48} rx={8} fill="#fef3c7" stroke="#78350f" stroke-width={2.2} />
                <polygon points="-52,-16 0,-42 52,-16" fill={def.accent} stroke="#431407" stroke-width={2} />
                {/* Cerobong asap beranimasi saat bekerja */}
                <rect x={22} y={-40} width={11} height={22} rx={2} fill="#475569" />
                {busy && (
                  <g class="tk-smoke">
                    <circle cx={27} cy={-46} r={6} fill="#fff" opacity={0.8} />
                    <circle cx={33} cy={-55} r={8} fill="#fff" opacity={0.55} />
                  </g>
                )}
                <text y={6} text-anchor="middle" font-size={20}>{def.icon}</text>
                {/* Label resep input -> output */}
                <rect x={-42} y={-50} width={84} height={16} rx={8} fill="#1e293b" stroke="#fff" stroke-width={1} />
                <text y={-39} text-anchor="middle" font-size={9} font-weight={800} fill="#fef08a">
                  {GOODS[def.input].icon} → {GOODS[def.output].icon} {def.shortName}
                </text>
                {/* Progress bar / status */}
                {busy ? (
                  <g transform="translate(0,22)">
                    <rect x={-38} y={-4} width={76} height={9} rx={4.5} fill="#1e293b" />
                    <rect x={-36} y={-2.5} width={Math.max(4, pct * 72)} height={6} rx={3} fill="#38bdf8" />
                    <text y={14} text-anchor="middle" font-size={8.5} font-weight={900} fill="#1e293b">Antrean: {proc.queue}</text>
                  </g>
                ) : proc.outputReady > 0 ? (
                  <g transform="translate(0,24)">
                    <rect x={-38} y={-7} width={76} height={16} rx={8} fill="#16a34a" stroke="#fff" stroke-width={1} />
                    <text y={4} text-anchor="middle" font-size={9} font-weight={900} fill="#fff">Ambil ({proc.outputReady})</text>
                  </g>
                ) : (
                  <g transform="translate(0,24)">
                    <rect x={-38} y={-7} width={76} height={16} rx={8} fill={hasInput ? '#0284c7' : '#64748b'} />
                    <text y={4} text-anchor="middle" font-size={8.8} font-weight={800} fill="#fff">
                      {hasInput ? `Olah ${GOODS[def.input].icon}` : `Butuh ${GOODS[def.input].icon}`}
                    </text>
                  </g>
                )}
              </g>
            )}
          </g>
        );
      })}

      {/* HEWAN TERNAK */}
      {state.animals.map((a) => <AnimalSprite key={a.id} a={a} />)}

      {/* HEWAN PEMBANTU (Kucing Oren & Anjing Penjaga) */}
      {state.helpers.map((h) => {
        const hx = pxOf(h.x);
        const hy = pyOf(h.y);
        return (
          <g key={h.id} transform={`translate(${hx.toFixed(1)},${hy.toFixed(1)})`} pointer-events="none">
            <ellipse cx={0} cy={9} rx={12} ry={4.5} fill="#14532d" opacity={0.22} />
            <g class="tk-bob">
              <circle cx={0} cy={-2} r={12} fill={h.kind === 'kucing' ? '#fed7aa' : '#fde68a'} stroke="#78350f" stroke-width={1.6} />
              <text y={4} text-anchor="middle" font-size={16}>{h.kind === 'kucing' ? '🐱' : '🐕'}</text>
            </g>
          </g>
        );
      })}

      {/* ITEM HASIL PANEN JATUH (tap dengan hitbox besar agar enak di HP!) */}
      {state.drops.map((d) => {
        const dx = pxOf(d.x);
        const dy = pyOf(d.y);
        const def = GOODS[d.good];
        const expiring = d.age > d.maxAge - 4;
        return (
          <g
            key={d.id}
            transform={`translate(${dx.toFixed(1)},${dy.toFixed(1)})`}
            class={`tk-tap ${expiring ? 'tk-blink' : ''}`}
            onClick={(e) => { e.stopPropagation(); onCollectDrop(d.id); }}
          >
            {/* Hitbox tak terlihat luas */}
            <circle cx={0} cy={0} r={26} fill="transparent" />
            <ellipse cx={0} cy={11} rx={13} ry={5} fill="#14532d" opacity={0.24} />
            <g class="tk-drop-bob">
              <circle cx={0} cy={0} r={15} fill={def.color} stroke="#92400e" stroke-width={2} />
              <text y={6} text-anchor="middle" font-size={17}>{def.icon}</text>
            </g>
          </g>
        );
      })}

      {/* HAMA (MUSANG & BABI HUTAN) — tap berkali-kali untuk mengurung! */}
      {state.pests.map((p) => {
        const px = pxOf(p.x);
        const py = pyOf(p.y);
        const bars = p.caged ? 5 : p.tapsDone;
        return (
          <g
            key={p.id}
            transform={`translate(${px.toFixed(1)},${py.toFixed(1)})`}
            class="tk-tap"
            onClick={(e) => { e.stopPropagation(); onTapPest(p.id); }}
          >
            <circle cx={0} cy={0} r={32} fill="transparent" />
            {!p.caged && <circle cx={0} cy={0} r={25} fill="#ef4444" opacity={0.25} class="tk-pulse" />}
            <ellipse cx={0} cy={15} rx={18} ry={6.5} fill="#14532d" opacity={0.28} />
            <circle cx={0} cy={-2} r={19} fill={p.caged ? '#dcfce7' : '#fee2e2'} stroke={p.caged ? '#16a34a' : '#dc2626'} stroke-width={2.4} />
            <text y={6} text-anchor="middle" font-size={23}>{p.kind === 'babi' ? '🐗' : '🦊'}</text>
            {/* Kerangkeng bambu bertambah tiap kali di-tap */}
            {bars > 0 && (
              <g pointer-events="none">
                <rect x={-21} y={-22} width={42} height={38} rx={4} fill="none" stroke="#92400e" stroke-width={2.6} />
                {Array.from({ length: Math.min(5, bars) }, (_, i) => (
                  <line key={i} x1={-15 + i * 7.5} y1={-22} x2={-15 + i * 7.5} y2={16} stroke="#b45309" stroke-width={2.2} />
                ))}
              </g>
            )}
            <rect x={-32} y={-37} width={64} height={15} rx={7} fill={p.caged ? '#16a34a' : '#dc2626'} stroke="#fff" stroke-width={1} />
            <text y={-27} text-anchor="middle" font-size={8.5} font-weight={900} fill="#fff">
              {p.caged ? 'TAP SIMPAN!' : `TAP ${p.tapsDone}/${p.tapsNeeded}`}
            </text>
          </g>
        );
      })}

      {/* LUMBUNG GUDANG (bawah tengah — klik buka pasar) */}
      <g transform="translate(360,442)" class="tk-tap" onClick={onOpenMarket}>
        <rect x={-72} y={-28} width={144} height={52} rx={10} fill="#fef3c7" stroke="#78350f" stroke-width={2.4} />
        <polygon points="-78,-26 0,-48 78,-26" fill="#b91c1c" stroke="#7f1d1d" stroke-width={2} />
        <text y={-11} text-anchor="middle" font-size={10} font-weight={900} fill="#78350f">
          🏚️ LUMBUNG ({whUsed}/{state.warehouseCap})
        </text>
        <text y={10} text-anchor="middle" font-size={12.5}>
          {whItems.length === 0
            ? 'Kosong'
            : whItems.slice(0, 4).map(([id, qty]) => `${GOODS[id].icon}${qty}`).join(' ')}
        </text>
      </g>

      {/* KENDARAAN PASAR (Gerobak / L300 / Truk — klik untuk Jual Cepat!) */}
      <g transform={`translate(${truckX.toFixed(1)},446)`} class="tk-tap" onClick={onQuickSell}>
        <ellipse cx={0} cy={22} rx={48} ry={8} fill="#451a03" opacity={0.25} />
        {/* Bak barang */}
        <rect x={-46} y={-18} width={54} height={32} rx={5} fill="#0284c7" stroke="#0c4a6e" stroke-width={2} />
        {/* Kabin depan */}
        <path d="M8 -14 L32 -14 L42 -1 L42 14 L8 14 Z" fill="#f59e0b" stroke="#78350f" stroke-width={2} />
        <polygon points="13,-10 29,-10 36,-1 13,-1" fill="#bae6fd" />
        {/* Roda */}
        <circle cx={-26} cy={15} r={8.5} fill="#1e293b" stroke="#cbd5e1" stroke-width={2} />
        <circle cx={24} cy={15} r={8.5} fill="#1e293b" stroke="#cbd5e1" stroke-width={2} />
        <text x={-19} y={2} text-anchor="middle" font-size={9} font-weight={900} fill="#fff">
          {state.truck.status === 'idle' ? 'JUAL' : state.truck.status === 'going' ? 'PASAR' : 'PULANG'}
        </text>
        <rect x={-48} y={-38} width={92} height={17} rx={8.5} fill={state.truck.status === 'idle' && whUsed > 0 ? '#16a34a' : '#334155'} stroke="#fff" stroke-width={1} />
        <text x={-2} y={-26.5} text-anchor="middle" font-size={8.8} font-weight={900} fill="#fff">
          {state.truck.status === 'idle' ? `🚚 ${truckName} · Jual` : `💰 +${state.truck.cargoValue}`}
        </text>
      </g>

      {/* TEKS MENGAMBANG (+koin, +telur, peringatan) */}
      {state.notices.map((n) => {
        const nx = pxOf(n.x);
        const ny = pyOf(n.y) - n.age * 26;
        const op = Math.max(0, 1 - n.age / 1.35);
        return (
          <text
            key={n.id}
            x={nx.toFixed(1)}
            y={ny.toFixed(1)}
            text-anchor="middle"
            font-size={12.5}
            font-weight={900}
            fill={n.color}
            stroke="#1e293b"
            stroke-width={2.6}
            paint-order="stroke"
            opacity={op.toFixed(2)}
            pointer-events="none"
          >
            {n.text}
          </text>
        );
      })}
    </svg>
  );
}
