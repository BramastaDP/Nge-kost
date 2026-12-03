import type { Customer, Station } from '../engine/types';
export const clamp = (n: number, a: number, b: number): number => Math.min(b, Math.max(a, n));
export const stationText = (st: Station, c?: Customer): string => (st.status === 'rusak' ? 'rusak' : c ? `dipakai ${c.name}` : 'kosong');
