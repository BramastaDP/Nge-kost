/**
 * Pintu masuk utama:
 *   /        → Hub pemilih game (Nge-Kost, Nge-Ternak, Nge-Warnet)
 *   /kost    → Nge-Kost
 *   /ternak  → Nge-Ternak (arcade peternakan ala Farm Frenzy)
 *   /warnet  → Nge-Warnet
 */
import { authHashTarget, gameFromPath } from './route';
import { registerServiceWorker } from './ui/pwa';

// Pembersih service worker lama harus jalan di semua halaman supaya `/` tak disajikan dari cache lama.
registerServiceWorker();

const authTarget = authHashTarget(window.location.pathname, window.location.hash);
if (authTarget) window.location.replace(authTarget);

const root = document.getElementById('app')!;
const game = gameFromPath(window.location.pathname, window.location.search);

// Satu fungsi per game: tiap import() dibungkus sendiri agar CSS-nya ikut termuat (jangan digabung dalam ternary).
const loadHub = () => import('./hub').then((m) => m.mountHub(root));
const loadKost = () => import('./kost/entry').then((m) => m.mountKost(root));
const loadTernak = () => import('./ternak').then((m) => m.mountTernak(root));
const loadWarnet = () => import('./warnet').then((m) => m.mountWarnet(root));
const loaders = { hub: loadHub, kost: loadKost, ternak: loadTernak, warnet: loadWarnet };
void loaders[game]();
