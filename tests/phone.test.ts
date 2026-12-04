import { describe, expect, it } from 'vitest';
import { createNewGame } from '../src/engine/newGame';
import { phoneApps, phoneBadge } from '../src/ui/phoneApps';
import { hasKey } from '../src/i18n';

const game = () => createNewGame({ seed: 'HP', playerName: 'Bu Sri', playerGender: 'ibu', kostName: 'K', kostType: 'campur', difficulty: 'normal', mode: 'cerita', cityId: 'jakarta' });

describe('HP juragan', () => {
  it('berisi aplikasi yang dipakai berkala; Pesan dan Tagih tetap di luar HP', () => {
    const ids = phoneApps(game(), false).map((a) => a.id);
    for (const id of ['misi', 'toko', 'hias', 'usaha', 'juragan', 'peringkat', 'absen', 'pengaturan', 'panduan', 'masukan', 'menu']) expect(ids, id).toContain(id);
    for (const id of ['pesan', 'tagih', 'calon', 'penghuni', 'keuangan', 'peta']) expect(ids, id).not.toContain(id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('semua label aplikasi ada di kamus dan tiap aplikasi membuka panel yang dikenal', () => {
    const known = new Set(['misi', 'berlian', 'toko', 'hias', 'stok', 'juragan', 'online', 'hadiah', 'whatsnew', 'redeem', 'pengaturan', 'panduan', 'masukan', 'menu']);
    for (const a of phoneApps(game(), false)) { expect(hasKey(a.label), a.id).toBe(true); expect(known.has(a.sheet), a.id).toBe(true); }
    for (const k of ['hp.title', 'hp.short', 'hp.settings', 'hp.sound', 'hp.ambience', 'hp.on', 'hp.off', 'hp.back', 'hp.close']) expect(hasKey(k), k).toBe(true);
  });

  it('lencana HP menjumlahkan misi yang bisa diklaim, stok menipis, dan absen belum diambil', () => {
    const g = game();
    expect(phoneBadge(phoneApps(g, false))).toBe(0);
    expect(phoneBadge(phoneApps(g, true))).toBe(1); // absen harian siap
    g.supplies.token = 5; g.supplies.galon = 5; // dua stok menipis
    const apps = phoneApps(g, true);
    expect(apps.find((a) => a.id === 'usaha')!.badge).toBe(2);
    expect(phoneBadge(apps)).toBe(3);
  });
});
