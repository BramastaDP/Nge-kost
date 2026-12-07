import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { applyCommand } from '../src/engine/commands';
import { advanceDay } from '../src/engine/game';
import { createNewGame, type NewGameOptions } from '../src/engine/newGame';
import { ENGINE_REV } from '../src/engine/rev';
import { buildSubmissionFromState, validateSubmission } from '../src/online/validator';
import type { ReplayAction, ReplayLog } from '../src/online/types';

const OPTS: NewGameOptions = { seed: 'REV-1', playerName: 'Bu Sri', playerGender: 'ibu', kostName: 'Kost Melati', kostType: 'campur', difficulty: 'normal', mode: 'cerita', cityId: 'bandung' };

function played(days: number, rev?: string) {
  const s = createNewGame(OPTS);
  const actions: ReplayAction[] = [];
  for (let d = 1; d <= days; d++) {
    advanceDay(s);
    const c = { type: 'collect_all' } as const;
    if (applyCommand(s, c).ok) actions.push({ day: d, cmd: c });
  }
  const log: ReplayLog = { ...(rev ? { rev } : {}), options: OPTS, targetDays: days, actions };
  return { s, log };
}

describe('sidik jari mesin (ENGINE_REV)', () => {
  it('rekaman dari mesin yang sama dibuktikan server (terverifikasi)', () => {
    const { s, log } = played(30, ENGINE_REV);
    const r = validateSubmission({ ...buildSubmissionFromState(s, 'net_worth', log), replay: log });
    expect(r).toMatchObject({ ok: true, verified: true });
  });

  it('rekaman dari mesin lain (game sudah diperbarui) TIDAK ditolak: diterima tanpa label terverifikasi', () => {
    const { s, log } = played(30, 'mesin-lama');
    const r = validateSubmission({ ...buildSubmissionFromState(s, 'net_worth', log), replay: log });
    expect(r.ok).toBe(true);
    expect(r.verified).toBe(false);
  });

  it('rekaman lama tanpa penanda mesin juga diterima tanpa label, bukan ditolak', () => {
    const { s, log } = played(30);
    const r = validateSubmission({ ...buildSubmissionFromState(s, 'net_worth', log), replay: log });
    expect(r.ok).toBe(true);
    expect(r.verified).toBe(false);
  });

  it('skor palsu dengan rekaman mesin yang sama tetap ditolak', () => {
    const { s, log } = played(30, ENGINE_REV);
    const req = { ...buildSubmissionFromState(s, 'net_worth', log), replay: log };
    req.score += 40_000_000;
    expect(validateSubmission(req).ok).toBe(false);
  });

  it('bundel server memuat sidik jari yang sama dengan kode sumber saat ini (jalankan npm run build:api bila gagal)', async () => {
    const { engineHash } = await import('../scripts/engine-hash.mjs');
    const hash = engineHash(process.cwd());
    expect(readFileSync('api/_lib/validator.js', 'utf8')).toContain(`"${hash}"`);
  });
});
