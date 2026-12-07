import type { LiveEventConfig } from './liveEvent';

/**
 * Denyut kehadiran, pengumuman, hadiah live admin, kode redeem, dan laporan masalah ke server.
 * Tanpa pelacak pihak ketiga.
 */
export const APP_VERSION = '1.15';

const apiBase = (): string => {
  try { return (import.meta.env?.VITE_API_BASE as string | undefined)?.trim() || '/api'; } catch { return '/api'; }
};

export const platformOf = (): string => (typeof window === 'undefined' ? '' : window.innerWidth < 700 ? 'ponsel' : 'desktop');

export interface AdminGift {
  id: string;
  cash: number;
  xp: number;
  diamonds?: number;
  bless: boolean;
  clear_loans: boolean;
  message: string;
}

export async function sendPresence(token: string, day: number, inGame = false): Promise<{ ok: boolean; banned?: boolean; gifts?: AdminGift[] }> {
  try {
    const r = await fetch(`${apiBase()}/presence/ping`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ day, inGame, version: APP_VERSION, platform: platformOf() }),
    });
    return r.ok ? ((await r.json()) as { ok: boolean; banned?: boolean; gifts?: AdminGift[] }) : { ok: false };
  } catch { return { ok: false }; }
}

export interface Announcement { id: string; kind: 'info' | 'warn' | 'maintenance'; message: string }

export interface MaintenanceInfo { active: boolean; message: string }
export const NO_MAINTENANCE: MaintenanceInfo = { active: false, message: '' };

export async function fetchGameConfig(): Promise<{ announcements: Announcement[]; liveEvent: LiveEventConfig | null; maintenance: MaintenanceInfo | null; saweriaUrl?: string | null }> {
  try {
    const r = await fetch(`${apiBase()}/config`);
    if (!r.ok) return { announcements: [], liveEvent: null, maintenance: null };
    const b = (await r.json()) as { announcements?: Announcement[]; liveEvent?: LiveEventConfig | null; maintenance?: Partial<MaintenanceInfo>; saweriaUrl?: string | null };
    const announcements = Array.isArray(b.announcements)
      ? b.announcements.filter((a) => a && typeof a.message === 'string').slice(0, 3)
      : [];
    const maintenance: MaintenanceInfo = { active: Boolean(b.maintenance?.active), message: String(b.maintenance?.message ?? '') };
    return { announcements, liveEvent: b.liveEvent ?? null, maintenance, saweriaUrl: b.saweriaUrl ?? null };
  } catch {
    // Gagal menjangkau server (null): jangan mengubah status pemeliharaan yang sudah diketahui.
    return { announcements: [], liveEvent: null, maintenance: null };
  }
}

export async function fetchAnnouncements(): Promise<Announcement[]> {
  return (await fetchGameConfig()).announcements;
}

export interface RedeemReward {
  code: string;
  cash: number;
  xp: number;
  diamonds?: number;
  bless: boolean;
  note: string;
}

export async function redeemPromoCode(token: string, code: string): Promise<{ ok: boolean; reward?: RedeemReward; error?: string }> {
  try {
    const r = await fetch(`${apiBase()}/redeem`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ code }),
    });
    const j = (await r.json().catch(() => ({ ok: false, error: 'Respons tidak valid.' }))) as { ok: boolean; reward?: RedeemReward; error?: string };
    return j;
  } catch {
    return { ok: false, error: 'Gagal menghubungi server.' };
  }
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
