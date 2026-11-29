// استقبال أخبار القرّاء ("بلّغ عن خبر"): يخزّنها في KV للمراجعة من /admin وينبّه الإدارة بإشعار
import { idOf, sendPush } from '../_lib/push.js';
const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const CATS = ['أخبار منيزلاوية', 'أفراح ومسرات', 'الأحداث والوفايات', 'رياضة', 'تعليم', 'وظائف وتسجيلات', 'أخرى'];
const clip = (s, n) => String(s || '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, n);

export async function onRequestPost({ request, env, waitUntil }) {
  if (!env.PUSH) return J({ error: 'الخدمة غير مفعّلة' }, 503);
  if (+(request.headers.get('content-length') || 0) > 4.5e6) return J({ error: 'حجم الصور كبير' }, 413);
  let b; try { b = await request.json(); } catch (e) { return J({ error: 'طلب غير صالح' }, 400); }
  if (b.website) return J({ ok: true, id: 'ok' }); // فخ للروبوتات
  const title = clip(b.title, 140), text = clip(b.text, 3000);
  if (title.length < 5 || text.length < 10) return J({ error: 'اكتب عنواناً وتفاصيل كافية' }, 400);
  const imgs = (Array.isArray(b.images) ? b.images : []).slice(0, 4).filter(x => typeof x === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(x) && x.length < 1.2e6);
  // حدّ للمرسل الواحد: ٥ أخبار في الساعة
  const ip = request.headers.get('cf-connecting-ip') || 'x', rk = 'r:' + await idOf(ip + (env.CRON_KEY || '')), n = +(await env.PUSH.get(rk) || 0);
  if (n >= 5) return J({ error: 'أرسلت أخباراً كثيرة، حاول بعد قليل' }, 429);
  await env.PUSH.put(rk, String(n + 1), { expirationTtl: 3600 });
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const rec = { id, t: Date.now(), title, text, cat: CATS.includes(b.cat) ? b.cat : 'أخرى', name: clip(b.name, 60), phone: clip(b.phone, 20).replace(/[^\d+]/g, ''), loc: clip(b.loc, 60), images: imgs };
  await env.PUSH.put('n:' + id, JSON.stringify(rec), { expirationTtl: 30 * 86400 });
  // تنبيه الإدارة
  if (env.VAPID_PUBLIC && env.VAPID_PRIVATE) {
    const p = (async () => { const l = await env.PUSH.list({ prefix: 'a:', limit: 10 }); await Promise.all(l.keys.map(async k => { const r = await env.PUSH.get(k.name, 'json'); if (!r) return; try { const st = await sendPush(r.sub, { t: 'خبر من قارئ: ' + title, c: 'الإدارة', u: '/admin', id: 'n' + id, k: 0 }, env, true); if (st === 404 || st === 410) await env.PUSH.delete(k.name); } catch (e) {} })); })();
    waitUntil ? waitUntil(p) : await p;
  }
  return J({ ok: true, id });
}
