import { useEffect, useState } from 'preact/hooks';
import { store } from './store';

const SCRIPT_RE = /assets\/index-[A-Za-z0-9_-]+\.js/;
const CHECK_MS = 15 * 60_000;

/** Ekstrak nama bundel entry saat ini dari DOM atau HTML (mengembalikan null di mode dev). */
export function extractBundleTag(htmlOrSrc: string): string | null {
  const m = SCRIPT_RE.exec(htmlOrSrc);
  return m ? m[0] : null;
}

function currentBundleTag(): string | null {
  if (typeof document === 'undefined') return null;
  const scripts = Array.from(document.querySelectorAll('script[type="module"][src]'));
  for (const s of scripts) {
    const tag = extractBundleTag(s.getAttribute('src') ?? '');
    if (tag) return tag;
  }
  return null;
}

/**
 * Pemantau versi produksi ringan: setiap 15 menit (atau saat tab kembali aktif) mengecek apakah
 * ada deploy baru di Vercel. Bila ya, tampilkan tombol "Muat Ulang" yang aman menyimpan progres dulu.
 */
export function UpdateBanner() {
  const [hasUpdate, setHasUpdate] = useState(false);

  useEffect(() => {
    const cur = currentBundleTag();
    if (!cur) return; // mode dev (Vite HMR)
    let alive = true;
    let lastCheck = Date.now();

    const check = async (): Promise<void> => {
      if (!alive || document.hidden) return;
      lastCheck = Date.now();
      try {
        const res = await fetch('/index.html', { cache: 'no-store' });
        if (!res.ok) return;
        const html = await res.text();
        const remote = extractBundleTag(html);
        if (alive && remote && remote !== cur) setHasUpdate(true);
      } catch {
        // Offline / jaringan lambat — abaikan
      }
    };

    const id = window.setInterval(() => { void check(); }, CHECK_MS);
    const onVis = (): void => {
      if (!document.hidden && Date.now() - lastCheck > 5 * 60_000) void check();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      alive = false;
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  if (!hasUpdate) return null;

  const reload = (): void => {
    try { if (store.state) store.saves.save('auto', store.state, 'auto'); } catch { /* tetap muat ulang */ }
    window.location.reload();
  };

  return (
    <div
      role="status"
      aria-live="polite"
      style="position:fixed;left:50%;bottom:74px;transform:translateX(-50%);z-index:950;display:flex;align-items:center;gap:10px;padding:8px 14px;border-radius:999px;background:#0f172a;color:#f8fafc;border:1.5px solid #38bdf8;box-shadow:0 8px 24px rgba(15,23,42,0.38);font-size:0.82rem;font-weight:700;max-width:calc(100vw - 24px);"
    >
      <span>✨ Update baru Nge-Kost tersedia</span>
      <button
        type="button"
        onClick={reload}
        style="padding:4px 12px;border-radius:999px;border:0;background:#38bdf8;color:#0f172a;font-weight:800;font-size:0.78rem;cursor:pointer;"
      >
        Muat Ulang
      </button>
      <button
        type="button"
        aria-label="Tutup"
        onClick={() => setHasUpdate(false)}
        style="background:transparent;border:0;color:#94a3b8;font-weight:800;cursor:pointer;padding:2px 4px;"
      >
        ✕
      </button>
    </div>
  );
}
