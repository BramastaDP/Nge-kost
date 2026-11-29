import type { StorageLike } from '../save';
import { LocalOnlineAdapter } from './localAdapter';
import { SupabaseOnlineAdapter } from './supabaseAdapter';
import type { OnlineAdapter } from './types';

export * from './types';
export * from './weekly';
export * from './validator';
export { LocalOnlineAdapter } from './localAdapter';
export { SupabaseOnlineAdapter } from './supabaseAdapter';

export function createOnlineClient(storage: StorageLike): OnlineAdapter {
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};
  const url = env.VITE_SUPABASE_URL?.trim();
  const anonKey = env.VITE_SUPABASE_ANON_KEY?.trim();
  const apiBase = env.VITE_API_BASE?.trim() || '/api';

  if (url && anonKey) {
    return new SupabaseOnlineAdapter({ url: url.replace(/\/$/, ''), anonKey, apiBase }, storage);
  }
  return new LocalOnlineAdapter(storage);
}
