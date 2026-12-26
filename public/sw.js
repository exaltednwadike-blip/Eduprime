// EduPrime service worker: offline support.
// - App pages: network first, fall back to the cached copy, then /offline.
// - Next.js static assets and images: cache first.
// - Study content from Supabase (subjects, categories, topics, questions, flashcards, study notes):
//   network first, fall back to the last copy, so topics you've opened work offline.
const VERSION = "eduprime-v4";
const PAGES = `${VERSION}-pages`;
const ASSETS = `${VERSION}-assets`;
const CONTENT = `${VERSION}-content`;
const PRECACHE = ["/offline", "/logo.png", "/logo-512.png", "/manifest.json"];
const CONTENT_TABLES = /\/rest\/v1\/(subjects|categories|topics|questions|flashcards|study_notes)(\?|$)/;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(PAGES).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function networkFirst(request, cacheName, fallbackUrl) {
  const cache = await caches.open(cacheName);
  try {
    const response = await fetch(request);
    if (response.ok) cache.put(request, response.clone());
    return response;
  } catch (err) {
    const cached = await cache.match(request);
    if (cached) return cached;
    if (fallbackUrl) {
      const fallback = await caches.match(fallbackUrl);
      if (fallback) return fallback;
    }
    throw err;
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(ASSETS);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone());
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);

  if (url.origin === self.location.origin) {
    if (url.pathname.startsWith("/auth/")) return;
    if (request.mode === "navigate") {
      event.respondWith(networkFirst(request, PAGES, "/offline"));
      return;
    }
    if (url.pathname.startsWith("/_next/static/") || /\.(png|svg|jpg|jpeg|webp|ico|woff2?)$/.test(url.pathname)) {
      event.respondWith(cacheFirst(request));
    }
    return;
  }

  if (url.hostname.endsWith(".supabase.co") && CONTENT_TABLES.test(url.pathname + url.search)) {
    event.respondWith(networkFirst(request, CONTENT));
  }
});

self.addEventListener("message", (event) => {
  // Clear cached study content on sign-out.
  if (event.data === "eduprime:clear-content") caches.delete(CONTENT);
});
