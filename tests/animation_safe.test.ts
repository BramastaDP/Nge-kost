import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const walk = (dir: string): string[] => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : [join(dir, f)]));

/**
 * Animasi CSS yang memakai properti `transform` MENIMPA atribut SVG `transform` pada elemen yang sama, sehingga elemen
 * (perahu, label promo, burung, lampion, dst.) meloncat ke titik asal kanvas dan "terbang ke mana-mana".
 * Aturan: elemen ber-atribut transform tidak boleh memakai kelas animasi ber-transform; bungkus dengan <g> terpisah.
 */
describe('animasi SVG aman', () => {
  const css = readFileSync('src/ui/styles.css', 'utf8');
  const animatedTransformKeyframes = new Set<string>();
  for (const m of css.matchAll(/@keyframes\s+([\w-]+)\s*\{/g)) {
    let depth = 1, j = m.index! + m[0].length;
    const start = j;
    while (depth && j < css.length) { depth += (css[j] === '{' ? 1 : 0) - (css[j] === '}' ? 1 : 0); j++; }
    if (/(?<![\w-])transform\s*:/.test(css.slice(start, j))) animatedTransformKeyframes.add(m[1]!);
  }
  const animatedClasses = new Set<string>();
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*animation(?:-name)?\s*:[^{}]*)\}/g)) {
    const names = m[2]!.split('animation')[1]!.match(/[\w-]+/g) ?? [];
    if (names.some((n) => animatedTransformKeyframes.has(n))) for (const sel of m[1]!.split(',')) for (const c of sel.matchAll(/\.([\w-]+)/g)) animatedClasses.add(c[1]!);
  }

  it('ada kelas animasi ber-transform yang dikenali (pemeriksaan ini tidak kosong)', () => {
    expect(animatedClasses.size).toBeGreaterThan(10);
    expect(animatedClasses.has('bob-soft')).toBe(true);
  });

  it('tidak ada elemen yang memakai atribut/gaya transform sekaligus kelas animasi ber-transform', () => {
    const bad: string[] = [];
    for (const f of walk('src/ui').filter((x) => x.endsWith('.tsx'))) {
      const s = readFileSync(f, 'utf8');
      for (const m of s.matchAll(/<(\w+)\b((?:[^>{}]|\{(?:[^{}]|\{[^{}]*\})*\})*)>/g)) {
        const attrs = m[2]!;
        const hasT = /\btransform=/.test(attrs) || /style=\{?[`"'][^`"']*\btransform\s*:/.test(attrs);
        if (!hasT) continue;
        const cn = attrs.match(/class=(?:"([^"]*)"|\{`([^`]*)`\})/);
        const names = cn ? (cn[1] ?? cn[2] ?? '') : '';
        const used = [...animatedClasses].filter((c) => new RegExp(`(?<![\\w-])${c}(?![\\w-])`).test(names));
        if (used.length) bad.push(`${f}:${s.slice(0, m.index).split('\n').length} (${used.join(',')})`);
      }
    }
    expect(bad, bad.join('\n')).toEqual([]);
  });
});
