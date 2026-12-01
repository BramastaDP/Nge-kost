interface Storage { getItem(k: string): string | null; setItem(k: string, v: string): void }
export type TextSize = 'normal' | 'besar' | 'sangat_besar';
export const TEXT_SIZE_KEY = 'nge-kost:textsize';
export const TEXT_SCALE: Record<TextSize, number> = { normal: 100, besar: 112, sangat_besar: 125 };



export function loadTextSize(storage: Storage | null): TextSize {
  try { const v = storage?.getItem(TEXT_SIZE_KEY); return v === 'besar' || v === 'sangat_besar' ? v : 'normal'; } catch { return 'normal'; }
}

/** Terapkan ukuran teks (skala huruf dasar halaman) dan simpan pilihannya. */
export function applyTextSize(v: TextSize, storage?: Storage | null): void {
  if (typeof document !== 'undefined') document.documentElement.style.fontSize = `${TEXT_SCALE[v]}%`;
  try { storage?.setItem(TEXT_SIZE_KEY, v); } catch { /* tak tersedia */ }
}

export const CONTRAST_KEY = 'nge-kost:contrast';

export function loadContrast(storage: Storage | null): boolean {
  try { return storage?.getItem(CONTRAST_KEY) === '1'; } catch { return false; }
}

/** Mode kontras tinggi: teks lebih gelap, garis lebih tegas (CSS `[data-contrast=high]`). */
export function applyContrast(on: boolean, storage?: Storage | null): void {
  if (typeof document !== 'undefined') { if (on) document.documentElement.setAttribute('data-contrast', 'high'); else document.documentElement.removeAttribute('data-contrast'); }
  try { storage?.setItem(CONTRAST_KEY, on ? '1' : '0'); } catch { /* tak tersedia */ }
}
