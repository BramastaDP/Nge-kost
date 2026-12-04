/**
 * Pengingat harian lewat Web Push. Opsional: hanya muncul bila server memiliki kunci VAPID dan peramban mendukung.
 * Service worker khusus (`/push-sw.js`) tidak menyimpan cache, jadi game tetap selalu terbaru.
 */
const apiBase = (): string => {
  try { return (import.meta.env?.VITE_API_BASE as string | undefined)?.trim() || '/api'; } catch { return '/api'; }
};

export const pushSupported = (): boolean =>
  typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

function keyBytes(b64: string): Uint8Array<ArrayBuffer> {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export async function fetchVapidKey(): Promise<string | null> {
  try {
    const r = await fetch(`${apiBase()}/config`);
    if (!r.ok) return null;
    const k = ((await r.json()) as { vapidPublicKey?: string | null }).vapidPublicKey;
    return k && k.length > 20 ? k : null;
  } catch { return null; }
}

async function registration(): Promise<ServiceWorkerRegistration> {
  return navigator.serviceWorker.register('/push-sw.js', { scope: '/' });
}

/** Apakah perangkat ini sedang berlangganan pengingat? */
export async function isPushEnabled(): Promise<boolean> {
  if (!pushSupported() || Notification.permission !== 'granted') return false;
  try {
    const reg = await navigator.serviceWorker.getRegistration('/');
    return !!(reg && (await reg.pushManager.getSubscription()));
  } catch { return false; }
}

export async function enablePush(token: string): Promise<{ ok: boolean; error?: string }> {
  if (!pushSupported()) return { ok: false, error: 'Peramban ini belum mendukung notifikasi.' };
  const key = await fetchVapidKey();
  if (!key) return { ok: false, error: 'Pengingat belum diaktifkan oleh pengelola.' };
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') return { ok: false, error: 'Izin notifikasi ditolak. Aktifkan lewat pengaturan peramban.' };
  try {
    const reg = await registration();
    await navigator.serviceWorker.ready;
    const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) }));
    const r = await fetch(`${apiBase()}/push/subscribe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ subscription: sub.toJSON() }),
    });
    const d = (await r.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    return r.ok && d.ok ? { ok: true } : { ok: false, error: d.error || 'Gagal mendaftarkan pengingat.' };
  } catch {
    return { ok: false, error: 'Gagal mengaktifkan pengingat di perangkat ini.' };
  }
}

export async function disablePush(token: string): Promise<void> {
  try {
    const reg = await navigator.serviceWorker.getRegistration('/');
    const sub = await reg?.pushManager.getSubscription();
    if (!sub) return;
    await fetch(`${apiBase()}/push/subscribe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ action: 'unsubscribe', subscription: sub.toJSON() }),
    });
    await sub.unsubscribe();
  } catch { /* abaikan */ }
}
