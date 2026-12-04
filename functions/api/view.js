// عدّاد القراءة الخاص بالتطبيق (الموقع الأصلي لا يعطي أرقام مشاهدات عبر REST)
const J = (o, s = 200, c = 'no-store') => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', 'cache-control': c } });
const dayKey = off => 'vd:' + new Date(Date.now() + 3 * 3600e3 - off * 864e5).toISOString().slice(0, 10); // بتوقيت السعودية
export async function onRequestPost({ request, env }) {
  if (!env.PUSH) return J({ ok: false }, 503);
  let b; try { b = await request.json(); } catch (e) { return J({ ok: false }, 400); }
  const id = String(+b.id || ''); if (!/^\d{1,9}$/.test(id)) return J({ ok: false }, 400);
  try { const k = dayKey(0), d = (await env.PUSH.get(k, 'json')) || {}; d[id] = (d[id] || 0) + 1; await env.PUSH.put(k, JSON.stringify(d), { expirationTtl: 9 * 86400 }); } catch (e) { return J({ ok: false }, 200); }
  return J({ ok: true });
}
export async function onRequestGet({ env }) { // الأعلى قراءة: اليوم (آخر يومين) والأسبوع
  if (!env.PUSH) return J({ day: [], week: [] });
  const docs = await Promise.all([0, 1, 2, 3, 4, 5, 6].map(i => env.PUSH.get(dayKey(i), 'json')));
  const sum = n => { const m = {}; docs.slice(0, n).forEach(d => d && Object.entries(d).forEach(([k, v]) => m[k] = (m[k] || 0) + v)); return Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([id, n]) => ({ id: +id, n })); };
  return J({ day: sum(2), week: sum(7) }, 200, 'public, max-age=120');
}
