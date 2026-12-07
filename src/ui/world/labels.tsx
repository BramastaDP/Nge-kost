import { t } from '../../i18n';
import { project } from '../../engine/iso';
import type { GameState } from '../../engine/types';
import { activeWorldId, BUILDINGS, GUARD_POST, KOST_SPOT, LANDMARKS, type WorldBuilding } from '../../data/world';
import { cityThemeOf } from '../../data/cityThemes';
import { NORTH_BUILDINGS } from './jakartaInfo';
import type { Camera } from './camera';
import { FLOOR_PX, kostFootprint } from './KostBuilding';
import { addFloorCost, FLOOR_BUILD_DAYS, floorLevel, MAX_FLOORS, nextFloorNumber } from '../../systems/expansion';
import { gateOpen, levelOf } from '../../data/progress';
import { allRooms } from '../../engine/helpers';

export type LabelTone = 'dark' | 'green' | 'blue' | 'red' | 'lock' | 'kost' | 'action';

export interface MapLabel {
  id: string;
  x: number;
  y: number;
  z: number;
  text: string;
  sub?: string;
  tone: LabelTone;
  /** Makin tinggi makin dipertahankan saat layar sesak. */
  priority: number;
  /** Bila ada, label bisa diketuk dan membuka layar ini (mis. `ekspansi`). */
  action?: string;
}

const LANDMARK_PRIORITY: Record<string, number> = { baru: 55, cbd: 34, taman: 32, lapangan: 30, cross: 36, sudirman: 36, gang: 34, kanal: 30, blokc: 28 };

/** Semua label peta (data murni): kost sendiri, kawasan, dan bangunan bernama. */
export function worldLabels(g: GameState, unlockedNorth: boolean): MapLabel[] {
  const fp = kostFootprint(g);
  const out: MapLabel[] = [
    { id: 'kost', x: fp.x + fp.w + 0.25, y: fp.y + fp.d + 0.25, z: 0, text: t('world.kost_main', { name: g.properties[0]!.name }), tone: 'kost', priority: 100 },
  ];
  const build = buildLabel(g, fp);
  if (build) out.push(build);
  const care = careLabel(g, fp);
  if (care) out.push(care);
  if (!g.staff.some((s) => s.role === 'satpam')) {
    out.push({ id: 'post', x: GUARD_POST.x + 0.5, y: GUARD_POST.y + 0.5, z: 22, text: t('world.guard_empty'), sub: t('world.guard_hint'), tone: 'lock', priority: 45, action: 'karyawan' });
  }
  const theme = cityThemeOf(g.meta.cityId);
  const reskin = activeWorldId() !== g.meta.cityId;
  for (const l of LANDMARKS) {
    out.push({
      id: l.id, x: l.x, y: l.y, z: l.z,
      text: l.id === 'baru' && unlockedNorth ? t('world.north_open_pill') : (reskin ? (theme.landmarks[l.id] ?? l.text) : l.text),
      tone: l.id === 'baru' && unlockedNorth ? 'green' : l.tone,
      priority: LANDMARK_PRIORITY[l.id] ?? 30,
    });
  }
  for (const b of BUILDINGS) {
    if (b.type === 'locked' && unlockedNorth) {
      const info = NORTH_BUILDINGS[b.id];
      if (!info || !['lk1', 'lk2', 'lk3', 'lk5', 'lk6'].includes(b.id)) continue;
      const tone: LabelTone = info.style === 'flat' ? 'green' : info.style === 'mall' || info.style === 'shop' ? 'blue' : 'dark';
      out.push({ id: `b_${b.id}`, x: b.x + b.w / 2, y: b.y + b.d / 2, z: b.h + 12, text: info.name, sub: info.tag, tone, priority: 35 });
      continue;
    }
    if (!b.label) continue;
    const blue = b.type === 'campus' || b.type === 'cinema' || b.type === 'school' || b.type === 'mrt' || b.type === 'halte' || b.type === 'mall';
    const tone: LabelTone = b.type === 'rival' ? 'red' : blue ? 'blue' : b.type === 'masjid' ? 'green' : 'dark';
    const PRIORITY: Partial<Record<WorldBuilding['type'], number>> = {
      rival: 58, campus: 50, mrt: 50, mall: 47, cinema: 45, monumen: 44, angkringan: 42, bridge: 40, masjid: 38, joglo: 38, school: 34, tower: 33,
    };
    const priority = PRIORITY[b.type] ?? 30;
    // Saingan yang sedang diskon mengiklankannya di labelnya sendiri; proyek landmark yang dimiliki diberi status emas/hijau.
    const promo = b.type === 'rival' && g.rivals.some((r) => r.id === b.id && r.promoUntilDay > g.clock.elapsedDays);
    const ownedLandmark = (b.id === 'bioskop' || b.id === 'jembatan' || b.id === 'embung') && !!g.world?.landmarks?.[b.id];
    const sub = promo ? t('world.rival_promo') : ownedLandmark ? '✓ Milik Juragan' : b.sub;
    const finalTone: LabelTone = ownedLandmark ? 'green' : tone;
    out.push({ id: `b_${b.id}`, x: b.x + b.w / 2, y: b.y + b.d / 2, z: b.h + (b.roof ? 24 : 10), text: reskin ? (theme.buildings[b.id] ?? b.label) : b.label, sub, tone: finalTone, priority: promo ? priority + 10 : priority });
  }
  return out;
}

