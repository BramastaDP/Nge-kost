import { describe, expect, it } from 'vitest';
import { createRngState, hashSeed, Rng } from '../src/engine/rng';

describe('Rng', () => {
  it('seed sama menghasilkan urutan sama', () => {
    const a = new Rng(createRngState('abc'));
    const b = new Rng(createRngState('abc'));
    expect(Array.from({ length: 20 }, () => a.next())).toEqual(Array.from({ length: 20 }, () => b.next()));
  });
  it('seed beda menghasilkan urutan beda', () => {
    expect(hashSeed('a')).not.toBe(hashSeed('b'));
    expect(new Rng(createRngState('a')).next()).not.toBe(new Rng(createRngState('b')).next());
  });
  it('state bisa dilanjutkan setelah serialisasi', () => {
    const st = createRngState('x');
    const r = new Rng(st);
    r.next(); r.next();
    const copy = JSON.parse(JSON.stringify(st));
    expect(new Rng(copy).next()).toBe(r.next());
  });
  it('int dalam rentang inklusif dan merata kasar', () => {
    const r = new Rng(createRngState('int'));
    const seen = new Set<number>();
    for (let i = 0; i < 500; i++) {
      const v = r.int(3, 6);
      expect(v).toBeGreaterThanOrEqual(3);
      expect(v).toBeLessThanOrEqual(6);
      seen.add(v);
    }
    expect(seen.size).toBe(4);
  });
  it('weighted menghormati bobot', () => {
    const r = new Rng(createRngState('w'));
    let a = 0;
    for (let i = 0; i < 2000; i++) if (r.weighted([['a', 9], ['b', 1]] as const) === 'a') a++;
    expect(a).toBeGreaterThan(1650);
    expect(a).toBeLessThan(1950);
  });
});
