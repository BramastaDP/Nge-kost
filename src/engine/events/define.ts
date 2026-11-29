import { addMessages } from '../../i18n';
import type { EventDef, RegisteredEvent } from './types';

/**
 * Daftarkan kumpulan kejadian: semua teks dipindah ke kamus i18n (bahasa Indonesia)
 * dengan kunci `ev.<id>.text`, `ev.<id>.c<i>`, `ev.<id>.c<i>.o<j>`, `ev.<id>.ignore`.
 * Bahasa lain cukup menyediakan kamus dengan kunci yang sama.
 */
export function defineEvents(defs: EventDef[]): RegisteredEvent[] {
  const dict: Record<string, string> = {};
  const out = defs.map((def): RegisteredEvent => {
    const textKey = `ev.${def.id}.text`;
    dict[textKey] = def.text;
    const choiceKeys = def.choices.map((c, i) => {
      const label = `ev.${def.id}.c${i}`;
      dict[label] = c.label;
      const outcomes = c.outcomes.map((o, j) => {
        const k = `ev.${def.id}.c${i}.o${j}`;
        dict[k] = o.result;
        return k;
      });
      return { label, outcomes };
    });
    const ignoreKey = `ev.${def.id}.ignore`;
    dict[ignoreKey] = def.ignore.result;
    return { ...def, textKey, choiceKeys, ignoreKey };
  });
  addMessages('id', dict);
  return out;
}
