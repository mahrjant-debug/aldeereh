// Worker مجدول: يفحص الأخبار الجديدة كل دقيقة ويرسل الإشعارات (نفس المنطق المستخدم في /api/cron)
import { run } from '../../functions/_lib/cron.js';
export default {
  async scheduled(event, env, ctx) { ctx.waitUntil(run(env).then(r => r.text()).then(t => console.log(t)).catch(e => console.log('cron error', String(e)))); },
  async fetch() { return new Response('aldeereh-push worker'); },
};
