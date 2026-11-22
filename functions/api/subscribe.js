import { okEndpoint } from '../_lib/push.js';
const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json' } });
const idOf = async ep => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ep)))].slice(0, 16).map(x => x.toString(16).padStart(2, '0')).join('');
const clean = p => ({
  cats: Array.isArray(p.cats) ? p.cats.slice(0, 20).map(x => String(x).slice(0, 40)) : [],
  authors: Array.isArray(p.authors) ? p.authors.slice(0, 30).map(x => String(x).slice(0, 60)) : [],
  breakingOnly: !!p.breakingOnly, obit: p.obit !== false, quiet: !!p.quiet, qFrom: +p.qFrom | 0, qTo: +p.qTo | 0, qBreak: p.qBreak !== false, tz: Math.max(-720, Math.min(840, +p.tz | 0)),
});
export async function onRequestPost({ request, env }) {
  if (!env.PUSH) return J({ error: 'not configured' }, 503);
  let b; try { b = await request.json(); } catch (e) { return J({ error: 'bad json' }, 400); }
  const s = b && b.sub; if (!s || !okEndpoint(s.endpoint) || !s.keys || !s.keys.p256dh || !s.keys.auth || s.keys.p256dh.length > 100 || s.keys.auth.length > 40) return J({ error: 'bad subscription' }, 400);
  await env.PUSH.put('s:' + await idOf(s.endpoint), JSON.stringify({ sub: { endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth } }, prefs: clean(b.prefs || {}), t: Date.now() }), { expirationTtl: 90 * 86400 });
  return J({ ok: true });
}
export async function onRequestDelete({ request, env }) {
  if (!env.PUSH) return J({ error: 'not configured' }, 503);
  let b; try { b = await request.json(); } catch (e) { return J({ error: 'bad json' }, 400); }
  if (!b || typeof b.endpoint !== 'string') return J({ error: 'bad' }, 400);
  await env.PUSH.delete('s:' + await idOf(b.endpoint)); return J({ ok: true });
}
