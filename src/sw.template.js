/* Tempo offline worker. build.mjs fills in the version and the file list. */
const VERSION = '__VERSION__';
const ASSETS = /*__ASSETS__*/{};
const PREFIX = 'tempo-pwa-', CACHE = PREFIX + VERSION, MARK = 'x-tempo-hash';
const SCOPE = new URL(self.registration.scope);
const address = file => new URL(file, SCOPE).href;
const INDEX = address('index.html');
const KNOWN = new Set(Object.keys(ASSETS).map(address));

async function isShell(response) {
  return !!response && response.ok && !response.redirected && (await response.clone().text()).includes('name="tempo-app-shell"');
}
/** Files that did not change are copied from the previous version, so an update downloads only what is new. */
async function fill() {
  const cache = await caches.open(CACHE);
  const older = await Promise.all((await caches.keys()).filter(key => key.startsWith(PREFIX) && key !== CACHE).map(key => caches.open(key)));
  const queue = Object.entries(ASSETS);
  async function next() {
    for (let job = queue.shift(); job; job = queue.shift()) {
      const [file, hash] = job, url = address(file);
      if ((await cache.match(url))?.headers.get(MARK) === hash) continue;
      let copy = null;
      for (const old of older) { const hit = await old.match(url); if (hit?.headers.get(MARK) === hash) { copy = hit; break; } }
      if (!copy) {
        const response = await fetch(new Request(url, { cache: 'reload' }));
        if (!response.ok || response.redirected) throw new Error('Tempo file missing: ' + file);
        const headers = new Headers(response.headers);
        for (const name of ['content-encoding', 'content-length', 'vary']) headers.delete(name);
        headers.set(MARK, hash);
        copy = new Response(await response.blob(), { headers });
      }
      await cache.put(url, copy);
    }
  }
  await Promise.all(Array.from({ length: 6 }, next));
  if (!await isShell(await cache.match(INDEX))) throw new Error('Tempo page missing.');
}
self.addEventListener('install', event => {
  // A failed install leaves the working version in place; the partly filled cache is reused by the next try.
  event.waitUntil(fill());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = (await caches.keys()).filter(key => key.startsWith(PREFIX) && key !== CACHE);
    await Promise.all(keys.map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('message', event => {
  if (event.data?.type === 'TEMPO_SKIP_WAITING') self.skipWaiting();
  if (event.data?.type === 'TEMPO_CACHE_STATUS') {
    event.waitUntil((async () => {
      const cache = await caches.open(CACHE), have = new Set((await cache.keys()).map(request => request.url));
      event.ports[0]?.postMessage({ type: 'TEMPO_CACHE_STATUS', offlineReady: [...KNOWN].every(url => have.has(url)), version: VERSION });
    })());
  }
});
/** The newest page when the network answers quickly, otherwise the saved one: a weak signal in the gym must not block the start. */
async function page(request) {
  const saved = async () => (await caches.open(CACHE)).match(INDEX);
  if (self.navigator.onLine === false || new URL(request.url).searchParams.has('saved')) { const response = await saved(); if (response) return response; }
  const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 2500);
  try {
    const response = await fetch(request.url, { signal: controller.signal, cache: 'no-cache', credentials: 'same-origin' });
    if (response.ok && !response.redirected) return response;
    return await saved() || fetch(request);
  } catch {
    return await saved() || new Response('Tempo ilk kez açılırken internet gerekiyor.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  } finally { clearTimeout(timer); }
}
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (event.request.mode === 'navigate' && (url.pathname === SCOPE.pathname || url.pathname === new URL(INDEX).pathname)) { event.respondWith(page(event.request)); return; }
  const key = url.origin + url.pathname;
  if (!KNOWN.has(key)) return;
  event.respondWith((async () => await (await caches.open(CACHE)).match(key) || fetch(event.request))());
});
