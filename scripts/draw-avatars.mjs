// Draws public/avatars/<outfit id>.webp, the pictures in the popup "Pilih persona":
// `npm run avatars`, after adding or changing an outfit; `npm run avatars hair` (or shoes, outfits) for only those. Opens avatars.html in Chrome
// without a window. Chrome elsewhere: CHROME=/path/to/chrome npm run avatars

import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'vite';

const OUT = 'public/avatars';
const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
mkdirSync(OUT, { recursive: true });

let finish;
const finished = new Promise((ok, fail) => {
  finish = ok;
  setTimeout(() => fail(new Error('the page did not finish within 90 s')), 90_000).unref();
});
const server = await createServer({
  cacheDir: 'node_modules/.vite-avatars', // not that of a running `npm run dev`
  server: { port: 5190, open: false, watch: null },
  plugins: [{
    name: 'save-avatar',
    configureServer: (s) => void s.middlewares.use('/save-avatar/', (req, res) => {
      const id = req.url.slice(1);
      const parts = [];
      req.on('data', (d) => parts.push(d));
      req.on('end', () => {
        res.end();
        if (id === 'done') return finish();
        if (!/^[a-z-]+$/.test(id)) return;
        const picture = Buffer.concat(parts);
        writeFileSync(join(OUT, `${id}.webp`), picture);
        console.log(`${id}.webp  ${Math.round(picture.length / 1024)} KB`);
      });
    }),
  }],
});
await server.listen();
const profile = mkdtempSync(join(tmpdir(), 'avatars-'));
const browser = spawn(chrome, ['--headless=new', '--no-first-run', `--user-data-dir=${profile}`, `${server.resolvedUrls.local[0]}avatars.html${process.argv[2] ? `?only=${process.argv[2]}` : ''}`], { stdio: 'ignore' });
const closed = new Promise((ok) => browser.on('exit', ok));
browser.on('error', (e) => {
  console.error(`Chrome did not start: ${e.message}`);
  process.exit(1);
});
try {
  await finished;
} finally {
  browser.kill();
  await closed;
  rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  await server.close();
}
