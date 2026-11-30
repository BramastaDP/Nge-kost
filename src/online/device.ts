import type { StorageLike } from '../save';

const KEY = 'nge-kost:device';

/** Id acak perangkat ini (disimpan di penyimpanan lokal): dipakai mengenali simpanan Cloud dari perangkat lain. */
export function deviceId(storage: StorageLike): string {
  try {
    const cur = storage.getItem(KEY);
    if (cur) return cur;
    const id = `dev_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
    storage.setItem(KEY, id);
    return id;
  } catch {
    return 'dev_tanpa_penyimpanan';
  }
}

/**
 * Apakah mengunggah akan menimpa kemajuan perangkat lain? Bentrok bila simpanan di server berasal dari perangkat lain DAN
 * sudah berubah sejak terakhir kali perangkat ini membacanya (`base` = `updatedAt` yang terakhir dilihat; null = belum pernah).
 */
export function isCloudConflict(remote: { savedBy?: string | null; updatedAt: string } | null, device: string, base: string | null | undefined): boolean {
  if (!remote) return false;
  if (!remote.savedBy || remote.savedBy === device) return false;
  return remote.updatedAt !== (base ?? null);
}
