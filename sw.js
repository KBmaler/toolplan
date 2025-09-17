const CACHE_NAME = 'personal-planungstafel-cache-v3';
const URLS_TO_CACHE = [
  '/',
  '/index.html',
  '/404.html',
  '/manifest.json',
  '/icons/icon-192x192.png',
  '/icons/icon-512x512.png',
  '/vite.svg'
];

self.addEventListener('install', (event) => {
  console.log('Service Worker: Installing...');
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('Service Worker: Caching app shell');
        return cache.addAll(URLS_TO_CACHE);
      })
  );
});

self.addEventListener('activate', (event) => {
  console.log('Service Worker: Activating...');
  // Alte Caches aufräumen
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            console.log('Service Worker: Deleting old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  return self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') {
    return;
  }

  // Spezielle Strategie für Navigationsanfragen, um SPA-Routing zu ermöglichen
  if (event.request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          // Versuche zuerst, die Seite aus dem Netzwerk zu laden
          const networkResponse = await fetch(event.request);
          // Wenn die Antwort nicht OK ist (z.B. 404), ist es eine client-seitige Route.
          // Liefere in diesem Fall die index.html aus dem Cache.
          if (!networkResponse.ok) {
            console.log('Service Worker: Navigation request returned non-ok, serving index.html from cache.');
            const cache = await caches.open(CACHE_NAME);
            return await cache.match('/index.html');
          }
          return networkResponse;
        } catch (error) {
          // Netzwerkfehler (wahrscheinlich offline). Liefere die index.html aus dem Cache.
          console.log('Service Worker: Network error during navigation, serving index.html from cache.', error);
          const cache = await caches.open(CACHE_NAME);
          return await cache.match('/index.html');
        }
      })()
    );
    return;
  }

  // "Stale-while-revalidate"-Strategie für alle anderen Anfragen (Assets, API-Aufrufe)
  event.respondWith(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.match(event.request).then((cachedResponse) => {
        const fetchPromise = fetch(event.request).then((networkResponse) => {
          if (networkResponse.ok) {
            cache.put(event.request, networkResponse.clone());
          }
          return networkResponse;
        });
        // Gebe die gecachte Antwort sofort zurück (falls vorhanden), während im Hintergrund aktualisiert wird.
        return cachedResponse || fetchPromise;
      });
    })
  );
});

// --- PUSH NOTIFICATION LOGIC ---

self.addEventListener('push', (event) => {
  console.log('[Service Worker] Push Received.');
  
  let data = {};
  try {
    data = event.data.json();
  } catch (e) {
    console.error('Push event data is not valid JSON', e);
    data = { title: 'Neue Benachrichtigung', body: 'Etwas ist passiert.' };
  }

  const { title, body, icon, data: notificationData } = data;

  const options = {
    body: body || 'Hier ist eine neue Nachricht für Sie.',
    icon: icon || '/icons/icon-192x192.png',
    badge: '/icons/icon-192x192.png',
    data: notificationData || { url: self.location.origin },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  console.log('[Service Worker] Notification click Received.');

  event.notification.close();

  const urlToOpen = event.notification.data.url || '/';

  event.waitUntil(
    clients.matchAll({
      type: 'window',
      includeUncontrolled: true,
    }).then((clientList) => {
      // If a window for the app is already open, focus it.
      for (const client of clientList) {
        if (client.url === urlToOpen && 'focus' in client) {
          return client.focus();
        }
      }
      // Otherwise, open a new window.
      if (clients.openWindow) {
        return clients.openWindow(urlToOpen);
      }
    })
  );
});