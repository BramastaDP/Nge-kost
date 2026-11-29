import { describe, expect, it } from 'vitest';
import { advanceDay } from '../src/engine/game';
import { migrate, parseSave, SaveManager, type StorageLike } from '../src/save';
import { game } from './helpers';

function memStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}

describe('save', () => {
  it('simpan dan muat menghasilkan state identik', () => {
    const m = new SaveManager(memStorage());
    const s = game();
    for (let i = 0; i < 40; i++) advanceDay(s);
    m.save('1', s);
    expect(m.load('1')).toEqual(s);
  });
  it('lanjutan simulasi setelah muat sama dengan tanpa save (RNG ikut tersimpan)', () => {
    const m = new SaveManager(memStorage());
    const a = game({ seed: 'lanjut' });
    for (let i = 0; i < 60; i++) advanceDay(a);
    m.save('1', a);
    const b = m.load('1')!;
    for (let i = 0; i < 90; i++) { advanceDay(a); advanceDay(b); }
    expect(JSON.stringify(b)).toBe(JSON.stringify(a));
  });
  it('daftar slot, hapus, dan slot kosong', () => {
    const m = new SaveManager(memStorage());
    expect(m.load('2')).toBeNull();
    m.save('2', game());
    expect(m.list().map((x) => x.slot)).toEqual(['2']);
    m.delete('2');
    expect(m.list()).toEqual([]);
  });
  it('ekspor lalu impor', () => {
    const m = new SaveManager(memStorage());
    const s = game();
    expect(m.importJson(m.exportJson(s))).toEqual(s);
  });
  it('menolak berkas rusak atau versi lebih baru', () => {
    expect(() => parseSave('bukan json')).toThrow();
    expect(() => parseSave('{"foo":1}')).toThrow();
    expect(() => parseSave(JSON.stringify({ version: 999, state: { clock: {} } }))).toThrow(/lebih baru/);
  });
  it('migrasi berantai dari versi lama', () => {
    const out = migrate(
      { version: 1, state: { clock: {}, a: 1 } },
      { 1: (s) => ({ ...s, b: 2 }), 2: (s) => ({ ...s, c: 3 }) },
      3,
    );
    expect(out.version).toBe(3);
    expect(out.state).toMatchObject({ a: 1, b: 2, c: 3, version: 3 });
  });
  it('migrasi yang hilang menimbulkan galat jelas', () => {
    expect(() => migrate({ version: 1, state: {} }, {}, 2)).toThrow(/Migrasi/);
  });
  it('slot rusak dilewati saat list', () => {
    const st = memStorage();
    st.setItem('nge-kost:slot:3', '{rusak');
    expect(new SaveManager(st).list()).toEqual([]);
  });
});
