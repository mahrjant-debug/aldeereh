/* WordPress parsers (from the original prototype) */
/* ---- نص الخبر الغني: الروابط تعمل، ويُستخرج يوتيوب و X ليُعرضا داخل الخبر ---- */
const _eh=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const _okUrl=u=>{try{const x=new URL(u,'https://www.aldeereh.com');return /^https?:$/.test(x.protocol)?x.href:'';}catch(e){return '';}};
const _linkText=(t)=>{ // يحوّل الروابط المكتوبة كنص إلى روابط فعّالة
  let out='',last=0; const re=/https?:\/\/[^\s<>"'،؛]+/g; let m;
  while((m=re.exec(t))){ let u=m[0],tail=''; const mm=u.match(/[.,;:!?)\]»،؛]+$/); if(mm){tail=mm[0];u=u.slice(0,-tail.length);} const h=_okUrl(u.replace(/&amp;/g,'&'));
    out+=_eh(t.slice(last,m.index)); out+=h?`<a class="xl" dir="ltr" href="${_eh(h)}" target="_blank" rel="noopener noreferrer">${_eh(u)}</a>`+_eh(tail):_eh(m[0]); last=m.index+m[0].length; }
  return out+_eh(t.slice(last));
};
const _rich=n=>{ let o='';
  n.childNodes.forEach(c=>{
    if(c.nodeType===3){o+=_linkText(c.nodeValue.replace(/\s+/g,' '));return;}
    if(c.nodeType!==1)return; const tg=c.tagName.toLowerCase();
    if(tg==='br'){o+='<br>';return;}
    if(tg==='a'){const h=_okUrl(c.getAttribute('href')||''); const inner=c.textContent.trim()?_rich(c):_eh(h); o+=h?`<a class="xl" href="${_eh(h)}" target="_blank" rel="noopener noreferrer">${/^https?:/i.test(c.textContent.trim())?_eh(c.textContent.trim()):inner}</a>`:inner;return;}
    if(/^(strong|b|em|i|u)$/.test(tg)){o+=`<${tg}>${_rich(c)}</${tg}>`;return;}
    if(tg==='script'||tg==='style'||tg==='iframe')return; o+=_rich(c);
  }); return o;
};
const _embeds=doc=>{ // روابط يوتيوب و X داخل المحتوى (روابط أو نص أو iframe)
  const urls=[...doc.querySelectorAll('a[href],iframe[src]')].map(e=>e.getAttribute('href')||e.getAttribute('src')); (doc.body.textContent.match(/https?:\/\/[^\s<>"'،؛]+/g)||[]).forEach(u=>urls.push(u));
  const seen=new Set(),list=[];
  urls.forEach(u=>{ let x; try{x=new URL(u,'https://www.aldeereh.com');}catch(e){return;} const h=x.hostname.replace(/^(www|m|mobile)\./,''); let id='';
    if(h==='youtu.be')id=x.pathname.slice(1).split('/')[0]; else if(/^(youtube\.com|youtube-nocookie\.com)$/.test(h)){id=x.searchParams.get('v')||((x.pathname.match(/^\/(?:live|shorts|embed|v)\/([\w-]{11})/)||[])[1])||'';}
    if(/^[\w-]{11}$/.test(id)){if(!seen.has('y'+id)){seen.add('y'+id);list.push({t:'yt',id});} return;}
    if(/^(x\.com|twitter\.com)$/.test(h)){const m=x.pathname.match(/\/status(?:es)?\/(\d+)/); if(m&&!seen.has('x'+m[1])){seen.add('x'+m[1]);list.push({t:'x',id:m[1],url:'https://x.com'+x.pathname.replace(/\/photo\/\d+$/,'')});}}
  });
  return list.slice(0,4);
};
function fromWP(p){
    const dec=s=>{const t=document.createElement('textarea');t.innerHTML=s||'';return t.value;};
    const emb=p._embedded||{}; const m=(emb['wp:featuredmedia']||[])[0]||{}; const sz=(m.media_details||{}).sizes||{};
    const doc=new DOMParser().parseFromString((p.content||{}).rendered||'','text/html');
    const pEls=[...doc.querySelectorAll('p')].filter(x=>x.textContent.replace(/\s+/g,' ').trim().length>1);
    let paras=pEls.map(x=>x.textContent.replace(/\s+/g,' ').trim()), parasH=pEls.map(_rich);
    if(!paras.length){paras=doc.body.textContent.split(/\n+/).map(t=>t.trim()).filter(Boolean); parasH=paras.map(_linkText);}
    const embeds=_embeds(doc);
    const featured=m.source_url||''; const base=u=>(u||'').replace(/-\d+x\d+(?=\.\w+$)/,'').replace(/-scaled(?=\.\w+$)/,'');
    const seenG=new Set([base(featured)]); const gallery=[];
    doc.querySelectorAll('img').forEach(im=>{
      let src=im.getAttribute('data-src')||im.getAttribute('data-lazy-src')||im.getAttribute('src')||'';
      const ss=im.getAttribute('srcset')||im.getAttribute('data-srcset');
      if(ss){const best=ss.split(',').map(x=>x.trim().split(/\s+/)).map(([u,w])=>({u,w:parseInt(w)||0})).sort((a,b)=>b.w-a.w)[0];if(best&&best.u)src=best.u;}
      if(!/wp-content\/uploads/.test(src)||/emoji|gravatar|avatar/.test(src))return;
      const b=base(src); if(seenG.has(b))return; seenG.add(b);
      let th=src; const sm=ss&&ss.split(',').map(x=>x.trim().split(/\s+/)).map(([u,w])=>({u,w:parseInt(w)||0})).filter(x=>x.w>=300).sort((a,b)=>a.w-b.w)[0]; if(sm)th=sm.u;
      gallery.push({src,th});
    });
    const cats=((emb['wp:term']||[])[0]||[]).map(t=>dec(t.name));
    const keys=cats.map(nk);
    const match=CATS.find(c=>keys.some(k=>k.includes(nk(c.n))||nk(c.n).includes(k)));
    const rawT=dec((p.title||{}).rendered).trim(); if(!rawT)return null;
    const tags=((emb['wp:term']||[])[1]||[]).map(t=>dec(t.name).trim());
    const isBrk=BRK.test(rawT)||tags.includes('عاجل')||cats.some(c=>/^(عاجل|الأخبار العاجلة)$/.test(c.trim()))||(p.categories||[]).includes(8953);
    const title=rawT.replace(/^\s*[\[(«]?\s*عاجل\s*[\])»]?\s*[:：|\-–—.]*\s*/,'').trim()||rawT;
    const ex=new DOMParser().parseFromString((p.excerpt||{}).rendered||'','text/html').body.textContent.trim();
    const sub=dec(p.subtitle||(p.acf&&(p.acf.subtitle||p.acf.sub_title))||(p.meta&&(p.meta.subtitle||p.meta.sub_title))||'').replace(/<[^>]+>/g,'').trim();
    return norm({id:p.id,modified:p.modified,title,subtitle:sub||(FALLBACK.find(f=>f.id===p.id)||{}).subtitle||'',excerpt:ex,paras,parasH,embeds,gallery,full:!!((p.content||{}).rendered),commentsClosed:p.comment_status==='closed',date:p.date,link:p.link,
      img:(sz.large||sz.medium_large||{}).source_url||m.source_url||'',thumb:(sz.medium||sz.thumbnail||{}).source_url||m.source_url||'',
      cat:match?match.n:(cats[0]||'أخبار'),catKeys:keys,cids:(p.categories||[]),author:((emb.author||[])[0]||{}).name||((p.yoast_head_json||{}).author)||'أصداء الديرة',views:+(p.views||p.post_views||(p.meta&&(p.meta.views||p.meta.post_views_count))||((FALLBACK.find(f=>f.id===p.id)||{}).views)||0),breaking:isBrk});
  }
function parseObit(x){
    const dec=s=>{const t=document.createElement('textarea');t.innerHTML=s||'';return t.value;};
    const title=dec((x.title||{}).rendered).trim();
    if(!/ذمة الله|رحمة الله|الرفيق الأعلى|وفاة|توفي/.test(title))return null;
    const html=((x.content||{}).rendered||'').replace(/<br\s*\/?>/gi,'\n').replace(/<\/p>/gi,'\n');
    const text=new DOMParser().parseFromString(html,'text/html').body.textContent;
    const lines=text.split(/\n+/).map(t=>t.replace(/\s+/g,' ').trim()).filter(t=>t.length>2);
    const body=lines.filter(l=>!/تتقدم|للإبلاغ|^0\d{8,}/.test(l));
    const female=/الحاجة|الشابة|الطفلة|السيدة|انتقلت|ستُشيع|ستشيع/.test(title+' '+text.slice(0,200));
    const nm=(title.match(/«([^»]+)»/)||[])[1]||title.replace(/في ذمة الله|تحديث\d*\s*:|محدّث\s*:/g,'').trim();
    const pre=(title.match(/(الحاجة|الحاج|الشابة|الشاب|الطفلة|الطفل|الأستاذة|الأستاذ|السيدة|السيد|سماحة)/)||[])[1]||'';
    const funeral=body.find(l=>/يُشيع|يشيع|ستُشيع|ستشيع|سيُشيع|تشييع|الدفن|مثوا/.test(l))||'';
    const time=(funeral.match(/(?:الساعة\s*)?[\d٠-٩]{1,2}[:٫][\d٠-٩]{2}\s*(?:عصراً|عصرا|ليلاً|ليلا|صباحاً|صباحا|ظهراً|ظهرا|مساءً|مساء)?/)||funeral.match(/بعد صلاة (?:الظهر|العصر|المغرب|العشاء|الفجر)/)||[])[0]||'';
    const place=(funeral.match(/(مقبرة[^،.\n]*|بقيع[^،.\n]*)/)||[])[1]||'';
    const cond=body.filter(l=>/عزاء|العزاء/.test(l)&&!/التعازي/.test(l));
    const ct=cond.join(' ');
    const both=(ct.match(/في ([^،.]*?)\s*،?\s*للرجال وللنساء/)||ct.match(/للرجال وللنساء[^،.]*?في ([^،.]+)/)||[])[1];
    const men=both||(ct.match(/(?:للرجال|عزاء الرجال:?)\s*(?:في\s*)?([^،.\n]+?)(?=،|\.|$|\s+وللنساء|\s+للنساء|\s+عزاء)/)||[])[1]||'';
    const women=both||(ct.match(/(?:للنساء|عزاء النساء:?)\s*(?:في\s*)?([^،.\n]+?)(?=،|\.|$|\s+عزاء)/)||[])[1]||'';
    const days=(ct.match(/(ثلاثة|يومين|يوم واحد|أربعة|خمسة)\s*أيام?/)||[])[0]||'';
    const age=(Date.now()-Date.parse(x.date))/864e5;
    const n=Math.max(1,Math.floor(age)+1);
    return {id:x.id,title,name:nm.replace(/^(الحاج|الحاجة|الشاب|الشابة|الطفل|الطفلة)\s*-?\s*/,'').replace(/\s*-\s*/,' – ').trim(),pre,female,date:x.date,link:x.link,
      funeral,time:time.trim(),place:place.trim(),men:men.trim(),women:women.trim(),days,cond,active:age<=3.2,dayN:n,
      closed:x.comment_status==='closed',paras:body};
  }
