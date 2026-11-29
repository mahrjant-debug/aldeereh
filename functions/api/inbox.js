// صندوق وارد الإدارة: عرض أخبار القرّاء وحذفها وتفعيل إشعارات الإدارة. محمي بمفتاح CRON_KEY
import { idOf, okEndpoint } from '../_lib/push.js';
const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const auth = (request, env) => { const k = request.headers.get('x-key') || ''; return !!env.CRON_KEY && k.length === env.CRON_KEY.length && k === env.CRON_KEY; };

export async function onRequestGet({ request, env }) {
  if (!env.PUSH) return J({ error: 'not configured' }, 503); if (!auth(request, env)) return J({ error: 'forbidden' }, 403);
  const u = new URL(request.url), id = u.searchParams.get('id');
  if (id) { const r = await env.PUSH.get('n:' + id.replace(/[^a-z0-9]/gi, ''), 'json'); return r ? J(r) : J({ error: 'not found' }, 404); }
  const l = await env.PUSH.list({ prefix: 'n:', limit: 100 });
  const items = (await Promise.all(l.keys.map(k => env.PUSH.get(k.name, 'json')))).filter(Boolean).map(r => ({ id: r.id, t: r.t, title: r.title, text: r.text, cat: r.cat, name: r.name, phone: r.phone, loc: r.loc, n: (r.images || []).length })).sort((a, b) => b.t - a.t);
  return J({ items });
}
export async function onRequestDelete({ request, env }) {
  if (!env.PUSH) return J({ error: 'not configured' }, 503); if (!auth(request, env)) return J({ error: 'forbidden' }, 403);
  const id = (new URL(request.url).searchParams.get('id') || '').replace(/[^a-z0-9]/gi, ''); if (!id) return J({ error: 'bad' }, 400);
  await env.PUSH.delete('n:' + id); return J({ ok: true });
}
export async function onRequestPost({ request, env }) { // تفعيل إشعارات الإدارة لهذا الجهاز
  if (!env.PUSH) return J({ error: 'not configured' }, 503); if (!auth(request, env)) return J({ error: 'forbidden' }, 403);
  let b; try { b = await request.json(); } catch (e) { return J({ error: 'bad json' }, 400); }
  const s = b && b.sub; if (!s || !okEndpoint(s.endpoint) || !s.keys || !s.keys.p256dh || !s.keys.auth) return J({ error: 'bad subscription' }, 400);
  await env.PUSH.put('a:' + await idOf(s.endpoint), JSON.stringify({ sub: { endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth } }, t: Date.now() }));
  return J({ ok: true });
}
