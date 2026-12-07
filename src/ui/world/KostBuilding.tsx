import type { JSX } from 'preact';
import { t } from '../../i18n';
import { compareDate } from '../../engine/calendar';
import { boxFaces, points, project, shade } from '../../engine/iso';
import { isWeekend } from '../../engine/helpers';
import type { GameState, Room } from '../../engine/types';
import { KOST_SPOT } from '../../data/world';
import { shortRp } from '../scene/Room';
import { ACTIVITY_ICON } from '../scene/Person';
import { tenantVisual } from '../scene/activity';
import { FACADE_BY_ID, SIGN_BY_ID } from '../../data/decor';
import type { SeasonId } from '../../data/calendar';
import { interaction } from './draw';
import { FacadeAC, FacadePattern, RoofAndFacadeGear, SideStructures, TierExterior } from './progressDeco';
import { KostMarkers, SeasonDecor, type Marker, type MarkerCounts } from './seasonal';
import { MAX_FLOORS, MAX_ROOMS_PER_FLOOR } from '../../systems/expansion';
import { roomScore } from '../../systems/reputation';

export const FLOOR_PX = 34;

const BIKE_COLORS = ['#e8794f', '#3b9585', '#5b7c99', '#d9534f', '#f6d36b', '#8e6bbf'];
const BIKE_JOBS = new Set(['ojol', 'karyawan', 'pekerja_pabrik', 'perawat', 'guru_honorer']);

function hashId(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

/** Cahaya jendela kamar yang terisi dan menyala di malam hari; digambar di atas lapisan gelap. */
export function KostGlow({ g, hour }: { g: GameState; hour: number }) {
  const prop = g.properties[0]!;
  const fp = kostFootprint(g);
  const weekend = isWeekend(g.clock.date);
  const out: JSX.Element[] = [];
  for (let fl = 1; fl <= fp.floors; fl++) {
    prop.rooms.filter((r) => r.floor === fl).sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true })).forEach((r, c) => {
      const tenant = r.tenantId ? g.tenants[r.tenantId] : null;
      if (!tenant) return;
      const vis = tenantVisual(tenant, weekend, hour, g.clock.elapsedDays);
      if (!vis || vis.status === 'out') return;
      const z0 = (fl - 1) * FLOOR_PX + 9;
      const z1 = z0 + FLOOR_PX - 17;
      const y = fp.y + fp.d;
      out.push(<polygon key={r.id} points={points([[fp.x + c + 0.14, y, z0], [fp.x + c + 0.86, y, z0], [fp.x + c + 0.86, y, z1], [fp.x + c + 0.14, y, z1]])} fill="#ffd978" />);
    });
  }
  return <g pointer-events="none">{out}</g>;
}

export function kostFootprint(g: GameState): {
  x: number; y: number; w: number; d: number; floors: number; cols: number; unlockedFloors: number; unlockedCols: number;
} {
  const rooms = g.properties[0]!.rooms;
  const unlockedFloors = rooms.length ? Math.max(...rooms.map((r) => r.floor)) : 1;
  const unlockedCols = rooms.length ? Math.max(...[...new Set(rooms.map((r) => r.floor))].map((f) => rooms.filter((r) => r.floor === f).length)) : 0;
  const floors = Math.max(MAX_FLOORS, unlockedFloors);
  const cols = MAX_ROOMS_PER_FLOOR;
  return { x: KOST_SPOT.x, y: KOST_SPOT.y, w: cols, d: KOST_SPOT.d, floors, cols, unlockedFloors, unlockedCols };
}

interface Props {
  g: GameState;
  hour: number;
  night: number;
  zoom: number;
  onRoom: (id: string) => void;
  onEnter: () => void;
  /** Musim perayaan yang menghias kost. */
  festive?: SeasonId[];
  /** Mati listrik: jendela tidak menyala. */
  blackout?: boolean;
  /** Penanda kejadian, calon penghuni, dan tagihan telat di atas kost. */
  counts?: MarkerCounts;
  onMarker?: (sheet: Marker['id']) => void;
}

const tap = (fn: () => void) => () => {
  if (!interaction.moved) fn();
};

