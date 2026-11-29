// نقطة استدعاء يدوية/خارجية (GitHub Actions أو cron-job.org). الجدولة الأساسية تتم عبر Worker في مجلد worker/
import { run } from '../_lib/cron.js';
export async function onRequestGet({ request, env }) {
  if (!env.CRON_KEY) return new Response('{"error":"not configured"}', { status: 503, headers: { 'content-type': 'application/json' } });
  if (new URL(request.url).searchParams.get('key') !== env.CRON_KEY) return new Response('{"error":"forbidden"}', { status: 403, headers: { 'content-type': 'application/json' } });
  return run(env);
}
