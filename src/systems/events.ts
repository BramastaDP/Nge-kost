import { stepEvents } from '../engine/events/runtime';
import type { System } from './types';

export const eventsSystem: System = {
  id: 'events',
  onDay(state, ctx) {
    stepEvents(state, ctx);
  },
};
