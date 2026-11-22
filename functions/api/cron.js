// يُستدعى بشكل دوري (GitHub Actions أو cron-job.org): يفحص الأخبار الجديدة ويرسل الإشعارات للمشتركين
import { sendPush } from '../_lib/push.js';
const SITE = 'https://www.aldeereh.com', BATCH = 20;
const nk = s => (s || '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, '').replace(/^ال/, '');
const BRK = /(^|[\s|:：\-–—«(\[])عاجل($|[\s|:：\-–—»)\].،])/;
const dec = s => (s || '').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16))).replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/<[^>]+>/g, '').trim();
const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json' } });
const get = async u => { const r = await fetch(SITE + '/wp-json/wp/v2/' + u, { headers: { 'user-agent': 'AldeerehPush/1.0' } }); if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); };

function item(p, kind) {
  const emb = p._embedded || {}, terms = (emb['wp:term'] || [])[0] || [], tags = (emb['wp:term'] || [])[1] || [], m = (emb['wp:featuredmedia'] || [])[0] || {}, sz = (m.media_details || {}).sizes || {};
  const raw = dec((p.title || {}).rendered), cats = terms.map(t => dec(t.name));
  const brk = BRK.test(raw) || tags.some(t => dec(t.name) === 'عاجل') || cats.some(c => /^(عاجل|الأخبار العاجلة)$/.test(c)) || (p.categories || []).includes(8953);
  const author = ((emb.author || [])[0] || {}).name || '';
  return { id: p.id, kind, title: raw.replace(/^\s*[\[(«]?\s*عاجل\s*[\])»]?\s*[:：|\-–—.]*\s*/, '').trim() || raw, cat: kind === 'op' ? 'مقال · ' + author : (cats[0] || ''), keys: cats.map(nk), author, brk, obit: /ذمة الله|رحمة الله|الرفيق الأعلى/.test(raw), img: (sz.medium_large || sz.large || sz.medium || {}).source_url || m.source_url || '', url: (kind === 'op' ? '/opinion/' : '/news/') + p.id };
}
function wants(pr, it, nowMin) {
  if (it.obit && pr.obit === false) return false;
  if (it.kind === 'op') { if (it.brk) return true; if (pr.breakingOnly) return false; return pr.authors.includes(it.author) || pr.cats.includes('مقالات'); }
  if (pr.breakingOnly && !it.brk) return false;
  if (!it.brk && !pr.cats.some(c => it.keys.some(k => k.includes(nk(c)) || nk(c).includes(k)))) return false;
  if (pr.quiet) { const h = Math.floor((((nowMin + pr.tz) % 1440) + 1440) % 1440 / 60), a = pr.qFrom, b = pr.qTo, inQ = a > b ? (h >= a || h < b) : (h >= a && h < b); if (inQ && !(it.brk && pr.qBreak)) return false; }
  return true;
}

export async function onRequestGet({ request, env }) {
  const u = new URL(request.url);
  if (!env.PUSH || !env.VAPID_PUBLIC || !env.VAPID_PRIVATE || !env.CRON_KEY) return J({ error: 'not configured' }, 503);
  if (u.searchParams.get('key') !== env.CRON_KEY) return J({ error: 'forbidden' }, 403);
  let job = await env.PUSH.get('job', 'json');
  if (!job) {
    const Q = '?per_page=6&_embed=wp:term,wp:featuredmedia,author&orderby=date&order=desc';
    const [posts, arts] = await Promise.all([get('posts' + Q), get('articles' + Q).catch(() => [])]);
    const last = await env.PUSH.get('last', 'json');
    const top = (a) => a.reduce((m, p) => Math.max(m, p.id), 0);
    if (!last) { await env.PUSH.put('last', JSON.stringify({ p: top(posts), a: top(arts) })); return J({ init: true }); }
    const fresh = [...posts.filter(p => p.id > last.p).map(p => item(p, 'news')), ...arts.filter(p => p.id > last.a).map(p => item(p, 'op'))].sort((a, b) => a.id - b.id).slice(-4);
    await env.PUSH.put('last', JSON.stringify({ p: Math.max(last.p, top(posts)), a: Math.max(last.a, top(arts)) }));
    if (!fresh.length) return J({ new: 0, more: false });
    job = { items: fresh, cursor: null, sent: 0 };
  }
  const now = new Date(), nowMin = now.getUTCHours() * 60 + now.getUTCMinutes();
  const page = await env.PUSH.list({ prefix: 's:', limit: BATCH, cursor: job.cursor || undefined });
  let sent = 0, gone = 0;
  await Promise.all(page.keys.map(async k => {
    const rec = await env.PUSH.get(k.name, 'json'); if (!rec) return;
    for (const it of job.items) {
      if (!wants(rec.prefs, it, nowMin)) continue;
      try { const st = await sendPush(rec.sub, { t: it.title, c: it.cat, u: it.url, i: it.img, id: it.id, k: it.brk ? 1 : 0 }, env, it.brk); if (st === 404 || st === 410) { await env.PUSH.delete(k.name); gone++; break; } if (st < 300) sent++; } catch (e) {}
    }
  }));
  job.sent += sent;
  if (page.list_complete) { await env.PUSH.delete('job'); return J({ done: true, items: job.items.length, sent: job.sent, more: false }); }
  job.cursor = page.cursor; await env.PUSH.put('job', JSON.stringify(job), { expirationTtl: 3600 });
  return J({ more: true, sent: job.sent });
}
