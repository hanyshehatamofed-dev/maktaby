/* MAKTABY shell-only service worker. Generated build ID + hashed assets.
 * Never cache Supabase/API/auth responses or financial writes.
 */
'use strict';
const CACHE_PREFIX = 'maktaby-shell-';
const BUILD_ID = '__MAKTABY_BUILD_ID__';
const CACHE_NAME = CACHE_PREFIX + BUILD_ID;
const CORE_ASSETS = __MAKTABY_PRECACHE__;
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    // Drop empty leftovers from earlier builds first so a failed install never
    // accumulates blank maktaby-shell-* caches.
    const existing = await caches.keys();
    await Promise.all(existing.filter(async k => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME).map(async k => {
      const c = await caches.open(k);
      const entries = await c.keys();
      if (!entries.length) await caches.delete(k);
    }));
    const cache = await caches.open(CACHE_NAME);
    try {
      await cache.addAll(CORE_ASSETS);
    } catch (error) {
      // One unreachable asset must not abort the whole install: cache what we can,
      // keep the shell usable, and only fail when nothing at all was cached.
      const results = await Promise.all(CORE_ASSETS.map(async url => {
        try { await cache.add(url); return true; } catch (_) { return false; }
      }));
      const cached = results.filter(Boolean).length;
      if (!cached) {
        await caches.delete(CACHE_NAME);
        throw error;
      }
      console.warn('MAKTABY precache partial: ' + cached + '/' + CORE_ASSETS.length);
    }
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/ocr/')) return;
  if (url.pathname.startsWith('/rest/') || url.pathname.startsWith('/auth/') || url.pathname.startsWith('/storage/') || url.pathname.startsWith('/functions/')) return;
  if (request.mode === 'navigate' || url.pathname === '/' || url.pathname === '/index.html') {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(request, { cache: 'no-store' });
        if (fresh && fresh.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put('/index.html', fresh.clone());
        }
        return fresh;
      } catch (_) {
        return (await caches.match('/index.html')) || Response.error();
      }
    })());
    return;
  }
  if (/\/assets\//.test(url.pathname) || url.pathname === '/manifest.json') {
    event.respondWith((async () => {
      const cached = await caches.match(request);
      if (cached) return cached;
      const response = await fetch(request);
      if (response && response.ok) {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(request, response.clone());
      }
      return response;
    })());
  }
});
// Background Sync is only a wake-up signal. Authenticated writes remain in the page.
self.addEventListener('sync', event => {
  if (!['maktaby-expense-outbox-10.9.0', 'maktaby-state-outbox-10.9.0'].includes(event.tag)) return;
  event.waitUntil((async () => {
    const clientsList = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of clientsList) {
      client.postMessage({ type: 'MAKTABY_DRAIN_EXPENSE_OUTBOX' });
      client.postMessage({ type: 'MAKTABY_DRAIN_STATE_OUTBOX' });
    }
  })());
});
