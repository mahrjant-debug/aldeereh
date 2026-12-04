/* Service Worker: يخزّن واجهة الموقع ليعمل دون اتصال. البيانات تُخزَّن من التطبيق نفسه. */
const V = 'ald-v16', SHELL = ['/', '/index.html', '/css/site.css', '/js/data.js', '/js/parsers.js', '/js/core.js', '/js/notify.js', '/js/card.js', '/js/ads.js', '/js/services.js', '/js/authors.js', '/js/settings.js', '/js/push.js', '/js/boot.js', '/assets/logo.png', '/assets/app-icon-192.png', '/manifest.webmanifest'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL).catch(() => {})).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return; const u = new URL(r.url); if (u.origin !== location.origin) return;
  if (r.mode === 'navigate') { e.respondWith(fetch(r).then(x => { if (u.pathname === '/' && x.ok) { const c = x.clone(); caches.open(V).then(k => k.put('/index.html', c)); } return x; }).catch(() => caches.match('/index.html'))); return; }
  if (new URL(r.url).pathname.startsWith('/api/')) return;
  e.respondWith(caches.match(r).then(m => { const f = fetch(r).then(x => { if (x.ok) { const c = x.clone(); caches.open(V).then(k => k.put(r, c)); } return x; }).catch(() => m); return m || f; }));
});

/* ===== الإشعارات والتطبيق مغلق (Web Push) ===== */
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) {}
  e.waitUntil((async () => {
    if (!d.t) { // حمولة فارغة: نجلب آخر خبر بأنفسنا
      try { const r = await fetch('https://www.aldeereh.com/wp-json/wp/v2/posts?per_page=1&_fields=id,title'); const p = (await r.json())[0]; d = { t: p.title.rendered.replace(/<[^>]+>|&#\d+;/g, ' ').trim(), u: '/news/' + p.id, id: p.id }; } catch (x) { d = { t: 'خبر جديد في أصداء الديرة', u: '/' }; }
    }
    const brk = !!d.k;
    await self.registration.showNotification(brk ? 'خبر عاجل · أصداء الديرة' : 'أصداء الديرة' + (d.c ? ' · ' + d.c : ''), {
      body: d.t, icon: '/assets/app-icon-192.png', badge: '/assets/app-icon-192.png', image: d.i || undefined, tag: 'p' + (d.id || Date.now()), renotify: true,
      dir: 'rtl', lang: 'ar', data: { u: d.u || '/' }, vibrate: brk ? [200, 80, 200, 80, 400] : [80, 40, 80], requireInteraction: brk,
    });
  })());
});
self.addEventListener('notificationclick', e => {
  e.notification.close(); const u = (e.notification.data && e.notification.data.u) || '/';
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of all) { if ('focus' in c) { await c.focus(); c.postMessage({ go: u }); return; } }
    await self.clients.openWindow(u);
  })());
});
