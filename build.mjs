import { build } from 'vite';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import config from './vite.config.js';

await build({ ...config, configFile: false });
async function filesIn(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  return (await Promise.all(entries.map(entry => entry.isDirectory()
    ? filesIn(path.join(directory, entry.name)) : [path.join(directory, entry.name)]))).flat();
}
const files = (await filesIn('dist')).filter(file => path.basename(file) !== 'sw.js' && !file.endsWith('.mp4')).sort();
const assets = files.map(file => path.relative('dist', file).split(path.sep).join('/'));
const digest = createHash('sha256');
for (const file of files) digest.update(file).update(await readFile(file));
const version = digest.digest('hex').slice(0, 16);
const serviceWorker = `/* Generated Tempo offline application shell. */
const CACHE = 'tempo-pwa-${version}';
const SCOPE = new URL(self.registration.scope);
const INDEX = new URL('index.html', SCOPE).pathname;
const ASSETS = ${JSON.stringify(assets)}.map(a => new URL(a, SCOPE).pathname);
const ASSET_PATHS = new Set(ASSETS);
async function isAppShell(response) {
  return response && response.ok && !response.redirected &&
    (response.headers.get('content-type') || '').includes('text/html') &&
    (await response.clone().text()).includes('name="tempo-app-shell"');
}
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(ASSETS.map(url => new Request(url, {cache: 'reload'})));
    if (!await isAppShell(await cache.match(INDEX))) {
      await caches.delete(CACHE);
      throw new Error('Tempo application shell was not available.');
    }
    // Failed installation preserves the working version; never force a new one
    // into an open workout. An explicit UI action may request skipWaiting.
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = (await caches.keys()).filter(key => key.startsWith('tempo-pwa-'));
    const previous = keys.filter(key => key !== CACHE).at(-1);
    await Promise.all(keys.filter(key => key !== CACHE && key !== previous).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('message', event => {
  if (event.data?.type === 'TEMPO_SKIP_WAITING') self.skipWaiting();
  if (event.data?.type === 'TEMPO_CACHE_STATUS') {
    event.waitUntil((async () => {
      const cache = await caches.open(CACHE);
      const found = await Promise.all(ASSETS.map(url => cache.match(url)));
      const complete = found.every(Boolean) && await isAppShell(await cache.match(INDEX));
      event.ports[0]?.postMessage({type: 'TEMPO_CACHE_STATUS', offlineReady: complete, version: CACHE});
    })());
  }
});
async function navigation(request) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);
  try {
    // Do not cache sign-in or redirected pages. The precached shell remains
    // immutable so its hashed modules always match its HTML.
    return await fetch(request, {signal: controller.signal});
  } catch (error) {
    return await (await caches.open(CACHE)).match(INDEX) ||
      new Response('Tempo ilk kez açılırken internet gerekiyor.', {
        status: 503, headers: {'Content-Type': 'text/plain; charset=utf-8'}
      });
  } finally { clearTimeout(timeout); }
}
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (event.request.mode === 'navigate' && url.pathname === SCOPE.pathname) {
    event.respondWith(navigation(event.request)); return;
  }
  if (!ASSET_PATHS.has(url.pathname)) return;
  event.respondWith((async () => {
    const cached = await (await caches.open(CACHE)).match(url.pathname);
    return cached || await caches.match(event.request) || fetch(event.request);
  })());
});
`;
await writeFile('dist/sw.js', serviceWorker, 'utf8');
console.log(`Offline PWA cache generated (${assets.length} assets, ${version}).`);
