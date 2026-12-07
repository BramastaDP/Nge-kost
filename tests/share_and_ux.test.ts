import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildShareCardData, buildVisitShareUrl } from '../src/ui/shareCard';
import { parseVisitParam } from '../src/ui/VisitDeepLink';
import { extractBundleTag } from '../src/ui/UpdateBanner';
import { game } from './helpers';

const ROOT = join(import.meta.dirname, '..');

describe('Pamer Kost, Deep-Link Kunjungan, OG Banner & Update Notifier', () => {
  it('buildShareCardData & buildVisitShareUrl menghasilkan ringkasan & tautan yang valid', () => {
    const g = game();
    g.decor.supporterBadge = true;
    g.decor.goldenFrame = true;
    g.diamonds = 12.5;
    const d = buildShareCardData(g, 'bramasta');
    expect(d.kostName).toBe('Kost Tes');
    expect(d.isSultan).toBe(true);
    expect(d.goldenFrame).toBe(true);
    expect(d.diamonds).toBe(12.5);
    expect(buildVisitShareUrl('bramasta')).toBe('https://nge-kost.vercel.app/?visit=bramasta');
    expect(buildVisitShareUrl()).toBe('https://nge-kost.vercel.app/');
  });

  it('parseVisitParam menyaring username sah dan menolak input berbahaya', () => {
    expect(parseVisitParam('?visit=Bramasta_01')).toBe('Bramasta_01');
    expect(parseVisitParam('?visit=@juragan.id')).toBe('juragan.id');
    expect(parseVisitParam('?visit=a')).toBeNull();
    expect(parseVisitParam('?visit=<script>alert(1)</script>')).toBeNull();
    expect(parseVisitParam('')).toBeNull();
  });

  it('extractBundleTag mendeteksi nama bundel entry Vite produksi', () => {
    expect(extractBundleTag('<script type="module" src="/assets/index-AbC12_xy.js"></script>')).toBe('assets/index-AbC12_xy.js');
    expect(extractBundleTag('<script type="module" src="/src/main.tsx"></script>')).toBeNull();
  });

  it('OG banner og-card.jpg tersedia, meta share lengkap, dan font warnet hanya subset Latin', () => {
    expect(existsSync(join(ROOT, 'public/og-card.jpg'))).toBe(true);
    const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
    expect(html).toContain('property="og:image"');
    expect(html).toContain('og-card.jpg');
    expect(html).toContain('name="twitter:card"');

    const wFonts = readFileSync(join(ROOT, 'src/warnet/fonts.css'), 'utf8');
    expect(wFonts).toContain('fredoka-latin-wght-normal.woff2');
    expect(wFonts).toContain('plus-jakarta-sans-latin-wght-normal.woff2');
    expect(wFonts).toContain('jetbrains-mono-latin-wght-normal.woff2');
    const wFontsBody = wFonts.replace(/\/\*[\s\S]*?\*\//g, '');
    expect(wFontsBody).not.toMatch(/hebrew|cyrillic|greek|vietnamese/i);
  });
});
