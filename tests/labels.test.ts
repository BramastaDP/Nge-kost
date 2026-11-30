import { describe, expect, it } from 'vitest';
import { labelSize, placeLabels, worldLabels, type MapLabel } from '../src/ui/world/labels';
import { game } from './helpers';

const cam = { x: 0, y: 200, zoom: 1 };
const size = { w: 1200, h: 800 };
const none = { top: 0, bottom: 0, left: 0, right: 0 };
const L = (id: string, x: number, y: number, priority: number, text = 'LABEL'): MapLabel => ({ id, x, y, z: 0, text, tone: 'dark', priority });

describe('label peta', () => {
  it('memuat kost sendiri, kawasan, dan bangunan bernama dengan id unik', () => {
    const labels = worldLabels(game(), false);
    expect(labels.some((l) => l.id === 'kost' && l.tone === 'kost')).toBe(true);
    expect(labels.some((l) => l.id.startsWith('b_'))).toBe(true);
    expect(new Set(labels.map((l) => l.id)).size).toBe(labels.length);
    expect(labels.find((l) => l.id === 'kost')!.priority).toBe(Math.max(...labels.map((l) => l.priority)));
  });
  it('kawasan baru berubah teks dan warna saat sudah dibuka', () => {
    const closed = worldLabels(game(), false).find((l) => l.id === 'baru')!;
    const open = worldLabels(game(), true).find((l) => l.id === 'baru')!;
    expect(closed.tone).toBe('lock');
    expect(open.tone).toBe('green');
    expect(open.text).not.toBe(closed.text);
  });
  it('label yang saling menimpa: yang prioritasnya tinggi dipertahankan', () => {
    const placed = placeLabels([L('rendah', 0, 0, 30), L('tinggi', 0, 0, 90)], cam, size, none);
    expect(placed.map((p) => p.label.id)).toEqual(['tinggi']);
  });
  it('label yang berjauhan sama-sama tampil, dan tak ada yang menimpa', () => {
    const labels = [L('a', 0, 0, 50), L('b', 6, 0, 40), L('c', 0, 6, 30), L('d', 6, 6, 35)];
    const placed = placeLabels(labels, cam, size, none);
    expect(placed.length).toBe(4);
    for (let i = 0; i < placed.length; i++) {
      for (let j = i + 1; j < placed.length; j++) {
        const a = placed[i]!, b = placed[j]!;
        const sa = labelSize(a.label), sb = labelSize(b.label);
        const overlap = a.x < b.x + sb.w && b.x < a.x + sa.w && a.y < b.y + sb.h && b.y < a.y + sa.h;
        expect(overlap).toBe(false);
      }
    }
  });
  it('zoom jauh menyembunyikan label berprioritas rendah tetapi tidak yang utama', () => {
    const far = { ...cam, zoom: 0.5 };
    const ids = placeLabels([L('kecil', 0, 0, 20), L('sedang', 6, 0, 45), L('utama', 0, 6, 100)], far, size, none).map((p) => p.label.id);
    expect(ids).toContain('utama');
    expect(ids).not.toContain('kecil');
    expect(ids).not.toContain('sedang');
  });
  it('label di area HUD atau di luar layar tidak ditampilkan', () => {
    const inset = { top: 300, bottom: 0, left: 0, right: 0 };
    expect(placeLabels([L('a', 0, 0, 50)], { ...cam, y: 300 }, size, inset)).toEqual([]);
    expect(placeLabels([L('jauh', 80, 80, 50)], cam, size, none)).toEqual([]);
  });
  it('ukuran label tidak bergantung pada zoom dan melebar mengikuti teks', () => {
    expect(labelSize(L('a', 0, 0, 1, 'PENDEK')).w).toBeLessThan(labelSize(L('b', 0, 0, 1, 'TEKS YANG JAUH LEBIH PANJANG')).w);
    const a = placeLabels([L('x', 0, 0, 50)], cam, size, none)[0]!;
    const b = placeLabels([L('x', 0, 0, 50)], { ...cam, zoom: 2 }, size, none)[0];
    expect(labelSize(a.label)).toEqual(labelSize(b?.label ?? a.label));
  });
  it('saingan yang sedang promo mengiklankannya di labelnya dan lebih diprioritaskan', () => {
    const g = game();
    const before = worldLabels(g, false).find((l) => l.id === 'b_rv1')!;
    expect(before.sub).toBe('Saingan');
    g.rivals.find((r) => r.id === 'rv1')!.promoUntilDay = g.clock.elapsedDays + 10;
    const after = worldLabels(g, false).find((l) => l.id === 'b_rv1')!;
    expect(after.sub).toMatch(/PROMO/);
    expect(after.priority).toBeGreaterThan(before.priority);
    g.rivals.find((r) => r.id === 'rv1')!.promoUntilDay = 0;
    expect(worldLabels(g, false).find((l) => l.id === 'b_rv1')!.sub).toBe('Saingan');
  });
});
