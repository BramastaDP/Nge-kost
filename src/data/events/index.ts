import type { RegisteredEvent } from '../../engine/events/types';
import alam from './alam';
import aturan from './aturan';
import cerita from './cerita';
import ekonomi from './ekonomi';
import ekspansi from './ekspansi';
import harianA from './harian_a';
import harianB from './harian_b';
import hubungan from './hubungan';
import inti from './inti';
import keamanan from './keamanan';
import langka from './langka';
import musiman from './musiman';
import penghuniA from './penghuni_a';
import penghuniB from './penghuni_b';
import perbaikan from './perbaikan';
import sosial from './sosial';

/** Semua kejadian. Tambah berkas konten baru dengan mengimpornya di sini. */
export const ALL_EVENTS: RegisteredEvent[] = [
  ...inti, ...perbaikan, ...alam, ...sosial, ...keamanan, ...ekonomi,
  ...penghuniA, ...penghuniB, ...musiman, ...langka, ...hubungan, ...cerita,
  ...aturan, ...harianA, ...harianB, ...ekspansi,
];

export const EVENT_BY_ID: Record<string, RegisteredEvent> = Object.fromEntries(ALL_EVENTS.map((e) => [e.id, e]));
