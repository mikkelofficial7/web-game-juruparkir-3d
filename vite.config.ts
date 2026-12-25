import { defineConfig } from 'vite';

// Relative base so the production build works from any path, including
// a subfolder. Three.js gets its own chunk so game updates stay small.
export default defineConfig({
  base: './',
  // Not Vite's default 5173, which other projects tend to occupy. If this port
  // is taken too, Vite picks the next one and still opens the right address.
  server: { port: 5180, open: true },
  preview: { port: 5181, open: true },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    target: 'es2020',
    sourcemap: false,
    chunkSizeWarningLimit: 700,
    rollupOptions: { output: { manualChunks: { three: ['three'] } } },
  },
});
