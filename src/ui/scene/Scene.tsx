import { useEffect, useRef, useState } from 'preact/hooks';
import { t } from '../../i18n';
import { compareDate } from '../../engine/calendar';
import { flagActive } from '../../engine/events/conditions';
import { isWeekend } from '../../engine/helpers';
import type { GameState, Room } from '../../engine/types';
import { FACADE_BY_ID, SIGN_BY_ID } from '../../data/decor';
import { C, skyAt } from './palette';
import { hashStr, tenantVisual, type Activity } from './activity';
import { hasCommon } from '../../systems/facilities';
import { Person } from './Person';
import { tintSky, weatherAt } from '../world/weather';
import { ROOM_H, ROOM_W, RentPill, RoomView } from './Room';
import { SceneCommons, SceneTierDeco } from './Commons';

const SLAB = 10;
const FLOOR_H = ROOM_H + SLAB;

interface Props {
  g: GameState;
  hour: number;
  selectedRoom: string | null;
  hasSheet?: boolean;
  onRoom: (id: string) => void;
  /** Ketuk slot perabot kosong di kamar: buka toko kamar itu. */
  onShop?: (roomId: string) => void;
}

/** Skuter matic yang parkir di depan kost dengan jok, setang, spakbor, dan knalpot. */
function Motor({ x, y, color }: { x: number; y: number; color: string }) {
  return (
    <g transform={`translate(${x},${y})`}>
      <ellipse cx={12} cy={0.5} rx={12} ry={2.2} fill="#00000028" />
      <circle cx={4.2} cy={-4} r={3.8} fill="#23262d" />
      <circle cx={4.2} cy={-4} r={1.8} fill="#aeb8c2" />
      <circle cx={20} cy={-4} r={3.8} fill="#23262d" />
      <circle cx={20} cy={-4} r={1.8} fill="#aeb8c2" />
      {/* knalpot & dek kaki */}
      <rect x={4} y={-5.8} width={8.5} height={2} rx={0.9} fill="#6b747d" />
      <path d="M5 -7 h11 l2.5 -7.5 h3 l-2 8.5 h-15 Z" fill={color} />
      {/* bodi samping & jok */}
      <path d="M3 -7.5 q2.5 -6.2 10.5 -5.8 l1 5.8 Z" fill={color} />
      <path d="M4.5 -12.8 q4.5 -1.4 8.5 -0.4 l-0.8 2 h-7.8 Z" fill="#2b2f36" />
      {/* setang, kaca spion & lampu */}
      <rect x={16.5} y={-18.5} width={4.5} height={4.5} rx={1.2} fill={color} />
      <circle cx={21} cy={-16} r={1.3} fill="#fff3b0" />
      <line x1={18.5} y1={-18.5} x2={16.5} y2={-21} stroke="#2b2f36" stroke-width={1} />
      <ellipse cx={16.2} cy={-21.3} rx={1.5} ry={0.9} fill="#2b2f36" />
    </g>
  );
}

