// Deklarasi minimal agar fungsi API bisa dikompilasi oleh pembangun Vercel tanpa @types/node.
// Berkas ini HANYA dipakai api/tsconfig.json; tsconfig utama memakai @types/node asli dan mengecualikannya.
declare const process: { env: Record<string, string | undefined> };
declare const Buffer: { from(data: string): Uint8Array };
declare module 'node:crypto' {
  export function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean;
}
