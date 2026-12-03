import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { queryLeaderboardPage } from '../src/online/leaderboardPage';

const cfg = JSON.parse(readFileSync('vercel.json', 'utf8')) as { headers: { source: string; headers: { key: string; value: string }[] }[] };
const headersFor = (path: string): Map<string, string> => {
  const m = new Map<string, string>();
  for (const h of cfg.headers) if (new RegExp(`^${h.source}$`).test(path)) for (const x of h.headers) m.set(x.key, x.value);
  return m;
};

describe('keamanan', () => {
  it('semua halaman mendapat header keamanan dasar dan CSP yang ketat', () => {
    for (const path of ['/', '/kost', '/warnet', '/privasi.html']) {
      const h = headersFor(path);
      expect(h.get('X-Frame-Options'), path).toBe('DENY');
      expect(h.get('X-Content-Type-Options')).toBe('nosniff');
      expect(h.get('Strict-Transport-Security')).toContain('max-age=');
      const csp = h.get('Content-Security-Policy')!;
      expect(csp).toContain("frame-ancestors 'none'");
      expect(csp).toContain("object-src 'none'");
      expect(csp, 'game tidak boleh mengizinkan skrip inline').toMatch(/script-src 'self';/);
    }
  });

  it('halaman admin punya CSP sendiri (skrip inline diizinkan, tanpa sambungan ke luar domain)', () => {
    const h = headersFor('/admin/');
    const csp = h.get('Content-Security-Policy')!;
    expect(csp).toContain("script-src 'self' 'unsafe-inline'");
    expect(csp).toContain("connect-src 'self';");
    expect(h.get('X-Frame-Options')).toBe('DENY');
  });

  it('peringkat: filter "hanya terverifikasi" menambahkan verified=eq.true ke query', async () => {
    const urls: string[] = [];
    const f = vi.fn(async (u: string) => { urls.push(String(u)); return new Response('[]', { status: 200, headers: { 'content-range': '*/0' } }); }) as unknown as typeof fetch;
    await queryLeaderboardPage(f, 'https://x.supabase.co', {}, { category: 'net_worth', verifiedOnly: true });
    expect(urls[0]).toContain('verified=eq.true');
    urls.length = 0;
    await queryLeaderboardPage(f, 'https://x.supabase.co', {}, { category: 'net_worth' });
    expect(urls[0]).not.toContain('verified=');
  });
});
