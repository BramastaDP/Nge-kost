export type GameId = 'hub' | 'kost' | 'ternak' | 'warnet';

/**
 * Menentukan tampilan dari alamat URL:
 * - `/` → Hub pemilih game (Nge-Kost, Nge-Ternak, Nge-Warnet), kecuali ada query khusus Nge-Kost (`?visit=...`).
 * - `/kost` → Nge-Kost
 * - `/ternak` → Nge-Ternak (arcade peternakan ala Farm Frenzy)
 * - `/warnet` → Nge-Warnet
 */
export function gameFromPath(pathname: string, search = ''): GameId {
  const p = pathname.replace(/\/+$/, '').toLowerCase();
  if (p === '/warnet' || p.startsWith('/warnet/')) return 'warnet';
  if (p === '/ternak' || p.startsWith('/ternak/')) return 'ternak';
  if (p === '/kost' || p.startsWith('/kost/')) return 'kost';
  if (/(?:^\?|&)(visit|mulai|peta|cabang)=/i.test(search)) return 'kost';
  return 'hub';
}

/**
 * Callback login/recovery Supabase (`#access_token=...` / `#type=recovery`) yang mendarat di root `/`
 * diarahkan langsung ke `/kost` agar sesi tetap diproses oleh Nge-Kost.
 */
export function authHashTarget(pathname: string, hash: string): string | null {
  const p = pathname.replace(/\/+$/, '').toLowerCase();
  if (p !== '' && p !== '/') return null;
  if (/(?:^#|&)(access_token|refresh_token|type=recovery|error_description)=/i.test(hash)) {
    return `/kost${hash}`;
  }
  return null;
}
