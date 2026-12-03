import { describe, expect, it } from 'vitest';
import { CHANGELOG, LATEST_VERSION, shouldShowWhatsNew, unseenEntries } from '../src/data/changelog';
import { APP_VERSION } from '../src/online/telemetry';

describe('Yang Baru', () => {
  it('versi terbaru di changelog sama dengan versi aplikasi', () => {
    expect(LATEST_VERSION).toBe(APP_VERSION);
    expect(CHANGELOG[0]!.items.length).toBeGreaterThan(0);
  });
  it('tampil untuk pemain lama, tidak untuk permainan baru atau yang sudah melihat', () => {
    expect(shouldShowWhatsNew(null, 40)).toBe(true);
    expect(shouldShowWhatsNew(null, 0)).toBe(false);
    expect(shouldShowWhatsNew('0.9', 0)).toBe(true);
    expect(shouldShowWhatsNew(LATEST_VERSION, 100)).toBe(false);
  });
  it('unseenEntries mulai dari yang terbaru', () => {
    expect(unseenEntries(null)).toHaveLength(1);
    expect(unseenEntries('???')).toHaveLength(1);
    expect(unseenEntries(LATEST_VERSION)).toHaveLength(0);
  });
});
