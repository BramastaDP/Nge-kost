/** Grafik batang sederhana (laba positif hijau, negatif merah). */
export function MiniChart({ values, labels }: { values: number[]; labels: string[] }) {
  const W = 320; const H = 130; const pad = 18;
  const max = Math.max(1, ...values.map((v) => Math.abs(v)));
  const n = values.length; const bw = Math.min(26, (W - pad * 2) / n - 4);
  const zero = H / 2 + (values.some((v) => v < 0) ? 0 : H / 2 - 22) - (values.some((v) => v < 0) ? 0 : 0);
  const base = values.some((v) => v < 0) ? H / 2 : H - 22;
  void zero;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style="width:100%;height:auto" role="img" aria-label="Grafik laba harian">
      <line x1={pad} x2={W - pad} y1={base} y2={base} stroke="#94a3b8" stroke-width={1.5} />
      {values.map((v, i) => {
        const x = pad + (i + 0.5) * ((W - pad * 2) / n);
        const h = (Math.abs(v) / max) * (base - 14);
        const y = v >= 0 ? base - h : base;
        return (
          <g key={i}>
            <rect x={x - bw / 2} y={y} width={bw} height={Math.max(2, h)} rx={4} fill={v >= 0 ? '#22c55e' : '#dc2626'} stroke="#1e293b" stroke-width={1.5} />
            <text x={x} y={H - 6} text-anchor="middle" font-size={9} font-family="JetBrains Mono Variable, monospace" fill="#475569">{labels[i]}</text>
          </g>
        );
      })}
    </svg>
  );
}
