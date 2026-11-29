import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { MESSAGE_VARIANTS } from '../src/data/messageVariants';
import { OCCUPATIONS, REGIONS } from '../src/data/people';
import { hasKey, t } from '../src/i18n';
import '../src/i18n/format';
import { formatDate } from '../src/i18n/format';

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((f: string) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : /\.(ts|tsx)$/.test(p) ? [p] : [];
  });
}

describe('i18n', () => {
  it('semua kunci statis yang dipakai di kode ada di kamus', () => {
    const missing: string[] = [];
    for (const f of walk('src')) {
      if (f.includes('i18n/id.ts')) continue;
      for (const m of readFileSync(f, 'utf8').matchAll(/\bt\('([a-z_.0-9]+)'/g)) {
        if (!hasKey(m[1]!)) missing.push(`${f}: ${m[1]}`);
      }
    }
    expect(missing).toEqual([]);
  });
  it('semua varian pesan ada', () => {
    for (const [base, n] of Object.entries(MESSAGE_VARIANTS)) {
      for (let i = 1; i <= n; i++) expect(hasKey(`${base}.${i}`), `${base}.${i}`).toBe(true);
    }
  });
  it('kunci dinamis untuk data konten ada', () => {
    for (const r of REGIONS) expect(hasKey(`region.${r.id}`)).toBe(true);
    for (const o of OCCUPATIONS) expect(hasKey(`occupation.${o.id}`)).toBe(true);
    for (const r of REGIONS) for (const [rel] of r.religions) expect(hasKey(`religion.${rel}`)).toBe(true);
    for (const o of OCCUPATIONS) for (const r of o.reasons) expect(hasKey(`msg.notice.${r}`) && hasKey(`reason.${r}`)).toBe(true);
    for (const r of ['tidak_betah', 'diusir', 'kabur']) expect(hasKey(`reason.${r}`)).toBe(true);
  });
  it('kunci dinamis antarmuka ada', () => {
    for (const k of ['misi', 'toko', 'hias', 'juragan', 'menu', 'pesan', 'stok', 'pinjaman', 'investasi']) expect(hasKey(`side.${k}`), k).toBe(true);
    for (const k of ['kos', 'calon', 'penghuni', 'fasilitas', 'keuangan']) expect(hasKey(`nav.${k}`), k).toBe(true);
    for (const k of ['putra', 'putri', 'campur']) expect(hasKey(`roomtype.${k}`), k).toBe(true);
  });
  it('interpolasi dan formatter', () => {
    expect(t('msg.report', { period: '2026-03', net: 1500000, occupancy: 80 })).toContain('Maret 2026');
    expect(t('msg.report', { period: '2026-03', net: 1500000, occupancy: 80 })).toContain('Rp 1.500.000');
    expect(formatDate({ y: 2026, m: 8, d: 17 })).toBe('Senin, 17 Agustus 2026');
    expect(t('kunci.tidak.ada')).toBe('kunci.tidak.ada');
  });
});
