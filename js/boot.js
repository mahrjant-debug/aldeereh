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
AL.start().then(() => { ready(); AL.initAds && AL.initAds(); });
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('/sw.js').catch(() => {});
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => { if (e.data && e.data.go) AL.go(e.data.go); });
})();
