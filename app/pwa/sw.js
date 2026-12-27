/**
 * Sixth World Nexus — Offline-First Service Worker (Post-1.0 Fas 1, 1.6)
 *
 * Cachningsstrategi:
 *  - Versionsstämplad cache-nyckel (swn-offline-v<version>) stämplas av scripts/publish_release.js.
 *  - Precachear startfil, index.html, manifest.json och PWA-ikoner vid install.
 *  - Rensar äldre swn-offline-* cacher automatiskt vid activate.
 *  - Cache-first med bakgrundsuppdatering för same-origin GET-förfrågningar.
 *  - Ignorerar strikt icke-GET och cross-origin-anrop (noll externa beroenden).
 */
"use strict";

const RAW_CACHE_VERSION = "__SWN_CACHE_VERSION__";
const CACHE_NAME = RAW_CACHE_VERSION.indexOf("__SWN_CACHE") === 0
  ? "swn-offline-v1.0.0"
  : RAW_CACHE_VERSION;

const CACHE_PREFIX = "swn-offline-";

const PRECACHE_URLS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key.indexOf(CACHE_PREFIX) === 0 && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event && event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", (event) => {
  const req = event && event.request;
  if (!req || req.method !== "GET") return;

  let reqUrl;
  try {
    reqUrl = new URL(req.url);
  } catch (_) {
    return;
  }

  // Tillåt endast same-origin (aldrig externa resurser)
  if (reqUrl.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(req).then((cached) => {
      const networkFetch = fetch(req)
        .then((response) => {
          if (response && response.ok && (response.type === "basic" || !response.type)) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return response;
        })
        .catch(() => {
          if (cached) return cached;
          if (req.mode === "navigate") {
            return caches.match("./index.html");
          }
          return undefined;
        });

      return cached || networkFetch;
    })
  );
});
