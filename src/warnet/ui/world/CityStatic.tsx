import { useMemo } from 'preact/hooks';
import { GRID, P, pts, toneOf } from './iso';
import { Box, Tree } from './parts';

const TOWERS = [
  { x: 0.4, y: 0.4, w: 2, d: 2, h: 290, c: '#9ea5b3' }, { x: 2.7, y: 0.3, w: 1.8, d: 1.8, h: 245, c: '#a8aebb' },
  { x: 4.9, y: 0.3, w: 1.8, d: 1.8, h: 205, c: '#9aa2b0' }, { x: 0.4, y: 2.8, w: 1.8, d: 1.8, h: 200, c: '#adb2be' },
];
const HOUSES = [
  { x: 7.3, y: 0.5, w: 1.9, d: 1.6, h: 46, r: '#2f7d6d', c: '#e8dcc4' }, { x: 8.9, y: 2.0, w: 1.3, d: 1.5, h: 48, r: '#c0553f', c: '#efe3cd' },
  { x: 7.2, y: 2.4, w: 1.3, d: 1.2, h: 40, r: '#6b4a3a', c: '#e6d6bd' }, { x: 0.6, y: 6.3, w: 1.7, d: 1.6, h: 46, r: '#3c6e9e', c: '#e9e1d0' },
  { x: 0.5, y: 8.5, w: 1.8, d: 1.4, h: 44, r: '#c0553f', c: '#efe3cd' }, { x: 3.0, y: 8.8, w: 1.6, d: 1.3, h: 42, r: '#2f7d6d', c: '#e8dcc4' },
  { x: 12.3, y: 1.2, w: 1.5, d: 1.6, h: 48, r: '#6b4a3a', c: '#e6d6bd' }, { x: 12.3, y: 4.0, w: 1.5, d: 1.6, h: 46, r: '#3c6e9e', c: '#e9e1d0' },
  { x: 12.3, y: 7.0, w: 1.5, d: 1.6, h: 50, r: '#c0553f', c: '#efe3cd' },
];
const TREES: [number, number, number][] = [
  [0.8, 10.5, 1], [2.6, 10.5, 1], [4.4, 10.5, 1], [6.2, 10.5, 1], [8.0, 10.5, 1], [9.6, 10.5, 1],
  [10.5, 1.2, 1], [10.5, 3.0, 1], [10.5, 4.8, 1], [10.5, 6.6, 1], [10.5, 8.4, 1],
  [3.1, 5.6, 1.1], [3.4, 6.7, 0.9], [9.6, 3.4, 1.1], [5.4, 3.0, 0.9], [6.5, 3.2, 1], [2.2, 5.3, 1],
  [12.6, 3.2, 1], [12.6, 6.4, 1], [12.6, 9.4, 1], [13.6, 10.4, 1], [1.4, 11.9 + 1.5, 1], [4.2, 13.1, 1], [7.4, 13.2, 1], [9.8, 12.9, 1],
];
const LAMPS: [number, number][] = [[1.5, 10.2], [4.0, 10.2], [6.5, 10.2], [9.0, 10.2], [10.2, 2.2], [10.2, 5.2], [10.2, 8.0]];

