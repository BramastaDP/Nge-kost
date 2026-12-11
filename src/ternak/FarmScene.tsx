import type { JSX } from 'preact';
import { useRef } from 'preact/hooks';
import { levelById, PROCESSOR_ORDER, PROCESSORS } from './catalog';
import { warehouseUsed } from './engine';
import {
  AnimalVector, BarnVector, FactoryVector, GoodVector, HelperVector, PestVector, VehicleVector, WellVector,
} from './FarmSprites';
import type { FarmState, GoodId, ProcessorId } from './types';

interface Props {
  state: FarmState;
  sellMode: boolean;
  onWater: (x: number, y: number) => void;
  onRefillWell: () => void;
  onCollectDrop: (id: number) => void;
  onTapPest: (id: number) => void;
  onSellAnimal: (id: number) => void;
  onProcessor: (id: ProcessorId) => void;
  onUpgradeProcessor: (id: ProcessorId) => void;
  onOpenMarket: () => void;
  onQuickSell: () => void;
}

const AX0 = 132;
const AY0 = 112;
const AW = 536;
const AH = 286;

const pxOf = (x: number): number => AX0 + (x / 100) * AW;
const pyOf = (y: number): number => AY0 + (y / 100) * AH;

function PalmTree({ x, y, s = 1 }: { x: number; y: number; s?: number }): JSX.Element {
  return (
    <g transform={`translate(${x},${y}) scale(${s})`} pointer-events="none">
      <path d="M-2 0 Q-5 -20 2 -38 L5 -37 Q0 -20 3 0 Z" fill="#855834" />
      <g class="tk-sway">
        {[[-18, -4], [-13, -14], [-3, -18], [9, -15], [17, -7], [15, 2]].map(([dx, dy], i) => (
          <path key={i} d={`M3 -37 Q${dx! * 0.55 + 3} ${-37 + dy! - 6} ${dx! + 3} ${-37 + dy! + 4}`} fill="none" stroke={i % 2 ? '#2f8a4f' : '#45a764'} stroke-width={4} stroke-linecap="round" />
        ))}
      </g>
    </g>
  );
}

const RAIN_DROPS = Array.from({ length: 24 }, (_, i) => ({
  x: 40 + ((i * 73) % 740),
  y: 20 + ((i * 47) % 360),
  delay: ((i % 6) * 0.14).toFixed(2),
}));

