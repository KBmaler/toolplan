const CACHE_NAME = 'personal-planungstafel-cache-v7';
const URLS_TO_CACHE = [
  '/',
  '/index.html',
  '/manifest.json',
  '/vite.svg'
];

self.addEventListener('install', (event) => {
  console.log('[SW] Install: Caching app shell');
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(URLS_TO_CACHE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  console.log('[SW] Activate: Cleaning old caches');
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.filter(name => name !== CACHE_NAME).map(name => caches.delete(name))
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') {
    return;
  }

  // For SPA navigation (e.g., loading /dashboard), always serve index.html.
  // This is the critical fix for the 404 error on page reload.
  if (event.request.mode === 'navigate') {
    console.log('[SW] Navigation request for:', event.request.url, 'serving index.html');
    event.respondWith(
      caches.match('/index.html').then(response => {
        return response || fetch('/index.html'); // Fallback to network if not in cache
      })
    );
    return;
  }

  // For all other requests (assets, APIs), use a "stale-while-revalidate" strategy.
  event.respondWith(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.match(event.request).then((cachedResponse) => {
        const fetchPromise = fetch(event.request).then((networkResponse) => {
          if (networkResponse.ok) {
            cache.put(event.request, networkResponse.clone());
          }
          return networkResponse;
        });
        // Return from cache immediately if available, update in the background.
        return cachedResponse || fetchPromise;
      });
    })
  );
});


// Push Notification Logic
self.addEventListener('push', (event) => {
  console.log('[Service Worker] Push Received.');
  let data = { title: 'Neue Benachrichtigung', body: 'Etwas ist passiert.' };
  try {
    if (event.data) {
      data = event.data.json();
    }
  } catch (e) {
    console.error('Push event data is not valid JSON', e);
  }

  const { title, body, icon, data: notificationData } = data;
  const options = {
    body: body,
    icon: icon || '/vite.svg',
    badge: '/vite.svg',
    data: notificationData || { url: self.location.origin },
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  console.log('[Service Worker] Notification click Received.');
  event.notification.close();
  const urlToOpen = event.notification.data.url || '/';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url === urlToOpen && 'focus' in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(urlToOpen);
      }
    })
  );
});