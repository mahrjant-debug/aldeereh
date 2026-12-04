// يعيد صفحة التطبيق (index.html) بعد ضبط وسوم المعاينة (واتساب، تويتر، تيليجرام…) وبيانات جوجل لكل خبر
const SITE = 'https://www.aldeereh.com';
const dec = s => (s || '').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16))).replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&hellip;/g, '…').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const esc = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export async function page({ request, env, params }, kind) {
  const url = new URL(request.url), id = String(params.id || '');
  const shell = () => env.ASSETS.fetch(new Request(url.origin + '/', { headers: request.headers }));
  if (!/^\d{1,9}$/.test(id)) return shell();
  let p;
  try {
    const base = env.WP_BASE || SITE + '/wp-json/wp/v2/';
    const r = await fetch(base + (kind === 'op' ? 'articles/' : 'posts/') + id + '?_embed=wp:featuredmedia,author', { headers: { 'user-agent': 'AldeerehMeta/1.0' }, cf: { cacheTtl: 600, cacheEverything: true } });
    if (!r.ok) return shell(); p = await r.json();
  } catch (e) { return shell(); }
  const res = await shell(); if (!res.ok || !p || !p.title) return res;
  const emb = p._embedded || {}, m = (emb['wp:featuredmedia'] || [])[0] || {}, sz = (m.media_details || {}).sizes || {};
  const title = dec(p.title.rendered), author = ((emb.author || [])[0] || {}).name || (p.yoast_head_json || {}).author || 'أصداء الديرة';
  const desc = (dec((p.excerpt || {}).rendered) || dec((p.content || {}).rendered)).slice(0, 200) || 'أخبار المنيزلة والأحساء أولاً بأول';
  const img = (sz.large || sz.medium_large || {}).source_url || m.source_url || url.origin + '/assets/app-icon-512.png';
  const canon = url.origin + (kind === 'op' ? '/opinion/' : '/news/') + id;
  const ld = JSON.stringify({ '@context': 'https://schema.org', '@type': kind === 'op' ? 'OpinionNewsArticle' : 'NewsArticle', headline: title, image: [img], datePublished: p.date, dateModified: p.modified || p.date, author: { '@type': 'Person', name: author }, publisher: { '@type': 'Organization', name: 'أصداء الديرة', logo: { '@type': 'ImageObject', url: url.origin + '/assets/app-icon-512.png' } }, mainEntityOfPage: canon }).replace(/</g, '\\u003c');
  const out = new HTMLRewriter()
    .on('title', { element(e) { e.setInnerContent(title + ' — أصداء الديرة'); } })
    .on('meta[name="description"]', { element(e) { e.setAttribute('content', desc); } })
    .on('meta[property="og:type"]', { element(e) { e.setAttribute('content', 'article'); } })
    .on('meta[property="og:title"]', { element(e) { e.setAttribute('content', title); } })
    .on('meta[property="og:description"]', { element(e) { e.setAttribute('content', desc); } })
    .on('meta[property="og:image"]', { element(e) { e.setAttribute('content', img); } })
    .on('head', { element(e) { e.append(`<meta property="og:url" content="${esc(canon)}"><meta property="og:locale" content="ar_AR"><meta property="article:published_time" content="${esc(p.date || '')}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(desc)}"><meta name="twitter:image" content="${esc(img)}"><link rel="canonical" href="${esc(canon)}"><script type="application/ld+json">${ld}</script>`, { html: true }); } })
    .transform(res);
  const h = new Headers(out.headers); h.set('cache-control', 'public, max-age=300'); h.set('content-type', 'text/html; charset=utf-8');
  return new Response(out.body, { status: 200, headers: h });
}
