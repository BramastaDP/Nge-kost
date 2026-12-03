import { WarnetOnline } from './client';

function storage(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> {
  try { return window.localStorage; } catch {
    const m = new Map<string, string>();
    return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
  }
}
export const online = new WarnetOnline(storage());
export { APP_VERSION } from './client';
