// إدارة الإعلانات والرعاة (للإدارة فقط، مفتاح CRON_KEY)
import { live } from './ads.js';
const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const auth = (r, env) => { const k = r.headers.get('x-key') || ''; return !!env.CRON_KEY && k.length === env.CRON_KEY.length && k === env.CRON_KEY; };
const clip = (s, n) => String(s || '').trim().slice(0, n);
const date = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '') ? s : '';
export async function onRequestGet({ request, env }) {
  if (!env.PUSH) return J({ error: 'not configured' }, 503); if (!auth(request, env)) return J({ error: 'forbidden' }, 403);
  const l = await env.PUSH.list({ prefix: 'ad:', limit: 100 });
  const ads = (await Promise.all(l.keys.map(async k => { const a = await env.PUSH.get(k.name, 'json'); if (!a) return null; const st = (await env.PUSH.get('st:' + a.id, 'json')) || { i: 0, c: 0 }; return { ...a, i: st.i, c: st.c, live: live(a), img: '/api/ad-img?id=' + a.id + '&v=' + (a.v || 0) }; }))).filter(Boolean).sort((a, b) => b.t - a.t);
  return J({ ads });
}
export async function onRequestPost({ request, env }) {
  if (!env.PUSH) return J({ error: 'not configured' }, 503); if (!auth(request, env)) return J({ error: 'forbidden' }, 403);
  let b; try { b = await request.json(); } catch (e) { return J({ error: 'bad json' }, 400); }
  const id = b.id ? String(b.id).replace(/[^a-z0-9]/gi, '') : Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  const old = b.id ? await env.PUSH.get('ad:' + id, 'json') : null;
  if (b.id && !old) return J({ error: 'not found' }, 404);
  const slot = ['sponsor', 'article'].includes(b.slot) ? b.slot : 'strip', link = clip(b.link, 500);
  if (!/^https?:\/\//i.test(link)) return J({ error: 'الرابط يجب أن يبدأ بـ https://' }, 400);
  if (slot === 'sponsor' && !clip(b.cat, 60)) return J({ error: 'اختر القسم' }, 400);
  const num = (x, lo, hi) => Math.max(lo, Math.min(hi, Math.round(+x || 0)));
  const text = clip(b.text, 220);
  if (slot === 'article' && !b.img && !(old && old.v) && !text) return J({ error: 'أضف صورة أو نصاً للإعلان' }, 400);
  const rec = { id, t: old ? old.t : Date.now(), v: old ? old.v : 0, delay: slot === 'article' ? num(b.delay, 0, 300) : 0, dur: slot === 'article' ? num(b.dur, 0, 300) : 0, w: slot === 'article' ? num(b.w, 0, 1200) : 0, h: slot === 'article' ? num(b.h, 0, 1200) : 0, text: slot === 'article' ? text : '', btn: slot === 'article' ? clip(b.btn, 30) : '', title: clip(b.title, 100) || 'إعلان', link, slot, cat: slot === 'sponsor' ? clip(b.cat, 60) : '', sponsor: clip(b.sponsor, 60), start: date(b.start), end: date(b.end), on: b.on !== false };
  if (b.img) {
    if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(b.img) || b.img.length > 3e6) return J({ error: 'الصورة غير صالحة أو كبيرة' }, 400);
    await env.PUSH.put('adimg:' + id, b.img); rec.v = (rec.v || 0) + 1;
  } else if (!old && slot !== 'article') return J({ error: 'أضف صورة الإعلان' }, 400);
  await env.PUSH.put('ad:' + id, JSON.stringify(rec));
  return J({ ok: true, id });
}
export async function onRequestDelete({ request, env }) {
  if (!env.PUSH) return J({ error: 'not configured' }, 503); if (!auth(request, env)) return J({ error: 'forbidden' }, 403);
  const id = (new URL(request.url).searchParams.get('id') || '').replace(/[^a-z0-9]/gi, ''); if (!id) return J({ error: 'bad' }, 400);
  await Promise.all(['ad:', 'adimg:', 'st:'].map(p => env.PUSH.delete(p + id))); return J({ ok: true });
}
