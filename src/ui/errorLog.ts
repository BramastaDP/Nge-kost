import { SAVE_VERSION } from '../engine/newGame';
import { track } from '../online/analytics';
import type { GameState } from '../engine/types';

const KEY = 'nge-kost:errors';
const MAX = 20;

interface Entry { at: string; msg: string; where: string }
interface Storage { getItem(k: string): string | null; setItem(k: string, v: string): void }

export function readErrors(storage: Storage | null): Entry[] {
  try { const v = JSON.parse(storage?.getItem(KEY) ?? '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
}

export function logError(storage: Storage | null, msg: string, where = ''): void {
  track('client_error', { msg: String(msg).slice(0, 160), where: String(where).slice(0, 80) });
  try {
    const list = readErrors(storage);
    list.push({ at: new Date().toISOString(), msg: String(msg).slice(0, 300), where: String(where).slice(0, 200) });
    storage?.setItem(KEY, JSON.stringify(list.slice(-MAX)));
  } catch { /* penyimpanan tak tersedia */ }
}

/** Pasang penangkap galat global; hanya mencatat di perangkat, tidak mengirim apa pun. */
export function installErrorLog(storage: Storage | null): void {
  if (typeof window === 'undefined') return;
  window.addEventListener('error', (e) => logError(storage, e.message, `${(e.filename ?? '').split('/').pop()}:${e.lineno}`));
  window.addEventListener('unhandledrejection', (e) => logError(storage, e.reason instanceof Error ? e.reason.message : String(e.reason), 'promise'));
}

/** Teks ringkas untuk ditempel saat melapor masalah: versi, perangkat, keadaan permainan, dan galat terakhir. */
export function diagnostics(storage: Storage | null, g: GameState | null, extra: Record<string, string> = {}): string {
  const lines = [
    `Nge Kost · simpanan v${SAVE_VERSION}`,
    `Peramban: ${typeof navigator === 'undefined' ? '-' : navigator.userAgent}`,
    `Layar: ${typeof window === 'undefined' ? '-' : `${window.innerWidth}×${window.innerHeight} @${window.devicePixelRatio ?? 1}`}`,
    ...Object.entries(extra).map(([k, v]) => `${k}: ${v}`),
  ];
  if (g) lines.push(`Permainan: hari ke-${g.clock.elapsedDays}, kas ${g.finance.cash}, reputasi ${Math.round(g.reputation)}, kamar ${g.properties[0]?.rooms.length ?? 0}`);
  const errs = readErrors(storage);
  lines.push(errs.length ? 'Galat terakhir:' : 'Galat terakhir: (tidak ada)');
  for (const e of errs.slice(-5)) lines.push(`- ${e.at} ${e.msg} [${e.where}]`);
  return lines.join('\n');
}
