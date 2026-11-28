import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  base: './',
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    watch: { ignored: ['**/.worktrees/**'] },
  },
  optimizeDeps: { entries: ['lab/index.html'] },
  build: {
    // Phaser is a deliberately isolated engine chunk, cached independently of game code.
    chunkSizeWarningLimit: 1600,
    rollupOptions: {
      input: {
        game: fileURLToPath(new URL('./index.html', import.meta.url)),
        lab: fileURLToPath(new URL('./lab/index.html', import.meta.url)),
        prototype: fileURLToPath(new URL('./prototype/index.html', import.meta.url)),
      },
      output: {
        manualChunks: { phaser: ['phaser'] },
      },
    },
  },
});