export function FarmScene({
  state, sellMode, onWater, onRefillWell, onCollectDrop, onTapPest, onSellAnimal, onProcessor, onUpgradeProcessor, onOpenMarket, onQuickSell,
}: Props): JSX.Element {
  const lv = levelById(state.levelId);
  const whUsed = warehouseUsed(state);
  const whItems = (Object.entries(state.warehouse) as [GoodId, number][]).filter(([, q]) => q > 0);

  // State pointer untuk Usap/Geser: sapu panen (Swipe-to-Collect) & siram beruntun (Drag-to-Water)
  const dragRef = useRef<{ active: boolean; mode: 'none' | 'water' | 'sweep'; lastX: number; lastY: number }>({
    active: false,
    mode: 'none',
    lastX: -999,
    lastY: -999,
  });

  const toArena = (svg: SVGSVGElement, clientX: number, clientY: number): { nx: number; ny: number; inPasture: boolean } => {
    const rect = svg.getBoundingClientRect();
    const sx = ((clientX - rect.left) / rect.width) * 800;
    const sy = ((clientY - rect.top) / rect.height) * 500;
    const nx = ((sx - AX0) / AW) * 100;
    const ny = ((sy - AY0) / AH) * 100;
    return { nx, ny, inPasture: nx >= 0 && nx <= 100 && ny >= 0 && ny <= 100 };
  };

  const sweepDropsNear = (nx: number, ny: number): boolean => {
    let hit = false;
    for (const d of [...state.drops]) {
      if (Math.hypot(d.x - nx, d.y - ny) < 8.5) {
        onCollectDrop(d.id);
        hit = true;
      }
    }
    return hit;
  };

  const onPasturePointerDown = (e: PointerEvent): void => {
    if (sellMode) return;
    const svg = (e.currentTarget as SVGRectElement).ownerSVGElement;
    if (!svg) return;
    const { nx, ny, inPasture } = toArena(svg, e.clientX, e.clientY);
    if (!inPasture) return;
    const swept = sweepDropsNear(nx, ny);
    dragRef.current = { active: true, mode: swept ? 'sweep' : 'water', lastX: nx, lastY: ny };
    if (!swept) onWater(nx, ny);
  };

  const onSvgPointerMove = (e: PointerEvent): void => {
    if (!dragRef.current.active || sellMode) return;
    const svg = e.currentTarget as SVGSVGElement;
    const { nx, ny, inPasture } = toArena(svg, e.clientX, e.clientY);
    if (!inPasture) return;
    // Selalu sapu telur/susu yang dilewati jari/kursor
    const swept = sweepDropsNear(nx, ny);
    if (swept) {
      dragRef.current.mode = 'sweep';
      return;
    }
    if (dragRef.current.mode === 'water') {
      const dist = Math.hypot(nx - dragRef.current.lastX, ny - dragRef.current.lastY);
      if (dist >= 16 && state.water >= 1) {
        dragRef.current.lastX = nx;
        dragRef.current.lastY = ny;
        onWater(nx, ny);
      }
    }
  };

  const endDrag = (): void => {
    dragRef.current.active = false;
    dragRef.current.mode = 'none';
  };

  const truckBaseX = 678;
  const truckX = state.truck.status === 'idle'
    ? truckBaseX
    : state.truck.status === 'going'
      ? truckBaseX + state.truck.progress * 155
      : truckBaseX + (1 - state.truck.progress) * 155;

  const fencePostsX = Array.from({ length: 13 }, (_, i) => AX0 + i * (AW / 12));
  const shakeX = state.shakeTimer > 0 ? Math.sin(state.shakeTimer * 95) * 4.5 : 0;
  const shakeY = state.shakeTimer > 0 ? Math.cos(state.shakeTimer * 75) * 3 : 0;

  return (
    <svg
      viewBox="0 0 800 500"
      class="tk-svg"
      role="application"
      aria-label="Arena peternakan Nge-Ternak"
      onPointerMove={onSvgPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onPointerLeave={endDrag}
    >
      <defs>
        <linearGradient id="tkSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color={state.rainTimer > 0 ? '#475569' : '#38bdf8'} />
          <stop offset="58%" stop-color={state.rainTimer > 0 ? '#94a3b8' : '#bae6fd'} />
          <stop offset="100%" stop-color={state.rainTimer > 0 ? '#cbd5e1' : '#fef3c7'} />
        </linearGradient>
        <linearGradient id="tkField" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#7bc45c" />
          <stop offset="100%" stop-color="#589b3b" />
        </linearGradient>
        <linearGradient id="tkPasture" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#b0df78" />
          <stop offset="50%" stop-color="#9ad162" />
          <stop offset="100%" stop-color="#84bf4c" />
        </linearGradient>
      </defs>

      <g transform={`translate(${shakeX.toFixed(1)},${shakeY.toFixed(1)})`}>
        {/* Langit pagi, matahari hangat, awan melayang & gunung kembar Nusantara */}
        <rect x={0} y={0} width={800} height={122} fill="url(#tkSky)" />
        {state.rainTimer <= 0 && (
          <>
            <circle cx={720} cy={38} r={26} fill="#fef08a" opacity={0.45} />
            <circle cx={720} cy={38} r={18} fill="#fde047" />
          </>
        )}
        <g class="tk-cloud-drift" opacity={0.85}>
          <g transform="translate(110,26)">
            <ellipse cx={0} cy={0} rx={22} ry={9} fill={state.rainTimer > 0 ? '#cbd5e1' : '#fff'} />
            <ellipse cx={16} cy={-4} rx={18} ry={11} fill={state.rainTimer > 0 ? '#e2e8f0' : '#fff'} />
            <ellipse cx={32} cy={1} rx={16} ry={8} fill={state.rainTimer > 0 ? '#cbd5e1' : '#fff'} />
          </g>
          <g transform="translate(510,20)">
            <ellipse cx={0} cy={0} rx={19} ry={8} fill={state.rainTimer > 0 ? '#cbd5e1' : '#fff'} />
            <ellipse cx={15} cy={-3} rx={16} ry={10} fill={state.rainTimer > 0 ? '#e2e8f0' : '#fff'} />
            <ellipse cx={28} cy={1} rx={14} ry={7} fill={state.rainTimer > 0 ? '#cbd5e1' : '#fff'} />
          </g>
        </g>

        {/* Siluet gunung berkabut di kejauhan */}
        <path d="M-20 112 L115 26 L245 112 Z" fill="#6d92a8" opacity={0.55} />
        <path d="M115 26 L160 55 L245 112 L150 112 Z" fill="#8db2c4" opacity={0.4} />
        <path d="M475 112 L615 22 L765 112 Z" fill="#6b8ea4" opacity={0.5} />

        {/* Perbukitan sawah terasering */}
        <path d="M0 98 Q125 46 260 86 Q400 34 545 80 Q675 40 800 86 L800 124 L0 124 Z" fill="#5da65a" />
        <path d="M40 94 Q130 68 220 92" fill="none" stroke="#9be07a" stroke-width={3} opacity={0.5} />
        <path d="M555 88 Q655 62 760 88" fill="none" stroke="#d9d86c" stroke-width={3.5} opacity={0.55} />
        <path d="M0 108 Q170 68 330 98 Q500 66 675 100 Q750 85 800 96 L800 132 L0 132 Z" fill="#73b95d" />

        {/* Kincir angin mini di bukit kiri & pohon kelapa */}
        <g transform="translate(178,76)" pointer-events="none">
          <polygon points="-7,22 -3,-4 3,-4 7,22" fill="#e5d5b5" stroke="#78350f" stroke-width={1.4} />
          <g transform="translate(0,-4)">
            <g class="tk-spin-slow">
              <line x1={0} y1={-16} x2={0} y2={16} stroke="#78350f" stroke-width={2} />
              <line x1={-16} y1={0} x2={16} y2={0} stroke="#78350f" stroke-width={2} />
              <rect x={-2} y={-15} width={5} height={10} fill="#fef3c7" stroke="#b45309" stroke-width={0.8} />
              <rect x={-3} y={5} width={5} height={10} fill="#fef3c7" stroke="#b45309" stroke-width={0.8} />
              <rect x={5} y={-2} width={10} height={5} fill="#fef3c7" stroke="#b45309" stroke-width={0.8} />
              <rect x={-15} y={-3} width={10} height={5} fill="#fef3c7" stroke="#b45309" stroke-width={0.8} />
            </g>
          </g>
        </g>
        <PalmTree x={252} y={100} s={0.88} />
        <PalmTree x={582} y={96} s={0.95} />
        <PalmTree x={614} y={104} s={0.74} />

        {/* Lahan hijau utama */}
        <rect x={0} y={102} width={800} height={324} fill="url(#tkField)" />
        <path d="M384 92 H416 V116 H384 Z" fill="#c9a87a" opacity={0.75} />
        <path d="M342 396 H378 V428 H342 Z" fill="#c9a87a" opacity={0.75} />

        {/* Jalan desa berbatu di bawah untuk kendaraan pasar */}
        <rect x={0} y={422} width={800} height={78} fill="#a8885e" />
        <rect x={0} y={428} width={800} height={54} fill="#d6bc92" />
        <line x1={0} y1={455} x2={800} y2={455} stroke="#ffffff75" stroke-width={2.5} stroke-dasharray="18 18" />

        {/* Bayangan & Padang Rumput Interaktif (mendukung klik & usap/geser!) */}
        <rect x={AX0 - 5} y={AY0 - 3} width={AW + 10} height={AH + 11} rx={18} fill="#14532d" opacity={0.22} />
        <rect
          x={AX0}
          y={AY0}
          width={AW}
          height={AH}
          rx={16}
          fill="url(#tkPasture)"
          stroke={sellMode ? '#eab308' : '#5c8a35'}
          stroke-width={sellMode ? 3 : 2}
          class="tk-pasture"
          onPointerDown={onPasturePointerDown}
        />
        <g pointer-events="none" opacity={0.4}>
          <ellipse cx={260} cy={195} rx={68} ry={28} fill="#c4eb8b" />
          <ellipse cx={530} cy={290} rx={82} ry={34} fill="#c4eb8b" />
          <ellipse cx={380} cy={330} rx={60} ry={22} fill="#76b441" />
        </g>

        {/* Pagar kayu 3D atas */}
        <g pointer-events="none">
          <line x1={AX0} y1={AY0 - 5} x2={AX0 + AW} y2={AY0 - 5} stroke="#8f5b30" stroke-width={4} />
          <line x1={AX0} y1={AY0 + 2} x2={AX0 + AW} y2={AY0 + 2} stroke="#b07642" stroke-width={3} />
          {fencePostsX.map((fx, i) => (
            <g key={`ft${i}`}>
              <rect x={fx - 3.5} y={AY0 - 12} width={7} height={18} rx={2} fill="#9c6438" stroke="#5c381a" stroke-width={1.2} />
              <rect x={fx - 2.5} y={AY0 - 11} width={2} height={15} fill="#c48a54" opacity={0.55} />
            </g>
          ))}
        </g>

        {/* Petak rumput hijau 3 tingkat pertumbuhan */}
        {state.grass.map((g) => {
          const gx = pxOf(g.x);
          const gy = pyOf(g.y);
          const s = 0.45 + g.amount * 0.72;
          return (
            <g key={g.id} transform={`translate(${gx.toFixed(1)},${gy.toFixed(1)}) scale(${s.toFixed(2)})`} pointer-events="none">
              <ellipse cx={0} cy={5} rx={24} ry={11} fill="#3f7c1f" opacity={0.42} />
              <ellipse cx={0} cy={2} rx={19} ry={9.5} fill="#5ec234" />
              <path d="M-13 2 Q-11 -10 -6 -11 M-3 3 Q-1 -12 3 -13 M6 3 Q10 -10 13 -9 M-8 6 Q-5 -4 -2 -4 M4 6 Q7 -4 10 -3" stroke="#286614" stroke-width={2.3} stroke-linecap="round" fill="none" />
              {g.amount > 0.65 && (
                <>
                  <circle cx={-8} cy={-3} r={2.2} fill="#fef08a" />
                  <circle cx={8} cy={0} r={1.8} fill="#fff" />
                  <circle cx={1} cy={-6} r={1.6} fill="#fda4af" />
                </>
              )}
            </g>
          );
        })}

        {/* Efek Cipratan Air */}
        {state.splashes.map((sp) => {
          const sx = pxOf(sp.x);
          const sy = pyOf(sp.y);
          const t = sp.age / 0.55;
          const r = 6 + t * 26;
          const op = Math.max(0, 1 - t);
          return (
            <g key={sp.id} transform={`translate(${sx.toFixed(1)},${sy.toFixed(1)})`} pointer-events="none" opacity={op.toFixed(2)}>
              <ellipse cx={0} cy={0} rx={r} ry={r * 0.48} fill="none" stroke="#38bdf8" stroke-width={2.2} />
              {[-1, 0, 1].map((d) => (
                <circle key={d} cx={d * (8 + t * 14)} cy={-4 - Math.sin(t * Math.PI) * 18} r={2.6} fill="#7dd3fc" />
              ))}
            </g>
          );
        })}

        {/* SUMUR AIR BEREVOLUSI */}
        <WellVector
          water={state.water}
          maxWater={state.maxWater}
          cost={state.wellRefillCost}
          level={state.upgrades.sumur}
          wellAnim={state.wellAnim}
          onClick={onRefillWell}
        />

        {/* 6 PABRIK OLAHAN BERKARAKTER UNIK + TOMBOL UPGRADE LV 1→3 */}
        {PROCESSOR_ORDER.filter((pid) => lv.unlockedProcessors.includes(pid)).map((pid) => {
          const def = PROCESSORS[pid];
          return (
            <FactoryVector
              key={pid}
              id={pid}
              proc={state.processors[pid]}
              hasInput={(state.warehouse[def.input] ?? 0) > 0}
              canAfford={state.coins >= def.cost}
              coins={state.coins}
              onClick={() => onProcessor(pid)}
              onUpgrade={() => onUpgradeProcessor(pid)}
            />
          );
        })}

        {/* HEWAN TERNAK EKSPRESIF */}
        {state.animals.map((a) => (
          <AnimalVector
            key={a.id}
            a={a}
            x={pxOf(a.x)}
            y={pyOf(a.y)}
            sellMode={sellMode}
            onSell={(e) => { e.stopPropagation(); onSellAnimal(a.id); }}
          />
        ))}

        {/* HEWAN PEMBANTU VEKTOR */}
        {state.helpers.map((h) => (
          <HelperVector key={h.id} h={h} x={pxOf(h.x)} y={pyOf(h.y)} />
        ))}

        {/* ITEM JATUH VEKTOR KUSTOM (bisa di-klik ATAU di-usap!) */}
        {state.drops.map((d) => {
          const dx = pxOf(d.x);
          const dy = pyOf(d.y);
          const expiring = d.age > d.maxAge - 4;
          return (
            <g
              key={d.id}
              transform={`translate(${dx.toFixed(1)},${dy.toFixed(1)})`}
              class={`tk-tap ${expiring ? 'tk-blink' : ''}`}
              onPointerDown={(e) => {
                e.stopPropagation();
                dragRef.current = { active: true, mode: 'sweep', lastX: d.x, lastY: d.y };
                onCollectDrop(d.id);
              }}
            >
              <circle cx={0} cy={0} r={27} fill="transparent" />
              <ellipse cx={0} cy={12} rx={12} ry={4.6} fill="#14532d" opacity={0.25} />
              <g class="tk-drop-bob">
                <circle cx={0} cy={0} r={16} fill="#fffbeb" fill-opacity={0.55} stroke="#f59e0b" stroke-width={1.2} stroke-dasharray="3 3" />
                <GoodVector good={d.good} scale={1.12} />
              </g>
            </g>
          );
        })}

        {/* HAMA VEKTOR KUSTOM */}
        {state.pests.map((p) => (
          <PestVector
            key={p.id}
            p={p}
            x={pxOf(p.x)}
            y={pyOf(p.y)}
            onTap={(e) => { e.stopPropagation(); onTapPest(p.id); }}
          />
        ))}

        {/* Pagar kayu depan + semak bunga sudut */}
        <g pointer-events="none">
          <line x1={AX0} y1={AY0 + AH - 3} x2={AX0 + AW} y2={AY0 + AH - 3} stroke="#8f5b30" stroke-width={4} />
          <line x1={AX0} y1={AY0 + AH + 4} x2={AX0 + AW} y2={AY0 + AH + 4} stroke="#b07642" stroke-width={3} />
          {fencePostsX.map((fx, i) => (
            <rect key={`fb${i}`} x={fx - 3.5} y={AY0 + AH - 9} width={7} height={18} rx={2} fill="#9c6438" stroke="#5c381a" stroke-width={1.2} />
          ))}
          {[[AX0 - 2, AY0 + AH + 6], [AX0 + AW + 2, AY0 + AH + 6]].map(([bx, by], i) => (
            <g key={i} transform={`translate(${bx},${by})`}>
              <ellipse cx={0} cy={0} rx={16} ry={9} fill="#2f855a" />
              <ellipse cx={-6} cy={-4} rx={9} ry={6} fill="#38a169" />
              <circle cx={-6} cy={-4} r={2.2} fill="#fef08a" />
              <circle cx={5} cy={-2} r={2} fill="#fda4af" />
            </g>
          ))}
        </g>

        {/* LUMBUNG GUDANG BEREVOLUSI */}
        <BarnVector used={whUsed} cap={state.warehouseCap} level={state.upgrades.gudang} items={whItems} onClick={onOpenMarket} />

        {/* KENDARAAN PASAR BEREVOLUSI */}
        <VehicleVector
          level={state.upgrades.kendaraan}
          status={state.truck.status}
          cargoValue={state.truck.cargoValue}
          whUsed={whUsed}
          x={truckX}
          onClick={onQuickSell}
        />

        {/* ITEM TERBANG MELENGKUNG MASUK KE LUMBUNG */}
        {state.flyers.map((fl) => {
          const t = Math.min(1, fl.age / 0.48);
          const ease = 1 - Math.pow(1 - t, 2);
          const x0 = pxOf(fl.fromX);
          const y0 = pyOf(fl.fromY);
          const tx = x0 + (360 - x0) * ease;
          const ty = y0 + (438 - y0) * ease - Math.sin(t * Math.PI) * 58;
          const sc = 1.15 - t * 0.45;
          return (
            <g key={fl.id} transform={`translate(${tx.toFixed(1)},${ty.toFixed(1)}) scale(${sc.toFixed(2)})`} pointer-events="none">
              <GoodVector good={fl.good} />
            </g>
          );
        })}

        {/* KOIN MELOMPAT BERKILAU SAAT TRUK PULANG */}
        {state.coinBurst > 0 && (
          <g pointer-events="none">
            {[-24, -10, 4, 18, 30].map((dx, i) => {
              const p = 1 - state.coinBurst / 1.25;
              const cy = 430 - p * 85 - Math.sin(p * Math.PI) * 30 - i * 4;
              const op = Math.max(0, 1 - p);
              return (
                <g key={i} transform={`translate(${(678 + dx).toFixed(1)},${cy.toFixed(1)})`} opacity={op.toFixed(2)}>
                  <circle cx={0} cy={0} r={7.5} fill="#facc15" stroke="#a16207" stroke-width={1.6} />
                  <text y={3} text-anchor="middle" font-size={8.5} font-weight={900} fill="#713f12">$</text>
                </g>
              );
            })}
          </g>
        )}

        {/* OVERLAY HUJAN BERKAH */}
        {state.rainTimer > 0 && (
          <g pointer-events="none">
            <rect x={0} y={0} width={800} height={500} fill="#38bdf8" opacity={0.11} />
            {RAIN_DROPS.map((rd, i) => (
              <line
                key={i}
                x1={rd.x}
                y1={rd.y}
                x2={rd.x - 8}
                y2={rd.y + 22}
                stroke="#bae6fd"
                stroke-width={2}
                stroke-linecap="round"
                class="tk-rain-drop"
                style={{ animationDelay: `${rd.delay}s` }}
              />
            ))}
          </g>
        )}

        {/* TEKS MENGAMBANG */}
        {state.notices.map((n) => {
          const nx = pxOf(n.x);
          const ny = pyOf(n.y) - n.age * 28;
          const op = Math.max(0, 1 - n.age / 1.35);
          return (
            <text
              key={n.id}
              x={nx.toFixed(1)}
              y={ny.toFixed(1)}
              text-anchor="middle"
              font-size={13}
              font-weight={900}
              fill={n.color}
              stroke="#1e293b"
              stroke-width={2.8}
              paint-order="stroke"
              opacity={op.toFixed(2)}
              pointer-events="none"
            >
              {n.text}
            </text>
          );
        })}
      </g>
    </svg>
  );
}
