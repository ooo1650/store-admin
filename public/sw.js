/* Premium Shoe Studio service worker: makes the admin installable and quick to open on staff phones.
 *
 * Caches ONLY the app itself (its HTML shell, hashed /assets/ files, icons) and small /media/ thumbnails.
 * It NEVER caches /api/: stock, orders and sales must always come live from the server, so two offline phones
 * can never sell the same last pair. Offline, the app opens and its screens show "couldn't load" errors.
 */
const VERSION = "ps-studio-v1";
const SHELL = "/index.html";

/** What to do with a request: "api" (network only), "shell", "asset", "thumb", or "pass" (leave it alone). */
function routeFor(url, request, origin) {
  if (request.method !== "GET" || url.origin !== origin) return "pass";
  if (url.pathname.startsWith("/api/")) return "api";
  if (request.mode === "navigate") return "shell";
  if (url.pathname.startsWith("/assets/") || /^\/(icon-|apple-touch-icon|favicon)/.test(url.pathname)) return "asset";
  if (url.pathname.startsWith("/media/") && url.pathname.endsWith("_400.webp")) return "thumb";
  return "pass";
}

async function networkFirstShell(request) {
  const cache = await caches.open(VERSION);
  try {
    const res = await fetch(request);
    if (res.ok) cache.put(SHELL, res.clone());
    return res;
  } catch {
    return (await cache.match(SHELL)) || Response.error();
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(VERSION);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) cache.put(request, res.clone());
  return res;
}

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});
self.addEventListener("fetch", (event) => {
  const route = routeFor(new URL(event.request.url), event.request, self.location.origin);
  if (route === "shell") event.respondWith(networkFirstShell(event.request));
  else if (route === "asset" || route === "thumb") event.respondWith(cacheFirst(event.request));
  // "api" and "pass": not handled, so the browser goes to the network as usual.
});

self.routeFor = routeFor; // for src/lib/sw.test.ts
