/* كاتب الشهر + الأنشط هذا الشهر + دليل الكتّاب + صفحة الكاتب: كلها تُحسب تلقائياً من مقالات الموقع */
(function () {
'use strict';
const { S, $, esc, store, AR, ago, api, go } = AL;
const DAY = 864e5, FALL = 'كاتب في أصداء الديرة';
const who = x => { const au = AUTHORS[x.author], y = ((x.yoast_head_json || {}).author) || ''; return { id: x.author, name: (au && au.n) || (y && y !== 'أصداء الديرة' ? y : '') || FALL, img: (au && au.img) || '' }; };
const ini = (a, cls) => a.img ? `<img class="${cls}" src="${esc(a.img)}" alt="${esc(a.name)}" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'${cls} ini',textContent:'${esc((a.name || '؟')[0])}'}))">` : `<span class="${cls} ini">${esc((a.name || '؟')[0])}</span>`;
let ST = store.get('ald_au', null); // { t, all:[…], month:[…], win, top:{…} }

async function compute() {
  const L = await api('articles?per_page=100&_fields=id,date,title,author,yoast_head_json.author');
  const by = new Map();
  L.forEach(x => { const a = who(x), e = by.get(a.id) || Object.assign({ n: 0, m: 0, last: null, ids: [] }, a); e.n++; e.ids.push(x.id); const d = Date.parse(x.date); if (!e.last || d > e.last.d) e.last = { id: x.id, d, title: (x.title && x.title.rendered || '').replace(/<[^>]+>/g, '').replace(/&#8211;|&#8212;/g, '-').replace(/&amp;/g, '&').replace(/&quot;/g, '"') }; by.set(a.id, e); });
  const all = [...by.values()].sort((a, b) => b.n - a.n);
  let win = 30, now = Date.now(); const inWin = w => L.filter(x => now - Date.parse(x.date) < w * DAY);
  let month = inWin(30); if (!month.length) { win = 90; month = inWin(90); }
  const mids = new Set(month.map(x => x.id)), cnt = {}; month.forEach(x => cnt[x.author] = (cnt[x.author] || 0) + 1);
  let cm = {};
  try { const C = await api('comments?per_page=100&after=' + new Date(now - win * DAY).toISOString().slice(0, 19) + '&_fields=id,post'); const owner = Object.fromEntries(month.map(x => [x.id, x.author])); C.forEach(c => { if (mids.has(c.post)) cm[owner[c.post]] = (cm[owner[c.post]] || 0) + 1; }); } catch (e) {}
  const rank = all.filter(a => cnt[a.id]).map(a => Object.assign({}, a, { m: cnt[a.id], c: cm[a.id] || 0 })).sort((a, b) => b.m - a.m || b.c - a.c || b.last.d - a.last.d);
  let total = 0; if (rank[0]) { try { const r = await fetch(SITE + '/wp-json/wp/v2/articles?author=' + rank[0].id + '&per_page=1&_fields=id'); total = +r.headers.get('x-wp-total') || 0; } catch (e) {} }
  ST = { t: Date.now(), all, rank, win, total: total || (rank[0] ? rank[0].n : 0) }; store.set('ald_au', ST); return ST;
}
let busy = null;
AL.auLoad = () => { if (ST && Date.now() - ST.t < 30 * 60e3) return Promise.resolve(ST); return busy || (busy = compute().catch(() => ST).finally(() => { busy = null; })); };

const fol = n => S.follows.authors.includes(n);
AL.auHTML = () => {
  if (!ST || !ST.rank || !ST.rank.length) return '';
  const w = ST.rank[0], top = ST.rank.slice(0, 5), mx = top[0].m, label = ST.win === 30 ? 'خلال آخر ٣٠ يوماً' : 'خلال آخر ٩٠ يوماً';
  return `<section class="aom"><div class="aom-tag"><span class="material-symbols-rounded">workspace_premium</span>كاتب الشهر</div>${ini(w, 'aom-av')}<h2>${esc(w.name)}</h2><div class="aom-sub">كاتب في أصداء الديرة</div>
  <div class="aom-st"><div><b>${AR(w.m)}</b><span>مقالات ${ST.win === 30 ? 'الشهر' : 'الفترة'}</span></div><div><b>${AR(w.c)}</b><span>ردود</span></div><div><b>${AR(ST.total)}</b><span>إجمالي المقالات</span></div></div>
  <a class="aom-last" href="/opinion/${w.last.id}" data-link><small>آخر مقالة</small><b>${esc(w.last.title)}</b></a>
  <div class="aom-act"><a class="btn" href="/author/${w.id}" data-link>صفحة الكاتب</a><button class="btn ghost" data-followauthor="${esc(w.name)}">${fol(w.name) ? 'إلغاء المتابعة' : 'متابعة'}</button></div></section>
  <section class="aon"><h2><span class="material-symbols-rounded">emoji_events</span>الأنشط هذا الشهر</h2><div class="dim sm">الأكثر مشاركة بمقالات ${label}</div>
  ${top.map((a, i) => `<a class="aon-r" href="/author/${a.id}" data-link><b class="aon-k k${i + 1}">${AR(i + 1)}</b>${ini(a, 'aon-av')}<div class="aon-m"><span>${esc(a.name)}</span><i><u style="width:${Math.max(8, Math.round(a.m / mx * 100))}%"></u></i></div><div class="aon-n"><b>${AR(a.m)}</b><small>مقال</small></div></a>`).join('')}
  <a class="aon-all" href="/authors" data-link>دليل الكتّاب <span class="material-symbols-rounded">arrow_back</span></a></section>`;
};

/* صفحة الكاتب */
AL.routes.push([/^\/author\/\d+$/, async (el, path) => {
  const id = +path.split('/')[2]; AL.setMeta('كاتب', 'مقالات الكاتب'); el.innerHTML = '<p class="empty">جارٍ التحميل…</p>';
  let list = []; try { list = await api('articles?author=' + id + '&per_page=30&_embed=wp:featuredmedia&_fields=' + AL.POST_F + ',author'); } catch (e) { el.innerHTML = '<p class="empty">تعذّر تحميل مقالات الكاتب</p><button class="btn" data-catretry>إعادة المحاولة</button>'; return; }
  if (!AL.live(path)) return;
  const ops = list.map(AL.mapOpinion).filter(Boolean), a = list[0] ? who(list[0]) : { id, name: FALL, img: '' };
  AL.setMeta(a.name, 'مقالات ' + a.name); AL.remember && AL.remember(ops);
  el.innerHTML = `<div class="aom aom-s">${ini(a, 'aom-av')}<h2>${esc(a.name)}</h2><div class="aom-sub">${AR(ops.length)}${ops.length >= 30 ? '+' : ''} مقال</div><div class="aom-act"><button class="btn ghost" data-followauthor="${esc(a.name)}">${fol(a.name) ? 'إلغاء المتابعة' : 'متابعة الكاتب'}</button></div></div>${ops.length ? `<div class="grid opgrid">${ops.map(AL.opCard).join('')}</div>` : '<p class="empty">لا توجد مقالات</p>'}`;
}]);
/* دليل الكتّاب */
AL.routes.push(['/authors', async el => {
  AL.setMeta('دليل الكتّاب', 'كتّاب أصداء الديرة'); const draw = () => { const l = (ST && ST.all) || []; el.innerHTML = AL.page('دليل الكتّاب', l.length ? `<div class="list">${l.map(a => `<div class="aon-r"><a class="aon-lnk" href="/author/${a.id}" data-link>${ini(a, 'aon-av')}<div class="aon-m"><span>${esc(a.name)}</span><small class="dim">${AR(a.n)} مقال · آخر مقالة ${esc(ago(new Date(a.last.d).toISOString()))}</small></div></a><button class="btn ghost" data-followauthor="${esc(a.name)}">${fol(a.name) ? 'إلغاء' : 'متابعة'}</button></div>`).join('')}</div>` : '<p class="empty">جارٍ التحميل…</p>'); };
  draw(); await AL.auLoad(); if (AL.live('/authors')) draw();
}]);
/* تحديث الأزرار بعد المتابعة */
document.addEventListener('click', e => { if (e.target.closest('[data-followauthor]')) setTimeout(() => { if (AL.live('/c/' + encodeURIComponent('مقالات')) || AL.live('/c/مقالات')) AL.route(); }, 60); });
})();
