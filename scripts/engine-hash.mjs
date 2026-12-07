// Sidik jari kode simulasi: berubah setiap kali mesin game (engine, systems, data) berubah.
// Dipakai agar rekaman replay lama (dibuat dengan mesin berbeda) tidak dibandingkan dengan simulasi server yang baru.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const DIRS = ['src/engine', 'src/systems', 'src/data'];
const FILES = ['src/online/grants.ts'];

function walk(dir) {
  return readdirSync(dir).sort().flatMap((f) => {
    const p = path.join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : /\.tsx?$/.test(f) ? [p] : [];
  });
}

export function engineHash(root) {
  const h = createHash('sha1');
  for (const rel of [...DIRS.flatMap((d) => walk(path.join(root, d))), ...FILES.map((f) => path.join(root, f))].sort()) {
    h.update(path.relative(root, rel).replace(/\\/g, '/')).update('\0').update(readFileSync(rel)).update('\0');
  }
  return h.digest('hex').slice(0, 12);
}
