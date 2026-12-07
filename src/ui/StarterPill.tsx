import { useState } from 'preact/hooks';
import { t } from '../i18n';
import type { GameState } from '../engine/types';
import { nextAmbition, nextStarterGoal } from '../systems/progress';

const key = (g: GameState): string => `nge-kost:starter:${g.meta.seed}`;

/** Penanda kecil "Langkah awal n/4" di atas navigasi bawah: satu tujuan sederhana, ketuk untuk membuka layar yang tepat. */
export function StarterPill({ g, open }: { g: GameState; open: (sheet: string) => void }) {
  const [hidden, setHidden] = useState(() => { try { return window.localStorage.getItem(key(g)) === '1'; } catch { return false; } });
  const next = nextStarterGoal(g);
  const amb = nextAmbition(g);
  const [ambHidden, setAmbHidden] = useState<string>(() => { try { return window.localStorage.getItem(`${key(g)}:amb`) ?? ''; } catch { return ''; } });
  if (!next && amb && ambHidden !== amb.id) {
    const hideAmb = (): void => { try { window.localStorage.setItem(`${key(g)}:amb`, amb.id); } catch { /* tak tersedia */ } setAmbHidden(amb.id); };
    return (
      <div class="starter-pill" role="status">
        <button class="starter-go" onClick={() => open(amb.go)}>
          <small>{t('ambisi.title')}</small>
          <b>{t(`ambisi.${amb.id}`)}</b>
        </button>
        <button class="starter-x" aria-label={t('starter.hide')} onClick={hideAmb}>✕</button>
      </div>
    );
  }
  if (!next || hidden) return null;
  const hide = (): void => { try { window.localStorage.setItem(key(g), '1'); } catch { /* tak tersedia */ } setHidden(true); };
  return (
    <div class="starter-pill" role="status">
      <button class="starter-go" onClick={() => open(next.goal.go)}>
        <small>{t('starter.title', { n: next.index + 1, total: next.total })}</small>
        <b>{t(`starter.${next.goal.id}`)}</b>
      </button>
      <button class="starter-x" aria-label={t('starter.hide')} onClick={hide}>✕</button>
    </div>
  );
}
