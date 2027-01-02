// Serves the copy of one game that the loader keeps (shared/ui/splash/boot.js). It downloads nothing and decides nothing.
// The site build puts it in each game's folder, so it only ever sees that game.
const scope = new URL(self.registration.scope);
const PREFIX = `prjx:${scope.pathname}:`;
/** Always asked of the network. */
const NEVER = new Set(['version.json', 'sw.js']);
/** A story's pages and a game's 3D models: the loader leaves them, so each is kept here the first time it is asked for, and then reads offline. */
const LAZY = /^(assets\/reward-page-|content\/models\/)/;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  const path = url.pathname.slice(scope.pathname.length) || 'index.html';
  // With ?v= it is the loader downloading a new version.
  if (NEVER.has(path) || url.searchParams.has('v')) return;
  event.respondWith(serve(request, path));
});

async function serve(request, path) {
  try {
    const pointer = await caches.match(new URL('__prjx_current', scope).href, { cacheName: `${PREFIX}current` });
    if (pointer) {
      const { version, previous } = await pointer.json();
      const key = new URL(path.split('/').map((part) => encodeURIComponent(decodeURIComponent(part))).join('/'), scope).href;
      let hit = await caches.match(key, { cacheName: `${PREFIX}${version}` });
      // A part that only the version before had, asked for by a tab still open on it.
      if (!hit && previous) hit = await caches.match(key, { cacheName: `${PREFIX}${previous}` });
      if (!hit && LAZY.test(path)) {
        // The whole file, whatever part was asked for, so that any part can be answered from the copy.
        const whole = await fetch(key);
        if (whole.ok) {
          await (await caches.open(`${PREFIX}${version}`)).put(key, whole.clone()).catch(() => {});
          hit = whole;
        }
      }
      if (hit) return request.headers.has('range') ? await slice(hit, request.headers.get('range')) : hit;
    }
  } catch {
    // Fall through to the network.
  }
  return fetch(request);
}

/** Part of a kept file, for a sound that the browser reads in pieces. */
async function slice(hit, range) {
  const body = await hit.arrayBuffer();
  const match = /^bytes=(\d*)-(\d*)$/.exec(range);
  if (!match || (!match[1] && !match[2])) return new Response(body, { headers: hit.headers });
  const from = match[1] ? Number(match[1]) : Math.max(0, body.byteLength - Number(match[2]));
  const to = match[1] && match[2] ? Math.min(Number(match[2]), body.byteLength - 1) : body.byteLength - 1;
  const headers = new Headers(hit.headers);
  headers.set('Content-Range', `bytes ${from}-${to}/${body.byteLength}`);
  headers.set('Content-Length', String(to - from + 1));
  return new Response(body.slice(from, to + 1), { status: 206, headers });
}
