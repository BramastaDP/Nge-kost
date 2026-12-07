import type { GameState } from '../engine/types';
import { allRooms } from '../engine/helpers';
import { levelOf } from '../data/progress';
import { formatRupiah } from '../i18n/format';
import { assetBreakdown } from '../systems/invest';
import { diamondsOf, formatDiamonds } from '../systems/diamonds';

export interface ShareCardData {
  kostName: string;
  playerName: string;
  city: string;
  netWorth: number;
  level: number;
  rooms: number;
  occupied: number;
  floors: number;
  reputation: number;
  elapsedDays: number;
  branches: number;
  diamonds: number;
  isSultan: boolean;
  goldenFrame: boolean;
  username?: string;
}

/** Bangun ringkasan data kartu pamer dari GameState saat ini. */
export function buildShareCardData(state: GameState, username?: string): ShareCardData {
  const prop = state.properties[0];
  const rooms = allRooms(state);
  const occupied = rooms.filter((r) => !!r.tenantId).length;
  const floors = Math.max(1, ...rooms.map((r) => r.floor));
  const assets = assetBreakdown(state);
  return {
    kostName: prop?.name ?? 'Kost Nusantara',
    playerName: state.player.name,
    city: prop?.city ?? 'Jakarta',
    netWorth: assets.netWorth,
    level: levelOf(state.progress.xp),
    rooms: rooms.length,
    occupied,
    floors,
    reputation: Math.round(state.reputation),
    elapsedDays: state.clock.elapsedDays,
    branches: state.branches.length,
    diamonds: diamondsOf(state),
    isSultan: !!state.decor.supporterBadge,
    goldenFrame: !!state.decor.goldenFrame,
    ...(username ? { username } : {}),
  };
}

