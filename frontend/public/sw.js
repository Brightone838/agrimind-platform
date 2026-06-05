/* ═══════════════════════════════════════════════════════════
   AgriMind Service Worker — Offline-First PWA
   Handles: caching, offline fallback, background sync, push
   ═══════════════════════════════════════════════════════════ */

const APP_VERSION   = 'agrimind-v2.1.0';
const STATIC_CACHE  = `${APP_VERSION}-static`;
const API_CACHE     = `${APP_VERSION}-api`;
const IMAGE_CACHE   = `${APP_VERSION}-images`;
const PENDING_CACHE = `${APP_VERSION}-pending`;

const PRECACHE_ASSETS = [
  '/',
  '/offline.html',
  '/manifest.json',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
];

const NETWORK_FIRST_ROUTES = [
  '/api/v1/weather',
  '/api/v1/marketplace',
  '/api/v1/diseases',
];

const CACHE_FIRST_ROUTES = [
  '/api/v1/crops',
];

// ── INSTALL ────────────────────────────────────────────────
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE)
      .then(cache => cache.addAll(PRECACHE_ASSETS))
      .then(() => self.skipWaiting())
      .catch(err => console.error('[SW] Pre-cache failed:', err))
  );
});

// ── ACTIVATE ───────────────────────────────────────────────
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(k => k.startsWith('agrimind-') && ![STATIC_CACHE, API_CACHE, IMAGE_CACHE, PENDING_CACHE].includes(k))
          .map(k => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

// ── FETCH ──────────────────────────────────────────────────
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (request.method !== 'GET') return handleMutation(event);
  if (url.protocol === 'chrome-extension:') return;

  if (request.destination === 'image' || url.pathname.match(/\.(png|jpg|jpeg|webp|svg|gif)$/i)) {
    event.respondWith(cacheFirst(request, IMAGE_CACHE, 7 * 24 * 60 * 60));
    return;
  }

  if (NETWORK_FIRST_ROUTES.some(r => url.pathname.startsWith(r))) {
    event.respondWith(networkFirst(request, API_CACHE, 5 * 60));
    return;
  }

  if (CACHE_FIRST_ROUTES.some(r => url.pathname.startsWith(r))) {
    event.respondWith(cacheFirst(request, API_CACHE, 60 * 60));
    return;
  }

  if (url.pathname.startsWith('/api/')) {
    event.respondWith(networkFirstWithOfflineFallback(request));
    return;
  }

  if (request.destination === 'script' || request.destination === 'style') {
    event.respondWith(cacheFirst(request, STATIC_CACHE, 24 * 60 * 60));
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(navigationFetch(request));
    return;
  }

  event.respondWith(networkFirst(request, STATIC_CACHE, 60 * 60));
});

// ── STRATEGIES ─────────────────────────────────────────────
async function cacheFirst(request, cacheName, ttlSeconds) {
  const cache  = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) {
    const dateHeader = cached.headers.get('sw-cache-date');
    if (dateHeader) {
      const age = (Date.now() - parseInt(dateHeader)) / 1000;
      if (age < ttlSeconds) return cached;
    } else return cached;
  }
  try {
    const response = await fetch(request);
    if (response.ok) {
      const headers = new Headers(response.headers);
      headers.set('sw-cache-date', Date.now().toString());
      const cachedResponse = new Response(await response.clone().blob(), {
        status: response.status, statusText: response.statusText, headers,
      });
      await cache.put(request, cachedResponse);
    }
    return response;
  } catch { return cached || offlineApiResponse(); }
}

async function networkFirst(request, cacheName, ttlSeconds) {
  const cache = await caches.open(cacheName);
  try {
    const response = await fetch(request, { signal: AbortSignal.timeout(8000) });
    if (response.ok) {
      const headers = new Headers(response.headers);
      headers.set('sw-cache-date', Date.now().toString());
      const toCache = new Response(await response.clone().blob(), { status:response.status, headers });
      await cache.put(request, toCache);
    }
    return response;
  } catch {
    const cached = await cache.match(request);
    if (cached) return cached;
    return offlineApiResponse();
  }
}

async function networkFirstWithOfflineFallback(request) {
  try { return await fetch(request, { signal: AbortSignal.timeout(10000) }); }
  catch {
    const cache  = await caches.open(API_CACHE);
    const cached = await cache.match(request);
    if (cached) return cached;
    return offlineApiResponse();
  }
}

