import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { id } from '../src/i18n/id';

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : /\.(ts|tsx)$/.test(f) ? [p] : [];
  });
}

const SRC = files('src').filter((f) => !f.startsWith('src/i18n') && !f.includes('/data/events/'));
const CALL = /\bt\(\s*(['`])([^'`$]+)\1\s*,\s*\{([^}]*)\}\s*\)/g;

describe('pemanggilan t() konsisten dengan kamus', () => {
  it('parameter berformat |rp tidak diberi teks yang sudah diformat (menghasilkan "Rp NaN")', () => {
    const bad: string[] = [];
    for (const f of SRC) {
      const s = readFileSync(f, 'utf8');
      for (const m of s.matchAll(CALL)) {
        const txt = (id as Record<string, string>)[m[2]!];
        if (!txt) continue;
        for (const pm of m[3]!.matchAll(/(\w+)\s*:\s*([^,]+?)(?:,|$)/g)) {
          if (new RegExp(`\\{${pm[1]}\\|rp\\}`).test(txt) && /formatRupiah|shortMoney|shortRp|^['"`]/.test(pm[2]!.trim())) bad.push(`${f}: ${m[2]} ${pm[1]}=${pm[2]!.trim()}`);
        }
      }
    }
    expect(bad).toEqual([]);
  });

  it('semua placeholder di kamus terisi oleh pemanggil', () => {
    const bad: string[] = [];
    for (const f of SRC) {
      const s = readFileSync(f, 'utf8');
      for (const m of s.matchAll(/\bt\(\s*(['`])([^'`$]+)\1\s*(?:,\s*\{([^}]*)\})?\s*\)/g)) {
        const txt = (id as Record<string, string>)[m[2]!];
        if (!txt) continue;
        const need = [...txt.matchAll(/\{(\w+)(?:\|\w+)?\}/g)].map((x) => x[1]!);
        const params = m[3] ?? '';
        for (const n of need) if (!new RegExp(`\\b${n}\\b`).test(params)) bad.push(`${f}: ${m[2]} butuh {${n}}`);
      }
    }
    expect(bad).toEqual([]);
  });
});
