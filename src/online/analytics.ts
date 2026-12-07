import { APP_VERSION } from './telemetry';

/**
 * Analitik ringan: peristiwa penting (tutorial selesai, hari ke-7, dst.) dikirim berkelompok ke server sendiri.
 * Tanpa pelacak pihak ketiga, tanpa data pribadi; hanya nama peristiwa, hari permainan, dan sedikit keterangan.
 */
export type TrackName =
  | 'tutorial_done' | 'first_rent' | 'day_7' | 'day_30' | 'day_100' | 'day_365' | 'level_up'
  | 'daily_claim' | 'redeem' | 'visit' | 'sheet_open' | 'client_error' | 'account_deleted'
  | 'branch_open' | 'pondok_accept' | 'pondok_activity' | 'moment_claim';

interface Queued { name: TrackName; props?: Record<string, string | number>; day: number }

const ONCE_KEY = 'nge-kost:tracked';
let queue: Queued[] = [];
let getToken: (() => Promise<string | null>) | null = null;
let timer: number | null = null;
let errorsSent = 0;
let enabled = false;

const apiBase = (): string => {
  try { return (import.meta.env?.VITE_API_BASE as string | undefined)?.trim() || '/api'; } catch { return '/api'; }
};

function storage(): Storage | null { try { return window.localStorage; } catch { return null; } }

/** Aktif hanya di build produksi di browser; dipasang sekali oleh store dengan penyedia token masuk. */
export function installAnalytics(tokenProvider: () => Promise<string | null>): void {
  if (typeof window === 'undefined' || !import.meta.env?.PROD) return;
  getToken = tokenProvider;
  enabled = true;
  if (timer === null) timer = window.setInterval(() => void flushAnalytics(), 30_000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') void flushAnalytics(); });
}

/** Catat peristiwa. `once` = hanya sekali per kunci (mis. per permainan) di perangkat ini. */
export function track(name: TrackName, props?: Record<string, string | number>, opts: { day?: number; once?: string } = {}): void {
  if (!enabled) return;
  if (name === 'client_error' && errorsSent++ >= 5) return; // jangan membanjiri server
  if (opts.once) {
    try {
      const seen = new Set<string>(JSON.parse(storage()?.getItem(ONCE_KEY) ?? '[]'));
      if (seen.has(opts.once)) return;
      seen.add(opts.once);
      storage()?.setItem(ONCE_KEY, JSON.stringify([...seen].slice(-200)));
    } catch { /* abaikan */ }
  }
  queue.push({ name, props, day: opts.day ?? 0 });
  if (queue.length >= 15) void flushAnalytics();
}

export async function flushAnalytics(): Promise<void> {
  if (!enabled || queue.length === 0) return;
  const batch = queue.splice(0, 20);
  try {
    const token = getToken ? await getToken() : null;
    await fetch(`${apiBase()}/event`, {
      method: 'POST',
      keepalive: true,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ events: batch, version: APP_VERSION }),
    });
  } catch { /* gagal kirim: abaikan, analitik tidak boleh mengganggu permainan */ }
}
