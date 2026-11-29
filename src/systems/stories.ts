import type { GameDate } from '../engine/calendar';
import { flagActive } from '../engine/events/conditions';
import { pushMessage } from '../engine/helpers';
import type { GameState } from '../engine/types';
import { STORY_ARCS, type StoryArcDef } from '../data/stories';
import { addJournal } from './journal';
import { addXp } from './progress';
import type { System } from './types';

export interface StoryStatus {
  def: StoryArcDef;
  state: 'belum' | 'berjalan' | 'selesai' | 'terputus';
  chaptersSeen: number;
  ending?: string;
  completedDate?: GameDate;
}

export function storyStatuses(state: GameState): StoryStatus[] {
  return STORY_ARCS.map((def) => {
    const done = state.stories.completed[def.id];
    const chaptersSeen = def.chapters.filter((ch) => (state.events.seen[ch] ?? 0) > 0).length;
    if (done) {
      return {
        def,
        state: done.ending === 'lewat' ? 'terputus' : 'selesai',
        chaptersSeen,
        ending: done.ending,
        completedDate: done.date,
      };
    }
    if (chaptersSeen > 0) {
      return { def, state: 'berjalan', chaptersSeen };
    }
    return { def, state: 'belum', chaptersSeen: 0 };
  });
}

export const storiesSystem: System = {
  id: 'stories',

  onDay(state, ctx) {
    for (const arc of STORY_ARCS) {
      const startKey = `story_started_${arc.id}`;
      const ch1 = arc.chapters[0]!;
      if ((state.events.seen[ch1] ?? 0) > 0 && !state.stats[startKey]) {
        state.stats[startKey] = 1;
        addJournal(state, {
          kind: 'cerita',
          textKey: 'journal.story_start',
          params: { story: `story.${arc.id}` },
        });
      }

      if (state.stories.completed[arc.id]) continue;
      const ended = arc.endings.find((e) => flagActive(state, e.flag));
      if (!ended) continue;

      state.stories.completed[arc.id] = {
        ending: ended.id,
        date: { ...state.clock.date },
      };
      addJournal(state, {
        kind: 'cerita',
        textKey: 'journal.story_end',
        params: { story: `story.${arc.id}`, ending: `storyend.${arc.id}.${ended.id}` },
      });
      pushMessage(state, ctx, {
        from: 'Kabar Kost',
        kind: 'info',
        textKey: 'msg.story_done',
        params: { story: `story.${arc.id}` },
      });
      addXp(state, ctx, 50);
    }
  },
};
