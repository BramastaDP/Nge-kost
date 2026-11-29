import type { Ctx } from '../engine/helpers';
import type { GameState } from '../engine/types';

export interface System {
  id: string;
  onDay?(state: GameState, ctx: Ctx): void;
  onMonthStart?(state: GameState, ctx: Ctx): void;
}
