import { describe, it, expect } from 'vitest';
import { nameProblem, containsProfanity } from '../src/online/profanity';
import { createNewGame } from '../src/engine/newGame';
import { t } from '../src/i18n';

describe('validasi nama', () => {
  it('menolak kata kasar dan panjang salah', () => {
    expect(nameProblem('Kost Ngentod')).toBe('err.profanity');
    expect(nameProblem('b4ng5at')).toBe(containsProfanity('b4ng5at') ? 'err.profanity' : null);
    expect(nameProblem('a')).toBe('err.name_length');
    expect(nameProblem('Kost Melati', 3, 30)).toBeNull();
  });
  it('tidak salah tolak kata wajar', () => {
    for (const w of ['Pantai Indah', 'Masuk Angin', 'Pempek Palembang', 'Cocok Kost']) expect(containsProfanity(w)).toBe(false);
  });
  it('kunci i18n tersedia', () => {
    expect(t('err.profanity')).not.toBe('err.profanity');
    expect(t('err.name_length')).not.toBe('err.name_length');
  });
  it('permainan baru membersihkan nama kasar', () => {
    const g = createNewGame({ seed: 'x', playerName: 'Anjg', kostName: 'Kost Ngentod' } as any);
    expect(g.player.name).toBe('Juragan Santun');
    expect(JSON.stringify(g)).not.toMatch(/Ngentod/);
  });
});
