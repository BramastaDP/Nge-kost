/**
 * Pintu masuk: memilih game dari alamat halaman. Tiap game dimuat terpisah (dynamic import),
 * jadi pemain Nge-Kost tidak mengunduh kode Nge-Warnet dan sebaliknya.
 *   /        → halaman pilih game
 *   /kost    → Nge-Kost
 *   /warnet  → Nge-Warnet
 */
import { authHashTarget, gameFromPath } from './route';
import { registerServiceWorker } from './ui/pwa';

// Pembersih service worker lama harus jalan di semua halaman (bukan hanya /kost), supaya `/` tak disajikan dari cache lama.
registerServiceWorker();

const authTarget = authHashTarget(window.location.pathname, window.location.hash);
if (authTarget) window.location.replace(authTarget);

const root = document.getElementById('app')!;
const game = gameFromPath(window.location.pathname, import.meta.env.DEV ? window.location.search : '');

// Satu fungsi per game: tiap import() dibungkus sendiri agar CSS-nya ikut termuat (jangan digabung dalam ternary).
const loadKost = () => import('./kost/entry').then((m) => m.mountKost(root));
const loadWarnet = () => import('./warnet').then((m) => m.mountWarnet(root));
const loadHub = () => import('./hub').then((m) => m.mountHub(root));
const loaders = { kost: loadKost, warnet: loadWarnet, hub: loadHub };
void loaders[game]();
