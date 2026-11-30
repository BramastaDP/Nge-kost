import { describe, expect, it } from 'vitest';
import { formatClock, skyAt } from '../src/ui/scene/palette';
import { hourToSlot, phaseToHour, tenantVisual } from '../src/ui/scene/activity';
import type { Tenant } from '../src/engine/types';
import { game } from './helpers';

const base = (): Tenant => Object.values(game({ difficulty: 'mudah' }).tenants)[0]!;

describe('scene: waktu', () => {
  it('jam ke bagian hari', () => {
    expect(hourToSlot(5)).toBe(0);
    expect(hourToSlot(10.9)).toBe(0);
    expect(hourToSlot(11)).toBe(1);
    expect(hourToSlot(15)).toBe(2);
    expect(hourToSlot(19)).toBe(3);
    expect(hourToSlot(2)).toBe(3);
  });
  it('fase hari dimulai 00.00 (tanggal berganti tengah malam) dan berputar 24 jam', () => {
    expect(phaseToHour(0)).toBe(0);
    expect(phaseToHour(0.5)).toBe(12);
    expect(phaseToHour(0.99)).toBeCloseTo(23.76, 1);
    expect(formatClock(18.35)).toBe('18.21');
  });
  it('langit: siang terang, tengah malam gelap', () => {
    expect(skyAt(12).dark).toBe(0);
    expect(skyAt(1).dark).toBeGreaterThan(0.4);
    expect(skyAt(6).dark).toBeLessThan(skyAt(3).dark);
  });
});

describe('scene: aktivitas penghuni', () => {
  it('mengikuti jadwal: karyawan kantoran keluar saat jam kerja, di kost akhir pekan', () => {
    const t = { ...base(), schedule: 'kantor' as const, sickUntil: null, habits: [], traits: [] };
    expect(tenantVisual(t, false, 13, 1).status).toBe('out');
    expect(tenantVisual(t, true, 13, 1).status).toBe('home');
  });
  it('shift malam tidur di siang hari', () => {
    const t = { ...base(), schedule: 'shift_malam' as const, sickUntil: null };
    expect(tenantVisual(t, false, 8, 1)).toEqual({ status: 'sleep', activity: 'tidur' });
  });
  it('orang biasa tidur lewat tengah malam, pemain gitar tetap terjaga', () => {
    const normal = { ...base(), schedule: 'kuliah_pagi' as const, sickUntil: null, habits: [], traits: [] };
    expect(tenantVisual(normal, false, 1, 1).activity).toBe('tidur');
    const guitar = { ...normal, habits: ['main_gitar_malam' as const] };
    expect(tenantVisual(guitar, false, 1, 1).activity).toBe('gitar');
  });
  it('sakit selalu di kamar', () => {
    const t = { ...base(), schedule: 'kantor' as const, sickUntil: { y: 2030, m: 1, d: 1 } };
    expect(tenantVisual(t, false, 13, 1)).toEqual({ status: 'home', activity: 'sakit' });
  });
  it('deterministik: input sama, hasil sama', () => {
    const t = { ...base(), schedule: 'wfh' as const, sickUntil: null };
    expect(tenantVisual(t, false, 14, 9)).toEqual(tenantVisual(t, false, 14, 9));
  });
});
