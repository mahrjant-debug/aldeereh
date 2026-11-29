// يقدّم صورة الإعلان المخزّنة
export async function onRequestGet({ request, env }) {
  const id = (new URL(request.url).searchParams.get('id') || '').replace(/[^a-z0-9]/gi, '');
  const s = env.PUSH && id ? await env.PUSH.get('adimg:' + id) : null;
  const m = s && s.match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/);
  if (!m) return new Response('', { status: 404 });
  const bin = atob(m[2]), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return new Response(u, { headers: { 'content-type': m[1], 'cache-control': 'public, max-age=86400' } });
}