export function KostBuilding({ g, hour, night, zoom, onRoom, onEnter, festive = [], blackout = false, counts, onMarker }: Props) {
  const prop = g.properties[0]!;
  const fp = kostFootprint(g);
  const H = fp.floors * FLOOR_PX + 8;
  const f = boxFaces(fp.x, fp.y, fp.w, fp.d, H);
  const weekend = isWeekend(g.clock.date);
  const detail = zoom >= 1.05;
  const type = prop.rooms[0]?.type ?? 'campur';
  const facadeDef = FACADE_BY_ID[g.decor.facade] ?? FACADE_BY_ID.mint!;
  const wall = facadeDef.wall;
  const sign = SIGN_BY_ID[g.decor.sign] ?? SIGN_BY_ID.klasik!;

  const byFloor = (fl: number): Room[] => prop.rooms.filter((r) => r.floor === fl).sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));
  const wins: JSX.Element[] = [];
  const pills: JSX.Element[] = [];
  const lockedOverlay: JSX.Element[] = [];
  for (let fl = 1; fl <= fp.floors; fl++) {
    const flRooms = byFloor(fl);
    const floorUnlocked = flRooms.length > 0;
    if (!floorUnlocked) {
      const zBot = (fl - 1) * FLOOR_PX;
      const zTop = fl * FLOOR_PX;
      lockedOverlay.push(
        <g key={`lkfl${fl}`} pointer-events="none">
          <polygon points={points([[fp.x, fp.y + fp.d, zBot], [fp.x + fp.w, fp.y + fp.d, zBot], [fp.x + fp.w, fp.y + fp.d, zTop], [fp.x, fp.y + fp.d, zTop]])} fill="#141e29" opacity={0.56} />
          <polygon points={points([[fp.x + fp.w, fp.y + fp.d, zBot], [fp.x + fp.w, fp.y, zBot], [fp.x + fp.w, fp.y, zTop], [fp.x + fp.w, fp.y + fp.d, zTop]])} fill="#0e1620" opacity={0.62} />
        </g>,
      );
    }
    for (let c = 0; c < fp.cols; c++) {
      const r = flRooms[c];
      const z0 = (fl - 1) * FLOOR_PX + 9;
      const z1 = z0 + FLOOR_PX - 17;
      const u0 = c + 0.14;
      const u1 = c + 0.86;
      const y = fp.y + fp.d;
      const quad = points([[fp.x + u0, y, z0], [fp.x + u1, y, z0], [fp.x + u1, y, z1], [fp.x + u0, y, z1]]);
      const mid = project(fp.x + (u0 + u1) / 2, y, (z0 + z1) / 2);
      if (!r) {
        // Slot kamar atau lantai yang masih terkunci (jendela gelap tersegel + gembok halus)
        wins.push(
          <g key={`lk_${fl}_${c}`} class="tap" onClick={tap(onEnter)}>
            <polygon points={quad} fill={floorUnlocked ? '#273645' : '#1b2632'} stroke="#111922" stroke-width={1.2} />
            <polyline points={points([[fp.x + u0 + 0.06, y, (z0 + z1) / 2], [fp.x + u1 - 0.06, y, (z0 + z1) / 2]])} stroke="#364b5f" stroke-width={0.9} />
            {detail && (
              <g transform={`translate(${mid.sx},${mid.sy})`} pointer-events="none">
                <rect x={-3} y={-1} width={6} height={4.6} rx={1} fill={floorUnlocked ? '#f4c95d' : '#6c8296'} opacity={0.9} />
                <path d="M-1.8 -1 v-1.6 a1.8 1.8 0 0 1 3.6 0 v1.6" fill="none" stroke={floorUnlocked ? '#f4c95d' : '#6c8296'} stroke-width={1} />
              </g>
            )}
          </g>,
        );
        continue;
      }
      const tenant = r.tenantId ? g.tenants[r.tenantId] : null;
      const vis = tenant ? tenantVisual(tenant, weekend, hour, g.clock.elapsedDays) : null;
      const present = !!vis && vis.status !== 'out';
      const fill = !tenant ? '#8a5a3c' : present ? (night > 0.15 && !blackout ? '#ffe08a' : '#cfe9f5') : '#5f7f93';
      const overdue = !!tenant && g.invoices.some((i) => i.tenantId === tenant.id && i.status === 'open' && compareDate(i.due, g.clock.date) < 0);
      wins.push(
        <g key={r.id} class="tap" onClick={tap(() => onRoom(r.id))}>
          <polygon points={quad} fill={fill} stroke="#5a3a24" stroke-width={1.6} />
          <polyline points={points([[fp.x + u0 - 0.03, y, z0], [fp.x + u1 + 0.03, y, z0]])} stroke="#7a5233" stroke-width={1.4} />
          {tenant && (
            <polyline points={points([[fp.x + u0 + 0.08, y, z1 - 2], [fp.x + u1 - 0.14, y, z0 + 2]])} stroke="#ffffff66" stroke-width={1} />
          )}
          {!tenant && (
            <g stroke="#5a3a24" stroke-width={1.2}>
              <polyline points={points([[fp.x + u0, y, z0], [fp.x + u1, y, z1]])} />
              <polyline points={points([[fp.x + u1, y, z0], [fp.x + u0, y, z1]])} />
            </g>
          )}
          {detail && vis?.activity && present && <text x={mid.sx - 5} y={mid.sy + 4} font-size={11}>{ACTIVITY_ICON[vis.activity]}</text>}
          {overdue && <circle cx={mid.sx + 9} cy={mid.sy - 8} r={4} fill="#d9534f" stroke="#fff" stroke-width={1} />}
        </g>,
      );
      if (detail) {
        const p = project(fp.x + (u0 + u1) / 2, y, z1 + 1);
        pills.push(
          <g key={`p${r.id}`} transform={`translate(${p.sx},${p.sy})`} pointer-events="none">
            <rect x={-15} y={-12} width={30} height={10} rx={5} fill={overdue ? '#d9534f' : tenant ? '#fff' : '#f6d36b'} stroke="#0003" stroke-width={0.6} />
            <text y={-4.3} text-anchor="middle" font-size={6.4} font-weight={800} fill={overdue ? '#fff' : '#2b2b2b'}>{shortRp(tenant ? tenant.rent : r.rent)}</text>
          </g>,
        );
      }
    }
  }

  // balkon dengan pagar besi rapi & aksen jemuran
  const rails = Array.from({ length: fp.floors }, (_, i) => {
    const z = i * FLOOR_PX + 3;
    const y0 = fp.y + fp.d;
    const y1 = y0 + 0.22;
    return (
      <g key={`rl${i}`}>
        <polygon points={points([[fp.x, y0, z], [fp.x + fp.w, y0, z], [fp.x + fp.w, y1, z], [fp.x, y1, z]])} fill="#e7e2d3" stroke="#bdb6a2" stroke-width={0.6} />
        {Array.from({ length: fp.w * 3 + 1 }, (_, k) => (
          <polyline key={k} points={points([[fp.x + k / 3, y1, z], [fp.x + k / 3, y1, z + 7]])} fill="none" stroke="#9aa7ad" stroke-width={0.7} />
        ))}
        <polyline points={points([[fp.x, y1, z + 7], [fp.x + fp.w, y1, z + 7]])} fill="none" stroke="#5a6872" stroke-width={1.5} />
      </g>
    );
  });

  // motor penghuni berbentuk skuter detail parkir di depan
  const riders = Object.values(g.tenants).filter((t) => t.status !== 'pindah' && BIKE_JOBS.has(t.occupation)).slice(0, Math.max(2, fp.cols + 1));
  const bikes = riders.map((t, i) => {
    const x = fp.x + 0.22 + (i * (fp.w - 0.55)) / Math.max(1, riders.length - 1 || 1);
    const y = fp.y + fp.d + 0.58;
    const bf = boxFaces(x, y, 0.38, 0.14, 4.2, 1.8);
    const color = BIKE_COLORS[hashId(t.id) % BIKE_COLORS.length]!;
    const w1 = project(x + 0.06, y + 0.07, 1.6);
    const w2 = project(x + 0.32, y + 0.07, 1.6);
    const seat = project(x + 0.14, y + 0.07, 5.8);
    const bar = project(x + 0.32, y + 0.07, 7.6);
    return (
      <g key={`bk${t.id}`} pointer-events="none">
        <polygon points={bf.left} fill={color} /><polygon points={bf.right} fill={shade(color, 0.8)} /><polygon points={bf.top} fill={shade(color, 1.15)} />
        <ellipse cx={seat.sx} cy={seat.sy} rx={3.2} ry={1.3} fill="#252830" />
        <line x1={bar.sx - 1.5} y1={bar.sy} x2={bar.sx + 1.5} y2={bar.sy - 0.6} stroke="#2b2f36" stroke-width={1.2} stroke-linecap="round" />
        <circle cx={w1.sx} cy={w1.sy} r={1.9} fill="#222" /><circle cx={w2.sx} cy={w2.sy} r={1.9} fill="#222" />
      </g>
    );
  });
  const tank = project(fp.x + fp.w * 0.84, fp.y + fp.d * 0.5, H);

  // tangga beranak-tangga di sisi kanan
  const stairs: JSX.Element[] = [];
  for (let fl = 1; fl <= fp.floors; fl++) {
    const zStart = (fl - 1) * FLOOR_PX + 3;
    const zEnd = fl * FLOOR_PX;
    stairs.push(<polyline key={`st${fl}`} points={points([[fp.x + fp.w, fp.y + fp.d - 0.15, zStart], [fp.x + fp.w, fp.y + 0.15, zEnd]])} fill="none" stroke="#5b6973" stroke-width={2} />);
    stairs.push(<polyline key={`shr${fl}`} points={points([[fp.x + fp.w, fp.y + fp.d - 0.15, zStart + 6], [fp.x + fp.w, fp.y + 0.15, zEnd + 6]])} fill="none" stroke="#788894" stroke-width={1} />);
  }
  const slabs = Array.from({ length: fp.floors }, (_, i) => {
    const z = (i + 1) * FLOOR_PX;
    return (
      <g key={`sl${i}`}>
        <polyline points={points([[fp.x, fp.y + fp.d, z], [fp.x + fp.w, fp.y + fp.d, z]])} fill="none" stroke="#f4f1e8" stroke-width={3} />
        <polyline points={points([[fp.x + fp.w, fp.y + fp.d, z], [fp.x + fp.w, fp.y, z]])} fill="none" stroke="#d9d4c6" stroke-width={3} />
      </g>
    );
  });
  // Kost yang dibiarkan kotor dan rusak tampak kusam: noda air, bercak jamur, dan retakan makin banyak.
  const wear = Math.max(0, Math.min(1, (88 - roomScore(g)) / 70));
  const wearMarks: JSX.Element[] = [];
  if (wear > 0.12) {
    const yF = fp.y + fp.d;
    wearMarks.push(<polygon key="grime-l" points={f.left} fill="#3b3326" opacity={wear * 0.3} />);
    wearMarks.push(<polygon key="grime-r" points={f.right} fill="#3b3326" opacity={wear * 0.24} />);
    const streaks = Math.round(wear * fp.w * 2.4);
    for (let k = 0; k < streaks; k++) {
      const h = hashId(`${prop.id}s${k}`);
      const u = 0.1 + ((h % 90) / 100) * (fp.w - 0.2);
      const len = 10 + (h % 26) * wear * 2.2;
      wearMarks.push(<polyline key={`stk${k}`} points={points([[fp.x + u, yF, H - 5], [fp.x + u + 0.02, yF, H - 5 - len]])} stroke="#2a241a" stroke-width={1.6} opacity={0.18 + wear * 0.2} stroke-linecap="round" />);
    }
    if (wear > 0.3) {
      for (let k = 0; k < Math.round(wear * 4); k++) {
        const h = hashId(`${prop.id}c${k}`);
        const u = 0.2 + ((h % 80) / 100) * (fp.w - 0.4);
        const z = 8 + (h % 40);
        wearMarks.push(<polyline key={`crk${k}`} points={points([[fp.x + u, yF, z], [fp.x + u + 0.05, yF, z - 4], [fp.x + u - 0.02, yF, z - 7], [fp.x + u + 0.06, yF, z - 12]])} fill="none" stroke="#2a241a" stroke-width={0.9} opacity={0.55} />);
      }
    }
    if (wear > 0.5) {
      for (let k = 0; k < Math.round(wear * 5); k++) {
        const h = hashId(`${prop.id}m${k}`);
        const m = project(fp.x + 0.15 + ((h % 85) / 100) * (fp.w - 0.3), yF, 3 + (h % 8));
        wearMarks.push(<ellipse key={`mold${k}`} cx={m.sx} cy={m.sy} rx={3 + (h % 3)} ry={1.6} fill="#4f6b3a" opacity={0.45} />);
      }
    }
  }
  // jemuran di balkon lantai atas: satu helai per kamar berpenghuni, bergoyang pelan
  const laundry: JSX.Element[] = [];
  for (let fl = 2; fl <= fp.floors; fl++) {
    byFloor(fl).forEach((r, c) => {
      if (!r.tenantId) return;
      const h = hashId(r.id);
      const yy = fp.y + fp.d + 0.16;
      const z = (fl - 1) * FLOOR_PX + 3 + 8.5;
      const a = project(fp.x + c + 0.2, yy, z + 6.5), b2 = project(fp.x + c + 0.8, yy, z + 6.5);
      const col = ['#d9534f', '#f6d36b', '#5b9bd5', '#ffffff', '#8e6bbf', '#3ddc84'][h % 6]!;
      laundry.push(
        <g key={`lau${r.id}`} pointer-events="none">
          <line x1={a.sx} y1={a.sy} x2={b2.sx} y2={b2.sy} stroke="#5a6872" stroke-width={0.7} />
          <rect class="sway" style={`animation-delay:${(h % 7) * 0.3}s`} x={a.sx + (b2.sx - a.sx) * 0.3} y={a.sy + 0.5} width={5} height={7.5} rx={0.8} fill={col} stroke="#0002" stroke-width={0.3} />
          <rect class="sway" style={`animation-delay:${(h % 5) * 0.4}s`} x={a.sx + (b2.sx - a.sx) * 0.62} y={a.sy + 0.5} width={4} height={5.5} rx={0.8} fill={shade(col, 0.82)} stroke="#0002" stroke-width={0.3} />
        </g>,
      );
    });
  }
  const roofC = project(fp.x + fp.w / 2, fp.y + fp.d / 2, H);
  const front = project(fp.x + fp.w / 2, fp.y + fp.d + 0.55, 0);
  const ac = project(fp.x + fp.w * 0.25, fp.y + fp.d * 0.45, H);
  const hasPot = g.decor.owned.includes('pot_tanaman');
  const hasGardenLamp = g.decor.owned.includes('lampu_taman');
  const hasMural = g.decor.owned.includes('mural');
  const fasciaF = points([[fp.x, fp.y + fp.d, H - 4.5], [fp.x + fp.w, fp.y + fp.d, H - 4.5], [fp.x + fp.w, fp.y + fp.d, H], [fp.x, fp.y + fp.d, H]]);
  const fasciaR = points([[fp.x + fp.w, fp.y + fp.d, H - 4.5], [fp.x + fp.w, fp.y, H - 4.5], [fp.x + fp.w, fp.y, H], [fp.x + fp.w, fp.y + fp.d, H]]);

  return (
    <g>
      <g class="tap" onClick={tap(onEnter)}>
        <polygon points={f.left} fill={wall} />
        <polygon points={f.right} fill={shade(wall, 0.82)} />
        {zoom >= 0.8 && <FacadePattern fp={fp} H={H} pattern={facadeDef.pattern} dark={facadeDef.dark} />}
        <polygon points={points([[fp.x, fp.y + fp.d, 0], [fp.x + fp.w, fp.y + fp.d, 0], [fp.x + fp.w, fp.y + fp.d, 2.5], [fp.x, fp.y + fp.d, 2.5]])} fill={shade(wall, 0.72)} />
        {hasMural && (
          <polygon
            points={points([[fp.x + fp.w, fp.y + 0.35, 8], [fp.x + fp.w, fp.y + fp.d - 0.35, 8], [fp.x + fp.w, fp.y + fp.d - 0.35, H - 14], [fp.x + fp.w, fp.y + 0.35, H - 14]])}
            fill="#e8794f"
            opacity={0.75}
          />
        )}
        {slabs}
        {lockedOverlay}
        {rails}
        {stairs}
        {wearMarks}
        <polygon points={f.top} fill="#f3f1ea" stroke="#cfc9b8" stroke-width={1.2} />
        {/* listplang seng biru-abu bergaris */}
        <polygon points={fasciaF} fill="#5b7c99" stroke="#415d78" stroke-width={0.6} />
        <polygon points={fasciaR} fill="#415d78" />
        {/* unit AC outdoor berkisi kipas */}
        <g transform={`translate(${ac.sx},${ac.sy})`} pointer-events="none">
          <rect x={-5.5} y={-5.5} width={7.5} height={5.5} fill="#dfe5ea" stroke="#0002" stroke-width={0.5} />
          <circle cx={-3} cy={-2.8} r={1.5} fill="#5c6c78" />
          <rect x={2.8} y={-4.5} width={5.5} height={4.5} fill="#cdd5dc" stroke="#0002" stroke-width={0.5} />
          <circle cx={4.8} cy={-2.2} r={1.2} fill="#5c6c78" />
        </g>
        {/* tandon air Penguin biru */}
        <g transform={`translate(${tank.sx},${tank.sy})`}>
          <line x1={-3} y1={0} x2={-3} y2={3} stroke="#4e5d6c" stroke-width={1.1} />
          <line x1={3} y1={0} x2={3} y2={3} stroke="#4e5d6c" stroke-width={1.1} />
          <rect x={-4.4} y={-11.5} width={8.8} height={11.5} rx={1} fill="#4d8eb8" />
          <line x1={-4.4} y1={-6} x2={4.4} y2={-6} stroke="#31678c" stroke-width={0.7} />
          <ellipse cx={0} cy={-11.5} rx={4.4} ry={2.1} fill="#88bddc" />
        </g>
      </g>
      {g.warung.level > 0 && (() => {
        const wf = boxFaces(fp.x + fp.w + 0.08, fp.y + fp.d - 0.85, 0.72, 0.75, 16);
        return (
          <g pointer-events="none">
            <polygon points={wf.left} fill="#f6efe0" stroke="#8a5a3c" stroke-width={0.6} />
            <polygon points={wf.right} fill="#dfd4bd" />
            <polygon points={wf.top} fill="#e8794f" stroke="#b54d27" stroke-width={0.6} />
            <polygon points={points([[fp.x + fp.w + 0.14, fp.y + fp.d - 0.1, 4], [fp.x + fp.w + 0.74, fp.y + fp.d - 0.1, 4], [fp.x + fp.w + 0.74, fp.y + fp.d - 0.1, 10], [fp.x + fp.w + 0.14, fp.y + fp.d - 0.1, 10]])} fill="#d7edf7" stroke="#8a5a3c" stroke-width={0.5} />
          </g>
        );
      })()}
      {hasPot && [0.06, fp.w - 0.14].map((ox, i) => {
        const pp = project(fp.x + ox, fp.y + fp.d + 0.35, 0);
        return (
          <g key={`pot${i}`} transform={`translate(${pp.sx},${pp.sy})`} pointer-events="none">
            <polygon points="-2.5,-4 2.5,-4 1.8,0 -1.8,0" fill="#b5654a" />
            <circle cx={0} cy={-5.5} r={3} fill="#3f9a5b" />
          </g>
        );
      })}
      {hasGardenLamp && [0.3, fp.w - 0.3].map((ox, i) => {
        const lp = project(fp.x + ox, fp.y + fp.d + 0.38, 0);
        return (
          <g key={`gl${i}`} transform={`translate(${lp.sx},${lp.sy})`} pointer-events="none">
            <rect x={-0.7} y={-7} width={1.4} height={7} fill="#3a4350" />
            <circle cx={0} cy={-7.5} r={1.8} fill="#ffe9a0" />
          </g>
        );
      })}
      {/* Dekor eksklusif Toko Berlian: Air Mancur Halaman Sultan & Patung Maskot Juragan Emas */}
      {g.decor.owned.includes('air_mancur_sultan') && (() => {
        const fn = project(fp.x + fp.w * 0.5, fp.y + fp.d + 0.65, 0);
        return (
          <g transform={`translate(${fn.sx},${fn.sy})`} pointer-events="none">
            <ellipse cx={0} cy={1.4} rx={12} ry={5.5} fill="#efe7d4" stroke="#ca8a04" stroke-width={1} />
            <ellipse cx={0} cy={0.8} rx={9.5} ry={4.2} fill="#38bdf8" />
            <rect x={-1.8} y={-8} width={3.6} height={8} rx={1} fill="#f4d57a" stroke="#a16207" stroke-width={0.5} />
            <path class="twinkle" d="M0 -8 Q-6 -14 -7 -2 M0 -8 Q6 -14 7 -2" fill="none" stroke="#e0f7ff" stroke-width={1.1} stroke-linecap="round" />
          </g>
        );
      })()}
      {g.decor.owned.includes('patung_juragan') && (() => {
        const st = project(fp.x + fp.w - 0.55, fp.y + fp.d + 0.6, 0);
        return (
          <g transform={`translate(${st.sx},${st.sy})`} pointer-events="none">
            <ellipse cx={0} cy={1.6} rx={6.5} ry={2.6} fill="#00000030" />
            <rect x={-4.5} y={-5} width={9} height={6} rx={1} fill="#f5f2eb" stroke="#b8964c" stroke-width={0.8} />
            <rect x={-2.2} y={-13} width={4.4} height={8} rx={1.6} fill="#facc15" stroke="#a16207" stroke-width={0.6} />
            <circle cx={0} cy={-15.4} r={2.3} fill="#fde047" stroke="#a16207" stroke-width={0.6} />
            <polygon points="-2.5,-17.8 0,-21 2.5,-17.8" fill="#eab308" />
          </g>
        );
      })()}
      {g.decor.owned.includes('kucing_oren') && (() => {
        const ct = project(fp.x + 0.55, fp.y + fp.d + 0.52, 0);
        return (
          <g transform={`translate(${ct.sx},${ct.sy})`} pointer-events="none">
            <ellipse cx={0} cy={1.2} rx={4.5} ry={1.7} fill="#00000028" />
            <g class="bob">
              <ellipse cx={0} cy={-2.2} rx={3.6} ry={2.4} fill="#f59e0b" stroke="#b45309" stroke-width={0.45} />
              <circle cx={3} cy={-4.5} r={2.2} fill="#fbbf24" stroke="#b45309" stroke-width={0.45} />
              <polygon points="1.5,-6.2 2.2,-8.2 3,-6.4" fill="#f59e0b" />
              <polygon points="3.3,-6.4 4.2,-8.2 4.7,-6.1" fill="#f59e0b" />
              <path d="M-3.5 -2.5 Q-6.5 -6 -4.8 -7.5" fill="none" stroke="#d97706" stroke-width={1.1} stroke-linecap="round" />
            </g>
          </g>
        );
      })()}
      {g.decor.owned.includes('bonsai') && (() => {
        const bp = project(fp.x + fp.w * 0.9, fp.y + fp.d + 0.55, 0);
        return (
          <g transform={`translate(${bp.sx},${bp.sy})`} pointer-events="none">
            <ellipse cx={0} cy={1} rx={5} ry={2} fill="#00000025" />
            <rect x={-3} y={-3} width={6} height={3.5} rx={0.8} fill="#9a5b34" />
            <rect x={-0.7} y={-8} width={1.4} height={5} fill="#6b4a2b" />
            <ellipse cx={-2.4} cy={-9} rx={3.4} ry={2.4} fill="#3f9a5b" />
            <ellipse cx={2.4} cy={-10} rx={3.2} ry={2.2} fill="#58ab60" />
          </g>
        );
      })()}
      {g.decor.owned.includes('taman_vertikal') && (() => {
        const tp = project(fp.x + 0.6, fp.y + fp.d, 4);
        const tq = project(fp.x + 1.6, fp.y + fp.d, 4);
        return (
          <g pointer-events="none">
            <polygon points={points([[fp.x + 0.6, fp.y + fp.d + 0.02, 4], [fp.x + 1.6, fp.y + fp.d + 0.02, 4], [fp.x + 1.6, fp.y + fp.d + 0.02, 22], [fp.x + 0.6, fp.y + fp.d + 0.02, 22]])} fill="#3f9a5b" stroke="#2f7d4f" stroke-width={0.6} />
            {[0.2, 0.45, 0.7].map((k) => <circle key={k} cx={tp.sx + (tq.sx - tp.sx) * k} cy={tp.sy - 4 - k * 6} r={1.3} fill="#f4c95d" />)}
          </g>
        );
      })()}
      {g.decor.owned.includes('gazebo') && (() => {
        const gp = project(fp.x + fp.w * 0.62, fp.y + fp.d + 0.95, 0);
        return (
          <g transform={`translate(${gp.sx},${gp.sy})`} pointer-events="none">
            <ellipse cx={0} cy={1} rx={11} ry={4.2} fill="#00000025" />
            {[-7, 7].map((x) => <rect key={x} x={x - 0.7} y={-13} width={1.4} height={13} fill="#8a6040" />)}
            <polygon points="-11,-13 11,-13 0,-21" fill="#b4532f" stroke="#fff" stroke-width={0.5} />
            <rect x={-6} y={-4} width={12} height={1.6} fill="#7a4a2a" />
          </g>
        );
      })()}
      {g.decor.owned.includes('gapura_batik') && (() => {
        const ap = project(fp.x + fp.w + 0.3, fp.y + fp.d * 0.5, 0);
        return (
          <g transform={`translate(${ap.sx},${ap.sy})`} pointer-events="none">
            <rect x={-8} y={-20} width={3} height={20} fill="#6b4a2b" />
            <rect x={5} y={-20} width={3} height={20} fill="#6b4a2b" />
            <rect x={-9} y={-24} width={18} height={4.5} rx={1} fill="#1f5f8a" stroke="#e3b94f" stroke-width={0.8} />
            {[-5, 0, 5].map((x) => <polygon key={x} points={`${x - 1.6},-22 ${x},-23.6 ${x + 1.6},-22 ${x},-20.4`} fill="#e3b94f" />)}
          </g>
        );
      })()}
      {g.decor.owned.includes('kolam_koi') && (() => {
        const kp = project(fp.x + fp.w * 0.25, fp.y + fp.d + 0.65, 0);
        return (
          <g transform={`translate(${kp.sx},${kp.sy})`} pointer-events="none">
            <ellipse cx={0} cy={1} rx={10.5} ry={4.8} fill="#78716c" stroke="#44403c" stroke-width={0.7} />
            <ellipse cx={0} cy={0.8} rx={8.4} ry={3.5} fill="#0ea5e9" />
            <ellipse class="sway" cx={-2.8} cy={0.3} rx={2.2} ry={0.9} fill="#f97316" />
            <ellipse class="sway" style="animation-delay:0.6s" cx={2.5} cy={1.3} rx={2} ry={0.8} fill="#fef3c7" />
          </g>
        );
      })()}
      {g.decor.owned.includes('vespa_klasik') && (() => {
        const vp = project(fp.x + 0.25, fp.y + fp.d + 0.85, 0);
        return (
          <g transform={`translate(${vp.sx},${vp.sy})`} pointer-events="none">
            <ellipse cx={0} cy={1.4} rx={6.5} ry={2.2} fill="#00000030" />
            <circle cx={-3.4} cy={0} r={2} fill="#1f2937" />
            <circle cx={3.6} cy={0} r={2} fill="#1f2937" />
            <path d="M-5 -1.5 Q-2 -5 2.5 -4.5 L4.5 -1 Z" fill="#5eead4" stroke="#0f766e" stroke-width={0.6} />
            <rect x={-1.5} y={-5.8} width={4} height={1.8} rx={0.7} fill="#78350f" />
            <line x1={3} y1={-4.5} x2={4.2} y2={-8.2} stroke="#0f766e" stroke-width={1.1} />
            <circle cx={4.6} cy={-8.4} r={1.2} fill="#fef08a" />
          </g>
        );
      })()}
      {g.decor.owned.includes('mobil_sport') && (() => {
        const mc = project(fp.x + fp.w * 0.72, fp.y + fp.d + 0.92, 0);
        return (
          <g transform={`translate(${mc.sx},${mc.sy})`} pointer-events="none">
            <ellipse cx={0} cy={1.8} rx={13} ry={3.8} fill="#00000038" />
            <path d="M-11 0 L-9 -4.8 L-3 -7.8 L5 -7.5 L11 -3.8 L12 0 Z" fill="#dc2626" stroke="#7f1d1d" stroke-width={0.7} />
            <path d="M-4.5 -4.6 L-2 -6.8 L4.2 -6.6 L6.2 -4.4 Z" fill="#bae6fd" opacity={0.9} />
            <line x1={-9.5} y1={-2.2} x2={10.5} y2={-2.2} stroke="#facc15" stroke-width={0.9} />
            <circle cx={-6.5} cy={0.5} r={2.3} fill="#111827" stroke="#eab308" stroke-width={0.6} />
            <circle cx={6.5} cy={0.5} r={2.3} fill="#111827" stroke="#eab308" stroke-width={0.6} />
          </g>
        );
      })()}
      {g.decor.owned.includes('rooftop_taman') && (() => {
        const rt = project(fp.x + fp.w * 0.62, fp.y + fp.d * 0.38, H);
        return (
          <g transform={`translate(${rt.sx},${rt.sy})`} pointer-events="none">
            <ellipse cx={0} cy={1} rx={14} ry={6} fill="#22c55e" stroke="#15803d" stroke-width={0.8} opacity={0.92} />
            <circle cx={-7} cy={-2} r={4.2} fill="#16a34a" />
            <circle cx={6} cy={-2.5} r={4.5} fill="#4ade80" />
            <circle cx={0} cy={-3.5} r={3.8} fill="#15803d" />
            <rect x={-5} y={-8} width={10} height={1.4} fill="#92400e" />
            <line x1={-4.5} y1={-8} x2={-4.5} y2={0} stroke="#92400e" stroke-width={1} />
            <line x1={4.5} y1={-8} x2={4.5} y2={0} stroke="#92400e" stroke-width={1} />
          </g>
        );
      })()}
      {g.decor.owned.includes('helipad_sultan') && (() => {
        const hp = project(fp.x + fp.w * 0.36, fp.y + fp.d * 0.62, H + 0.5);
        return (
          <g transform={`translate(${hp.sx},${hp.sy})`} pointer-events="none">
            <ellipse cx={0} cy={0} rx={15} ry={7.2} fill="#334155" stroke="#facc15" stroke-width={1.3} />
            <ellipse cx={0} cy={0} rx={11.5} ry={5.3} fill="none" stroke="#fde047" stroke-width={0.9} stroke-dasharray="3 2" />
            <text y={2.4} text-anchor="middle" font-size={8.5} font-weight={900} fill="#facc15">H</text>
            <circle class="twinkle" cx={-13} cy={0} r={1.3} fill="#ef4444" />
            <circle class="twinkle" cx={13} cy={0} r={1.3} fill="#22c55e" />
          </g>
        );
      })()}
      {g.decor.owned.includes('lampu_gantung') && (() => {
        const a = project(fp.x, fp.y + fp.d + 0.08, H - 4);
        const b = project(fp.x + fp.w, fp.y + fp.d + 0.08, H - 4);
        const pts = Array.from({ length: 7 }, (_, i) => {
          const tt = i / 6;
          return { x: a.sx + (b.sx - a.sx) * tt, y: a.sy + (b.sy - a.sy) * tt + Math.sin(tt * Math.PI) * 5 };
        });
        return (
          <g pointer-events="none">
            <path d={`M${a.sx} ${a.sy} Q${(a.sx + b.sx) / 2} ${(a.sy + b.sy) / 2 + 8} ${b.sx} ${b.sy}`} fill="none" stroke="#475569" stroke-width={0.7} />
            {pts.map((pt, i) => (
              <circle key={`sl${i}`} class="twinkle" cx={pt.x} cy={pt.y} r={1.8} fill={i % 2 === 0 ? '#fde047' : '#fdba74'} />
            ))}
          </g>
        );
      })()}
      {bikes}
      {wins}
      {laundry}
      <TierExterior g={g} fp={fp} H={H} />
      <FacadeAC g={g} fp={fp} />
      <RoofAndFacadeGear g={g} fp={fp} H={H} />
      <SideStructures g={g} fp={fp} />
      {pills}
      {/* papan nama di atap */}
      <g transform={`translate(${roofC.sx},${roofC.sy - 14})`} class="tap" onClick={tap(onEnter)}>
        <rect
          x={-48}
          y={-22}
          width={96}
          height={26}
          rx={5}
          fill={sign.bg}
          stroke={sign.border}
          stroke-width={2}
          style={sign.glow ? { filter: `drop-shadow(0 0 4px ${sign.glow})` } : undefined}
        />
        <text y={-9} text-anchor="middle" font-size={9} font-weight={800} fill={sign.title}>{prop.name.toUpperCase()}</text>
        <text y={0} text-anchor="middle" font-size={6.3} font-weight={700} fill={sign.sub}>{t('scene.sign', { type: t(`roomtype.${type}`).toUpperCase() })}</text>
        <rect x={-30} y={4} width={2.5} height={7} fill="#8a5a3c" /><rect x={28} y={4} width={2.5} height={7} fill="#8a5a3c" />
      </g>
      <SeasonDecor fp={fp} H={H} festive={festive} />
      {counts && onMarker && <KostMarkers fp={fp} H={H} counts={counts} onOpen={onMarker} />}
      <g transform={`translate(${front.sx},${front.sy + 2})`} pointer-events="none" />
    </g>
  );
}
