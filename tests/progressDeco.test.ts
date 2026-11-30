import { describe, expect, it } from 'vitest';
import { applyCommand } from '../src/engine/commands';
import { facilityIds } from '../src/ui/world/progressDeco';
import { moodOf } from '../src/ui/scene/Avatar';
import { game } from './helpers';

describe('hasil belanja yang tampak di peta', () => {
  it('tidak ada fasilitas di awal, lalu muncul sesuai yang dibangun', () => {
    const g = game();
    g.finance.cash = 1e9;
    g.progress.xp = 9999;
    expect(facilityIds(g)).toEqual([]);
    for (const id of ['cctv', 'wifi_cepat', 'parkir']) applyCommand(g, { type: 'build_common', id });
    expect(facilityIds(g)).toEqual(['cctv', 'wifi_cepat', 'parkir']);
  });
  it('semua fasilitas bersama yang bisa dibangun punya gambar di peta', () => {
    const g = game();
    g.finance.cash = 1e9;
    for (const id of ['cctv', 'wifi_cepat', 'mesin_cuci', 'dapur_bersama', 'jemuran', 'taman', 'parkir']) applyCommand(g, { type: 'build_common', id });
    expect(facilityIds(g).length).toBe(7);
  });
});

describe('suasana hati penghuni', () => {
  it('golongan sesuai ambang kepuasan', () => {
    expect(moodOf(100)).toBe('ok');
    expect(moodOf(70)).toBe('ok');
    expect(moodOf(69.9)).toBe('mid');
    expect(moodOf(45)).toBe('mid');
    expect(moodOf(44.9)).toBe('bad');
    expect(moodOf(0)).toBe('bad');
  });
});
