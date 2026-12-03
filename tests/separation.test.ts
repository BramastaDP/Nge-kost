import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { authHashTarget, gameFromPath } from '../src/route';

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : [join(dir, f)]));

describe('pemisahan game', () => {
  it('Nge-Warnet hanya mengimpor dari src/warnet (atau src/shared), tidak dari kode Nge-Kost', () => {
    for (const f of walk('src/warnet').filter((x) => /\.tsx?$/.test(x))) {
      const src = readFileSync(f, 'utf8');
      for (const m of src.matchAll(/from\s+['"](\.[^'"]*)['"]/g)) {
        const target = join(dirname(f), m[1]!).replace(/\\/g, '/');
        expect(target.startsWith('src/warnet') || target.startsWith('src/shared'), `${f} -> ${m[1]}`).toBe(true);
      }
    }
  });

  it('Nge-Kost tidak mengimpor kode Nge-Warnet', () => {
    for (const dir of ['src/ui', 'src/systems', 'src/engine', 'src/data', 'src/kost']) {
      for (const f of walk(dir).filter((x) => /\.tsx?$/.test(x))) {
        expect(readFileSync(f, 'utf8'), f).not.toMatch(/from\s+['"](\.\.\/)+warnet(\/|['"])/);
      }
    }
  });

  it('alamat dipetakan langsung ke Nge-Kost di root (tanpa halaman pilih game)', () => {
    expect(gameFromPath('/')).toBe('kost');
    expect(gameFromPath('/kost')).toBe('kost');
    expect(gameFromPath('/kost/')).toBe('kost');
    expect(gameFromPath('/warnet')).toBe('warnet');
    expect(gameFromPath('/WARNET/x')).toBe('warnet');
    expect(gameFromPath('/apa-saja')).toBe('kost');
    expect(gameFromPath('/', '?mulai=1')).toBe('kost');
  });

  it('hasil login di root langsung diproses oleh Nge-Kost tanpa redirect tambahan', () => {
    expect(authHashTarget('/', '#access_token=abc&type=recovery')).toBeNull();
    expect(authHashTarget('/kost', '#access_token=abc')).toBeNull();
    expect(authHashTarget('/', '')).toBeNull();
  });

  it('main.tsx memuat tiap game lewat import() terpisah (bukan ternary) agar CSS-nya ikut termuat', () => {
    const src = readFileSync('src/main.tsx', 'utf8');
    expect(src).not.toMatch(/\?\s*\(\)\s*=>\s*import\(/);
    for (const mod of ['./kost/entry', './warnet']) expect(src).toContain(`import('${mod}')`);
    expect(src).not.toContain('./hub');
  });
});