/** Label peta kota cabang: kost cabang, kawasan, dan bangunan bernama (tanpa kost utama, satpam, atau penanda perawatan). */
export function branchWorldLabels(g: GameState, cityId: GameState['meta']['cityId'], title: string, opened: boolean): MapLabel[] {
  const theme = cityThemeOf(cityId);
  const reskin = activeWorldId() !== cityId;
  const out: MapLabel[] = [
    { id: 'branch', x: KOST_SPOT.x + 5.25, y: KOST_SPOT.y + KOST_SPOT.d + 0.25, z: 0, text: opened ? `Kost cabang ${title}` : `Lahan kost cabang ${title}`, tone: opened ? 'kost' : 'action', priority: 100, action: 'cabang' },
  ];
  for (const l of LANDMARKS) out.push({ id: l.id, x: l.x, y: l.y, z: l.z, text: reskin ? (theme.landmarks[l.id] ?? l.text) : l.text, tone: l.tone, priority: 30 + (l.tone === 'dark' ? 6 : 0) });
  const PRIORITY: Partial<Record<WorldBuilding['type'], number>> = { rival: 58, campus: 50, mall: 47, monumen: 44, angkringan: 42, bridge: 40, masjid: 38, joglo: 38, school: 34 };
  for (const b of BUILDINGS) {
    if (!b.label) continue;
    const blue = b.type === 'campus' || b.type === 'school' || b.type === 'halte' || b.type === 'mall';
    const tone: LabelTone = b.type === 'rival' ? 'red' : blue ? 'blue' : b.type === 'masjid' ? 'green' : 'dark';
    const promo = b.type === 'rival' && g.rivals.some((r) => r.id === b.id && r.promoUntilDay > g.clock.elapsedDays);
    const ownedLandmark = b.id === 'embung' && !!g.world?.landmarks?.embung;
    const sub = promo ? t('world.rival_promo') : ownedLandmark ? '✓ Milik Juragan' : b.sub;
    const finalTone: LabelTone = ownedLandmark ? 'green' : tone;
    out.push({ id: `b_${b.id}`, x: b.x + b.w / 2, y: b.y + b.d / 2, z: b.h + (b.roof ? 24 : 10), text: b.label, sub, tone: finalTone, priority: PRIORITY[b.type] ?? 30 });
  }
  return out;
}

/** Jumlah kamar yang kotor atau rusak parah (butuh dibersihkan/diperbaiki). */
export const roomsNeedingCare = (g: GameState): number => allRooms(g).filter((r) => r.condition < 50 || r.cleanliness < 40).length;

/** Penanda di sisi kost bila ada kamar yang butuh perawatan: ketuk untuk membuka daftar kamar. */
export function careLabel(g: GameState, fp: { x: number; y: number; w: number; d: number; floors: number }): MapLabel | null {
  const n = roomsNeedingCare(g);
  if (n === 0) return null;
  return { id: 'care', x: fp.x, y: fp.y + fp.d, z: 6, text: t('world.care', { n }), sub: g.staff.some((s) => s.role === 'kebersihan' || s.role === 'tukang') ? t('world.care_staff') : t('world.care_hint'), tone: 'action', priority: 92, action: 'fasilitas' };
}

