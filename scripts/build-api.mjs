// Membundel validator anti-cheat (beserta mesin simulasi) menjadi satu file ESM
// mandiri untuk Vercel Functions. Node ESM di Vercel tidak bisa me-resolve impor
// relatif tanpa ekstensi di src/, jadi fungsi API mengimpor hasil bundel ini.
import { build } from 'rolldown';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { engineHash } from './engine-hash.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ENGINE_HASH = engineHash(root);

await build({
  input: path.join(root, 'src/online/validator.ts'),
  platform: 'node',
  transform: { define: { __ENGINE_HASH__: JSON.stringify(ENGINE_HASH) } },
  logLevel: 'warn',
  output: {
    file: path.join(root, 'api/_lib/validator.js'),
    format: 'esm',
    banner: '// AUTO-GENERATED oleh scripts/build-api.mjs — jangan diedit manual.',
  },
});

await build({
  input: path.join(root, 'src/warnet/engine/replay.ts'),
  platform: 'node',
  logLevel: 'warn',
  output: {
    file: path.join(root, 'api/_lib/warnetReplay.js'),
    format: 'esm',
    banner: '// AUTO-GENERATED oleh scripts/build-api.mjs — jangan diedit manual.',
  },
});

await build({
  input: path.join(root, 'src/online/leaderboardPage.ts'),
  platform: 'node',
  logLevel: 'warn',
  output: {
    file: path.join(root, 'api/_lib/leaderboardPage.js'),
    format: 'esm',
    banner: '// AUTO-GENERATED oleh scripts/build-api.mjs — jangan diedit manual.',
  },
});

console.log('✓ api/_lib/validator.js, warnetReplay.js, leaderboardPage.js dibundel');