/** Tautan kunjungan langsung ke kost pemain (?visit=username). */
export function buildVisitShareUrl(username?: string, origin = 'https://nge-kost.vercel.app'): string {
  const base = origin.replace(/\/$/, '');
  const clean = (username ?? '').trim();
  return clean ? `${base}/?visit=${encodeURIComponent(clean)}` : `${base}/`;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Render kartu pamer PNG 1200×630 langsung di browser via Canvas API. */
export async function renderShareCardBlob(data: ShareCardData): Promise<Blob | null> {
  if (typeof document === 'undefined') return null;
  const W = 1200;
  const H = 630;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Latar gradien hangat / emas Sultan
  const bg = ctx.createLinearGradient(0, 0, W, H);
  if (data.goldenFrame || data.isSultan) {
    bg.addColorStop(0, '#0f2d2a');
    bg.addColorStop(0.55, '#194f47');
    bg.addColorStop(1, '#4a3512');
  } else {
    bg.addColorStop(0, '#124e48');
    bg.addColorStop(0.6, '#1f7a70');
    bg.addColorStop(1, '#2b6a88');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Aksen lingkaran cahaya halus
  ctx.fillStyle = 'rgba(255, 246, 214, 0.08)';
  ctx.beginPath();
  ctx.arc(W - 140, 120, 220, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(140, H - 80, 180, 0, Math.PI * 2);
  ctx.fill();

  // Kartu utama
  const cardX = 48;
  const cardY = 42;
  const cardW = W - 96;
  const cardH = H - 84;
  roundRect(ctx, cardX, cardY, cardW, cardH, 28);
  ctx.fillStyle = '#fffaf0';
  ctx.fill();
  ctx.lineWidth = data.goldenFrame ? 7 : 4;
  ctx.strokeStyle = data.goldenFrame ? '#eab308' : '#8a5a3c';
  ctx.stroke();

  // Header brand + badge
  ctx.fillStyle = '#1f7a70';
  ctx.font = '800 24px system-ui, -apple-system, sans-serif';
  ctx.fillText('🏠 NGE-KOST · SIMULASI JURAGAN KOST INDONESIA', cardX + 42, cardY + 58);

  if (data.isSultan) {
    roundRect(ctx, cardX + cardW - 210, cardY + 26, 170, 42, 21);
    ctx.fillStyle = '#fef08a';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#ca8a04';
    ctx.stroke();
    ctx.fillStyle = '#713f12';
    ctx.font = '800 20px system-ui, -apple-system, sans-serif';
    ctx.fillText('👑 SULTAN', cardX + cardW - 182, cardY + 54);
  }

  // Nama Kost & Juragan
  ctx.fillStyle = data.goldenFrame ? '#92400e' : '#1b2b2c';
  ctx.font = '900 54px system-ui, -apple-system, sans-serif';
  ctx.fillText(data.kostName.slice(0, 26), cardX + 42, cardY + 132);

  ctx.fillStyle = '#645c50';
  ctx.font = '700 26px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    `Juragan ${data.playerName} · 📍 ${data.city} · Hari ke-${data.elapsedDays} · Lv ${data.level}`,
    cardX + 42,
    cardY + 174,
  );

  // Kotak Kekayaan Bersih utama
  roundRect(ctx, cardX + 42, cardY + 206, cardW - 84, 118, 20);
  const nwBg = ctx.createLinearGradient(cardX + 42, cardY + 206, cardX + cardW - 42, cardY + 324);
  nwBg.addColorStop(0, '#ecfdf5');
  nwBg.addColorStop(1, '#fef9c3');
  ctx.fillStyle = nwBg;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#1f7a70';
  ctx.stroke();

  ctx.fillStyle = '#0f5132';
  ctx.font = '800 20px system-ui, -apple-system, sans-serif';
  ctx.fillText('TOTAL KEKAYAAN BERSIH', cardX + 70, cardY + 242);

  ctx.fillStyle = '#0b3d35';
  ctx.font = '900 52px system-ui, -apple-system, sans-serif';
  ctx.fillText(formatRupiah(data.netWorth), cardX + 70, cardY + 302);

  // 4 metrik statistik
  const stats = [
    { k: 'KAMAR & LANTAI', v: `${data.occupied}/${data.rooms} kmr · ${data.floors} Lt` },
    { k: 'REPUTASI KOST', v: `⭐ ${data.reputation} / 100` },
    { k: 'CABANG KOTA', v: data.branches > 0 ? `🏙️ ${data.branches} Cabang` : '🏠 Kost Pusat' },
    { k: 'BERLIAN', v: `💎 ${formatDiamonds(data.diamonds)}` },
  ];
  const gap = 18;
  const boxW = (cardW - 84 - gap * 3) / 4;
  const boxY = cardY + 346;
  stats.forEach((st, i) => {
    const bx = cardX + 42 + i * (boxW + gap);
    roundRect(ctx, bx, boxY, boxW, 102, 16);
    ctx.fillStyle = '#f5f0e4';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#d9cfbc';
    ctx.stroke();

    ctx.fillStyle = '#73695b';
    ctx.font = '800 16px system-ui, -apple-system, sans-serif';
    ctx.fillText(st.k, bx + 18, boxY + 34);

    ctx.fillStyle = '#1f2937';
    ctx.font = '800 26px system-ui, -apple-system, sans-serif';
    ctx.fillText(st.v, bx + 18, boxY + 76);
  });

  // Footer link kunjungan
  const url = buildVisitShareUrl(data.username);
  ctx.fillStyle = '#1f7a70';
  ctx.font = '800 22px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    data.username ? `👆 Kunjungi kostku: ${url}` : `🎮 Main gratis di: ${url}`,
    cardX + 42,
    cardY + cardH - 36,
  );

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png');
  });
}

/** Bagikan kartu kost lewat Web Share API (HP) atau unduh PNG + salin tautan (Desktop). */
export async function shareKostCard(state: GameState, username?: string): Promise<{ ok: boolean; text: string }> {
  const data = buildShareCardData(state, username);
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://nge-kost.vercel.app';
  const url = buildVisitShareUrl(username, origin);
  const caption = `🏠 ${data.kostName} (${data.city}) — Kekayaan ${formatRupiah(data.netWorth)} · Lv ${data.level}!\n${username ? `Yuk kunjungi kostku di Nge-Kost: ${url}` : `Cobain jadi juragan kost di: ${url}`}`;
  const blob = await renderShareCardBlob(data);

  if (blob && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      const file = new File([blob], `nge-kost-${(username || 'juragan').toLowerCase()}.png`, { type: 'image/png' });
      const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
      if (nav.canShare?.({ files: [file] })) {
        await navigator.share({ title: `${data.kostName} — Nge-Kost`, text: caption, url, files: [file] });
        return { ok: true, text: 'Kartu pamer kost berhasil dibagikan!' };
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return { ok: false, text: 'Berbagi dibatalkan.' };
    }
  }

  if (blob && typeof document !== 'undefined') {
    const objUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objUrl;
    a.download = `nge-kost-${(username || data.kostName).toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(objUrl), 2000);
  }
  try {
    await navigator.clipboard?.writeText(caption);
    return { ok: true, text: '📸 Kartu PNG diunduh & tautan kunjungan tersalin ke clipboard!' };
  } catch {
    return { ok: true, text: '📸 Kartu pamer PNG berhasil diunduh!' };
  }
}
