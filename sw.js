const CACHE = 'nemuri-v1';
const ASSETS = ['./nemuri-app.html', './manifest.json', './icon.svg'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  e.respondWith(
    caches.match(e.request).then(cached => {
      if (cached) return cached;
      return fetch(e.request).then(res => {
        if (res.status === 200 && e.request.method === 'GET') {
          const clone = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, clone));
        }
        return res;
      }).catch(() => cached);
    })
  );
});

// 就寝リマインダー通知のスケジュール
let reminderTimer = null;

self.addEventListener('message', e => {
  if (e.data?.type === 'SCHEDULE_REMINDER') {
    if (reminderTimer) clearTimeout(reminderTimer);
    if (!e.data.time) return;

    const [h, m] = e.data.time.split(':').map(Number);
    const now = new Date();
    const target = new Date();
    target.setHours(h, m, 0, 0);
    if (target <= now) target.setDate(target.getDate() + 1);

    const delay = target - now;

    reminderTimer = setTimeout(() => {
      self.registration.showNotification('🌙 NEMURI', {
        body: `就寝時間です。今夜も良い眠りを！`,
        icon: './icon.svg',
        badge: './icon.svg',
        vibrate: [200, 100, 200],
        tag: 'bedtime-reminder',
        renotify: true
      });
      // 翌日も自動再スケジュール
      self.clients.matchAll().then(clients =>
        clients.forEach(c => c.postMessage({ type: 'REMINDER_FIRED' }))
      );
    }, delay);
  }

  if (e.data?.type === 'CANCEL_REMINDER') {
    if (reminderTimer) { clearTimeout(reminderTimer); reminderTimer = null; }
  }
});
