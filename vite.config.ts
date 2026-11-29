import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';

export default defineConfig({
  base: './',
  plugins: [preact()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/src/data/events/')) return 'events-data';
          if (id.includes('/node_modules/preact/')) return 'vendor';
        },
      },
    },
  },
  test: { include: ['tests/**/*.test.ts'], testTimeout: 30_000 },
});
