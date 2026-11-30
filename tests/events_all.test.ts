import { expect, it } from 'vitest';
import { applyCommand } from '../src/engine/commands';
import { advanceDay, makeCtx } from '../src/engine/game';
import { createNewGame } from '../src/engine/newGame';
import { allRooms, sweepInbox } from '../src/engine/helpers';
import { fireEvent, resolveSubjects } from '../src/engine/events/runtime';
import { ALL_EVENTS } from '../src/data/events';
import { hasKey, t } from '../src/i18n';
import type { GameState } from '../src/engine/types';
import { check, viol } from './invariants_check';

function base(seed: string): GameState {
  const g = createNewGame({ seed, playerName: 'Bu Sri', playerGender: 'ibu', kostName: 'Kost Melati', kostType: 'campur', difficulty: 'mudah', mode: 'bebas' });
  g.progress.xp = 4000; g.finance.cash += 2e8;
  for (let i = 0; i < 120; i++) { advanceDay(g); for (const p of [...g.prospects]) applyCommand(g, { type: 'accept_prospect', id: p.id }); g.events.pending = []; g.events.queue = []; sweepInbox(g); }
  return g;
}

const BASES: Record<string, GameState> = {};
const fresh = (salt: string): GameState => structuredClone(BASES[salt] ??= base(`ev-${salt}`));

/** Setiap pilihan di setiap kejadian dijalankan pada permainan yang sedang berjalan; aturan dasar harus tetap benar. */
it('semua kejadian × semua pilihan: tidak merusak state, teks hasil lengkap', () => {
  const problems: string[] = [];
  let fired = 0, skipped = 0;
  for (const def of ALL_EVENTS) {
    for (let ci = 0; ci < def.choices.length; ci++) {
      for (const salt of ['a', 'b', 'c']) {
        const g = fresh(salt);
        const ctx = makeCtx(g);
        let subj = resolveSubjects(g, ctx.rng, def);
        if (!subj) {
          // paksa subjek bila syarat dunia tak terpenuhi: ambil penghuni/kamar apa adanya
          const tn = Object.values(g.tenants).filter((x) => x.status === 'tinggal');
          if (def.subject?.tenant && tn.length) subj = { tenantId: tn[0]!.id, roomId: tn[0]!.roomId ?? undefined, otherId: tn[1]?.id };
          else if (def.subject?.room) subj = { roomId: allRooms(g)[0]!.id };
          else if (!def.subject) subj = {};
        }
        if (!subj) { skipped++; continue; }
        const pe = fireEvent(g, ctx, def, subj);
        fired++;
        const r = applyCommand(g, { type: 'choose_event', pendingId: pe.id, choice: ci });
        if (!r.ok) { if (r.error !== 'err.cash_short') problems.push(`${def.id} c${ci}: ${r.error}`); continue; }
        if (r.text) {
          if (!hasKey(r.text.key)) problems.push(`${def.id} c${ci}: kunci teks hilang ${r.text.key}`);
          else { const txt = t(r.text.key, r.text.params); if (/\{\w+(\|\w+)?\}/.test(txt) || /undefined|NaN/.test(txt)) problems.push(`${def.id} c${ci}: teks hasil bermasalah "${txt.slice(0, 80)}"`); }
        }
        viol.clear();
        check(g, `${def.id}/c${ci}`);
        for (const [k, v] of viol) problems.push(`${def.id} c${ci}: ${k} — ${v.ex}`);
        // beberapa hari ke depan tetap stabil
        for (let d = 0; d < 8; d++) { advanceDay(g); g.events.pending = []; sweepInbox(g); }
        viol.clear();
        check(g, `${def.id}/c${ci}+8`);
        for (const [k, v] of viol) problems.push(`${def.id} c${ci}+8h: ${k} — ${v.ex}`);
        if (problems.length > 60) break;
      }
    }
  }
  console.log(`EVALL fired ${fired} skipped ${skipped}`);
  expect([...new Set(problems)].slice(0, 40)).toEqual([]);
}, 600000);
