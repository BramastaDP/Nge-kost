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

  it('build server menyuntik sidik jari mesin yang sama dengan klien (keduanya dihitung dari scripts/engine-hash.mjs)', () => {
    expect(readFileSync('scripts/build-api.mjs', 'utf8')).toMatch(/engineHash\(root\)[\s\S]*__ENGINE_HASH__/);
    expect(readFileSync('vite.config.ts', 'utf8')).toMatch(/__ENGINE_HASH__[\s\S]*engineHash/);
    // Vercel menjalankan `npm run build` (termasuk build:api), jadi bundel server selalu dibangun ulang dari kode terbaru.
    expect(JSON.parse(readFileSync('package.json', 'utf8')).scripts.build).toContain('build-api.mjs');
  });
});
