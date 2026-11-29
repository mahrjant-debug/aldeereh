// عدّ النقرات ثم تحويل إلى رابط المعلن (GET /api/ad-go?id=) ، وعدّ الظهور بالعيّنة (POST {id})
const bump = async (env, id, k) => { const key = 'st:' + id, s = (await env.PUSH.get(key, 'json')) || { i: 0, c: 0 }; s[k]++; await env.PUSH.put(key, JSON.stringify(s)); };
export async function onRequestGet({ request, env, waitUntil }) {
  const id = (new URL(request.url).searchParams.get('id') || '').replace(/[^a-z0-9]/gi, '');
  const a = env.PUSH && id ? await env.PUSH.get('ad:' + id, 'json') : null;
  if (!a || !/^https?:\/\//i.test(a.link)) return Response.redirect(new URL('/', request.url).href, 302);
  const p = bump(env, id, 'c').catch(() => {}); waitUntil ? waitUntil(p) : await p;
  return new Response(null, { status: 302, headers: { location: a.link, 'cache-control': 'no-store' } });
}
export async function onRequestPost({ request, env }) { // الظهور: العميل يرسل ١ من كل ١٠ فقط (عيّنة) فكل طلب = ١٠ ظهور
  let b; try { b = await request.json(); } catch (e) { return new Response('', { status: 400 }); }
  const id = String(b.id || '').replace(/[^a-z0-9]/gi, ''); if (!id || !env.PUSH) return new Response('', { status: 204 });
  const key = 'st:' + id, s = (await env.PUSH.get(key, 'json')) || { i: 0, c: 0 }; s.i += 10; await env.PUSH.put(key, JSON.stringify(s));
  return new Response('', { status: 204 });
}
