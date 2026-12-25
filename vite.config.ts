import { defineConfig } from 'vite';

// Relative base so the production build works from any path, including
// a subfolder. Three.js gets its own chunk so game updates stay small.
export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    target: 'es2020',
    sourcemap: false,
    chunkSizeWarningLimit: 700,
    rollupOptions: { output: { manualChunks: { three: ['three'] } } },
  },
});
