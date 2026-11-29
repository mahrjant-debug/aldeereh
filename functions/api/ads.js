// إعلانات الموقع المُدارة من /admin: عام للقراءة. يعيد الإعلانات الفعّالة فقط (بلا صور داخل JSON)
const J = (o, s = 200, c = 'public, max-age=60') => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', 'cache-control': c } });
export const today = () => new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10); // بتوقيت السعودية
export const live = (a, d = today()) => a.on !== false && (!a.start || a.start <= d) && (!a.end || a.end >= d);
export async function onRequestGet({ env }) {
  if (!env.PUSH) return J({ ads: [] });
  const l = await env.PUSH.list({ prefix: 'ad:', limit: 100 }), d = today();
  const ads = (await Promise.all(l.keys.map(k => env.PUSH.get(k.name, 'json')))).filter(a => a && live(a, d))
    .map(a => ({ id: a.id, title: a.title, link: a.link, slot: a.slot, cat: a.cat || '', sponsor: a.sponsor || '', img: a.v ? '/api/ad-img?id=' + a.id + '&v=' + a.v : '', delay: a.delay || 0, dur: a.dur || 0, w: a.w || 0, h: a.h || 0, text: a.text || '', btn: a.btn || '' }));
  return J({ ads });
}
