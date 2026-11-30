import { describe, expect, it } from 'vitest';
import { hasKey } from '../src/i18n';
import { TUTORIAL_KEY, TUTORIAL_STEPS, markTutorialDone, tutorialDone } from '../src/ui/tutorialSteps';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };

describe('panduan bermain', () => {
  it('semua langkah punya judul dan isi di kamus, id unik, dan menyorot bagian yang ada', () => {
    expect(TUTORIAL_STEPS.length).toBeGreaterThanOrEqual(5);
    expect(new Set(TUTORIAL_STEPS.map((s) => s.id)).size).toBe(TUTORIAL_STEPS.length);
    for (const s of TUTORIAL_STEPS) { expect(hasKey(s.title), s.id).toBe(true); expect(hasKey(s.body), s.id).toBe(true); expect(s.target.length).toBeGreaterThan(1); }
    for (const k of ['tut.aria', 'tut.step', 'tut.next', 'tut.prev', 'tut.skip', 'tut.done', 'hp.guide']) expect(hasKey(k), k).toBe(true);
  });
  it('ditandai selesai sekali per perangkat, dan tak merusak bila penyimpanan error', () => {
    const st = mem();
    expect(tutorialDone(st)).toBe(false);
    markTutorialDone(st);
    expect(st.getItem(TUTORIAL_KEY)).toBe('done');
    expect(tutorialDone(st)).toBe(true);
    const broken = { getItem: () => { throw new Error('x'); }, setItem: () => { throw new Error('x'); } };
    expect(tutorialDone(broken)).toBe(false);
    expect(() => markTutorialDone(broken)).not.toThrow();
    expect(tutorialDone(null)).toBe(false);
  });
});
