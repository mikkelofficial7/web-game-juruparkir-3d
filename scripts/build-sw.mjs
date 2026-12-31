// Runs after `vite build`: writes dist/sw.js from src/app/sw.js with the list of
// files the game consists of, each with a hash of its content.

import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const DIST = 'dist';
/** Not part of the game itself: hosting files, other pages, pictures for search and sharing. */
const SKIP = new Set(['404.html', 'about-game.html', 'robots.txt', 'sitemap.xml', 'sw.js']);
/** Fetched when used (or all together by an installed game), not before the first visit is over. */
const LATER = /^(avatars|cast|gear|voice|icons)\/|^(citymap\.webp|streets\.json|highways\.json|greens\.json)$/;

const files = {};
(function walk(dir) {
  for (const e of readdirSync(join(DIST, dir), { withFileTypes: true })) {
    const path = dir + e.name;
    // The cities' maps keep themselves, one city at a time (src/geo/CityPack.ts).
    if (/^[._]/.test(e.name) || SKIP.has(path) || path === 'city') continue;
    if (e.isDirectory()) walk(path + '/');
    else files[path === 'index.html' ? '' : path] = createHash('sha256').update(readFileSync(join(DIST, path))).digest('hex').slice(0, 12);
  }
})('');

const entry = readFileSync(join(DIST, 'index.html'), 'utf8').match(/<script type="module"[^>]*src="\.\/(assets\/[^"]+\.js)"/)?.[1];
if (!entry || !(entry in files)) throw new Error('build-sw: no start script in dist/index.html');
const shell = Object.keys(files).filter((f) => !LATER.test(f));

const fill = { __FILES__: files, __SHELL__: shell, __ENTRY__: entry };
const sw = readFileSync('src/app/sw.js', 'utf8').replace(/__(FILES|SHELL|ENTRY)__/g, (k) => JSON.stringify(fill[k]));
writeFileSync(join(DIST, 'sw.js'), sw);
console.log(`dist/sw.js: ${Object.keys(files).length} files, ${shell.length} to open the game`);
