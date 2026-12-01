/* 우리 노트 Service Worker — 앱 화면을 캐시해서 오프라인/홈 화면 앱으로 동작 */
const VERSION = 'v1.1.0';
const CACHE = `couple-note-${VERSION}`;

const APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './config.js',
  './css/style.css',
  './js/app.js',
  './js/store.js',
  './js/util.js',
  './js/holidays.js',
  './js/adapters/local.js',
  './js/adapters/supabase.js',
  './js/views/shopping.js',
  './js/views/todos.js',
  './js/views/calendar.js',
  './js/views/notes.js',
  './js/views/settings.js',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Supabase / CDN 등 외부 요청은 캐시하지 않고 네트워크로
  if (url.origin !== self.location.origin) return;

  // 페이지 이동·정적 자원 모두 네트워크 우선(새 버전 반영), 실패 시 캐시(오프라인)
  if (req.mode === 'navigate') {
    event.respondWith(networkFirst(req, './index.html'));
    return;
  }

  event.respondWith(networkFirst(req, null));
});

async function networkFirst(req, fallbackUrl) {
  try {
    const res = await fetch(req);
    if (res && res.ok && res.type === 'basic') {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(req, copy));
    }
    return res;
  } catch (err) {
    const hit = await caches.match(req);
    if (hit) return hit;
    if (fallbackUrl) {
      const page = await caches.match(fallbackUrl);
      if (page) return page;
    }
    throw err;
  }
}
