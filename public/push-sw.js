// Service worker KHUSUS notifikasi pengingat: tidak menyimpan cache dan tidak mencegat permintaan,
// jadi game tetap selalu mengambil versi terbaru langsung dari server.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { data = {}; }
  const title = typeof data.title === 'string' ? data.title : 'Nge-Kost';
  const body = typeof data.body === 'string' ? data.body : 'Ada kabar baru di kostmu.';
  event.waitUntil(self.registration.showNotification(title, { body, icon: '/icon-192.png', badge: '/icon-192.png', tag: 'nge-kost-harian', data: { url: typeof data.url === 'string' && data.url.startsWith('/') ? data.url : '/kost' } }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || '/kost';
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) { if (c.url.includes(url) && 'focus' in c) return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
