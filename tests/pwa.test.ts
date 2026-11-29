import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(import.meta.dirname, '..');

describe('PWA & kesiapan rilis web', () => {
  it('manifest.webmanifest valid dan seluruh berkas ikon ada di public/', () => {
    const raw = readFileSync(join(ROOT, 'public/manifest.webmanifest'), 'utf8');
    const manifest = JSON.parse(raw) as {
      name: string;
      short_name: string;
      display: string;
      start_url: string;
      icons: { src: string }[];
    };
    expect(manifest.display).toBe('standalone');
    expect(manifest.start_url).toBe('./');
    expect(manifest.icons.length).toBeGreaterThanOrEqual(3);
    for (const ic of manifest.icons) {
      const rel = ic.src.replace(/^\.\//, '');
      expect(existsSync(join(ROOT, 'public', rel)), rel).toBe(true);
    }
    expect(existsSync(join(ROOT, 'public/apple-touch-icon.png'))).toBe(true);
  });

  it('service worker sw.js menangani install, activate, fetch, dan caches', () => {
    const sw = readFileSync(join(ROOT, 'public/sw.js'), 'utf8');
    expect(sw).toContain("addEventListener('install'");
    expect(sw).toContain("addEventListener('activate'");
    expect(sw).toContain("addEventListener('fetch'");
    expect(sw).toContain('caches.open');
  });

  it('index.html menyertakan manifest, theme-color, dan ikon Apple', () => {
    const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
    expect(html).toContain('manifest.webmanifest');
    expect(html).toContain('icon.svg');
    expect(html).toContain('apple-touch-icon.png');
    expect(html).toContain('theme-color');
  });

  it('workflow GitHub Pages menjalankan typecheck, test, build, dan deploy-pages', () => {
    const yml = readFileSync(join(ROOT, '.github/workflows/deploy.yml'), 'utf8');
    expect(yml).toContain('npm run typecheck');
    expect(yml).toContain('npm test');
    expect(yml).toContain('npm run build');
    expect(yml).toContain('deploy-pages');
  });
});
