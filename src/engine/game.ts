import { addDays } from './calendar';
import { sweepInbox, type Ctx } from './helpers';
import { Rng } from './rng';
import type { GameState, Message } from './types';
import { SYSTEMS } from '../systems';

export function makeCtx(state: GameState): Ctx {
  return { rng: new Rng(state.rng), out: [] };
}

/** Majukan satu hari. Mengembalikan pesan baru yang muncul. */
export function advanceDay(state: GameState): Message[] {
  const ctx = makeCtx(state);
  state.clock.date = addDays(state.clock.date, 1);
  state.clock.elapsedDays += 1;
  const monthStart = state.clock.date.d === 1;

  for (const s of SYSTEMS) s.onDay?.(state, ctx);
  if (monthStart) for (const s of SYSTEMS) s.onMonthStart?.(state, ctx);
  sweepInbox(state);
  return ctx.out;
}
