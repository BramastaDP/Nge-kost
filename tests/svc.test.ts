import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import svc from '../api/svc';

const call = (query: Record<string, string>): Promise<{ status: number; body: any }> => new Promise((resolve) => {
  let status = 200;
  const res = { status(c: number) { status = c; return res; }, json(b: unknown) { resolve({ status, body: b }); } };
  void svc({ query, method: 'GET', headers: {} } as never, res as never);
});

const functionFiles = (dir: string): string[] => readdirSync(dir).flatMap((f) => {
  if (f.startsWith('_')) return [];
  const p = join(dir, f);
  return statSync(p).isDirectory() ? functionFiles(p) : /\.ts$/.test(f) && !f.endsWith('.d.ts') ? [p] : [];
});

describe('dispatcher fungsi (batas 12 fungsi paket Hobby)', () => {
  it('jumlah fungsi serverless tetap jauh di bawah 12', () => {
    const n = functionFiles('api').length;
    expect(n, functionFiles('api').join(', ')).toBeLessThanOrEqual(10);
  });

  it('fn tidak dikenal atau nama bawaan objek (mis. constructor) dijawab 404', async () => {
    expect((await call({})).status).toBe(404);
    expect((await call({ fn: 'nope' })).status).toBe(404);
    expect((await call({ fn: 'constructor' })).status).toBe(404);
    expect((await call({ fn: '__proto__' })).status).toBe(404);
  });

  it('endpoint lama dipetakan ke dispatcher lewat vercel.json dan semuanya punya handler', async () => {
    const cfg = JSON.parse(readFileSync('vercel.json', 'utf8')) as { rewrites: { source: string; destination: string }[]; crons: { path: string }[] };
    const mapped = cfg.rewrites.filter((r) => r.destination.startsWith('/api/svc?fn='));
    expect(mapped.length).toBe(11);
    for (const r of mapped) {
      const fn = r.destination.split('fn=')[1]!;
      const res = await call({ fn });
      // handler asli menjawab (mis. 405/401/503), bukan 404 "Endpoint tidak dikenal"
      expect(res.body?.error, fn).not.toBe('Endpoint tidak dikenal.');
    }
    expect(cfg.crons[0]!.path).toBe('/api/svc?fn=push-send');
  });
});
