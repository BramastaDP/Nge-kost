import type { GameState } from '../engine/types';
import { SAVE_VERSION } from '../engine/newGame';
import { parseSave } from './index';

/**
 * Kode simpan: satu teks yang bisa disalin ke perangkat lain (atau disimpan sebagai cadangan) lalu ditempel kembali.
 * Format `NK1:` + base64url dari JSON simpanan yang dikompres gzip (atau JSON polos bila browser tak punya CompressionStream).
 */
const PREFIX = 'NK1:';

const toB64 = (bytes: Uint8Array): string => {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const fromB64 = (text: string): Uint8Array => {
  const b64 = text.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(text.length / 4) * 4, '=');
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
};

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(stream as ReadableWritablePair<Uint8Array, Uint8Array>));
  return new Uint8Array(await out.arrayBuffer());
}

const hasCompression = (): boolean => typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined';

export async function encodeSaveCode(state: GameState): Promise<string> {
  const json = JSON.stringify({ version: SAVE_VERSION, savedAt: new Date().toISOString(), label: 'kode', state });
  const raw = new TextEncoder().encode(json);
  if (!hasCompression()) return `${PREFIX}r${toB64(raw)}`;
  return `${PREFIX}z${toB64(await pipe(raw, new CompressionStream('gzip')))}`;
}

/** Baca kode simpan; melempar galat berbahasa Indonesia bila kode rusak atau bukan dari game ini. */
export async function decodeSaveCode(code: string): Promise<GameState> {
  const text = code.trim().replace(/\s+/g, '');
  if (!text.startsWith(PREFIX) || text.length < PREFIX.length + 2) throw new Error('Kode simpan tidak dikenali');
  const kind = text[PREFIX.length];
  let bytes: Uint8Array;
  try {
    bytes = fromB64(text.slice(PREFIX.length + 1));
    if (kind === 'z') {
      if (!hasCompression()) throw new Error('Peramban ini tak bisa membuka kode terkompresi');
      bytes = await pipe(bytes, new DecompressionStream('gzip'));
    } else if (kind !== 'r') throw new Error('Kode simpan tidak dikenali');
  } catch (e) {
    throw new Error(e instanceof Error && e.message.startsWith('Peramban') ? e.message : 'Kode simpan rusak atau terpotong');
  }
  return parseSave(new TextDecoder().decode(bytes)).state;
}
