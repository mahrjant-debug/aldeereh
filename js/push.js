/* إشعارات والتطبيق مغلق (Web Push): تفعيل الاشتراك ومزامنة التفضيلات مع الخادم */
(function () {
'use strict';
const { S, $, store, toast, esc } = AL;
const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const iosNeedsInstall = () => /iphone|ipad|ipod/i.test(navigator.userAgent) && !supported();
let keyP;
const getKey = () => keyP || (keyP = fetch('/api/push-key').then(r => r.ok ? r.json() : null).then(j => j && j.key).catch(() => null));
const b64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - s.length % 4) % 4)), c => c.charCodeAt(0));
const prefs = () => { const s = S.settings; return { cats: s.notifCats, authors: (S.follows && S.follows.authors) || [], breakingOnly: !!s.breakingOnly, obit: s.obitNotif !== false, quiet: !!s.quiet, qFrom: s.qFrom, qTo: s.qTo, qBreak: s.qBreak !== false, tz: -new Date().getTimezoneOffset() }; };
const reg = () => navigator.serviceWorker.ready;
const cur = async () => { try { return await (await reg()).pushManager.getSubscription(); } catch (e) { return null; } };
const post = (sub) => fetch('/api/subscribe', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sub: sub.toJSON(), prefs: prefs() }) });

AL.enablePush = async () => {
  if (!supported()) { toast('المتصفح لا يدعم هذه الميزة'); return false; }
  const key = await getKey(); if (!key) { toast('الخدمة غير مفعّلة على الخادم بعد'); return false; }
  if (Notification.permission === 'default') await Notification.requestPermission();
  if (Notification.permission !== 'granted') { toast('لم يُمنح إذن الإشعارات، فعّله من إعدادات المتصفح'); return false; }
  try {
    const r = await reg(); let sub = await r.pushManager.getSubscription();
    if (!sub) sub = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(key) });
    const res = await post(sub); if (!res.ok) throw new Error('subscribe ' + res.status);
    store.set('ald_push', 1); toast('ستصلك الإشعارات حتى والتطبيق مغلق'); return true;
  } catch (e) { toast('تعذّر تفعيل الإشعارات، حاول لاحقاً'); return false; }
};
AL.disablePush = async () => {
  const sub = await cur(); store.set('ald_push', 0);
  if (sub) { try { await fetch('/api/subscribe', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }) }); } catch (e) {} try { await sub.unsubscribe(); } catch (e) {} }
  toast('تم إيقاف إشعارات الخلفية');
};
let t; AL.syncPush = () => { clearTimeout(t); t = setTimeout(async () => { if (!store.get('ald_push', 0) || !supported() || Notification.permission !== 'granted') return; const sub = await cur(); if (sub) { try { await post(sub); } catch (e) {} } }, 1500); };
const o = AL.setS; AL.setS = p => { o(p); if (['notifCats', 'breakingOnly', 'obitNotif', 'quiet', 'qFrom', 'qTo', 'qBreak'].some(k => k in p)) AL.syncPush(); };
setTimeout(AL.syncPush, 4000); // تجديد صلاحية الاشتراك مع كل فتح

AL.pushRow = async el => {
  const box = $('#pushrow', el); if (!box) return;
  if (iosNeedsInstall()) { box.innerHTML = '<div class="setrow"><span class="material-symbols-rounded si">notifications_active</span><div style="flex:1">إشعارات والتطبيق مغلق<div class="dim sm">على الآيفون: ثبّت الموقع على الشاشة الرئيسية أولاً (زر المشاركة ← إضافة إلى الشاشة الرئيسية) ثم افتحه من هناك</div></div></div>'; return; }
  if (!supported() || !(await getKey())) return;
  const sub = await cur(), on = !!sub && Notification.permission === 'granted' && store.get('ald_push', 0);
  const b = $('#pushrow'); if (!b) return;
  b.innerHTML = `<div class="setrow"><span class="material-symbols-rounded si">notifications_active</span><div style="flex:1"><div>إشعارات والتطبيق مغلق</div><div class="dim sm">يصلك الخبر على جوالك أو حاسوبك حتى لو أغلقت الموقع${Notification.permission === 'denied' ? ' — الإذن محظور، فعّله من إعدادات المتصفح' : ''}</div></div><button class="tg ${on ? 'on' : ''}" data-pushtg role="switch" aria-checked="${on}" aria-label="إشعارات والتطبيق مغلق"><i></i></button></div>`;
};
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-pushtg]'); if (!t) return;
  t.disabled = true; const on = t.classList.contains('on');
  if (on) await AL.disablePush(); else await AL.enablePush();
  AL.route();
});
})();
