/* 우리 노트 Service Worker — 앱 화면을 캐시해서 오프라인/홈 화면 앱으로 동작 */
const VERSION = 'v1.0.0';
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

  // 페이지 이동은 네트워크 우선(새 버전 반영), 실패 시 캐시
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put('./index.html', copy));
          return res;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // 정적 자원은 캐시 우선
  event.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        if (res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      });
    })
  );
});