/** Kota isometrik statis: tanah, jalan, danau, rumah, menara, pohon, lampu jalan. */
export function CityStatic({ night, dusk }: { night: boolean; dusk: boolean }) {
  return useMemo(() => {
    const tone = toneOf(night, dusk); const c = tone.c;
    const tiles: preact.JSX.Element[] = [];
    for (let gx = 0; gx < GRID; gx++) for (let gy = 0; gy < GRID; gy++) {
      if ((gx + gy) % 2) continue;
      tiles.push(<polygon key={`t${gx}-${gy}`} points={pts([P(gx, gy), P(gx + 1, gy), P(gx + 1, gy + 1), P(gx, gy + 1)])} fill={c('#a6d67e')} />);
    }
    const items: { d: number; n: preact.JSX.Element }[] = [];
    TOWERS.forEach((t, i) => items.push({ d: t.x + t.w + t.y + t.d, n: <Box key={`tw${i}`} x={t.x} y={t.y} w={t.w} d={t.d} h={t.h} color={t.c} tone={tone} /> }));
    HOUSES.forEach((h, i) => items.push({ d: h.x + h.w + h.y + h.d, n: <Box key={`h${i}`} x={h.x} y={h.y} w={h.w} d={h.d} h={h.h} color={h.c} tone={tone} roof={{ color: h.r, h: 26 }} /> }));
    TREES.forEach(([gx, gy, s], i) => items.push({ d: gx + gy, n: <Tree key={`tr${i}`} gx={gx} gy={gy} s={s} tone={tone} /> }));
    LAMPS.forEach(([gx, gy], i) => {
      const [x, y] = P(gx, gy, 0);
      items.push({ d: gx + gy, n: <g key={`lp${i}`}><rect x={x - 1.4} y={y - 46} width={2.8} height={46} fill={c('#4a525c')} /><circle cx={x} cy={y - 48} r={4} fill={night ? '#fff3a8' : '#fff3c4'} stroke="#4a525c" stroke-width={1} />{night && <ellipse cx={x} cy={y - 4} rx={26} ry={11} fill="#fde68a" opacity={0.28} />}</g> });
    });
    items.sort((a, b) => a.d - b.d);
    const slab = (a: [number, number], b: [number, number], fill: string) => <polygon points={pts([a, b, [b[0], b[1] + 26], [a[0], a[1] + 26]])} fill={fill} stroke="#1e293b" stroke-width={1.4} />;
    return (
      <g>
        {slab(P(0, GRID), P(GRID, GRID), c('#8a5f3a'))}
        {slab(P(GRID, 0), P(GRID, GRID), c('#74502f'))}
        <polygon points={pts([P(0, 0), P(GRID, 0), P(GRID, GRID), P(0, GRID)])} fill={c('#94cc6a')} stroke="#1e293b" stroke-width={1.6} />
        {tiles}
        {/* trotoar */}
        <polygon points={pts([P(0, 10), P(GRID, 10), P(GRID, 13), P(0, 13)])} fill={c('#e9e3d3')} />
        <polygon points={pts([P(10, 0), P(13, 0), P(13, GRID), P(10, GRID)])} fill={c('#e9e3d3')} />
        {/* jalan */}
        <polygon points={pts([P(0, 11), P(GRID, 11), P(GRID, 12), P(0, 12)])} fill={c('#4b4f58')} />
        <polygon points={pts([P(11, 0), P(12, 0), P(12, GRID), P(11, GRID)])} fill={c('#4b4f58')} />
        <polyline points={pts([P(0, 11.5), P(GRID, 11.5)])} fill="none" stroke="#fff" stroke-width={2.4} stroke-dasharray="16 14" opacity={0.75} />
        <polyline points={pts([P(11.5, 0), P(11.5, GRID)])} fill="none" stroke="#fff" stroke-width={2.4} stroke-dasharray="16 14" opacity={0.75} />
        {/* zebra */}
        {[0, 1, 2, 3, 4].map((k) => <polygon key={k} points={pts([P(10.15 + k * 0.32, 11.05), P(10.4 + k * 0.32, 11.05), P(10.4 + k * 0.32, 11.95), P(10.15 + k * 0.32, 11.95)])} fill="#fff" opacity={0.8} />)}
        {/* danau */}
        <polygon points={pts([P(12.8, 12.8), P(GRID, 12.8), P(GRID, GRID), P(12.8, GRID)])} fill={c('#4aa8de')} stroke="#1e293b" stroke-width={1.2} />
        <polygon points={pts([P(13.0, 13.2), P(13.7, 13.2), P(13.7, 13.5), P(13.0, 13.5)])} fill="#ffffff55" />
        {items.map((i) => i.n)}
      </g>
    );
  }, [night, dusk]);
}
