declare const __ENGINE_HASH__: string | undefined;

/**
 * Sidik jari mesin simulasi saat build (lihat scripts/engine-hash.mjs). Rekaman replay hanya bisa dibuktikan server bila
 * dibuat dengan mesin yang sama; selain itu skor diterima tanpa label "terverifikasi" (bukan ditolak).
 */
export const ENGINE_REV: string = typeof __ENGINE_HASH__ === 'string' ? __ENGINE_HASH__ : 'dev';
