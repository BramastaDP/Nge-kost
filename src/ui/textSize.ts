export type TextSize = 'normal' | 'besar' | 'sangat_besar';
export const TEXT_SIZE_KEY = 'nge-kost:textsize';
export const TEXT_SCALE: Record<TextSize, number> = { normal: 100, besar: 112, sangat_besar: 125 };

interface Storage { getItem(k: string): string | null; setItem(k: string, v: string): void }

export function loadTextSize(storage: Storage | null): TextSize {
  try { const v = storage?.getItem(TEXT_SIZE_KEY); return v === 'besar' || v === 'sangat_besar' ? v : 'normal'; } catch { return 'normal'; }
}

/** Terapkan ukuran teks (skala huruf dasar halaman) dan simpan pilihannya. */
export function applyTextSize(v: TextSize, storage?: Storage | null): void {
  if (typeof document !== 'undefined') document.documentElement.style.fontSize = `${TEXT_SCALE[v]}%`;
  try { storage?.setItem(TEXT_SIZE_KEY, v); } catch { /* tak tersedia */ }
}
