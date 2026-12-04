/* التشغيل: شاشة البداية، Service Worker، ثم بدء التطبيق */
(function () {
'use strict';
const sp = document.getElementById('splash');
let first = true; try { first = !sessionStorage.getItem('ald_splash'); sessionStorage.setItem('ald_splash', '1'); } catch (e) {}
/* شاشة البداية: تُغلق فور جاهزية الأخبار (٠٫٧ث كحد أدنى، ٢٫٥ث كحد أقصى) بدل مدة ثابتة */
const t0 = Date.now(); let hid = false;
const hide = () => { if (hid || !sp) return; hid = true; sp.classList.add('off'); setTimeout(() => sp.remove(), 600); };
if (sp) { if (first) setTimeout(hide, 2500); else sp.remove(); }
const ready = () => { if (sp && first) setTimeout(hide, Math.max(0, 700 - (Date.now() - t0))); };
AL.hooks.afterPosts = ready;
AL.start().then(() => { ready(); AL.initAds && AL.initAds(); AL.loadTop && AL.loadTop(); AL.prefetchCats && AL.prefetchCats(); setInterval(() => { if (!document.hidden) AL.loadTop(); }, 180000); });
/* اختصار للإدارة: ٥ نقرات سريعة على الشعار */
{ let n = 0, t = 0; document.addEventListener('click', e => { const l = e.target.closest('.logo'); if (!l) return; const now = Date.now(); n = now - t < 1500 ? n + 1 : 1; t = now; if (n >= 5) { e.preventDefault(); e.stopPropagation(); n = 0; location.href = '/admin'; } }, true); }
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('/sw.js').catch(() => {});
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => { if (e.data && e.data.go) AL.go(e.data.go); });
})();
