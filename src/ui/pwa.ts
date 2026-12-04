export function registerServiceWorker(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  // Unregister service workers agar permainan selalu live online langsung dari server
  navigator.serviceWorker.getRegistrations().then((registrations) => {
    for (const reg of registrations) {
      // Service worker khusus notifikasi (tanpa cache) dipertahankan; yang lain dibersihkan.
      const script = reg.active?.scriptURL ?? reg.waiting?.scriptURL ?? reg.installing?.scriptURL ?? '';
      if (script.endsWith('/push-sw.js')) continue;
      void reg.unregister();
    }
  }).catch(() => {});
}
