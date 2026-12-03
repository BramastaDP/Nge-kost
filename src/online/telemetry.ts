/**
 * Denyut kehadiran, pengumuman, dan laporan masalah ke server (dashboard admin).
 * Hanya mengirim: waktu terakhir terlihat, hari permainan, versi game, jenis perangkat (ponsel/desktop). Tanpa pelacak pihak ketiga.
 */
export const APP_VERSION = '1.4';

const apiBase = (): string => {
  try { return (import.meta.env?.VITE_API_BASE as string | undefined)?.trim() || '/api'; } catch { return '/api'; }
};

export const platformOf = (): string => (typeof window === 'undefined' ? '' : window.innerWidth < 700 ? 'ponsel' : 'desktop');

export async function sendPresence(token: string, day: number): Promise<{ ok: boolean; banned?: boolean }> {
  try {
    const r = await fetch(`${apiBase()}/presence/ping`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ day, version: APP_VERSION, platform: platformOf() }),
    });
    return r.ok ? ((await r.json()) as { ok: boolean; banned?: boolean }) : { ok: false };
  } catch { return { ok: false }; }
}

export interface Announcement { id: string; kind: 'info' | 'warn' | 'maintenance'; message: string }

export async function fetchAnnouncements(): Promise<Announcement[]> {
  try {
    const r = await fetch(`${apiBase()}/config`);
    if (!r.ok) return [];
    const b = (await r.json()) as { announcements?: Announcement[] };
    return Array.isArray(b.announcements) ? b.announcements.filter((a) => a && typeof a.message === 'string').slice(0, 3) : [];
  } catch { return []; }
}

export async function sendReport(
  token: string | null,
  message: string,
  diagnostics: string,
  senderName?: string,
): Promise<boolean> {
  try {
    const r = await fetch(`${apiBase()}/report`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ message, diagnostics, ...(senderName ? { senderName } : {}) }),
    });
    return r.ok;
  } catch { return false; }
}
