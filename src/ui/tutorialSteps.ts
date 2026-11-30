export interface TutorialStep {
  id: string;
  /** Selektor CSS elemen yang disorot (dilewati bila tak ada di layar). */
  target: string;
  /** Kunci i18n judul dan isi. */
  title: string;
  body: string;
}

/** Panduan singkat untuk pemain baru: tiap langkah menyorot satu bagian layar. */
export const TUTORIAL_STEPS: TutorialStep[] = [
  { id: 'hud', target: '.hud-top', title: 'tut.hud.title', body: 'tut.hud.body' },
  { id: 'speed', target: '.speedbar', title: 'tut.speed.title', body: 'tut.speed.body' },
  { id: 'calon', target: '.bottom-nav button:nth-child(3)', title: 'tut.calon.title', body: 'tut.calon.body' },
  { id: 'pesan', target: '.side.right .fab:nth-child(1)', title: 'tut.pesan.title', body: 'tut.pesan.body' },
  { id: 'tagih', target: '.side.right .fab.coin', title: 'tut.tagih.title', body: 'tut.tagih.body' },
  { id: 'hp', target: '.hp-btn', title: 'tut.hp.title', body: 'tut.hp.body' },
  { id: 'peta', target: '.world', title: 'tut.peta.title', body: 'tut.peta.body' },
];

export const TUTORIAL_KEY = 'nge-kost:tutorial:v1';

export interface StorageLike { getItem(k: string): string | null; setItem(k: string, v: string): void }

export function tutorialDone(storage: StorageLike | null): boolean {
  try { return storage?.getItem(TUTORIAL_KEY) === 'done'; } catch { return false; }
}
export function markTutorialDone(storage: StorageLike | null): void {
  try { storage?.setItem(TUTORIAL_KEY, 'done'); } catch { /* penyimpanan tak tersedia: panduan muncul lagi di sesi berikut */ }
}
