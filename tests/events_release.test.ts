import { describe, expect, it } from 'vitest';
import { ALL_EVENTS } from '../src/data/events';
import { EVENT_CATEGORIES } from '../src/engine/events/types';

/** Syarat rilis M3: minimal 100 kejadian acak (di luar kejadian lanjutan) dan sebaran kategori. */
describe('kelengkapan konten kejadian', () => {
  const random = ALL_EVENTS.filter((e) => !e.chain);
  it('minimal 100 kejadian acak unik', () => expect(random.length).toBeGreaterThanOrEqual(100));
  it('minimal 25 kejadian lanjutan (rantai cerita)', () => expect(ALL_EVENTS.filter((e) => e.chain).length).toBeGreaterThanOrEqual(25));
  it('tiap kategori punya cukup kejadian', () => {
    const min: Record<string, number> = { perbaikan: 15, alam: 6, sosial: 10, penghuni: 25, keamanan: 6, ekonomi: 8, musiman: 10, langka: 8 };
    for (const c of EVENT_CATEGORIES) expect(random.filter((e) => e.cat === c).length, c).toBeGreaterThanOrEqual(min[c]!);
  });
});
