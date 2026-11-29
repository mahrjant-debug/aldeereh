// التقرير الأسبوعي للإدارة: GET آخر تقرير، POST إنشاء تقرير الآن (مفتاح CRON_KEY)
import { buildReport } from '../_lib/report.js';
const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const auth = (r, env) => { const k = r.headers.get('x-key') || ''; return !!env.CRON_KEY && k.length === env.CRON_KEY.length && k === env.CRON_KEY; };
export async function onRequestGet({ request, env }) { if (!env.PUSH) return J({ error: 'x' }, 503); if (!auth(request, env)) return J({ error: 'forbidden' }, 403); return J({ report: await env.PUSH.get('report:latest', 'json') }); }
export async function onRequestPost({ request, env }) { if (!env.PUSH) return J({ error: 'x' }, 503); if (!auth(request, env)) return J({ error: 'forbidden' }, 403); try { return J({ report: await buildReport(env) }); } catch (e) { return J({ error: 'تعذّر جلب بيانات الموقع' }, 502); } }
