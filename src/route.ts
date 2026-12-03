export type GameId = 'kost' | 'warnet';

/** Menentukan game dari alamat. Root `/` langsung masuk ke Nge-Kost (halaman pilih game sudah dihilangkan). */
export function gameFromPath(pathname: string, search = ''): GameId {
  const p = pathname.replace(/\/+$/, '').toLowerCase();
  if (p === '/warnet' || p.startsWith('/warnet/')) return 'warnet';
  void search;
  return 'kost';
}

/**
 * Root `/` kini langsung memuat Nge-Kost sehingga callback `#access_token=...` dari Supabase diproses langsung tanpa redirect tambahan.
 */
export const authHashTarget = (_pathname: string, _hash: string): string | null => null;
