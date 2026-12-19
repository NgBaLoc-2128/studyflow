// Tăng số phiên bản này mỗi khi bạn cập nhật index.html lên GitHub Pages
const CACHE_VERSION = 'studyflow-v1.4.0';

const SHELL_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon.svg'
];

// Danh sách domain/path TUYỆT ĐỐI KHÔNG ĐƯỢC CACHE
const NEVER_CACHE_PATTERNS = [
  'firestore.googleapis.com',
  'identitytoolkit.googleapis.com',
  'securetoken.googleapis.com',
  'firebaseio.com',
  'firebase.googleapis.com',
  'firebaseinstallations.googleapis.com',
  'firebaseremoteconfig.googleapis.com',
  'www.googleapis.com',
  'gstatic.com/firebasejs',
  'accounts.google.com',
  'oauth2.googleapis.com'
];

function shouldBypass(requestUrl) {
  return NEVER_CACHE_PATTERNS.some((pattern) => requestUrl.includes(pattern));
}

// 1. Install: lưu shell tĩnh và kích hoạt ngay
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION)
      .then((cache) => cache.addAll(SHELL_ASSETS))
      .then(() => self.skipWaiting())
  );
});

// 2. Activate: xóa sạch cache của phiên bản cũ
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key !== CACHE_VERSION)
          .map((oldKey) => caches.delete(oldKey))
      ))
      .then(() => self.clients.claim())
  );
});

// 3. Fetch: bỏ qua Firebase, ưu tiên mạng cho HTML, ưu tiên cache cho tài nguyên tĩnh
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = request.url;
  if (!url.startsWith('http')) return;
  if (shouldBypass(url)) return;

  const isSameOrigin = new URL(url).origin === self.location.origin;
  if (!isSameOrigin) return;

  const isHtmlNav = request.mode === 'navigate' ||
    (request.headers.get('accept') || '').includes('text/html');

  if (isHtmlNav) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put('./index.html', copy));
          }
          return response;
        })
        .catch(() => caches.match('./index.html').then((cached) => cached || caches.match('./')))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response && response.status === 200 && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    })
  );
});

// Cho phép trang chủ yêu cầu kích hoạt bản SW mới ngay lập tức
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
