/**
 * Mode hemat otomatis: bila peta tak mampu berjalan mulus di perangkat ini (HP kelas bawah), animasi hiasan dimatikan,
 * pejalan dan kendaraan digerakkan 30 kali per detik, dan keramaian dikurangi supaya geseran layar tetap lancar.
 */
export const quality = { low: false };

/** Rata-rata tengah (median) dari selisih waktu antar-frame dalam milidetik. */
export function medianFrame(deltas: number[]): number {
  if (deltas.length === 0) return 0;
  const s = [...deltas].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)]!;
}

/**
 * Putuskan mode berikutnya dari ukuran frame terakhir. Histeresis: masuk mode hemat bila median > 28 ms (di bawah ±35 fps),
 * kembali normal hanya bila median < 18 ms (±55 fps), supaya tidak bolak-balik.
 */
export function nextQuality(low: boolean, deltas: number[]): boolean {
  if (deltas.length < 30) return low;
  const m = medianFrame(deltas);
  if (!low && m > 28) return true;
  if (low && m < 18) return false;
  return low;
}

/** Pantau frame dan perbarui `quality.low`; `onChange` dipanggil saat mode berganti. Mengembalikan fungsi berhenti. */
export function watchQuality(onChange: (low: boolean) => void): () => void {
  let raf = 0, last = 0, frame = 0;
  let buf: number[] = [];
  const loop = (now: number): void => {
    if (last) { frame++; if (frame > 20) buf.push(now - last); } // abaikan frame awal (pemuatan)
    last = now;
    if (buf.length >= 90) {
      const next = nextQuality(quality.low, buf);
      buf = [];
      if (next !== quality.low) { quality.low = next; onChange(next); }
    }
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  return () => cancelAnimationFrame(raf);
}
