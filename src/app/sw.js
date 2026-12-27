// Service worker: keeps the game on the phone, so it opens at once and plays
// without a connection. scripts/build-sw.mjs fills in the lists after a build.
//
// Every file is stored under its path plus a hash of its content. A new version
// of the game therefore downloads only what changed, and never mixes versions.

/** Path -> content hash of everything the game may load. '' is the page itself. */
const FILES = __FILES__;
/** What the game needs to open; the rest (streets, people) comes when used, or all at once when installed. */
const SHELL = __SHELL__;
/** The script the page of this version starts. */
const ENTRY = __ENTRY__;

const CACHE = 'parkir-app-v1';
const ROOT = new URL('./', self.location.href);
const keyOf = (path) => `${ROOT.href}${path}?r=${FILES[path]}`;
/** Downloads under way, so the same file is never fetched twice at once. */
const busy = new Map();

async function download(path) {
  const res = await fetch(ROOT.href + path, { cache: 'no-cache' });
  if (!res.ok || res.redirected) throw new Error(`${path}: ${res.status}`);
  // Just after a release a server may still hand out the previous page.
  if (path === '' && !(await res.clone().text()).includes(ENTRY)) throw new Error('page of another version');
  const cache = await caches.open(CACHE);
  await cache.put(keyOf(path), res.clone()).catch(() => {}); // storage full: still usable this time
  return res;
}

async function get(path) {
  const key = keyOf(path);
  const hit = await (await caches.open(CACHE)).match(key);
  if (hit) return hit;
  if (!busy.has(key)) busy.set(key, download(path).finally(() => busy.delete(key)));
  return (await busy.get(key)).clone();
}

/** Fetch every file not stored yet, one by one; returns how many there were. */
async function getAll() {
  const cache = await caches.open(CACHE);
  let n = 0;
  for (const path of Object.keys(FILES)) {
    if (await cache.match(keyOf(path))) continue;
    await get(path);
    n++;
  }
  return n;
}

self.addEventListener('install', (e) => e.waitUntil(Promise.all(SHELL.map(get))));

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const current = new Set(Object.keys(FILES).map(keyOf));
    for (const req of await cache.keys()) if (!current.has(req.url)) await cache.delete(req);
    await self.clients.claim();
  })());
});

self.addEventListener('message', (e) => {
  if (e.data === 'update') self.skipWaiting();
  if (e.data === 'store-all') e.waitUntil(getAll().then((n) => n && e.source?.postMessage('stored'), () => {}));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== ROOT.origin || !url.pathname.startsWith(ROOT.pathname)) return;
  const path = url.pathname.slice(ROOT.pathname.length);
  if (req.mode === 'navigate') {
    const game = path === '' || path === 'index.html';
    e.respondWith(game ? get('').catch(() => fetch(req)) : fetch(req).catch(() => get('')));
  } else if (Object.hasOwn(FILES, path)) {
    e.respondWith(get(path).catch(() => fetch(req)));
  }
});
