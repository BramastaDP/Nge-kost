export type GameId = 'kost' | 'warnet' | 'hub';

/** Menentukan game dari alamat. Saat pengembangan, `?mulai=` (jalan pintas uji) tetap membuka Nge-Kost. */
export function gameFromPath(pathname: string, search = ''): GameId {
  const p = pathname.replace(/\/+$/, '').toLowerCase();
  if (p === '/kost' || p.startsWith('/kost/')) return 'kost';
  if (p === '/warnet' || p.startsWith('/warnet/')) return 'warnet';
  if (search.includes('mulai=')) return 'kost';
  return 'hub';
}

/**
 * Hasil login/pemulihan sandi dari Supabase datang sebagai `#access_token=...`. Bila mendarat di halaman pilih
 * game (mis. hanya alamat root yang diizinkan di Supabase), arahkan ke Nge-Kost agar sesi tidak hilang.
 */
export const authHashTarget = (pathname: string, hash: string): string | null =>
  gameFromPath(pathname) === 'hub' && /[#&]access_token=/.test(hash) ? `/kost${hash}` : null;
