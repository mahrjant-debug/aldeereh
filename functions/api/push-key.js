export async function onRequestGet({ env }) {
  const H = { 'content-type': 'application/json', 'cache-control': 'public, max-age=300' };
  if (!env.VAPID_PUBLIC || !env.VAPID_PRIVATE || !env.PUSH) return new Response('{"key":null}', { status: 503, headers: { 'content-type': 'application/json' } });
  return new Response(JSON.stringify({ key: env.VAPID_PUBLIC }), { headers: H });
}