/** Penanda di atas bangunan kost: bangun lantai berikutnya, terkunci menurut level, atau tukang sedang bekerja. */
export function buildLabel(g: GameState, fp: { x: number; y: number; w: number; d: number; floors: number }): MapLabel | null {
  // Di sudut atap terdekat ke penonton (bukan pusat atap) supaya tetap di layar saat kamera mendekat.
  const base = { id: 'build', x: fp.x + fp.w, y: fp.y + fp.d, z: fp.floors * FLOOR_PX + 22 };
  const lv = levelOf(g.progress.xp);
  const working = g.projects[0];
  if (working) {
    const left = Math.max(0, working.untilDay - g.clock.elapsedDays);
    const what = working.kind === 'floor' ? t('expand.project_floor', { floor: working.floor }) : t('expand.project_room', { floor: working.floor });
    return { ...base, text: t('world.builders_busy'), sub: `${what} · ${t('expand.project_left', { left })}`, tone: 'action', priority: 95, action: 'ekspansi' };
  }
  const next = nextFloorNumber(g);
  if (next > MAX_FLOORS || !gateOpen(g.progress.xp, 'ekspansi')) return null;
  if (lv < floorLevel(next)) return { ...base, text: t('world.floor_locked', { floor: next }), sub: t('level.locked', { n: floorLevel(next) }), tone: 'lock', priority: 90, action: `buyfloor:${next}` };
  return { ...base, text: t('world.floor_build', { floor: next }), sub: t('world.floor_build_sub', { cost: addFloorCost(g, next), days: FLOOR_BUILD_DAYS }), tone: 'action', priority: 95, action: `buyfloor:${next}` };
}

interface Box { x: number; y: number; w: number; h: number }
const overlaps = (a: Box, b: Box, pad: number): boolean => a.x < b.x + b.w + pad && b.x < a.x + a.w + pad && a.y < b.y + b.h + pad && b.y < a.y + a.h + pad;

export interface Insets { top: number; bottom: number; left: number; right: number }

/** Perkiraan ukuran label di layar (piksel). */
export function labelSize(l: MapLabel): { w: number; h: number } {
  const main = l.text.length * (l.tone === 'kost' ? 7.6 : 7) + 24;
  const sub = l.sub ? l.sub.length * 5.4 + 24 : 0;
  return { w: Math.max(main, sub), h: l.sub ? 34 : l.tone === 'kost' ? 27 : 23 };
}

/** Pilih label yang muat: prioritas tinggi dulu, tak bertabrakan, dan di luar area HUD. Murni, agar bisa dites. */
export function placeLabels(labels: MapLabel[], cam: Camera, size: { w: number; h: number }, inset: Insets): { label: MapLabel; x: number; y: number }[] {
  const tx = size.w / 2 - cam.x * cam.zoom;
  const ty = size.h / 2 - cam.y * cam.zoom;
  const placed: Box[] = [];
  const out: { label: MapLabel; x: number; y: number }[] = [];
  for (const l of [...labels].sort((a, b) => b.priority - a.priority)) {
    const minZoom = l.priority >= 60 ? 0 : l.priority >= 40 ? 0.55 : 0.8;
    if (cam.zoom < minZoom) continue;
    const p = project(l.x, l.y, l.z);
    const { w, h } = labelSize(l);
    const box: Box = { x: tx + p.sx * cam.zoom - w / 2, y: ty + p.sy * cam.zoom - h, w, h };
    if (box.x < inset.left || box.x + w > size.w - inset.right || box.y < inset.top || box.y + h > size.h - inset.bottom) continue;
    if (placed.some((b) => overlaps(b, box, 4))) continue;
    placed.push(box);
    out.push({ label: l, x: box.x, y: box.y });
  }
  return out;
}

/** Label di lapisan layar: ukuran tetap berapa pun zoom-nya. */
export function MapLabels({ labels, cam, size, inset, onAction }: { labels: MapLabel[]; cam: Camera; size: { w: number; h: number }; inset: Insets; onAction?: (action: string) => void }) {
  return (
    <div class="map-labels" aria-hidden="true">
      {placeLabels(labels, cam, size, inset).map(({ label: l, x, y }) => (
        <div
          key={l.id}
          class={`map-label tone-${l.tone}`}
          style={{ transform: `translate(${Math.round(x)}px,${Math.round(y)}px)` }}
          {...(l.action && onAction ? { role: 'button', tabIndex: 0, onClick: () => onAction(l.action!), onKeyDown: (e: KeyboardEvent) => { if (e.key === 'Enter') onAction(l.action!); } } : {})}
        >
          <span>{l.text}</span>
          {l.sub && <small>{l.sub}</small>}
        </div>
      ))}
    </div>
  );
}
