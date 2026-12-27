import { defineConfig, type Plugin } from 'vite';

const PAGES = ['index.html', 'about-game.html'];

/**
 * Search engines want full addresses. SITE_URL, or the address that Cloudflare
 * Pages gives while building, fills them in and adds the sitemap; without either,
 * tags that need an address are left out rather than pointing to a wrong one.
 */
function seo(): Plugin {
  const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
  // Cloudflare gives the address of this one build (abc123.name.pages.dev); the
  // site itself is the part after the first dot.
  const pages = (env.CF_PAGES_URL || '').replace(/^https:\/\/[^./]+\.([^./]+\.pages\.dev)/, 'https://$1');
  const site = (env.SITE_URL || pages).replace(/\/+$/, '');
  return {
    name: 'seo',
    transformIndexHtml: {
      order: 'pre',
      handler: (html) =>
        site
          ? html.replaceAll('%SITE%', site)
          : html.replace(/^.*<(?:link|meta)[^>]*%SITE%.*\n/gm, '').replace(/"(?:url|image)": "%SITE%[^"]*", /g, ''),
    },
    generateBundle() {
      const robots = `User-agent: *\nAllow: /\n${site ? `\nSitemap: ${site}/sitemap.xml\n` : ''}`;
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robots });
      if (!site) return;
      const urls = PAGES.map((p) => `  <url><loc>${site}/${p === 'index.html' ? '' : p.replace('.html', '')}</loc></url>`).join('\n');
      this.emitFile({
        type: 'asset',
        fileName: 'sitemap.xml',
        source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
      });
    },
  };
}

// Relative base so the production build works from any path, including
// a subfolder. Three.js gets its own chunk so game updates stay small.
export default defineConfig({
  base: './',
  plugins: [seo()],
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
    rollupOptions: { input: PAGES, output: { manualChunks: { three: ['three'] } } },
  },
});
