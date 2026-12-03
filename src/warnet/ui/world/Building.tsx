import { Gamer, lookOf } from '../Gamer';
import { store } from '../store';
import { img } from '../kit';
import { FH, P, pts, shade, type Pt, type Tone } from './iso';
import { MAX_REGULAR } from '../../data/catalog';
import { regulars, vips } from '../../engine/state';
import type { Station, WarnetState } from '../../engine/types';

export const BX = 4; export const BY = 4; export const BW = 4; export const BD = 3;
const U = (BW * 128) / 2; // lebar panel lantai (px) pada sisi kiri-bawah
const SPR = 58;

export interface FloorPlan { kind: 'reg' | 'vip' | 'ghost-reg' | 'ghost-vip'; stations: Station[]; slot: number }

/** Susunan lantai: 4 bilik reguler per lantai, lalu lantai VIP, lalu kerangka lantai berikutnya. */
export function floorPlan(s: WarnetState): FloorPlan[] {
  const regs = regulars(s); const out: FloorPlan[] = [];
  const rf = Math.max(1, Math.min(4, Math.ceil(regs.length / 4)));
  for (let i = 0; i < rf; i++) out.push({ kind: 'reg', stations: regs.slice(i * 4, i * 4 + 4), slot: -1 });
  if (s.floor2) out.push({ kind: 'vip', stations: vips(s), slot: -1 });
  if (!s.floor2) out.push({ kind: regs.length >= 16 || regs.length < rf * 4 ? 'ghost-vip' : (rf < 4 ? 'ghost-reg' : 'ghost-vip'), stations: [], slot: -1 });
  else if (regs.length >= rf * 4 && rf < 4 && regs.length < MAX_REGULAR) out.push({ kind: 'ghost-reg', stations: [], slot: -1 });
  return out;
}

const origin = (i: number): Pt => P(BX, BY + BD, (i + 1) * FH);
/** Titik layar sebuah bilik pada panel lantai (untuk angka melayang). */
export function stationPoint(s: WarnetState, id: string): Pt | null {
  const plan = floorPlan(s);
  for (let i = 0; i < plan.length; i++) {
    const k = plan[i]!.stations.findIndex((x) => x.id === id);
    if (k >= 0) { const [ox, oy] = origin(i); const u = 6 + k * 62 + SPR * 0.6; return [ox + u, oy + 0.5 * u + 14]; }
  }
  return null;
}