async function navigationFetch(request) {
  try { return await fetch(request); }
  catch {
    const cache  = await caches.open(STATIC_CACHE);
    const cached = await cache.match('/') || await cache.match('/offline.html');
    return cached || new Response('<h1>AgriMind - Offline</h1><p>Check your connection.</p>', {
      headers: { 'Content-Type': 'text/html' },
    });
  }
}

function offlineApiResponse() {
  return new Response(JSON.stringify({
    success:false, offline:true,
    message:'You are offline. Data will sync when connection returns.',
    cached_at: new Date().toISOString(),
  }), {
    status:503,
    headers:{ 'Content-Type':'application/json', 'X-AgriMind-Offline':'true' },
  });
}

// ── OFFLINE MUTATIONS ──────────────────────────────────────
function handleMutation(event) {
  const { request } = event;
  if (!request.url.includes('/api/')) return;
  event.respondWith(
    fetch(request.clone()).catch(async () => {
      if ('serviceWorker' in navigator && 'SyncManager' in window) {
        try {
          const reg = await self.registration;
          await reg.sync.register('agrimind-sync-mutations');
        } catch {}
      }
      return new Response(JSON.stringify({
        success:false, offline:true, queued:true,
        message:'Action queued — will sync when online.',
      }), { status:202, headers:{ 'Content-Type':'application/json' } });
    })
  );
}

// ── BACKGROUND SYNC ────────────────────────────────────────
self.addEventListener('sync', (event) => {
  if (event.tag === 'agrimind-sync-mutations') {
    event.waitUntil(syncPendingMutations());
  }
});

async function syncPendingMutations() {
  const cache    = await caches.open(PENDING_CACHE);
  const requests = await cache.keys();
  let synced = 0;
  for (const req of requests) {
    try {
      const cached  = await cache.match(req);
      const body    = await cached.text();
      const response = await fetch(req.url, {
        method:  req.method,
        headers: { 'Content-Type':'application/json' },
        body,
      });
      if (response.ok) { await cache.delete(req); synced++; }
    } catch {}
  }
  if (synced > 0) {
    const clients = await self.clients.matchAll({ type:'window' });
    clients.forEach(c => c.postMessage({ type:'SYNC_COMPLETE', synced }));
  }
}

// ── PUSH NOTIFICATIONS ─────────────────────────────────────
self.addEventListener('push', (event) => {
  if (!event.data) return;
  let data;
  try { data = event.data.json(); }
  catch { data = { title:'AgriMind', body:event.data.text() }; }

  const options = {
    body:    data.body || data.message,
    icon:    '/icons/icon-192.png',
    badge:   '/icons/badge-72.png',
    vibrate: [100, 50, 100],
    data:    { url: data.url || '/', ...data },
    actions: data.actions || [
      { action:'view',    title:'👁️ View'    },
      { action:'dismiss', title:'✕ Dismiss' },
    ],
    tag:             data.tag || 'agrimind-notification',
    renotify:        true,
    requireInteraction: data.priority === 'critical' || data.priority === 'high',
  };

  if (data.priority === 'critical') options.vibrate = [200, 100, 200, 100, 200];
  event.waitUntil(self.registration.showNotification(data.title || '🌱 AgriMind', options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = event.notification.data?.url || '/dashboard';
  if (event.action === 'dismiss') return;
  event.waitUntil(
    self.clients.matchAll({ type:'window', includeUncontrolled:true }).then(clients => {
      const existing = clients.find(c => c.url.includes(self.location.origin));
      if (existing) { existing.focus(); existing.navigate(url); }
      else { self.clients.openWindow(url); }
    })
  );
});

// ── PERIODIC SYNC ──────────────────────────────────────────
self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'agrimind-sensor-refresh') {
    event.waitUntil(refreshSensorCache());
  }
  if (event.tag === 'agrimind-weather-refresh') {
    event.waitUntil(refreshWeatherCache());
  }
});

async function refreshSensorCache() {
  try {
    const cache    = await caches.open(API_CACHE);
    const response = await fetch('/api/v1/iot/dashboard');
    if (response.ok) await cache.put('/api/v1/iot/dashboard', response);
  } catch {}
}

async function refreshWeatherCache() {
  try {
    const cache    = await caches.open(API_CACHE);
    const response = await fetch('/api/v1/weather/current?city=Nakuru');
    if (response.ok) await cache.put('/api/v1/weather/current', response);
  } catch {}
}

console.log('[SW] AgriMind Service Worker loaded — v2.1.0');