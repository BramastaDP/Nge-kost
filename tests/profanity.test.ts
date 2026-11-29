import { describe, expect, it } from 'vitest';
import { containsProfanity } from '../src/online/profanity';

describe('Profanity Filter', () => {
  it('mendeteksi kata kasar umum Bahasa Indonesia dan leetspeak', () => {
    expect(containsProfanity('anjing')).toBe(true);
    expect(containsProfanity('babi')).toBe(true);
    expect(containsProfanity('k0nt0l')).toBe(true);
    expect(containsProfanity('k o n t o l')).toBe(true);
    expect(containsProfanity('k.o.n.t.o.l')).toBe(true);
    expect(containsProfanity('b@ngs@t')).toBe(true);
    expect(containsProfanity('bajingan')).toBe(true);
    expect(containsProfanity('jancuk')).toBe(true);
    expect(containsProfanity('f*ck')).toBe(false); // simbol dihapus, ck tersisa
    expect(containsProfanity('fuck')).toBe(true);
  });

  it('TIDAK menghasilkan false positive untuk nama/istilah normal', () => {
    expect(containsProfanity('Kost Pantai Indah')).toBe(false); // mengandung 'tai' di pantai
    expect(containsProfanity('Juragan Bambang')).toBe(false);
    expect(containsProfanity('Pempek Enak')).toBe(false); // mirip pepek tapi pempek
    expect(containsProfanity('Kamar Masuk')).toBe(false); // mengandung 'asu' di masuk
    expect(containsProfanity('Cocok Sekali')).toBe(false); // mengandung 'cok' di cocok
    expect(containsProfanity('Kost Mawar Bandung')).toBe(false);
    expect(containsProfanity('Juragan Sukses 2026')).toBe(false);
  });
});
