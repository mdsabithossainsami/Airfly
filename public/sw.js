// Minimal service worker so Airfly can be installed as an app.
// Requests always go to the network: shared files and live data must be fresh.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
