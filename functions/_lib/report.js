// التقرير الأسبوعي للإدارة: يجمع أرقام آخر ٧ أيام ويحفظها ويرسل إشعاراً لأجهزة الإدارة
import { sendPush } from './push.js';
const SITE = 'https://www.aldeereh.com';
const get = async u => { const r = await fetch(SITE + '/wp-json/wp/v2/' + u, { headers: { 'user-agent': 'AldeerehReport/1.0' } }); if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); };
const dec = s => (s || '').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n)).replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/<[^>]+>/g, '').trim();
const count = async (env, prefix) => { let n = 0, cursor; do { const l = await env.PUSH.list({ prefix, limit: 1000, cursor }); n += l.keys.length; cursor = l.list_complete ? null : l.cursor; } while (cursor); return n; };

export async function buildReport(env) {
  const since = new Date(Date.now() - 7 * 864e5), iso = since.toISOString().slice(0, 19);
  const [posts, arts, cats] = await Promise.all([
    get('posts?per_page=100&after=' + iso + '&_fields=id,title,link,categories,views,post_views,date').catch(() => []),
    get('articles?per_page=100&after=' + iso + '&_fields=id').catch(() => []),
    get('categories?per_page=100&_fields=id,name').catch(() => [])]);
  const cn = Object.fromEntries(cats.map(c => [c.id, dec(c.name)])), byCat = {};
  posts.forEach(p => (p.categories || []).slice(0, 1).forEach(c => { const n = cn[c] || 'أخرى'; byCat[n] = (byCat[n] || 0) + 1; }));
  // الأكثر قراءة من عدّاد التطبيق (/api/view)
  const docs = await Promise.all([0, 1, 2, 3, 4, 5, 6].map(i => env.PUSH.get('vd:' + new Date(Date.now() + 3 * 3600e3 - i * 864e5).toISOString().slice(0, 10), 'json')));
  const tot = {}; docs.forEach(d => d && Object.entries(d).forEach(([k, v]) => tot[k] = (tot[k] || 0) + v));
  const tt = Object.fromEntries(posts.map(p => [p.id, dec((p.title || {}).rendered)]));
  const top = Object.entries(tot).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, n]) => ({ title: tt[id] || 'خبر ' + id, url: '/news/' + id, views: n }));
  const subs = await count(env, 's:');
  const sinceMs = since.getTime(); let sub7 = 0;
  { const l = await env.PUSH.list({ prefix: 'n:', limit: 1000 }); sub7 = l.keys.filter(k => parseInt(k.name.slice(2, 10), 36) >= sinceMs).length; }
  // الإعلانات: فرق الأرقام عن لقطة الأسبوع الماضي
  const snap = (await env.PUSH.get('adsnap', 'json')) || {}, ns = {}, ads = [];
  const al = await env.PUSH.list({ prefix: 'ad:', limit: 100 });
  for (const k of al.keys) { const a = await env.PUSH.get(k.name, 'json'); if (!a) continue; const st = (await env.PUSH.get('st:' + a.id, 'json')) || { i: 0, c: 0 }; ns[a.id] = st; const p = snap[a.id] || { i: 0, c: 0 }; ads.push({ title: a.title, slot: a.slot, cat: a.cat, i: st.i - p.i, c: st.c - p.c, end: a.end || '' }); }
  const prev = await env.PUSH.get('report:latest', 'json');
  const r = { t: Date.now(), from: since.toISOString().slice(0, 10), posts: posts.length, prevPosts: prev ? prev.posts : null, arts: arts.length, byCat: Object.entries(byCat).sort((a, b) => b[1] - a[1]), top, subs, prevSubs: prev ? prev.subs : null, reader: sub7, ads };
  await env.PUSH.put('report:latest', JSON.stringify(r)); await env.PUSH.put('adsnap', JSON.stringify(ns));
  return r;
}
export async function notifyAdmins(env, r) {
  if (!env.VAPID_PRIVATE) return 0; let n = 0;
  const l = await env.PUSH.list({ prefix: 'a:', limit: 10 });
  const d = r.prevSubs == null ? '' : (r.subs - r.prevSubs >= 0 ? ' (+' : ' (') + (r.subs - r.prevSubs) + ')';
  await Promise.all(l.keys.map(async k => { const x = await env.PUSH.get(k.name, 'json'); if (!x) return; try { const st = await sendPush(x.sub, { t: 'تقرير الأسبوع: ' + r.posts + ' خبراً · ' + r.subs + ' مشترك' + d, c: 'الإدارة', u: '/admin#report', id: 'rep' + r.t, k: 0 }, env, false); if (st === 404 || st === 410) await env.PUSH.delete(k.name); else if (st < 300) n++; } catch (e) {} }));
  return n;
}
// يُستدعى كل دقيقة من Worker: ينفّذ مرة واحدة كل أحد ٧:٠٠ صباحاً بتوقيت السعودية
export async function weeklyTick(env) {
  const d = new Date(Date.now() + 3 * 3600e3);
  if (d.getUTCDay() !== 0 || d.getUTCHours() !== 7) return null;
  const key = d.toISOString().slice(0, 10); if ((await env.PUSH.get('report:done')) === key) return null;
  await env.PUSH.put('report:done', key, { expirationTtl: 8 * 86400 });
  const r = await buildReport(env); await notifyAdmins(env, r); return r;
}
