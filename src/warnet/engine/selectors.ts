import { ITEM_BY_ID } from '../data/catalog';
import { stationLabel } from './state';
import type { WarnetState } from './types';

export interface Alert { kind: 'event' | 'order' | 'rusak' | 'incident' | 'kotor' | 'laporan'; text: string; stationId?: string }

/** Semua peringatan, paling mendesak lebih dulu. */
export function allAlerts(s: WarnetState): Alert[] {
  const out: Alert[] = [];
  if (s.pendingEvent) out.push({ kind: 'event', text: s.pendingEvent.type === 'razia' ? 'RAZIA Satpol PP! Ambil keputusan' : 'MATI LAMPU! Ambil keputusan' });
  for (const o of s.orders) {
    const st = s.stations.find((x) => x.id === o.stationId);
    out.push({ kind: 'order', text: `${st ? stationLabel(s, st) : 'Bilik'}: Pesan ${ITEM_BY_ID[o.item].name}!`, stationId: o.stationId });
  }
  for (const inc of s.incidents) out.push({ kind: 'incident', text: inc.type === 'kabur' ? 'Ada bocil mengendap keluar! Cek CCTV' : 'Ada yang mencurigakan di bilik! Cek CCTV' });
  for (const b of s.stations.filter((x) => x.status === 'rusak')) out.push({ kind: 'rusak', text: `${stationLabel(s, b)} rusak, perbaiki dulu`, stationId: b.id });
  const dirty = s.stations.filter((x) => x.cleanliness < 45 && x.status !== 'rusak');
  if (dirty.length) out.push({ kind: 'kotor', text: `${dirty.length} bilik kotor, ketuk Bersihkan`, stationId: dirty[0]!.id });
  return out;
}

export const topAlert = (s: WarnetState): Alert | null => allAlerts(s)[0] ?? null;

/** Info berguna saat tidak ada peringatan: ramai/sepi dan langkah berikutnya. */
export function idleHint(s: WarnetState): string {
  const used = s.stations.filter((x) => x.status === 'dipakai').length;
  if (s.news) return s.news;
  if (used === 0) return 'Warnet sepi. Coba turunkan tarif atau aktifkan promo.';
  if (used >= s.stations.length) return `Penuh! ${used}/${s.stations.length} bilik terpakai. Saatnya tambah bilik?`;
  return `Aman, juragan. ${used}/${s.stations.length} bilik terpakai.`;
}

export const occupancy = (s: WarnetState): number => {
  const n = s.stations.length;
  return n ? s.stations.filter((x) => x.status === 'dipakai').length / n : 0;
};
export const clockText = (s: Pick<WarnetState, 'hour'>): string => `${String(s.hour).padStart(2, '0')}:00`;
export const rupiah = (n: number): string => `Rp ${Math.round(n).toLocaleString('id-ID')}`;
