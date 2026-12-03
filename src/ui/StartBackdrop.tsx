/** Latar layar awal: jalan kampung dengan deretan bangunan yang merata di seluruh lebar layar. */

const INK = '#5a3a24';

function Window({ x, y, w = 22, h = 20, lit = false }: { x: number; y: number; w?: number; h?: number; lit?: boolean }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={2.5} fill={lit ? '#ffe08a' : '#cfe9f5'} stroke={INK} stroke-width={1.5} />
      <line x1={x + w / 2} y1={y} x2={x + w / 2} y2={y + h} stroke="#fff" stroke-width={1.2} />
    </g>
  );
}

function Tree({ x, s = 1 }: { x: number; s?: number }) {
  return (
    <g transform={`translate(${x},234) scale(${s})`}>
      <ellipse cx={0} cy={1} rx={15} ry={4} fill="#00000022" />
      <rect x={-2.6} y={-30} width={5.2} height={30} fill="#7a5233" />
      <ellipse cx={0} cy={-46} rx={18} ry={20} fill="#3f9a5b" />
      <ellipse cx={-6} cy={-52} rx={10} ry={12} fill="#58b873" />
    </g>
  );
}

function Lamp({ x }: { x: number }) {
  return (
    <g transform={`translate(${x},234)`}>
      <rect x={-1.3} y={-50} width={2.6} height={50} fill="#4a525c" />
      <rect x={-1.3} y={-51.5} width={13} height={2.4} fill="#4a525c" />
      <circle cx={11} cy={-49} r={3.4} fill="#fff3c4" stroke="#4a525c" stroke-width={0.9} />
    </g>
  );
}

