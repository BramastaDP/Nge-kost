import type { MarketRegime, MonthlyReport } from '../../engine/types';

function shortRpCompact(n: number): string {
  const a = Math.abs(n);
  const s = n < 0 ? '-' : '';
  if (a >= 1_000_000) return `${s}${(a / 1_000_000).toFixed(1).replace('.0', '')}jt`;
  if (a >= 1_000) return `${s}${Math.round(a / 1000)}rb`;
  return `${s}${a}`;
}

export function NetBarChart({ reports }: { reports: MonthlyReport[] }) {
  if (reports.length < 2) return null;
  const W = 320;
  const H = 96;
  const padX = 10;
  const padTop = 14;
  const padBot = 18;
  const maxAbs = Math.max(100_000, ...reports.map((r) => Math.abs(r.net)));
  const hasNeg = reports.some((r) => r.net < 0);
  const plotH = H - padTop - padBot;
  const zeroY = hasNeg ? padTop + plotH * 0.62 : H - padBot;
  const posScale = (zeroY - padTop) / maxAbs;
  const negScale = hasNeg ? (H - padBot - zeroY) / maxAbs : 0;
  const step = (W - padX * 2) / reports.length;
  const bw = Math.max(8, Math.min(24, step * 0.68));

  return (
    <svg viewBox={`0 0 ${W} ${H}`} class="mini-chart" role="img" aria-label="Grafik laba bersih bulanan">
      <line x1={padX} y1={zeroY} x2={W - padX} y2={zeroY} stroke="#d6ccb5" stroke-width={1} />
      <text x={W - padX} y={10} text-anchor="end" font-size={8.5} font-weight={700} fill="#666">
        {shortRpCompact(Math.max(...reports.map((r) => r.net)))}
      </text>
      {reports.map((r, i) => {
        const x = padX + i * step + (step - bw) / 2;
        const h = Math.max(2, Math.abs(r.net) * (r.net >= 0 ? posScale : negScale));
        const y = r.net >= 0 ? zeroY - h : zeroY;
        const fill = r.net >= 0 ? '#2a9d8f' : '#e76f51';
        return (
          <g key={r.period}>
            <rect x={x} y={y} width={bw} height={h} rx={2.5} fill={fill} opacity={0.9}>
              <title>{`${r.period}: ${shortRpCompact(r.net)}`}</title>
            </rect>
            <text x={x + bw / 2} y={H - 4} text-anchor="middle" font-size={8} fill="#666">
              {r.period.slice(5)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

const REGIME_DOT: Record<MarketRegime, string> = {
  normal: '#2a9d8f',
  boom: '#d49a22',
  resesi: '#e76f51',
};

export function MarketSparkLine({
  history,
}: {
  history: { period: string; rentIndex: number; regime: MarketRegime }[];
}) {
  if (history.length < 2) return null;
  const W = 320;
  const H = 84;
  const padX = 14;
  const padTop = 12;
  const padBot = 18;
  const vals = history.map((h) => h.rentIndex);
  const lo = Math.min(0.8, ...vals) - 0.02;
  const hi = Math.max(1.2, ...vals) + 0.02;
  const xAt = (i: number) => padX + (i / (history.length - 1)) * (W - padX * 2);
  const yAt = (v: number) => padTop + (1 - (v - lo) / (hi - lo)) * (H - padTop - padBot);
  const pts = history.map((h, i) => `${xAt(i).toFixed(1)},${yAt(h.rentIndex).toFixed(1)}`).join(' ');
  const area = `${xAt(0).toFixed(1)},${H - padBot} ${pts} ${xAt(history.length - 1).toFixed(1)},${H - padBot}`;
  const yOne = yAt(1);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} class="mini-chart" role="img" aria-label="Grafik tren indeks sewa pasar">
      <defs>
        <linearGradient id="mktArea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#2a9d8f" stop-opacity="0.28" />
          <stop offset="1" stop-color="#2a9d8f" stop-opacity="0.02" />
        </linearGradient>
      </defs>
      <line x1={padX} y1={yOne} x2={W - padX} y2={yOne} stroke="#cfc5ae" stroke-dasharray="4 3" stroke-width={1} />
      <text x={padX} y={yOne - 3} font-size={8} fill="#666">1.00×</text>
      <polygon points={area} fill="url(#mktArea)" />
      <polyline points={pts} fill="none" stroke="#2a9d8f" stroke-width={2} stroke-linecap="round" stroke-linejoin="round" />
      {history.map((h, i) => (
        <g key={h.period}>
          <circle cx={xAt(i)} cy={yAt(h.rentIndex)} r={i === history.length - 1 ? 3.8 : 2.6} fill={REGIME_DOT[h.regime]} stroke="#fff" stroke-width={1}>
            <title>{`${h.period}: ${h.rentIndex.toFixed(2)}×`}</title>
          </circle>
          {(i === 0 || i === history.length - 1 || i % 3 === 0) && (
            <text x={xAt(i)} y={H - 4} text-anchor="middle" font-size={8} fill="#666">
              {h.period.slice(5)}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
}