/** Pohon rimbun berlapis dengan cabang & bayangan tajuk. */
function SceneTree({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x},${y}) scale(${s})`} pointer-events="none">
      <ellipse cx={0} cy={1} rx={18} ry={4.5} fill="#00000024" />
      <path d="M-3 0 L-2.2 -30 H2.2 L3.4 0 Z" fill="#744c2e" />
      <path d="M-1.5 -18 L-9 -27 M1.5 -21 L8 -29" stroke="#744c2e" stroke-width={2.2} stroke-linecap="round" />
      <ellipse cx={-9} cy={-37} rx={12} ry={11} fill="#34854d" />
      <ellipse cx={9} cy={-38} rx={12} ry={11} fill="#3f9a5b" />
      <ellipse cx={0} cy={-44} rx={15} ry={14} fill="#46a863" />
      <ellipse cx={-4} cy={-48} rx={9} ry={8.5} fill="#62be79" />
    </g>
  );
}

/** Lampu jalan bergaya leher angsa lengkap dengan kap lampu kaca. */
function StreetLamp({ x, y, night }: { x: number; y: number; night: number }) {
  return (
    <g transform={`translate(${x},${y})`} pointer-events="none">
      <ellipse cx={0} cy={1} rx={5.5} ry={1.6} fill="#00000026" />
      <rect x={-2.5} y={-5} width={5} height={5} rx={0.8} fill="#3d454f" />
      <rect x={-1.3} y={-48} width={2.6} height={44} fill="#4a525c" />
      <path d="M0 -47 q6 -4 11 1.5" fill="none" stroke="#4a525c" stroke-width={2.2} stroke-linecap="round" />
      <path d="M8 -45.5 h6 l-1 3 h-4 Z" fill="#3a424c" />
      <circle cx={11} cy={-42} r={2.4} fill={night > 0.1 ? '#ffe794' : '#f4f0dc'} stroke="#4a525c" stroke-width={0.6} />
      {night > 0.08 && <circle cx={11} cy={-42} r={42} fill="url(#lampGlow)" opacity={Math.min(1, night * 1.1)} />}
    </g>
  );
}

export function Scene({ g, hour, selectedRoom, hasSheet = false, onRoom, onShop }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 480, h: 800 });

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth || 480, h: el.clientHeight || 800 }));
    ro.observe(el);
    setSize({ w: el.clientWidth || 480, h: el.clientHeight || 800 });
    return () => ro.disconnect();
  }, []);
  // Pusatkan kamera pada bangunan (bawah/ground) saat ukuran berubah di ponsel.
  useEffect(() => {
    const el = box.current; if (!el || size.w >= 700) return;
    el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
    el.scrollTop = el.scrollHeight - el.clientHeight;
  }, [size.w, size.h]);

  const prop = g.properties[0]!;
  const facade = FACADE_BY_ID[g.decor.facade] ?? FACADE_BY_ID.mint!;
  const sign = SIGN_BY_ID[g.decor.sign] ?? SIGN_BY_ID.klasik!;
  const sky = skyAt(hour);
  const floors = [...new Set(prop.rooms.map((r) => r.floor))].sort((a, b) => b - a);
  const rowsByFloor = new Map<number, Room[]>(
    floors.map((f) => [f, prop.rooms.filter((r) => r.floor === f).sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }))]),
  );
  const cols = Math.max(...[...rowsByFloor.values()].map((r) => r.length));
  const kostW = cols * ROOM_W;

  const minW = Math.max(420, kostW + 96);
  const minH = Math.max(460, floors.length * FLOOR_H + 275);
  const fitScale = Math.min(size.w / minW, size.h / minH);
  // Di ponsel, jangan perkecil sampai tak terbaca: pakai skala minimum 1 dan biarkan digeser.
  const phone = size.w < 700;
  const scale = phone ? Math.max(fitScale, 1) : fitScale;
  const viewW = Math.max(minW, size.w / scale);
  const viewH = Math.max(minH, size.h / scale);

  const isWide = size.w >= 900 && size.h >= 540;
  const sideDrawer = isWide || (size.w >= 600 && size.h < 540 && size.w > size.h); // lanskap pendek juga memakai panel samping
  const drawerPx = sideDrawer && hasSheet ? (isWide ? Math.min(size.w >= 1600 ? 500 : 460, size.w * 0.42) + 16 : Math.min(380, size.w * 0.46) + 10) : 0;
  const centerX = (viewW - drawerPx / scale) / 2;
  const bx = Math.round(centerX - kostW / 2);

  const yGround = Math.round(Math.min(viewH - 64, viewH * 0.84));
  const bTop = yGround - floors.length * FLOOR_H;

  const weekend = isWeekend(g.clock.date);
  const dayKey = g.clock.elapsedDays;
  const night = sky.dark / 0.5;

  const overdueOf = (tenantId: string | null): boolean =>
    !!tenantId && g.invoices.some((i) => i.tenantId === tenantId && i.status === 'open' && compareDate(i.due, g.clock.date) < 0);

  const occupied = prop.rooms.filter((r) => r.tenantId);
  // Penghuni yang sedang berkunjung ke fasilitas bersama (dapur bersama / taman / warung) agar kost terasa hidup.
  const commonVisitors: { tenantId: string; x: number; y: number; activity: Activity }[] = [];
  const inCommonIds = new Set<string>();
  const canKitchen = bx >= 56 && hasCommon(g, 'dapur_bersama');
  const canHangout = hasCommon(g, 'taman') || g.warung.level > 0;
  for (const r of occupied) {
    if (commonVisitors.length >= 2) break;
    const ten = r.tenantId ? g.tenants[r.tenantId] : null;
    if (!ten) continue;
    const v = tenantVisual(ten, weekend, hour, dayKey);
    if (v.status !== 'home' || !v.activity || v.activity === 'sakit') continue;
    if (v.activity === 'masak' && canKitchen && !commonVisitors.some((c) => c.activity === 'masak')) {
      commonVisitors.push({ tenantId: ten.id, x: bx - 44, y: yGround + 1, activity: 'masak' });
      inCommonIds.add(ten.id);
    } else if ((v.activity === 'tamu' || v.activity === 'musik' || v.activity === 'gitar') && canHangout && !commonVisitors.some((c) => c.activity !== 'masak')) {
      const hx = g.warung.level > 0 ? bx + kostW + 22 : bx + 26;
      commonVisitors.push({ tenantId: ten.id, x: hx, y: yGround + 2, activity: v.activity });
      inCommonIds.add(ten.id);
    }
  }
  const isDay = hour >= 5.5 && hour < 18.5;
  const celestialX = 40 + (isDay ? (hour - 5.5) / 13 : ((hour - 18.5 + 24) % 24) / 11) * (viewW - 80);
  const celestialY = 82 - Math.sin(Math.PI * (isDay ? (hour - 5.5) / 13 : ((hour - 18.5 + 24) % 24) / 11)) * 52;

  const hasPot = g.decor.owned.includes('pot_tanaman');
  const hasGardenLamp = g.decor.owned.includes('lampu_taman');
  const hasMural = g.decor.owned.includes('mural');
  const hasPoster = g.decor.owned.includes('poster_aturan');
  const weather = weatherAt(g.clock.date, hour, { banjir: flagActive(g, 'banjir'), mati_listrik: flagActive(g, 'mati_listrik') });
  const raining = weather.rain > 0.05;
  const blackout = weather.blackout;

  const lamps: number[] = [];
  for (let lx = 60; lx < viewW - 40; lx += 195) {
    if (lx < bx - 30 || lx > bx + kostW + 46) lamps.push(lx);
  }

  return (
    <div ref={box} class={`scene-wrap${phone ? ' pan' : ''}`}>
      <svg
        viewBox={`0 0 ${viewW} ${viewH}`}
        class="scene"
        style={phone ? { width: `${Math.round(viewW * scale)}px`, height: `${Math.round(viewH * scale)}px` } : undefined}
        role="img"
        aria-label={t('scene.aria', { name: prop.name })}
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color={tintSky(sky.top, weather.rain)} />
            <stop offset="1" stop-color={tintSky(sky.bot, weather.rain)} />
          </linearGradient>
          <radialGradient id="lampGlow" cx="0.5" cy="0.35" r="0.7">
            <stop offset="0" stop-color={C.lampu} stop-opacity="0.5" />
            <stop offset="1" stop-color={C.lampu} stop-opacity="0" />
          </radialGradient>
          <pattern id="seng" width="8" height="14" patternUnits="userSpaceOnUse">
            <rect width="8" height="14" fill={C.seng} />
            <rect width="2" height="14" fill={C.sengD} />
          </pattern>
        </defs>

        {/* langit + bintang + matahari/bulan + awan */}
        <rect width={viewW} height={viewH} fill="url(#sky)" />
        {night > 0.3 && Array.from({ length: 24 }, (_, i) => (
          <circle key={i} cx={(hashStr(`s${i}`) % Math.round(viewW))} cy={(hashStr(`t${i}`) % 110) + 6} r={1} fill="#fff" opacity={night * 0.8} />
        ))}
        <circle cx={celestialX} cy={celestialY} r={isDay ? 12 : 9} fill={isDay ? '#ffe27a' : '#f3f0e0'} opacity={0.95} />
        <g opacity={Math.max(0, 1 - night * 1.4) * 0.48} pointer-events="none">
          {[0.18, 0.52, 0.84].map((rx, i) => (
            <g key={i} transform={`translate(${viewW * rx},${46 + (i % 2) * 26}) scale(${0.55 + (i % 2) * 0.2})`}>
              <ellipse cx={-16} cy={4} rx={22} ry={11} fill="#fff" />
              <ellipse cx={6} cy={-2} rx={20} ry={14} fill="#fff" />
              <ellipse cx={26} cy={5} rx={18} ry={10} fill="#fff" />
            </g>
          ))}
        </g>

        {/* siluet bangunan kawasan & hamparan rumput hijau seragam dengan Peta */}
        <g fill="#4a5d6e" opacity={0.14}>
          <rect x={0} y={bTop - 10} width={Math.max(40, bx * 0.45)} height={yGround - bTop + 10} />
          <rect x={viewW - Math.max(48, (viewW - bx - kostW) * 0.4)} y={bTop - 28} width={120} height={yGround - bTop + 28} />
        </g>
        <rect y={yGround - 24} width={viewW} height={24} fill="#9bd37a" />
        <rect y={yGround - 12} width={viewW} height={12} fill="#93cb72" />

        {/* tetangga kiri (Kost Pak Joko) dengan genteng bertekstur, kanopi teras & pagar kayu */}
        {bx > 120 && (
          <g transform={`translate(${bx - 134},${yGround})`} pointer-events="none">
            <rect x={0} y={-82} width={104} height={82} fill="#f3e6cc" stroke="#c8b89a" stroke-width={1.2} />
            <rect x={0} y={-8} width={104} height={8} fill="#c4b299" />
            {/* genteng & lisplang */}
            <polygon points="-8,-82 52,-112 112,-82" fill="#8e6bbf" stroke="#6c4d99" stroke-width={1.2} />
            <path d="M12 -92 H92 M26 -100 H78" stroke="#6c4d99" stroke-width={0.9} opacity={0.45} />
            <line x1={-8} y1={-82} x2={112} y2={-82} stroke="#fffaf0" stroke-width={2} />
            {/* jendela berdaun + refleksi */}
            {[14, 68].map((wx) => (
              <g key={wx} transform={`translate(${wx},-62)`}>
                <rect width={22} height={22} rx={1.5} fill={night > 0.2 ? '#ffd56a' : '#7fa8c4'} stroke="#fffaf0" stroke-width={1.5} />
                <path d="M11 0 V22 M0 11 H22" stroke="#fffaf0" stroke-width={1} />
                <rect x={-1} y={22} width={24} height={2.5} rx={0.6} fill="#8a5a3c" />
              </g>
            ))}
            {/* pintu teras & kanopi */}
            <path d="M36 -40 H68 L71 -35 H33 Z" fill="#d9534f" />
            <rect x={43} y={-35} width={18} height={35} fill="#6b4a33" />
            <rect x={45} y={-31} width={14} height={10} fill="#9fc2d8" opacity={0.75} />
            {/* pagar halaman kayu rendah */}
            <g fill="#f6efe0" stroke="#9c896d" stroke-width={0.7}>
              <rect x={-6} y={-14} width={44} height={2.5} />
              <rect x={68} y={-14} width={42} height={2.5} />
              {[-2, 8, 18, 28, 72, 82, 92, 102].map((fx) => (
                <rect key={fx} x={fx} y={-18} width={3.2} height={18} rx={0.6} />
              ))}
            </g>
          </g>
        )}

        {/* pohon & lampu jalan di sepanjang trotoar */}
        <SceneTree x={Math.max(24, bx - 34)} y={yGround} s={0.9} />
        <SceneTree x={Math.min(viewW - 24, bx + kostW + 68)} y={yGround} s={1} />
        {viewW > 600 && <SceneTree x={viewW - 56} y={yGround} s={0.82} />}
        {lamps.map((lx) => <StreetLamp key={lx} x={lx} y={yGround} night={blackout ? 0 : night} />)}

        {/* atap dak beton + listplang seng + tandon Penguin + AC outdoor + papan nama */}
        <g>
          <rect x={bx - 10} y={bTop - 18} width={kostW + 20} height={8} rx={1.5} fill="#f3f1ea" stroke="#cfc9b8" stroke-width={1.2} />
          <rect x={bx - 12} y={bTop - 11} width={kostW + 24} height={11} rx={1} fill="url(#seng)" stroke={C.sengD} stroke-width={1.1} />
          <line x1={bx - 12} y1={bTop - 0.5} x2={bx + kostW + 12} y2={bTop - 0.5} stroke="#00000028" stroke-width={1.2} />

          {/* dua unit AC outdoor dengan kisi kipas */}
          <g transform={`translate(${bx + 16},${bTop - 18})`}>
            <rect x={0} y={-11} width={17} height={11} rx={1.2} fill="#dfe5ea" stroke="#9aa7ad" stroke-width={0.8} />
            <circle cx={6} cy={-5.5} r={3.6} fill="#5c6c78" />
            <rect x={20} y={-9} width={14} height={9} rx={1} fill="#cdd5dc" stroke="#9aa7ad" stroke-width={0.8} />
            <circle cx={25} cy={-4.5} r={2.8} fill="#5c6c78" />
          </g>
          {/* tandon air Penguin biru & menara penyangga */}
          <g transform={`translate(${bx + kostW - 32},${bTop - 18})`}>
            <line x1={-6} y1={0} x2={-6} y2={-6} stroke="#4e5d6c" stroke-width={1.6} />
            <line x1={6} y1={0} x2={6} y2={-6} stroke="#4e5d6c" stroke-width={1.6} />
            <line x1={-7} y1={-6} x2={7} y2={-6} stroke="#4e5d6c" stroke-width={1.8} />
            <rect x={-7.5} y={-24} width={15} height={18} rx={2.5} fill="#4d8eb8" stroke="#31678c" stroke-width={0.7} />
            <line x1={-7.5} y1={-16} x2={7.5} y2={-16} stroke="#31678c" stroke-width={0.9} />
            <ellipse cx={0} cy={-24} rx={7.5} ry={2.8} fill="#88bddc" />
            <rect x={-2} y={-26.2} width={4} height={2} rx={0.6} fill="#2b4e68" />
          </g>

          {/* papan nama berbingkai */}
          <g transform={`translate(${bx + kostW / 2},${bTop - 25})`}>
            <rect x={-60} y={-1} width={3.5} height={10} fill={C.kayu} />
            <rect x={56.5} y={-1} width={3.5} height={10} fill={C.kayu} />
            <rect
              x={-76}
              y={-31}
              width={152}
              height={31}
              rx={5.5}
              fill={sign.bg}
              stroke={sign.border}
              stroke-width={2.2}
              style={sign.glow ? { filter: `drop-shadow(0 0 6px ${sign.glow})` } : undefined}
            />
            <text y={-16} text-anchor="middle" font-size={11} font-weight={800} fill={sign.title}>{prop.name.toUpperCase()}</text>
            <text y={-5.5} text-anchor="middle" font-size={7} font-weight={700} fill={sign.sub}>
              {t('scene.sign', { type: t(`roomtype.${prop.rooms[0]?.type ?? 'campur'}`).toUpperCase() })}
            </text>
          </g>
        </g>

        {/* badan bangunan (warna cat dari facade) */}
        <rect x={bx - 8} y={bTop} width={kostW + 16} height={floors.length * FLOOR_H} fill={facade.wall} stroke={facade.dark} stroke-width={2} />
        {hasMural && (
          <g transform={`translate(${bx - 7},${bTop + 14})`} opacity={0.85}>
            <rect width={5} height={28} fill={C.senja} />
            <rect y={30} width={5} height={22} fill={C.lampu} />
            <rect y={54} width={5} height={18} fill={C.tosca} />
          </g>
        )}

        {floors.map((f, fi) => {
          const y = bTop + fi * FLOOR_H;
          const row = rowsByFloor.get(f) ?? [];
          return (
            <g key={f}>
              {row.map((r, ci) => (
                <RoomView
                  key={r.id}
                  room={r}
                  tenant={r.tenantId ? g.tenants[r.tenantId] ?? null : null}
                  x={bx + ci * ROOM_W}
                  y={y}
                  hour={hour}
                  weekend={weekend}
                  dayKey={dayKey}
                  overdue={overdueOf(r.tenantId)}
                  night={night}
                  blackout={blackout}
                  selected={selectedRoom === r.id}
                  inCommon={!!r.tenantId && inCommonIds.has(r.tenantId)}
                  facadeWall={facade.wall}
                  onClick={() => onRoom(r.id)}
                  {...(onShop ? { onShop: () => onShop(r.id) } : {})}
                />
              ))}
              {/* pelat beton antar lantai + bayangan bawah */}
              <rect x={bx - 9} y={y + ROOM_H} width={kostW + 18} height={SLAB} fill="#f4f1e8" stroke="#cfc9b8" stroke-width={1} />
              <rect x={bx - 9} y={y + ROOM_H + SLAB - 2} width={kostW + 18} height={2} fill="#00000018" />
              {/* pagar balkon & jemuran kecil di lantai atas */}
              {f > 1 && (
                <g>
                  <line x1={bx - 6} y1={y + ROOM_H - 7} x2={bx + kostW + 6} y2={y + ROOM_H - 7} stroke="#5a6872" stroke-width={1.7} />
                  {Array.from({ length: cols * 5 + 1 }, (_, k) => (
                    <line key={k} x1={bx - 4 + k * (kostW / (cols * 5))} y1={y + ROOM_H - 7} x2={bx - 4 + k * (kostW / (cols * 5))} y2={y + ROOM_H} stroke="#9aa7ad" stroke-width={0.9} />
                  ))}
                  {[0, 1, 2].map((k) => (
                    <rect
                      key={k}
                      x={bx + kostW - 38 + k * 10}
                      y={y + ROOM_H - 7}
                      width={7.5}
                      height={10}
                      rx={1.5}
                      fill={C.baju[(k + f) % C.baju.length]}
                      opacity={0.92}
                      class="sway"
                      style={{ animationDelay: `${k * 0.4}s` }}
                    />
                  ))}
                </g>
              )}
              {/* harga sewa di atas pagar balkon */}
              {row.map((r, ci) => (
                <RentPill key={`rp${r.id}`} x={bx + ci * ROOM_W} y={y} room={r} tenant={r.tenantId ? g.tenants[r.tenantId] ?? null : null} overdue={overdueOf(r.tenantId)} />
              ))}
            </g>
          );
        })}

        {/* tangga besi beranak-tangga di sisi kanan */}
        <g pointer-events="none">
          {floors.slice(1).map((_, i) => {
            const x0 = bx + kostW + 8;
            const y0 = bTop + (i + 1) * FLOOR_H - 2;
            const x1 = bx + kostW + 27;
            const y1 = y0 + FLOOR_H;
            return (
              <g key={i}>
                <line x1={x0} y1={y0} x2={x1} y2={y1} stroke="#5b6973" stroke-width={2.4} />
                <line x1={x0} y1={y0 - 9} x2={x1} y2={y1 - 9} stroke="#788894" stroke-width={1.2} />
                {Array.from({ length: 6 }, (_, s) => {
                  const tStep = (s + 0.5) / 6;
                  const sx = x0 + (x1 - x0) * tStep;
                  const sy = y0 + (y1 - y0) * tStep;
                  return (
                    <g key={s}>
                      <line x1={sx - 3} y1={sy} x2={sx + 4} y2={sy} stroke="#414e57" stroke-width={1.6} />
                      <line x1={sx} y1={sy} x2={sx} y2={sy - 9} stroke="#788894" stroke-width={0.8} />
                    </g>
                  );
                })}
              </g>
            );
          })}
        </g>

        {/* poster aturan di sisi dinding */}
        {hasPoster && (
          <g transform={`translate(${bx + kostW + 1},${yGround - 34})`}>
            <rect width={6} height={11} rx={1} fill="#fffaf0" stroke={C.kayu} stroke-width={0.8} />
          </g>
        )}

        {/* trotoar berubin & jalan aspal seragam dengan Peta */}
        <rect y={yGround} width={viewW} height={15} fill="#ebe6d8" />
        <rect y={yGround} width={viewW} height={1.8} fill="#d4cebd" />
        <rect y={yGround + 13} width={viewW} height={2} fill="#c4bea9" />
        <rect y={yGround + 15} width={viewW} height={viewH - yGround - 15} fill="#4b4f58" />
        <path d={`M0 ${yGround + 36} H${viewW}`} stroke="#fff" stroke-width={2} stroke-dasharray="15 12" opacity={0.78} />

        {/* hiasan halaman: pot tanaman & lampu taman */}
        {hasPot && [bx - 16, bx + kostW + 12].map((px, i) => (
          <g key={i} transform={`translate(${px},${yGround + 4})`}>
            <polygon points="-4.5,-7 4.5,-7 3.2,0 -3.2,0" fill="#b5654a" />
            <circle cx={-1.5} cy={-10} r={4.2} fill="#3f9a5b" />
            <circle cx={2} cy={-10.5} r={3.6} fill="#52b36e" />
          </g>
        ))}
        {hasGardenLamp && [bx + 8, bx + kostW - 8].map((gx, i) => (
          <g key={i} transform={`translate(${gx},${yGround + 2})`}>
            <rect x={-1.1} y={-13} width={2.2} height={13} fill="#3a4350" />
            <circle cx={0} cy={-14} r={2.8} fill="#ffe9a0" />
            {night > 0.1 && <circle cx={0} cy={-14} r={22} fill="url(#lampGlow)" opacity={night} />}
          </g>
        ))}

        <SceneTierDeco g={g} geo={{ bx, kostW, bTop, yGround, floorH: FLOOR_H, roomH: ROOM_H, floors: floors.length, night }} />
        <SceneCommons g={g} geo={{ bx, kostW, bTop, yGround, floorH: FLOOR_H, roomH: ROOM_H, floors: floors.length, night }} />
        {/* penghuni sedang memasak di dapur bersama atau nongkrong di taman/warung */}
        {commonVisitors.map((cv) => {
          const ten = g.tenants[cv.tenantId];
          if (!ten) return null;
          return (
            <g key={`cv_${cv.tenantId}`} pointer-events="none">
              <Person
                id={ten.id}
                x={cv.x}
                y={cv.y}
                activity={cv.activity}
                sleeping={false}
                delay={(hashStr(ten.id) % 10) / 10}
                gender={ten.gender}
                religion={ten.religion}
                occupation={ten.occupation}
              />
            </g>
          );
        })}

        {/* karyawan kost yang sedang bertugas di halaman/teras (konsisten dengan peta luar) */}
        {g.staff.map((st, idx) => {
          const sx =
            st.role === 'satpam' ? bx - 14
            : st.role === 'kebersihan' ? bx + kostW * 0.34
            : st.role === 'pengelola' ? bx + kostW * 0.68
            : bx + kostW + 8;
          const sy = yGround + 8;
          const shirt =
            st.role === 'satpam' ? '#243a54'
            : st.role === 'kebersihan' ? '#2a9d8f'
            : st.role === 'pengelola' ? '#4a5568'
            : '#e67e22';
          return (
            <g key={`st_${st.id}`} transform={`translate(${sx},${sy})`} pointer-events="none">
              <ellipse cx={0} cy={0.6} rx={6.4} ry={1.8} fill="#00000026" />
              <g class="bob" style={{ animationDelay: `${idx * 0.45}s` }}>
                {/* celana & sepatu */}
                <path d="M-3.8 -10 H-0.6 L-0.8 -1.2 H-3.5 Z" fill="#1f2937" />
                <path d="M0.6 -10 H3.8 L3.5 -1.2 H0.8 Z" fill="#1f2937" />
                <rect x={-4.1} y={-1.4} width={3.6} height={1.4} rx={0.5} fill="#111827" />
                <rect x={0.5} y={-1.4} width={3.6} height={1.4} rx={0.5} fill="#111827" />
                {/* badan seragam */}
                <path d="M-5.2 -20.5 Q-5 -22.5 0 -22.5 Q5 -22.5 5.2 -20.5 L4.6 -10 H-4.6 Z" fill={shirt} />
                {st.role === 'satpam' && <rect x={-3.4} y={-19.2} width={2.2} height={1.6} rx={0.3} fill="#f4c95d" />}
                {st.role === 'tukang' && <rect x={-4.8} y={-16.5} width={9.6} height={1.8} fill="#fef08a" opacity={0.9} />}
                {st.role === 'pengelola' && <path d="M-2 -22.4 L0 -19.2 L2 -22.4" fill="none" stroke="#ffffffdd" stroke-width={0.9} />}
                {/* kepala & ekspresi */}
                <rect x={-1.4} y={-24.2} width={2.8} height={2.1} rx={0.7} fill="#e4b082" />
                <ellipse cx={0} cy={-27.6} rx={4.2} ry={4.6} fill="#e4b082" />
                <g class="eye-blink">
                  <circle cx={-1.5} cy={-27.8} r={0.65} fill="#1f1c1a" />
                  <circle cx={1.5} cy={-27.8} r={0.65} fill="#1f1c1a" />
                </g>
                <path d="M-1.2 -25.4 q1.2 0.9 2.4 0" fill="none" stroke="#8a523c" stroke-width={0.65} stroke-linecap="round" />
                {/* topi & alat kerja beranimasi */}
                {st.role === 'satpam' && (
                  <>
                    <path d="M-4.6 -29.2 q4.6 -4.6 9.2 0 l2 0.7 h-11.2 Z" fill="#1e2f44" />
                    <rect x={-0.9} y={-30.6} width={1.8} height={1.2} fill="#f4c95d" />
                    <line class="tool-swing" x1={5.2} y1={-16.5} x2={9.4} y2={-11.2} stroke="#1c1c1c" stroke-width={1.6} stroke-linecap="round" />
                  </>
                )}
                {st.role === 'kebersihan' && (
                  <>
                    <path d="M-4.4 -29.4 q4.4 -4 8.8 0 v1.2 h-8.8 Z" fill="#f6efe0" stroke="#0002" stroke-width={0.4} />
                    <g class="tool-swing sweep">
                      <line x1={5.4} y1={-21} x2={9.4} y2={-2} stroke="#8a5a3c" stroke-width={1.4} stroke-linecap="round" />
                      <path d="M7 -3.4 L12.4 -3.4 L13.4 -0.4 L6 -0.4 Z" fill="#d9b24c" stroke="#8a6a1c" stroke-width={0.4} />
                    </g>
                  </>
                )}
                {st.role === 'tukang' && (
                  <>
                    <path d="M-4.8 -29.2 q4.8 -5.4 9.6 0 v1.3 h-9.6 Z" fill="#facc15" stroke="#a16207" stroke-width={0.5} />
                    <g class="tool-swing hammer">
                      <line x1={5.2} y1={-16.5} x2={9.5} y2={-21.5} stroke="#6b4a33" stroke-width={1.4} stroke-linecap="round" />
                      <rect x={7.8} y={-23.8} width={4.6} height={2.4} rx={0.4} fill="#64748b" transform="rotate(-40 10 -22.6)" />
                    </g>
                  </>
                )}
                {st.role === 'pengelola' && (
                  <>
                    <path d="M-4.4 -29.2 q4.4 -5 8.8 0 q-4.4 -1.4 -8.8 0 Z" fill="#241a13" />
                    <rect x={4.6} y={-18.2} width={5.2} height={6.6} rx={0.6} fill="#fffaf0" stroke="#7a5233" stroke-width={0.6} />
                    <line x1={5.6} y1={-16.4} x2={8.8} y2={-16.4} stroke="#94a3b8" stroke-width={0.6} />
                    <line x1={5.6} y1={-14.6} x2={8.8} y2={-14.6} stroke="#94a3b8" stroke-width={0.6} />
                  </>
                )}
              </g>
            </g>
          );
        })}

        {/* motor parkir di depan kost */}
        {occupied.slice(0, 6).map((r, i) => (
          <Motor key={r.id} x={bx + 10 + i * 44} y={yGround + 12} color={C.baju[hashStr(r.tenantId ?? '') % C.baju.length]!} />
        ))}

        {/* warung nasi beretalase & bangku plastik */}
        {g.warung.level > 0 && (
          <g transform={`translate(${bx + kostW + 26},${yGround - 34})`}>
            <rect width={50} height={34} fill="#f6efe0" stroke={C.kayu} stroke-width={1} />
            <path d="M-3 0 H53 L49 -9 H1 Z" fill={C.senja} />
            <path d="M7 -9 V0 M19 -9 V0 M31 -9 V0 M43 -9 V0" stroke="#fff" stroke-width={4} opacity={0.6} />
            {/* etalase kaca isi lauk */}
            <rect x={5} y={10} width={24} height={12} rx={1} fill="#d7edf7" stroke={C.kayu} stroke-width={0.9} />
            <rect x={7} y={17} width={6} height={3.5} rx={0.8} fill="#e8794f" />
            <rect x={14} y={17} width={6} height={3.5} rx={0.8} fill="#f4c95d" />
            <rect x={21} y={17} width={6} height={3.5} rx={0.8} fill="#3f9a5b" />
            {/* jajanan gantung */}
            {[33, 38, 43].map((sx, idx) => (
              <rect key={sx} x={sx} y={6} width={3.5} height={5} rx={0.5} fill={C.baju[(idx + 2) % C.baju.length]} />
            ))}
            <text x={25} y={7} text-anchor="middle" font-size={5.8} font-weight={800} fill={C.kayu}>{t('scene.warung')}</text>
            <rect x={4} y={23} width={42} height={10} fill="#a06c45" />
            {/* bangku plastik */}
            <rect x={-7} y={27} width={8} height={7} rx={1} fill="#3b9585" />
            <rect x={52} y={27} width={8} height={7} rx={1} fill="#e76f51" />
            {night > 0.15 && <circle cx={25} cy={3} r={2.2} fill="#ffe9a0" />}
          </g>
        )}

        {/* tiang listrik & papan nama gang */}
        <g pointer-events="none">
          <rect x={bx + kostW + 34} y={bTop - 28} width={3.5} height={yGround - bTop + 28} fill="#6b5a46" />
          <rect x={bx + kostW + 27} y={bTop - 22} width={17} height={2.5} fill="#6b5a46" />
          <path d={`M0 ${bTop - 24} Q${viewW * 0.45} ${bTop - 10} ${bx + kostW + 36} ${bTop - 21}`} stroke="#222" stroke-width={0.8} fill="none" opacity={0.65} />
          <path d={`M${bx + kostW + 36} ${bTop - 21} Q${(bx + kostW + viewW) / 2} ${bTop - 8} ${viewW} ${bTop - 20}`} stroke="#222" stroke-width={0.8} fill="none" opacity={0.65} />
        </g>

        <g transform={`translate(${Math.min(viewW - 34, bx + kostW + 12)},${yGround + 12})`}>
          <rect x={0} y={-14} width={2.5} height={14} fill="#6b6b6b" />
          <rect x={-19} y={-27} width={44} height={13} rx={2.5} fill="#2f7d4f" stroke="#fff" stroke-width={1} />
          <text x={3} y={-18} text-anchor="middle" font-size={6.2} font-weight={800} fill="#fff">GG. MAWAR</text>
        </g>

        {/* mobil MPV berrefleksi + lampu sorot malam */}
        <g transform={`translate(${Math.max(12, bx - 72)},${yGround + 32})`} opacity={0.96} pointer-events="none">
          <ellipse cx={27} cy={1} rx={27} ry={3.2} fill="#00000033" />
          {night > 0.15 && (
            <polygon points="52,-8 92,-16 92,2 52,-3" fill="#ffe9a0" opacity={night * 0.45} />
          )}
          <path d="M2 -14 q2 -8 10 -9 h21 q9 0 14 7 l5 2 q2 1 2 5 v5 h-54 Z" fill="#b8433c" />
          <path d="M12 -21 h18 l8 6 h-28 Z" fill="#a8d5ea" />
          <line x1={21} y1={-21} x2={21} y2={-15} stroke="#8c2d27" stroke-width={1.2} />
          <line x1={30} y1={-21} x2={30} y2={-15} stroke="#8c2d27" stroke-width={1.2} />
          <rect x={2} y={-11} width={2.5} height={3.5} rx={0.6} fill="#ff6b6b" />
          <rect x={53} y={-10} width={2.5} height={3.5} rx={0.6} fill="#fff3b0" />
          <circle cx={13} cy={-2.5} r={5} fill="#1f2329" />
          <circle cx={13} cy={-2.5} r={2.3} fill="#cfd8df" />
          <circle cx={42} cy={-2.5} r={5} fill="#1f2329" />
          <circle cx={42} cy={-2.5} r={2.3} fill="#cfd8df" />
        </g>

        {/* ojol melintas */}
        <g class="ojol" style={{ ['--w' as string]: `${Math.round(viewW)}px` }} pointer-events="none">
          <g transform={`translate(0,${yGround + 44})`}>
            <Motor x={0} y={0} color={C.tosca} />
            {/* boks belakang & pengendara berhelm duduk di jok */}
            <rect x={1.5} y={-20} width={6.5} height={6} rx={1} fill="#266d5c" stroke="#184e41" stroke-width={0.5} />
            <path d="M8.5 -10.5 l2 -8.5 h4.8 l1 8.5 Z" fill="#3b9585" />
            <rect x={9.5} y={-15.5} width={5.5} height={1.8} fill="#9bf0c9" />
            <line x1={13.8} y1={-17.5} x2={18} y2={-16.2} stroke="#2f8c6e" stroke-width={2} stroke-linecap="round" />
            <circle cx={12.5} cy={-22.2} r={3.5} fill="#266d5c" />
            <rect x={13.5} y={-23.2} width={2.4} height={1.8} rx={0.4} fill="#d7edf7" />
          </g>
        </g>

        {/* gerobak bakso beretalase kaca & uap panas */}
        <g class="bakso" style={{ ['--w' as string]: `${Math.round(viewW)}px` }} pointer-events="none">
          <g transform={`translate(0,${yGround})`}>
            {/* pendorong gerobak */}
            <rect x={27} y={-7} width={5.5} height={9} rx={1.5} fill="#5b7c99" />
            <rect x={27.5} y={2} width={2} height={8} fill="#3a3f4a" />
            <rect x={30} y={2} width={2} height={8} fill="#3a3f4a" />
            <circle cx={29.5} cy={-10} r={2.8} fill="#d9a173" />
            {/* gerobak kayu & atap tenda */}
            <rect x={0} y={-6} width={26} height={14} rx={1.5} fill="#9c6b45" stroke="#5a3a24" stroke-width={0.7} />
            <rect x={2} y={-14} width={14} height={8} fill="#d7edf7" stroke="#5a3a24" stroke-width={0.6} />
            <circle cx={6} cy={-8} r={2} fill="#fffaf0" />
            <circle cx={11} cy={-8} r={2} fill="#fffaf0" />
            {/* panci kuah & uap */}
            <rect x={17} y={-9} width={7} height={3.5} rx={0.5} fill="#cfd8df" stroke="#7f8c97" stroke-width={0.5} />
            <path class="steam" d="M19 -10 q1 -2 0 -4" fill="none" stroke="#ffffffcc" stroke-width={1} stroke-linecap="round" />
            <path class="steam" d="M22 -10 q1 -2 0 -4" fill="none" stroke="#ffffffcc" stroke-width={1} stroke-linecap="round" style={{ animationDelay: '1s' }} />
            <path d="M-1 -14 H27 L25 -19 H1 Z" fill={C.senja} />
            <text x={13} y={4} text-anchor="middle" font-size={5.8} font-weight={800} fill="#fff">BAKSO</text>
            <circle cx={6} cy={9.5} r={3.6} fill="#222" stroke="#8a5a3c" stroke-width={0.8} />
            <circle cx={21} cy={9.5} r={2.2} fill="#222" />
          </g>
        </g>

        {/* lapisan gelap malam */}
        <rect width={viewW} height={viewH} fill="#070b1c" opacity={sky.dark * 0.55} pointer-events="none" />

        {/* efek rintik hujan dan kilat dramatis saat musim hujan atau banjir */}
        {raining && (
          <g pointer-events="none">
            <rect class="storm-flash" width={viewW} height={viewH} fill="#ffffff" />
            <g class="rain-layer" opacity={0.42}>
            {Array.from({ length: 28 }, (_, i) => {
              const rx = ((i * 67 + 23) % Math.round(viewW));
              const ry = ((i * 53 + 11) % Math.round(viewH));
              return (
                <line
                  key={i}
                  class="rain-drop"
                  x1={rx}
                  y1={ry}
                  x2={rx - 6}
                  y2={ry + 16}
                  stroke="#dbeeff"
                  stroke-width={1.1}
                  stroke-linecap="round"
                  style={{ animationDelay: `${-(i % 7) * 0.14}s` }}
                />
              );
            })}
          </g>
        </g>
      )}
      </svg>
    </div>
  );
}