export function Building({ s, tone }: { s: WarnetState; tone: Tone }) {
  const plan = floorPlan(s); const solid = plan.filter((f) => !f.kind.startsWith('ghost')).length;
  const Hs = solid * FH; const c = tone.c; const night = tone.night;
  const frontal = (i: number) => { const [ox, oy] = origin(i); return `matrix(1 0.5 0 1 ${ox.toFixed(1)} ${oy.toFixed(1)})`; };
  const openFloor = (kind: FloorPlan['kind']) => () => {
    if (kind === 'ghost-reg') store.openSheet('upgrade');
    else if (kind === 'ghost-vip') store.openSheet('toko');
    else { store.setFloor(kind === 'vip' ? 2 : 1); store.setView('dalam'); }
  };
  const rightPt = (u: number, z: number): Pt => P(BX + BW, BY + u * BD, z);
  const rquad = (u0: number, u1: number, z0: number, z1: number) => pts([rightPt(u0, z0), rightPt(u1, z0), rightPt(u1, z1), rightPt(u0, z1)]);
  const wallR = c('#e2d9c4');

  const renderFloor = (f: FloorPlan, i: number) => {
        const ghost = f.kind.startsWith('ghost'); const vip = f.kind === 'vip';
        const tier = vip ? 'bilik_vip' : s.gear.monitor >= 4 || s.gear.pc >= 3 ? 'bilik_3' : s.gear.monitor >= 2 || s.gear.pc >= 2 ? 'bilik_2' : 'bilik_1';
        return (
          <g key={i} transform={frontal(i)}>
            <rect width={U} height={FH} fill={ghost ? '#ffffffcc' : vip ? '#ece2ff' : '#fff6dd'} stroke="#1e293b" stroke-width={2} stroke-dasharray={ghost ? '7 5' : undefined} />
            {!ghost && <>
              <rect y={0} width={U} height={6} fill={vip ? '#d6c7f2' : '#ead9b3'} />
              <rect y={FH - 10} width={U} height={10} fill={vip ? '#9a7fd0' : '#c58b52'} stroke="#1e293b" stroke-width={1.2} />
              {[64, 192].map((x) => <g key={x}><line x1={x} x2={x} y1={6} y2={14} stroke="#1e293b" stroke-width={1.2} /><path d={`M${x - 9} 22 Q${x} 10 ${x + 9} 22z`} fill="#fbbf24" stroke="#1e293b" stroke-width={1.2} /><ellipse cx={x} cy={26} rx={20} ry={8} fill="#fde68a" opacity={night ? 0.35 : 0.12} /></g>)}
              {f.stations.map((st, k) => {
                const sx = 6 + k * 62; const sy = FH - 12 - 52.7;
                const cust = s.customers.find((x) => x.id === st.customerId);
                const order = s.orders.find((o) => o.stationId === st.id);
                return (
                  <g key={st.id}>
                    <image href={img(tier)} x={sx} y={sy} width={SPR} height={52.7} style={st.status === 'rusak' ? 'filter:grayscale(1)' : undefined} />
                    {cust && <Gamer look={lookOf(cust.id, cust.kind)} mad={cust.satisfaction < 40} at={{ x: sx + SPR * 0.66 - 12, y: sy + 52.7 * 0.72 - 26, width: 24, height: 27 }} />}
                    {order && <image class="mbub" href={img('bubble_mie')} x={sx + SPR * 0.5} y={sy - 8} width={22} height={22} />}
                    {st.status === 'rusak' && <image class="mbub" href={img('bubble_wifi')} x={sx + SPR * 0.5} y={sy - 8} width={22} height={22} />}
                  </g>
                );
              })}
              {f.kind === 'reg' && f.stations.length < 4 && i === plan.filter((x) => x.kind === 'reg').length - 1 && (
                <g><rect x={6 + f.stations.length * 62 + 4} y={FH - 12 - 40} width={50} height={40} rx={6} fill="#ffffff80" stroke="#1e293b88" stroke-width={1.6} stroke-dasharray="5 4" /><text x={6 + f.stations.length * 62 + 29} y={FH - 12 - 14} text-anchor="middle" font-size={22} fill="#1e293b99" font-family="Fredoka Variable, sans-serif">+</text></g>
              )}
            </>}
            {ghost && <text x={U / 2} y={FH / 2 + 5} text-anchor="middle" font-size={14} font-weight={700} fill="#1e293bb0" font-family="Fredoka Variable, sans-serif">{f.kind === 'ghost-vip' ? 'Lantai VIP • butuh 4,8★' : '+ Lantai baru'}</text>}
            <text x={5} y={FH - 14} font-size={9} font-weight={700} fill="#1e293bcc" font-family="Fredoka Variable, sans-serif">{vip ? 'VIP' : ghost ? '' : `Lt ${plan.slice(0, i + 1).filter((x) => x.kind === 'reg').length}`}</text>
            <rect class="floorhit" width={U} height={FH} fill="transparent" onClick={openFloor(f.kind)} style="cursor:pointer" />
          </g>
        );
      };

  return (
    <g>
      {/* sisi kanan (dinding utuh) */}
      <polygon points={pts([P(BX + BW, BY, 0), P(BX + BW, BY + BD, 0), P(BX + BW, BY + BD, Hs), P(BX + BW, BY, Hs)])} fill={wallR} stroke="#1e293b" stroke-width={1.8} stroke-linejoin="round" />
      {plan.slice(0, solid).map((f, i) => [0.1, 0.4, 0.7].map((u) => (i === 0 && u === 0.4 ? (
        <polygon key={`d${i}${u}`} points={rquad(0.36, 0.62, 0, 36)} fill="#7c4a1d" stroke="#1e293b" stroke-width={1.2} />
      ) : (
        <polygon key={`w${i}${u}`} points={rquad(u, u + 0.2, i * FH + 26, i * FH + 56)} fill={night ? '#f6d86a' : '#a9cfe6'} stroke="#475569" stroke-width={1} />
      ))))}
      {/* lantai-lantai (potongan melintang) */}
      {plan.map((f, i) => (f.kind.startsWith('ghost') ? null : renderFloor(f, i)))}
      {/* tangga luar di ujung kiri */}
      {plan.slice(0, solid).map((_, i) => {
        const [ox, oy] = origin(i);
        const p = (u: number, v: number): Pt => [ox + u, oy + 0.5 * u + v];
        return <polyline key={`st${i}`} points={pts([p(-2, FH), p(-18, FH * 0.62), p(-2, FH * 0.3), p(-18, 0)])} fill="none" stroke="#1e293b" stroke-width={2} />;
      })}
      {/* atap */}
      <polygon points={pts([P(BX, BY, Hs), P(BX + BW, BY, Hs), P(BX + BW, BY + BD, Hs), P(BX, BY + BD, Hs)])} fill={c('#faf6ec')} stroke="#1e293b" stroke-width={1.8} stroke-linejoin="round" />
      <polygon points={pts([P(BX - 0.04, BY + BD + 0.04, Hs), P(BX + BW + 0.04, BY + BD + 0.04, Hs), P(BX + BW + 0.04, BY + BD + 0.04, Hs + 9), P(BX - 0.04, BY + BD + 0.04, Hs + 9)])} fill={c('#5b7c99')} stroke="#1e293b" stroke-width={1.6} />
      <polygon points={pts([P(BX + BW + 0.04, BY, Hs), P(BX + BW + 0.04, BY + BD + 0.04, Hs), P(BX + BW + 0.04, BY + BD + 0.04, Hs + 9), P(BX + BW + 0.04, BY, Hs + 9)])} fill={c(shade('#5b7c99', -0.18))} stroke="#1e293b" stroke-width={1.6} />
      {(() => { const [x, y] = P(BX + 3.2, BY + 0.9, Hs); return <g><ellipse cx={x} cy={y} rx={17} ry={7} fill="#00000022" /><rect x={x - 12} y={y - 28} width={24} height={26} fill={c('#3b82f6')} stroke="#1e293b" stroke-width={1.4} /><ellipse cx={x} cy={y - 28} rx={12} ry={5} fill={c('#7db4f8')} stroke="#1e293b" stroke-width={1.4} /></g>; })()}
      {/* papan nama di sisi kanan, bagian atas */}
      {(() => {
        const [ox, oy] = P(BX + BW, BY + BD, Hs - 8);
        return (
          <g transform={`matrix(1 -0.5 0 1 ${ox.toFixed(1)} ${oy.toFixed(1)})`} class="signgrp" onClick={() => store.openSheet('profil')} style="cursor:pointer">
            <rect x={6} y={-2} width={178} height={34} rx={6} fill="#1e2a52" stroke="#fbbf24" stroke-width={2.6} />
            <text x={95} y={22} text-anchor="middle" font-size={s.name.length > 12 ? 14 : 18} font-weight={900} fill="#ffc83d" font-family="Fredoka Variable, sans-serif" letter-spacing="1" class="neon" textLength={Math.min(160, s.name.length * 12)} lengthAdjust="spacingAndGlyphs">{s.name.length > 16 ? s.name.slice(0, 16) : s.name}</text>
          </g>
        );
      })()}
      {plan.map((f, i) => (f.kind.startsWith('ghost') ? renderFloor(f, i) : null))}
      {/* ghost: rangka lantai berikutnya di sisi kanan */}
      {plan.length > solid && (
        <polygon points={pts([P(BX + BW, BY, Hs), P(BX + BW, BY + BD, Hs), P(BX + BW, BY + BD, Hs + FH), P(BX + BW, BY, Hs + FH)])} fill="#ffffff55" stroke="#1e293b" stroke-width={1.6} stroke-dasharray="7 5" />
      )}
    </g>
  );
}
