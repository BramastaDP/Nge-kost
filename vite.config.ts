import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { fileURLToPath } from 'node:url';
import { engineHash } from './scripts/engine-hash.mjs';

export default defineConfig({
  base: '/',
  define: { __ENGINE_HASH__: JSON.stringify(engineHash(fileURLToPath(new URL('.', import.meta.url)))) },
  plugins: [preact()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/src/ternak/')) return 'ternak';
          if (id.includes('/src/data/events/')) return 'events-data';
          if (id.includes('/src/ui/world/')) return 'world-map';
          if (id.includes('/src/ui/scene/')) return 'kost-scene';
          if (id.includes('/src/online/') || id.includes('OnlineSheet') || id.includes('LeaderboardTab')) return 'online';
          if (id.includes('/src/ui/sheets/') || id.includes('/src/ui/panels/')) return 'sheets';
          if (id.includes('/node_modules/preact/')) return 'vendor';
        },
      },
    },
  },
  test: { include: ['tests/**/*.test.ts'], testTimeout: 30_000 },
});