export function StartBackdrop() {
  return (
    <>
      <div class="start-clouds" aria-hidden="true">
        {[[6, 150, -20, 130], [14, 190, -95, 96], [24, 230, -150, 110]].map(([top, dur, delay, w], i) => (
          <svg key={i} class="cloud" style={`top:${top}%;animation-duration:${dur}s;animation-delay:${delay}s`} viewBox="0 0 120 50" width={w} height={Number(w) * 0.42}>
            <ellipse cx={34} cy={32} rx={28} ry={14} fill="#fff" /><ellipse cx={62} cy={24} rx={26} ry={18} fill="#fff" /><ellipse cx={88} cy={33} rx={24} ry={13} fill="#fff" />
          </svg>
        ))}
      </div>
      <svg class="start-backdrop" viewBox="0 0 1440 280" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        {/* siluet kota jauh */}
        <g fill="#8a7a62" opacity={0.16}>
          {[[10, 90, 70], [90, 50, 100], [200, 110, 64], [290, 70, 84], [400, 120, 60], [520, 80, 96], [640, 105, 70], [760, 60, 92], [880, 100, 66], [980, 75, 88], [1100, 115, 62], [1190, 55, 98], [1300, 95, 72], [1390, 120, 60]].map(([x, y, w], i) => (
            <rect key={i} x={x} y={y} width={w} height={234 - Number(y)} />
          ))}
        </g>
        <rect y={210} width={1440} height={24} fill="#9bd37a" />
        <rect y={222} width={1440} height={12} fill="#93cb72" />

        {/* warung */}
        <g transform="translate(24,234)">
          <rect x={0} y={-62} width={104} height={62} fill="#f4d9a0" stroke={INK} stroke-width={1.6} />
          <path d="M-6 -62 H110 V-48 H-6z" fill="#fff" stroke={INK} stroke-width={1.4} />
          {[0, 1, 2, 3, 4, 5].map((i) => <rect key={i} x={-6 + i * 19.3} y={-62} width={9.65} height={14} fill="#d94a3d" />)}
          <rect x={10} y={-40} width={50} height={20} rx={2} fill="#ffe9b0" stroke={INK} stroke-width={1.4} />
          <rect x={68} y={-40} width={24} height={40} fill="#6b4a33" stroke={INK} stroke-width={1.4} />
          <rect x={14} y={-76} width={76} height={16} rx={3} fill="#1f7a70" stroke={INK} stroke-width={1.4} />
          <text x={52} y={-64} text-anchor="middle" font-size={10} font-weight={900} fill="#fff6d6" font-family="Nunito Variable, sans-serif" letter-spacing={1}>WARUNG</text>
        </g>

        {/* rumah ungu */}
        <g transform="translate(176,234)">
          <rect x={0} y={-68} width={108} height={68} fill="#f1e3c8" stroke="#cbb99b" stroke-width={1.2} />
          <polygon points="-8,-68 54,-98 116,-68" fill="#8e6bbf" stroke="#6c4d99" stroke-width={1.2} />
          <Window x={16} y={-50} lit /><rect x={72} y={-50} width={20} height={20} rx={2} fill="#7fa8c4" stroke="#fff" stroke-width={1.5} />
          <rect x={46} y={-32} width={16} height={32} fill="#6b4a33" />
        </g>

        <Tree x={330} s={0.95} /><Lamp x={372} />

        {/* kost 2 lantai */}
        <g transform="translate(430,234)">
          <rect x={-8} y={-146} width={226} height={9} rx={2} fill="#f3f1ea" stroke="#cfc9b8" stroke-width={1.2} />
          <rect x={-10} y={-139} width={230} height={11} rx={1.5} fill="#5b7c99" stroke="#415d78" stroke-width={1.2} />
          <rect x={176} y={-166} width={14} height={20} fill="#7da0b8" /><ellipse cx={183} cy={-166} rx={7} ry={3} fill="#a9c4d6" />
          <rect x={0} y={-128} width={210} height={128} fill="#b9e6da" stroke="#1f7a70" stroke-width={2} />
          <rect x={0} y={-68} width={210} height={7} fill="#f4f1e8" stroke="#cfc9b8" stroke-width={1} />
          {[0, 1, 2].map((c) => <g key={c}><Window x={18 + c * 66} y={-112} w={38} h={30} lit={c !== 1} /><Window x={18 + c * 66} y={-48} w={38} h={30} lit={c === 2} /></g>)}
          <rect x={62} y={-100} width={86} height={18} rx={3} fill="#fff6d6" stroke={INK} stroke-width={1.4} />
          <text x={105} y={-87} text-anchor="middle" font-size={11} font-weight={900} fill="#1f7a70" font-family="Nunito Variable, sans-serif" letter-spacing={1.5}>NGE KOST</text>
        </g>

        <Tree x={692} s={1.05} />

        {/* minimarket */}
        <g transform="translate(730,234)">
          <rect x={0} y={-74} width={150} height={74} fill="#fdf4e1" stroke={INK} stroke-width={1.6} />
          <rect x={-4} y={-84} width={158} height={14} rx={2} fill="#2f6db5" stroke={INK} stroke-width={1.4} />
          <text x={75} y={-73.5} text-anchor="middle" font-size={9.5} font-weight={900} fill="#fff" font-family="Nunito Variable, sans-serif" letter-spacing={1.2}>MINIMARKET 24 JAM</text>
          <rect x={14} y={-52} width={72} height={36} rx={2} fill="#cfe9f5" stroke={INK} stroke-width={1.4} />
          <line x1={50} y1={-52} x2={50} y2={-16} stroke="#fff" stroke-width={1.4} />
          <rect x={100} y={-48} width={34} height={48} fill="#e8b24a" stroke={INK} stroke-width={1.4} /><rect x={104} y={-44} width={26} height={30} fill="#cfe9f5" opacity={0.85} />
        </g>

        <Lamp x={912} />

        {/* ruko warnet */}
        <g transform="translate(960,234)">
          <rect x={0} y={-104} width={150} height={104} fill="#8d9bd0" stroke="#3f4b86" stroke-width={2} />
          <rect x={-4} y={-110} width={158} height={9} rx={2} fill="#f3f1ea" stroke="#cfc9b8" stroke-width={1.2} />
          <rect x={10} y={-92} width={130} height={22} rx={4} fill="#1d2447" stroke="#5deaff" stroke-width={2} />
          <text x={75} y={-76} text-anchor="middle" font-size={15} font-weight={900} fill="#ffc176" font-family="Nunito Variable, sans-serif" letter-spacing={3}>WARNET</text>
          <rect x={10} y={-60} width={86} height={50} rx={3} fill="#1d2447" stroke="#3f4b86" stroke-width={1.6} />
          {[0, 1, 2, 3, 4, 5].map((i) => <rect key={i} x={16 + (i % 3) * 27} y={-54 + Math.floor(i / 3) * 21} width={21} height={14} rx={1.5} fill="#5deaff" opacity={0.92} />)}
          <rect x={104} y={-56} width={36} height={56} fill="#2a3358" stroke="#5deaff" stroke-width={1.6} /><rect x={110} y={-50} width={10} height={44} fill="#5deaff" opacity={0.25} /><rect x={124} y={-50} width={10} height={44} fill="#5deaff" opacity={0.25} />
        </g>

        <Tree x={1138} s={0.9} />

        {/* rumah atap pelana */}
        <g transform="translate(1172,234)">
          <rect x={0} y={-60} width={96} height={60} fill="#efe3cd" stroke="#cbb99b" stroke-width={1.2} />
          <polygon points="-8,-60 48,-96 104,-60" fill="#2f7d6d" stroke="#1f5d50" stroke-width={1.2} />
          <Window x={14} y={-44} lit /><Window x={60} y={-44} />
          <rect x={38} y={-28} width={16} height={28} fill="#6b4a33" />
        </g>

        {/* kost 3 lantai */}
        <g transform="translate(1296,234)">
          <rect x={-4} y={-190} width={140} height={9} rx={2} fill="#f3f1ea" stroke="#cfc9b8" stroke-width={1.2} />
          <rect x={0} y={-181} width={132} height={181} fill="#fde0c4" stroke="#b9774a" stroke-width={2} />
          {[0, 1, 2].map((r) => <g key={r}><rect x={0} y={-181 + (r + 1) * 60 - 5} width={132} height={5} fill="#f4e8d6" />{[0, 1].map((c) => <Window key={c} x={18 + c * 62} y={-170 + r * 60} w={34} h={32} lit={(r + c) % 2 === 0} />)}</g>)}
          <rect x={44} y={-196} width={44} height={14} rx={3} fill="#fff6d6" stroke={INK} stroke-width={1.3} />
          <text x={66} y={-186} text-anchor="middle" font-size={8.5} font-weight={900} fill="#b9774a" font-family="Nunito Variable, sans-serif" letter-spacing={1}>KOST PUTRA</text>
        </g>
        <Tree x={1426} s={0.85} />

        {/* trotoar dan jalan aspal */}
        <rect y={234} width={1440} height={14} fill="#ebe6d8" />
        <rect y={234} width={1440} height={1.5} fill="#d7d1c1" />
        <rect y={248} width={1440} height={32} fill="#4b4f58" />
        <path d="M0 264 H1440" stroke="#fff" stroke-width={2} stroke-dasharray="16 14" opacity={0.7} />

        {/* ojol lewat */}
        <g class="sb-ride">
          <g transform="translate(0,262)">
            <ellipse cx={0} cy={5} rx={18} ry={3} fill="#00000030" />
            <circle cx={-12} cy={2} r={5} fill="#1e293b" /><circle cx={12} cy={2} r={5} fill="#1e293b" />
            <rect x={-12} y={-8} width={26} height={7} rx={3} fill="#22a55a" stroke="#14532d" stroke-width={1} />
            <rect x={-2} y={-24} width={9} height={14} rx={3} fill="#22a55a" stroke="#14532d" stroke-width={1} />
            <circle cx={2.5} cy={-29} r={5} fill="#f2c9a0" stroke="#5a3a24" stroke-width={1} /><path d="M-3 -30a5.5 5.5 0 0111 0z" fill="#22a55a" />
            <rect x={-16} y={-16} width={13} height={11} rx={2} fill="#22a55a" stroke="#14532d" stroke-width={1} />
          </g>
        </g>
        {/* pejalan kaki */}
        <g class="sb-walk"><g transform="translate(0,234)"><ellipse cx={0} cy={0} rx={6} ry={2} fill="#00000030" /><rect x={-3.4} y={-14} width={6.8} height={10} rx={2.6} fill="#e0715f" stroke="#5a3a24" stroke-width={0.9} /><circle cx={0} cy={-18} r={4} fill="#f2c9a0" stroke="#5a3a24" stroke-width={0.9} /><rect x={-2.6} y={-4} width={2.2} height={5} fill="#334155" /><rect x={0.6} y={-4} width={2.2} height={5} fill="#334155" /></g></g>
      </svg>
    </>
  );
}
