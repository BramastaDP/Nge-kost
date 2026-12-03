import { ITEM_BY_ID } from '../data/catalog';
import { stationLabel } from './state';
import type { WarnetState } from './types';

export interface Alert { kind: 'event' | 'order' | 'rusak' | 'incident' | 'kotor' | 'laporan'; text: string; stationId?: string }

/** Peringatan paling mendesak untuk strip kuning di atas layar. */
export function topAlert(s: WarnetState): Alert | null {
  if (s.pendingEvent) return { kind: 'event', text: s.pendingEvent.type === 'razia' ? 'RAZIA Satpol PP! Ambil keputusan' : 'MATI LAMPU! Ambil keputusan' };
  const o = s.orders[0];
  if (o) {
    const st = s.stations.find((x) => x.id === o.stationId);
    return { kind: 'order', text: `${st ? stationLabel(s, st) : 'Bilik'}: Pesan ${ITEM_BY_ID[o.item].name}!`, stationId: o.stationId };
  }
  const inc = s.incidents[0];
  if (inc) return { kind: 'incident', text: inc.type === 'kabur' ? 'Ada bocil mengendap keluar! Cek CCTV' : 'Ada yang mencurigakan di bilik! Cek CCTV' };
  const broken = s.stations.find((x) => x.status === 'rusak');
  if (broken) return { kind: 'rusak', text: `${stationLabel(s, broken)} rusak, perbaiki dulu`, stationId: broken.id };
  const dirty = s.stations.filter((x) => x.cleanliness < 45 && x.status !== 'rusak');
  if (dirty.length) return { kind: 'kotor', text: `${dirty.length} bilik kotor, ketuk Bersihkan`, stationId: dirty[0]!.id };
  return null;
}

export const occupancy = (s: WarnetState): number => {
  const n = s.stations.length;
  return n ? s.stations.filter((x) => x.status === 'dipakai').length / n : 0;
};
export const clockText = (s: Pick<WarnetState, 'hour'>): string => `${String(s.hour).padStart(2, '0')}:00`;
export const rupiah = (n: number): string => `Rp ${Math.round(n).toLocaleString('id-ID')}`;
