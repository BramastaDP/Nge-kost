import { useEffect, useState } from 'preact/hooks';
import { t } from '../i18n';
import { track } from '../online/analytics';
import { TUTORIAL_STEPS, markTutorialDone, type TutorialStep } from './tutorialSteps';

interface Rect { x: number; y: number; w: number; h: number }

const storage = (): { getItem(k: string): string | null; setItem(k: string, v: string): void } | null => {
  try { return window.localStorage; } catch { return null; }
};

/** Panduan singkat: kartu di bawah layar dan cincin yang menyorot bagian yang dijelaskan. Tidak menghentikan waktu. */
export function Tutorial({ onClose }: { onClose: () => void }) {
  const [i, setI] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const steps: TutorialStep[] = TUTORIAL_STEPS;
  const step = steps[i]!;

  useEffect(() => {
    const measure = (): void => {
      const el = document.querySelector(step.target);
      if (!el) { setRect(null); return; }
      const r = el.getBoundingClientRect();
      setRect({ x: r.left, y: r.top, w: r.width, h: r.height });
    };
    measure();
    const id = window.setInterval(measure, 500);
    window.addEventListener('resize', measure);
    return () => { window.clearInterval(id); window.removeEventListener('resize', measure); };
  }, [i]);

  const finish = (): void => { markTutorialDone(storage()); track('tutorial_done', { step: String(step) }, { once: 'tutorial_done' }); onClose(); };
  const next = (): void => (i >= steps.length - 1 ? finish() : setI(i + 1));

  return (
    <div class="tut" role="dialog" aria-label={t('tut.aria')}>
      {rect && step.id !== 'peta' && <i class="tut-ring" style={{ left: `${rect.x - 6}px`, top: `${rect.y - 6}px`, width: `${rect.w + 12}px`, height: `${rect.h + 12}px` }} />}
      <div class="tut-card">
        <small class="hint">{t('tut.step', { n: i + 1, total: steps.length })}</small>
        <h3>{t(step.title)}</h3>
        <p>{t(step.body)}</p>
        <div class="row between">
          <button class="tut-skip" onClick={finish}>{t('tut.skip')}</button>
          <div class="row" style="gap:6px;">
            {i > 0 && <button onClick={() => setI(i - 1)}>{t('tut.prev')}</button>}
            <button class="primary" onClick={next}>{i >= steps.length - 1 ? t('tut.done') : t('tut.next')}</button>
          </div>
        </div>
        <div class="tut-dots" aria-hidden="true">{steps.map((_, k) => <b class={k === i ? 'on' : ''} />)}</div>
      </div>
    </div>
  );
}
