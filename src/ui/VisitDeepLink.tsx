import { useEffect, useState } from 'preact/hooks';
import { VisitKostView, type VisitKostProps } from './VisitKostView';

/** Ekstrak username dari query `?visit=username` (aman, alfanumerik/underscore/dash 2-24 karakter). */
export function parseVisitParam(search: string): string | null {
  try {
    const raw = new URLSearchParams(search).get('visit')?.trim() ?? '';
    const clean = raw.replace(/^@+/, '');
    return /^[A-Za-z0-9_.-]{2,24}$/.test(clean) ? clean : null;
  } catch {
    return null;
  }
}

/**
 * Penangan tautan kunjungan langsung (`?visit=username`):
 * saat seseorang membuka tautan Pamer Kost teman, langsung tampilkan VisitKostView
 * bahkan dari layar awal, lalu bersihkan query parameter saat ditutup.
 */
export function VisitDeepLink() {
  const [target, setTarget] = useState<Omit<VisitKostProps, 'onClose'> | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const uname = parseVisitParam(window.location.search);
    if (!uname) return;
    let alive = true;
    fetch(`/api/social/profile?username=${encodeURIComponent(uname)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { userId?: string; username?: string; kostName?: string; cityId?: string } | null) => {
        if (!alive) return;
        if (!d?.userId) {
          setErr(`Kost milik "${uname}" tidak ditemukan.`);
          return;
        }
        setTarget({
          targetUserId: d.userId,
          username: d.username ?? uname,
          kostName: d.kostName || `Kost ${d.username ?? uname}`,
          cityId: d.cityId || 'jakarta',
        });
      })
      .catch(() => {
        if (alive) setErr('Gagal memuat tautan kunjungan kost.');
      });
    return () => { alive = false; };
  }, []);

  const clearUrl = (): void => {
    try {
      const u = new URL(window.location.href);
      u.searchParams.delete('visit');
      window.history.replaceState({}, '', u.pathname + u.search + u.hash);
    } catch { /* abaikan */ }
  };

  if (target) {
    return (
      <VisitKostView
        {...target}
        onClose={() => {
          setTarget(null);
          clearUrl();
        }}
      />
    );
  }

  if (err) {
    return (
      <div
        role="alert"
        style="position:fixed;left:50%;top:16px;transform:translateX(-50%);z-index:960;display:flex;align-items:center;gap:10px;padding:8px 14px;border-radius:12px;background:#fef2f2;color:#991b1b;border:1.5px solid #fca5a5;box-shadow:0 8px 20px rgba(0,0,0,0.18);font-size:0.82rem;font-weight:700;"
      >
        <span>⚠️ {err}</span>
        <button
          type="button"
          onClick={() => { setErr(null); clearUrl(); }}
          style="background:transparent;border:0;color:#991b1b;font-weight:800;cursor:pointer;"
        >
          ✕
        </button>
      </div>
    );
  }

  return null;
}
