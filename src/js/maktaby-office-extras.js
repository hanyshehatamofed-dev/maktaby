/* MAKTABY office extras: task details/print, client timeline, reminders, my tasks, WhatsApp sending. Classic script, loaded right after renderer.js (moved out of renderer.js to keep it small). */
/* ===== Task details + print (added Nov 27) ===== */
;(function(){
 const WITH_DETAILS=true,WITH_PRINT=true;
 const X=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const norm=s=>String(s==null?'':s).replace(/\s+/g,' ').trim();
 const lst=v=>(Array.isArray(v)?v:[v]).filter(Boolean).join('، ');
 const clientsOf=x=>lst(Array.isArray(x.clients)&&x.clients.length?x.clients:[x.client]);
 function annFor(x){if(x.source!=='الإعلانات')return null;const m=/رقم\s+(.+)$/.exec(String(x.task||''));const n=m?m[1].trim():'';return (db.announcements||[]).find(a=>a&&String(a.number||'—')===n&&(a.court||'')===(x.court||'')&&(a.client||'')===(x.client||''))||null}
 function caseFor(x){const id=x.sourceCaseId;const all=[...(db.cases||[]),...(db.caseArchive||[])];if(id)return all.find(c=>c&&String(c.caseId||c.id||'')===String(id))||null;if(x.source==='جلسة الغد')return (db.cases||[]).find(c=>c&&c.court===x.court&&c.client===x.client&&c.date===x.date)||null;return null}
 function sections(x){
  const a=annFor(x),c=caseFor(x),S=[];
  const add=(arr,l,v)=>{v=norm(Array.isArray(v)?lst(v):v);if(v)arr.push([l,v])};
  const t=[];add(t,'المهمة',x.task);add(t,'التصنيف',x.kind);add(t,'تاريخ الاستحقاق',x.date);add(t,'الأولوية',x.priority);add(t,'الحالة',x.status);add(t,'المسؤول',x.assignee);add(t,'المصدر',x.source||'يدوي');
  if(!a&&!c){add(t,'الموكل',clientsOf(x));add(t,'الفرع',x.branch);add(t,'المحكمة',x.court);add(t,'رقم القضية',x.caseNumber);add(t,'نوع القضية',x.caseType);add(t,'الموضوع',x.subject);add(t,'الدائرة',x.circuit);add(t,'المقر',x.venue);add(t,'الرول',x.roll);add(t,'تاريخ الجلسة',x.sessionDate)}
  add(t,'ملاحظات',x.notes||x.note);add(t,'تاريخ الإنجاز',x.completionDate);add(t,'ما تم',x.completionNote);
  S.push(['بيانات المهمة',t]);
  if(a){const s=[];add(s,'رقم الإعلان',a.number);add(s,'نوع الإعلان',a.kind);add(s,'الموكل',a.client);add(s,'الفرع',a.branch);add(s,'المحكمة',a.court);add(s,'المحضرون',a.bailiff);add(s,'تاريخ التسليم للمحضرين',a.deliveryDate);add(s,'تاريخ الجلسة',a.session);add(s,'تاريخ الاستلام الفعلي',a.receivedDate);add(s,'من استلم الإعلان',a.receivedBy);add(s,'ملاحظات',a.notes);S.push(['بيانات الإعلان',s])}
  if(c){const s=[];add(s,'الموكلون',Array.isArray(c.clients)&&c.clients.length?c.clients:c.client);add(s,'صفة الموكل',c.clientRole);add(s,'الخصوم',Array.isArray(c.opponents)&&c.opponents.length?c.opponents:c.opponent);add(s,'المحكمة',c.court);add(s,'رقم القضية',c.number);add(s,'نوع القضية',c.caseType);add(s,'الموضوع',c.subject);add(s,'الدائرة',c.circuit);add(s,'المقر',c.venue);add(s,'الرول',c.roll);add(s,'تاريخ الجلسة',c.date);add(s,'الإجراء المطلوب',c.action);add(s,'نتيجة / قرار الجلسة',c.result);add(s,'المسؤول',c.assignee);add(s,'الفرع',c.branch);add(s,'ملاحظات',c.notes);S.push(['بيانات القضية / الجلسة',s])}
  return S;
 }
 const gridHtml=S=>S.map(([h,r])=>`<div class="mkd-sec"><h3>${X(h)}</h3><div class="mkd-grid">${r.map(([l,v])=>`<div class="mkd-f"><span>${X(l)}</span><b>${X(v)}</b></div>`).join('')}</div></div>`).join('');
 const CSS=`.mkd-sec{margin:0 0 12px}.mkd-sec h3{margin:0 0 6px;font-size:14px;color:#8a6a1f;border-bottom:1px solid #e3d3a8;padding-bottom:3px}.mkd-grid{display:grid;grid-template-columns:1fr 1fr;gap:6px 14px}.mkd-f{display:flex;gap:6px;font-size:13px;line-height:1.7}.mkd-f span{color:#6b7a8c;min-width:105px}.mkd-f b{font-weight:600;color:#17283b;word-break:break-word}`;
 let LIST=[];
 function key(date,task,client){return [date,task,client].map(norm).join('|')}
 function decorate(){
  const folders=document.querySelectorAll('.task-folder');if(!folders.length)return;
  let list=[];try{list=tasks()||[]}catch(_){return}
  LIST=list;const used=new Set();
  folders.forEach(f=>{
   f.querySelectorAll('tbody tr').forEach(tr=>{
    const act=tr.querySelector('td.task-row-actions');if(!act)return;
    const date=tr.children[0]?.textContent,task=tr.querySelector('.tasks-task-cell b')?.textContent,client=tr.children[2]?.textContent;
    const k=key(date,task,client);let idx=-1;
    for(let i=0;i<list.length;i++){if(used.has(i))continue;const x=list[i];if(key(x.date||'—',x.task||'—',clientsOf(x)||'—')===k){idx=i;break}}
    if(idx<0)return;used.add(idx);tr.dataset.mkTask=idx;
    if(WITH_DETAILS&&!act.querySelector('.mk-det-btn')){const b=document.createElement('button');b.type='button';b.className='btn light mk-det-btn';b.textContent='تفاصيل';b.onclick=()=>window.mkTaskDetails(idx);act.prepend(b)}
   });
   if(WITH_PRINT){const box=f.querySelector('.task-folder-content');if(box&&!box.querySelector('.mk-print-bar')){const d=document.createElement('div');d.className='mk-print-bar';d.style.cssText='display:flex;justify-content:flex-start;padding:6px 0';const b=document.createElement('button');b.type='button';b.className='btn light';b.textContent='🖨 طباعة مهام هذا المكان بكل التفاصيل';b.onclick=()=>window.mkPrintTasks(f);d.append(b);box.prepend(d)}}
  });
 }
 window.mkTaskDetails=function(idx){
  const x=LIST[idx];if(!x)return;document.getElementById('mkTaskDetailsModal')?.remove();
  const o=document.createElement('div');o.id='mkTaskDetailsModal';o.style.cssText='position:fixed;inset:0;z-index:10050;background:rgba(10,20,35,.6);display:flex;align-items:flex-start;justify-content:center;padding:4vh 12px;overflow:auto';
  o.innerHTML=`<style>${CSS}@media(max-width:640px){.mkd-grid{grid-template-columns:1fr}}</style><div dir="rtl" style="width:min(820px,100%);background:var(--bg,#fff);border-radius:14px;padding:18px;box-shadow:0 20px 60px #0005"><div style="display:flex;justify-content:space-between;gap:10px;align-items:center;margin-bottom:12px"><h2 style="margin:0;font-size:18px">تفاصيل المهمة</h2><span><button class="btn light" type="button" data-p>🖨 طباعة</button> <button class="btn danger" type="button" data-c>إغلاق ×</button></span></div>${gridHtml(sections(x))}</div>`;
  document.body.append(o);o.querySelector('[data-c]').onclick=()=>o.remove();o.addEventListener('click',e=>{if(e.target===o)o.remove()});
  o.querySelector('[data-p]').onclick=()=>printDoc('تفاصيل مهمة',[{name:'',rows:[x]}],null);
 };
 function printDoc(title,groups,sub){
  const blocks=groups.map(g=>{const name=g.name,rows=g.rows;return `<section class="grp">${name?`<h1>${X(name)} <small>(${rows.length} مهمة)</small></h1>`:''}${rows.map((x,i)=>`<article class="tk"><div class="tkh"><b>${i+1}. ${X(x.task||'—')}</b><span>${X(x.date||'')} · ${X(x.status||'')}</span></div>${gridHtml(sections(x))}</article>`).join('')}</section>`}).join('');
  const html=`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${X(title)}</title><style>@page{size:A4;margin:12mm}body{font-family:Tahoma,Arial,sans-serif;color:#17283b;margin:0}.top{text-align:center;border-bottom:2px solid #c49a45;padding-bottom:6px;margin-bottom:10px}.top h2{margin:0;font-size:17px}.top div{font-size:12px;color:#556}.grp{page-break-after:always}.grp:last-child{page-break-after:auto}h1{font-size:16px;margin:6px 0 8px;color:#14283f;border-right:4px solid #c49a45;padding-right:8px}h1 small{color:#778;font-size:12px}.tk{border:1px solid #d8dde4;border-radius:8px;padding:8px 10px;margin:0 0 10px;page-break-inside:avoid}.tkh{display:flex;justify-content:space-between;gap:10px;font-size:14px;margin-bottom:6px;background:#f6f2e6;padding:4px 8px;border-radius:6px}${CSS}</style></head><body><div class="top"><h2>مكتب هاني شحاتة للمحاماة والاستشارات القانونية</h2><div>${X(title)} · طُبع في ${X(new Date().toLocaleDateString('en-GB'))}${sub?' · '+X(sub):''}</div></div>${blocks}</body></html>`;
  const fr=document.createElement('iframe');fr.style.cssText='position:fixed;left:-9999px;width:800px;height:600px';document.body.append(fr);
  const d=fr.contentDocument;d.open();d.write(html);d.close();
  setTimeout(()=>{try{fr.contentWindow.focus();fr.contentWindow.print()}catch(e){alert('تعذر بدء الطباعة')}setTimeout(()=>fr.remove(),60000)},400);
 }
 window.mkPrintTasks=function(folder){
  decorate();
  const folders=[folder];
  const groups=folders.map(f=>({name:f.querySelector('summary b')?.textContent||'',rows:[...f.querySelectorAll('tr[data-mk-task]')].map(tr=>LIST[Number(tr.dataset.mkTask)]).filter(Boolean)})).filter(g=>g.rows.length);
  if(!groups.length)return alert('لا توجد مهام معروضة للطباعة.');
  const q=window.taskSearch?('البحث: '+window.taskSearch):'';
  printDoc(folder?'مهام '+groups[0].name:'قائمة المهام',groups,q);
 };
 window.__mkAfterRenderExtras=(window.__mkAfterRenderExtras||[]);window.__mkAfterRenderExtras.push(function(){try{decorate()}catch(e){console.warn('mk task decorate',e)}});
 try{decorate()}catch(_){}
})();

/* ===== Task print: choose which tasks to print (added Nov 27) ===== */
;(function(){
 const prevPrint=window.mkPrintTasks;if(typeof prevPrint!=='function')return;
 const X=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 window.mkPrintTasks=function(folder){
  if(!folder||!folder.querySelectorAll)return prevPrint.apply(this,arguments);
  const rows=[...folder.querySelectorAll('tr[data-mk-task]')];
  if(!rows.length)return prevPrint.apply(this,arguments);
  const name=folder.querySelector('summary b')?.textContent||'';
  const items=rows.map(tr=>({id:tr.dataset.mkTask,date:(tr.children[0]?.textContent||'').trim(),task:(tr.querySelector('.tasks-task-cell b')?.textContent||'').trim(),client:(tr.children[2]?.textContent||'').trim()}));
  document.getElementById('mkPrintSelModal')?.remove();
  const o=document.createElement('div');o.id='mkPrintSelModal';o.style.cssText='position:fixed;inset:0;z-index:10060;background:rgba(10,20,35,.6);display:flex;align-items:flex-start;justify-content:center;padding:4vh 12px;overflow:auto';
  o.innerHTML=`<div dir="rtl" style="width:min(720px,100%);background:var(--bg,#fff);border-radius:14px;padding:16px;box-shadow:0 20px 60px #0005"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:6px"><h2 style="margin:0;font-size:18px">اختيار المهام للطباعة${name?' · '+X(name):''}</h2><button class="btn danger" type="button" data-c>إغلاق ×</button></div><div style="font-size:12px;color:#667;margin-bottom:8px">كل المهام مختارة. شيل العلامة عن المهمة اللي مش عايز تتطبع.</div><div style="display:flex;gap:8px;align-items:center;margin-bottom:8px;flex-wrap:wrap"><button class="btn light" type="button" data-all>تحديد الكل</button><button class="btn light" type="button" data-none>إلغاء تحديد الكل</button><span data-n style="font-size:13px;color:#445"></span></div><div data-list style="max-height:58vh;overflow:auto;border:1px solid #e1e5ea;border-radius:10px"></div><div style="display:flex;gap:8px;justify-content:flex-start;margin-top:10px"><button class="btn goldbtn" type="button" data-go>🖨 طباعة المختار بكل التفاصيل</button></div></div>`;
  document.body.append(o);
  const list=o.querySelector('[data-list]');
  items.forEach(it=>{const l=document.createElement('label');l.style.cssText='display:flex;gap:10px;align-items:center;padding:7px 10px;border-bottom:1px solid #eef0f3;cursor:pointer;font-size:13px';l.innerHTML=`<input type="checkbox" checked data-id="${X(it.id)}" style="width:auto"><span style="min-width:84px;color:#556">${X(it.date)}</span><b style="flex:1">${X(it.task)}</b><span style="color:#667">${X(it.client)}</span>`;list.append(l)});
  const boxes=()=>[...list.querySelectorAll('input[type=checkbox]')];
  const upd=()=>{const n=boxes().filter(b=>b.checked).length;o.querySelector('[data-n]').textContent=n+' من '+items.length+' مهمة مختارة';o.querySelector('[data-go]').disabled=!n};
  list.addEventListener('change',upd);upd();
  o.querySelector('[data-all]').onclick=()=>{boxes().forEach(b=>b.checked=true);upd()};
  o.querySelector('[data-none]').onclick=()=>{boxes().forEach(b=>b.checked=false);upd()};
  o.querySelector('[data-c]').onclick=()=>o.remove();
  o.addEventListener('click',e=>{if(e.target===o)o.remove()});
  o.querySelector('[data-go]').onclick=()=>{
   const chosen=new Set(boxes().filter(b=>b.checked).map(b=>b.dataset.id));if(!chosen.size)return;
   const fake={querySelector:s=>folder.querySelector(s),querySelectorAll:s=>[...folder.querySelectorAll(s)].filter(tr=>!tr.dataset||tr.dataset.mkTask===undefined||chosen.has(tr.dataset.mkTask))};
   o.remove();prevPrint.call(window,fake);
  };
 };
})();

/* ===== Client timeline (internal, added Nov 27) ===== */
;(function(){
 const X=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const nk=s=>(x=>x==='هاني'?'hany shehata':x)(String(s==null?'':s).replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/\s+/g,' ').trim());
 const D=s=>{const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(String(s||''));return m?m[0]:''};
 const short=(s,n)=>{s=String(s==null?'':s).replace(/\s+/g,' ').trim();return s.length>n?s.slice(0,n)+'…':s};
 const TYPES={manual:['يدوية','✍'],case:['قضايا','⚖'],session:['جلسات','📅'],ann:['إعلانات','📨'],task:['مهام','✔'],poa:['توكيلات','📜'],doc:['مستندات','📎']};
 function matcher(name){
  const raw=String(name||'').trim(),key=nk(raw),multi=key.split(' ').length>=2;
  return function(v){
   const arr=(Array.isArray(v)?v:[v]).map(x=>String(x==null?'':x)).filter(Boolean);
   let best='';
   for(const s0 of arr){
    const s=s0.trim();if(!s)continue;
    if(s===raw)return 'exact';
    const k=nk(s);if(k===key){best='norm';continue}
    if(multi&&best!=='norm'&&(k.includes(key)||(k.split(' ').length>=2&&key.includes(k))))best='review';
   }
   return best;
  };
 }
 function build(name){
  const m=matcher(name),ev=[];
  const push=(e,mt)=>{if(mt){e.match=mt;ev.push(e)}};
  const caseInfo=c=>[c.court,c.number?'رقم '+c.number:'',c.circuit,c.opponent?'ضد '+short(Array.isArray(c.opponents)&&c.opponents.length?c.opponents.join('، '):c.opponent,60):''].filter(Boolean).join(' · ');
  const cases=[].concat((db.cases||[]).map(c=>[c,false]),(db.caseArchive||[]).map(c=>[c,true]));
  cases.forEach(([c,arch])=>{
   if(!c)return;const mt=m([c.client].concat(Array.isArray(c.clients)?c.clients:[]));if(!mt)return;
   const info=caseInfo(c);
   (c.history||[]).forEach(h=>{const d=D(h.date);if(!d)return;push({date:d,type:'session',title:'جلسة'+(h.reason?' · '+short(h.reason,60):''),detail:[h.decision?'القرار: '+short(h.decision,120):'',info].filter(Boolean).join(' — ')},mt)});
   if(!arch&&D(c.date))push({date:D(c.date),type:'session',title:'الجلسة الحالية/القادمة'+(c.action?' · '+short(c.action,60):''),detail:[c.result?'النتيجة: '+short(c.result,120):'',info].filter(Boolean).join(' — ')},mt);
   if(!arch&&D(c.decisionReceivedAt))push({date:D(c.decisionReceivedAt),type:'case',title:'استلام قرار الجلسة',detail:info},mt);
   if(arch)push({date:D(c.archiveDate)||D(c.judgmentSessionDate)||D(c.date),type:'case',title:'أرشفة القضية'+(c.result?' · '+short(c.result,60):''),detail:[c.judgmentText?'الحكم: '+short(c.judgmentText,160):'',info].filter(Boolean).join(' — ')},mt);
  });
  [].concat((db.announcements||[]).map(a=>[a,false]),(db.announcementArchive||[]).map(a=>[a,true])).forEach(([a,arch])=>{
   if(!a)return;const mt=m(a.client);if(!mt)return;
   const t=(a.kind||'إعلان')+(a.number?' رقم '+a.number:''),info=[a.court,a.bailiff?'المحضرون: '+a.bailiff:''].filter(Boolean).join(' · ');
   const n0=ev.length;
   if(D(a.deliveryDate))push({date:D(a.deliveryDate),type:'ann',title:'تسليم '+t+' للمحضرين',detail:info},mt);
   if(D(a.receivedDate))push({date:D(a.receivedDate),type:'ann',title:'استلام '+t,detail:[info,a.receivedBy?'استلمه: '+a.receivedBy:''].filter(Boolean).join(' · ')},mt);
   if(D(a.session))push({date:D(a.session),type:'session',title:'جلسة مرتبطة بـ '+t,detail:info},mt);
   if(ev.length===n0)push({date:D(a.archiveDate),type:'ann',title:t+(a.status?' · '+short(a.status,40):''),detail:info},mt);
  });
  [].concat(db.tasks||[],db.taskArchive||[]).forEach(t=>{
   if(!t)return;const mt=m([t.client].concat(Array.isArray(t.clients)?t.clients:[]));if(!mt)return;
   if(D(t.completionDate))push({date:D(t.completionDate),type:'task',title:'إنجاز مهمة: '+short(t.task,80),detail:t.completionNote?'ما تم: '+short(t.completionNote,140):''},mt);
   else push({date:D(t.date),type:'task',title:'مهمة: '+short(t.task,80),detail:[t.status,t.assignee?'المسؤول: '+t.assignee:''].filter(Boolean).join(' · ')},mt);
  });
  const cl=(db.clients||[]).find(c=>c&&c.name===name),cid=cl&&cl.clientId;
  (db.powerOfAttorneys||[]).forEach(p=>{if(!p)return;const mt=(cid&&p.clientId===cid)?'exact':m(p.name);if(!mt)return;push({date:p.year?String(p.year)+'-01-01':'',dateLabel:p.year?String(p.year):'',type:'poa',title:'توكيل'+(p.poaNumber?' رقم '+p.poaNumber:'')+(p.year?' لسنة '+p.year:''),detail:[p.office,p.serial?'مسلسل '+p.serial:''].filter(Boolean).join(' · ')},mt)});
  (db.clientDocuments||[]).forEach(d=>{if(!d)return;const mt=m(d.client_name);if(!mt)return;push({date:D(d.created_at),type:'doc',title:'مستند: '+short(d.file_name,60),detail:d.category||''},mt)});
  const ck=cid||('name:'+nk(name));
  (db.clientTimeline||[]).forEach(x=>{if(!x||x.clientKey!==ck)return;ev.push({date:D(x.date),type:'manual',title:x.title||'',detail:x.details||'',match:'exact',manualId:x.id,clientVisible:!!x.clientVisible})});
  ev.sort((a,b)=>(b.date||'').localeCompare(a.date||''));
  return ev;
 }
 function keyOf(name){const cl=(db.clients||[]).find(c=>c&&c.name===name);return (cl&&cl.clientId)||('name:'+nk(name))}
 const canEdit=()=>typeof canManageOffice==='function'&&canManageOffice();
 async function persist(mutate){const before=JSON.stringify(db.clientTimeline||[]);try{db.clientTimeline=db.clientTimeline||[];mutate(db.clientTimeline);await saveCloudState();await loadCloudState()}catch(e){db.clientTimeline=JSON.parse(before);try{localStorage.setItem(STORAGE_KEY,JSON.stringify(db))}catch(_){}throw e}return true}
 function dupCount(name){const k=nk(name);return (db.clients||[]).filter(c=>c&&nk(c.name)===k).length}
 const CSS='#mkTl .tlc{display:inline-block;padding:3px 10px;margin:0 0 6px 6px;border:1px solid #cfd6df;border-radius:14px;font-size:12px;cursor:pointer;background:#fff}#mkTl .tlc.on{background:#14283f;color:#fff;border-color:#14283f}#mkTl .tle{display:flex;gap:10px;padding:8px 0;border-bottom:1px solid #eef0f3}#mkTl .tld{min-width:92px;font-size:12px;color:#6b7a8c}#mkTl .tli{width:26px;text-align:center}#mkTl .tlt{font-weight:700;font-size:13px}#mkTl .tlx{font-size:12px;color:#556;margin-top:2px}#mkTl .tlw{background:#fff4d6;border-radius:6px;padding:1px 6px;font-size:11px;color:#8a6a1f;margin-right:6px}';
 function fill(box,name){
  const ev=build(name),main=ev.filter(e=>e.match!=='review'),rev=ev.filter(e=>e.match==='review');
  const dup=dupCount(name);let filt='';
  const row=e=>`<div class="tle" ${e.manualId?'data-mid="'+X(e.manualId)+'"':''}><div class="tli">${TYPES[e.type][1]}</div><div class="tld">${X(e.dateLabel||e.date||'بدون تاريخ')}</div><div style="flex:1"><div class="tlt">${X(e.title)}${e.type==='manual'?'<span class="tlw" style="background:#e3f1e6;color:#25693a">يدوي</span>':''}${e.type==='manual'&&e.clientVisible?'<span class="tlw">ظاهر للعميل</span>':''}${e.match==='norm'?'<span class="tlw">اختلاف بسيط في كتابة الاسم</span>':''}${e.match==='review'?'<span class="tlw">اسم مشابه، راجعه</span>':''}</div>${e.detail?`<div class="tlx" style="white-space:pre-wrap">${X(e.detail)}</div>`:''}</div>${e.manualId&&canEdit()?'<div style="display:flex;gap:4px;align-items:flex-start"><button type="button" class="btn light" data-edit="'+X(e.manualId)+'">تعديل</button><button type="button" class="btn light" data-del="'+X(e.manualId)+'">حذف</button></div>':''}</div>`;
  const refreshAll=()=>fill(box,name);
  const openForm=x=>{const f=box.querySelector('[data-form]');if(!f)return;const t0=new Date(),td=t0.getFullYear()+'-'+String(t0.getMonth()+1).padStart(2,'0')+'-'+String(t0.getDate()).padStart(2,'0');
   f.innerHTML=`<div style="border:1px solid #cfd6df;border-radius:10px;padding:10px;margin-bottom:10px;background:#fafbfc"><div style="display:grid;grid-template-columns:150px 1fr;gap:8px"><div><label style="font-size:12px;color:#556">التاريخ</label><input type="date" data-d style="width:100%;padding:7px;border:1px solid #cfd6df;border-radius:8px"></div><div><label style="font-size:12px;color:#556">عنوان قصير</label><input data-t maxlength="120" placeholder="مثال: تم تقديم مذكرة" style="width:100%;padding:7px;border:1px solid #cfd6df;border-radius:8px"></div></div><label style="font-size:12px;color:#556;display:block;margin-top:6px">التفاصيل (اختياري)</label><textarea data-x rows="3" maxlength="2000" style="width:100%;padding:7px;border:1px solid #cfd6df;border-radius:8px;font:inherit"></textarea><label style="display:flex;gap:6px;align-items:center;margin-top:6px;font-size:12px"><input type="checkbox" data-v style="width:auto"> ظاهر للعميل (للمرحلة القادمة، لا يظهر للعميل حاليا)</label><div style="display:flex;gap:8px;margin-top:8px"><button type="button" class="btn goldbtn" data-s>حفظ</button><button type="button" class="btn light" data-c>إلغاء</button></div></div>`;
   f.querySelector('[data-d]').value=(x&&x.date)||td;f.querySelector('[data-t]').value=(x&&x.title)||'';f.querySelector('[data-x]').value=(x&&x.details)||'';f.querySelector('[data-v]').checked=!!(x&&x.clientVisible);
   f.querySelector('[data-c]').onclick=()=>{f.innerHTML=''};
   f.querySelector('[data-s]').onclick=async()=>{const date=f.querySelector('[data-d]').value,title=f.querySelector('[data-t]').value.trim(),details=f.querySelector('[data-x]').value.trim(),vis=f.querySelector('[data-v]').checked;if(!title)return alert('اكتب عنوانا قصيرا للبند.');if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return alert('اختر التاريخ.');
    const btn=f.querySelector('[data-s]');btn.disabled=true;const id=x?x.id:('tl-'+Date.now().toString(36)+Math.random().toString(36).slice(2,8));const who=(typeof currentUser!=='undefined'&&currentUser&&(currentUser.full_name||currentUser.name||currentUser.email))||'';
    try{await persist(a=>{const i=a.findIndex(z=>z.id===id);const rec={id,clientKey:keyOf(name),clientName:name,date,title,details,clientVisible:vis,updatedAt:new Date().toISOString(),updatedBy:who};if(i>=0)a[i]={...a[i],...rec};else a.unshift({...rec,createdAt:rec.updatedAt,createdBy:who})});if(!(db.clientTimeline||[]).some(z=>z.id===id))throw new Error('لم يتم حفظ البند في السحابة. لم يُعتمد.');refreshAll()}catch(e){alert('تعذر الحفظ: '+e.message);btn.disabled=false}};
  };
  const draw=()=>{
   const list=main.filter(e=>!filt||e.type===filt);
   const counts={};main.forEach(e=>counts[e.type]=(counts[e.type]||0)+1);
   box.innerHTML=`<style>${CSS}</style>${dup>1?`<div style="background:#ffe9e6;border-radius:8px;padding:6px 10px;margin-bottom:8px;font-size:12px">⚠ يوجد ${dup} موكلين بنفس الاسم تقريبا، فالخط الزمني قد يخلط بينهم. راجعه.</div>`:''}<div style="font-size:12px;color:#667;margin-bottom:8px">مبني على بيانات الجلسات والإعلانات والمهام والتوكيلات والمستندات المسجلة باسم الموكل. للعرض الداخلي فقط، ولا يشمل الأتعاب أو الملاحظات الداخلية.</div>${canEdit()?'<div style="margin-bottom:8px"><button type="button" class="btn goldbtn" data-add>＋ إضافة بند يدوي</button></div><div data-form></div>':''}<div><span class="tlc ${filt?'':'on'}" data-f="">الكل (${main.length})</span>${Object.keys(TYPES).filter(k=>counts[k]).map(k=>`<span class="tlc ${filt===k?'on':''}" data-f="${k}">${TYPES[k][0]} (${counts[k]})</span>`).join('')}</div>${list.length?list.map(row).join(''):'<div style="padding:10px;color:#778">لا توجد أحداث مسجلة لهذا الموكل.</div>'}${rev.length?`<details style="margin-top:10px"><summary style="cursor:pointer;color:#8a6a1f">مطابقات تحتاج مراجعة (${rev.length}): أحداث باسم مشابه وغير مطابق تماما</summary>${rev.map(row).join('')}</details>`:''}`;
   box.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{filt=b.dataset.f;draw()});
   const ab=box.querySelector('[data-add]');if(ab)ab.onclick=()=>openForm(null);
   box.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>openForm((db.clientTimeline||[]).find(x=>x.id===b.dataset.edit)));
   box.querySelectorAll('[data-del]').forEach(b=>b.onclick=async()=>{const id=b.dataset.del;if(!confirm('حذف هذا البند اليدوي؟'))return;b.disabled=true;try{await persist(a=>{const i=a.findIndex(x=>x.id===id);if(i>=0)a.splice(i,1)});refreshAll()}catch(e){alert('تعذر الحذف: '+e.message);b.disabled=false}});
  };
  draw();
 }
 function inject(){
  if(typeof page==='undefined'||page!=='clientProfile')return;
  const app=document.getElementById('app');if(!app||document.getElementById('mkTl'))return;
  const name=typeof selectedClientNameV54==='string'?selectedClientNameV54:'';if(!name)return;
  const tabs=app.querySelector('.mk2-tabs'),head=app.querySelector('.pagehead');
  const sec=document.createElement('details');sec.id='mkTl';sec.className='panel';sec.style.margin='10px 0';
  sec.innerHTML='<summary style="cursor:pointer;font-weight:700;font-size:15px">⏱ الخط الزمني للموكل (كل ما تم في ملفه)</summary><div data-b style="margin-top:8px"></div>';
  let done=false;sec.addEventListener('toggle',()=>{if(sec.open&&!done){done=true;try{fill(sec.querySelector('[data-b]'),name)}catch(e){sec.querySelector('[data-b]').textContent='تعذر بناء الخط الزمني.';console.warn(e)}}});
  (tabs||head).after(sec);
 }
 window.__mkAfterRenderExtras=(window.__mkAfterRenderExtras||[]);window.__mkAfterRenderExtras.push(function(){try{inject()}catch(e){console.warn('mk timeline',e)}});
 try{const ap=document.getElementById('app');if(ap)new MutationObserver(()=>{try{inject()}catch(e){}}).observe(ap,{childList:true})}catch(_){}
 try{const sp=sharedPayload;sharedPayload=function(){const p=sp.apply(this,arguments);p.clientTimeline=Array.isArray(db.clientTimeline)?db.clientTimeline:[];return p}}catch(e){console.warn('mk timeline payload',e)}
 window.mkClientTimeline=build;
 try{inject()}catch(_){}
})();


/* ===== Client timeline: print / PDF with office letterhead (added Nov 27) ===== */
;(function(){
 const X=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const ICON={case:'⚖',session:'📅',ann:'📨',task:'✔',poa:'📜',doc:'📎',manual:'✍'};
 const LBL={case:'قضايا',session:'جلسات',ann:'إعلانات',task:'مهام',poa:'توكيلات',doc:'مستندات',manual:'يدوية'};
 function printTimeline(name,filt){
  if(typeof window.mkClientTimeline!=='function')return alert('الخط الزمني غير متاح.');
  let ev=window.mkClientTimeline(name).filter(e=>e.match!=='review');
  if(filt)ev=ev.filter(e=>e.type===filt);
  if(!ev.length)return alert('لا توجد أحداث للطباعة.');
  const byYear={};ev.forEach(e=>{const y=(e.date||'').slice(0,4)||'بدون تاريخ';(byYear[y]=byYear[y]||[]).push(e)});
  const years=Object.keys(byYear).sort((a,b)=>b.localeCompare(a));
  const row=e=>`<div class="ev"><div class="d">${X(e.dateLabel||e.date||'بدون تاريخ')}</div><div class="i">${ICON[e.type]||''}</div><div class="b"><b>${X(e.title)}</b>${e.detail?`<div class="x">${X(e.detail)}</div>`:''}</div></div>`;
  const body=years.map(y=>`<h3>${X(y)}</h3>${byYear[y].map(row).join('')}`).join('');
  const logo=document.querySelector('img[src*="logo"]');let logoUrl='';try{if(logo)logoUrl=new URL(logo.getAttribute('src'),location.href).href}catch(_){}
  const title='الخط الزمني للموكل: '+name;
  const html=`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${X(title)}</title><style>@page{size:A4;margin:12mm}body{font-family:Tahoma,Arial,sans-serif;color:#17283b;margin:0}.top{display:flex;align-items:center;gap:12px;border-bottom:2px solid #c49a45;padding-bottom:8px;margin-bottom:10px}.top img{height:64px}.top .t{flex:1;text-align:center}.top h2{margin:0;font-size:18px;color:#14283f}.top div{font-size:12px;color:#556}h1{font-size:16px;margin:6px 0 4px;color:#14283f;border-right:4px solid #c49a45;padding-right:8px}.meta{font-size:12px;color:#667;margin-bottom:6px}h3{margin:12px 0 4px;font-size:14px;color:#8a6a1f;border-bottom:1px solid #e6dcc3;padding-bottom:2px;page-break-after:avoid}.ev{display:flex;gap:8px;padding:5px 0;border-bottom:1px solid #eef0f3;page-break-inside:avoid;font-size:12.5px}.d{min-width:84px;color:#556}.i{width:20px;text-align:center}.b{flex:1}.x{font-size:11.5px;color:#556;margin-top:2px;white-space:pre-wrap}.foot{margin-top:14px;font-size:11px;color:#778;border-top:1px solid #e1e5ea;padding-top:6px}</style></head><body><div class="top">${logoUrl?`<img src="${X(logoUrl)}" alt="">`:''}<div class="t"><h2>مكتب هاني شحاتة للمحاماة والاستشارات القانونية</h2><div>خطاب رسمي · طُبع في ${X(new Date().toLocaleDateString('en-GB'))}</div></div></div><h1>${X(title)}</h1><div class="meta">${ev.length} حدث${filt?' · النوع: '+X(LBL[filt]||filt):''}</div>${body}<div class="foot">مستخرج من بيانات المكتب. لا يشمل الأتعاب أو الملاحظات الداخلية.</div></body></html>`;
  const fr=document.createElement('iframe');fr.style.cssText='position:fixed;left:-9999px;width:800px;height:600px';document.body.append(fr);
  const d=fr.contentDocument;d.open();d.write(html);d.close();
  const go=()=>{try{fr.contentWindow.focus();fr.contentWindow.print()}catch(e){alert('تعذر بدء الطباعة')}setTimeout(()=>fr.remove(),60000)};
  const im=d.querySelector('img');if(im&&!im.complete){im.onload=im.onerror=()=>setTimeout(go,150);setTimeout(go,2500)}else setTimeout(go,400);
 }
 window.mkPrintClientTimeline=printTimeline;
 function addBtn(){
  const p=document.getElementById('mkTl');if(!p||p.querySelector('[data-print-tl]'))return;
  const b=p.querySelector('[data-b]');if(!b||!b.firstChild)return;
  const btn=document.createElement('button');btn.type='button';btn.className='btn light';btn.setAttribute('data-print-tl','1');btn.style.margin='0 0 8px';btn.textContent='🖨 طباعة / PDF بالورق الرسمي';
  btn.onclick=()=>{const on=p.querySelector('.tlc.on');const f=on?on.dataset.f:'';const name=typeof selectedClientNameV54==='string'?selectedClientNameV54:'';printTimeline(name,f)};
  b.insertBefore(btn,b.firstChild);
 }
 try{new MutationObserver(()=>{try{addBtn()}catch(e){}}).observe(document.body,{childList:true,subtree:true})}catch(_){}
})();

/* ===== In-app reminder: sessions tomorrow (added Nov 27) ===== */
;(function(){
 const X=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const pad=n=>String(n).padStart(2,'0');
 const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
 const tomorrow=()=>{if(window.__mkTmrDay)return window.__mkTmrDay;const d=new Date();d.setDate(d.getDate()+1);return ymd(d)};
 const user=()=>{try{return currentUser}catch(e){return null}};
 const key=()=>{const u=user();return 'mk_tmr_dismiss_'+tomorrow()+'_'+((u&&(u.id||u.email))||'')};
 function sessions(){
  const day=tomorrow();let list=[];try{list=(db.cases||[]).filter(c=>c&&!c.archived&&String(c.date||'').slice(0,10)===day)}catch(e){}
  return list;
 }
 function render(){
  let b=document.getElementById('mkTmr');
  const u=user();
  if(!u){if(b)b.remove();return}
  let dismissed=false;try{dismissed=!!localStorage.getItem(key())}catch(_){}
  const list=dismissed?[]:sessions();
  if(!list.length){if(b)b.remove();return}
  const sig=tomorrow()+'|'+list.length+'|'+list.map(c=>c.number).join(',');
  if(b&&b.dataset.sig===sig)return;
  if(!b){b=document.createElement('div');b.id='mkTmr';}
  b.dataset.sig=sig;
  b.setAttribute('dir','rtl');
  b.style.cssText='margin:8px 12px;padding:10px 14px;border:1px solid #e3c878;background:#fff8e1;border-radius:12px;font-size:13px;color:#4a3a10';
  const rows=list.slice(0,30).map(c=>`<div style="padding:5px 0;border-top:1px solid #f0e2b4"><b>${X(c.client||'—')}</b> · دعوى ${X(c.number||'—')} · ${X(c.court||'—')}${c.circuit?' · '+X(c.circuit):''}${c.action?'<div style="font-size:12px;color:#6b5a2a">المطلوب: '+X(String(c.action).slice(0,120))+'</div>':''}</div>`).join('');
  b.innerHTML=`<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><b style="flex:1">⏰ تذكير: ${list.length} جلسة غدا (${X(tomorrow())})</b><button type="button" class="btn light" data-open>عرض الجلسات</button><button type="button" class="btn light" data-hide>تم، إخفاء اليوم</button></div><details style="margin-top:4px"><summary style="cursor:pointer;font-size:12px">التفاصيل</summary>${rows}${list.length>30?'<div style="font-size:12px">و'+(list.length-30)+' أخرى في صفحة الجلسات</div>':''}</details>`;
  b.querySelector('[data-hide]').onclick=()=>{try{localStorage.setItem(key(),'1')}catch(_){}b.remove()};
  b.querySelector('[data-open]').onclick=()=>{const nav=document.querySelector('#nav [data-page="cases"]');if(nav)nav.click();setTimeout(()=>{const f=document.querySelector('#v91CaseFilters [data-filter="tomorrow"]');if(f)f.click()},500)};
  if(!b.isConnected){const anchor=document.getElementById('v91SmartBar')||document.querySelector('.top');if(anchor)anchor.insertAdjacentElement('afterend',b);else return}
 }
 let t=null;const q=()=>{if(t)clearTimeout(t);t=setTimeout(()=>{t=null;try{render()}catch(e){console.warn('mk reminder',e)}},400)};
 try{new MutationObserver(q).observe(document.body,{childList:true,subtree:true})}catch(_){}
 setInterval(q,10*60*1000);
 window.mkTomorrowSessions=sessions;
 q();
})();

/* ===== My tasks corner + assignee picker (added Nov 28) ===== */
;(function(){
 const X=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const nk=s=>(x=>x==='هاني'?'hany shehata':x)(String(s==null?'':s).toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/^(ا\.|ا\s)\s*/,'').replace(/\./g,' ').replace(/\s+/g,' ').trim());
 const me=()=>{try{return currentUser}catch(e){return null}};
 const mgr=()=>{try{return canManageOffice()}catch(e){return false}};
 const done=s=>{try{return taskStatusIsCompletedV10(s)}catch(e){return ['تم التنفيذ','منتهي'].includes(s)}};
 let staff=null,pending=null;
 function loadStaff(){
  if(staff&&staff.length)return Promise.resolve(staff);if(!me())return Promise.resolve(null);
  if(!pending)pending=(async()=>{try{const r=await sb.from('profiles').select('id,full_name,role,active');if(!r.error&&Array.isArray(r.data)&&r.data.length)staff=r.data.filter(p=>p.active!==false&&p.full_name)}catch(e){}pending=null;return staff})();
  return pending;
 }
 function isMine(t){
  const u=me();if(!u)return false;
  if(t.assigneeId&&u.id&&t.assigneeId===u.id)return true;
  const a=nk(t.assignee);if(!a)return false;
  if(a==='الاداري')return false;
  return a===nk(u.name);
 }
 const unassigned=t=>{const a=nk(t.assignee);return !a||a==='الاداري'};
 function act(t){try{if(!(db.tasks||[]).includes(t)&&t.source==='الإعلانات'&&Number.isInteger(t.annIndex)&&(db.announcements||[])[t.annIndex]){return mgr()?`<button class="btn goldbtn" onclick="markAnnouncementReceived(${t.annIndex})">تأكيد الاستلام</button>`:(typeof isLimitedStaff==='function'&&isLimitedStaff()?`<button class="btn goldbtn" onclick="requestAnnouncementReceived(${t.annIndex})">طلب اعتماد الاستلام</button>`:'—');}const i=(db.tasks||[]).indexOf(t);if(i>=0){return mgr()?`<button class="btn goldbtn" onclick="completeAdminTaskV745(${i})">تم الانتهاء</button>`:(typeof isLimitedStaff==='function'&&isLimitedStaff()?`<button class="btn goldbtn" onclick="requestTaskCompletionV104(${i})">طلب إنهاء</button>`:'—');}return '—';}catch(e){return '—'}}
function row(t){return `<tr><td>${X(String(t.date||'—').slice(0,10))}</td><td><b>${X(t.task||'—')}</b></td><td>${X((Array.isArray(t.clients)&&t.clients.length?t.clients.join('، '):t.client)||'—')}</td><td>${X(t.court||'—')}</td><td>${X(t.status||'—')}</td><td>${act(t)}</td></tr>`}
 const TH='<thead><tr><th>الاستحقاق</th><th>المهمة</th><th>الموكل</th><th>المحكمة</th><th>الحالة</th><th>الإجراء</th></tr></thead>';
 function panel(){
  let all=[];try{all=tasks()}catch(e){all=(db.tasks||[])}
  const mine=all.filter(t=>!done(t.status)&&isMine(t));
  const un=mgr()?all.filter(t=>!done(t.status)&&unassigned(t)):[];
  const d=document.createElement('details');d.id='mkMine';d.className='panel';d.open=true;d.style.margin='10px 0';
  const late=mine.filter(t=>t.date&&String(t.date).slice(0,10)<(typeof today==='function'?today():'9999')).length;
  d.innerHTML=`<summary style="cursor:pointer;font-weight:700;font-size:15px">📌 مهامي <span style="background:#14283f;color:#fff;border-radius:10px;padding:1px 8px;font-size:12px;margin-inline-start:6px">${mine.length}</span>${late?`<span style="background:#ffe9e6;color:#a33;border-radius:10px;padding:1px 8px;font-size:12px;margin-inline-start:6px">${late} متأخرة</span>`:''}</summary><div style="margin-top:8px;overflow:auto">${mine.length?`<table class="table">${TH}<tbody>${mine.slice().sort((a,b)=>String(a.date||'9999').localeCompare(String(b.date||'9999'))).map(row).join('')}</tbody></table>`:'<div style="padding:8px;color:#778">لا توجد مهام مسندة لك حاليا.</div>'}${mgr()?`<details style="margin-top:10px"><summary style="cursor:pointer;color:#8a6a1f">بدون مسؤول / مهام الإداري (${un.length}) · للإدارة فقط</summary><div style="overflow:auto">${un.length?`<table class="table">${TH}<tbody>${un.slice(0,100).map(row).join('')}</tbody></table>`:'<div style="padding:8px;color:#778">لا يوجد.</div>'}</div></details>`:''}</div>`;
  return d;
 }
 function inject(){
  const u=me();if(!u||typeof page==='undefined'||page!=='tasks')return;
  const ws=document.querySelector('#app .task-workspace');if(!ws)return;
  const sig=(()=>{try{return String(tasks().length)}catch(e){return ''}})();
  const ex=document.getElementById('mkMine');
  if(ex&&ex.dataset.sig===sig&&ws.contains(ex))return;
  if(ex)ex.remove();
  const p=panel();p.dataset.sig=sig;
  const anchor=ws.querySelector('.task-kpis');if(anchor)anchor.before(p);else ws.prepend(p);
 }
 function picker(){
  const f=document.querySelector('#modal.show #form');if(!f)return;
  const inp=f.querySelector('input[name="assignee"]');if(!inp||inp.dataset.mkPick)return;
  if(!staff||!staff.length){if(f.dataset.mkTry)return;f.dataset.mkTry='1';loadStaff().then(()=>{setTimeout(picker,50)});return}
  if(!staff||!staff.length)return;
  inp.dataset.mkPick='1';
  const cur=String(inp.value||'').trim();
  const sel=document.createElement('select');sel.className=inp.className;sel.style.cssText=inp.style.cssText;sel.setAttribute('aria-label','المسؤول');
  const hid=f.querySelector('input[name="assigneeId"]')||document.createElement('input');hid.type='hidden';hid.name='assigneeId';if(!hid.parentNode)inp.after(hid);
  const names=staff.map(p=>p.full_name);
  const match=staff.find(p=>nk(p.full_name)===nk(cur));
  sel.innerHTML='<option value="">— بدون مسؤول —</option>'+staff.map(p=>`<option value="${X(p.id)}">${X(p.full_name)}</option>`).join('')+((cur&&!match)?`<option value="__old">${X(cur)} (اسم قديم)</option>`:'');
  const sync=()=>{
   if(sel.value==='__old'){inp.value=cur;hid.value=''}
   else{const p=staff.find(x=>x.id===sel.value);inp.value=p?p.full_name:'';hid.value=p?p.id:''}
  };
  sel.value=match?match.id:(cur?'__old':'');
  sel.onchange=sync;sync();
  inp.type='hidden';inp.after(sel);
 }
 window.__mkAfterRenderExtras=(window.__mkAfterRenderExtras||[]);window.__mkAfterRenderExtras.push(function(){try{inject()}catch(e){console.warn('mk mine',e)}});
 try{let q=null;new MutationObserver(()=>{if(q)return;q=setTimeout(()=>{q=null;try{inject()}catch(e){window.__mkErr=String(e)}try{picker()}catch(e){window.__mkErr2=String(e)}},120)}).observe(document.body,{childList:true,subtree:true})}catch(_){}
 window.mkMyTasksMatch=isMine;window.mkPickerRun=picker;window.mkStaffGet=()=>staff;
})();

/* ===== Send tasks to staff on WhatsApp (wa.me, manual tap) (added Nov 28) ===== */
;(function(){
 const X=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const nk=s=>(x=>x==='هاني'?'hany shehata':x)(String(s==null?'':s).toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/^(ا\.|ا\s)\s*/,'').replace(/\./g,' ').replace(/\s+/g,' ').trim());
 const mgr=()=>{try{return canManageOffice()}catch(e){return false}};
 const me=()=>{try{return currentUser}catch(e){return null}};
 const done=s=>{try{return taskStatusIsCompletedV10(s)}catch(e){return ['تم التنفيذ','منتهي'].includes(s)}};
 const day=()=>{try{return today()}catch(e){return new Date().toISOString().slice(0,10)}};
 let staff=null,phones={},loadedFor=null,busy=false;
 function normPhone(v){
  let d=String(v||'').replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/[^0-9]/g,'');
  if(!d)return '';
  if(d.startsWith('00'))d=d.slice(2);
  else if(/^01[0-9]{9}$/.test(d))d='20'+d.slice(1);
  return /^[0-9]{10,15}$/.test(d)?'+'+d:'';
 }
 function tasksOf(p){
  let all=[];try{all=tasks()}catch(e){all=db.tasks||[]}
  return all.filter(t=>!done(t.status)&&((t.assigneeId&&t.assigneeId===p.id)||(nk(t.assignee)&&nk(t.assignee)!=='الاداري'&&nk(t.assignee)===nk(p.full_name))))
   .sort((a,b)=>String(a.date||'9999').localeCompare(String(b.date||'9999')));
 }
 function message(p,list){
  const td=day();
  const lines=list.slice(0,25).map((t,i)=>{
   const late=t.date&&String(t.date).slice(0,10)<td;
   const cl=(Array.isArray(t.clients)&&t.clients.length?t.clients.join('، '):t.client)||'';
   return (i+1)+') '+(late?'⚠ متأخرة: ':'')+String(t.task||'').replace(/\s+/g,' ').trim().slice(0,140)+(cl?' | الموكل: '+String(cl).slice(0,60):'')+(t.date?' | الاستحقاق: '+String(t.date).slice(0,10):'');
  });
  return 'أهلا '+p.full_name+'،\nمهامك المفتوحة ('+list.length+') بتاريخ '+td+':\n\n'+lines.join('\n')+(list.length>25?'\n... و'+(list.length-25)+' مهمة أخرى في البرنامج':'')+'\n\nمكتب هاني شحاتة للمحاماة';
 }
 async function load(force){
  if(busy)return;busy=true;
  try{
   const r=await sb.from('profiles').select('id,full_name,role,active');
   if(!r.error&&Array.isArray(r.data))staff=r.data.filter(p=>p.active!==false&&p.full_name&&p.role!=='admin');
   const c=await sb.from('staff_contacts').select('profile_id,phone');
   phones={};if(!c.error&&Array.isArray(c.data))c.data.forEach(x=>phones[x.profile_id]=x.phone);
   window.__mkWaTable=c.error?String(c.error.message||c.error):'ok';
  }catch(e){}
  busy=false;loadedFor=me()&&me().id;draw();
 }
 async function savePhone(p,raw){
  const ph=normPhone(raw);
  if(!raw.trim()){const r=await sb.from('staff_contacts').delete().eq('profile_id',p.id);if(r.error)throw r.error;delete phones[p.id];return}
  if(!ph)throw new Error('رقم غير صحيح. اكتب رقم مصري مثل 01xxxxxxxxx أو بصيغة دولية.');
  const r=await sb.from('staff_contacts').upsert({profile_id:p.id,phone:ph,updated_at:new Date().toISOString()},{onConflict:'profile_id'});
  if(r.error)throw r.error;phones[p.id]=ph;
 }
 function draw(){
  const box=document.getElementById('mkWa');if(!box)return;
  const body=box.querySelector('[data-b]');if(!body)return;
  if(!staff){body.innerHTML='<div style="padding:8px;color:#778">جارٍ التحميل...</div>';return}
  if(window.__mkWaTable&&window.__mkWaTable!=='ok'){body.innerHTML='<div style="padding:8px;color:#a33">جدول أرقام الموظفين غير متاح: '+X(window.__mkWaTable)+'</div>';return}
  body.innerHTML='<div style="font-size:12px;color:#667;margin-bottom:6px">الرقم محفوظ في جدول مقيّد (الإدارة فقط). الزر يفتح واتساب بالرسالة جاهزة وتضغط إرسال بنفسك، ولا يتم إرسال أي شيء تلقائيا.</div><div style="overflow:auto"><table class="table"><thead><tr><th>الموظف</th><th>مهام مفتوحة</th><th>الموبايل</th><th></th></tr></thead><tbody>'+staff.map(p=>{
   const n=tasksOf(p).length;
   return '<tr data-id="'+X(p.id)+'"><td><b>'+X(p.full_name)+'</b></td><td>'+n+'</td><td style="white-space:nowrap"><input dir="ltr" data-ph value="'+X(phones[p.id]||'')+'" placeholder="01xxxxxxxxx" style="width:150px;padding:5px;border:1px solid #cfd6df;border-radius:8px"> <button type="button" class="btn light" data-save>حفظ الرقم</button></td><td><button type="button" class="btn goldbtn" data-send '+((phones[p.id]&&n)?'':'disabled')+'>'+(phones[p.id]?(n?'📲 إرسال المهام واتساب':'لا مهام'):'أضف الرقم أولا')+'</button></td></tr>';
  }).join('')+'</tbody></table></div>';
  body.querySelectorAll('tr[data-id]').forEach(tr=>{
   const p=staff.find(x=>x.id===tr.dataset.id);
   tr.querySelector('[data-save]').onclick=async e=>{const b=e.target;b.disabled=true;try{await savePhone(p,tr.querySelector('[data-ph]').value);draw()}catch(err){alert('تعذر حفظ الرقم: '+(err.message||err));b.disabled=false}};
   tr.querySelector('[data-send]').onclick=()=>{
    const ph=phones[p.id];const list=tasksOf(p);if(!ph||!list.length)return;
    const url='https://wa.me/'+ph.replace(/[^0-9]/g,'')+'?text='+encodeURIComponent(message(p,list));
    window.open(url,'_blank','noopener');
   };
  });
 }
 function inject(){
  const u=me();if(!u||!mgr()||typeof page==='undefined'||page!=='tasks')return;
  const ws=document.querySelector('#app .task-workspace');if(!ws)return;
  let box=document.getElementById('mkWa');
  if(box&&ws.contains(box))return;
  box=document.createElement('details');box.id='mkWa';box.className='panel';box.style.margin='10px 0';
  box.innerHTML='<summary style="cursor:pointer;font-weight:700;font-size:15px">📲 إرسال المهام للموظفين على واتساب</summary><div data-b style="margin-top:8px"></div>';
  box.addEventListener('toggle',()=>{if(box.open){if(!staff||loadedFor!==u.id)load();else draw()}});
  const a=document.getElementById('mkMine')||ws.querySelector('.task-kpis');
  if(a&&ws.contains(a))a.after(box);else ws.prepend(box);
 }
 window.__mkAfterRenderExtras=(window.__mkAfterRenderExtras||[]);window.__mkAfterRenderExtras.push(function(){try{inject()}catch(e){console.warn('mk wa',e)}});
 try{let q=null;new MutationObserver(()=>{if(q)return;q=setTimeout(()=>{q=null;try{inject()}catch(e){}},150)}).observe(document.body,{childList:true,subtree:true})}catch(_){}
 window.mkWaMessage=message;window.mkWaNormPhone=normPhone;
})();

/* ===== Clients screen: keep the search box focused while typing (added Nov 28) ===== */
;(function(){
 if(typeof renderClientsV54!=='function')return;
 const orig=renderClientsV54;
 let last={v:'',s:0,e:0};
 document.addEventListener('input',e=>{const t=e.target;if(t&&t.matches&&t.matches('input.search[type="search"]'))last={v:t.value,s:t.selectionStart,e:t.selectionEnd}},true);
 renderClientsV54=async function(){
  const a=document.activeElement;
  const ph=(a&&a.matches&&a.matches('input.search[type="search"]'))?(a.getAttribute('placeholder')||''):null;
  const r=await orig.apply(this,arguments);
  try{
   if(ph!==null&&page==='clients'){
    const t=[...document.querySelectorAll('input.search[type="search"]')].find(el=>(el.getAttribute('placeholder')||'')===ph);
    if(t&&document.activeElement!==t){
     t.focus({preventScroll:true});
     const n=t.value.length;const same=t.value===last.v;
     try{t.setSelectionRange(same?Math.min(last.s,n):n,same?Math.min(last.e,n):n)}catch(_){}
    }
   }
  }catch(e){}
  return r;
 };
})();

/* ===== Dashboard: prospective clients counter works before the CRM screen is opened (added Nov 29) ===== */
;(function(){
 let cache=null,busy=false,at=0;
 const isMgr=()=>{try{return typeof canManageOffice==='function'&&canManageOffice()}catch(_){return false}};
 function patch(){
  if(cache===null||typeof page==='undefined'||page!=='dashboard')return;
  if(typeof crmState!=='undefined'&&Array.isArray(crmState.rows))return;
  const lab=[...document.querySelectorAll('#app *')].find(e=>e.children.length===0&&e.textContent.trim()==='عميل محتمل');
  if(!lab)return;
  const card=lab.parentElement;if(!card)return;
  const num=[...card.querySelectorAll('*')].find(e=>e.children.length===0&&/^\d+$/.test(e.textContent.trim()));
  if(num&&num.textContent.trim()!==String(cache))num.textContent=String(cache);
 }
 async function load(){
  if(busy||!isMgr()||typeof sb==='undefined')return;
  if(cache!==null&&Date.now()-at<60000)return;
  busy=true;
  try{const r=await sb.from('crm_leads').select('lead_status');if(!r.error&&Array.isArray(r.data)){cache=r.data.filter(x=>!['تم التعاقد','مؤرشف'].includes(x.lead_status)).length;at=Date.now()}}catch(_){}
  busy=false;patch();
 }
 try{window.__mkAfterRenderExtras=(window.__mkAfterRenderExtras||[]);window.__mkAfterRenderExtras.push(function(){try{if(page==='dashboard'&&isMgr()&&typeof crmState==='undefined'){patch();load()}}catch(_){}})}catch(_){}
})();

/* ===== Faster tab switching: long tables (clients, POA register) draw the first rows, rest on demand (added Nov 29) ===== */
;(function(){
 const LIMIT=100,STEP=150;
 function trim(){
  try{
   const tb=document.querySelector('#app table tbody');if(!tb||tb.querySelector('#mkMoreRow'))return;
   let rows=[...tb.children].filter(r=>r.tagName==='TR');
   // Alphabetical over the WHOLE list before paging. Serial numbers are only displayed, never changed.
   if(page==='poa'||page==='clients'){
    const nz=s=>String(s||'').trim().replace(/\s+/g,' ').replace(/[\u064B-\u065F\u0640]/g,'').replace(/[\u0623\u0625\u0622]/g,'\u0627').replace(/\u0649/g,'\u064A').replace(/\u0629/g,'\u0647');
    const col=new Intl.Collator('ar',{sensitivity:'base',numeric:true});
    const ni=page==='poa'?1:0;
    const keyed=rows.map((r,i)=>({r,i,k:nz((r.children[ni]||{}).textContent),s:page==='poa'?(Number((r.children[0]||{}).textContent)||0):0}));
    keyed.sort((x,y)=>col.compare(x.k,y.k)||(x.s-y.s)||(x.i-y.i));
    keyed.forEach((o,j)=>{const dup=o.k&&((keyed[j-1]&&keyed[j-1].k===o.k)||(keyed[j+1]&&keyed[j+1].k===o.k));if(dup){o.r.style.background='#fff7e0';o.r.title='اسم مكرر'}});
    rows=keyed.map(o=>o.r);rows.forEach(r=>tb.append(r));
   }
   if(rows.length<=LIMIT+30)return;
   const rest=rows.slice(LIMIT);rest.forEach(r=>r.remove());
   const cols=(tb.closest('table').querySelector('thead tr')||{children:[1]}).children.length||8;
   const tr=document.createElement('tr');tr.id='mkMoreRow';
   const td=document.createElement('td');td.colSpan=cols;td.style.cssText='text-align:center;padding:14px';
   const b=document.createElement('button');b.type='button';b.className='btn light';
   const label=()=>'عرض المزيد ('+rest.length+' متبقي) — أو استخدم البحث';
   b.textContent=label();
   b.onclick=()=>{const part=rest.splice(0,STEP);part.forEach(r=>tr.before(r));if(rest.length)b.textContent=label();else tr.remove()};
   td.append(b);tr.append(td);tb.append(tr);
  }catch(e){console.warn('mk trim',e)}
 }
 try{window.__mkAfterRenderExtras=(window.__mkAfterRenderExtras||[]);window.__mkAfterRenderExtras.push(function(){if(typeof page!=='undefined'&&page==='poa')trim()})}catch(_){}
 try{if(typeof renderClientsV54==='function'){const o=renderClientsV54;renderClientsV54=async function(){const r=await o.apply(this,arguments);if(page==='clients')trim();return r}}}catch(_){}
 window.mkTrimLongTable=trim;
})();

/* ===== Fixed monthly obligations: instant edits, lighter sync, alphabetical order (added Nov 29) ===== */
;(function(){
 if(typeof activeFixedCommitmentEntries!=='function'||typeof deleteFixedCommitmentV54!=='function')return;
 const col=new Intl.Collator('ar',{sensitivity:'base',numeric:true});
 const nz=v=>String(v||'').trim().replace(/\s+/g,' ').replace(/[\u064B-\u065F\u0640]/g,'').replace(/[\u0623\u0625\u0622]/g,'\u0627').replace(/\u0649/g,'\u064A').replace(/\u0629/g,'\u0647');
 // 1) Alphabetical list. Each entry keeps its original index, so edit/delete/pay still hit the right row.
 const origEntries=activeFixedCommitmentEntries;
 activeFixedCommitmentEntries=function(rows){
  return origEntries(rows).sort((a,b)=>col.compare(nz(a.commitment.title),nz(b.commitment.title))||(Number(a.commitment.amount)||0)-(Number(b.commitment.amount)||0)||(Number(a.commitment.dueDay)||0)-(Number(b.commitment.dueDay)||0)||a.index-b.index);
 };
 // 2) Lighter, ordered save: only the financial record (commitments live there), serialized so rapid actions never conflict.
 let chain=Promise.resolve();
 function fastSave(){
  try{localStorage.setItem(STORAGE_KEY,JSON.stringify(db))}catch(_){}
  render();
  if(!currentUser||!canManageOffice())return chain;
  try{setCloudStatus('جارٍ المزامنة...')}catch(_){}
  chain=chain.then(async()=>{
   try{await persistFinancialStateAtomic(db,'تعذر حفظ الالتزامات');try{setCloudStatus('تم الحفظ والمزامنة')}catch(_){}try{render()}catch(_){}}
   catch(e){try{setCloudStatus('تعذر المزامنة: '+(e.message||e))}catch(_){}console.error(e);alert('تم الحفظ محليًا، لكن تعذرت المزامنة مع الإنترنت: '+(e.message||e))}
  });
  return chain;
 }
 function wrap(name){
  const orig=window[name]||globalThis[name];if(typeof orig!=='function')return;
  const w=function(){
   if(typeof isAdmin!=='function'||!isAdmin())return orig.apply(this,arguments);
   const s=save;save=fastSave;
   try{return orig.apply(this,arguments)}finally{save=s}
  };
  try{globalThis[name]=w}catch(_){}
  try{window[name]=w}catch(_){}
 }
 ['addFixedCommitmentV54','editFixedCommitmentV54','deleteFixedCommitmentV54'].forEach(wrap);
 window.mkFixedCommitmentsFast=true;
})();

/* ===== Smart client search box: expense, expense edit, tasks (added Nov 28) ===== */
;(function(){
 const IDS=['maktabyExpenseClientListV10','mkExpEditClientListV10','maktabyTaskClientListV1091'];
 const SEL=IDS.map(i=>'input[list="'+i+'"]').join(',');
 // Another script (smart auto-fill) can swap the input's list attribute, so also find the client field by name inside its own form.
 function findList(t){const l=t.getAttribute&&t.getAttribute('list');if(l&&IDS.indexOf(l)>=0)return l;
  if(!t||t.tagName!=='INPUT'||!/client/i.test(t.name||''))return '';
  const c=t.closest('form,#modal,[role=dialog]');if(!c)return '';
  for(const id of IDS){if(c.querySelector('datalist[id="'+id+'"]'))return id}return ''}
 // Expense form: the client must be an existing client or "مصروفات عامة" (no free-typed names).
 document.addEventListener('submit',e=>{try{
  if(typeof formType==='undefined'||formType!=='expense')return;
  const f=e.target;if(!f||f.id!=='form')return;
  const inp=f.querySelector('input[name="client"]');if(!inp)return;
  const nzc=s=>String(s||'').replace(/[\u064B-\u065F\u0640]/g,'').replace(/\s+/g,' ').trim().toLocaleLowerCase('ar');
  const v=nzc(inp.value);
  if(v==='مصروفات عامة'||(db.clients||[]).some(c=>nzc(c.name)===v&&v))return;
  e.preventDefault();e.stopImmediatePropagation();
  alert('الاسم غير مسجل في العملاء. اختر اسمًا من القائمة أو اكتب «مصروفات عامة».');inp.focus();
 }catch(err){console.warn('mk expense client check',err)}},true);
 const norm=v=>String(v||'').replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[\u0660-\u0669]/g,d=>String(d.charCodeAt(0)-0x660)).trim().replace(/\s+/g,' ').toLocaleLowerCase('ar').replace(/[\u0623\u0625\u0622]/g,'\u0627').replace(/\u0649/g,'\u064A').replace(/\u0629/g,'\u0647');
 function search(q,items,max){
  const toks=norm(q).split(' ').filter(Boolean);max=max||8;
  if(!toks.length)return items.slice(0,max).map(x=>x.name);
  const out=[];
  for(let i=0;i<items.length;i++){const it=items[i];let ok=true;for(let k=0;k<toks.length;k++){if(it.n.indexOf(toks[k])<0){ok=false;break}}
   if(ok)out.push({name:it.name,s:(it.n.indexOf(toks[0])===0?0:1)*1000+it.n.length})}
  out.sort((a,b)=>a.s-b.s);return out.slice(0,max).map(x=>x.name);
 }
 let box=null,cur=null,hi=-1,skip=0,browse=false,cache=new WeakMap();
 function ensureBox(){if(box)return box;box=document.createElement('div');box.id='mkCsBox';box.setAttribute('role','listbox');box.dir='rtl';
  const s=box.style;s.position='fixed';s.zIndex='2147483600';s.background='#fff';s.color='#172536';s.border='1px solid #cbd5e1';s.borderRadius='10px';s.boxShadow='0 8px 28px #0004';s.maxHeight='320px';s.overflow='auto';s.display='none';s.fontSize='15px';
  box.addEventListener('mousedown',e=>e.preventDefault());document.body.appendChild(box);return box}
 function itemsFor(inp){
  let c=cache.get(inp);if(c)return c;
  const id=inp.dataset.mkCsList||inp.getAttribute('list');inp.dataset.mkCsList=id;
  const dl=document.getElementById(id);const names=dl?[...dl.options].map(o=>o.value):[];
  c=names.filter(Boolean).map(name=>({name,n:norm(name)}));cache.set(inp,c);return c}
 function place(inp){const r=inp.getBoundingClientRect();const b=ensureBox();const vv=window.visualViewport;
  const vh=vv?vv.height:window.innerHeight,vt=vv?vv.offsetTop:0;
  const below=vt+vh-r.bottom-8,above=r.top-vt-8;
  b.style.left=Math.max(4,r.left)+'px';b.style.width=Math.max(220,r.width)+'px';
  // Always fit in the visible area (also with the phone keyboard open): below the field if there is room, otherwise above.
  if(below>=180||below>=above){b.style.maxHeight=Math.max(120,Math.min(320,below))+'px';b.style.top=(r.bottom+2)+'px'}
  else{const h=Math.max(120,Math.min(320,above));b.style.maxHeight=h+'px';b.style.top=Math.max(4,r.top-2-Math.min(h,b.scrollHeight))+'px'}}
 function hide(){if(box)box.style.display='none';hi=-1}
 function pick(name){if(!cur)return;skip=Date.now()+500;cur.value=name;cur.dispatchEvent(new Event('input',{bubbles:true}));cur.dispatchEvent(new Event('change',{bubbles:true}));hide();try{cur.setCustomValidity('')}catch(e){}}
 function paint(){
  if(Date.now()<skip)return;const inp=cur;if(!inp)return;const b=ensureBox();const its=itemsFor(inp),cv=String(inp.value||'').trim();const whole=browse||!cv||its.some(x=>x.name===cv);const res=search(whole?'':inp.value,its,whole?80:12);
  b.textContent='';hi=-1;
  if(!res.length){const d=document.createElement('div');d.textContent='لا يوجد موكل مسجل بهذا الاسم. جرّب جزءًا آخر من الاسم، أو سجّل الموكل أولًا.';const s=d.style;s.padding='10px 12px';s.color='#64748b';s.fontSize='13px';b.appendChild(d)}
  res.forEach((name,i)=>{const d=document.createElement('div');d.setAttribute('role','option');d.textContent=name;d.dataset.i=i;const s=d.style;s.padding='10px 12px';s.cursor='pointer';s.borderBottom='1px solid #eef2f7';
   d.addEventListener('mousedown',e=>{e.preventDefault();pick(name)});d.addEventListener('touchstart',()=>{},{passive:true});
   d.addEventListener('mouseenter',()=>mark(i));b.appendChild(d)});
  if(b.parentNode!==document.body||document.body.lastElementChild!==b){document.body.appendChild(b)}
  b.style.display='block';place(inp)}
 function mark(i){if(!box)return;const k=box.querySelectorAll('[role=option]');k.forEach((e,j)=>{e.style.background=j===i?'#e8f0fe':''});hi=i}
 function setup(inp){
  if(inp.dataset.mkCs)return;inp.dataset.mkCs='1';inp.dataset.mkCsList=findList(inp)||inp.getAttribute('list');inp.removeAttribute('list');inp.setAttribute('autocomplete','off');
 }
 document.addEventListener('focusin',e=>{const t=e.target;if(!(t&&t.tagName==='INPUT'))return;
  if(t.matches&&(t.matches(SEL)||findList(t)))setup(t);
  if(t.dataset&&t.dataset.mkCs){cur=t;browse=true;paint();try{t.select()}catch(_){}}else if(box&&cur!==t)hide()});
 document.addEventListener('input',e=>{const t=e.target;if(t&&t.dataset&&t.dataset.mkCs){cur=t;browse=false;paint()}});
 document.addEventListener('click',e=>{const t=e.target;if(t&&t.dataset&&t.dataset.mkCs){cur=t;if(!box||box.style.display==='none')browse=true;paint()}});
 document.addEventListener('keydown',e=>{const t=e.target;if(!(t&&t.dataset&&t.dataset.mkCs)||!box||box.style.display==='none')return;
  const k=box.querySelectorAll('[role=option]');
  if(e.key==='ArrowDown'){e.preventDefault();if(k.length){mark((hi+1)%k.length);k[hi].scrollIntoView({block:'nearest'})}}
  else if(e.key==='ArrowUp'){e.preventDefault();if(k.length){mark((hi-1+k.length)%k.length);k[hi].scrollIntoView({block:'nearest'})}}
  else if(e.key==='Enter'&&hi>=0&&k[hi]){e.preventDefault();pick(k[hi].textContent)}
  else if(e.key==='Escape'){hide()}
  else if(e.key==='Tab'){hide()}},true);
 document.addEventListener('focusout',e=>{const t=e.target;if(t&&t.dataset&&t.dataset.mkCs)setTimeout(()=>{if(document.activeElement!==t)hide()},120)});
 window.addEventListener('resize',()=>{if(cur&&box&&box.style.display!=='none')place(cur)});try{if(window.visualViewport)window.visualViewport.addEventListener('resize',()=>{if(cur&&box&&box.style.display!=='none')place(cur)})}catch(_){}
 window.addEventListener('scroll',()=>{if(cur&&box&&box.style.display!=='none')place(cur)},true);
 window.mkClientSearch=function(q,names){return search(q,names.map(name=>({name,n:norm(name)})),8)};
 window.mkClientNorm=norm;
})();

/* ===== Appeal deadlines: suggested rules + weekend warning (added Nov 28) ===== */
;(function(){
 const PRE=[
  {id:'ar-preset-appeal-40',type:'استئناف',title:'استئناف حكم مدني/تجاري (مقترحة — تحتاج مراجعة المحامي)',days:40,startEvent:'عادةً من صدور الحكم، ومن الإعلان في الأحوال التي يحددها القانون — يحددها المحامي',source:'م227 فقرة 1 قانون المرافعات 13 لسنة 1968',note:'مقترحة من النظام. راجع بدء الميعاد وأي استثناءات (أحكام غيابية، وقف، انقطاع).'},
  {id:'ar-preset-appeal-15',type:'استئناف',title:'استئناف في المواد المستعجلة (مقترحة — تحتاج مراجعة المحامي)',days:15,startEvent:'عادةً من صدور الحكم — يحددها المحامي',source:'م227 فقرة 2 قانون المرافعات 13 لسنة 1968',note:'مقترحة من النظام. تأكد أن المادة مستعجلة فعلًا.'},
  {id:'ar-preset-cassation-60',type:'نقض',title:'طعن بالنقض (مقترحة — تحتاج مراجعة المحامي)',days:60,startEvent:'من تاريخ الحكم أو انقضاء ميعاد المعارضة/الحكم في المعارضة بحسب الحالة — يحددها المحامي',source:'م34 قانون 57 لسنة 1959 (راجع النص الحاكم للنقض المدني)',note:'مقترحة من النظام. يلزم إيداع الأسباب في نفس الميعاد.'},
  {id:'ar-preset-admin-60',type:'طعن إداري',title:'طعن أمام الإدارية العليا (مقترحة — تحتاج مراجعة المحامي)',days:60,startEvent:'من تاريخ صدور الحكم المطعون فيه',source:'م44 قانون مجلس الدولة 47 لسنة 1972',note:'مقترحة من النظام.'}
 ];
 const RM='mk_appeal_preset_removed';
 const removed=()=>{try{return JSON.parse(localStorage.getItem(RM)||'[]')}catch(e){return []}};
 function ensure(){try{
  if(typeof db==='undefined'||!db)return;
  if(!Array.isArray(db.appealRules))db.appealRules=[];
  const rm=removed();
  PRE.forEach(p=>{if(rm.includes(p.id)||db.appealRules.some(r=>r.id===p.id))return;db.appealRules.push({...p,distanceDays:0,extendHoliday:true,active:true,preset:true,createdAt:'',createdBy:'اقتراح النظام'})});
 }catch(e){}}
 try{const prior=render;render=function(){if(page==='cases')ensure();return prior.apply(this,arguments)}}catch(e){}
 try{const orm=window.removeAppealRuleV10;if(typeof orm==='function')window.removeAppealRuleV10=async function(id){
  const had=(db.appealRules||[]).some(r=>r.id===id);const r=await orm.apply(this,arguments);
  try{if(had&&String(id).indexOf('ar-preset-')===0&&!(db.appealRules||[]).some(x=>x.id===id)){const a=removed();a.push(id);localStorage.setItem(RM,JSON.stringify(a))}}catch(e){}
  return r}}catch(e){}
 try{const oc=window.calculateAppealDeadlineV10;if(typeof oc==='function')window.calculateAppealDeadlineV10=async function(){
  try{
   const rule=(db.appealRules||[]).find(x=>x.id===document.getElementById('v10AppealRule')?.value);
   const st=document.getElementById('v10AppealStart')?.value;
   if(rule&&/^\d{4}-\d{2}-\d{2}$/.test(st||'')){
    const p=st.split('-').map(Number);const dt=new Date(p[0],p[1]-1,p[2]+Number(rule.days||0)+Number(rule.distanceDays||0),12);const wd=dt.getDay();
    if(wd===5||wd===6){const nm=wd===5?'الجمعة':'السبت';
     if(!confirm('تنبيه: آخر يوم محسوب يقع يوم '+nm+'. قد يمتد الميعاد إلى أول يوم عمل بعده (م18 مرافعات)، لكن النظام سيحفظ التاريخ المحسوب الأبكر (الأحوط). لا تعتمد المد إلا بعد تأكيد المحامي. المتابعة؟'))return;}
   }
  }catch(e){}
  return oc.apply(this,arguments)}}catch(e){}
 window.mkAppealEnsurePresets=ensure;
})();

/* ===== WhatsApp session reminders, manual send (added Nov 30) ===== */
;(function(){
 const X=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const nz=s=>String(s||'').toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/\s+/g,' ').trim();
 const pad=n=>String(n).padStart(2,'0');
 const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
 const defDay=()=>{if(window.__mkTmrDay)return window.__mkTmrDay;const d=new Date();d.setDate(d.getDate()+1);return ymd(d)};
 const phone=v=>{
  let d=String(v||'').replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/[^0-9]/g,'');
  if(!d)return '';if(d.startsWith('00'))d=d.slice(2);else if(/^01[0-9]{9}$/.test(d))d='20'+d.slice(1);
  return /^[0-9]{10,15}$/.test(d)?d:'';
 };
 const dayName=s=>{try{const p=s.split('-').map(Number);return new Date(p[0],p[1]-1,p[2],12).toLocaleDateString('ar-EG-u-nu-latn',{weekday:'long'})}catch(e){return ''}};
 function sessionsOn(day){try{return (db.cases||[]).filter(c=>c&&!c.archived&&String(c.date||'').slice(0,10)===day)}catch(e){return []}}
 function clientPhone(name){
  const k=nz(name);if(!k)return '';
  const hits=(db.clients||[]).filter(c=>nz(c.name)===k);
  if(hits.length!==1)return '';          // ambiguous or none: never guess a number
  return phone(hits[0].phone)||phone(hits[0].phone2);
 }
 function clientMsg(c,day){
  return 'السيد/ة '+String(c.client||'').trim()+'،\nنذكّركم بأن جلسة دعواكم'+(c.number?' رقم '+c.number:'')+(c.court?' أمام '+c.court:'')+(c.circuit?' ('+c.circuit+')':'')+' يوم '+dayName(day)+' الموافق '+day+'.\nمكتب هاني شحاتة للمحاماة';
 }
 function digest(list,day){
  const rows=list.slice(0,40).map((c,i)=>(i+1)+') '+String(c.client||'—').trim()+' | '+(c.number?'دعوى '+c.number+' | ':'')+(c.court||'—')+(c.circuit?' | '+c.circuit:'')+(c.action?' | المطلوب: '+String(c.action).replace(/\s+/g,' ').slice(0,100):''));
  return 'جلسات يوم '+dayName(day)+' '+day+' ('+list.length+'):\n\n'+rows.join('\n')+(list.length>40?'\n... و'+(list.length-40)+' أخرى':'');
 }
 const open=url=>window.open(url,'_blank','noopener');
 function panel(){
  let day=defDay();
  let m=document.getElementById('mkRemModal');if(m)m.remove();
  m=document.createElement('div');m.id='mkRemModal';m.setAttribute('dir','rtl');
  m.style.cssText='position:fixed;inset:0;z-index:2147482000;background:#0007;display:flex;align-items:center;justify-content:center;padding:12px';
  const box=document.createElement('div');box.style.cssText='background:#fff;color:#172536;border-radius:14px;max-width:640px;width:100%;max-height:88vh;overflow:auto;padding:14px 16px;box-shadow:0 10px 40px #0006';
  m.appendChild(box);document.body.appendChild(m);
  m.addEventListener('mousedown',e=>{if(e.target===m)m.remove()});
  function draw(){
   const list=sessionsOn(day);
   box.innerHTML='<div style="display:flex;align-items:center;gap:8px;margin-bottom:8px"><b style="flex:1;font-size:16px">📲 تذكيرات الجلسات على واتساب</b><button type="button" class="btn light" data-x>إغلاق</button></div>'+
    '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:8px"><label>التاريخ <input type="date" data-d value="'+X(day)+'" style="padding:5px;border:1px solid #cfd6df;border-radius:8px"></label><span style="color:#667;font-size:12px">'+X(dayName(day))+' · '+list.length+' جلسة</span>'+(list.length?'<button type="button" class="btn goldbtn" data-dg>إرسال ملخص اليوم (لك أو للمحامين)</button>':'')+'</div>'+
    '<div style="font-size:12px;color:#667;margin-bottom:6px">كل زر يفتح واتساب بالرسالة جاهزة وتضغط إرسال بنفسك. لا يُرسل شيء تلقائيا. رسالة الموكل لا تحتوي على أتعاب ولا ملاحظات داخلية.</div>'+
    (list.length?list.map((c,i)=>{const p=clientPhone(c.client);return '<div style="padding:8px 0;border-top:1px solid #e6eaf0;display:flex;gap:8px;align-items:center;flex-wrap:wrap"><div style="flex:1;min-width:200px"><b>'+X(c.client||'—')+'</b><div style="font-size:12px;color:#667">'+X(c.number||'')+' · '+X(c.court||'')+(c.circuit?' · '+X(c.circuit):'')+'</div></div>'+(p?'<button type="button" class="btn light" data-c="'+i+'">إرسال للموكل</button>':'<span style="font-size:12px;color:#a66">لا يوجد رقم مسجل لهذا الموكل (أو الاسم مكرر)</span>')+'</div>'}).join(''):'<div style="padding:12px;color:#778">لا توجد جلسات في هذا اليوم.</div>');
   box.querySelector('[data-x]').onclick=()=>m.remove();
   box.querySelector('[data-d]').onchange=e=>{if(/^\d{4}-\d{2}-\d{2}$/.test(e.target.value)){day=e.target.value;draw()}};
   const dg=box.querySelector('[data-dg]');if(dg)dg.onclick=()=>open('https://wa.me/?text='+encodeURIComponent(digest(list,day)));
   box.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>{const c=list[+b.dataset.c];const p=clientPhone(c.client);if(p)open('https://wa.me/'+p+'?text='+encodeURIComponent(clientMsg(c,day)))});
  }
  draw();
 }
 function inject(){
  const b=document.getElementById('mkTmr');if(!b||b.querySelector('[data-rem]'))return;
  const h=b.firstElementChild;if(!h)return;
  const btn=document.createElement('button');btn.type='button';btn.className='btn goldbtn';btn.dataset.rem='1';btn.textContent='📲 إرسال تذكير واتساب';btn.onclick=panel;
  h.insertBefore(btn,h.children[1]||null);
 }
 try{let q=null;new MutationObserver(()=>{if(q)return;q=setTimeout(()=>{q=null;try{inject()}catch(e){}},200)}).observe(document.body,{childList:true,subtree:true})}catch(_){}
 window.mkRemPanel=panel;window.mkRemClientMsg=clientMsg;window.mkRemDigest=digest;
 try{inject()}catch(e){}
})();

/* ===== Accounts page: tabs instead of a long page, compact summary cards (added Dec 1) ===== */
;(function(){
 if(typeof render!=='function')return;
 const KEY='mk_acc_tab';
 if(!document.getElementById('mkAccCss')){const st=document.createElement('style');st.id='mkAccCss';st.textContent=
  '.mk-acc-stats{grid-template-columns:repeat(auto-fit,minmax(170px,1fr))!important;gap:10px!important}'+
  '.mk-acc-stats .card{padding:12px 14px!important;min-height:0!important;height:auto!important}'+
  '.mk-acc-stats .statnum{font-size:22px!important;margin:4px 0!important}'+
  '.mk-acc-stats .statlabel{font-size:13px!important}'+
  '.mk-acc-stats .sub{font-size:11px!important;margin-top:2px!important}'+
  '#mkAccTabs{display:flex;gap:6px;overflow-x:auto;padding:4px 2px 8px;margin:6px 0 10px;border-bottom:1px solid #e3e8ef;-webkit-overflow-scrolling:touch}'+
  '#mkAccTabs button{flex:0 0 auto;border:1px solid #d8e0e8;background:#fff;color:#172536;border-radius:10px;padding:9px 16px;font-weight:700;cursor:pointer;font-size:14px;white-space:nowrap}'+
  '#mkAccTabs button[aria-selected=true]{background:#c9a24b;border-color:#c9a24b;color:#fff}'+
  '#mkAccTabs .mkb{display:inline-block;min-width:18px;margin-inline-start:6px;padding:0 6px;border-radius:9px;background:#d33;color:#fff;font-size:11px}';
  document.head.appendChild(st)}
 function tabify(){
  const app=document.getElementById('app');if(!app||typeof page==='undefined'||page!=='officeAccounts')return;
  const secs=[...app.querySelectorAll(':scope > section.maktaby-account-accordion')];
  if(!secs.length)return;
  const st=app.querySelector(':scope > .stats');if(st)st.classList.add('mk-acc-stats');
  let bar=document.getElementById('mkAccTabs');if(bar)bar.remove();
  const items=secs.map((s,i)=>{const btn=s.querySelector(':scope > button');const body=s.querySelector(':scope > div');
   const title=((btn&&btn.firstElementChild)?btn.firstElementChild.textContent:'').trim()||('قسم '+(i+1));
   const m=(body&&body.querySelector('h3,h4')?body.querySelector('h3,h4').textContent:'').match(/\((\d+)\)/);
   return {s,btn,body,title,count:m?Number(m[1]):0}});
  let active=null;try{active=sessionStorage.getItem(KEY)}catch(_){}
  if(!items.some(x=>x.title===active))active=(items.find(x=>x.count>0)||items[0]).title;
  bar=document.createElement('div');bar.id='mkAccTabs';bar.setAttribute('role','tablist');bar.dir='rtl';
  const show=title=>{try{sessionStorage.setItem(KEY,title)}catch(_){}
   items.forEach(x=>{const on=x.title===title;x.s.style.display=on?'':'none';if(x.body)x.body.hidden=!on;if(x.btn)x.btn.style.display='none';x.tab.setAttribute('aria-selected',String(on))})};
  items.forEach(x=>{const b=document.createElement('button');b.type='button';b.setAttribute('role','tab');b.innerHTML='';b.append(document.createTextNode(x.title));
   if(x.count>0){const c=document.createElement('span');c.className='mkb';c.textContent=String(x.count);b.append(c)}
   b.onclick=()=>show(x.title);x.tab=b;bar.append(b)});
  secs[0].parentNode.insertBefore(bar,secs[0]);
  show(active);
 }
 window.__mkAfterRenderExtras=(window.__mkAfterRenderExtras||[]);window.__mkAfterRenderExtras.push(function(){try{tabify()}catch(e){console.warn('mk accounts tabs',e)}});
 window.mkAccTabify=tabify;
})();


/* ===== Activity log: paging + filters (added Dec 1) ===== */
;(function(){
 const PAGE=50;
 function css(){if(document.getElementById('mkAuditCss'))return;const s=document.createElement('style');s.id='mkAuditCss';
  s.textContent='#mkAuditBar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 12px}#mkAuditBar input,#mkAuditBar select{padding:9px 10px;border:1px solid #cbd5e1;border-radius:10px;font-family:inherit;font-size:14px;background:#fff;color:#172536;min-width:150px}#mkAuditBar input{flex:1 1 220px}#mkAuditBar .mkAuditCount{color:#64748b;font-size:13px}#mkAuditBar button{padding:9px 16px;border-radius:10px;border:1px solid #cbd5e1;background:#fff;cursor:pointer;font-family:inherit;font-size:14px}#mkAuditBar button.mkAuditMore{background:#0f2743;color:#fff;border-color:#0f2743}';
  document.head.appendChild(s)}
 function build(table){
  const tb=table.querySelector('tbody');if(!tb)return;const rows=[...tb.rows];if(!rows.length)return;
  const wrap=table.parentElement;if(!wrap||!wrap.parentElement)return;
  const cell=(r,i)=>(r.cells[i]?r.cells[i].textContent:'').trim();
  const acts=[...new Set(rows.map(r=>cell(r,2)).filter(Boolean))];
  const secs=[...new Set(rows.map(r=>cell(r,3)).filter(Boolean))];
  const SEC={'clients':'العملاء','cases':'القضايا','tasks':'المهام','expenses':'المصروفات','cloud_expenses':'المصروفات','wallet_transactions':'حركات العهد','transactions':'الحركات المالية','announcements':'الإعلانات','announcement_received':'الإعلانات','powers':'التوكيلات','poa':'التوكيلات','employees':'الموظفون','enumerations':'أرقام الحصر','payroll':'الرواتب','agreements':'الاتفاقات','incomes':'الوارد','fees':'الأتعاب','bonus_request':'البونص','staff':'الموظفون','office':'المكتب'};
  const lab=v=>SEC[v]||v;
  const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const bar=document.createElement('div');bar.id='mkAuditBar';
  bar.innerHTML='<input type="search" id="mkAuditQ" placeholder="ابحث في السجل: اسم، رقم، تفاصيل"><select id="mkAuditAct"><option value="">كل الإجراءات</option>'+acts.map(a=>'<option value="'+esc(a)+'">'+esc(a)+'</option>').join('')+'</select><select id="mkAuditSec"><option value="">كل الأقسام</option>'+secs.map(a=>'<option value="'+esc(a)+'">'+esc(lab(a))+'</option>').join('')+'</select><span class="mkAuditCount" id="mkAuditCount"></span><button type="button" class="mkAuditMore" id="mkAuditMore">عرض المزيد</button>';
  wrap.parentElement.insertBefore(bar,wrap);
  const q=bar.querySelector('#mkAuditQ'),sa=bar.querySelector('#mkAuditAct'),ss=bar.querySelector('#mkAuditSec'),cnt=bar.querySelector('#mkAuditCount'),more=bar.querySelector('#mkAuditMore');
  const st={shown:PAGE};
  function apply(){
   const t=(q.value||'').trim().toLowerCase(),a=sa.value,sec=ss.value;
   let matched=0,shown=0;
   for(const r of rows){
    const ok=(!t||r.textContent.toLowerCase().indexOf(t)>=0)&&(!a||cell(r,2)===a)&&(!sec||cell(r,3)===sec);
    if(!ok){r.style.display='none';continue}
    matched++;
    if(shown<st.shown){r.style.display='';shown++}else r.style.display='none';
   }
   cnt.textContent='عرض '+shown+' من '+matched;
   more.style.display=shown<matched?'':'none';
  }
  bar.addEventListener('input',()=>{st.shown=PAGE;apply()});
  bar.addEventListener('change',()=>{st.shown=PAGE;apply()});
  more.addEventListener('click',()=>{st.shown+=PAGE;apply()});
  apply();
 }
 const SKIP=new Set(['record_id','request_id','id','case_id','employee_id','cloudId','user_id','actor_id','created_at','updated_at','section','action','label','before','after','payload','operation']);
 const LBL={amount:'المبلغ',category:'البند',description:'الوصف',expense_date:'تاريخ المصروف',date:'التاريخ',status:'الحالة',client:'الموكل',client_name:'الموكل',number:'الرقم',receivedBy:'من استلم',receivedDate:'تاريخ الاستلام',employee:'الموظف',employee_name:'الموظف',name:'الاسم',court:'المحكمة',roll:'الرول',decision:'القرار',judgment:'الحكم',session:'الجلسة',title:'العنوان',value:'القيمة',reason:'السبب',note:'ملاحظة',total:'الإجمالي',phone:'الهاتف',type:'النوع',entry_type:'نوع الحركة',created_by:'بواسطة',request_type:'نوع الطلب',review_note:'ملاحظة المراجعة',accused:'المتهم',caseNumber:'رقم الدعوى',enrollmentNumber:'رقم الحصر'};
 const VAL={INSERT:'إضافة',UPDATE:'تعديل',DELETE:'حذف',approved:'معتمد',rejected:'مرفوض',pending:'معلق',credit:'إضافة عهدة',debit:'مصروف'};
 function val(v){
  if(v===null||v===undefined||v==='')return '—';
  if(typeof v==='boolean')return v?'نعم':'لا';
  if(typeof v==='object')return JSON.stringify(v);
  const m=VAL[v];
  return m||String(v);
 }
 function pairs(o,d){
  if(!o||typeof o!=='object')return val(o);
  d=d||0;const out=[];
  for(const k of Object.keys(o)){
   if(SKIP.has(k))continue;
   const v=o[k],L=LBL[k]||k;
   if(v&&typeof v==='object'&&!Array.isArray(v)){if(d<2){const sub=pairs(v,d+1);if(sub)out.push(L+': '+sub)}continue}
   out.push(L+': '+val(v));
  }
  return out.join('، ');
 }
 function diffLines(b,a){
  const keys=[...new Set([...Object.keys(b||{}),...Object.keys(a||{})])].filter(k=>!SKIP.has(k));
  const out=[];
  for(const k of keys){
   if(JSON.stringify((b||{})[k])===JSON.stringify((a||{})[k]))continue;
   out.push((LBL[k]||k)+': '+val((b||{})[k])+' ← '+val((a||{})[k]));
  }
  return out;
 }
 function pretty(t){
  for(const r of t.querySelectorAll('tbody tr')){
   const c=r.cells[r.cells.length-1];if(!c)continue;
   const txt=c.textContent.trim();if(!txt||txt[0]!=='{')continue;
   let d;try{d=JSON.parse(txt)}catch(e){continue}
   let lines=[];
   if(d&&(d.before!==undefined||d.after!==undefined)){
    if(d.before&&d.after)lines=diffLines(d.before,d.after);
    else if(d.after){const p=pairs(d.after);if(p)lines=[p]}
    else {const p=pairs(d.before);if(p)lines=[p]}
    if(!lines.length)lines=['لا تغييرات في الحقول المعروضة'];
   }else{const p=pairs(d);lines=p?[p]:[]}
   if(!lines.length)continue;
   c.textContent='';
   const box=document.createElement('div');
   lines.forEach(L=>{const dv=document.createElement('div');dv.style.cssText='white-space:normal;line-height:1.7';dv.textContent=L;box.appendChild(dv)});
   c.appendChild(box);
  }
 }
 function scan(){
  const c=document.getElementById('auditContent');if(!c)return;
  const t=c.querySelector('table');if(!t||t.dataset.mkPaged==='1')return;
  t.dataset.mkPaged='1';css();pretty(t);build(t);
 }
 let tm=null;const kick=()=>{clearTimeout(tm);tm=setTimeout(scan,120)};
 try{new MutationObserver(kick).observe(document.body,{childList:true,subtree:true})}catch(e){}
 kick();
})();

/* ===== Archive page: tabs + row paging (added Dec 1) ===== */
;(function(){
 const PAGE=50;
 function css(){if(document.getElementById('mkArcCss'))return;const s=document.createElement('style');s.id='mkArcCss';
  s.textContent='#mkArcTabs{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 14px}#mkArcTabs [role=tab]{display:inline-flex;align-items:center;gap:6px;padding:9px 14px;border:1px solid #cbd5e1;border-radius:999px;background:#fff;color:#172536;font-family:inherit;font-size:14px;cursor:pointer}#mkArcTabs [role=tab][aria-selected="true"]{background:#c9a227;border-color:#c9a227;color:#fff}#mkArcTabs .mkb{background:#0f2743;color:#fff;border-radius:999px;padding:1px 8px;font-size:12px}#mkArcTabs [role=tab][aria-selected="true"] .mkb{background:#fff;color:#8a6d12}.mkArcMore{display:flex;align-items:center;gap:10px;margin:10px 0 2px}.mkArcMore span{color:#64748b;font-size:13px}.mkArcMore button{padding:9px 16px;border-radius:10px;border:1px solid #0f2743;background:#0f2743;color:#fff;cursor:pointer;font-family:inherit;font-size:14px}';
  document.head.appendChild(s)}
 function pag(table){
  if(!table||table.dataset.mkP==='1')return;const rows=[...table.querySelectorAll('tbody tr')];if(!rows.length)return;
  table.dataset.mkP='1';const wrap=table.parentElement;if(!wrap||!wrap.parentElement)return;
  let shown=PAGE;
  const foot=document.createElement('div');foot.className='mkArcMore';
  const cnt=document.createElement('span'),btn=document.createElement('button');btn.type='button';btn.textContent='عرض المزيد';
  foot.appendChild(cnt);foot.appendChild(btn);
  const apply=()=>{let v=0;rows.forEach((r,i)=>{const on=i<shown;r.style.display=on?'':'none';if(on)v++});cnt.textContent='عرض '+v+' من '+rows.length;btn.style.display=v<rows.length?'':'none'};
  btn.addEventListener('click',()=>{shown+=PAGE;apply()});
  wrap.parentElement.insertBefore(foot,wrap.nextSibling);apply();
 }
 function pagAll(){document.querySelectorAll('#app section.panel table').forEach(pag)}
 function build(){
  const app=document.getElementById('app');if(!app)return;
  if(!document.getElementById('archiveSearchInput'))return;
  if(document.getElementById('mkArcTabs')){pagAll();return}
  const secs=[...app.querySelectorAll('section.panel')].filter(s=>s.querySelector('table'));
  if(!secs.length)return;
  css();
  const items=secs.map(s=>{const h=s.querySelector('h3');const t=(h?h.textContent:'').trim().replace(/\s*—\s*الأرشيف\s*$/,'');const n=s.querySelectorAll('tbody tr').length;return {s,t,n}}).filter(x=>x.t);
  if(!items.length)return;
  const bar=document.createElement('div');bar.id='mkArcTabs';bar.setAttribute('role','tablist');
  let active=sessionStorage.getItem('mk_arc_tab')||'';
  if(!items.some(x=>x.t===active))active=(items.find(x=>x.n>0)||items[0]).t;
  const show=t=>{items.forEach(x=>{x.s.style.display=x.t===t?'':'none'});[...bar.querySelectorAll('[role=tab]')].forEach(b=>b.setAttribute('aria-selected',String(b.dataset.t===t)));try{sessionStorage.setItem('mk_arc_tab',t)}catch(_){}};
  items.forEach(x=>{const b=document.createElement('button');b.type='button';b.setAttribute('role','tab');b.dataset.t=x.t;b.appendChild(document.createTextNode(x.t));
   if(x.n>0){const c=document.createElement('span');c.className='mkb';c.textContent=String(x.n);b.appendChild(c)}
   b.addEventListener('click',()=>show(x.t));bar.appendChild(b)});
  secs[0].parentNode.insertBefore(bar,secs[0]);
  show(active);pagAll();
 }
 let tm=null;const kick=()=>{clearTimeout(tm);tm=setTimeout(build,120)};
 try{new MutationObserver(kick).observe(document.body,{childList:true,subtree:true})}catch(e){}
 kick();
})();

/* ===== Appeal deadline at case end: archive-row button, editable form, daily reminder until filing is recorded (added Dec 1) ===== */
;(function(){
 const X=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const pad=n=>String(n).padStart(2,'0');
 const fmtD=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
 const todayS=()=>fmtD(new Date());
 const parseD=s=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s||''));if(!m)return null;const d=new Date(+m[1],+m[2]-1,+m[3],12);return d.getFullYear()===+m[1]&&d.getMonth()===+m[2]-1&&d.getDate()===+m[3]?d:null;};
 const addDaysS=(s,n)=>{const d=parseD(s);if(!d)return null;d.setDate(d.getDate()+n);return fmtD(d)};
 const left=x=>{const d=parseD(x&&x.dueDate);if(!d)return 99999;const t=new Date();t.setHours(12,0,0,0);return Math.round((d-t)/86400000)};
 const lead=x=>{const n=Number(x&&x.remindBeforeDays);return n>0?n:10};
 function calcs(){try{return (typeof db!=='undefined'&&db&&Array.isArray(db.appealCalculations))?db.appealCalculations:[]}catch(e){return []}}
 function archCase(i){try{return (db.caseArchive||[])[i]||null}catch(e){return null}}
 function forCase(c){if(!c)return [];const id=String(c.caseId||c.id||'');return calcs().filter(x=>(id&&String(x.caseId||'')===id)||(String(x.client||'').trim()===String(c.client||'').trim()&&String(x.caseNumber||'').trim()===String(c.number||'').trim()))}
 function suggestDays(type){const t=calcs().find(x=>x.appealType===type&&Number(x.baseDays)>0);return t?Number(t.baseDays):''}
 function suggestLead(){const t=calcs().find(x=>Number(x.remindBeforeDays)>0);return t?Number(t.remindBeforeDays):10}
 async function persist(){try{if(typeof save==='function')await save();else localStorage.setItem(STORAGE_KEY,JSON.stringify(db));}catch(e){console.warn('mk appeal save',e)}}
 function statusLine(x){if(x.filed)return 'تم رفع الطعن'+(x.filedDate?' في '+x.filedDate:'');const l=left(x);if(l===99999)return x.status||'';if(l<0)return 'متأخر '+Math.abs(l)+' يوم عن آخر يوم تقديري';if(l===0)return 'آخر يوم تقديري هو اليوم';return 'متبقٍ '+l+' يوم';}
 function calcRow(x){
  return '<div style="padding:8px 0;border-top:1px solid #e6eaf0;display:flex;gap:8px;align-items:center;flex-wrap:wrap"><div style="flex:1;min-width:210px"><b>'+X(x.appealType||'طعن')+'</b> — آخر يوم تقديري: <b>'+X(x.dueDate||'—')+'</b><div style="font-size:12px;color:#667">بدء الميعاد: '+X(x.startEvent||'—')+' ('+X(x.startDate||'—')+') · '+Number(x.baseDays||0)+' يوم · التنبيه قبله بـ '+lead(x)+' يوم</div><div style="font-size:12px;color:'+(x.filed?'#27632a':'#a66')+'">'+X(statusLine(x))+'</div></div>'+(x.filed?'':'<button type="button" class="btn light" data-file="'+X(x.id)+'">✔ تسجيل رفع الطعن</button>')+'</div>';
 }
 async function markFiled(id){
  const x=calcs().find(y=>y.id===id);if(!x)return;
  const d=prompt('تاريخ رفع الطعن فعليًا (YYYY-MM-DD):',todayS());if(d===null)return;
  if(!parseD(d))return alert('صيغة التاريخ غير صحيحة.');
  x.filed=true;x.filedDate=d;x.status='تم رفع الطعن في '+d;x.filedBy=(typeof currentUser!=='undefined'&&currentUser&&currentUser.name)||'';
  try{const cs=[...(db.cases||[]),...(db.caseArchive||[])];const cid=String(x.caseId||'');const c=cs.find(y=>(cid&&String(y.caseId||y.id||'')===cid)||(String(y.client||'').trim()===String(x.client||'').trim()&&String(y.number||'').trim()===String(x.caseNumber||'').trim()));if(c&&Array.isArray(c.appealDeadlines)){const r=c.appealDeadlines.find(y=>y.id===x.id);if(r){r.filed=true;r.filedDate=d;r.status=x.status;}}}catch(e){}
  await persist();
  (window.__mkaRfs||[]).forEach(f=>{try{f()}catch(e){}});
 }
 function openModal(archiveIdx){
  const c=archCase(archiveIdx);if(!c)return alert('لم يتم العثور على القضية في الأرشيف.');
  let m=document.getElementById('mkAppealCaseModal');if(m)m.remove();
  m=document.createElement('div');m.id='mkAppealCaseModal';m.setAttribute('dir','rtl');
  m.style.cssText='position:fixed;inset:0;z-index:2147482000;background:#0007;display:flex;align-items:center;justify-content:center;padding:12px';
  const box=document.createElement('div');box.style.cssText='background:#fff;color:#172536;border-radius:14px;max-width:560px;width:100%;max-height:88vh;overflow:auto;padding:14px 16px;box-shadow:0 10px 40px #0006';
  m.appendChild(box);document.body.appendChild(m);
  m.addEventListener('mousedown',e=>{if(e.target===m)m.remove()});
  function due(){const st=box.querySelector('[data-f=start]').value,n=Number(box.querySelector('[data-f=days]').value);return (parseD(st)&&Number.isInteger(n)&&n>0)?addDaysS(st,n):''}
  function paintDue(){const d=due();box.querySelector('[data-due]').textContent=d?('آخر يوم تقديري للطعن: '+d+' (يوم الواقعة لا يدخل في المدة)'):'أدخل تاريخ البدء وعدد الأيام ليظهر آخر يوم تقديري'}
  function draw(){
   const mine=forCase(c);
   box.innerHTML='<div style="display:flex;align-items:center;gap:8px;margin-bottom:8px"><b style="flex:1;font-size:16px">⚖️ حساب مواعيد الطعن</b><button type="button" class="btn light" data-x>إغلاق</button></div>'+
   '<div style="font-size:13px;color:#445;margin-bottom:8px">القضية: <b>'+X(c.client||'—')+'</b>'+(c.number?' — دعوى رقم '+X(c.number):'')+(c.court?' — '+X(c.court):'')+(c.judgmentSessionDate?'<br>جلسة الحكم: '+X(c.judgmentSessionDate):'')+'</div>'+
   '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">'+
   '<label style="font-size:13px">نوع الطعن<select data-f=type style="width:100%;padding:7px;border:1px solid #cfd6df;border-radius:8px"><option value="">اختر</option><option>استئناف</option><option>نقض</option></select></label>'+
   '<label style="font-size:13px">واقعة بدء الميعاد<select data-f=event style="width:100%;padding:7px;border:1px solid #cfd6df;border-radius:8px"><option>من تاريخ صدور الحكم</option><option>من تاريخ إعلان الحكم</option><option>واقعة أخرى يحددها المحامي</option></select></label>'+
   '<label style="font-size:13px">تاريخ بدء الميعاد<input type="date" data-f=start value="'+X(c.judgmentSessionDate||'')+'" style="width:100%;padding:7px;border:1px solid #cfd6df;border-radius:8px"></label>'+
   '<label style="font-size:13px">عدد أيام الميعاد<input type="number" min="1" max="1000" data-f=days placeholder="يكتبه المحامي" style="width:100%;padding:7px;border:1px solid #cfd6df;border-radius:8px"></label>'+
   '<label style="font-size:13px">التنبيه قبل الميعاد بـ (أيام)<input type="number" min="1" max="60" data-f=lead value="'+suggestLead()+'" style="width:100%;padding:7px;border:1px solid #cfd6df;border-radius:8px"></label>'+
   '</div>'+
   '<div data-due class="notice" style="margin-top:8px"></div>'+
   '<div class="actions" style="margin-top:10px"><button type="button" class="btn goldbtn" data-save>احسب واحفظ على ملف القضية</button></div>'+
   '<div style="font-size:12px;color:#667;margin-top:8px">لا يفترض النظام مدة قانونية من تلقاء نفسه؛ عدد الأيام وواقعة البدء يحددهما المحامي في هذا النموذج ويمكن تعديلهما كل مرة. بعد الحفظ يبدأ تنبيه يومي قبل الميعاد بالمدة المحددة ويستمر حتى تسجيل رفع الطعن.</div>'+
   '<h3 style="margin:14px 0 4px;font-size:14px">المواعيد المحفوظة لهذه القضية</h3><div data-list>'+(mine.length?mine.map(calcRow).join(''):'<div style="padding:8px;color:#778;font-size:13px">لا توجد مواعيد طعن محفوظة لهذه القضية بعد.</div>')+'</div>';
   box.querySelector('[data-x]').onclick=()=>m.remove();
   box.querySelectorAll('[data-f]').forEach(el=>el.addEventListener('input',paintDue));
   box.querySelector('[data-f=type]').addEventListener('change',()=>{const s=suggestDays(box.querySelector('[data-f=type]').value);if(s!==''&&!box.querySelector('[data-f=days]').value)box.querySelector('[data-f=days]').value=s;paintDue()});
   box.querySelector('[data-save]').onclick=async()=>{
    const type=box.querySelector('[data-f=type]').value;
    const event=box.querySelector('[data-f=event]').value;
    const start=box.querySelector('[data-f=start]').value;
    const days=Number(box.querySelector('[data-f=days]').value);
    const ld=Number(box.querySelector('[data-f=lead]').value)||10;
    if(!type)return alert('اختر نوع الطعن (استئناف / نقض).');
    if(!parseD(start))return alert('أدخل تاريخ بدء الميعاد الصحيح.');
    if(!Number.isInteger(days)||days<1||days>1000)return alert('أدخل عدد أيام الميعاد (رقم صحيح من 1 إلى 1000).');
    const dueDate=addDaysS(start,days);
    const item={id:'ac-'+Date.now(),client:c.client||'',caseNumber:c.number||'',court:c.court||'',caseId:String(c.caseId||c.id||''),judgmentDate:c.judgmentSessionDate||'',judgmentText:c.judgmentText||'',appealType:type,startEvent:event,startDate:start,baseDays:days,distanceDays:0,remindBeforeDays:ld,dueDate,filed:false,filedDate:'',calculatedAt:new Date().toISOString(),calculatedBy:(typeof currentUser!=='undefined'&&currentUser&&currentUser.name)||'',status:'تقديري — ينتظر مراجعة واعتماد المحامي'};
    try{if(!Array.isArray(db.appealCalculations))db.appealCalculations=[];db.appealCalculations.unshift(item);c.appealDeadlines=Array.isArray(c.appealDeadlines)?c.appealDeadlines:[];c.appealDeadlines.unshift({...item});}catch(e){}
    await persist();
    alert('تم حفظ الميعاد على ملف القضية.\nآخر يوم تقديري للطعن: '+dueDate+'\nيبدأ التنبيه اليومي قبل الميعاد بـ '+ld+' يوم ويستمر حتى تسجيل رفع الطعن.');
    draw();
   };
   box.querySelectorAll('[data-file]').forEach(b=>b.onclick=()=>markFiled(b.dataset.file));
   const rf=()=>{if(document.body.contains(m))draw()};
   if(!window.__mkaRfs)window.__mkaRfs=[];window.__mkaRfs.push(rf);
   paintDue();
  }
  draw();
 }
 /* daily reminder: starts <lead> days before the deadline (default 10), repeats every day until the filing is recorded */
 const DAYKEY='mk_appeal_remind_v1';
 function dueList(){return calcs().filter(x=>!x.filed&&parseD(x.dueDate)&&left(x)<=lead(x))}
 function remindCheck(force){
  const list=dueList();if(!list.length)return;
  const t=todayS();let seen={};try{seen=JSON.parse(localStorage.getItem(DAYKEY)||'{}')}catch(e){}
  const fresh=list.filter(x=>seen[x.id]!==t);
  if(!force&&!fresh.length)return;
  const show=force?list:fresh;
  show.forEach(x=>seen[x.id]=t);try{localStorage.setItem(DAYKEY,JSON.stringify(seen))}catch(e){}
  let m=document.getElementById('mkAppealRemindModal');if(m)m.remove();
  m=document.createElement('div');m.id='mkAppealRemindModal';m.setAttribute('dir','rtl');
  m.style.cssText='position:fixed;inset:0;z-index:2147482001;background:#0007;display:flex;align-items:center;justify-content:center;padding:12px';
  const box=document.createElement('div');box.style.cssText='background:#fff;color:#172536;border-radius:14px;max-width:560px;width:100%;max-height:85vh;overflow:auto;padding:14px 16px;box-shadow:0 10px 40px #0006';
  m.appendChild(box);document.body.appendChild(m);
  m.addEventListener('mousedown',e=>{if(e.target===m)m.remove()});
  box.innerHTML='<div style="display:flex;align-items:center;gap:8px;margin-bottom:8px"><b style="flex:1;font-size:16px">⏳ تنبيه مواعيد الطعن</b><button type="button" class="btn light" data-x>إغلاق تنبيه اليوم</button></div>'+
   '<div style="font-size:12px;color:#667;margin-bottom:6px">يظهر هذا التنبيه يوميًا حتى يتم تسجيل رفع الطعن لكل ميعاد.</div>'+
   show.map(x=>'<div style="padding:8px 0;border-top:1px solid #e6eaf0;display:flex;gap:8px;align-items:center;flex-wrap:wrap"><div style="flex:1;min-width:210px"><b>'+X(x.client||'—')+'</b> — دعوى '+X(x.caseNumber||'—')+' — '+X(x.appealType||'طعن')+'<div style="font-size:12px;color:#a66">آخر يوم تقديري: <b>'+X(x.dueDate)+'</b> · '+X(statusLine(x))+'</div></div><button type="button" class="btn goldbtn" data-file="'+X(x.id)+'">✔ تسجيل رفع الطعن</button></div>').join('');
  box.querySelector('[data-x]').onclick=()=>m.remove();
  box.querySelectorAll('[data-file]').forEach(b=>b.onclick=async()=>{await markFiled(b.dataset.file);if(document.body.contains(m))m.remove()});
 }
 /* inject a "مواعيد الطعن" button into each finished-case row on the archive page */
 function injectButtons(){
  try{
   if(typeof page==='undefined'||page!=='archive')return;
   const hs=[...document.querySelectorAll('#app h3')].find(h=>h.textContent.indexOf('القضايا والجلسات المنتهية')>=0);
   if(!hs)return;const sec=hs.closest('section');if(!sec)return;
   sec.querySelectorAll('tbody tr').forEach(tr=>{
    if(tr.dataset.mkaBtn)return;tr.dataset.mkaBtn='1';
    const tl=tr.querySelector('button[onclick*="openCaseTimeline109"]');if(!tl)return;
    const mm=/openCaseTimeline109\((\d+)/.exec(tl.getAttribute('onclick')||'');if(!mm)return;
    const b=document.createElement('button');b.type='button';b.className='btn goldbtn';b.textContent='⚖️ مواعيد الطعن';
    b.addEventListener('click',()=>openModal(+mm[1]));
    tl.parentNode.insertBefore(b,tl);
   });
  }catch(e){}
 }
 try{window.__mkAfterRenderExtras=(window.__mkAfterRenderExtras||[]);window.__mkAfterRenderExtras.push(function(){try{injectButtons()}catch(e){}try{remindCheck(false)}catch(e){}})}catch(e){}
 /* offer the calculation right after a case is ended */
 try{const oa=window.archiveCase;if(typeof oa==='function'&&!oa.__mka){const w=function(){const before=(db.caseArchive||[]).length;const r=oa.apply(this,arguments);try{if((db.caseArchive||[]).length>before){const idx=db.caseArchive.length-1;setTimeout(()=>{try{if(confirm('هل تريد حساب مواعيد الطعن (استئناف / نقض) لهذه القضية الآن؟'))openModal(idx)}catch(e){}},60)}}catch(e){}return r};w.__mka=1;window.archiveCase=w}}catch(e){}
 window.mkAppealCaseModal=openModal;window.mkAppealRemindCheck=remindCheck;window.mkAppealMarkFiled=markFiled;
 try{setTimeout(()=>remindCheck(false),4000)}catch(e){}
})();


/* ===== Stability: clear banner + retry on cloud-load failure; pause cloud sync until a load succeeds (added Dec 1) ===== */
;(function(){
 const LIMIT=3;
 function banner(){
  let b=document.getElementById('mkCloudFailBar');
  if(!b){
   b=document.createElement('div');b.id='mkCloudFailBar';b.setAttribute('dir','rtl');
   b.style.cssText='position:fixed;left:12px;right:12px;bottom:12px;z-index:2147481900;background:#7a1f1f;color:#fff;border-radius:12px;padding:10px 14px;display:none;align-items:center;gap:10px;box-shadow:0 8px 30px #0006;font-size:14px';
   b.innerHTML='<span style="flex:1" data-msg></span><button type="button" data-retry style="background:#fff;color:#7a1f1f;border:0;border-radius:8px;padding:7px 14px;font-weight:700;cursor:pointer">إعادة المحاولة</button><button type="button" data-hide style="background:transparent;color:#fff;border:1px solid #fff5;border-radius:8px;padding:7px 10px;cursor:pointer">إخفاء</button>';
   document.body.appendChild(b);
   b.querySelector('[data-retry]').addEventListener('click',async()=>{
    const btn=b.querySelector('[data-retry]');btn.disabled=true;btn.textContent='جارٍ التحميل...';
    try{await window.loadCloudState();}catch(e){}
    btn.disabled=false;btn.textContent='إعادة المحاولة';
    if(window.__mkCloudLoadFailed){try{alert('ما زال التحميل يفشل: '+(window.__mkCloudLoadError||''));}catch(_){}}
   });
   b.querySelector('[data-hide]').addEventListener('click',()=>{b.style.display='none'});
  }
  return b;
 }
 function showFail(msg){const b=banner();b.querySelector('[data-msg]').textContent='تعذر تحميل بيانات السحابة'+(msg?': '+msg:'')+' — المعروض آخر بيانات محفوظة على هذا الجهاز، والمزامنة متوقفة حتى ينجح التحميل.';b.style.display='flex';}
 function hideFail(){const b=document.getElementById('mkCloudFailBar');if(b)b.style.display='none';}
 function reset(){window.__mkCloudFailCount=0;window.__mkCloudLoadFailed=false;window.__mkCloudLoadError='';hideFail();}
 try{
  const orig=window.loadCloudState;
  if(typeof orig==='function'&&!orig.__mkStab){
   const w=async function(){
    try{const r=await orig.apply(this,arguments);reset();return r;}
    catch(e){
     const n=(window.__mkCloudFailCount||0)+1;window.__mkCloudFailCount=n;
     window.__mkCloudLoadError=(e&&e.message)||String(e);
     if(n>=LIMIT){window.__mkCloudLoadFailed=true;try{showFail(window.__mkCloudLoadError)}catch(_){ }}
     throw e;
    }
   };
   w.__mkStab=1;window.loadCloudState=w;
  }
 }catch(e){}
 /* Pause the cloud write only after repeated load failures: local edits keep
    working and save locally, but the cloud sync stops with a clear reason
    instead of risking a stale snapshot overwriting newer cloud data. */
 try{
  const osc=window.saveCloudState;
  if(typeof osc==='function'&&!osc.__mkStab){
   const w=async function(){
    if(window.__mkCloudLoadFailed)throw new Error('المزامنة متوقفة لأن آخر تحميل من السحابة فشل. اضغط «إعادة المحاولة» في الشريط الأحمر ثم احفظ من جديد.');
    return osc.apply(this,arguments);
   };
   w.__mkStab=1;window.saveCloudState=w;
  }
 }catch(e){}
 window.mkCloudFailShow=showFail;window.mkCloudFailHide=hideFail;window.mkCloudFailReset=reset;
})();

/* ===== Archive row dual-write (phase 1 of on-demand loading): every successful shared save also keeps a live copy of the archive sections in a separate state row id='archive'. No behavior change; prepares on-demand loading (added Dec 1) ===== */
;(function(){
 const KEYS=['caseArchive','taskArchive','announcementArchive','clientArchive','poaArchive'];
 async function dualWrite(){
  try{
   if(window.__mkArchiveRowDenied)return;
   if(typeof sb==='undefined'||typeof canManageOffice!=='function'||!canManageOffice())return;
   if(typeof db==='undefined'||!db)return;
   const data={};KEYS.forEach(k=>{data[k]=Array.isArray(db[k])?db[k]:[]});
   const now=new Date().toISOString();
   const r=await sb.from('office_shared_state').upsert({id:'archive',data,updated_at:now},{onConflict:'id'});
   if(r&&r.error){const m=String(r.error.message||r.error);window.__mkArchiveRowError=m;window.__mkArchiveRowOk=false;
    if(/row-level security|permission denied|JWT|403|401/i.test(m))window.__mkArchiveRowDenied=1;return}
   window.__mkArchiveRowError='';window.__mkArchiveRowOk=true;
  }catch(e){window.__mkArchiveRowError=(e&&e.message)||String(e);window.__mkArchiveRowOk=false}
 }
 try{
  const oc=window.callAtomicStateSave;
  if(typeof oc==='function'&&!oc.__mkDual){
   const w=async function(){const r=await oc.apply(this,arguments);try{
    // Skip the archive copy when the save wrote nothing (a no-change delta returns an empty result)
    // and when the archive row was already refused by the database this session.
    const wrote=!!(r&&typeof r==='object'&&('office_shared_state_updated_at' in r||'employee_shared_state_updated_at' in r));
    if(arguments[0]&&arguments[0].shared&&wrote)setTimeout(()=>{try{dualWrite()}catch(e){}},1500)}catch(e){}return r};
   w.__mkDual=1;window.callAtomicStateSave=w;
  }
 }catch(e){}
 window.mkArchiveDualWrite=dualWrite;
})();

/* ===== Stability guard: keep the load-failure and sync-pause wrappers installed (added Dec 1) ===== */
;(function(){
 function install(){
  try{
   const l=window.loadCloudState;
   if(typeof l==='function'&&!l.__mkStab){
    const w=async function(){
     try{const r=await l.apply(this,arguments);window.__mkCloudFailCount=0;window.__mkCloudLoadFailed=false;window.__mkCloudLoadError='';try{window.mkCloudFailHide&&window.mkCloudFailHide()}catch(_){}return r;}
     catch(e){
      const n=(window.__mkCloudFailCount||0)+1;window.__mkCloudFailCount=n;window.__mkCloudLoadError=(e&&e.message)||String(e);
      if(n>=3){window.__mkCloudLoadFailed=true;try{window.mkCloudFailShow&&window.mkCloudFailShow(window.__mkCloudLoadError)}catch(_){}}
      throw e;
     }
    };
    w.__mkStab=1;window.loadCloudState=w;
   }
  }catch(e){}
  try{
   const s=window.saveCloudState;
   if(typeof s==='function'&&!s.__mkStab){
    const w=async function(){
     if(window.__mkCloudLoadFailed)throw new Error('المزامنة متوقفة لأن آخر تحميل من السحابة فشل. اضغط «إعادة المحاولة» في الشريط الأحمر ثم احفظ من جديد.');
     return s.apply(this,arguments);
    };
    w.__mkStab=1;window.saveCloudState=w;
   }
  }catch(e){}
 }
 install();
 try{setInterval(install,2000)}catch(e){}
})();

/* ===== Stability: warn before closing the tab while a cloud save is running or pending (added Dec 1) ===== */
;(function(){
 let inflight=0;
 function wrap(){
  try{
   const s=window.saveCloudState;
   if(typeof s==='function'&&!s.__mkInflight){
    const w=async function(){inflight++;try{return await s.apply(this,arguments);}finally{inflight=Math.max(0,inflight-1);}};
    w.__mkInflight=1;
    for(const k of Object.keys(s)){try{w[k]=s[k];}catch(e){}}
    window.saveCloudState=w;
   }
  }catch(e){}
 }
 wrap();
 try{setInterval(wrap,2000);}catch(e){}
 window.addEventListener('beforeunload',function(e){
  if(inflight>0||window.__maktabyStateSyncPending===true){
   e.preventDefault();e.returnValue='';return '';
  }
 });
 window.mkUnloadGuardState=function(){return {inflight:inflight,pending:window.__maktabyStateSyncPending===true};};
})();


/* ===== Speed: show the saved local copy at once after login, refresh from the cloud in the background (added Dec 1, v2 with server access check) ===== */
;(function(){
 const KEY='mk_cache_owner';
 let firstDone=false;
 function owner(){try{return currentUser?String(currentUser.id)+'|'+String(currentUser.role):'';}catch(e){return '';}}
 function showShield(){
  if(document.getElementById('mkInstantShield'))return;
  const d=document.createElement('div');d.id='mkInstantShield';d.setAttribute('dir','rtl');
  d.style.cssText='position:fixed;inset:0;z-index:2147480000;background:transparent;cursor:progress';
  const t=document.createElement('div');
  t.style.cssText='position:fixed;top:0;left:0;right:0;z-index:2147480001;background:#123b63;color:#fff;text-align:center;font-size:13px;padding:5px 10px';
  t.id='mkInstantBar';t.textContent='جارٍ تحديث البيانات من السحابة… المعروض آخر نسخة محفوظة على هذا الجهاز';
  document.body.appendChild(d);document.body.appendChild(t);
 }
 function hideShield(){['mkInstantShield','mkInstantBar'].forEach(id=>{const e=document.getElementById(id);if(e)e.remove();});}
 function clearMarker(){try{localStorage.removeItem(KEY);}catch(e){}}
 /* The cached copy is drawn only after the server has just confirmed this session can read the shared state row. */
 async function serverAllows(){
  try{
   const table=currentUser.role==='employee'?'employee_shared_state':'office_shared_state';
   const probe=sb.from(table).select('updated_at').eq('id','main').maybeSingle();
   const timeout=new Promise((_,rej)=>setTimeout(()=>rej(new Error('probe timeout')),5000));
   const r=await Promise.race([probe,timeout]);
   return !!(r&&!r.error&&r.data&&r.data.updated_at);
  }catch(e){return false;}
 }
 function install(){
  try{
   const f=window.loadCloudState;
   if(typeof f==='function'&&!f.__mkInstant){
    const w=async function(){
     const first=!firstDone;firstDone=true;
     let shown=false;
     if(first){
      try{
       const me=owner();
       if(me&&localStorage.getItem(KEY)===me&&typeof window.render==='function'&&await serverAllows()&&owner()===me){
        showShield();shown=true;window.render();
       }
      }catch(e){hideShield();shown=false;}
     }
     try{
      const r=await f.apply(this,arguments);
      try{const me=owner();if(me)localStorage.setItem(KEY,me);}catch(e){}
      return r;
     }catch(e){
      clearMarker();
      if(shown){try{const a=document.getElementById('app');if(a)a.innerHTML='';}catch(_){}}
      throw e;
     }finally{
      if(shown)hideShield();
     }
    };
    for(const k of Object.keys(f)){try{w[k]=f[k];}catch(e){}}
    w.__mkInstant=1;window.loadCloudState=w;
   }
  }catch(e){}
 }
 install();
 try{setInterval(install,2000);}catch(e){}
 try{if(window.sb&&sb.auth&&sb.auth.onAuthStateChange)sb.auth.onAuthStateChange(function(ev){if(ev==='SIGNED_OUT'){clearMarker();hideShield();}});}catch(e){}
 window.mkInstantOpenState=function(){return {owner:owner(),cached:(function(){try{return localStorage.getItem(KEY)}catch(e){return null}})(),shield:!!document.getElementById('mkInstantShield')};};
 window.__mkInstantTestReset=function(){firstDone=false;};
})();

/* ===== Admin-only: export a full local backup file now (added Dec 1) ===== */
;(function(){
 function isAdm(){try{return typeof currentUser!=='undefined'&&currentUser&&currentUser.role==='admin';}catch(e){return false;}}
 function stamp(){const d=new Date(),p=n=>String(n).padStart(2,'0');return d.getFullYear()+p(d.getMonth()+1)+p(d.getDate())+'-'+p(d.getHours())+p(d.getMinutes());}
 function doExport(){
  if(!isAdm()){alert('تصدير النسخة الاحتياطية متاح للمدير فقط.');return;}
  try{
   const payload={app:'maktaby',exportedAt:new Date().toISOString(),by:(currentUser&&currentUser.name)||'',data:db};
   const blob=new Blob([JSON.stringify(payload)],{type:'application/json'});
   const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='maktaby-backup-'+stamp()+'.json';
   document.body.appendChild(a);a.click();
   setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1500);
   alert('تم تنزيل النسخة الاحتياطية على جهازك. احفظها في مكان آمن — تحتوي بيانات الموكلين والمالية.');
  }catch(e){alert('تعذر إنشاء النسخة الاحتياطية: '+(e.message||e));}
 }
 function mount(){
  const nav=document.getElementById('nav');if(!nav)return;
  let b=nav.querySelector('[data-mkbackup]');
  if(isAdm()){
   if(!b){b=document.createElement('button');b.type='button';b.dataset.mkbackup='1';b.textContent='نسخة احتياطية الآن';b.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();doExport();});nav.appendChild(b);}
  }else if(b){b.remove();}
 }
 try{mount();setInterval(mount,2000);}catch(e){}
 window.mkExportBackup=doExport;
})();

/* ===== Fix: keep the accounts tabs after custody actions that redraw the page directly (added Dec 2) ===== */
;(function(){
 try{
  if(typeof renderOfficeAccountsV54==='function'&&!renderOfficeAccountsV54.__mkTabs){
   const prior=renderOfficeAccountsV54;
   const w=function(){try{const a=document.getElementById('app');if(a&&a.dataset)delete a.dataset.accountsGrouped}catch(e){}const r=prior.apply(this,arguments);try{if(typeof window.mkAccTabify==='function')window.mkAccTabify()}catch(e){console.warn('mk accounts tabs',e)}return r};
   w.__mkTabs=1;
   renderOfficeAccountsV54=w;
  }
 }catch(e){console.warn('mk accounts tabs wrap',e)}
})();

/* ===== Salaries: totals row "إجمالي المستحق" under the salaries table (added Dec 2) ===== */
;(function(){
 function num(t){const s=String(t||'').replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[^0-9.\-]/g,'');const n=parseFloat(s);return isFinite(n)?n:0}
 function fmt(n,money){return money?(Math.round(n*100)/100).toLocaleString('en-EG',{minimumFractionDigits:2,maximumFractionDigits:2})+' ج.م':String(Math.round(n*100)/100)}
 function addTotals(){
  try{
   if(typeof page==='undefined'||page!=='payroll')return;
   const app=document.getElementById('app');if(!app)return;
   const panel=[...app.querySelectorAll('section')].find(s=>{const h=s.querySelector('h3');return h&&/الرواتب وصافي المستحقات/.test(h.textContent||'')});
   if(!panel)return;
   const t=panel.querySelector('table');if(!t||t.querySelector('tfoot'))return;
   const heads=[...t.querySelectorAll('thead th')].map(x=>x.textContent.trim());
   const rows=[...t.querySelectorAll('tbody tr')];
   if(!heads.length||!rows.length||!heads.includes('صافي المستحق'))return;
   const money=['الراتب الأساسي','البونص المالي','الخصومات','صافي المستحق'],plain=['أيام البونص المعتمدة'];
   const tr=document.createElement('tr');tr.className='mk-total-row';tr.style.cssText='font-weight:800;background:#f4f1e6';
   heads.forEach((h,i)=>{const td=document.createElement('td');
    if(i===0)td.textContent='إجمالي المستحق';
    else if(money.includes(h)||plain.includes(h)){let s=0;rows.forEach(r=>{const c=r.children[i];if(c)s+=num(c.textContent)});td.textContent=fmt(s,money.includes(h))}
    tr.appendChild(td)});
   const f=document.createElement('tfoot');f.appendChild(tr);t.appendChild(f);
  }catch(e){console.warn('mk salaries total',e)}
 }
 window.__mkAfterRenderExtras=(window.__mkAfterRenderExtras||[]);window.__mkAfterRenderExtras.push(function(){addTotals()});
 window.mkSalaryTotals=addTotals;
})();

/* ===== Instant feedback: redraw the screen at once when a save starts, then confirm or restore when it ends (added Dec 2) ===== */
;(function(){
 const stats={early:0,afterFail:0};
 function typing(){try{const el=document.activeElement;return !!(el&&el.matches&&el.matches('#app .session-view input, #app .session-view textarea, #app .session-view select, #app input:focus, #app textarea:focus'));}catch(e){return false}}
 function redraw(kind){
  try{
   if(typeof render!=='function'||typeof currentUser==='undefined'||!currentUser)return;
   if(document.hidden||document.querySelector('#modal.show')||window.__maktabySessionWriteInProgress||typing())return;
   stats[kind]++;render();
  }catch(e){console.warn('mk instant redraw',e)}
 }
 function wrap(name){
  const f=window[name];
  if(typeof f!=='function'||f.__mkInstant2)return;
  const w=async function(){
   setTimeout(()=>redraw('early'),0);
   try{return await f.apply(this,arguments);}
   catch(e){setTimeout(()=>redraw('afterFail'),0);throw e;}
  };
  w.__mkInstant2=1;
  for(const k of Object.keys(f)){try{w[k]=f[k]}catch(e){}}
  window[name]=w;
 }
 try{wrap('saveCloudState');wrap('saveOperationalStateV10');}catch(e){console.warn('mk instant wrap',e)}
 window.mkInstantUiStats=function(){return {early:stats.early,afterFail:stats.afterFail}};
})();

/* ===== Client activity feed: one chronological list of sessions, tasks, announcements, expenses, documents (added Dec 2) ===== */
;(function(){
 const PAGE=25;
 function el(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e}
 function same(a,b){return String(a||'').trim().replace(/\s+/g,' ')===String(b||'').trim().replace(/\s+/g,' ')&&String(a||'').trim()!==''}
 function money(n){return (Number(n)||0).toLocaleString('en-US',{maximumFractionDigits:2})+' ج'}
 function collect(name){
  const ev=[];const d=db||{};
  (d.cases||[]).forEach(c=>{if(same(c.client,name)||(Array.isArray(c.clients)&&c.clients.some(x=>same(x,name))))ev.push({date:String(c.date||'').slice(0,10),icon:'⚖',type:'جلسة',text:['قضية '+(c.number||''),c.court,c.action].filter(Boolean).join(' · '),detail:c.result||''})});
  (d.tasks||[]).forEach(t=>{if(same(t.client,name))ev.push({date:String(t.date||'').slice(0,10),icon:'▤',type:'مهمة',text:[t.task,t.assignee].filter(Boolean).join(' · '),detail:t.status||''})});
  (d.announcements||[]).forEach(a=>{if(same(a.client,name))ev.push({date:String(a.deliveryDate||a.receivedDate||a.session||'').slice(0,10),icon:'⚑',type:'إعلان',text:[a.kind,a.number].filter(Boolean).join(' · '),detail:a.status||''})});
  (d.cloudExpenses||[]).forEach(x=>{if(same(x.client,name))ev.push({date:String(x.date||'').slice(0,10),icon:'＋',type:'مصروف',text:[x.title,x.category].filter(Boolean).join(' · '),detail:canManageOffice()?money(x.amount):''})});
  (d.clientDocuments||[]).forEach(x=>{if(same(x.client_name,name))ev.push({date:String(x.created_at||'').slice(0,10),icon:'📎',type:'مستند',text:x.file_name||'',detail:x.category||''})});
  if(isAdmin())(d.transactions||[]).forEach(x=>{if(x&&!x.voidedAt&&x.kind==='وارد'&&same(x.client,name))ev.push({date:String(x.date||'').slice(0,10),icon:'ج',type:'وارد',text:x.enrollmentNumber?('رقم حصر '+x.enrollmentNumber):'دفعة',detail:money(x.amount)})});
  ev.sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  return ev;
 }
 function build(){
  try{
   if(typeof page==='undefined'||page!=='clientProfile'||typeof currentUser==='undefined'||!currentUser)return;
   const app=document.getElementById('app');if(!app)return;
   const name=typeof selectedClientNameV54!=='undefined'?selectedClientNameV54:'';if(!name)return;
   const old=document.getElementById('mkFeed');if(old)old.remove();
   const ev=collect(name);
   const box=el('details','panel');box.id='mkFeed';box.style.marginTop='14px';box.open=ev.length>0&&ev.length<=PAGE;
   const sum=el('summary',null,'سجل نشاط الموكل ('+ev.length+')');sum.style.cssText='cursor:pointer;font-weight:800';box.appendChild(sum);
   const list=el('div');list.style.marginTop='10px';box.appendChild(list);
   let shown=0;
   const more=el('button','btn light','عرض المزيد');more.type='button';more.style.marginTop='10px';
   function paint(){
    ev.slice(shown,shown+PAGE).forEach(e=>{
     const row=el('div');row.style.cssText='display:flex;gap:10px;align-items:flex-start;padding:8px 0;border-bottom:1px solid #e3e8ef';
     row.appendChild(el('span',null,e.icon)).style.cssText='min-width:22px;text-align:center';
     const mid=el('div');mid.style.flex='1';
     const t=el('div',null,e.type+': '+(e.text||'—'));t.style.fontWeight='700';mid.appendChild(t);
     if(e.detail){const s=el('div',null,e.detail);s.style.cssText='color:#5b6b7c;font-size:13px';mid.appendChild(s)}
     row.appendChild(mid);const dt=el('span',null,e.date||'—');dt.style.cssText='color:#5b6b7c;font-size:13px;white-space:nowrap';row.appendChild(dt);
     list.appendChild(row)});
    shown=Math.min(ev.length,shown+PAGE);more.style.display=shown<ev.length?'':'none';
   }
   more.onclick=paint;
   if(!ev.length)list.appendChild(el('div',null,'لا توجد أنشطة مسجلة لهذا الموكل بعد.'));else paint();
   box.appendChild(more);app.appendChild(box);
  }catch(e){console.warn('mk feed',e)}
 }
 window.__mkAfterRenderExtras=(window.__mkAfterRenderExtras||[]);window.__mkAfterRenderExtras.push(function(){build()});
 try{const a=document.getElementById('app');if(a){let q=null;new MutationObserver(()=>{if(q)return;q=setTimeout(()=>{q=null;try{if(page==='clientProfile'&&!document.getElementById('mkFeed'))build()}catch(e){}},150)}).observe(a,{childList:true})}}catch(e){}
 window.mkClientFeed=build;window.mkClientFeedCollect=collect;
})();

/* ===== Pipeline board: kanban view of the existing CRM leads by status (added Dec 2). Uses the existing crm_leads table and statuses; no new storage. ===== */
;(function(){
 const STAGES=['جديد','تم التواصل','متابعة','تم تحديد مقابلة','تم التعاقد','مرفوض'];
 const PAGEKEY='crmBoard';
 let rows=[],loading=false,loadErr='';
 function el(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e}
 async function load(){
  if(loading)return;loading=true;loadErr='';
  try{
   const r=await sb.from('crm_leads').select('id,client_name,phone,legal_type,lead_status,next_followup,assigned_to,created_at').order('created_at',{ascending:false});
   if(r.error)throw r.error;rows=r.data||[];
  }catch(e){loadErr=e.message||'تعذر التحميل'}
  finally{loading=false}
  if(page===PAGEKEY)draw();
 }
 async function move(id,to){
  const row=rows.find(x=>x.id===id);if(!row||row.lead_status===to)return;
  if(!canManageOffice()){alert('تعديل العملاء المحتملين متاح للمدير ومديرة المكتب فقط.');return}
  const from=row.lead_status;row.lead_status=to;draw();
  try{
   const r=await sb.from('crm_leads').update({lead_status:to,updated_at:new Date().toISOString()}).eq('id',id);
   if(r&&r.error)throw r.error;
  }catch(e){row.lead_status=from;draw();alert('تعذر نقل العميل: '+(e.message||'خطأ في الحفظ')+'\nتمت إعادة البطاقة لمكانها.')}
 }
 function draw(){
  if(page!==PAGEKEY)return;
  const app=document.getElementById('app');if(!app)return;
  if(!canManageOffice()){app.textContent='لوحة المراحل متاحة للمدير ومديرة المكتب فقط.';return}
  app.textContent='';
  const head=el('div','pagehead');const h=el('div');h.appendChild(el('h1',null,'لوحة مراحل العملاء'));h.appendChild(el('div','sub','اسحب البطاقة إلى المرحلة التالية أو اخترها من القائمة. نفس بيانات وحالات العملاء المحتملين في CRM.'));head.appendChild(h);
  const act=el('div','actions');const rf=el('button','btn light','تحديث');rf.type='button';rf.onclick=load;act.appendChild(rf);head.appendChild(act);app.appendChild(head);
  if(loadErr){const n=el('div','notice','تعذر تحميل العملاء المحتملين: '+loadErr);n.setAttribute('role','alert');app.appendChild(n)}
  if(loading&&!rows.length){app.appendChild(el('div','notice','جارٍ التحميل…'));return}
  const t=new Date().toISOString().slice(0,10);
  const wrap=el('div');wrap.style.cssText='display:flex;gap:12px;overflow-x:auto;align-items:flex-start;padding-bottom:12px';wrap.dir='rtl';
  STAGES.forEach(s=>{
   const items=rows.filter(x=>x.lead_status===s);
   const col=el('div');col.style.cssText='flex:0 0 250px;background:#f4f6fa;border:1px solid #e3e8ef;border-radius:12px;padding:10px;min-height:120px';
   col.dataset.stage=s;
   const ch=el('div',null,s+' ('+items.length+')');ch.style.cssText='font-weight:800;margin-bottom:8px';col.appendChild(ch);
   col.addEventListener('dragover',e=>{e.preventDefault();col.style.background='#eaf0f8'});
   col.addEventListener('dragleave',()=>{col.style.background='#f4f6fa'});
   col.addEventListener('drop',e=>{e.preventDefault();col.style.background='#f4f6fa';const id=e.dataTransfer.getData('text/plain');if(id)move(id,s)});
   items.forEach(x=>{
    const c=el('div');c.draggable=true;c.dataset.id=x.id;c.style.cssText='background:#fff;border:1px solid #d8e0e8;border-radius:10px;padding:9px;margin-bottom:8px;cursor:grab';
    c.addEventListener('dragstart',e=>{e.dataTransfer.setData('text/plain',x.id);e.dataTransfer.effectAllowed='move'});
    const n=el('div',null,x.client_name||'—');n.style.fontWeight='700';c.appendChild(n);
    const sub=[x.legal_type,x.phone].filter(Boolean).join(' · ');if(sub){const d=el('div',null,sub);d.style.cssText='font-size:13px;color:#5b6b7c';c.appendChild(d)}
    if(x.next_followup){const late=x.next_followup<=t&&!['تم التعاقد','مرفوض'].includes(s);const f=el('div',null,'متابعة: '+x.next_followup);f.style.cssText='font-size:13px;color:'+(late?'#c0392b':'#5b6b7c')+(late?';font-weight:700':'');c.appendChild(f)}
    const sel=el('select');sel.setAttribute('aria-label','نقل إلى مرحلة');sel.style.cssText='margin-top:6px;width:100%';
    STAGES.forEach(o=>{const op=el('option',null,o);op.value=o;if(o===s)op.selected=true;sel.appendChild(op)});
    sel.onchange=()=>move(x.id,sel.value);c.appendChild(sel);
    col.appendChild(c)});
   wrap.appendChild(col)});
  app.appendChild(wrap);
 }
 function ensureNav(){
  const nav=document.getElementById('nav')||document.querySelector('.nav');if(!nav)return;
  let b=nav.querySelector('[data-page="'+PAGEKEY+'"]');
  if(!canManageOffice()){if(b)b.style.display='none';return}
  if(!b){b=document.createElement('button');b.type='button';b.dataset.page=PAGEKEY;b.textContent='لوحة مراحل العملاء';
   b.onclick=()=>{if(!currentUser)return;page=PAGEKEY;render();};
   const crm=nav.querySelector('[data-page="crm"]');if(crm&&crm.nextSibling)nav.insertBefore(b,crm.nextSibling);else nav.appendChild(b)}
  b.style.display='';
 }
 const prior=render;
 render=function(){
  try{ensureNav()}catch(e){}
  if(typeof page!=='undefined'&&page===PAGEKEY&&typeof currentUser!=='undefined'&&currentUser){
   const t=document.getElementById('topTitle');if(t)t.textContent='لوحة مراحل العملاء';
   document.querySelectorAll('.nav button').forEach(x=>x.classList.toggle('active',x.dataset.page===PAGEKEY));
   draw();if(!rows.length&&!loading)load();else if(rows.length&&!loading&&!window.__mkBoardFresh){window.__mkBoardFresh=1;load();setTimeout(()=>{window.__mkBoardFresh=0},20000)}
   return;
  }
  return prior.apply(this,arguments);
 };
 window.mkBoard={draw,load,move,rows:()=>rows,stages:STAGES};
})();

/* ===== Sync speed: the 15-second fallback poll first checks tiny version stamps and skips the full reload when nothing changed (added Dec 2) ===== */
;(function(){
 const stats={skipped:0,full:0,probeErr:0};
 async function probe(){
  const tabs=currentUser&&currentUser.role==='employee'?['employee_shared_state']:['office_shared_state','employee_shared_state'].concat(currentUser&&currentUser.role==='admin'?['office_financial_state']:[]);
  const run=Promise.all(tabs.map(t=>sb.from(t).select('updated_at').eq('id','main').maybeSingle().then(r=>({t,r}))));
  const to=new Promise((_,rej)=>setTimeout(()=>rej(new Error('probe timeout')),4000));
  const res=await Promise.race([run,to]);
  for(const x of res){if(!x.r||x.r.error||!x.r.data||!x.r.data.updated_at)return false;if(x.r.data.updated_at!==cloudStateVersions[x.t])return false;}
  return true;
 }
 function gate(fn){
  let ticks=0;
  return async function(){
   ticks++;
   try{
    if(!currentUser||document.hidden||window.__maktabyCloudRefreshPending||ticks%4===0||!navigator.onLine){stats.full++;return fn.apply(this,arguments);}
    const same=await probe();
    if(same){stats.skipped++;return;}
   }catch(e){stats.probeErr++;}
   stats.full++;return fn.apply(this,arguments);
  };
 }
 try{
  const si=window.setInterval;
  if(!si.__mkSyncGate){
   const w=function(fn,ms){
    let f=fn;
    try{if(ms===15000&&typeof fn==='function'&&String(fn).indexOf('15-second-fallback')>=0)f=gate(fn);}catch(e){}
    const rest=Array.prototype.slice.call(arguments,2);
    return si.apply(this,[f,ms].concat(rest));
   };
   w.__mkSyncGate=1;window.setInterval=w;
  }
 }catch(e){console.warn('mk sync gate',e)}
 window.mkSyncGate=gate;window.mkSyncGateStats=function(){return {skipped:stats.skipped,full:stats.full,probeErr:stats.probeErr}};
})();

/* ===== Salaries: cancel / undo for deductions and bonuses, kept with a visible mark (added Dec 2) ===== */
;(function(){
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function find(kind,id){return kind==='ded'?(db.payrollEntries||[]).find(x=>String(x.id)===String(id)):(db.approvalRequests||[]).find(x=>String(x.id)===String(id)&&x.request_type==='bonus_request')}
 function meta(kind,x){return kind==='ded'?x:(x.payload||{})}
 async function act(kind,id,undo){
  try{
   if(!isAdmin())return alert('إلغاء الخصم أو البونص متاح للمدير الرئيسي فقط.');
   if(window.__mkPayCancelBusy)return;
   const x=find(kind,id);if(!x)return alert('السجل غير موجود. حدّث الصفحة وحاول مرة أخرى.');
   const m=meta(kind,x);
   if(undo&&!m.cancelledAt)return;if(!undo&&m.cancelledAt)return;
   const what=kind==='ded'?'الخصم':'البونص';
   let reason='';
   if(!undo){reason=prompt('سبب إلغاء '+what+' (إجباري). سيبقى السجل ظاهرًا مع علامة "ملغي" ولا يُحذف:','');if(reason===null)return;if(!reason.trim())return alert('سبب الإلغاء مطلوب.');}
   else if(!confirm('التراجع عن إلغاء '+what+' وإعادته للحساب؟'))return;
   window.__mkPayCancelBusy=true;
   const now=new Date().toISOString(),by=currentUser.name;
   const log=(Array.isArray(m.cancelLog)?m.cancelLog.slice():[]);log.push({action:undo?'restore':'cancel',at:now,by,reason:reason.trim()});
   const apply=o=>{if(undo){delete o.cancelledAt;delete o.cancelledBy;delete o.cancelReason}else{o.cancelledAt=now;o.cancelledBy=by;o.cancelReason=reason.trim()}o.cancelLog=log;return o};
   if(kind==='ded'){
    const snap=JSON.parse(JSON.stringify(x));
    apply(x);
    try{await persistPayrollV951();render();alert(undo?'تمت إعادة الخصم للحساب.':'تم إلغاء الخصم وبقي ظاهرًا بعلامة "ملغي". الصافي أُعيد حسابه.');}
    catch(e){Object.keys(x).forEach(k=>delete x[k]);Object.assign(x,snap);render();alert('تعذر الحفظ ولم يتغير شيء: '+(e.message||e));}
   }else{
    const np=apply({...(x.payload||{})});
    const {data,error}=await sb.from('approval_requests').update({payload:np}).eq('id',x.id).eq('status','approved').select('id');
    if(error||!data?.length){alert('تعذر الحفظ ولم يتغير شيء: '+(error?.message||'السجل لم يعد معتمدًا'));}
    else{await loadCloudState();render();alert(undo?'تمت إعادة البونص للحساب.':'تم إلغاء البونص وبقي ظاهرًا بعلامة "ملغي". الصافي أُعيد حسابه.');}
   }
  }catch(e){alert('تعذر التنفيذ: '+(e.message||e))}
  finally{window.__mkPayCancelBusy=false}
 }
 window.mkPayCancel=(k,i)=>act(k,i,false);window.mkPayRestore=(k,i)=>act(k,i,true);
 function decorate(){
  try{
   if(typeof page==='undefined'||page!=='payroll'||!isAdmin())return;
   const app=document.getElementById('app');if(!app)return;
   const panel=[...app.querySelectorAll('section')].find(s=>{const h=s.querySelector('h3');return h&&/تفاصيل حركات الشهر/.test(h.textContent||'')});
   const t=panel&&panel.querySelector('table');if(!t||t.dataset.mkCancel)return;t.dataset.mkCancel='1';
   const hr=t.querySelector('thead tr');if(hr){const th=document.createElement('th');th.textContent='إلغاء / تراجع';hr.appendChild(th)}
   t.querySelectorAll('tbody tr').forEach(tr=>{
    const kind=tr.dataset.payKind,id=tr.dataset.payId;const td=document.createElement('td');
    if(!kind||!id){tr.appendChild(td);return}
    const x=find(kind,id),m=x?meta(kind,x):{};
    if(m.cancelledAt){
     tr.style.cssText='background:#fdf0f0;color:#8a2b2b';[...tr.children].forEach(c=>c.style.textDecoration='line-through');
     td.innerHTML='<b>ملغي</b><div style="font-size:11px">'+esc(String(m.cancelledAt).slice(0,10))+' — '+esc(m.cancelledBy||'')+'<br>'+esc(m.cancelReason||'')+'</div><button type="button" class="btn light" onclick="mkPayRestore(\''+esc(kind)+'\',\''+esc(id)+'\')">تراجع عن الإلغاء</button>';
    }else td.innerHTML='<button type="button" class="btn danger" onclick="mkPayCancel(\''+esc(kind)+'\',\''+esc(id)+'\')">إلغاء</button>';
    tr.appendChild(td);
   });
  }catch(e){console.warn('mk pay cancel',e)}
 }
 window.__mkAfterRenderExtras=(window.__mkAfterRenderExtras||[]);window.__mkAfterRenderExtras.push(function(){decorate()});
})();

/* ===== Task follow-up board: who finished / who is late, overdue alert, monthly report, tick in "مهامي" (added Dec 3) ===== */
;(function(){
 const X=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const nk=s=>String(s==null?'':s).toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/\./g,' ').replace(/\s+/g,' ').trim();
 const done=s=>{try{return taskStatusIsCompletedV10(s)}catch(e){return ['تم التنفيذ','منتهي'].includes(s)}};
 const td=()=>{try{return today()}catch(e){return new Date().toISOString().slice(0,10)}};
 const mgr=()=>{try{return canManageOffice()}catch(e){return false}};
 const d10=v=>String(v||'').slice(0,10);
 function groups(){
  const g=new Map();
  const get=(id,name)=>{const n=nk(name);let k=id?('id:'+id):(n&&n!=='الاداري'?('n:'+n):'none');
   if(!id&&k.startsWith('n:')){for(const [kk,v] of g){if(v.nk===n&&kk!=='none'){k=kk;break}}}
   if(!g.has(k))g.set(k,{key:k,nk:n,name:k==='none'?'غير مسند':name,open:[],done:[]});return g.get(k)};
  (db.employees||[]).filter(e=>e&&e.id&&e.name).forEach(e=>get(e.id,e.name));
  (db.tasks||[]).forEach(t=>{if(!t)return;const gr=get(t.assigneeId,t.assignee);(done(t.status)?gr.done:gr.open).push(t)});
  (db.taskArchive||[]).forEach(t=>{if(!t)return;const gr=get(t.assigneeId,t.assignee||t.completedBy);gr.done.push(t)});
  return [...g.values()];
 }
 function stats(g,t0){
  const late=g.open.filter(t=>d10(t.date)&&d10(t.date)<t0),dueToday=g.open.filter(t=>d10(t.date)===t0);
  const doneToday=g.done.filter(t=>d10(t.completionDate)===t0);
  return {late,dueToday,doneToday};
 }
 function monthStats(g,m){
  const all=[...g.open,...g.done].filter(t=>d10(t.date).slice(0,7)===m);
  const dn=all.filter(t=>done(t.status));
  const onTime=dn.filter(t=>!d10(t.completionDate)||!d10(t.date)||d10(t.completionDate)<=d10(t.date));
  const t0=td();const notDone=all.length-dn.length;const overdueOpen=all.filter(t=>!done(t.status)&&d10(t.date)<t0).length;
  return {total:all.length,done:dn.length,onTime:onTime.length,lateDone:dn.length-onTime.length,notDone,overdueOpen,rate:all.length?Math.round(dn.length*100/all.length):null};
 }
 let month=td().slice(0,7);
 function monthTable(gs){
  const rows=gs.map(g=>({g,s:monthStats(g,month)})).filter(x=>x.s.total>0);
  if(!rows.length)return '<div class="sub">لا توجد مهام مستحقة في هذا الشهر.</div>';
  return '<table><thead><tr><th>الموظف</th><th>مهام الشهر</th><th>منجزة</th><th>في الموعد</th><th>منجزة متأخرًا</th><th>غير منجزة</th><th>متأخرة حاليًا</th><th>نسبة الإنجاز</th></tr></thead><tbody>'+rows.map(({g,s})=>`<tr><td><b>${X(g.name)}</b></td><td>${s.total}</td><td>${s.done}</td><td>${s.onTime}</td><td>${s.lateDone}</td><td>${s.notDone}</td><td style="${s.overdueOpen?'color:#b3261e;font-weight:700':''}">${s.overdueOpen}</td><td><b>${s.rate==null?'—':s.rate+'%'}</b></td></tr>`).join('')+'</tbody></table>';
 }
 function build(){
  const t0=td(),gs=groups();
  const rows=gs.map(g=>({g,s:stats(g,t0)})).filter(x=>x.g.open.length||x.g.done.length);
  const today_=rows.map(({g,s})=>`<tr><td><b>${X(g.name)}</b></td><td>${g.open.length}</td><td>${s.dueToday.length}</td><td style="${s.late.length?'color:#b3261e;font-weight:800':''}">${s.late.length}</td><td style="color:#1b6e3c;font-weight:700">${s.doneToday.length}</td><td style="font-size:12px">${s.late.slice(0,4).map(t=>X(t.task||'—')+' ('+X(d10(t.date))+')').join('<br>')}${s.late.length>4?'<br>…':''}</td></tr>`).join('');
  return `<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:12px"><h2 style="margin:0;flex:1">متابعة مهام الموظفين</h2><button type="button" class="btn light" onclick="mkBoardPrint()">طباعة تقرير الشهر</button><button type="button" class="btn danger" onclick="mkBoardClose()">إغلاق</button></div>
  <section class="panel"><h3>اليوم (${X(t0)})</h3><div style="overflow:auto"><table><thead><tr><th>الموظف</th><th>مهام مفتوحة</th><th>مستحقة اليوم</th><th>متأخرة</th><th>أُنجزت اليوم</th><th>أقدم المتأخرات</th></tr></thead><tbody>${today_||'<tr><td colspan="6">لا توجد بيانات.</td></tr>'}</tbody></table></div></section>
  <section class="panel" style="margin-top:14px" id="mkBoardMonth"><div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><h3 style="margin:0;flex:1">تقرير الإنجاز الشهري لكل موظف</h3><label>الشهر <input type="month" value="${X(month)}" onchange="mkBoardMonth(this.value)"></label></div><div style="overflow:auto;margin-top:8px" id="mkBoardMonthBody">${monthTable(gs)}</div><div class="sub" style="margin-top:6px">تُحسب المهام حسب تاريخ الاستحقاق. "في الموعد" = أُنجزت في تاريخ الاستحقاق أو قبله.</div></section>`;
 }
 function open(){
  if(!mgr())return;let ov=document.getElementById('mkBoard');
  if(!ov){ov=document.createElement('div');ov.id='mkBoard';ov.dir='rtl';ov.style.cssText='position:fixed;inset:0;z-index:9000;background:#f5f6f8;overflow:auto;padding:18px';document.body.appendChild(ov)}
  ov.innerHTML=build();
 }
 window.mkBoardOpen=open;
 window.mkBoardClose=()=>{const o=document.getElementById('mkBoard');if(o)o.remove()};
 window.mkBoardMonth=v=>{if(!/^\d{4}-\d{2}$/.test(v||''))return;month=v;const b=document.getElementById('mkBoardMonthBody');if(b)b.innerHTML=monthTable(groups())};
 window.mkBoardPrint=()=>{
  const html=`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>تقرير إنجاز المهام ${X(month)}</title><style>body{font-family:Tahoma,Arial,sans-serif;padding:24px}h1{text-align:center;font-size:20px}table{width:100%;border-collapse:collapse;margin-top:14px}th,td{border:1px solid #999;padding:8px;text-align:center}th{background:#eee}</style></head><body><h1>تقرير إنجاز المهام عن شهر ${X(month)}</h1>${monthTable(groups())}<script>window.onload=function(){window.print()}<\/script></body></html>`;
  const w=window.open('','_blank');if(!w)return alert('اسمح بالنوافذ المنبثقة للطباعة.');w.document.open();w.document.write(html);w.document.close();
 };
 function nav(){
  try{
   const n=document.getElementById('nav');if(!n||typeof currentUser==='undefined'||!currentUser)return;
   let b=n.querySelector('[data-mk="taskboard"]');
   if(!mgr()){if(b)b.remove();return}
   if(!b){b=document.createElement('button');b.dataset.mk='taskboard';b.textContent='متابعة المهام';b.type='button';b.onclick=ev=>{ev.stopPropagation();open()};n.appendChild(b)}
  }catch(e){console.warn('mk board nav',e)}
 }
 /* automatic overdue alert, once per day per person per browser session */
 function alertOnce(){
  try{
   if(typeof currentUser==='undefined'||!currentUser||!Array.isArray(db.tasks))return;
   const key='mkOverdueAlert:'+td()+':'+(currentUser.id||currentUser.name);
   if(sessionStorage.getItem(key)||document.getElementById('mkOverdueBar'))return;
   const t0=td();let msg='',act='';
   if(mgr()){
    const gs=groups().map(g=>({g,s:stats(g,t0)})).filter(x=>x.s.late.length);
    const n=gs.reduce((a,x)=>a+x.s.late.length,0);
    if(!n){sessionStorage.setItem(key,'1');return}
    msg=`يوجد ${n} مهمة متأخرة لدى ${gs.length} من الموظفين/البنود.`;act='<button type="button" class="btn goldbtn" onclick="mkBoardOpen();mkBarDismiss()">عرض المتابعة</button>';
   }else{
    const u=currentUser,mine=(db.tasks||[]).filter(t=>!done(t.status)&&((t.assigneeId&&u.id&&t.assigneeId===u.id)||nk(t.assignee)===nk(u.name)));
    const late=mine.filter(t=>d10(t.date)&&d10(t.date)<t0).length,due=mine.filter(t=>d10(t.date)===t0).length;
    if(!late&&!due){sessionStorage.setItem(key,'1');return}
    msg=(late?`لديك ${late} مهمة متأخرة. `:'')+(due?`ولديك ${due} مهمة مستحقة اليوم.`:'');
   }
   const bar=document.createElement('div');bar.id='mkOverdueBar';bar.dir='rtl';bar.style.cssText='position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:9500;background:#fff3f1;border:1px solid #e0a39b;color:#8a2b21;border-radius:12px;padding:10px 16px;box-shadow:0 6px 24px rgba(0,0,0,.18);display:flex;gap:10px;align-items:center;max-width:92vw';
   bar.innerHTML=`<b>⏰ تنبيه المهام</b><span>${X(msg)}</span>${act}<button type="button" class="btn light" onclick="mkBarDismiss()">تم</button>`;
   window.mkBarDismiss=()=>{sessionStorage.setItem(key,'1');bar.remove()};
   document.body.appendChild(bar);
  }catch(e){console.warn('mk overdue alert',e)}
 }
 /* tick button inside "مهامي" using the existing completion flows */
 function ticks(){
  try{
   const box=document.getElementById('mkMine');if(!box||box.dataset.mkTick)return;
   const tb=box.querySelector('table');if(!tb)return;
   const canAdmin=mgr(),canReq=(typeof isLimitedStaff==='function'&&isLimitedStaff());
   box.dataset.mkTick='1';if(!canAdmin&&!canReq)return;
   const t0=td();const hr=tb.querySelector('thead tr');if(hr)hr.appendChild(document.createElement('th'));
   tb.querySelectorAll('tbody tr').forEach(tr=>{
    const c=tr.children;const date=(c[0]?.textContent||'').trim(),name=(c[1]?.textContent||'').trim();
    const cell=document.createElement('td');tr.appendChild(cell);
    if(date&&date<t0)tr.style.background='#fff3f1';
    const idxs=[];(db.tasks||[]).forEach((t,i)=>{if(String(t.task||'').trim()===name&&d10(t.date)===date&&!done(t.status))idxs.push(i)});
    if(idxs.length!==1)return;
    const b=document.createElement('button');b.type='button';b.className='btn goldbtn';b.textContent='✔ تم';
    b.onclick=()=>{const i=idxs[0];if(canAdmin&&typeof completeAdminTaskV745==='function')completeAdminTaskV745(i);else if(typeof requestTaskCompletionV104==='function')requestTaskCompletionV104(i)};
    cell.appendChild(b);
   });
  }catch(e){console.warn('mk ticks',e)}
 }
 window.__mkAfterRenderExtras=(window.__mkAfterRenderExtras||[]);window.__mkAfterRenderExtras.push(function(){nav();ticks();setTimeout(alertOnce,1500)});
 window.mkBoardStats=()=>groups().map(g=>({name:g.name,open:g.open.length,done:g.done.length}));
})();

/* ===== Sync cost: the fallback poll sleeps in a background tab, backs off while the user is idle, and catches up the moment the tab is looked at again (added Dec 3) ===== */
;(function(){
 try{
  const si=window.setInterval,prevGate=window.mkSyncGate;
  if(!si||si.__mkSyncPace)return;
  const cfg=window.mkSyncCfg||(window.mkSyncCfg={});
  if(cfg.idleMs==null)cfg.idleMs=45000;
  if(cfg.idleStride==null)cfg.idleStride=4;
  if(cfg.approvalIdleStride==null)cfg.approvalIdleStride=2;
  if(cfg.resumeJitterMs==null)cfg.resumeJitterMs=1500;
  const stats={ticks:0,hiddenSkipped:0,idleSkipped:0,resume:0,approvalSkipped:0};
  let lastTouch=Date.now(),poller=null,approvals=null,lastResume=0;
  const now=()=>Date.now();
  const isIdle=()=>now()-lastTouch>=(cfg.idleMs||45000);
  function touch(){
   const was=now()-lastTouch;
   lastTouch=now();
   if(was>=(cfg.idleMs||45000))resumeSoon();
  }
  function resumeSoon(){
   if(now()-lastResume<4000)return;
   lastResume=now();stats.resume++;
   setTimeout(()=>{try{if(!document.hidden&&typeof approvals==='function')approvals()}catch(e){}},Math.random()*(cfg.resumeJitterMs||1500));
  }
  ['pointerdown','mousedown','keydown','wheel','touchstart','mousemove','scroll'].forEach(ev=>{try{document.addEventListener(ev,touch,{passive:true,capture:true})}catch(e){}});
  try{document.addEventListener('visibilitychange',()=>{if(!document.hidden){lastTouch=now();resumeSoon()}},false)}catch(e){}
  const w=function(fn,ms){
   let f=fn;
   try{
    const src=typeof fn==='function'?String(fn):'';
    if(ms===15000&&src.indexOf('15-second-fallback')>=0){
     poller=fn;
     f=function(){
      stats.ticks++;
      try{
       if(document.hidden){stats.hiddenSkipped++;return}
       if(!currentUser)return fn.apply(this,arguments);
       if(window.__maktabyCloudRefreshPending){stats.idleSkipped++;return}
       if(isIdle()&&stats.ticks%(cfg.idleStride||4)!==0){stats.idleSkipped++;return}
      }catch(e){}
      return fn.apply(this,arguments);
     };
     if(typeof prevGate==='function')f=prevGate(f);
    }else if(ms===20000&&src.indexOf('refreshApprovalRequests')>=0){
     approvals=fn;let n=0;
     f=function(){
      n++;
      try{
       if(document.hidden){stats.approvalSkipped++;return}
       if(isIdle()&&n%(cfg.approvalIdleStride||2)!==0){stats.approvalSkipped++;return}
      }catch(e){}
      return fn.apply(this,arguments);
     };
    }
   }catch(e){console.warn('mk sync pace',e)}
   const rest=Array.prototype.slice.call(arguments,2);
   return si.apply(this,[f,ms].concat(rest));
  };
  w.__mkSyncPace=1;window.setInterval=w;
  window.mkSyncPaceStats=function(){return {ticks:stats.ticks,hiddenSkipped:stats.hiddenSkipped,idleSkipped:stats.idleSkipped,approvalSkipped:stats.approvalSkipped,resume:stats.resume,idleMs:cfg.idleMs,idleStride:cfg.idleStride,wired:!!poller,approvals:!!approvals}};
 }catch(e){console.warn('mk sync pace init',e)}
})();

/* ===== Save safety: a failed save is said out loud, kept on screen, and a cloud refresh cannot silently drop it (added Dec 3) ===== */
;(function(){
 const S={pending:false,msg:'',conflict:false,at:0,blocked:0,retries:0};
 function bar(){
  let b=document.getElementById('mkSaveFailBar');
  if(!b){
   b=document.createElement('div');b.id='mkSaveFailBar';b.setAttribute('dir','rtl');
   b.style.cssText='position:fixed;left:12px;right:12px;bottom:12px;z-index:2147481950;background:#8a4b00;color:#fff;border-radius:12px;padding:10px 14px;display:none;align-items:center;gap:10px;box-shadow:0 8px 30px #0006;font-size:14px';
   b.innerHTML='<span style="flex:1" data-msg></span><button type="button" data-retry style="background:#fff;color:#8a4b00;border:0;border-radius:8px;padding:7px 14px;font-weight:700;cursor:pointer">إعادة المحاولة</button><button type="button" data-cloud style="background:transparent;color:#fff;border:1px solid #fff6;border-radius:8px;padding:7px 10px;cursor:pointer">تحميل نسخة السحابة</button>';
   document.body.appendChild(b);
   b.querySelector('[data-retry]').addEventListener('click',()=>retry(b));
   b.querySelector('[data-cloud]').addEventListener('click',()=>loadCloudCopy(b));
  }
  return b;
 }
 function show(){
  const b=bar();
  b.querySelector('[data-msg]').textContent=S.conflict
   ?'لم يتم حفظ تعديلك: جهاز آخر حفظ تغييرات أحدث. تعديلك ما زال ظاهرًا على الشاشة ولم يُرسل. اختر «إعادة المحاولة» أو «تحميل نسخة السحابة» للتخلي عن تعديلك.'
   :'لم يتم حفظ تعديلك على السحابة. تعديلك ما زال ظاهرًا على الشاشة ولم يُرسل، والمزامنة موقوفة حتى تحلّ الأمر: «إعادة المحاولة» أو «تحميل نسخة السحابة» للتخلي عن تعديلك.';
  b.style.display='flex';
 }
 function hide(){const b=document.getElementById('mkSaveFailBar');if(b)b.style.display='none'}
 function clear(){S.pending=false;S.msg='';S.conflict=false;S.at=0;window.__mkAllowReload=false;hide()}
 function mark(e){
  const msg=(e&&e.message)||String(e||'');
  // Read-only previews refuse every write. A background/automatic save attempt must not
  // raise the "your edit was not saved" bar when nothing was edited locally.
  if(/PREVIEW_READONLY/.test(msg)){
   try{if(typeof mkLastGoodSnapshot!=='undefined'&&mkLastGoodSnapshot===JSON.stringify(db)){console.warn('[preview] background save blocked, no local change');return;}}catch(_){}
  }
  S.pending=true;S.msg=msg;S.conflict=/تعارض|MAKTABY_CONFLICT|40001/i.test(msg);S.at=Date.now();
  try{show()}catch(_){ }
 }
 async function retry(b){
  const btn=b.querySelector('[data-retry]');if(!btn||btn.disabled)return;
  btn.disabled=true;btn.textContent='جارٍ الحفظ...';S.retries++;
  try{
   if(typeof window.saveCloudState!=='function')throw new Error('دالة الحفظ غير متاحة');
   await window.saveCloudState();
   clear();
  }catch(e){
   mark(e);
   try{alert('ما زال الحفظ يفشل: '+((e&&e.message)||e))}catch(_){}
  }finally{btn.disabled=false;btn.textContent='إعادة المحاولة'}
 }
 async function loadCloudCopy(b){
  const btn=b.querySelector('[data-cloud]');if(!btn||btn.disabled)return;
  if(!confirm('تحميل نسخة السحابة؟ سيتم التخلي عن تعديلك غير المحفوظ واستبدال الشاشة بأحدث نسخة من السحابة.'))return;
  btn.disabled=true;btn.textContent='جارٍ التحميل...';
  try{
   clear();window.__mkAllowReload=true;
   if(typeof window.loadCloudState==='function')await window.loadCloudState();
  }catch(e){
   mark(e);try{alert('تعذر تحميل نسخة السحابة: '+((e&&e.message)||e))}catch(_){}
  }finally{btn.disabled=false;btn.textContent='تحميل نسخة السحابة'}
 }
 /* 1) every save attempt reports failure to the user instead of failing quietly */
 try{
  const oc=window.callAtomicStateSave;
  if(typeof oc==='function'&&!oc.__mkSaveSafe){
   const w=async function(){
    try{const r=await oc.apply(this,arguments);if(S.pending)clear();return r}
    catch(e){mark(e);throw e}
   };
   w.__mkSaveSafe=1;window.callAtomicStateSave=w;
  }
 }catch(e){console.warn('mk save safe',e)}
 /* 2) while an unsaved edit is waiting, a cloud refresh must not replace the screen */
 try{
  const ol=window.loadCloudState;
  if(typeof ol==='function'&&!ol.__mkSaveGuard){
   const w=async function(){
    if(S.pending&&!window.__mkAllowReload){S.blocked++;return null}
    return ol.apply(this,arguments);
   };
   w.__mkSaveGuard=1;window.loadCloudState=w;
  }
 }catch(e){console.warn('mk save guard',e)}
 window.mkSaveFailStats=function(){return {pending:S.pending,conflict:S.conflict,at:S.at,blockedReloads:S.blocked,retries:S.retries,msg:S.msg}};
 window.mkSaveFailClear=clear;
})();
/* ===== Biometric device lock (WebAuthn platform authenticator): optional per-device lock screen on top of the normal login; password login stays fully intact (added Dec 3) ===== */
;(function(){
 const KEY='mkBioLock.v1';
 const b64u=a=>btoa(String.fromCharCode(...new Uint8Array(a))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
 const unb64u=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
 const readLock=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){return null}};
 const hasSession=()=>{try{return Object.keys(localStorage).some(k=>k.startsWith('sb-')&&k.endsWith('-auth-token'))}catch(e){return false}};
 async function supported(){
  if(!window.PublicKeyCredential||!navigator.credentials)return false;
  try{return !!(await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())}catch(e){return false}
 }
 window.mkBioLockSupported=supported;
 window.mkBioLockEnabled=()=>!!readLock();
 window.mkBioLockEnable=async function(){
  if(typeof currentUser==='undefined'||!currentUser)return alert('سجّل الدخول أولًا.');
  if(!(await supported()))return alert('هذا الجهاز أو المتصفح لا يدعم الدخول بالبصمة أو الوجه.');
  try{
   const cred=await navigator.credentials.create({publicKey:{
    challenge:crypto.getRandomValues(new Uint8Array(32)),
    rp:{name:'MAKTABY PRO 10'},
    user:{id:new TextEncoder().encode(String(currentUser.id)),name:String(currentUser.email||currentUser.name),displayName:String(currentUser.name||'')},
    pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],
    authenticatorSelection:{authenticatorAttachment:'platform',userVerification:'required'},
    timeout:60000}});
   if(!cred)return;
   localStorage.setItem(KEY,JSON.stringify({credId:b64u(cred.rawId),uid:currentUser.id,name:currentUser.name,at:Date.now()}));
   paintBtn();alert('تم تفعيل قفل البصمة على هذا الجهاز. عند الفتح القادم سيُطلب إثبات الهوية.\nملاحظة: كلمة السر تبقى متاحة دائمًا.');
  }catch(e){if(e&&e.name==='NotAllowedError')return;alert('تعذر تفعيل البصمة: '+(e&&e.message||e))}
 };
 window.mkBioLockDisable=function(){
  if(!readLock())return;
  if(!confirm('إلغاء قفل البصمة على هذا الجهاز؟'))return;
  localStorage.removeItem(KEY);paintBtn();
 };
 function paintBtn(){
  const b=document.getElementById('mkBioLockBtn');if(b){b.textContent=readLock()?'🔓 إلغاء البصمة':'🔒 قفل بالبصمة';b.onclick=()=>{readLock()?window.mkBioLockDisable():window.mkBioLockEnable()}}
  const on=!!readLock();let bn=document.getElementById('mkBioBanner');
  if(page==='dashboard'&&(typeof currentUser!=='undefined'&&currentUser)){
   const app=document.getElementById('app');
   if(app&&!bn){bn=document.createElement('button');bn.id='mkBioBanner';bn.type='button';app.prepend(bn)}
  }
  if(bn){
   bn.style.cssText='display:block;width:100%;margin:0 0 12px;padding:14px;border:0;border-radius:12px;font:inherit;font-size:17px;font-weight:800;cursor:pointer;text-align:center;'+(on?'background:#e9f3ed;color:#17623b;border:1px solid #bcd8c6':'background:linear-gradient(90deg,#c49a45,#dcb36a);color:#14283f;box-shadow:0 4px 14px #c49a4540');
   bn.textContent=on?'🔓 قفل البصمة مفعّل على هذا الجهاز — اضغط للإلغاء':'🔒 فعّل الدخول بالبصمة على هذا الجهاز — اضغط هنا';
   bn.onclick=()=>{readLock()?window.mkBioLockDisable():window.mkBioLockEnable()};
  }
 }
 async function unlock(st,errEl){
  try{
   const asrt=await navigator.credentials.get({publicKey:{
    challenge:crypto.getRandomValues(new Uint8Array(32)),
    allowCredentials:[{type:'public-key',id:unb64u(st.credId)}],
    userVerification:'required',timeout:60000}});
   if(asrt&&asrt.id===st.credId){document.getElementById('mkBioLock')?.remove();return}
   if(errEl)errEl.textContent='لم يتم التحقق. حاول مرة أخرى.';
  }catch(e){if(e&&e.name==='NotAllowedError'){if(errEl)errEl.textContent='أُلغيت المحاولة. اضغط «افتح بالبصمة» للمحاولة من جديد.'}else if(errEl)errEl.textContent='تعذر التحقق: '+(e&&e.message||e)}
 }
 function showLock(st){
  if(document.getElementById('mkBioLock'))return;
  const ov=document.createElement('div');ov.id='mkBioLock';
  ov.style.cssText='position:fixed;inset:0;z-index:100900;background:#10233b;color:#fff;display:flex;align-items:center;justify-content:center;direction:rtl';
  ov.innerHTML=`<div style="text-align:center;max-width:340px;padding:20px">
   <div style="font-size:22px;font-weight:800">MAKTABY <span style="color:#c49a45">PRO</span> 10</div>
   <div style="font-size:44px;margin:18px 0 6px">🔒</div>
   <div style="font-size:19px;font-weight:700">البرنامج مقفول على هذا الجهاز</div>
   <div style="font-size:14px;color:#c8d4e4;margin-top:6px">${st.name?('الحساب: '+String(st.name).replace(/[&<>"]/g,'')+' — '):''}أثبت هويتك بالبصمة أو الوجه للمتابعة</div>
   <button id="mkBioUnlockBtn" type="button" style="margin-top:18px;width:100%;padding:15px;font-size:18px;font-weight:800;border:0;border-radius:12px;background:#c49a45;color:#14283f;cursor:pointer">افتح بالبصمة</button>
   <div id="mkBioErr" style="min-height:20px;font-size:13px;color:#ffb3ab;margin-top:8px"></div>
   <button id="mkBioPassBtn" type="button" style="margin-top:8px;background:none;border:0;color:#9fb4cc;font-size:14px;text-decoration:underline;cursor:pointer">الدخول بكلمة السر بدلًا من ذلك</button>
  </div>`;
  (document.body||document.documentElement).appendChild(ov);
  ov.querySelector('#mkBioUnlockBtn').onclick=()=>unlock(st,ov.querySelector('#mkBioErr'));
  ov.querySelector('#mkBioPassBtn').onclick=async()=>{
   ov.querySelector('#mkBioErr').textContent='جارٍ تحويلك لشاشة الدخول...';
   try{if(window.sb&&sb.auth)await sb.auth.signOut()}catch(e){}
   try{localStorage.removeItem(KEY)}catch(e){}
   location.reload();
  };
 }
 try{const st=readLock();if(st&&hasSession())showLock(st)}catch(e){}
 window.__mkAfterRenderExtras=(window.__mkAfterRenderExtras||[]);window.__mkAfterRenderExtras.push(function(){
  try{
   if(typeof currentUser==='undefined'||!currentUser)return;
   const tools=document.querySelector('.top-tools');if(!tools)return;
   if(!document.getElementById('mkBioLockBtn')){const b=document.createElement('button');b.id='mkBioLockBtn';b.type='button';b.className='btn light';tools.insertBefore(b,tools.querySelector('#userBadge')||null)}
   paintBtn();
  }catch(e){console.warn('mk biolock btn',e)}
 });
 window.mkBioLockStats=()=>({enabled:!!readLock(),session:hasSession()});
 // Login-screen discovery: explain where the fingerprint lives, before and after enabling.
 function paintLoginHint(){
  const ls=document.getElementById('loginScreen');if(!ls||getComputedStyle(ls).display==='none')return;
  if(document.getElementById('mkBioLoginHint'))return;
  const d=document.createElement('div');d.id='mkBioLoginHint';
  d.style.cssText='margin-top:10px;font-size:13px;color:#8a94a3;text-align:center;line-height:1.8';
  d.textContent=readLock()
   ?'🔒 قفل البصمة مفعّل على هذا الجهاز — سجّل دخولك بكلمة السر هذه المرة، وسيعمل القفل تلقائيًا عند الفتح القادم.'
   :'💡 بعد تسجيل الدخول يمكنك تفعيل «قفل البصمة» من الزر 🔒 أعلى الشاشة — فيطلب البرنامج بصمتك عند كل فتح.';
  ls.appendChild(d);
 }
 try{paintLoginHint();new MutationObserver(()=>paintLoginHint()).observe(document.getElementById('loginScreen')||document.body,{attributes:true,attributeFilter:['style','class'],subtree:false})}catch(e){}
 // Lock vs full logout: when the lock is enabled, خروج offers "lock only" (session stays, fingerprint reopens) or full sign-out (password next time).
 try{
  const plainLogout=window.logout;
  if(typeof plainLogout==='function'&&!plainLogout.__mkBio){
   const wrapped=async function(){
    if(readLock()&&hasSession()){
     if(!confirm('قفل البصمة مفعّل.\n\nاضغط «موافق» للخروج الكامل (ستحتاج كلمة السر في الدخول القادم)،\nأو «إلغاء» للقفل فقط بالبصمة مع بقاء جلستك على هذا الجهاز.')){const st=readLock();if(st)showLock(st);return;}
     try{localStorage.removeItem(KEY)}catch(e){}
    }
    return plainLogout.apply(this,arguments);
   };
   wrapped.__mkBio=1;window.logout=wrapped;
  }
 }catch(e){}
})();

/* ===== Render chain slimming (item 9): one dispatcher runs all extras post-render
   hooks in their original file order, replacing twelve nested render wrappers. */
;(function(){
 if(window.__mkExtrasRenderDispatch)return;window.__mkExtrasRenderDispatch=true;
 const prior=render;
 render=function(){
  const r=prior.apply(this,arguments);
  const hooks=window.__mkAfterRenderExtras||[];
  for(let i=0;i<hooks.length;i++){try{hooks[i]()}catch(e){console.warn('mk afterRender',e)}}
  return r;
 };
 window.mkRenderHookCount=()=>(window.__mkAfterRenderExtras||[]).length;
})();

/* ===== Expense approval: jump to client fee-agreement draft (added Dec 3) ===== */
/* When approving an employee expense fails because the client has no matching fee
   agreement, reviewEmployeeExpenseV54 sets window.__mkFeeDraftFor and opens the
   client's profile. This hook switches the profile to the fees tab, opens the
   «الاتفاق والحسابات» panel and starts the new-agreement draft. One-shot, 60s expiry. */
;(function(){
  function tryOpenFeeDraft(attempts){
    const d=window.__mkFeeDraftFor;
    if(!d)return;
    if(Date.now()-(d.at||0)>60000){window.__mkFeeDraftFor=null;return;}
    if(typeof page==='undefined'||page!=='clientProfile')return;
    const sel=typeof selectedClientNameV54==='string'?selectedClientNameV54.trim():'';
    if(sel!==d.name)return;
    const app=document.getElementById('app');
    const box=app&&app.querySelector('#feeAccountsV10');
    const tabs=app&&app.querySelector('#mkClientTabs');
    if(!box||!tabs){
      if(attempts>0)setTimeout(()=>tryOpenFeeDraft(attempts-1),300);
      return;
    }
    window.__mkFeeDraftFor=null;
    const tabBtn=tabs.querySelector('button[data-tab="fees"]');
    const showFees=()=>{const t=app.querySelector('#mkClientTabs button[data-tab="fees"]');if(t&&app.dataset.mk2cur!=='fees')t.click();const b=app.querySelector('#feeAccountsV10');if(b)b.style.display='block';};
    if(tabBtn)tabBtn.click();
    setTimeout(showFees,150);
    box.style.display='block';
    const toggle=app.querySelector('[data-open-fee-accounts-v10]');
    if(toggle){toggle.setAttribute('aria-expanded','true');toggle.textContent='▣ إخفاء الحسابات';}
    box.scrollIntoView({behavior:'smooth',block:'start'});
    const c=(typeof db!=='undefined'?(db.clients||[]):[]).find(x=>String(x.name||'').trim()===d.name);
    if(c&&typeof window.feeV10AddAgreement==='function')setTimeout(()=>window.feeV10AddAgreement('client',c.id||c.name,c.name),400);
  }
  window.__mkAfterRenderExtras=window.__mkAfterRenderExtras||[];
  window.__mkAfterRenderExtras.push(function(){try{tryOpenFeeDraft(12);}catch(e){console.warn('mk fee draft redirect',e)}});
})();

// v10.10 task form: client details box (read-only summary of the chosen client's cases, announcements and open tasks).
;(function(){
  if(window.__mkTaskClientInfo)return;window.__mkTaskClientInfo=true;
  const E=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const same=(a,b)=>String(a||'').trim()===String(b||'').trim();
  function collect(name){
    const cases=(db.cases||[]).filter(x=>!x.archived&&(same(x.client,name)||(Array.isArray(x.clients)&&x.clients.some(n=>same(n,name)))));
    const ads=(db.announcements||[]).filter(x=>!x.archived&&!x.delivered&&same(x.client,name));
    const tasks=(db.tasks||[]).filter(x=>same(x.client,name)&&!['تم التنفيذ','منتهي'].includes(x.status));
    const archived=(db.caseArchive||[]).filter(x=>same(x.client,name)||(Array.isArray(x.clients)&&x.clients.some(n=>same(n,name))));
    return {cases,ads,tasks,archived};
  }
  function render(){
    const form=document.getElementById('formFields');if(!form||typeof formType==='undefined'||formType!=='task')return;
    const inp=form.querySelector('input[name="client"]');if(!inp)return;
    let box=document.getElementById('mkTaskClientInfo');
    if(!box){box=document.createElement('div');box.id='mkTaskClientInfo';box.className='mk-tci';inp.closest('label,div')?.after?.(box);if(!box.parentNode)form.appendChild(box);}
    const name=String(inp.value||'').trim();
    const known=name&&(db.clients||[]).some(c=>same(c.name,name));
    if(!known){box.innerHTML='';box.style.display='none';return;}
    const {cases,ads,tasks,archived}=collect(name);
    const row=(t,m)=>`<li><b>${E(t)}</b>${m?` <span>${E(m)}</span>`:''}</li>`;
    const sec=(title,arr,fn)=>`<div class="mk-tci-sec"><h4>${title} <small>${arr.length}</small></h4>${arr.length?`<ul>${arr.slice(0,6).map(fn).join('')}</ul>${arr.length>6?`<div class="mk-tci-more">+ ${arr.length-6} أخرى</div>`:''}`:'<div class="mk-tci-none">لا يوجد</div>'}</div>`;
    box.style.display='block';
    box.innerHTML=`<div class="mk-tci-head">بيانات الموكل: ${E(name)}</div>`+
      sec('القضايا والجلسات',cases,x=>row('دعوى '+(x.number||'—')+(x.caseType?' - '+x.caseType:''),[x.court,x.circuit?('دائرة '+x.circuit):'',x.date?('جلسة '+x.date):''].filter(Boolean).join(' | ')))+
      sec('قضايا مؤرشفة',archived,x=>row('دعوى '+(x.number||'—')+(x.caseType?' - '+x.caseType:'')+' (مؤرشفة)',[x.court,x.circuit?('دائرة '+x.circuit):'',x.date?('آخر جلسة '+x.date):''].filter(Boolean).join(' | ')))+
      sec('الإعلانات الجارية',ads,x=>row('إعلان '+(x.number||'—')+(x.kind?' - '+x.kind:''),[x.court,x.status||'قيد الإعلان',x.deliveryDate?('تسليم '+x.deliveryDate):''].filter(Boolean).join(' | ')))+
      sec('مهام مفتوحة',tasks,x=>row(x.task||'—',[x.status,x.date?('استحقاق '+x.date):''].filter(Boolean).join(' | ')));
  }
  let tm=null;const later=()=>{clearTimeout(tm);tm=setTimeout(()=>{try{render()}catch(e){console.warn('mk task client info',e)}},120)};
  document.addEventListener('input',e=>{if(e.target&&e.target.name==='client'&&e.target.closest&&e.target.closest('#formFields'))later()},true);
  document.addEventListener('change',e=>{if(e.target&&e.target.name==='client'&&e.target.closest&&e.target.closest('#formFields'))later()},true);
  const prev=window.openForm;
  if(typeof prev==='function')window.openForm=function(t){const r=prev.apply(this,arguments);if(t==='task')setTimeout(()=>{try{render()}catch(e){}},80);return r};
})();

// v10.10 office accounts: expense insights (admin only, computed in the browser from loaded data; nothing is sent anywhere).
;(function(){
  if(window.__mkExpenseInsights)return;window.__mkExpenseInsights=true;
  const E=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const N=v=>Number(v)||0;
  const money=v=>Math.round(v).toLocaleString('en-US');
  const mkey=d=>String(d||'').slice(0,7);
  const shift=(m,k)=>{const [y,mo]=m.split('-').map(Number);const d=new Date(y,mo-1+k,1);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')};
  function items(){
    const a=(db.transactions||[]).filter(x=>x.kind==='منصرف').map(x=>({d:String(x.date||''),amt:N(x.amount),cat:String(x.category||'أخرى').trim()||'أخرى',title:String(x.title||''),who:String(x.enteredBy||x.employee||'')}));
    const b=(db.cloudExpenses||[]).filter(x=>x.approvalStatus==='approved').map(x=>({d:String(x.date||''),amt:N(x.amount),cat:String(x.category||'أخرى').trim()||'أخرى',title:String(x.title||''),who:String(x.employee||'')}));
    return a.concat(b).filter(x=>x.amt>0&&/^\d{4}-\d{2}/.test(x.d));
  }
  function analyze(month){
    const all=items(),prev=shift(month,-1),prev3=[shift(month,-1),shift(month,-2),shift(month,-3)];
    const inMonth=m=>all.filter(x=>mkey(x.d)===m);
    const cur=inMonth(month),pm=inMonth(prev);
    const sum=a=>a.reduce((s,x)=>s+x.amt,0);
    const tot=sum(cur),ptot=sum(pm),avg3=prev3.reduce((s,m)=>s+sum(inMonth(m)),0)/3;
    const cats={};cur.forEach(x=>{(cats[x.cat]=cats[x.cat]||{cur:0,prev:0,avg:0}).cur+=x.amt});
    pm.forEach(x=>{(cats[x.cat]=cats[x.cat]||{cur:0,prev:0,avg:0}).prev+=x.amt});
    prev3.forEach(m=>inMonth(m).forEach(x=>{(cats[x.cat]=cats[x.cat]||{cur:0,prev:0,avg:0}).avg+=x.amt/3}));
    const catRows=Object.entries(cats).map(([k,v])=>({k,...v})).sort((a,b)=>b.cur-a.cur);
    const notes=[];
    if(ptot>0){const ch=(tot-ptot)/ptot*100;notes.push(`إجمالي المصروفات ${ch>=0?'زاد':'قل'} ${Math.abs(Math.round(ch))}% عن الشهر السابق (${money(ptot)} ← ${money(tot)}).`)}
    if(avg3>0){const ch=(tot-avg3)/avg3*100;if(Math.abs(ch)>=15)notes.push(`الشهر ${ch>0?'أعلى':'أقل'} ${Math.abs(Math.round(ch))}% من متوسط آخر 3 شهور (${money(avg3)}).`)}
    catRows.forEach(c=>{if(c.cur>0&&c.avg>0&&c.cur>c.avg*1.3&&c.cur-c.avg>=Math.max(500,tot*0.05))notes.push(`بند «${c.k}» أعلى من المعتاد بنسبة ${Math.round((c.cur-c.avg)/c.avg*100)}% (${money(c.cur)} مقابل متوسط ${money(c.avg)}).`);if(c.cur>0&&c.avg===0&&c.prev===0&&tot>0&&c.cur>=tot*0.1)notes.push(`بند «${c.k}» ظهر لأول مرة هذا الشهر بقيمة ${money(c.cur)}.`)});
    // unusual single items: compare with the same category's history (last 6 months)
    const hist=all.filter(x=>mkey(x.d)<month&&mkey(x.d)>=shift(month,-6));
    const unusual=cur.map(x=>{const h=hist.filter(y=>y.cat===x.cat).map(y=>y.amt);if(h.length<5)return null;const mean=h.reduce((s,v)=>s+v,0)/h.length;const sd=Math.sqrt(h.reduce((s,v)=>s+(v-mean)*(v-mean),0)/h.length);const med=h.slice().sort((a,b)=>a-b)[Math.floor(h.length/2)];if(x.amt>mean+2*sd&&x.amt>=med*3)return {...x,mean};return null}).filter(Boolean).sort((a,b)=>b.amt-a.amt).slice(0,5);
    const byWho={};cur.forEach(x=>{if(x.who)byWho[x.who]=(byWho[x.who]||0)+x.amt});
    const who=Object.entries(byWho).sort((a,b)=>b[1]-a[1]).slice(0,5);
    let forecast=null;const now=new Date(),nowKey=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');
    if(month===nowKey){const [y,mo]=month.split('-').map(Number);const dim=new Date(y,mo,0).getDate(),day=now.getDate();if(day>=5&&tot>0)forecast=Math.round(tot/day*dim)}
    const income=(db.transactions||[]).filter(x=>x.kind==='وارد'&&mkey(x.date)===month).reduce((s,x)=>s+N(x.amount),0);
    return {month,tot,ptot,avg3,catRows,notes,unusual,who,forecast,income,count:cur.length};
  }
  function html(r){
    const max=Math.max(1,...r.catRows.map(c=>c.cur));
    const delta=c=>c.prev>0?(()=>{const d=Math.round((c.cur-c.prev)/c.prev*100);return `<span class="mk-ei-d ${d>0?'up':'down'}">${d>0?'▲':'▼'} ${Math.abs(d)}%</span>`})():'<span class="mk-ei-d">—</span>';
    return `<div class="mk-ei-cards"><div><b>${money(r.tot)}</b><span>مصروفات ${E(r.month)} (${r.count} حركة)</span></div><div><b>${money(r.ptot)}</b><span>الشهر السابق</span></div><div><b>${money(r.avg3)}</b><span>متوسط آخر 3 شهور</span></div><div><b>${r.forecast==null?'—':money(r.forecast)}</b><span>توقع نهاية الشهر</span></div><div><b>${money(r.income-r.tot)}</b><span>صافي الشهر (وارد − مصروف)</span></div></div>`+
    `<div class="mk-ei-notes"><h4>ملاحظات</h4>${r.notes.length?'<ul>'+r.notes.map(n=>`<li>${E(n)}</li>`).join('')+'</ul>':'<div class="mk-ei-none">لا توجد ملاحظات غير معتادة هذا الشهر.</div>'}</div>`+
    `<div class="mk-ei-grid"><div><h4>حسب البند</h4>${r.catRows.length?r.catRows.map(c=>`<div class="mk-ei-row"><span class="mk-ei-k">${E(c.k)}</span><span class="mk-ei-bar"><i style="width:${Math.round(c.cur/max*100)}%"></i></span><b>${money(c.cur)}</b>${delta(c)}</div>`).join(''):'<div class="mk-ei-none">لا توجد مصروفات في هذا الشهر.</div>'}</div>`+
    `<div><h4>بنود كبيرة على غير المعتاد</h4>${r.unusual.length?'<ul>'+r.unusual.map(x=>`<li><b>${money(x.amt)}</b> ${E(x.cat)}${x.title?' - '+E(x.title):''} <span>(${E(x.d)}، المعتاد ${money(x.mean)})</span></li>`).join('')+'</ul>':'<div class="mk-ei-none">لا يوجد.</div>'}<h4>أعلى الصرف حسب الشخص</h4>${r.who.length?'<ul>'+r.who.map(w=>`<li>${E(w[0])}: <b>${money(w[1])}</b></li>`).join('')+'</ul>':'<div class="mk-ei-none">لا يوجد.</div>'}</div></div>`+
    `<div class="mk-ei-foot">تحليل داخل التطبيق من البيانات المحمّلة فقط، ولا يُرسل أي شيء لأي خدمة خارجية. المبالغ بنفس عملة المكتب.</div>`;
  }
  function inject(){
    if(typeof page==='undefined'||page!=='officeAccounts'||typeof isAdmin!=='function'||!isAdmin())return;
    const app=document.getElementById('app');if(!app||document.getElementById('mkExpInsights'))return;
    const sec=document.createElement('details');sec.id='mkExpInsights';sec.className='panel mk-ei';
    sec.innerHTML='<summary>📊 تحليل المصروفات (للمدير فقط)</summary><div data-b></div>';
    let done=false;
    sec.addEventListener('toggle',()=>{if(sec.open&&!done){done=true;const b=sec.querySelector('[data-b]');try{window.__mkEiLast=analyze(window.officeMonthV54||new Date().toISOString().slice(0,7));b.innerHTML=html(window.__mkEiLast)}catch(e){b.textContent='تعذر بناء التحليل.';console.warn('mk expense insights',e)}}});
    const head=app.querySelector('.pagehead');(head&&head.after)?head.after(sec):app.prepend(sec);
  }
  window.__mkAfterRenderExtras=window.__mkAfterRenderExtras||[];
  window.__mkAfterRenderExtras.push(function(){try{inject()}catch(e){console.warn('mk expense insights',e)}});
})();
// v10.10 AI assist (preview): server-side Gemini via Edge Function "ai-assist". Admin switch default OFF.
// Sends only aggregate expense numbers, or task text after masking. All AI UI stays hidden if the function is missing.
;(function(){
  if(window.__mkAiAssist)return;window.__mkAiAssist=true;
  const E=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const AI_FN='smooth-endpoint'; // Edge Function slug (deployed name)
  let ST=null,stAt=0,stBusy=null;
  async function call(body){
    if(typeof sb==='undefined'||!sb.functions)throw new Error('nofn');
    const r=await sb.functions.invoke(AI_FN,{body});
    if(r.error){let m='failed';try{const j=await r.error.context.json();m=j.error||m}catch(e){}throw new Error(m)}
    return r.data||{};
  }
  async function status(force){
    if(!force&&ST&&Date.now()-stAt<60000)return ST;
    if(stBusy)return stBusy;
    stBusy=call({action:'status'}).then(s=>{ST=s;stAt=Date.now();return s}).catch(()=>{ST=null;return null}).finally(()=>{stBusy=null});
    return stBusy;
  }
  const MSG={disabled:'الذكاء الاصطناعي متوقف حاليا.',daily_limit:'تم الوصول للحد اليومي. جرب غدا.',provider_busy:'الخدمة مشغولة، جرب بعد دقيقة.',no_key:'مفتاح الخدمة غير مضبوط.',forbidden:'غير مسموح لهذا الحساب.',failed:'تعذر الحصول على رد.',empty:'اكتب نص المهمة أولا.'};
  const err=e=>MSG[String(e&&e.message)]||MSG.failed;
  const parse=t=>{try{return JSON.parse(String(t).replace(/^```json|```$/g,'').trim())}catch(e){return null}};
  // ---- masking (browser side, before anything is sent) ----
  function maskText(t){
    let s=String(t||'');
    const names=[];
    (db.clients||[]).forEach(c=>{if(c&&c.name)names.push(c.name)});
    (db.employees||[]).forEach(c=>{if(c&&(c.name||c.fullName))names.push(c.name||c.fullName)});
    (db.tasks||[]).forEach(c=>{if(c&&c.assignee)names.push(c.assignee)});
    names.map(n=>String(n).trim()).filter(n=>n.length>=3).sort((a,b)=>b.length-a.length).forEach(n=>{s=s.split(n).join('[اسم]');n.split(/\s+/).filter(p=>p.length>=4).forEach(p=>{s=s.split(p).join('[اسم]')})});
    s=s.replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g,'[بريد]').replace(/\+?[\d٠-٩][\d٠-٩\s\-\/]{5,}[\d٠-٩]/g,'[رقم]').replace(/[\d٠-٩]{4,}/g,'[رقم]');
    return s.slice(0,500);
  }
  window.__mkAiMask=maskText;
  window.__mkAi={call,status,maskText,err,parse,MSG,E};
  // ---- expense panel ----
  async function expenseBlock(){
    const sec=document.getElementById('mkExpInsights');if(!sec||sec.querySelector('.mk-ai'))return;
    if(typeof isAdmin!=='function'||!isAdmin())return;
    const s=await status();if(!s||!s.canExpenses)return;
    if(sec.querySelector('.mk-ai'))return;
    const box=document.createElement('div');box.className='mk-ai';
    const draw=()=>{
      box.innerHTML=`<div class="mk-ai-head"><b>🤖 الذكاء الاصطناعي (Gemini)</b><label class="mk-ai-sw"><input type="checkbox" data-sw ${ST.enabled?'checked':''}> <span>${ST.enabled?'مفعّل':'متوقف'}</span></label></div>`+
      `<div class="mk-ai-note">عند الضغط يُرسل فقط إجماليات البنود (أرقام) بدون أسماء أو موكلين أو أتعاب. المتبقي اليوم: ${ST.remaining} من ${ST.daily_limit}.</div>`+
      `<button type="button" class="mk-ai-btn" data-go ${ST.enabled&&ST.remaining>0?'':'disabled'}>تحليل بالذكاء الاصطناعي</button><div class="mk-ai-out" data-out></div>`;
    };
    draw();
    box.addEventListener('change',async e=>{if(!e.target.matches('[data-sw]'))return;e.target.disabled=true;try{await call({action:'set_enabled',enabled:e.target.checked});await status(true)}catch(x){alert(err(x))}draw()});
    box.addEventListener('click',async e=>{
      if(!e.target.matches('[data-go]'))return;const out=box.querySelector('[data-out]');e.target.disabled=true;out.textContent='جارٍ التحليل...';
      try{
        const r=window.__mkEiLast;if(!r){out.textContent='افتح التحليل أولا.';return}
        const data={month:r.month,total:r.tot,prevTotal:r.ptot,avg3:r.avg3,income:r.income,categories:r.catRows.slice(0,15).map(c=>({name:c.k,cur:Math.round(c.cur),prev:Math.round(c.prev),avg3:Math.round(c.avg)}))};
        const d=await call({action:'expenses',data});const j=parse(d.result);
        out.innerHTML=j?`<div class="mk-ai-tag">ملخص آلي بالذكاء الاصطناعي، راجعه قبل الاعتماد عليه</div><p>${E(j.summary)}</p>`+(j.points&&j.points.length?'<ul>'+j.points.map(p=>`<li>${E(p)}</li>`).join('')+'</ul>':'')+(j.watch&&j.watch.length?'<h4>يستحق المراجعة</h4><ul>'+j.watch.map(p=>`<li>${E(p)}</li>`).join('')+'</ul>':''):E(MSG.failed);
        await status(true);
      }catch(x){out.textContent=err(x)}
      draw0();
    });
    const draw0=()=>{const b=box.querySelector('[data-go]');if(b)b.disabled=!(ST&&ST.enabled&&ST.remaining>0)};
    sec.appendChild(box);
  }
  // ---- task form ----
  async function taskBlock(){
    const form=document.getElementById('formFields');if(!form||typeof formType==='undefined'||formType!=='task')return;
    if(document.getElementById('mkAiTask'))return;
    const inp=form.querySelector('[name="task"]');if(!inp)return;
    const s=await status();if(!s||!s.canTask||!s.enabled)return;
    if(document.getElementById('mkAiTask'))return;
    const box=document.createElement('div');box.id='mkAiTask';box.className='mk-ai mk-ai-task';
    box.innerHTML='<button type="button" class="mk-ai-btn" data-go>✨ اقتراح بالذكاء</button><span class="mk-ai-note">يُرسل نص المهمة بعد حذف الأسماء والأرقام. الاقتراح لا يُحفظ إلا بعد موافقتك.</span><div class="mk-ai-out" data-out></div>';
    (inp.closest('label,div')||inp).after(box);
    box.addEventListener('click',async e=>{
      const out=box.querySelector('[data-out]');
      if(e.target.matches('[data-apply]')){
        const j=box._j;if(!j)return;
        const set=(n,v)=>{const el=form.querySelector('[name="'+n+'"]');if(el&&v!=null&&v!==''){el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}))}};
        if(j.title)set('task',String(j.title).slice(0,200));
        if(['عادية','متوسطة','عاجلة'].includes(j.priority))set('priority',j.priority);
        const steps=(j.steps||[]).map((x,i)=>(i+1)+'. '+x).join('\n');
        const nt=[steps,j.notes].filter(Boolean).join('\n');
        const n=form.querySelector('[name="notes"]');if(n&&nt&&!n.value)set('notes',nt);
        out.insertAdjacentHTML('beforeend','<div class="mk-ai-tag">تم وضع الاقتراح في الحقول. اضغط حفظ لو مناسب.</div>');return;
      }
      if(!e.target.matches('[data-go]'))return;
      const text=maskText(inp.value);
      if(text.trim().length<3){out.textContent=MSG.empty;return}
      e.target.disabled=true;out.textContent='جارٍ الاقتراح...';
      try{
        const d=await call({action:'task',text});const j=parse(d.result);box._j=j;
        out.innerHTML=j?`<div class="mk-ai-tag">اقتراح آلي، راجعه قبل الاستخدام</div><p><b>${E(j.title||'')}</b> ${j.priority?'('+E(j.priority)+')':''}</p>`+((j.steps||[]).length?'<ul>'+j.steps.map(p=>`<li>${E(p)}</li>`).join('')+'</ul>':'')+(j.notes?`<p>${E(j.notes)}</p>`:'')+'<button type="button" class="mk-ai-btn" data-apply>استخدام الاقتراح</button>':E(MSG.failed);
        await status(true);
      }catch(x){out.textContent=err(x)}
      e.target.disabled=false;
    });
  }
  window.__mkAfterRenderExtras=window.__mkAfterRenderExtras||[];
  window.__mkAfterRenderExtras.push(function(){try{expenseBlock()}catch(e){}});
  const prevOpen=window.openForm;
  if(typeof prevOpen==='function')window.openForm=function(t){const r=prevOpen.apply(this,arguments);if(t==='task')setTimeout(()=>{try{taskBlock()}catch(e){}},200);return r};
  document.addEventListener('toggle',e=>{if(e.target&&e.target.id==='mkExpInsights')setTimeout(()=>{try{expenseBlock()}catch(x){}},100)},true);
})();
// v10.11 AI daily brief (admin only): overdue tasks and late sessions, names masked, same switch and daily cap as the other AI features.
;(function(){
  if(window.__mkAiBrief)return;window.__mkAiBrief=true;
  const d10=v=>String(v||'').slice(0,10);
  const td=()=>{try{return today()}catch(e){return new Date().toISOString().slice(0,10)}};
  const done=s=>{try{return taskStatusIsCompletedV10(s)}catch(e){return ['تم التنفيذ','منتهي'].includes(s)}};
  const days=(a,b)=>Math.max(0,Math.round((new Date(b+'T00:00:00')-new Date(a+'T00:00:00'))/864e5));
  function collect(){
    const A=window.__mkAi,t0=td();
    const labels=new Map();const who=n=>{const k=String(n||'').trim();if(!k)return 'غير مسند';if(!labels.has(k))labels.set(k,'موظف '+(labels.size+1));return labels.get(k)};
    const tasks=(db.tasks||[]).filter(t=>t&&!done(t.status)&&d10(t.date)&&d10(t.date)<t0).sort((a,b)=>d10(a.date)<d10(b.date)?-1:1).slice(0,25)
      .map(t=>({daysLate:days(d10(t.date),t0),priority:String(t.priority||'').slice(0,10),kind:String(t.kind||'').slice(0,20),assignee:who(t.assignee),text:A.maskText(t.task||'').slice(0,160)}));
    const allTasksLate=(db.tasks||[]).filter(t=>t&&!done(t.status)&&d10(t.date)&&d10(t.date)<t0).length;
    let pend=[];try{pend=(db.cases||[]).filter(isPendingDecisionSessionV10)}catch(e){}
    const sessions=pend.sort((a,b)=>d10(a.date)<d10(b.date)?-1:1).slice(0,25).map(c=>({daysLate:days(d10(c.date),t0),caseType:String(c.caseType||'').slice(0,20)}));
    const dueToday=(db.tasks||[]).filter(t=>t&&!done(t.status)&&d10(t.date)===t0).length;
    return {today:t0,overdueTasksTotal:allTasksLate,dueTodayTasks:dueToday,lateSessionsTotal:pend.length,overdueTasks:tasks,lateSessions:sessions};
  }
  async function mount(){
    const ov=document.getElementById('mkBoard');if(!ov||ov.querySelector('.mk-ai-brief'))return;
    const A=window.__mkAi;if(!A||typeof isAdmin!=='function'||!isAdmin())return;
    const s=await A.status();if(!s||!s.canExpenses||!s.enabled)return;
    if(ov.querySelector('.mk-ai-brief'))return;
    const box=document.createElement('div');box.className='mk-ai mk-ai-brief';
    box.innerHTML='<div class="mk-ai-head"><b>🤖 الملخص اليومي بالذكاء الاصطناعي</b></div><div class="mk-ai-note">يُرسل أرقام وأعمار التأخير ونص المهام بعد حذف الأسماء والأرقام. الموظفون يظهرون كـ «موظف 1، 2...» والموكلون لا يُرسلون أبدا.</div><button type="button" class="mk-ai-btn" data-go>ملخص اليوم</button><div class="mk-ai-out" data-out></div>';
    const h=ov.firstElementChild;(h&&h.after)?h.after(box):ov.prepend(box);
    box.addEventListener('click',async e=>{
      if(!e.target.matches('[data-go]'))return;const out=box.querySelector('[data-out]');e.target.disabled=true;out.textContent='جارٍ التلخيص...';
      try{
        const data=collect();
        if(!data.overdueTasksTotal&&!data.lateSessionsTotal){out.textContent='لا توجد مهام متأخرة ولا جلسات تنتظر قرارا اليوم.';return}
        const d=await A.call({action:'brief',data});const j=A.parse(d.result);
        const E=A.E;
        out.innerHTML=j?`<div class="mk-ai-tag">ملخص آلي بالذكاء الاصطناعي، راجعه قبل الاعتماد عليه</div><p><b>${E(j.headline||'')}</b></p>`+(j.priorities&&j.priorities.length?'<h4>الأولويات</h4><ul>'+j.priorities.map(p=>`<li>${E(p)}</li>`).join('')+'</ul>':'')+(j.workload&&j.workload.length?'<h4>توزيع التأخير</h4><ul>'+j.workload.map(p=>`<li>${E(p)}</li>`).join('')+'</ul>':'')+(j.suggestions&&j.suggestions.length?'<h4>اقتراحات</h4><ul>'+j.suggestions.map(p=>`<li>${E(p)}</li>`).join('')+'</ul>':''):E(A.MSG.failed);
        await A.status(true);
      }catch(x){out.textContent=(window.__mkAi.MSG[String(x&&x.message)]||(String(x&&x.message)==='bad_action'?'التحديث على السيرفر لسه ما اتركبش.':window.__mkAi.MSG.failed))}
      e.target.disabled=false;
    });
  }
  try{new MutationObserver(ms=>{for(const m of ms)for(const n of m.addedNodes)if(n&&n.id==='mkBoard'){setTimeout(()=>{try{mount()}catch(e){}},300);return}}).observe(document.body,{childList:true})}catch(e){}
})();
// v10.12 AI case summary (admin and office manager): masked case text is shown first, then sent only after the user confirms. Same switch and daily cap.
;(function(){
  if(window.__mkAiCase)return;window.__mkAiCase=true;
  const d10=v=>String(v||'').slice(0,10);
  const td=()=>{try{return today()}catch(e){return new Date().toISOString().slice(0,10)}};
  const ago=d=>{const x=d10(d);if(!/^\d{4}-\d{2}-\d{2}$/.test(x))return null;return Math.round((new Date(td()+'T00:00:00')-new Date(x+'T00:00:00'))/864e5)};
  function names(c){const a=[];['client','opponent','lawyer','attorney'].forEach(k=>{if(c[k])a.push(c[k])});['clients','opponents'].forEach(k=>{if(Array.isArray(c[k]))c[k].forEach(n=>a.push(n))});return a.map(n=>String(n||'').trim()).filter(n=>n.length>=3)}
  function mk(c){
    const A=window.__mkAi;const extra=names(c);
    const m=t=>{let s=String(t||'');extra.sort((a,b)=>b.length-a.length).forEach(n=>{s=s.split(n).join('[اسم]');n.split(/\s+/).filter(p=>p.length>=4).forEach(p=>{s=s.split(p).join('[اسم]')})});return A.maskText(s).slice(0,200)};
    const hist=(Array.isArray(c.history)?c.history:[]).slice(-8).map(h=>({daysAgo:ago(h.date),subject:m(h.subject),decision:m(h.decision),reason:m(h.reason)}));
    return {caseType:String(c.caseType||'').slice(0,30),subject:m(c.subject),status:c.archived?'مؤرشفة':'جارية',currentSessionDaysFromToday:(function(){const a=ago(c.date);return a==null?null:-a})(),currentResult:m(c.result||c.decision),adjournment:m(c.adjournment),notes:m(c.notes),sessionCount:(Array.isArray(c.history)?c.history.length:0),history:hist};
  }
  function previewText(d){
    const L=[];L.push('نوع القضية: '+(d.caseType||'—'));if(d.subject)L.push('الموضوع: '+d.subject);L.push('الحالة: '+d.status+' | عدد الجلسات السابقة: '+d.sessionCount);
    if(d.currentSessionDaysFromToday!=null)L.push('الجلسة الحالية: '+(d.currentSessionDaysFromToday>=0?'بعد '+d.currentSessionDaysFromToday+' يوم':'منذ '+(-d.currentSessionDaysFromToday)+' يوم'));
    if(d.currentResult)L.push('القرار: '+d.currentResult);if(d.adjournment)L.push('سبب التأجيل: '+d.adjournment);if(d.notes)L.push('ملاحظات: '+d.notes);
    d.history.forEach((h,i)=>L.push((i+1)+') '+(h.daysAgo!=null?'منذ '+h.daysAgo+' يوم: ':'')+[h.subject,h.decision,h.reason].filter(Boolean).join(' | ')));
    return L.join('\n');
  }
  async function ask(idx){
    const A=window.__mkAi;const c=(db.cases||[])[idx];if(!c)return;
    const old=document.getElementById('mkAiCaseDlg');if(old)old.remove();
    const d=mk(c);const ov=document.createElement('div');ov.id='mkAiCaseDlg';ov.dir='rtl';ov.className='mk-ai-dlg';
    ov.innerHTML='<div class="mk-ai-dlg-box"><h3>ملخص القضية بالذكاء الاصطناعي</h3><div class="mk-ai-note">هذا هو النص الوحيد الذي سيُرسل، بعد حذف الأسماء والأرقام المعروفة. راجعه قبل الإرسال. لو ظهر فيه اسم أو رقم، أوقف الإرسال.</div><pre class="mk-ai-pre"></pre><div class="mk-ai-row"><button type="button" class="mk-ai-btn" data-send>إرسال وتلخيص</button> <button type="button" class="btn light" data-close>إغلاق</button></div><div class="mk-ai-out" data-out></div></div>';
    ov.querySelector('pre').textContent=previewText(d);document.body.appendChild(ov);
    ov.addEventListener('click',async e=>{
      if(e.target===ov||e.target.matches('[data-close]')){ov.remove();return}
      if(!e.target.matches('[data-send]'))return;const out=ov.querySelector('[data-out]');e.target.disabled=true;out.textContent='جارٍ التلخيص...';
      try{
        const r=await A.call({action:'case',data:d});const j=A.parse(r.result);const E=A.E;
        out.innerHTML=j?`<div class="mk-ai-tag">ملخص آلي بالذكاء الاصطناعي، راجعه قبل الاعتماد عليه</div><p><b>${E(j.summary||'')}</b></p>`+(j.timeline&&j.timeline.length?'<h4>مسار القضية</h4><ul>'+j.timeline.map(p=>`<li>${E(p)}</li>`).join('')+'</ul>':'')+(j.next_steps&&j.next_steps.length?'<h4>الخطوات المقترحة</h4><ul>'+j.next_steps.map(p=>`<li>${E(p)}</li>`).join('')+'</ul>':'')+(j.watch&&j.watch.length?'<h4>تنبيهات</h4><ul>'+j.watch.map(p=>`<li>${E(p)}</li>`).join('')+'</ul>':''):E(A.MSG.failed);
        await A.status(true);
      }catch(x){const k=String(x&&x.message);out.textContent=A.MSG[k]||(k==='bad_action'?'التحديث على السيرفر لسه ما اتركبش.':A.MSG.failed)}
      e.target.disabled=false;
    });
  }
  async function inject(){
    if(typeof page==='undefined'||page!=='cases')return;
    const A=window.__mkAi;if(!A)return;
    const box=document.querySelector('.v109-detail-actions');if(!box||box.querySelector('[data-mk-aicase]'))return;
    const s=await A.status();if(!s||!s.enabled||!s.canTask)return;
    const b2=document.querySelector('.v109-detail-actions');if(!b2||b2.querySelector('[data-mk-aicase]'))return;
    const b=document.createElement('button');b.type='button';b.className='btn light';b.dataset.mkAicase='1';b.textContent='🤖 ملخص بالذكاء';
    b.onclick=()=>ask(Number(window.caseCompactSelectedIndex));b2.appendChild(b);
  }
  window.__mkAfterRenderExtras=window.__mkAfterRenderExtras||[];
  window.__mkAfterRenderExtras.push(function(){try{inject()}catch(e){}});
})();
// v10.12 AI general check ("فحص شامل", admin only): findings are computed locally; only aggregate counts can be sent to AI, after the admin sees the exact payload.
;(function(){
  if(window.__mkAiAudit)return;window.__mkAiAudit=true;
  const d10=v=>String(v||'').slice(0,10);
  const td=()=>{try{return today()}catch(e){return new Date().toISOString().slice(0,10)}};
  const done=s=>{try{return taskStatusIsCompletedV10(s)}catch(e){return ['تم التنفيذ','منتهي'].includes(s)}};
  const blank=v=>!String(v==null?'':v).trim();
  const daysFrom=d=>{const x=d10(d);if(!/^\d{4}-\d{2}-\d{2}$/.test(x))return null;return Math.round((new Date(td()+'T00:00:00')-new Date(x+'T00:00:00'))/864e5)};
  // key, Arabic label, severity (3 high .. 1 low), where to look
  const DEFS={
    overdueTasks:['مهام متأخرة عن موعدها',3,'متابعة المهام'],
    dueTodayTasks:['مهام مستحقة اليوم',2,'المهام'],
    tasksNoAssignee:['مهام مفتوحة بدون مسؤول',2,'المهام'],
    tasksNoDate:['مهام مفتوحة بدون تاريخ استحقاق',1,'المهام'],
    pendingDecisionSessions:['جلسات مضت ولم يُسجل قرارها',3,'القضايا والجلسات'],
    staleCases:['قضايا جارية آخر جلسة لها قبل أكثر من 60 يوما',2,'القضايا والجلسات'],
    casesNoNumber:['قضايا بدون رقم دعوى',2,'القضايا والجلسات'],
    casesNoCourt:['قضايا بدون محكمة',1,'القضايا والجلسات'],
    casesNoDate:['قضايا جارية بدون تاريخ جلسة',2,'القضايا والجلسات'],
    clientsNoPhone:['موكلون بدون رقم تليفون',2,'العملاء'],
    clientsNoPoa:['موكلون بدون رقم توكيل',1,'العملاء'],
    clientsNoFees:['موكلون بدون أتعاب مسجلة',2,'العملاء'],
    undeliveredAds:['إعلانات لم تُسلّم',2,'الإعلانات'],
    pendingExpenses:['مصروفات موظفين تنتظر الاعتماد',2,'المصروفات'],
    pendingApprovals:['طلبات تنتظر الاعتماد',2,'الاعتمادات']
  };
  function compute(){
    const t0=td(),r={};Object.keys(DEFS).forEach(k=>r[k]=0);
    const tasks=db.tasks||[];
    tasks.forEach(t=>{if(!t||done(t.status))return;const d=d10(t.date);if(d&&d<t0)r.overdueTasks++;if(d===t0)r.dueTodayTasks++;if(blank(t.assignee)&&blank(t.assigneeId))r.tasksNoAssignee++;if(!d)r.tasksNoDate++});
    (db.cases||[]).forEach(c=>{if(!c||c.archived)return;
      let pend=false;try{pend=isPendingDecisionSessionV10(c)}catch(e){}if(pend)r.pendingDecisionSessions++;
      const a=daysFrom(c.date);if(a!=null&&a>60&&!pend)r.staleCases++;
      if(blank(c.number))r.casesNoNumber++;if(blank(c.court))r.casesNoCourt++;if(blank(c.date))r.casesNoDate++});
    (db.clients||[]).forEach(c=>{if(!c)return;if(blank(c.phone)&&blank(c.phone2))r.clientsNoPhone++;if(blank(c.powerOfAttorneyNo))r.clientsNoPoa++;if(blank(c.fees)||Number(c.fees)===0)r.clientsNoFees++});
    (db.announcements||[]).forEach(a=>{if(a&&!a.archived&&!a.delivered)r.undeliveredAds++});
    (db.cloudExpenses||[]).forEach(x=>{if(x&&x.approvalStatus==='pending')r.pendingExpenses++});
    (db.approvalRequests||[]).forEach(x=>{if(x&&x.status==='pending')r.pendingApprovals++});
    r.totals={openTasks:tasks.filter(t=>t&&!done(t.status)).length,activeCases:(db.cases||[]).filter(c=>c&&!c.archived).length,clients:(db.clients||[]).length};
    return r;
  }
  const rows=r=>Object.keys(DEFS).filter(k=>r[k]>0).sort((a,b)=>DEFS[b][1]-DEFS[a][1]||r[b]-r[a]);
  function payload(r){const o={};Object.keys(DEFS).forEach(k=>{o[k]=r[k]});o.openTasks=r.totals.openTasks;o.activeCases=r.totals.activeCases;o.clients=r.totals.clients;return o}
  function html(r){
    const E=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const ks=rows(r);
    return `<div class="pagehead" style="display:flex;gap:10px;align-items:center"><h2 style="margin:0;flex:1">🔍 الفحص الشامل</h2><button type="button" class="btn light" data-close>إغلاق</button></div><div class="mk-ai-note">الفحص يتم داخل التطبيق من بياناتك ولا يُرسل منه شيء. ملخص الإجماليات: ${r.totals.activeCases} قضية جارية، ${r.totals.openTasks} مهمة مفتوحة، ${r.totals.clients} موكل.</div>`+
      (ks.length?'<table style="width:100%"><thead><tr><th>الملاحظة</th><th>العدد</th><th>أين تجدها</th></tr></thead><tbody>'+ks.map(k=>`<tr><td style="${DEFS[k][1]===3?'color:#b3261e;font-weight:800':''}">${E(DEFS[k][0])}</td><td><b>${r[k]}</b></td><td>${E(DEFS[k][2])}</td></tr>`).join('')+'</tbody></table>':'<div class="mk-ai-tag" style="background:#e3f6e8;color:#1b6e3c">لا توجد ملاحظات. البيانات سليمة.</div>')+
      '<div class="mk-ai-box" data-ai></div>';
  }
  async function aiPart(ov,r){
    const A=window.__mkAi;const slot=ov.querySelector('[data-ai]');if(!A||!slot)return;
    const s=await A.status();if(!s||!s.canExpenses||!s.enabled)return;
    const p=payload(r);
    slot.innerHTML='<div class="mk-ai"><div class="mk-ai-head"><b>🤖 تحليل وتوجيه بالذكاء الاصطناعي</b></div><div class="mk-ai-note">هذا هو النص الوحيد الذي سيُرسل: أعداد فقط، بدون أسماء أو أرقام قضايا أو أتعاب.</div><pre class="mk-ai-pre" style="white-space:pre-wrap;background:#f6f8fb;border:1px solid #dbe3ee;border-radius:8px;padding:10px;font-family:inherit;font-size:13px;line-height:1.7"></pre><button type="button" class="mk-ai-btn" data-go>إرسال وتحليل</button><div class="mk-ai-out" data-out></div></div>';
    slot.querySelector('pre').textContent=Object.keys(DEFS).map(k=>DEFS[k][0]+': '+p[k]).join('\n')+'\nقضايا جارية: '+p.activeCases+'\nمهام مفتوحة: '+p.openTasks+'\nموكلون: '+p.clients;
    slot.querySelector('[data-go]').onclick=async e=>{
      const out=slot.querySelector('[data-out]');e.target.disabled=true;out.textContent='جارٍ التحليل...';
      try{
        const d=await A.call({action:'audit',data:p});const j=A.parse(d.result);const E=A.E;
        out.innerHTML=j?`<div class="mk-ai-tag">تحليل آلي بالذكاء الاصطناعي، راجعه قبل الاعتماد عليه</div><p><b>${E(j.headline||'')}</b></p>`+(j.priorities&&j.priorities.length?'<h4>الأولويات</h4><ol>'+j.priorities.map(x=>`<li><b>${E(x.title||'')}</b>${x.why?' - '+E(x.why):''}${x.action?`<br><small>الإجراء: ${E(x.action)}</small>`:''}</li>`).join('')+'</ol>':'')+(j.quick_wins&&j.quick_wins.length?'<h4>إصلاحات سريعة</h4><ul>'+j.quick_wins.map(x=>`<li>${E(x)}</li>`).join('')+'</ul>':''):E(A.MSG.failed);
        await A.status(true);
      }catch(x){const k=String(x&&x.message);out.textContent=A.MSG[k]||(k==='bad_action'?'التحديث على السيرفر لسه ما اتركبش.':A.MSG.failed)}
      e.target.disabled=false;
    };
  }
  function open(){
    if(typeof isAdmin!=='function'||!isAdmin())return;
    let ov=document.getElementById('mkAudit');if(ov)ov.remove();
    ov=document.createElement('div');ov.id='mkAudit';ov.dir='rtl';ov.style.cssText='position:fixed;inset:0;z-index:9000;background:#f5f6f8;overflow:auto;padding:18px';
    const r=compute();ov.innerHTML=html(r);document.body.appendChild(ov);
    ov.addEventListener('click',e=>{if(e.target.matches('[data-close]'))ov.remove()});
    aiPart(ov,r).catch(()=>{});
  }
  window.mkAuditOpen=open;window.__mkAuditCompute=compute;
  function nav(){
    try{const n=document.getElementById('nav');if(!n||typeof currentUser==='undefined'||!currentUser)return;
      let b=n.querySelector('[data-mk="audit"]');
      if(typeof isAdmin!=='function'||!isAdmin()){if(b)b.remove();return}
      if(!b){b=document.createElement('button');b.dataset.mk='audit';b.type='button';b.textContent='🔍 فحص شامل';b.onclick=ev=>{ev.stopPropagation();open()};n.appendChild(b)}}catch(e){}
  }
  window.__mkAfterRenderExtras=window.__mkAfterRenderExtras||[];
  window.__mkAfterRenderExtras.push(function(){try{nav()}catch(e){}});
})();
// v10.13 AI guide + chat (admin only): the audit tells you what to do next and opens the right screen; an admin chat answers from aggregate counters only.
;(function(){
  if(window.__mkAiGuide)return;window.__mkAiGuide=true;
  const E=v=>String(v==null?'':v).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  const PAGES={tasks:'المهام',cases:'القضايا والجلسات',clients:'العملاء',announcements:'الإعلانات',accounts:'المصروفات',approvals:'الاعتمادات'};
  const META={
    overdueTasks:['مهام متأخرة عن موعدها',3,'tasks','راجع كل مهمة متأخرة وحدد موعداً جديداً أو أنهها.'],
    dueTodayTasks:['مهام مستحقة اليوم',2,'tasks','ابدأ بمهام اليوم قبل نهاية اليوم.'],
    tasksNoAssignee:['مهام مفتوحة بدون مسؤول',2,'tasks','حدد مسؤولاً لكل مهمة حتى لا تضيع.'],
    tasksNoDate:['مهام مفتوحة بدون تاريخ استحقاق',1,'tasks','حدد تاريخ استحقاق لكل مهمة.'],
    pendingDecisionSessions:['جلسات مضت ولم يُسجل قرارها',3,'cases','سجل قرار كل جلسة منتهية ثم تاريخ الجلسة القادمة.'],
    staleCases:['قضايا جارية آخر جلسة لها قبل أكثر من 60 يوماً',2,'cases','راجع القضايا الساكنة وحدد موقفها.'],
    casesNoNumber:['قضايا بدون رقم دعوى',2,'cases','أكمل رقم الدعوى لكل قضية.'],
    casesNoCourt:['قضايا بدون محكمة',1,'cases','أكمل المحكمة لكل قضية.'],
    casesNoDate:['قضايا جارية بدون تاريخ جلسة',2,'cases','حدد تاريخ الجلسة القادمة لكل قضية جارية.'],
    clientsNoPhone:['موكلون بدون رقم تليفون',2,'clients','أضف رقم تليفون لكل موكل.'],
    clientsNoPoa:['موكلون بدون رقم توكيل',1,'clients','أكمل رقم التوكيل.'],
    clientsNoFees:['موكلون بدون أتعاب مسجلة',2,'clients','سجل الأتعاب المتفق عليها.'],
    undeliveredAds:['إعلانات لم تُسلّم',2,'announcements','تابع تسليم الإعلانات المسجلة.'],
    pendingExpenses:['مصروفات موظفين تنتظر الاعتماد',2,'accounts','اعتمد أو ارفض المصروفات المعلقة.'],
    pendingApprovals:['طلبات تنتظر الاعتماد',2,'approvals','راجع طلبات الاعتماد المعلقة.']
  };
  const ST='white-space:pre-wrap;background:#f6f8fb;border:1px solid #dbe3ee;border-radius:8px;padding:10px;font-family:inherit;font-size:13px;line-height:1.7';
  const BT='border:1px solid #dbe3ee;background:#fff;border-radius:8px;padding:6px 10px;font-family:inherit;cursor:pointer';
  function compute(){try{return (window.__mkAuditCompute&&window.__mkAuditCompute())||{}}catch(e){return {}}}
  function findings(){const c=compute();return Object.keys(META).map(k=>({k,label:META[k][0],sev:META[k][1],page:META[k][2],action:META[k][3],n:Number(c[k]||0)})).filter(x=>x.n>0).sort((a,b)=>b.sev-a.sev||b.n-a.n)}
  function jump(p){try{if(!PAGES[p])return;if(typeof isAdmin==='function'&&!isAdmin())return;page=p;if(typeof render==='function')render();const ov=document.getElementById('mkAudit');if(ov)ov.remove();const ch=document.getElementById('mkAiChat');if(ch)ch.remove()}catch(e){}}
  function counts(){const c=compute(),o={};Object.keys(META).forEach(k=>o[k]=Number(c[k]||0));return o}

  function html(f){
    const first=f[0];
    const head=first?`<div style="background:#fff7e6;border:1px solid #f0d9a8;border-radius:10px;padding:12px;margin:0 0 12px"><b>ابدأ بـ: ${E(first.label)} (${first.n})</b><div style="margin-top:6px">${E(first.action)}</div><button type="button" data-go="${E(first.page)}" style="${BT};margin-top:8px">افتح ${E(PAGES[first.page])}</button></div>`
      :'<div style="background:#eafaf0;border:1px solid #bfe6cd;border-radius:10px;padding:12px;margin:0 0 12px"><b>لا توجد ملاحظات الآن.</b> كل الأرقام المفحوصة سليمة.</div>';
    const rows=f.map(x=>`<tr><td>${E(x.label)}</td><td style="text-align:center">${x.n}</td><td>${E(x.action)}</td><td style="text-align:center"><button type="button" data-go="${E(x.page)}" style="${BT}">افتح</button></td></tr>`).join('');
    return `<div class="pagehead" style="display:flex;gap:10px;align-items:center"><h2 style="margin:0;flex:1">🔍 الفحص الشامل</h2><button type="button" data-close style="border:1px solid #dbe3ee;background:#fff;border-radius:8px;padding:8px 14px;font-family:inherit;cursor:pointer">إغلاق</button></div>
      <div class="mk-ai-note" style="margin:10px 0;color:#4a5568">الفحص يتم داخل التطبيق من بياناتك، ولا يُرسل منه شيء. ما يُرسل للذكاء الاصطناعي أرقام إجمالية فقط، وبعد ما تشوفها.</div>
      ${head}
      ${f.length?`<table style="width:100%;background:#fff;border-collapse:collapse"><thead><tr><th>الملاحظة</th><th>العدد</th><th>الإجراء المقترح</th><th>الانتقال</th></tr></thead><tbody>${rows}</tbody></table>`:''}
      <div data-ai style="margin-top:14px;background:#fff;border:1px solid #dbe3ee;border-radius:10px;padding:12px"></div>`;
  }

  function aiPart(ov,f){
    const slot=ov.querySelector('[data-ai]');if(!slot)return;
    const payload={action:'audit',data:counts()};
    slot.innerHTML=`<h3 style="margin:0 0 8px">تحليل وترتيب أولويات</h3><div style="color:#4a5568;font-size:13px;margin-bottom:8px">الأرقام التي ستُرسل (بدون أسماء أو أرقام قضايا أو أتعاب):</div><pre style="${ST}">${E(JSON.stringify(payload))}</pre><button type="button" data-send style="${BT}">إرسال وتحليل</button><div data-out style="margin-top:10px"></div>`;
    slot.querySelector('[data-send]').onclick=async e=>{
      const A=window.__mkAi;if(!A)return;
      const out=slot.querySelector('[data-out]');e.target.disabled=true;out.textContent='جارٍ التحليل...';
      try{
        const d=await A.call(payload);const j=A.parse(d.result);const X=A.E;
        const acts=(j&&Array.isArray(j.actions)?j.actions:[]).filter(a=>a&&PAGES[a.page]).slice(0,4);
        out.innerHTML=j?`<div class="mk-ai-tag">تحليل آلي، راجعه قبل الاعتماد عليه</div><p><b>${X(j.headline||'')}</b></p>`+(j.priorities&&j.priorities.length?'<h4>الأولويات</h4><ol>'+j.priorities.map(x=>`<li><b>${X(x.title||'')}</b>${x.why?' - '+X(x.why):''}${x.action?`<br><small>الإجراء: ${X(x.action)}</small>`:''}</li>`).join('')+'</ol>':'')+(acts.length?'<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">'+acts.map(a=>`<button type="button" data-go="${X(a.page)}" style="${BT}">${X(a.label||PAGES[a.page])}</button>`).join('')+'</div>':'')+(j.quick_wins&&j.quick_wins.length?'<h4>إصلاحات سريعة</h4><ul>'+j.quick_wins.map(x=>`<li>${X(x)}</li>`).join('')+'</ul>':''):X(A.MSG.failed);
        await A.status(true);
      }catch(x){const k=String(x&&x.message);out.textContent=A.MSG[k]||(k==='bad_action'?'التحديث على السيرفر لسه ما اتركبش.':A.MSG.failed)}
      e.target.disabled=false;
    };
  }

  function open(){
    if(typeof isAdmin!=='function'||!isAdmin())return;
    let ov=document.getElementById('mkAudit');if(ov)ov.remove();
    const f=findings();
    ov=document.createElement('div');ov.id='mkAudit';ov.dir='rtl';ov.style.cssText='position:fixed;inset:0;z-index:9000;background:#f5f6f8;overflow:auto;padding:18px';
    ov.innerHTML=html(f);document.body.appendChild(ov);
    ov.addEventListener('click',e=>{
      if(e.target.matches('[data-close]')){ov.remove();return}
      const b=e.target.closest('[data-go]');if(b){jump(b.getAttribute('data-go'))}
    });
    aiPart(ov,f);
  }

  const CHAT=[];
  function chatHtml(){
    const msgs=CHAT.map(m=>m.role==='me'
      ?`<div style="align-self:flex-end;background:#e8f0fe;border-radius:12px;padding:8px 12px;max-width:80%">${E(m.text)}</div>`
      :`<div style="align-self:flex-start;background:#fff;border:1px solid #dbe3ee;border-radius:12px;padding:8px 12px;max-width:85%"><div style="white-space:pre-wrap">${E(m.text)}</div>${(m.actions&&m.actions.length)?'<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">'+m.actions.map(a=>`<button type="button" data-go="${E(a.page)}" style="${BT}">${E(a.label||PAGES[a.page])}</button>`).join('')+'</div>':''}</div>`).join('');
    return `<div style="display:flex;align-items:center;gap:10px;margin-bottom:8px"><b style="flex:1">💬 اسأل الذكاء</b><button type="button" data-close style="${BT}">إغلاق</button></div>
      <div style="color:#4a5568;font-size:13px;margin-bottom:8px">يرد من إجماليات البرنامج فقط (أرقام بدون أسماء أو أتعاب). سؤالك والأرقام هي ما يُرسل.</div>
      <div data-msgs style="display:flex;flex-direction:column;gap:8px;min-height:120px;max-height:52vh;overflow:auto;background:#f5f6f8;border-radius:10px;padding:10px">${msgs||'<div style="color:#8a94a6">اكتب سؤالك: مثلاً «أبدأ بإيه النهارده؟» أو «إيه أكتر حاجة مضيّعاني؟»</div>'}</div>
      <div style="display:flex;gap:8px;margin-top:10px"><input data-q placeholder="اكتب سؤالك..." style="flex:1;border:1px solid #dbe3ee;border-radius:8px;padding:10px;font-family:inherit"><button type="button" data-send style="${BT}">إرسال</button></div>
      <div data-err style="color:#b42318;font-size:13px;margin-top:6px"></div>`;
  }
  function openChat(){
    if(typeof isAdmin!=='function'||!isAdmin())return;
    let ov=document.getElementById('mkAiChat');if(ov)ov.remove();
    ov=document.createElement('div');ov.id='mkAiChat';ov.dir='rtl';ov.style.cssText='position:fixed;inset:0;z-index:9100;background:rgba(15,23,42,.35);display:flex;align-items:flex-end;justify-content:flex-start;padding:16px';
    const panel=document.createElement('div');panel.style.cssText='background:#fff;border-radius:14px;padding:14px;width:min(520px,96vw);box-shadow:0 12px 40px rgba(0,0,0,.25)';
    panel.innerHTML=`<div data-body>${chatHtml()}</div>`;ov.appendChild(panel);document.body.appendChild(ov);
    const send=async()=>{
      const inp=panel.querySelector('[data-q]');const q=String(inp&&inp.value||'').trim();const err=panel.querySelector('[data-err]');if(err)err.textContent='';
      if(!q)return;if(q.length>500){if(err)err.textContent='السؤال طويل جداً (500 حرف كحد أقصى).';return}
      const A=window.__mkAi;if(!A)return;
      CHAT.push({role:'me',text:q});inp.value='';panel.querySelector('[data-body]').innerHTML=chatHtml();
      const payload={action:'chat',data:{q:q,...counts()}};
      try{
        const d=await A.call(payload);const j=A.parse(d.result);
        if(!j||!j.answer){CHAT.push({role:'ai',text:A.MSG.failed});}
        else{const acts=(Array.isArray(j.actions)?j.actions:[]).filter(a=>a&&PAGES[a.page]).slice(0,3).map(a=>({page:a.page,label:a.label||PAGES[a.page]}));CHAT.push({role:'ai',text:String(j.answer),actions:acts})}
        await A.status(true);
      }catch(x){const k=String(x&&x.message);CHAT.push({role:'ai',text:A.MSG[k]||(k==='bad_action'?'التحديث على السيرفر لسه ما اتركبش.':A.MSG.failed)})}
      panel.querySelector('[data-body]').innerHTML=chatHtml();
      const box=panel.querySelector('[data-msgs]');if(box)box.scrollTop=box.scrollHeight;
    };
    ov.addEventListener('click',e=>{
      if(e.target.matches('[data-close]')||e.target===ov){ov.remove();return}
      const b=e.target.closest('[data-go]');if(b){jump(b.getAttribute('data-go'));return}
      if(e.target.closest('[data-send]'))send();
    });
    ov.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('[data-q]')){e.preventDefault();send()}});
  }

  window.mkAuditOpen=open;window.mkAiChatOpen=openChat;
  window.__mkAiGuideFindings=findings;
  function bind(){
    try{
      const n=document.getElementById('nav');if(!n||typeof currentUser==='undefined'||!currentUser)return;
      if(typeof isAdmin!=='function'||!isAdmin()){return}
      let b=n.querySelector('[data-mk="audit"]');
      if(!b){b=document.createElement('button');b.dataset.mk='audit';b.type='button';b.textContent='🔍 فحص شامل';n.appendChild(b)}
      b.onclick=ev=>{ev.stopPropagation();open()};
      let c=n.querySelector('[data-mk="aichat"]');
      if(!c){c=document.createElement('button');c.dataset.mk='aichat';c.type='button';c.textContent='💬 اسأل الذكاء';n.appendChild(c)}
      c.onclick=ev=>{ev.stopPropagation();openChat()};
    }catch(e){}
  }
  window.__mkAfterRenderExtras=window.__mkAfterRenderExtras||[];
  window.__mkAfterRenderExtras.push(function(){try{bind()}catch(e){}});
})();
// v10.13 finance doors: one money home (حسابات المكتب) with clear doors, and income has a single entry point.
;(function(){
  if(window.__mkFinDoors)return;window.__mkFinDoors=true;
  const isAdm=()=>{try{return typeof isAdmin==='function'&&isAdmin()}catch(e){return false}};
  const canManage=()=>{try{return typeof canManageOffice==='function'&&canManageOffice()}catch(e){return false}};
  const isEmp=()=>{try{return typeof isEmployee==='function'&&isEmployee()}catch(e){return false}};
  const BT='border:1px solid #dbe3ee;background:#fff;border-radius:8px;padding:7px 12px;font-family:inherit;cursor:pointer';
  function forceHidden(el){
    try{
      if(!el)return;
      if(el.style.getPropertyValue('display')!=='none'||el.style.getPropertyPriority('display')!=='important')el.style.setProperty('display','none','important');
    }catch(e){}
  }
  function hideOne(sel){
    try{ forceHidden(document.querySelector('#nav '+sel)); }catch(e){}
  }
  function hideNav(){ hideOne('[data-page="income"]'); hideOne('[data-page="clientfees"]'); if(!canManage()) hideOne('[data-page="officeAccounts"]'); if(!isAdm()&&!isEmp()) hideOne('[data-page="payroll"]'); }
  function watchNav(){
    try{
      const nav=document.getElementById('nav'); if(!nav||nav.__mkFinWatch)return; nav.__mkFinWatch=true;
      var queued=false;
      new MutationObserver(function(){if(queued)return;queued=true;var run=function(){queued=false;hideNav();};try{requestAnimationFrame(run);}catch(e){setTimeout(run,16);}}).observe(nav,{childList:true,subtree:true,attributes:true,attributeFilter:['style','class']});
    }catch(e){}
  }
  function decorate(){
    try{
      if(typeof page==='undefined'||page!=='officeAccounts')return;
      const head=document.querySelector('#app .pagehead'); if(!head)return;
      const actions=head.querySelector('.actions'); if(!actions)return;
      if(!actions.querySelector('[data-mk-doors]')){
        const row=document.createElement('div'); row.setAttribute('data-mk-doors','1');
        row.style.cssText='display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px';
        const mk=(label,pg,show)=>{ if(!show)return; const b=document.createElement('button'); b.type='button'; b.className='btn light'; b.style.cssText=BT; b.textContent=label;
          b.onclick=ev=>{ev.stopPropagation();try{page=pg;render()}catch(e){}}; row.appendChild(b); };
        mk('📥 دفتر الوارد','income',isAdm());
        mk('🧾 مصروفات الشغل','accounts',true);
        mk('💰 رواتب وبونص','payroll',isAdm());
        actions.insertBefore(row,actions.firstChild);
      }
      const mv=[...actions.querySelectorAll('button')].find(b=>/تسجيل حركة مالية/.test(b.textContent));
      if(mv){
        if(isAdm()&&!actions.querySelector('[data-mk-income]')){
          const ib=document.createElement('button'); ib.type='button'; ib.className='btn goldbtn'; ib.setAttribute('data-mk-income','1'); ib.textContent='+ تسجيل وارد';
          ib.onclick=ev=>{ev.stopPropagation();try{openForm('income')}catch(e){}};
          actions.insertBefore(ib,mv);
        }
        mv.textContent='+ تسجيل منصرف';
        mv.onclick=ev=>{ev.stopPropagation();try{openForm('transaction')}catch(e){}};
      }
    }catch(e){}
  }
  // The money-movement form records spending only; income goes through the income form (duplicate guard + void log).
  try{
    const orig=window.openForm;
    if(typeof orig==='function'&&!orig.__mkFinWrapped){
      const wrapped=function(t){
        const r=orig.apply(this,arguments);
        try{
          if(t==='transaction'){
            const sel=document.querySelector('#formFields select[name="kind"]');
            if(sel){ const opt=[...sel.options].find(o=>String(o.value||o.textContent).trim()==='وارد'); if(opt)opt.remove(); sel.value='منصرف'; }
          }
        }catch(e){}
        return r;
      };
      wrapped.__mkFinWrapped=true; window.openForm=wrapped;
    }
  }catch(e){}
  function run(){try{watchNav();hideNav();decorate()}catch(e){}}
  window.__mkFinHideNav=hideNav;
  window.__mkAfterRenderExtras=window.__mkAfterRenderExtras||[];
  window.__mkAfterRenderExtras.push(run);
  setTimeout(run,600); setTimeout(run,2000);
})();
// v10.13 nav hubs: merge sections into tabbed pages, and fix the header role label, the header
// avatar and the office-manager finance tiles. UI only: no data model, no RLS, no version change.
;(function(){
  if(window.__mkNavHubs)return;window.__mkNavHubs=true;
  const isAdm=()=>{try{return typeof isAdmin==='function'&&isAdmin()}catch(e){return false}};
  const canManage=()=>{try{return typeof canManageOffice==='function'&&canManageOffice()}catch(e){return false}};
  const BTN='border:1px solid #dbe3ee;background:#fff;color:#243447;border-radius:8px;padding:7px 12px;font-family:inherit;cursor:pointer';
  const BTNA='border:1px solid #c6a15b;background:#c6a15b;color:#14283f;border-radius:8px;padding:7px 12px;font-family:inherit;font-weight:bold;cursor:pointer';
  // clientfees is retired in v10 (the app redirects it to clients), so the fees screen is the
  // admin-only overview page. Legal calculator stays on its own for staff, who have no reports page.
  const canEnum=()=>{try{return typeof canViewEnumerations==='function'&&canViewEnumerations()}catch(e){return false}};
  const HUBS=[
    {id:'clientsHub',label:'العملاء والتوكيلات',show:()=>true,
     tabs:()=>{const t=[['clients','العملاء'],['poa','التوكيلات']];if(canManage()){t.push(['crm','العملاء المحتملون']);t.push(['crmBoard','لوحة المراحل']);}return t;}},
    {id:'annHub',label:'المهام والإعلانات',show:()=>true,
     tabs:()=>{const t=[['tasks','المهام الإدارية'],['announcements','الإعلانات']];if(canEnum())t.push(['enumerations','أرقام الحصر']);return t;}},
    {id:'teamHub',label:'الفريق',show:()=>true,
     tabs:()=>{const t=[['employees','شركاء النجاح'],['achievements','الإنجازات']];if(isAdm())t.push(['staffAdmin','الحسابات والصلاحيات']);return t;}},
    {id:'logHub',label:'السجل والأرشيف',show:()=>true,
     tabs:()=>[['archive','الأرشيف'],['auditTrail','سجل النشاطات']]},
    {id:'reportsHub',label:'التقارير والإحصائيات',show:()=>canManage(),
     tabs:()=>[['reports','التقارير'],['legalCalculator','حاسبة الرسوم والفوائد']]}
  ];
  const BASE_REPLACED=['clients','crm','crmBoard','tasks','announcements','enumerations','employees','achievements','staffAdmin','archive','auditTrail','reports'];
  function replaced(){return canManage()?BASE_REPLACED.concat(['legalCalculator']):BASE_REPLACED.slice();}
  function hubFor(pg){
    for(const h of HUBS){ if(!h.show())continue; if(h.tabs().some(function(t){return t[0]===pg}))return h; }
    return null;
  }
  function forceHidden(el){
    try{
      if(!el)return;
      if(el.style.getPropertyValue('display')!=='none'||el.style.getPropertyPriority('display')!=='important')el.style.setProperty('display','none','important');
    }catch(e){}
  }
  function hideOne(sel){
    try{ forceHidden(document.querySelector('#nav '+sel)); }catch(e){}
  }
  // Bug A: the stylesheet forces .nav button{display:flex!important}, which beats a plain inline
  // display:none, so items the app means to hide stay visible. Force every such item back to hidden.
  function fixHidden(){
    try{
      const nav=document.getElementById('nav');if(!nav)return;
      nav.querySelectorAll('button').forEach(function(b){
        if(b.style.getPropertyValue('display')==='none'&&b.style.getPropertyPriority('display')!=='important')b.style.setProperty('display','none','important');
      });
    }catch(e){}
  }
  function hideNav(){
    replaced().forEach(function(p){hideOne('[data-page="'+p+'"]')});
    HUBS.forEach(function(h){if(!h.show())hideOne('[data-page="'+h.id+'"]')});
    fixHidden();
  }
  function buildNav(){
    try{
      const nav=document.getElementById('nav');if(!nav)return;
      HUBS.forEach(function(h){
        let b=nav.querySelector('[data-page="'+h.id+'"]');
        if(!b){
          b=document.createElement('button');b.type='button';b.dataset.page=h.id;b.textContent=h.label;
          const tabs=h.tabs().map(function(t){return t[0]});
          let anchor=null;
          for(const p of replaced()){ if(tabs.indexOf(p)<0)continue; const el=nav.querySelector('[data-page="'+p+'"]'); if(el){anchor=el;break;} }
          if(anchor&&anchor.parentNode===nav)nav.insertBefore(b,anchor);else nav.appendChild(b);
        }
        b.style.display=h.show()?'':'none';
        b.onclick=function(ev){
          ev.preventDefault();ev.stopPropagation();
          if(!h.show()){try{alert('هذا القسم غير متاح لهذا الحساب.')}catch(e){}return;}
          openPage(h.tabs()[0][0]);
        };
      });
    }catch(e){}
  }
  // Some screens (CRM prospects, pipeline board) are painted by their own module through a click
  // handler on their original nav button, not by render(). A hub tab presses that button when it
  // still exists, and only falls back to page+render for screens render() knows about.
  function openPage(pg){
    try{
      const nav=document.getElementById('nav');
      const b=nav&&nav.querySelector('[data-page="'+pg+'"]');
      if(b){b.click();return true}
    }catch(e){}
    try{page=pg;render();return true}catch(e){return false}
  }
  function tabStrip(){
    try{
      const cur=(typeof page!=='undefined')?page:'';
      const h=hubFor(cur);if(!h)return;
      if(h.tabs().length<2)return;
      const app=document.getElementById('app');if(!app)return;
      if(app.querySelector('[data-mk-hubtabs]'))return;
      const row=document.createElement('div');row.setAttribute('data-mk-hubtabs','1');
      row.style.cssText='display:flex;gap:8px;flex-wrap:wrap;margin:0 0 14px';
      h.tabs().forEach(function(t){
        const b=document.createElement('button');b.type='button';
        b.style.cssText=(t[0]===cur?BTNA:BTN);b.textContent=t[1];
        b.onclick=function(ev){ev.stopPropagation();openPage(t[0])};
        row.appendChild(b);
      });
      app.insertBefore(row,app.firstChild);
    }catch(e){}
  }
  function markActive(){
    try{
      const nav=document.getElementById('nav');if(!nav)return;
      const cur=(typeof page!=='undefined')?page:'';
      const cur2=hubFor(cur);
      HUBS.forEach(function(h){
        const b=nav.querySelector('[data-page="'+h.id+'"]');if(!b)return;
        b.classList.toggle('active',!!cur2&&cur2.id===h.id);
      });
    }catch(e){}
  }
  function ensureCss(){
    try{
      if(document.getElementById('mk-hubs-css'))return;
      const st=document.createElement('style');st.id='mk-hubs-css';
      st.textContent='.mk-staff .top-user .avatar img{display:none!important}'
        +'.mk-staff .top-user .avatar{display:flex!important;align-items:center!important;justify-content:center!important;background:#c6a15b!important;color:#14283f!important;font-weight:bold!important;font-size:17px!important;overflow:hidden}'
        +'.mk-staff .top-user .avatar::after{content:var(--mk-ini,"•")}';
      document.head.appendChild(st);
    }catch(e){}
  }
  // Bug B: the header label is hardcoded to "المدير الرئيسي" and the avatar is the owner's photo,
  // so every employee saw the boss's title and picture. Show the real role and their initial.
  function fixHeader(){
    try{
      if(typeof currentUser==='undefined'||!currentUser)return;
      const role=currentUser.role;
      const root=document.documentElement;
      const staff=role!=='admin';
      if(staff){root.classList.add('mk-staff');const ini=String(currentUser.name||'').trim().slice(0,1)||'•';root.style.setProperty('--mk-ini','"'+ini+'"');}
      else root.classList.remove('mk-staff');
      const nm=document.getElementById('topUserName');if(!nm)return;
      const box=nm.parentElement;if(!box)return;
      const want=role==='admin'?'المدير الرئيسي':role==='office_manager'?'مديرة المكتب':'موظف';
      const sm=box.querySelector('small');
      if(sm&&sm.textContent!==want)sm.textContent=want;
    }catch(e){}
  }
  // Bug C: income tiles are always zero for anyone but the admin, because income is not loaded for
  // them. Hide the two income tiles on the accounts page so a manager never reads it as "no income".
  function fixFinanceTiles(){
    try{
      if(typeof page==='undefined'||page!=='officeAccounts')return;
      if(isAdm())return;
      const app=document.getElementById('app');if(!app)return;
      app.querySelectorAll('.card,.panel,.stat').forEach(function(el){
        const t=el.textContent||'';
        if(t.indexOf('إجمالي الوارد')>=0||t.indexOf('رصيد المكتب')>=0)el.style.setProperty('display','none','important');
      });
      app.querySelectorAll('button').forEach(function(b){
        if((b.textContent||'').trim()==='الوارد')b.style.setProperty('display','none','important');
      });
    }catch(e){}
  }
  // Pages that rebuild #app themselves (lists) drop the strip, so watch the container.
  function watchApp(){
    try{
      const app=document.getElementById('app');if(!app||app.__mkHubWatch)return;app.__mkHubWatch=true;
      new MutationObserver(function(){try{if(!app.querySelector('[data-mk-hubtabs]'))tabStrip();if(!app.querySelector('[data-mk-courts]'))courtStrip();}catch(e){}}).observe(app,{childList:true});
    }catch(e){}
  }
  function watchHeader(){
    try{
      const h=document.querySelector('header.top')||document.querySelector('.top-user');if(!h||h.__mkHubHdr)return;h.__mkHubHdr=true;
      new MutationObserver(function(){try{fixHeader()}catch(e){}}).observe(h,{childList:true,subtree:true});
    }catch(e){}
  }
  // Payroll: no second "الرواتب والبونص" item in the sidebar. Admin and office manager reach the
  // page from the الحسابات door only; employees keep the item, that is where they ask for a bonus.
  function hidePayrollNav(){
    try{
      const role=(typeof currentUser!=='undefined'&&currentUser)?currentUser.role:'';
      if(role==='employee')return;
      hideOne('[data-page="payroll"]');
    }catch(e){}
  }
  function wrapPayrollNav(){
    try{
      if(typeof window.addPayrollNav!=='function'||window.addPayrollNav.__mkWrapped)return;
      const prev=window.addPayrollNav;
      const w=function(){prev.apply(this,arguments);hidePayrollNav()};
      w.__mkWrapped=true;window.addPayrollNav=w;
    }catch(e){}
  }
  function watchNav(){
    try{
      const nav=document.getElementById('nav');if(!nav||nav.__mkPayWatch)return;nav.__mkPayWatch=true;
      new MutationObserver(function(){try{hidePayrollNav()}catch(e){}}).observe(nav,{childList:true});
    }catch(e){}
  }
  // The dashboard quick tile is labelled "الرواتب والبونص" but opens the staff page, which is a tab
  // inside الفريق now. Rename it so one label does not point at two screens.
  function fixQuickTile(){
    try{
      if(typeof page==='undefined'||page!=='dashboard')return;
      document.querySelectorAll('#app .quick-tile').forEach(function(b){
        if((b.textContent||'').indexOf('الرواتب والبونص')>=0){const t=b.querySelector('b');if(t)t.textContent='شركاء النجاح';}
      });
    }catch(e){}
  }
  // Hany asked for each court to have its own two buttons: إعلانات and أرقام حصر. Both screens already
  // keep a court field, so this strip only groups what is already loaded and switches the tab with the
  // court typed into that screen's own search box. No new data, no new writes.
  function courtKey(c){return String(c||'').trim()||'محكمة غير محددة'}
  function pickCourt(court,target){
/* ===== Task details + print (added Nov 27) ===== */
;(function(){
 const WITH_DETAILS=true,WITH_PRINT=true;
 const X=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const norm=s=>String(s==null?'':s).replace(/\s+/g,' ').trim();
 const lst=v=>(Array.isArray(v)?v:[v]).filter(Boolean).join('، ');
 const clientsOf=x=>lst(Array.isArray(x.clients)&&x.clients.length?x.clients:[x.client]);
 function annFor(x){if(x.source!=='الإعلانات')return null;const m=/رقم\s+(.+)$/.exec(String(x.task||''));const n=m?m[1].trim():'';return (db.announcements||[]).find(a=>a&&String(a.number||'—')===n&&(a.court||'')===(x.court||'')&&(a.client||'')===(x.client||''))||null}
 function caseFor(x){const id=x.sourceCaseId;const all=[...(db.cases||[]),...(db.caseArchive||[])];if(id)return all.find(c=>c&&String(c.caseId||c.id||'')===String(id))||null;if(x.source==='جلسة الغد')return (db.cases||[]).find(c=>c&&c.court===x.court&&c.client===x.client&&c.date===x.date)||null;return null}
 function sections(x){
  const a=annFor(x),c=caseFor(x),S=[];
  const add=(arr,l,v)=>{v=norm(Array.isArray(v)?lst(v):v);if(v)arr.push([l,v])};
  const t=[];add(t,'المهمة',x.task);add(t,'التصنيف',x.kind);add(t,'تاريخ الاستحقاق',x.date);add(t,'الأولوية',x.priority);add(t,'الحالة',x.status);add(t,'المسؤول',x.assignee);add(t,'المصدر',x.source||'يدوي');
  if(!a&&!c){add(t,'الموكل',clientsOf(x));add(t,'الفرع',x.branch);add(t,'المحكمة',x.court);add(t,'رقم القضية',x.caseNumber);add(t,'نوع القضية',x.caseType);add(t,'الموضوع',x.subject);add(t,'الدائرة',x.circuit);add(t,'المقر',x.venue);add(t,'الرول',x.roll);add(t,'تاريخ الجلسة',x.sessionDate)}
  add(t,'ملاحظات',x.notes||x.note);add(t,'تاريخ الإنجاز',x.completionDate);add(t,'ما تم',x.completionNote);
  S.push(['بيانات المهمة',t]);
  if(a){const s=[];add(s,'رقم الإعلان',a.number);add(s,'نوع الإعلان',a.kind);add(s,'الموكل',a.client);add(s,'الفرع',a.branch);add(s,'المحكمة',a.court);add(s,'المحضرون',a.bailiff);add(s,'تاريخ التسليم للمحضرين',a.deliveryDate);add(s,'تاريخ الجلسة',a.session);add(s,'تاريخ الاستلام الفعلي',a.receivedDate);add(s,'من استلم الإعلان',a.receivedBy);add(s,'ملاحظات',a.notes);S.push(['بيانات الإعلان',s])}
  if(c){const s=[];add(s,'الموكلون',Array.isArray(c.clients)&&c.clients.length?c.clients:c.client);add(s,'صفة الموكل',c.clientRole);add(s,'الخصوم',Array.isArray(c.opponents)&&c.opponents.length?c.opponents:c.opponent);add(s,'المحكمة',c.court);add(s,'رقم القضية',c.number);add(s,'نوع القضية',c.caseType);add(s,'الموضوع',c.subject);add(s,'الدائرة',c.circuit);add(s,'المقر',c.venue);add(s,'الرول',c.roll);add(s,'تاريخ الجلسة',c.date);add(s,'الإجراء المطلوب',c.action);add(s,'نتيجة / قرار الجلسة',c.result);add(s,'المسؤول',c.assignee);add(s,'الفرع',c.branch);add(s,'ملاحظات',c.notes);S.push(['بيانات القضية / الجلسة',s])}
  return S;
 }
 const gridHtml=S=>S.map(([h,r])=>`<div class="mkd-sec"><h3>${X(h)}</h3><div class="mkd-grid">${r.map(([l,v])=>`<div class="mkd-f"><span>${X(l)}</span><b>${X(v)}</b></div>`).join('')}</div></div>`).join('');
 const CSS=`.mkd-sec{margin:0 0 12px}.mkd-sec h3{margin:0 0 6px;font-size:14px;color:#8a6a1f;border-bottom:1px solid #e3d3a8;padding-bottom:3px}.mkd-grid{display:grid;grid-template-columns:1fr 1fr;gap:6px 14px}.mkd-f{display:flex;gap:6px;font-size:13px;line-height:1.7}.mkd-f span{color:#6b7a8c;min-width:105px}.mkd-f b{font-weight:600;color:#17283b;word-break:break-word}`;
 let LIST=[];
 function key(date,task,client){return [date,task,client].map(norm).join('|')}
 function decorate(){
  const folders=document.querySelectorAll('.task-folder');if(!folders.length)return;
  let list=[];try{list=tasks()||[]}catch(_){return}
  LIST=list;const used=new Set();
  folders.forEach(f=>{
   f.querySelectorAll('tbody tr').forEach(tr=>{
    const act=tr.querySelector('td.task-row-actions');if(!act)return;
    const date=tr.children[0]?.textContent,task=tr.querySelector('.tasks-task-cell b')?.textContent,client=tr.children[2]?.textContent;
    const k=key(date,task,client);let idx=-1;
    for(let i=0;i<list.length;i++){if(used.has(i))continue;const x=list[i];if(key(x.date||'—',x.task||'—',clientsOf(x)||'—')===k){idx=i;break}}
    if(idx<0)return;used.add(idx);tr.dataset.mkTask=idx;
    if(WITH_DETAILS&&!act.querySelector('.mk-det-btn')){const b=document.createElement('button');b.type='button';b.className='btn light mk-det-btn';b.textContent='تفاصيل';b.onclick=()=>window.mkTaskDetails(idx);act.prepend(b)}
   });
   if(WITH_PRINT){const box=f.querySelector('.task-folder-content');if(box&&!box.querySelector('.mk-print-bar')){const d=document.createElement('div');d.className='mk-print-bar';d.style.cssText='display:flex;justify-content:flex-start;padding:6px 0';const b=document.createElement('button');b.type='button';b.className='btn light';b.textContent='🖨 طباعة مهام هذا المكان بكل التفاصيل';b.onclick=()=>window.mkPrintTasks(f);d.append(b);box.prepend(d)}}
  });
 }
 window.mkTaskDetails=function(idx){
  const x=LIST[idx];if(!x)return;document.getElementById('mkTaskDetailsModal')?.remove();
  const o=document.createElement('div');o.id='mkTaskDetailsModal';o.style.cssText='position:fixed;inset:0;z-index:10050;background:rgba(10,20,35,.6);display:flex;align-items:flex-start;justify-content:center;padding:4vh 12px;overflow:auto';
  o.innerHTML=`<style>${CSS}@media(max-width:640px){.mkd-grid{grid-template-columns:1fr}}</style><div dir="rtl" style="width:min(820px,100%);background:var(--bg,#fff);border-radius:14px;padding:18px;box-shadow:0 20px 60px #0005"><div style="display:flex;justify-content:space-between;gap:10px;align-items:center;margin-bottom:12px"><h2 style="margin:0;font-size:18px">تفاصيل المهمة</h2><span><button class="btn light" type="button" data-p>🖨 طباعة</button> <button class="btn danger" type="button" data-c>إغلاق ×</button></span></div>${gridHtml(sections(x))}</div>`;
  document.body.append(o);o.querySelector('[data-c]').onclick=()=>o.remove();o.addEventListener('click',e=>{if(e.target===o)o.remove()});
  o.querySelector('[data-p]').onclick=()=>printDoc('تفاصيل مهمة',[{name:'',rows:[x]}],null);
 };
 function printDoc(title,groups,sub){
  const blocks=groups.map(g=>{const name=g.name,rows=g.rows;return `<section class="grp">${name?`<h1>${X(name)} <small>(${rows.length} مهمة)</small></h1>`:''}${rows.map((x,i)=>`<article class="tk"><div class="tkh"><b>${i+1}. ${X(x.task||'—')}</b><span>${X(x.date||'')} · ${X(x.status||'')}</span></div>${gridHtml(sections(x))}</article>`).join('')}</section>`}).join('');
  const html=`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${X(title)}</title><style>@page{size:A4;margin:12mm}body{font-family:Tahoma,Arial,sans-serif;color:#17283b;margin:0}.top{text-align:center;border-bottom:2px solid #c49a45;padding-bottom:6px;margin-bottom:10px}.top h2{margin:0;font-size:17px}.top div{font-size:12px;color:#556}.grp{page-break-after:always}.grp:last-child{page-break-after:auto}h1{font-size:16px;margin:6px 0 8px;color:#14283f;border-right:4px solid #c49a45;padding-right:8px}h1 small{color:#778;font-size:12px}.tk{border:1px solid #d8dde4;border-radius:8px;padding:8px 10px;margin:0 0 10px;page-break-inside:avoid}.tkh{display:flex;justify-content:space-between;gap:10px;font-size:14px;margin-bottom:6px;background:#f6f2e6;padding:4px 8px;border-radius:6px}${CSS}</style></head><body><div class="top"><h2>مكتب هاني شحاتة للمحاماة والاستشارات القانونية</h2><div>${X(title)} · طُبع في ${X(new Date().toLocaleDateString('en-GB'))}${sub?' · '+X(sub):''}</div></div>${blocks}</body></html>`;
  const fr=document.createElement('iframe');fr.style.cssText='position:fixed;left:-9999px;width:800px;height:600px';document.body.append(fr);
  const d=fr.contentDocument;d.open();d.write(html);d.close();
  setTimeout(()=>{try{fr.contentWindow.focus();fr.contentWindow.print()}catch(e){alert('تعذر بدء الطباعة')}setTimeout(()=>fr.remove(),60000)},400);
 }
 window.mkPrintTasks=function(folder){
  decorate();
  const folders=[folder];
  const groups=folders.map(f=>({name:f.querySelector('summary b')?.textContent||'',rows:[...f.querySelectorAll('tr[data-mk-task]')].map(tr=>LIST[Number(tr.dataset.mkTask)]).filter(Boolean)})).filter(g=>g.rows.length);
  if(!groups.length)return alert('لا توجد مهام معروضة للطباعة.');
  const q=window.taskSearch?('البحث: '+window.taskSearch):'';
  printDoc(folder?'مهام '+groups[0].name:'قائمة المهام',groups,q);
 };
 window.__mkAfterRenderExtras=(window.__mkAfterRenderExtras||[]);window.__mkAfterRenderExtras.push(function(){try{decorate()}catch(e){console.warn('mk task decorate',e)}});
 try{decorate()}catch(_){}
})();

/* ===== Task print: choose which tasks to print (added Nov 27) ===== */
;(function(){
 const prevPrint=window.mkPrintTasks;if(typeof prevPrint!=='function')return;
 const X=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 window.mkPrintTasks=function(folder){
  if(!folder||!folder.querySelectorAll)return prevPrint.apply(this,arguments);
  const rows=[...folder.querySelectorAll('tr[data-mk-task]')];
  if(!rows.length)return prevPrint.apply(this,arguments);
  const name=folder.querySelector('summary b')?.textContent||'';
  const items=rows.map(tr=>({id:tr.dataset.mkTask,date:(tr.children[0]?.textContent||'').trim(),task:(tr.querySelector('.tasks-task-cell b')?.textContent||'').trim(),client:(tr.children[2]?.textContent||'').trim()}));
  document.getElementById('mkPrintSelModal')?.remove();
  const o=document.createElement('div');o.id='mkPrintSelModal';o.style.cssText='position:fixed;inset:0;z-index:10060;background:rgba(10,20,35,.6);display:flex;align-items:flex-start;justify-content:center;padding:4vh 12px;overflow:auto';
  o.innerHTML=`<div dir="rtl" style="width:min(720px,100%);background:var(--bg,#fff);border-radius:14px;padding:16px;box-shadow:0 20px 60px #0005"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:6px"><h2 style="margin:0;font-size:18px">اختيار المهام للطباعة${name?' · '+X(name):''}</h2><button class="btn danger" type="button" data-c>إغلاق ×</button></div><div style="font-size:12px;color:#667;margin-bottom:8px">كل المهام مختارة. شيل العلامة عن المهمة اللي مش عايز تتطبع.</div><div style="display:flex;gap:8px;align-items:center;margin-bottom:8px;flex-wrap:wrap"><button class="btn light" type="button" data-all>تحديد الكل</button><button class="btn light" type="button" data-none>إلغاء تحديد الكل</button><span data-n style="font-size:13px;color:#445"></span></div><div data-list style="max-height:58vh;overflow:auto;border:1px solid #e1e5ea;border-radius:10px"></div><div style="display:flex;gap:8px;justify-content:flex-start;margin-top:10px"><button class="btn goldbtn" type="button" data-go>🖨 طباعة المختار بكل التفاصيل</button></div></div>`;
  document.body.append(o);
  const list=o.querySelector('[data-list]');
  items.forEach(it=>{const l=document.createElement('label');l.style.cssText='display:flex;gap:10px;align-items:center;padding:7px 10px;border-bottom:1px solid #eef0f3;cursor:pointer;font-size:13px';l.innerHTML=`<input type="checkbox" checked data-id="${X(it.id)}" style="width:auto"><span style="min-width:84px;color:#556">${X(it.date)}</span><b style="flex:1">${X(it.task)}</b><span style="color:#667">${X(it.client)}</span>`;list.append(l)});
  const boxes=()=>[...list.querySelectorAll('input[type=checkbox]')];
  const upd=()=>{const n=boxes().filter(b=>b.checked).length;o.querySelector('[data-n]').textContent=n+' من '+items.length+' مهمة مختارة';o.querySelector('[data-go]').disabled=!n};
  list.addEventListener('change',upd);upd();
  o.querySelector('[data-all]').onclick=()=>{boxes().forEach(b=>b.checked=true);upd()};
  o.querySelector('[data-none]').onclick=()=>{boxes().forEach(b=>b.checked=false);upd()};
  o.querySelector('[data-c]').onclick=()=>o.remove();
  o.addEventListener('click',e=>{if(e.target===o)o.remove()});
  o.querySelector('[data-go]').onclick=()=>{
   const chosen=new Set(boxes().filter(b=>b.checked).map(b=>b.dataset.id));if(!chosen.size)return;
   const fake={querySelector:s=>folder.querySelector(s),querySelectorAll:s=>[...folder.querySelectorAll(s)].filter(tr=>!tr.dataset||tr.dataset.mkTask===undefined||chosen.has(tr.dataset.mkTask))};
   o.remove();prevPrint.call(window,fake);
  };
 };
})();

/* ===== Client timeline (internal, added Nov 27) ===== */
;(function(){
 const X=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const nk=s=>(x=>x==='هاني'?'hany shehata':x)(String(s==null?'':s).replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/\s+/g,' ').trim());
 const D=s=>{const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(String(s||''));return m?m[0]:''};
 const short=(s,n)=>{s=String(s==null?'':s).replace(/\s+/g,' ').trim();return s.length>n?s.slice(0,n)+'…':s};
 const TYPES={manual:['يدوية','✍'],case:['قضايا','⚖'],session:['جلسات','📅'],ann:['إعلانات','📨'],task:['مهام','✔'],poa:['توكيلات','📜'],doc:['مستندات','📎']};
 function matcher(name){
  const raw=String(name||'').trim(),key=nk(raw),multi=key.split(' ').length>=2;
  return function(v){
   const arr=(Array.isArray(v)?v:[v]).map(x=>String(x==null?'':x)).filter(Boolean);
   let best='';
   for(const s0 of arr){
    const s=s0.trim();if(!s)continue;
    if(s===raw)return 'exact';
    const k=nk(s);if(k===key){best='norm';continue}
    if(multi&&best!=='norm'&&(k.includes(key)||(k.split(' ').length>=2&&key.includes(k))))best='review';
   }
   return best;
  };
 }
 function build(name){
  const m=matcher(name),ev=[];
  const push=(e,mt)=>{if(mt){e.match=mt;ev.push(e)}};
  const caseInfo=c=>[c.court,c.number?'رقم '+c.number:'',c.circuit,c.opponent?'ضد '+short(Array.isArray(c.opponents)&&c.opponents.length?c.opponents.join('، '):c.opponent,60):''].filter(Boolean).join(' · ');
  const cases=[].concat((db.cases||[]).map(c=>[c,false]),(db.caseArchive||[]).map(c=>[c,true]));
  cases.forEach(([c,arch])=>{
   if(!c)return;const mt=m([c.client].concat(Array.isArray(c.clients)?c.clients:[]));if(!mt)return;
   const info=caseInfo(c);
   (c.history||[]).forEach(h=>{const d=D(h.date);if(!d)return;push({date:d,type:'session',title:'جلسة'+(h.reason?' · '+short(h.reason,60):''),detail:[h.decision?'القرار: '+short(h.decision,120):'',info].filter(Boolean).join(' — ')},mt)});
   if(!arch&&D(c.date))push({date:D(c.date),type:'session',title:'الجلسة الحالية/القادمة'+(c.action?' · '+short(c.action,60):''),detail:[c.result?'النتيجة: '+short(c.result,120):'',info].filter(Boolean).join(' — ')},mt);
   if(!arch&&D(c.decisionReceivedAt))push({date:D(c.decisionReceivedAt),type:'case',title:'استلام قرار الجلسة',detail:info},mt);
   if(arch)push({date:D(c.archiveDate)||D(c.judgmentSessionDate)||D(c.date),type:'case',title:'أرشفة القضية'+(c.result?' · '+short(c.result,60):''),detail:[c.judgmentText?'الحكم: '+short(c.judgmentText,160):'',info].filter(Boolean).join(' — ')},mt);
  });
  [].concat((db.announcements||[]).map(a=>[a,false]),(db.announcementArchive||[]).map(a=>[a,true])).forEach(([a,arch])=>{
   if(!a)return;const mt=m(a.client);if(!mt)return;
   const t=(a.kind||'إعلان')+(a.number?' رقم '+a.number:''),info=[a.court,a.bailiff?'المحضرون: '+a.bailiff:''].filter(Boolean).join(' · ');
   const n0=ev.length;
   if(D(a.deliveryDate))push({date:D(a.deliveryDate),type:'ann',title:'تسليم '+t+' للمحضرين',detail:info},mt);
   if(D(a.receivedDate))push({date:D(a.receivedDate),type:'ann',title:'استلام '+t,detail:[info,a.receivedBy?'استلمه: '+a.receivedBy:''].filter(Boolean).join(' · ')},mt);
   if(D(a.session))push({date:D(a.session),type:'session',title:'جلسة مرتبطة بـ '+t,detail:info},mt);
   if(ev.length===n0)push({date:D(a.archiveDate),type:'ann',title:t+(a.status?' · '+short(a.status,40):''),detail:info},mt);
  });
  [].concat(db.tasks||[],db.taskArchive||[]).forEach(t=>{
   if(!t)return;const mt=m([t.client].concat(Array.isArray(t.clients)?t.clients:[]));if(!mt)return;
   if(D(t.completionDate))push({date:D(t.completionDate),type:'task',title:'إنجاز مهمة: '+short(t.task,80),detail:t.completionNote?'ما تم: '+short(t.completionNote,140):''},mt);
   else push({date:D(t.date),type:'task',title:'مهمة: '+short(t.task,80),detail:[t.status,t.assignee?'المسؤول: '+t.assignee:''].filter(Boolean).join(' · ')},mt);
  });
  const cl=(db.clients||[]).find(c=>c&&c.name===name),cid=cl&&cl.clientId;
  (db.powerOfAttorneys||[]).forEach(p=>{if(!p)return;const mt=(cid&&p.clientId===cid)?'exact':m(p.name);if(!mt)return;push({date:p.year?String(p.year)+'-01-01':'',dateLabel:p.year?String(p.year):'',type:'poa',title:'توكيل'+(p.poaNumber?' رقم '+p.poaNumber:'')+(p.year?' لسنة '+p.year:''),detail:[p.office,p.serial?'مسلسل '+p.serial:''].filter(Boolean).join(' · ')},mt)});
  (db.clientDocuments||[]).forEach(d=>{if(!d)return;const mt=m(d.client_name);if(!mt)return;push({date:D(d.created_at),type:'doc',title:'مستند: '+short(d.file_name,60),detail:d.category||''},mt)});
  const ck=cid||('name:'+nk(name));
  (db.clientTimeline||[]).forEach(x=>{if(!x||x.clientKey!==ck)return;ev.push({date:D(x.date),type:'manual',title:x.title||'',detail:x.details||'',match:'exact',manualId:x.id,clientVisible:!!x.clientVisible})});
  ev.sort((a,b)=>(b.date||'').localeCompare(a.date||''));
  return ev;
 }
 function keyOf(name){const cl=(db.clients||[]).find(c=>c&&c.name===name);return (cl&&cl.clientId)||('name:'+nk(name))}
 const canEdit=()=>typeof canManageOffice==='function'&&canManageOffice();
 async function persist(mutate){const before=JSON.stringify(db.clientTimeline||[]);try{db.clientTimeline=db.clientTimeline||[];mutate(db.clientTimeline);await saveCloudState();await loadCloudState()}catch(e){db.clientTimeline=JSON.parse(before);try{localStorage.setItem(STORAGE_KEY,JSON.stringify(db))}catch(_){}throw e}return true}
 function dupCount(name){const k=nk(name);return (db.clients||[]).filter(c=>c&&nk(c.name)===k).length}
 const CSS='#mkTl .tlc{display:inline-block;padding:3px 10px;margin:0 0 6px 6px;border:1px solid #cfd6df;border-radius:14px;font-size:12px;cursor:pointer;background:#fff}#mkTl .tlc.on{background:#14283f;color:#fff;border-color:#14283f}#mkTl .tle{display:flex;gap:10px;padding:8px 0;border-bottom:1px solid #eef0f3}#mkTl .tld{min-width:92px;font-size:12px;color:#6b7a8c}#mkTl .tli{width:26px;text-align:center}#mkTl .tlt{font-weight:700;font-size:13px}#mkTl .tlx{font-size:12px;color:#556;margin-top:2px}#mkTl .tlw{background:#fff4d6;border-radius:6px;padding:1px 6px;font-size:11px;color:#8a6a1f;margin-right:6px}';
 function fill(box,name){
  const ev=build(name),main=ev.filter(e=>e.match!=='review'),rev=ev.filter(e=>e.match==='review');
  const dup=dupCount(name);let filt='';
  const row=e=>`<div class="tle" ${e.manualId?'data-mid="'+X(e.manualId)+'"':''}><div class="tli">${TYPES[e.type][1]}</div><div class="tld">${X(e.dateLabel||e.date||'بدون تاريخ')}</div><div style="flex:1"><div class="tlt">${X(e.title)}${e.type==='manual'?'<span class="tlw" style="background:#e3f1e6;color:#25693a">يدوي</span>':''}${e.type==='manual'&&e.clientVisible?'<span class="tlw">ظاهر للعميل</span>':''}${e.match==='norm'?'<span class="tlw">اختلاف بسيط في كتابة الاسم</span>':''}${e.match==='review'?'<span class="tlw">اسم مشابه، راجعه</span>':''}</div>${e.detail?`<div class="tlx" style="white-space:pre-wrap">${X(e.detail)}</div>`:''}</div>${e.manualId&&canEdit()?'<div style="display:flex;gap:4px;align-items:flex-start"><button type="button" class="btn light" data-edit="'+X(e.manualId)+'">تعديل</button><button type="button" class="btn light" data-del="'+X(e.manualId)+'">حذف</button></div>':''}</div>`;
  const refreshAll=()=>fill(box,name);
  const openForm=x=>{const f=box.querySelector('[data-form]');if(!f)return;const t0=new Date(),td=t0.getFullYear()+'-'+String(t0.getMonth()+1).padStart(2,'0')+'-'+String(t0.getDate()).padStart(2,'0');
   f.innerHTML=`<div style="border:1px solid #cfd6df;border-radius:10px;padding:10px;margin-bottom:10px;background:#fafbfc"><div style="display:grid;grid-template-columns:150px 1fr;gap:8px"><div><label style="font-size:12px;color:#556">التاريخ</label><input type="date" data-d style="width:100%;padding:7px;border:1px solid #cfd6df;border-radius:8px"></div><div><label style="font-size:12px;color:#556">عنوان قصير</label><input data-t maxlength="120" placeholder="مثال: تم تقديم مذكرة" style="width:100%;padding:7px;border:1px solid #cfd6df;border-radius:8px"></div></div><label style="font-size:12px;color:#556;display:block;margin-top:6px">التفاصيل (اختياري)</label><textarea data-x rows="3" maxlength="2000" style="width:100%;padding:7px;border:1px solid #cfd6df;border-radius:8px;font:inherit"></textarea><label style="display:flex;gap:6px;align-items:center;margin-top:6px;font-size:12px"><input type="checkbox" data-v style="width:auto"> ظاهر للعميل (للمرحلة القادمة، لا يظهر للعميل حاليا)</label><div style="display:flex;gap:8px;margin-top:8px"><button type="button" class="btn goldbtn" data-s>حفظ</button><button type="button" class="btn light" data-c>إلغاء</button></div></div>`;
   f.querySelector('[data-d]').value=(x&&x.date)||td;f.querySelector('[data-t]').value=(x&&x.title)||'';f.querySelector('[data-x]').value=(x&&x.details)||'';f.querySelector('[data-v]').checked=!!(x&&x.clientVisible);
   f.querySelector('[data-c]').onclick=()=>{f.innerHTML=''};
   f.querySelector('[data-s]').onclick=async()=>{const date=f.querySelector('[data-d]').value,title=f.querySelector('[data-t]').value.trim(),details=f.querySelector('[data-x]').value.trim(),vis=f.querySelector('[data-v]').checked;if(!title)return alert('اكتب عنوانا قصيرا للبند.');if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return alert('اختر التاريخ.');
    const btn=f.querySelector('[data-s]');btn.disabled=true;const id=x?x.id:('tl-'+Date.now().toString(36)+Math.random().toString(36).slice(2,8));const who=(typeof currentUser!=='undefined'&&currentUser&&(currentUser.full_name||currentUser.name||currentUser.email))||'';
    try{await persist(a=>{const i=a.findIndex(z=>z.id===id);const rec={id,clientKey:keyOf(name),clientName:name,date,title,details,clientVisible:vis,updatedAt:new Date().toISOString(),updatedBy:who};if(i>=0)a[i]={...a[i],...rec};else a.unshift({...rec,createdAt:rec.updatedAt,createdBy:who})});if(!(db.clientTimeline||[]).some(z=>z.id===id))throw new Error('لم يتم حفظ البند في السحابة. لم يُعتمد.');refreshAll()}catch(e){alert('تعذر الحفظ: '+e.message);btn.disabled=false}};
  };
  const draw=()=>{
   const list=main.filter(e=>!filt||e.type===filt);
   const counts={};main.forEach(e=>counts[e.type]=(counts[e.type]||0)+1);
   box.innerHTML=`<style>${CSS}</style>${dup>1?`<div style="background:#ffe9e6;border-radius:8px;padding:6px 10px;margin-bottom:8px;font-size:12px">⚠ يوجد ${dup} موكلين بنفس الاسم تقريبا، فالخط الزمني قد يخلط بينهم. راجعه.</div>`:''}<div style="font-size:12px;color:#667;margin-bottom:8px">مبني على بيانات الجلسات والإعلانات والمهام والتوكيلات والمستندات المسجلة باسم الموكل. للعرض الداخلي فقط، ولا يشمل الأتعاب أو الملاحظات الداخلية.</div>${canEdit()?'<div style="margin-bottom:8px"><button type="button" class="btn goldbtn" data-add>＋ إضافة بند يدوي</button></div><div data-form></div>':''}<div><span class="tlc ${filt?'':'on'}" data-f="">الكل (${main.length})</span>${Object.keys(TYPES).filter(k=>counts[k]).map(k=>`<span class="tlc ${filt===k?'on':''}" data-f="${k}">${TYPES[k][0]} (${counts[k]})</span>`).join('')}</div>${list.length?list.map(row).join(''):'<div style="padding:10px;color:#778">لا توجد أحداث مسجلة لهذا الموكل.</div>'}${rev.length?`<details style="margin-top:10px"><summary style="cursor:pointer;color:#8a6a1f">مطابقات تحتاج مراجعة (${rev.length}): أحداث باسم مشابه وغير مطابق تماما</summary>${rev.map(row).join('')}</details>`:''}`;
   box.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{filt=b.dataset.f;draw()});
   const ab=box.querySelector('[data-add]');if(ab)ab.onclick=()=>openForm(null);
   box.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>openForm((db.clientTimeline||[]).find(x=>x.id===b.dataset.edit)));
   box.querySelectorAll('[data-del]').forEach(b=>b.onclick=async()=>{const id=b.dataset.del;if(!confirm('حذف هذا البند اليدوي؟'))return;b.disabled=true;try{await persist(a=>{const i=a.findIndex(x=>x.id===id);if(i>=0)a.splice(i,1)});refreshAll()}catch(e){alert('تعذر الحذف: '+e.message);b.disabled=false}});
  };
  draw();
 }
 function inject(){
  if(typeof page==='undefined'||page!=='clientProfile')return;
  const app=document.getElementById('app');if(!app||document.getElementById('mkTl'))return;
  const name=typeof selectedClientNameV54==='string'?selectedClientNameV54:'';if(!name)return;
  const tabs=app.querySelector('.mk2-tabs'),head=app.querySelector('.pagehead');
  const sec=document.createElement('details');sec.id='mkTl';sec.className='panel';sec.style.margin='10px 0';
  sec.innerHTML='<summary style="cursor:pointer;font-weight:700;font-size:15px">⏱ الخط الزمني للموكل (كل ما تم في ملفه)</summary><div data-b style="margin-top:8px"></div>';
  let done=false;sec.addEventListener('toggle',()=>{if(sec.open&&!done){done=true;try{fill(sec.querySelector('[data-b]'),name)}catch(e){sec.querySelector('[data-b]').textContent='تعذر بناء الخط الزمني.';console.warn(e)}}});
  (tabs||head).after(sec);
 }
 window.__mkAfterRenderExtras=(window.__mkAfterRenderExtras||[]);window.__mkAfterRenderExtras.push(function(){try{inject()}catch(e){console.warn('mk timeline',e)}});
 try{const ap=document.getElementById('app');if(ap)new MutationObserver(()=>{try{inject()}catch(e){}}).observe(ap,{childList:true})}catch(_){}
 try{const sp=sharedPayload;sharedPayload=function(){const p=sp.apply(this,arguments);p.clientTimeline=Array.isArray(db.clientTimeline)?db.clientTimeline:[];return p}}catch(e){console.warn('mk timeline payload',e)}
 window.mkClientTimeline=build;
 try{inject()}catch(_){}
})();


/* ===== Client timeline: print / PDF with office letterhead (added Nov 27) ===== */
;(function(){
 const X=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const ICON={case:'⚖',session:'📅',ann:'📨',task:'✔',poa:'📜',doc:'📎',manual:'✍'};
 const LBL={case:'قضايا',session:'جلسات',ann:'إعلانات',task:'مهام',poa:'توكيلات',doc:'مستندات',manual:'يدوية'};
 function printTimeline(name,filt){
  if(typeof window.mkClientTimeline!=='function')return alert('الخط الزمني غير متاح.');
  let ev=window.mkClientTimeline(name).filter(e=>e.match!=='review');
  if(filt)ev=ev.filter(e=>e.type===filt);
  if(!ev.length)return alert('لا توجد أحداث للطباعة.');
  const byYear={};ev.forEach(e=>{const y=(e.date||'').slice(0,4)||'بدون تاريخ';(byYear[y]=byYear[y]||[]).push(e)});
  const years=Object.keys(byYear).sort((a,b)=>b.localeCompare(a));
  const row=e=>`<div class="ev"><div class="d">${X(e.dateLabel||e.date||'بدون تاريخ')}</div><div class="i">${ICON[e.type]||''}</div><div class="b"><b>${X(e.title)}</b>${e.detail?`<div class="x">${X(e.detail)}</div>`:''}</div></div>`;
  const body=years.map(y=>`<h3>${X(y)}</h3>${byYear[y].map(row).join('')}`).join('');
  const logo=document.querySelector('img[src*="logo"]');let logoUrl='';try{if(logo)logoUrl=new URL(logo.getAttribute('src'),location.href).href}catch(_){}
  const title='الخط الزمني للموكل: '+name;
  const html=`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${X(title)}</title><style>@page{size:A4;margin:12mm}body{font-family:Tahoma,Arial,sans-serif;color:#17283b;margin:0}.top{display:flex;align-items:center;gap:12px;border-bottom:2px solid #c49a45;padding-bottom:8px;margin-bottom:10px}.top img{height:64px}.top .t{flex:1;text-align:center}.top h2{margin:0;font-size:18px;color:#14283f}.top div{font-size:12px;color:#556}h1{font-size:16px;margin:6px 0 4px;color:#14283f;border-right:4px solid #c49a45;padding-right:8px}.meta{font-size:12px;color:#667;margin-bottom:6px}h3{margin:12px 0 4px;font-size:14px;color:#8a6a1f;border-bottom:1px solid #e6dcc3;padding-bottom:2px;page-break-after:avoid}.ev{display:flex;gap:8px;padding:5px 0;border-bottom:1px solid #eef0f3;page-break-inside:avoid;font-size:12.5px}.d{min-width:84px;color:#556}.i{width:20px;text-align:center}.b{flex:1}.x{font-size:11.5px;color:#556;margin-top:2px;white-space:pre-wrap}.foot{margin-top:14px;font-size:11px;color:#778;border-top:1px solid #e1e5ea;padding-top:6px}</style></head><body><div class="top">${logoUrl?`<img src="${X(logoUrl)}" alt="">`:''}<div class="t"><h2>مكتب هاني شحاتة للمحاماة والاستشارات القانونية</h2><div>خطاب رسمي · طُبع في ${X(new Date().toLocaleDateString('en-GB'))}</div></div></div><h1>${X(title)}</h1><div class="meta">${ev.length} حدث${filt?' · النوع: '+X(LBL[filt]||filt):''}</div>${body}<div class="foot">مستخرج من بيانات المكتب. لا يشمل الأتعاب أو الملاحظات الداخلية.</div></body></html>`;
  const fr=document.createElement('iframe');fr.style.cssText='position:fixed;left:-9999px;width:800px;height:600px';document.body.append(fr);
  const d=fr.contentDocument;d.open();d.write(html);d.close();
  const go=()=>{try{fr.contentWindow.focus();fr.contentWindow.print()}catch(e){alert('تعذر بدء الطباعة')}setTimeout(()=>fr.remove(),60000)};
  const im=d.querySelector('img');if(im&&!im.complete){im.onload=im.onerror=()=>setTimeout(go,150);setTimeout(go,2500)}else setTimeout(go,400);
 }
 window.mkPrintClientTimeline=printTimeline;
 function addBtn(){
  const p=document.getElementById('mkTl');if(!p||p.querySelector('[data-print-tl]'))return;
  const b=p.querySelector('[data-b]');if(!b||!b.firstChild)return;
  const btn=document.createElement('button');btn.type='button';btn.className='btn light';btn.setAttribute('data-print-tl','1');btn.style.margin='0 0 8px';btn.textContent='🖨 طباعة / PDF بالورق الرسمي';
  btn.onclick=()=>{const on=p.querySelector('.tlc.on');const f=on?on.dataset.f:'';const name=typeof selectedClientNameV54==='string'?selectedClientNameV54:'';printTimeline(name,f)};
  b.insertBefore(btn,b.firstChild);
 }
 try{new MutationObserver(()=>{try{addBtn()}catch(e){}}).observe(document.body,{childList:true,subtree:true})}catch(_){}
})();

/* ===== In-app reminder: sessions tomorrow (added Nov 27) ===== */
;(function(){
 const X=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const pad=n=>String(n).padStart(2,'0');
 const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
 const tomorrow=()=>{if(window.__mkTmrDay)return window.__mkTmrDay;const d=new Date();d.setDate(d.getDate()+1);return ymd(d)};
 const user=()=>{try{return currentUser}catch(e){return null}};
 const key=()=>{const u=user();return 'mk_tmr_dismiss_'+tomorrow()+'_'+((u&&(u.id||u.email))||'')};
 function sessions(){
  const day=tomorrow();let list=[];try{list=(db.cases||[]).filter(c=>c&&!c.archived&&String(c.date||'').slice(0,10)===day)}catch(e){}
  return list;
 }
 function render(){
  let b=document.getElementById('mkTmr');
  const u=user();
  if(!u){if(b)b.remove();return}
  let dismissed=false;try{dismissed=!!localStorage.getItem(key())}catch(_){}
  const list=dismissed?[]:sessions();
  if(!list.length){if(b)b.remove();return}
  const sig=tomorrow()+'|'+list.length+'|'+list.map(c=>c.number).join(',');
  if(b&&b.dataset.sig===sig)return;
  if(!b){b=document.createElement('div');b.id='mkTmr';}
  b.dataset.sig=sig;
  b.setAttribute('dir','rtl');
  b.style.cssText='margin:8px 12px;padding:10px 14px;border:1px solid #e3c878;background:#fff8e1;border-radius:12px;font-size:13px;color:#4a3a10';
  const rows=list.slice(0,30).map(c=>`<div style="padding:5px 0;border-top:1px solid #f0e2b4"><b>${X(c.client||'—')}</b> · دعوى ${X(c.number||'—')} · ${X(c.court||'—')}${c.circuit?' · '+X(c.circuit):''}${c.action?'<div style="font-size:12px;color:#6b5a2a">المطلوب: '+X(String(c.action).slice(0,120))+'</div>':''}</div>`).join('');
  b.innerHTML=`<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><b style="flex:1">⏰ تذكير: ${list.length} جلسة غدا (${X(tomorrow())})</b><button type="button" class="btn light" data-open>عرض الجلسات</button><button type="button" class="btn light" data-hide>تم، إخفاء اليوم</button></div><details style="margin-top:4px"><summary style="cursor:pointer;font-size:12px">التفاصيل</summary>${rows}${list.length>30?'<div style="font-size:12px">و'+(list.length-30)+' أخرى في صفحة الجلسات</div>':''}</details>`;
  b.querySelector('[data-hide]').onclick=()=>{try{localStorage.setItem(key(),'1')}catch(_){}b.remove()};
  b.querySelector('[data-open]').onclick=()=>{const nav=document.querySelector('#nav [data-page="cases"]');if(nav)nav.click();setTimeout(()=>{const f=document.querySelector('#v91CaseFilters [data-filter="tomorrow"]');if(f)f.click()},500)};
  if(!b.isConnected){const anchor=document.getElementById('v91SmartBar')||document.querySelector('.top');if(anchor)anchor.insertAdjacentElement('afterend',b);else return}
 }
 let t=null;const q=()=>{if(t)clearTimeout(t);t=setTimeout(()=>{t=null;try{render()}catch(e){console.warn('mk reminder',e)}},400)};
 try{new MutationObserver(q).observe(document.body,{childList:true,subtree:true})}catch(_){}
 setInterval(q,10*60*1000);
 window.mkTomorrowSessions=sessions;
 q();
})();

/* ===== My tasks corner + assignee picker (added Nov 28) ===== */
;(function(){
 const X=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const nk=s=>(x=>x==='هاني'?'hany shehata':x)(String(s==null?'':s).toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/^(ا\.|ا\s)\s*/,'').replace(/\./g,' ').replace(/\s+/g,' ').trim());
 const me=()=>{try{return currentUser}catch(e){return null}};
 const mgr=()=>{try{return canManageOffice()}catch(e){return false}};
 const done=s=>{try{return taskStatusIsCompletedV10(s)}catch(e){return ['تم التنفيذ','منتهي'].includes(s)}};
 let staff=null,pending=null;
 function loadStaff(){
  if(staff&&staff.length)return Promise.resolve(staff);if(!me())return Promise.resolve(null);
  if(!pending)pending=(async()=>{try{const r=await sb.from('profiles').select('id,full_name,role,active');if(!r.error&&Array.isArray(r.data)&&r.data.length)staff=r.data.filter(p=>p.active!==false&&p.full_name)}catch(e){}pending=null;return staff})();
  return pending;
 }
 function isMine(t){
  const u=me();if(!u)return false;
  if(t.assigneeId&&u.id&&t.assigneeId===u.id)return true;
  const a=nk(t.assignee);if(!a)return false;
  if(a==='الاداري')return false;
  return a===nk(u.name);
 }
 const unassigned=t=>{const a=nk(t.assignee);return !a||a==='الاداري'};
 function act(t){try{if(!(db.tasks||[]).includes(t)&&t.source==='الإعلانات'&&Number.isInteger(t.annIndex)&&(db.announcements||[])[t.annIndex]){return mgr()?`<button class="btn goldbtn" onclick="markAnnouncementReceived(${t.annIndex})">تأكيد الاستلام</button>`:(typeof isLimitedStaff==='function'&&isLimitedStaff()?`<button class="btn goldbtn" onclick="requestAnnouncementReceived(${t.annIndex})">طلب اعتماد الاستلام</button>`:'—');}const i=(db.tasks||[]).indexOf(t);if(i>=0){return mgr()?`<button class="btn goldbtn" onclick="completeAdminTaskV745(${i})">تم الانتهاء</button>`:(typeof isLimitedStaff==='function'&&isLimitedStaff()?`<button class="btn goldbtn" onclick="requestTaskCompletionV104(${i})">طلب إنهاء</button>`:'—');}return '—';}catch(e){return '—'}}
function row(t){return `<tr><td>${X(String(t.date||'—').slice(0,10))}</td><td><b>${X(t.task||'—')}</b></td><td>${X((Array.isArray(t.clients)&&t.clients.length?t.clients.join('، '):t.client)||'—')}</td><td>${X(t.court||'—')}</td><td>${X(t.status||'—')}</td><td>${act(t)}</td></tr>`}
 const TH='<thead><tr><th>الاستحقاق</th><th>المهمة</th><th>الموكل</th><th>المحكمة</th><th>الحالة</th><th>الإجراء</th></tr></thead>';
 function panel(){
  let all=[];try{all=tasks()}catch(e){all=(db.tasks||[])}
  const mine=all.filter(t=>!done(t.status)&&isMine(t));
  const un=mgr()?all.filter(t=>!done(t.status)&&unassigned(t)):[];
  const d=document.createElement('details');d.id='mkMine';d.className='panel';d.open=true;d.style.margin='10px 0';
  const late=mine.filter(t=>t.date&&String(t.date).slice(0,10)<(typeof today==='function'?today():'9999')).length;
  d.innerHTML=`<summary style="cursor:pointer;font-weight:700;font-size:15px">📌 مهامي <span style="background:#14283f;color:#fff;border-radius:10px;padding:1px 8px;font-size:12px;margin-inline-start:6px">${mine.length}</span>${late?`<span style="background:#ffe9e6;color:#a33;border-radius:10px;padding:1px 8px;font-size:12px;margin-inline-start:6px">${late} متأخرة</span>`:''}</summary><div style="margin-top:8px;overflow:auto">${mine.length?`<table class="table">${TH}<tbody>${mine.slice().sort((a,b)=>String(a.date||'9999').localeCompare(String(b.date||'9999'))).map(row).join('')}</tbody></table>`:'<div style="padding:8px;color:#778">لا توجد مهام مسندة لك حاليا.</div>'}${mgr()?`<details style="margin-top:10px"><summary style="cursor:pointer;color:#8a6a1f">بدون مسؤول / مهام الإداري (${un.length}) · للإدارة فقط</summary><div style="overflow:auto">${un.length?`<table class="table">${TH}<tbody>${un.slice(0,100).map(row).join('')}</tbody></table>`:'<div style="padding:8px;color:#778">لا يوجد.</div>'}</div></details>`:''}</div>`;
  return d;
 }
 function inject(){
  const u=me();if(!u||typeof page==='undefined'||page!=='tasks')return;
  const ws=document.querySelector('#app .task-workspace');if(!ws)return;
  const sig=(()=>{try{return String(tasks().length)}catch(e){return ''}})();
  const ex=document.getElementById('mkMine');
  if(ex&&ex.dataset.sig===sig&&ws.contains(ex))return;
  if(ex)ex.remove();
  const p=panel();p.dataset.sig=sig;
  const anchor=ws.querySelector('.task-kpis');if(anchor)anchor.before(p);else ws.prepend(p);
 }
 function picker(){
  const f=document.querySelector('#modal.show #form');if(!f)return;
  const inp=f.querySelector('input[name="assignee"]');if(!inp||inp.dataset.mkPick)return;
  if(!staff||!staff.length){if(f.dataset.mkTry)return;f.dataset.mkTry='1';loadStaff().then(()=>{setTimeout(picker,50)});return}
  if(!staff||!staff.length)return;
  inp.dataset.mkPick='1';
  const cur=String(inp.value||'').trim();
  const sel=document.createElement('select');sel.className=inp.className;sel.style.cssText=inp.style.cssText;sel.setAttribute('aria-label','المسؤول');
  const hid=f.querySelector('input[name="assigneeId"]')||document.createElement('input');hid.type='hidden';hid.name='assigneeId';if(!hid.parentNode)inp.after(hid);
  const names=staff.map(p=>p.full_name);
  const match=staff.find(p=>nk(p.full_name)===nk(cur));
  sel.innerHTML='<option value="">— بدون مسؤول —</option>'+staff.map(p=>`<option value="${X(p.id)}">${X(p.full_name)}</option>`).join('')+((cur&&!match)?`<option value="__old">${X(cur)} (اسم قديم)</option>`:'');
  const sync=()=>{
   if(sel.value==='__old'){inp.value=cur;hid.value=''}
   else{const p=staff.find(x=>x.id===sel.value);inp.value=p?p.full_name:'';hid.value=p?p.id:''}
  };
  sel.value=match?match.id:(cur?'__old':'');
  sel.onchange=sync;sync();
  inp.type='hidden';inp.after(sel);
 }
 window.__mkAfterRenderExtras=(window.__mkAfterRenderExtras||[]);window.__mkAfterRenderExtras.push(function(){try{inject()}catch(e){console.warn('mk mine',e)}});
 try{let q=null;new MutationObserver(()=>{if(q)return;q=setTimeout(()=>{q=null;try{inject()}catch(e){window.__mkErr=String(e)}try{picker()}catch(e){window.__mkErr2=String(e)}},120)}).observe(document.body,{childList:true,subtree:true})}catch(_){}
 window.mkMyTasksMatch=isMine;window.mkPickerRun=picker;window.mkStaffGet=()=>staff;
})();

/* ===== Send tasks to staff on WhatsApp (wa.me, manual tap) (added Nov 28) ===== */
;(function(){
 const X=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const nk=s=>(x=>x==='هاني'?'hany shehata':x)(String(s==null?'':s).toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/^(ا\.|ا\s)\s*/,'').replace(/\./g,' ').replace(/\s+/g,' ').trim());
 const mgr=()=>{try{return canManageOffice()}catch(e){return false}};
 const me=()=>{try{return currentUser}catch(e){return null}};
 const done=s=>{try{return taskStatusIsCompletedV10(s)}catch(e){return ['تم التنفيذ','منتهي'].includes(s)}};
 const day=()=>{try{return today()}catch(e){return new Date().toISOString().slice(0,10)}};
 let staff=null,phones={},loadedFor=null,busy=false;
 function normPhone(v){
  let d=String(v||'').replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/[^0-9]/g,'');
  if(!d)return '';
  if(d.startsWith('00'))d=d.slice(2);
  else if(/^01[0-9]{9}$/.test(d))d='20'+d.slice(1);
  return /^[0-9]{10,15}$/.test(d)?'+'+d:'';
 }
 function tasksOf(p){
  let all=[];try{all=tasks()}catch(e){all=db.tasks||[]}
  return all.filter(t=>!done(t.status)&&((t.assigneeId&&t.assigneeId===p.id)||(nk(t.assignee)&&nk(t.assignee)!=='الاداري'&&nk(t.assignee)===nk(p.full_name))))
   .sort((a,b)=>String(a.date||'9999').localeCompare(String(b.date||'9999')));
 }
 function message(p,list){
  const td=day();
  const lines=list.slice(0,25).map((t,i)=>{
   const late=t.date&&String(t.date).slice(0,10)<td;
   const cl=(Array.isArray(t.clients)&&t.clients.length?t.clients.join('، '):t.client)||'';
   return (i+1)+') '+(late?'⚠ متأخرة: ':'')+String(t.task||'').replace(/\s+/g,' ').trim().slice(0,140)+(cl?' | الموكل: '+String(cl).slice(0,60):'')+(t.date?' | الاستحقاق: '+String(t.date).slice(0,10):'');
  });
  return 'أهلا '+p.full_name+'،\nمهامك المفتوحة ('+list.length+') بتاريخ '+td+':\n\n'+lines.join('\n')+(list.length>25?'\n... و'+(list.length-25)+' مهمة أخرى في البرنامج':'')+'\n\nمكتب هاني شحاتة للمحاماة';
 }
 async function load(force){
  if(busy)return;busy=true;
  try{
   const r=await sb.from('profiles').select('id,full_name,role,active');
   if(!r.error&&Array.isArray(r.data))staff=r.data.filter(p=>p.active!==false&&p.full_name&&p.role!=='admin');
   const c=await sb.from('staff_contacts').select('profile_id,phone');
   phones={};if(!c.error&&Array.isArray(c.data))c.data.forEach(x=>phones[x.profile_id]=x.phone);
   window.__mkWaTable=c.error?String(c.error.message||c.error):'ok';
  }catch(e){}
  busy=false;loadedFor=me()&&me().id;draw();
 }
 async function savePhone(p,raw){
  const ph=normPhone(raw);
  if(!raw.trim()){const r=await sb.from('staff_contacts').delete().eq('profile_id',p.id);if(r.error)throw r.error;delete phones[p.id];return}
  if(!ph)throw new Error('رقم غير صحيح. اكتب رقم مصري مثل 01xxxxxxxxx أو بصيغة دولية.');
  const r=await sb.from('staff_contacts').upsert({profile_id:p.id,phone:ph,updated_at:new Date().toISOString()},{onConflict:'profile_id'});
  if(r.error)throw r.error;phones[p.id]=ph;
 }
 function draw(){
  const box=document.getElementById('mkWa');if(!box)return;
  const body=box.querySelector('[data-b]');if(!body)return;
  if(!staff){body.innerHTML='<div style="padding:8px;color:#778">جارٍ التحميل...</div>';return}
  if(window.__mkWaTable&&window.__mkWaTable!=='ok'){body.innerHTML='<div style="padding:8px;color:#a33">جدول أرقام الموظفين غير متاح: '+X(window.__mkWaTable)+'</div>';return}
  body.innerHTML='<div style="font-size:12px;color:#667;margin-bottom:6px">الرقم محفوظ في جدول مقيّد (الإدارة فقط). الزر يفتح واتساب بالرسالة جاهزة وتضغط إرسال بنفسك، ولا يتم إرسال أي شيء تلقائيا.</div><div style="overflow:auto"><table class="table"><thead><tr><th>الموظف</th><th>مهام مفتوحة</th><th>الموبايل</th><th></th></tr></thead><tbody>'+staff.map(p=>{
   const n=tasksOf(p).length;
   return '<tr data-id="'+X(p.id)+'"><td><b>'+X(p.full_name)+'</b></td><td>'+n+'</td><td style="white-space:nowrap"><input dir="ltr" data-ph value="'+X(phones[p.id]||'')+'" placeholder="01xxxxxxxxx" style="width:150px;padding:5px;border:1px solid #cfd6df;border-radius:8px"> <button type="button" class="btn light" data-save>حفظ الرقم</button></td><td><button type="button" class="btn goldbtn" data-send '+((phones[p.id]&&n)?'':'disabled')+'>'+(phones[p.id]?(n?'📲 إرسال المهام واتساب':'لا مهام'):'أضف الرقم أولا')+'</button></td></tr>';
  }).join('')+'</tbody></table></div>';
  body.querySelectorAll('tr[data-id]').forEach(tr=>{
   const p=staff.find(x=>x.id===tr.dataset.id);
   tr.querySelector('[data-save]').onclick=async e=>{const b=e.target;b.disabled=true;try{await savePhone(p,tr.querySelector('[data-ph]').value);draw()}catch(err){alert('تعذر حفظ الرقم: '+(err.message||err));b.disabled=false}};
   tr.querySelector('[data-send]').onclick=()=>{
    const ph=phones[p.id];const list=tasksOf(p);if(!ph||!list.length)return;
    const url='https://wa.me/'+ph.replace(/[^0-9]/g,'')+'?text='+encodeURIComponent(message(p,list));
    window.open(url,'_blank','noopener');
   };
  });
 }
 function inject(){
  const u=me();if(!u||!mgr()||typeof page==='undefined'||page!=='tasks')return;
  const ws=document.querySelector('#app .task-workspace');if(!ws)return;
  let box=document.getElementById('mkWa');
  if(box&&ws.contains(box))return;
  box=document.createElement('details');box.id='mkWa';box.className='panel';box.style.margin='10px 0';
  box.innerHTML='<summary style="cursor:pointer;font-weight:700;font-size:15px">📲 إرسال المهام للموظفين على واتساب</summary><div data-b style="margin-top:8px"></div>';
  box.addEventListener('toggle',()=>{if(box.open){if(!staff||loadedFor!==u.id)load();else draw()}});
  const a=document.getElementById('mkMine')||ws.querySelector('.task-kpis');
  if(a&&ws.contains(a))a.after(box);else ws.prepend(box);
 }
 window.__mkAfterRenderExtras=(window.__mkAfterRenderExtras||[]);window.__mkAfterRenderExtras.push(function(){try{inject()}catch(e){console.warn('mk wa',e)}});
 try{let q=null;new MutationObserver(()=>{if(q)return;q=setTimeout(()=>{q=null;try{inject()}catch(e){}},150)}).observe(document.body,{childList:true,subtree:true})}catch(_){}
 window.mkWaMessage=message;window.mkWaNormPhone=normPhone;
})();

/* ===== Clients screen: keep the search box focused while typing (added Nov 28) ===== */
;(function(){
 if(typeof renderClientsV54!=='function')return;
 const orig=renderClientsV54;
 let last={v:'',s:0,e:0};
 document.addEventListener('input',e=>{const t=e.target;if(t&&t.matches&&t.matches('input.search[type="search"]'))last={v:t.value,s:t.selectionStart,e:t.selectionEnd}},true);
 renderClientsV54=async function(){
  const a=document.activeElement;
  const ph=(a&&a.matches&&a.matches('input.search[type="search"]'))?(a.getAttribute('placeholder')||''):null;
  const r=await orig.apply(this,arguments);
  try{
   if(ph!==null&&page==='clients'){
    const t=[...document.querySelectorAll('input.search[type="search"]')].find(el=>(el.getAttribute('placeholder')||'')===ph);
    if(t&&document.activeElement!==t){
     t.focus({preventScroll:true});
     const n=t.value.length;const same=t.value===last.v;
     try{t.setSelectionRange(same?Math.min(last.s,n):n,same?Math.min(last.e,n):n)}catch(_){}
    }
   }
  }catch(e){}
  return r;
 };
})();

/* ===== Dashboard: prospective clients counter works before the CRM screen is opened (added Nov 29) ===== */
;(function(){
 let cache=null,busy=false,at=0;
 const isMgr=()=>{try{return typeof canManageOffice==='function'&&canManageOffice()}catch(_){return false}};
 function patch(){
  if(cache===null||typeof page==='undefined'||page!=='dashboard')return;
  if(typeof crmState!=='undefined'&&Array.isArray(crmState.rows))return;
  const lab=[...document.querySelectorAll('#app *')].find(e=>e.children.length===0&&e.textContent.trim()==='عميل محتمل');
  if(!lab)return;
  const card=lab.parentElement;if(!card)return;
  const num=[...card.querySelectorAll('*')].find(e=>e.children.length===0&&/^\d+$/.test(e.textContent.trim()));
  if(num&&num.textContent.trim()!==String(cache))num.textContent=String(cache);
 }
 async function load(){
  if(busy||!isMgr()||typeof sb==='undefined')return;
  if(cache!==null&&Date.now()-at<60000)return;
  busy=true;
  try{const r=await sb.from('crm_leads').select('lead_status');if(!r.error&&Array.isArray(r.data)){cache=r.data.filter(x=>!['تم التعاقد','مؤرشف'].includes(x.lead_status)).length;at=Date.now()}}catch(_){}
  busy=false;patch();
 }
 try{window.__mkAfterRenderExtras=(window.__mkAfterRenderExtras||[]);window.__mkAfterRenderExtras.push(function(){try{if(page==='dashboard'&&isMgr()&&typeof crmState==='undefined'){patch();load()}}catch(_){}})}catch(_){}
})();

/* ===== Faster tab switching: long tables (clients, POA register) draw the first rows, rest on demand (added Nov 29) ===== */
;(function(){
 const LIMIT=100,STEP=150;
 function trim(){
  try{
   const tb=document.querySelector('#app table tbody');if(!tb||tb.querySelector('#mkMoreRow'))return;
   let rows=[...tb.children].filter(r=>r.tagName==='TR');
   // Alphabetical over the WHOLE list before paging. Serial numbers are only displayed, never changed.
   if(page==='poa'||page==='clients'){
    const nz=s=>String(s||'').trim().replace(/\s+/g,' ').replace(/[\u064B-\u065F\u0640]/g,'').replace(/[\u0623\u0625\u0622]/g,'\u0627').replace(/\u0649/g,'\u064A').replace(/\u0629/g,'\u0647');
    const col=new Intl.Collator('ar',{sensitivity:'base',numeric:true});
    const ni=page==='poa'?1:0;
    const keyed=rows.map((r,i)=>({r,i,k:nz((r.children[ni]||{}).textContent),s:page==='poa'?(Number((r.children[0]||{}).textContent)||0):0}));
    keyed.sort((x,y)=>col.compare(x.k,y.k)||(x.s-y.s)||(x.i-y.i));
    keyed.forEach((o,j)=>{const dup=o.k&&((keyed[j-1]&&keyed[j-1].k===o.k)||(keyed[j+1]&&keyed[j+1].k===o.k));if(dup){o.r.style.background='#fff7e0';o.r.title='اسم مكرر'}});
    rows=keyed.map(o=>o.r);rows.forEach(r=>tb.append(r));
   }
   if(rows.length<=LIMIT+30)return;
   const rest=rows.slice(LIMIT);rest.forEach(r=>r.remove());
   const cols=(tb.closest('table').querySelector('thead tr')||{children:[1]}).children.length||8;
   const tr=document.createElement('tr');tr.id='mkMoreRow';
   const td=document.createElement('td');td.colSpan=cols;td.style.cssText='text-align:center;padding:14px';
   const b=document.createElement('button');b.type='button';b.className='btn light';
   const label=()=>'عرض المزيد ('+rest.length+' متبقي) — أو استخدم البحث';
   b.textContent=label();
   b.onclick=()=>{const part=rest.splice(0,STEP);part.forEach(r=>tr.before(r));if(rest.length)b.textContent=label();else tr.remove()};
   td.append(b);tr.append(td);tb.append(tr);
  }catch(e){console.warn('mk trim',e)}
 }
 try{window.__mkAfterRenderExtras=(window.__mkAfterRenderExtras||[]);window.__mkAfterRenderExtras.push(function(){if(typeof page!=='undefined'&&page==='poa')trim()})}catch(_){}
 try{if(typeof renderClientsV54==='function'){const o=renderClientsV54;renderClientsV54=async function(){const r=await o.apply(this,arguments);if(page==='clients')trim();return r}}}catch(_){}
 window.mkTrimLongTable=trim;
})();

/* ===== Fixed monthly obligations: instant edits, lighter sync, alphabetical order (added Nov 29) ===== */
;(function(){
 if(typeof activeFixedCommitmentEntries!=='function'||typeof deleteFixedCommitmentV54!=='function')return;
 const col=new Intl.Collator('ar',{sensitivity:'base',numeric:true});
 const nz=v=>String(v||'').trim().replace(/\s+/g,' ').replace(/[\u064B-\u065F\u0640]/g,'').replace(/[\u0623\u0625\u0622]/g,'\u0627').replace(/\u0649/g,'\u064A').replace(/\u0629/g,'\u0647');
 // 1) Alphabetical list. Each entry keeps its original index, so edit/delete/pay still hit the right row.
 const origEntries=activeFixedCommitmentEntries;
 activeFixedCommitmentEntries=function(rows){
  return origEntries(rows).sort((a,b)=>col.compare(nz(a.commitment.title),nz(b.commitment.title))||(Number(a.commitment.amount)||0)-(Number(b.commitment.amount)||0)||(Number(a.commitment.dueDay)||0)-(Number(b.commitment.dueDay)||0)||a.index-b.index);
 };
 // 2) Lighter, ordered save: only the financial record (commitments live there), serialized so rapid actions never conflict.
 let chain=Promise.resolve();
 function fastSave(){
  try{localStorage.setItem(STORAGE_KEY,JSON.stringify(db))}catch(_){}
  render();
  if(!currentUser||!canManageOffice())return chain;
  try{setCloudStatus('جارٍ المزامنة...')}catch(_){}
  chain=chain.then(async()=>{
   try{await persistFinancialStateAtomic(db,'تعذر حفظ الالتزامات');try{setCloudStatus('تم الحفظ والمزامنة')}catch(_){}try{render()}catch(_){}}
   catch(e){try{setCloudStatus('تعذر المزامنة: '+(e.message||e))}catch(_){}console.error(e);alert('تم الحفظ محليًا، لكن تعذرت المزامنة مع الإنترنت: '+(e.message||e))}
  });
  return chain;
 }
 function wrap(name){
  const orig=window[name]||globalThis[name];if(typeof orig!=='function')return;
  const w=function(){
   if(typeof isAdmin!=='function'||!isAdmin())return orig.apply(this,arguments);
   const s=save;save=fastSave;
   try{return orig.apply(this,arguments)}finally{save=s}
  };
  try{globalThis[name]=w}catch(_){}
  try{window[name]=w}catch(_){}
 }
 ['addFixedCommitmentV54','editFixedCommitmentV54','deleteFixedCommitmentV54'].forEach(wrap);
 window.mkFixedCommitmentsFast=true;
})();

/* ===== Smart client search box: expense, expense edit, tasks (added Nov 28) ===== */
;(function(){
 const IDS=['maktabyExpenseClientListV10','mkExpEditClientListV10','maktabyTaskClientListV1091'];
 const SEL=IDS.map(i=>'input[list="'+i+'"]').join(',');
 // Another script (smart auto-fill) can swap the input's list attribute, so also find the client field by name inside its own form.
 function findList(t){const l=t.getAttribute&&t.getAttribute('list');if(l&&IDS.indexOf(l)>=0)return l;
  if(!t||t.tagName!=='INPUT'||!/client/i.test(t.name||''))return '';
  const c=t.closest('form,#modal,[role=dialog]');if(!c)return '';
  for(const id of IDS){if(c.querySelector('datalist[id="'+id+'"]'))return id}return ''}
 // Expense form: the client must be an existing client or "مصروفات عامة" (no free-typed names).
 document.addEventListener('submit',e=>{try{
  if(typeof formType==='undefined'||formType!=='expense')return;
  const f=e.target;if(!f||f.id!=='form')return;
  const inp=f.querySelector('input[name="client"]');if(!inp)return;
  const nzc=s=>String(s||'').replace(/[\u064B-\u065F\u0640]/g,'').replace(/\s+/g,' ').trim().toLocaleLowerCase('ar');
  const v=nzc(inp.value);
  if(v==='مصروفات عامة'||(db.clients||[]).some(c=>nzc(c.name)===v&&v))return;
  e.preventDefault();e.stopImmediatePropagation();
  alert('الاسم غير مسجل في العملاء. اختر اسمًا من القائمة أو اكتب «مصروفات عامة».');inp.focus();
 }catch(err){console.warn('mk expense client check',err)}},true);
 const norm=v=>String(v||'').replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[\u0660-\u0669]/g,d=>String(d.charCodeAt(0)-0x660)).trim().replace(/\s+/g,' ').toLocaleLowerCase('ar').replace(/[\u0623\u0625\u0622]/g,'\u0627').replace(/\u0649/g,'\u064A').replace(/\u0629/g,'\u0647');
 function search(q,items,max){
  const toks=norm(q).split(' ').filter(Boolean);max=max||8;
  if(!toks.length)return items.slice(0,max).map(x=>x.name);
  const out=[];
  for(let i=0;i<items.length;i++){const it=items[i];let ok=true;for(let k=0;k<toks.length;k++){if(it.n.indexOf(toks[k])<0){ok=false;break}}
   if(ok)out.push({name:it.name,s:(it.n.indexOf(toks[0])===0?0:1)*1000+it.n.length})}
  out.sort((a,b)=>a.s-b.s);return out.slice(0,max).map(x=>x.name);
 }
 let box=null,cur=null,hi=-1,skip=0,browse=false,cache=new WeakMap();
 function ensureBox(){if(box)return box;box=document.createElement('div');box.id='mkCsBox';box.setAttribute('role','listbox');box.dir='rtl';
  const s=box.style;s.position='fixed';s.zIndex='2147483600';s.background='#fff';s.color='#172536';s.border='1px solid #cbd5e1';s.borderRadius='10px';s.boxShadow='0 8px 28px #0004';s.maxHeight='320px';s.overflow='auto';s.display='none';s.fontSize='15px';
  box.addEventListener('mousedown',e=>e.preventDefault());document.body.appendChild(box);return box}
 function itemsFor(inp){
  let c=cache.get(inp);if(c)return c;
  const id=inp.dataset.mkCsList||inp.getAttribute('list');inp.dataset.mkCsList=id;
  const dl=document.getElementById(id);const names=dl?[...dl.options].map(o=>o.value):[];
  c=names.filter(Boolean).map(name=>({name,n:norm(name)}));cache.set(inp,c);return c}
 function place(inp){const r=inp.getBoundingClientRect();const b=ensureBox();const vv=window.visualViewport;
  const vh=vv?vv.height:window.innerHeight,vt=vv?vv.offsetTop:0;
  const below=vt+vh-r.bottom-8,above=r.top-vt-8;
  b.style.left=Math.max(4,r.left)+'px';b.style.width=Math.max(220,r.width)+'px';
  // Always fit in the visible area (also with the phone keyboard open): below the field if there is room, otherwise above.
  if(below>=180||below>=above){b.style.maxHeight=Math.max(120,Math.min(320,below))+'px';b.style.top=(r.bottom+2)+'px'}
  else{const h=Math.max(120,Math.min(320,above));b.style.maxHeight=h+'px';b.style.top=Math.max(4,r.top-2-Math.min(h,b.scrollHeight))+'px'}}
 function hide(){if(box)box.style.display='none';hi=-1}
 function pick(name){if(!cur)return;skip=Date.now()+500;cur.value=name;cur.dispatchEvent(new Event('input',{bubbles:true}));cur.dispatchEvent(new Event('change',{bubbles:true}));hide();try{cur.setCustomValidity('')}catch(e){}}
 function paint(){
  if(Date.now()<skip)return;const inp=cur;if(!inp)return;const b=ensureBox();const its=itemsFor(inp),cv=String(inp.value||'').trim();const whole=browse||!cv||its.some(x=>x.name===cv);const res=search(whole?'':inp.value,its,whole?80:12);
  b.textContent='';hi=-1;
  if(!res.length){const d=document.createElement('div');d.textContent='لا يوجد موكل مسجل بهذا الاسم. جرّب جزءًا آخر من الاسم، أو سجّل الموكل أولًا.';const s=d.style;s.padding='10px 12px';s.color='#64748b';s.fontSize='13px';b.appendChild(d)}
  res.forEach((name,i)=>{const d=document.createElement('div');d.setAttribute('role','option');d.textContent=name;d.dataset.i=i;const s=d.style;s.padding='10px 12px';s.cursor='pointer';s.borderBottom='1px solid #eef2f7';
   d.addEventListener('mousedown',e=>{e.preventDefault();pick(name)});d.addEventListener('touchstart',()=>{},{passive:true});
   d.addEventListener('mouseenter',()=>mark(i));b.appendChild(d)});
  if(b.parentNode!==document.body||document.body.lastElementChild!==b){document.body.appendChild(b)}
  b.style.display='block';place(inp)}
 function mark(i){if(!box)return;const k=box.querySelectorAll('[role=option]');k.forEach((e,j)=>{e.style.background=j===i?'#e8f0fe':''});hi=i}
 function setup(inp){
  if(inp.dataset.mkCs)return;inp.dataset.mkCs='1';inp.dataset.mkCsList=findList(inp)||inp.getAttribute('list');inp.removeAttribute('list');inp.setAttribute('autocomplete','off');
 }
 document.addEventListener('focusin',e=>{const t=e.target;if(!(t&&t.tagName==='INPUT'))return;
  if(t.matches&&(t.matches(SEL)||findList(t)))setup(t);
  if(t.dataset&&t.dataset.mkCs){cur=t;browse=true;paint();try{t.select()}catch(_){}}else if(box&&cur!==t)hide()});
 document.addEventListener('input',e=>{const t=e.target;if(t&&t.dataset&&t.dataset.mkCs){cur=t;browse=false;paint()}});
 document.addEventListener('click',e=>{const t=e.target;if(t&&t.dataset&&t.dataset.mkCs){cur=t;if(!box||box.style.display==='none')browse=true;paint()}});
 document.addEventListener('keydown',e=>{const t=e.target;if(!(t&&t.dataset&&t.dataset.mkCs)||!box||box.style.display==='none')return;
  const k=box.querySelectorAll('[role=option]');
  if(e.key==='ArrowDown'){e.preventDefault();if(k.length){mark((hi+1)%k.length);k[hi].scrollIntoView({block:'nearest'})}}
  else if(e.key==='ArrowUp'){e.preventDefault();if(k.length){mark((hi-1+k.length)%k.length);k[hi].scrollIntoView({block:'nearest'})}}
  else if(e.key==='Enter'&&hi>=0&&k[hi]){e.preventDefault();pick(k[hi].textContent)}
  else if(e.key==='Escape'){hide()}
  else if(e.key==='Tab'){hide()}},true);
 document.addEventListener('focusout',e=>{const t=e.target;if(t&&t.dataset&&t.dataset.mkCs)setTimeout(()=>{if(document.activeElement!==t)hide()},120)});
 window.addEventListener('resize',()=>{if(cur&&box&&box.style.display!=='none')place(cur)});try{if(window.visualViewport)window.visualViewport.addEventListener('resize',()=>{if(cur&&box&&box.style.display!=='none')place(cur)})}catch(_){}
 window.addEventListener('scroll',()=>{if(cur&&box&&box.style.display!=='none')place(cur)},true);
 window.mkClientSearch=function(q,names){return search(q,names.map(name=>({name,n:norm(name)})),8)};
 window.mkClientNorm=norm;
})();

/* ===== Appeal deadlines: suggested rules + weekend warning (added Nov 28) ===== */
;(function(){
 const PRE=[
  {id:'ar-preset-appeal-40',type:'استئناف',title:'استئناف حكم مدني/تجاري (مقترحة — تحتاج مراجعة المحامي)',days:40,startEvent:'عادةً من صدور الحكم، ومن الإعلان في الأحوال التي يحددها القانون — يحددها المحامي',source:'م227 فقرة 1 قانون المرافعات 13 لسنة 1968',note:'مقترحة من النظام. راجع بدء الميعاد وأي استثناءات (أحكام غيابية، وقف، انقطاع).'},
  {id:'ar-preset-appeal-15',type:'استئناف',title:'استئناف في المواد المستعجلة (مقترحة — تحتاج مراجعة المحامي)',days:15,startEvent:'عادةً من صدور الحكم — يحددها المحامي',source:'م227 فقرة 2 قانون المرافعات 13 لسنة 1968',note:'مقترحة من النظام. تأكد أن المادة مستعجلة فعلًا.'},
  {id:'ar-preset-cassation-60',type:'نقض',title:'طعن بالنقض (مقترحة — تحتاج مراجعة المحامي)',days:60,startEvent:'من تاريخ الحكم أو انقضاء ميعاد المعارضة/الحكم في المعارضة بحسب الحالة — يحددها المحامي',source:'م34 قانون 57 لسنة 1959 (راجع النص الحاكم للنقض المدني)',note:'مقترحة من النظام. يلزم إيداع الأسباب في نفس الميعاد.'},
  {id:'ar-preset-admin-60',type:'طعن إداري',title:'طعن أمام الإدارية العليا (مقترحة — تحتاج مراجعة المحامي)',days:60,startEvent:'من تاريخ صدور الحكم المطعون فيه',source:'م44 قانون مجلس الدولة 47 لسنة 1972',note:'مقترحة من النظام.'}
 ];
 const RM='mk_appeal_preset_removed';
 const removed=()=>{try{return JSON.parse(localStorage.getItem(RM)||'[]')}catch(e){return []}};
 function ensure(){try{
  if(typeof db==='undefined'||!db)return;
  if(!Array.isArray(db.appealRules))db.appealRules=[];
  const rm=removed();
  PRE.forEach(p=>{if(rm.includes(p.id)||db.appealRules.some(r=>r.id===p.id))return;db.appealRules.push({...p,distanceDays:0,extendHoliday:true,active:true,preset:true,createdAt:'',createdBy:'اقتراح النظام'})});
 }catch(e){}}
 try{const prior=render;render=function(){if(page==='cases')ensure();return prior.apply(this,arguments)}}catch(e){}
 try{const orm=window.removeAppealRuleV10;if(typeof orm==='function')window.removeAppealRuleV10=async function(id){
  const had=(db.appealRules||[]).some(r=>r.id===id);const r=await orm.apply(this,arguments);
  try{if(had&&String(id).indexOf('ar-preset-')===0&&!(db.appealRules||[]).some(x=>x.id===id)){const a=removed();a.push(id);localStorage.setItem(RM,JSON.stringify(a))}}catch(e){}
  return r}}catch(e){}
 try{const oc=window.calculateAppealDeadlineV10;if(typeof oc==='function')window.calculateAppealDeadlineV10=async function(){
  try{
   const rule=(db.appealRules||[]).find(x=>x.id===document.getElementById('v10AppealRule')?.value);
   const st=document.getElementById('v10AppealStart')?.value;
   if(rule&&/^\d{4}-\d{2}-\d{2}$/.test(st||'')){
    const p=st.split('-').map(Number);const dt=new Date(p[0],p[1]-1,p[2]+Number(rule.days||0)+Number(rule.distanceDays||0),12);const wd=dt.getDay();
    if(wd===5||wd===6){const nm=wd===5?'الجمعة':'السبت';
     if(!confirm('تنبيه: آخر يوم محسوب يقع يوم '+nm+'. قد يمتد الميعاد إلى أول يوم عمل بعده (م18 مرافعات)، لكن النظام سيحفظ التاريخ المحسوب الأبكر (الأحوط). لا تعتمد المد إلا بعد تأكيد المحامي. المتابعة؟'))return;}
   }
  }catch(e){}
  return oc.apply(this,arguments)}}catch(e){}
 window.mkAppealEnsurePresets=ensure;
})();

/* ===== WhatsApp session reminders, manual send (added Nov 30) ===== */
;(function(){
 const X=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const nz=s=>String(s||'').toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/\s+/g,' ').trim();
 const pad=n=>String(n).padStart(2,'0');
 const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
 const defDay=()=>{if(window.__mkTmrDay)return window.__mkTmrDay;const d=new Date();d.setDate(d.getDate()+1);return ymd(d)};
 const phone=v=>{
  let d=String(v||'').replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/[^0-9]/g,'');
  if(!d)return '';if(d.startsWith('00'))d=d.slice(2);else if(/^01[0-9]{9}$/.test(d))d='20'+d.slice(1);
  return /^[0-9]{10,15}$/.test(d)?d:'';
 };
 const dayName=s=>{try{const p=s.split('-').map(Number);return new Date(p[0],p[1]-1,p[2],12).toLocaleDateString('ar-EG-u-nu-latn',{weekday:'long'})}catch(e){return ''}};
 function sessionsOn(day){try{return (db.cases||[]).filter(c=>c&&!c.archived&&String(c.date||'').slice(0,10)===day)}catch(e){return []}}
 function clientPhone(name){
  const k=nz(name);if(!k)return '';
  const hits=(db.clients||[]).filter(c=>nz(c.name)===k);
  if(hits.length!==1)return '';          // ambiguous or none: never guess a number
  return phone(hits[0].phone)||phone(hits[0].phone2);
 }
 function clientMsg(c,day){
  return 'السيد/ة '+String(c.client||'').trim()+'،\nنذكّركم بأن جلسة دعواكم'+(c.number?' رقم '+c.number:'')+(c.court?' أمام '+c.court:'')+(c.circuit?' ('+c.circuit+')':'')+' يوم '+dayName(day)+' الموافق '+day+'.\nمكتب هاني شحاتة للمحاماة';
 }
 function digest(list,day){
  const rows=list.slice(0,40).map((c,i)=>(i+1)+') '+String(c.client||'—').trim()+' | '+(c.number?'دعوى '+c.number+' | ':'')+(c.court||'—')+(c.circuit?' | '+c.circuit:'')+(c.action?' | المطلوب: '+String(c.action).replace(/\s+/g,' ').slice(0,100):''));
  return 'جلسات يوم '+dayName(day)+' '+day+' ('+list.length+'):\n\n'+rows.join('\n')+(list.length>40?'\n... و'+(list.length-40)+' أخرى':'');
 }
 const open=url=>window.open(url,'_blank','noopener');
 function panel(){
  let day=defDay();
  let m=document.getElementById('mkRemModal');if(m)m.remove();
  m=document.createElement('div');m.id='mkRemModal';m.setAttribute('dir','rtl');
  m.style.cssText='position:fixed;inset:0;z-index:2147482000;background:#0007;display:flex;align-items:center;justify-content:center;padding:12px';
  const box=document.createElement('div');box.style.cssText='background:#fff;color:#172536;border-radius:14px;max-width:640px;width:100%;max-height:88vh;overflow:auto;padding:14px 16px;box-shadow:0 10px 40px #0006';
  m.appendChild(box);document.body.appendChild(m);
  m.addEventListener('mousedown',e=>{if(e.target===m)m.remove()});
  function draw(){
   const list=sessionsOn(day);
   box.innerHTML='<div style="display:flex;align-items:center;gap:8px;margin-bottom:8px"><b style="flex:1;font-size:16px">📲 تذكيرات الجلسات على واتساب</b><button type="button" class="btn light" data-x>إغلاق</button></div>'+
    '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:8px"><label>التاريخ <input type="date" data-d value="'+X(day)+'" style="padding:5px;border:1px solid #cfd6df;border-radius:8px"></label><span style="color:#667;font-size:12px">'+X(dayName(day))+' · '+list.length+' جلسة</span>'+(list.length?'<button type="button" class="btn goldbtn" data-dg>إرسال ملخص اليوم (لك أو للمحامين)</button>':'')+'</div>'+
    '<div style="font-size:12px;color:#667;margin-bottom:6px">كل زر يفتح واتساب بالرسالة جاهزة وتضغط إرسال بنفسك. لا يُرسل شيء تلقائيا. رسالة الموكل لا تحتوي على أتعاب ولا ملاحظات داخلية.</div>'+
    (list.length?list.map((c,i)=>{const p=clientPhone(c.client);return '<div style="padding:8px 0;border-top:1px solid #e6eaf0;display:flex;gap:8px;align-items:center;flex-wrap:wrap"><div style="flex:1;min-width:200px"><b>'+X(c.client||'—')+'</b><div style="font-size:12px;color:#667">'+X(c.number||'')+' · '+X(c.court||'')+(c.circuit?' · '+X(c.circuit):'')+'</div></div>'+(p?'<button type="button" class="btn light" data-c="'+i+'">إرسال للموكل</button>':'<span style="font-size:12px;color:#a66">لا يوجد رقم مسجل لهذا الموكل (أو الاسم مكرر)</span>')+'</div>'}).join(''):'<div style="padding:12px;color:#778">لا توجد جلسات في هذا اليوم.</div>');
   box.querySelector('[data-x]').onclick=()=>m.remove();
   box.querySelector('[data-d]').onchange=e=>{if(/^\d{4}-\d{2}-\d{2}$/.test(e.target.value)){day=e.target.value;draw()}};
   const dg=box.querySelector('[data-dg]');if(dg)dg.onclick=()=>open('https://wa.me/?text='+encodeURIComponent(digest(list,day)));
   box.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>{const c=list[+b.dataset.c];const p=clientPhone(c.client);if(p)open('https://wa.me/'+p+'?text='+encodeURIComponent(clientMsg(c,day)))});
  }
  draw();
 }
 function inject(){
  const b=document.getElementById('mkTmr');if(!b||b.querySelector('[data-rem]'))return;
  const h=b.firstElementChild;if(!h)return;
  const btn=document.createElement('button');btn.type='button';btn.className='btn goldbtn';btn.dataset.rem='1';btn.textContent='📲 إرسال تذكير واتساب';btn.onclick=panel;
  h.insertBefore(btn,h.children[1]||null);
 }
 try{let q=null;new MutationObserver(()=>{if(q)return;q=setTimeout(()=>{q=null;try{inject()}catch(e){}},200)}).observe(document.body,{childList:true,subtree:true})}catch(_){}
 window.mkRemPanel=panel;window.mkRemClientMsg=clientMsg;window.mkRemDigest=digest;
 try{inject()}catch(e){}
})();

/* ===== Accounts page: tabs instead of a long page, compact summary cards (added Dec 1) ===== */
;(function(){
 if(typeof render!=='function')return;
 const KEY='mk_acc_tab';
 if(!document.getElementById('mkAccCss')){const st=document.createElement('style');st.id='mkAccCss';st.textContent=
  '.mk-acc-stats{grid-template-columns:repeat(auto-fit,minmax(170px,1fr))!important;gap:10px!important}'+
  '.mk-acc-stats .card{padding:12px 14px!important;min-height:0!important;height:auto!important}'+
  '.mk-acc-stats .statnum{font-size:22px!important;margin:4px 0!important}'+
  '.mk-acc-stats .statlabel{font-size:13px!important}'+
  '.mk-acc-stats .sub{font-size:11px!important;margin-top:2px!important}'+
  '#mkAccTabs{display:flex;gap:6px;overflow-x:auto;padding:4px 2px 8px;margin:6px 0 10px;border-bottom:1px solid #e3e8ef;-webkit-overflow-scrolling:touch}'+
  '#mkAccTabs button{flex:0 0 auto;border:1px solid #d8e0e8;background:#fff;color:#172536;border-radius:10px;padding:9px 16px;font-weight:700;cursor:pointer;font-size:14px;white-space:nowrap}'+
  '#mkAccTabs button[aria-selected=true]{background:#c9a24b;border-color:#c9a24b;color:#fff}'+
  '#mkAccTabs .mkb{display:inline-block;min-width:18px;margin-inline-start:6px;padding:0 6px;border-radius:9px;background:#d33;color:#fff;font-size:11px}';
  document.head.appendChild(st)}
 function tabify(){
  const app=document.getElementById('app');if(!app||typeof page==='undefined'||page!=='officeAccounts')return;
  const secs=[...app.querySelectorAll(':scope > section.maktaby-account-accordion')];
  if(!secs.length)return;
  const st=app.querySelector(':scope > .stats');if(st)st.classList.add('mk-acc-stats');
  let bar=document.getElementById('mkAccTabs');if(bar)bar.remove();
  const items=secs.map((s,i)=>{const btn=s.querySelector(':scope > button');const body=s.querySelector(':scope > div');
   const title=((btn&&btn.firstElementChild)?btn.firstElementChild.textContent:'').trim()||('قسم '+(i+1));
   const m=(body&&body.querySelector('h3,h4')?body.querySelector('h3,h4').textContent:'').match(/\((\d+)\)/);
   return {s,btn,body,title,count:m?Number(m[1]):0}});
  let active=null;try{active=sessionStorage.getItem(KEY)}catch(_){}
  if(!items.some(x=>x.title===active))active=(items.find(x=>x.count>0)||items[0]).title;
  bar=document.createElement('div');bar.id='mkAccTabs';bar.setAttribute('role','tablist');bar.dir='rtl';
  const show=title=>{try{sessionStorage.setItem(KEY,title)}catch(_){}
   items.forEach(x=>{const on=x.title===title;x.s.style.display=on?'':'none';if(x.body)x.body.hidden=!on;if(x.btn)x.btn.style.display='none';x.tab.setAttribute('aria-selected',String(on))})};
  items.forEach(x=>{const b=document.createElement('button');b.type='button';b.setAttribute('role','tab');b.innerHTML='';b.append(document.createTextNode(x.title));
   if(x.count>0){const c=document.createElement('span');c.className='mkb';c.textContent=String(x.count);b.append(c)}
   b.onclick=()=>show(x.title);x.tab=b;bar.append(b)});
  secs[0].parentNode.insertBefore(bar,secs[0]);
  show(active);
 }
 window.__mkAfterRenderExtras=(window.__mkAfterRenderExtras||[]);window.__mkAfterRenderExtras.push(function(){try{tabify()}catch(e){console.warn('mk accounts tabs',e)}});
 window.mkAccTabify=tabify;
})();


/* ===== Activity log: paging + filters (added Dec 1) ===== */
;(function(){
 const PAGE=50;
 function css(){if(document.getElementById('mkAuditCss'))return;const s=document.createElement('style');s.id='mkAuditCss';
  s.textContent='#mkAuditBar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 12px}#mkAuditBar input,#mkAuditBar select{padding:9px 10px;border:1px solid #cbd5e1;border-radius:10px;font-family:inherit;font-size:14px;background:#fff;color:#172536;min-width:150px}#mkAuditBar input{flex:1 1 220px}#mkAuditBar .mkAuditCount{color:#64748b;font-size:13px}#mkAuditBar button{padding:9px 16px;border-radius:10px;border:1px solid #cbd5e1;background:#fff;cursor:pointer;font-family:inherit;font-size:14px}#mkAuditBar button.mkAuditMore{background:#0f2743;color:#fff;border-color:#0f2743}';
  document.head.appendChild(s)}
 function build(table){
  const tb=table.querySelector('tbody');if(!tb)return;const rows=[...tb.rows];if(!rows.length)return;
  const wrap=table.parentElement;if(!wrap||!wrap.parentElement)return;
  const cell=(r,i)=>(r.cells[i]?r.cells[i].textContent:'').trim();
  const acts=[...new Set(rows.map(r=>cell(r,2)).filter(Boolean))];
  const secs=[...new Set(rows.map(r=>cell(r,3)).filter(Boolean))];
  const SEC={'clients':'العملاء','cases':'القضايا','tasks':'المهام','expenses':'المصروفات','cloud_expenses':'المصروفات','wallet_transactions':'حركات العهد','transactions':'الحركات المالية','announcements':'الإعلانات','announcement_received':'الإعلانات','powers':'التوكيلات','poa':'التوكيلات','employees':'الموظفون','enumerations':'أرقام الحصر','payroll':'الرواتب','agreements':'الاتفاقات','incomes':'الوارد','fees':'الأتعاب','bonus_request':'البونص','staff':'الموظفون','office':'المكتب'};
  const lab=v=>SEC[v]||v;
  const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const bar=document.createElement('div');bar.id='mkAuditBar';
  bar.innerHTML='<input type="search" id="mkAuditQ" placeholder="ابحث في السجل: اسم، رقم، تفاصيل"><select id="mkAuditAct"><option value="">كل الإجراءات</option>'+acts.map(a=>'<option value="'+esc(a)+'">'+esc(a)+'</option>').join('')+'</select><select id="mkAuditSec"><option value="">كل الأقسام</option>'+secs.map(a=>'<option value="'+esc(a)+'">'+esc(lab(a))+'</option>').join('')+'</select><span class="mkAuditCount" id="mkAuditCount"></span><button type="button" class="mkAuditMore" id="mkAuditMore">عرض المزيد</button>';
  wrap.parentElement.insertBefore(bar,wrap);
  const q=bar.querySelector('#mkAuditQ'),sa=bar.querySelector('#mkAuditAct'),ss=bar.querySelector('#mkAuditSec'),cnt=bar.querySelector('#mkAuditCount'),more=bar.querySelector('#mkAuditMore');
  const st={shown:PAGE};
  function apply(){
   const t=(q.value||'').trim().toLowerCase(),a=sa.value,sec=ss.value;
   let matched=0,shown=0;
   for(const r of rows){
    const ok=(!t||r.textContent.toLowerCase().indexOf(t)>=0)&&(!a||cell(r,2)===a)&&(!sec||cell(r,3)===sec);
    if(!ok){r.style.display='none';continue}
    matched++;
    if(shown<st.shown){r.style.display='';shown++}else r.style.display='none';
   }
   cnt.textContent='عرض '+shown+' من '+matched;
   more.style.display=shown<matched?'':'none';
  }
  bar.addEventListener('input',()=>{st.shown=PAGE;apply()});
  bar.addEventListener('change',()=>{st.shown=PAGE;apply()});
  more.addEventListener('click',()=>{st.shown+=PAGE;apply()});
  apply();
 }
 const SKIP=new Set(['record_id','request_id','id','case_id','employee_id','cloudId','user_id','actor_id','created_at','updated_at','section','action','label','before','after','payload','operation']);
 const LBL={amount:'المبلغ',category:'البند',description:'الوصف',expense_date:'تاريخ المصروف',date:'التاريخ',status:'الحالة',client:'الموكل',client_name:'الموكل',number:'الرقم',receivedBy:'من استلم',receivedDate:'تاريخ الاستلام',employee:'الموظف',employee_name:'الموظف',name:'الاسم',court:'المحكمة',roll:'الرول',decision:'القرار',judgment:'الحكم',session:'الجلسة',title:'العنوان',value:'القيمة',reason:'السبب',note:'ملاحظة',total:'الإجمالي',phone:'الهاتف',type:'النوع',entry_type:'نوع الحركة',created_by:'بواسطة',request_type:'نوع الطلب',review_note:'ملاحظة المراجعة',accused:'المتهم',caseNumber:'رقم الدعوى',enrollmentNumber:'رقم الحصر'};
 const VAL={INSERT:'إضافة',UPDATE:'تعديل',DELETE:'حذف',approved:'معتمد',rejected:'مرفوض',pending:'معلق',credit:'إضافة عهدة',debit:'مصروف'};
 function val(v){
  if(v===null||v===undefined||v==='')return '—';
  if(typeof v==='boolean')return v?'نعم':'لا';
  if(typeof v==='object')return JSON.stringify(v);
  const m=VAL[v];
  return m||String(v);
 }
 function pairs(o,d){
  if(!o||typeof o!=='object')return val(o);
  d=d||0;const out=[];
  for(const k of Object.keys(o)){
   if(SKIP.has(k))continue;
   const v=o[k],L=LBL[k]||k;
   if(v&&typeof v==='object'&&!Array.isArray(v)){if(d<2){const sub=pairs(v,d+1);if(sub)out.push(L+': '+sub)}continue}
   out.push(L+': '+val(v));
  }
  return out.join('، ');
 }
 function diffLines(b,a){
  const keys=[...new Set([...Object.keys(b||{}),...Object.keys(a||{})])].filter(k=>!SKIP.has(k));
  const out=[];
  for(const k of keys){
   if(JSON.stringify((b||{})[k])===JSON.stringify((a||{})[k]))continue;
   out.push((LBL[k]||k)+': '+val((b||{})[k])+' ← '+val((a||{})[k]));
  }
  return out;
 }
 function pretty(t){
  for(const r of t.querySelectorAll('tbody tr')){
   const c=r.cells[r.cells.length-1];if(!c)continue;
   const txt=c.textContent.trim();if(!txt||txt[0]!=='{')continue;
   let d;try{d=JSON.parse(txt)}catch(e){continue}
   let lines=[];
   if(d&&(d.before!==undefined||d.after!==undefined)){
    if(d.before&&d.after)lines=diffLines(d.before,d.after);
    else if(d.after){const p=pairs(d.after);if(p)lines=[p]}
    else {const p=pairs(d.before);if(p)lines=[p]}
    if(!lines.length)lines=['لا تغييرات في الحقول المعروضة'];
   }else{const p=pairs(d);lines=p?[p]:[]}
   if(!lines.length)continue;
   c.textContent='';
   const box=document.createElement('div');
   lines.forEach(L=>{const dv=document.createElement('div');dv.style.cssText='white-space:normal;line-height:1.7';dv.textContent=L;box.appendChild(dv)});
   c.appendChild(box);
  }
 }
 function scan(){
  const c=document.getElementById('auditContent');if(!c)return;
  const t=c.querySelector('table');if(!t||t.dataset.mkPaged==='1')return;
  t.dataset.mkPaged='1';css();pretty(t);build(t);
 }
 let tm=null;const kick=()=>{clearTimeout(tm);tm=setTimeout(scan,120)};
 try{new MutationObserver(kick).observe(document.body,{childList:true,subtree:true})}catch(e){}
 kick();
})();

/* ===== Archive page: tabs + row paging (added Dec 1) ===== */
;(function(){
 const PAGE=50;
 function css(){if(document.getElementById('mkArcCss'))return;const s=document.createElement('style');s.id='mkArcCss';
  s.textContent='#mkArcTabs{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 14px}#mkArcTabs [role=tab]{display:inline-flex;align-items:center;gap:6px;padding:9px 14px;border:1px solid #cbd5e1;border-radius:999px;background:#fff;color:#172536;font-family:inherit;font-size:14px;cursor:pointer}#mkArcTabs [role=tab][aria-selected="true"]{background:#c9a227;border-color:#c9a227;color:#fff}#mkArcTabs .mkb{background:#0f2743;color:#fff;border-radius:999px;padding:1px 8px;font-size:12px}#mkArcTabs [role=tab][aria-selected="true"] .mkb{background:#fff;color:#8a6d12}.mkArcMore{display:flex;align-items:center;gap:10px;margin:10px 0 2px}.mkArcMore span{color:#64748b;font-size:13px}.mkArcMore button{padding:9px 16px;border-radius:10px;border:1px solid #0f2743;background:#0f2743;color:#fff;cursor:pointer;font-family:inherit;font-size:14px}';
  document.head.appendChild(s)}
 function pag(table){
  if(!table||table.dataset.mkP==='1')return;const rows=[...table.querySelectorAll('tbody tr')];if(!rows.length)return;
  table.dataset.mkP='1';const wrap=table.parentElement;if(!wrap||!wrap.parentElement)return;
  let shown=PAGE;
  const foot=document.createElement('div');foot.className='mkArcMore';
  const cnt=document.createElement('span'),btn=document.createElement('button');btn.type='button';btn.textContent='عرض المزيد';
  foot.appendChild(cnt);foot.appendChild(btn);
  const apply=()=>{let v=0;rows.forEach((r,i)=>{const on=i<shown;r.style.display=on?'':'none';if(on)v++});cnt.textContent='عرض '+v+' من '+rows.length;btn.style.display=v<rows.length?'':'none'};
  btn.addEventListener('click',()=>{shown+=PAGE;apply()});
  wrap.parentElement.insertBefore(foot,wrap.nextSibling);apply();
 }
 function pagAll(){document.querySelectorAll('#app section.panel table').forEach(pag)}
 function build(){
  const app=document.getElementById('app');if(!app)return;
  if(!document.getElementById('archiveSearchInput'))return;
  if(document.getElementById('mkArcTabs')){pagAll();return}
  const secs=[...app.querySelectorAll('section.panel')].filter(s=>s.querySelector('table'));
  if(!secs.length)return;
  css();
  const items=secs.map(s=>{const h=s.querySelector('h3');const t=(h?h.textContent:'').trim().replace(/\s*—\s*الأرشيف\s*$/,'');const n=s.querySelectorAll('tbody tr').length;return {s,t,n}}).filter(x=>x.t);
  if(!items.length)return;
  const bar=document.createElement('div');bar.id='mkArcTabs';bar.setAttribute('role','tablist');
  let active=sessionStorage.getItem('mk_arc_tab')||'';
  if(!items.some(x=>x.t===active))active=(items.find(x=>x.n>0)||items[0]).t;
  const show=t=>{items.forEach(x=>{x.s.style.display=x.t===t?'':'none'});[...bar.querySelectorAll('[role=tab]')].forEach(b=>b.setAttribute('aria-selected',String(b.dataset.t===t)));try{sessionStorage.setItem('mk_arc_tab',t)}catch(_){}};
  items.forEach(x=>{const b=document.createElement('button');b.type='button';b.setAttribute('role','tab');b.dataset.t=x.t;b.appendChild(document.createTextNode(x.t));
   if(x.n>0){const c=document.createElement('span');c.className='mkb';c.textContent=String(x.n);b.appendChild(c)}
   b.addEventListener('click',()=>show(x.t));bar.appendChild(b)});
  secs[0].parentNode.insertBefore(bar,secs[0]);
  show(active);pagAll();
 }
 let tm=null;const kick=()=>{clearTimeout(tm);tm=setTimeout(build,120)};
 try{new MutationObserver(kick).observe(document.body,{childList:true,subtree:true})}catch(e){}
 kick();
})();

/* ===== Appeal deadline at case end: archive-row button, editable form, daily reminder until filing is recorded (added Dec 1) ===== */
;(function(){
 const X=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const pad=n=>String(n).padStart(2,'0');
 const fmtD=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
 const todayS=()=>fmtD(new Date());
 const parseD=s=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s||''));if(!m)return null;const d=new Date(+m[1],+m[2]-1,+m[3],12);return d.getFullYear()===+m[1]&&d.getMonth()===+m[2]-1&&d.getDate()===+m[3]?d:null;};
 const addDaysS=(s,n)=>{const d=parseD(s);if(!d)return null;d.setDate(d.getDate()+n);return fmtD(d)};
 const left=x=>{const d=parseD(x&&x.dueDate);if(!d)return 99999;const t=new Date();t.setHours(12,0,0,0);return Math.round((d-t)/86400000)};
 const lead=x=>{const n=Number(x&&x.remindBeforeDays);return n>0?n:10};
 function calcs(){try{return (typeof db!=='undefined'&&db&&Array.isArray(db.appealCalculations))?db.appealCalculations:[]}catch(e){return []}}
 function archCase(i){try{return (db.caseArchive||[])[i]||null}catch(e){return null}}
 function forCase(c){if(!c)return [];const id=String(c.caseId||c.id||'');return calcs().filter(x=>(id&&String(x.caseId||'')===id)||(String(x.client||'').trim()===String(c.client||'').trim()&&String(x.caseNumber||'').trim()===String(c.number||'').trim()))}
 function suggestDays(type){const t=calcs().find(x=>x.appealType===type&&Number(x.baseDays)>0);return t?Number(t.baseDays):''}
 function suggestLead(){const t=calcs().find(x=>Number(x.remindBeforeDays)>0);return t?Number(t.remindBeforeDays):10}
 async function persist(){try{if(typeof save==='function')await save();else localStorage.setItem(STORAGE_KEY,JSON.stringify(db));}catch(e){console.warn('mk appeal save',e)}}
 function statusLine(x){if(x.filed)return 'تم رفع الطعن'+(x.filedDate?' في '+x.filedDate:'');const l=left(x);if(l===99999)return x.status||'';if(l<0)return 'متأخر '+Math.abs(l)+' يوم عن آخر يوم تقديري';if(l===0)return 'آخر يوم تقديري هو اليوم';return 'متبقٍ '+l+' يوم';}
 function calcRow(x){
  return '<div style="padding:8px 0;border-top:1px solid #e6eaf0;display:flex;gap:8px;align-items:center;flex-wrap:wrap"><div style="flex:1;min-width:210px"><b>'+X(x.appealType||'طعن')+'</b> — آخر يوم تقديري: <b>'+X(x.dueDate||'—')+'</b><div style="font-size:12px;color:#667">بدء الميعاد: '+X(x.startEvent||'—')+' ('+X(x.startDate||'—')+') · '+Number(x.baseDays||0)+' يوم · التنبيه قبله بـ '+lead(x)+' يوم</div><div style="font-size:12px;color:'+(x.filed?'#27632a':'#a66')+'">'+X(statusLine(x))+'</div></div>'+(x.filed?'':'<button type="button" class="btn light" data-file="'+X(x.id)+'">✔ تسجيل رفع الطعن</button>')+'</div>';
 }
 async function markFiled(id){
  const x=calcs().find(y=>y.id===id);if(!x)return;
  const d=prompt('تاريخ رفع الطعن فعليًا (YYYY-MM-DD):',todayS());if(d===null)return;
  if(!parseD(d))return alert('صيغة التاريخ غير صحيحة.');
  x.filed=true;x.filedDate=d;x.status='تم رفع الطعن في '+d;x.filedBy=(typeof currentUser!=='undefined'&&currentUser&&currentUser.name)||'';
  try{const cs=[...(db.cases||[]),...(db.caseArchive||[])];const cid=String(x.caseId||'');const c=cs.find(y=>(cid&&String(y.caseId||y.id||'')===cid)||(String(y.client||'').trim()===String(x.client||'').trim()&&String(y.number||'').trim()===String(x.caseNumber||'').trim()));if(c&&Array.isArray(c.appealDeadlines)){const r=c.appealDeadlines.find(y=>y.id===x.id);if(r){r.filed=true;r.filedDate=d;r.status=x.status;}}}catch(e){}
  await persist();
  (window.__mkaRfs||[]).forEach(f=>{try{f()}catch(e){}});
 }
 function openModal(archiveIdx){
  const c=archCase(archiveIdx);if(!c)return alert('لم يتم العثور على القضية في الأرشيف.');
  let m=document.getElementById('mkAppealCaseModal');if(m)m.remove();
  m=document.createElement('div');m.id='mkAppealCaseModal';m.setAttribute('dir','rtl');
  m.style.cssText='position:fixed;inset:0;z-index:2147482000;background:#0007;display:flex;align-items:center;justify-content:center;padding:12px';
  const box=document.createElement('div');box.style.cssText='background:#fff;color:#172536;border-radius:14px;max-width:560px;width:100%;max-height:88vh;overflow:auto;padding:14px 16px;box-shadow:0 10px 40px #0006';
  m.appendChild(box);document.body.appendChild(m);
  m.addEventListener('mousedown',e=>{if(e.target===m)m.remove()});
  function due(){const st=box.querySelector('[data-f=start]').value,n=Number(box.querySelector('[data-f=days]').value);return (parseD(st)&&Number.isInteger(n)&&n>0)?addDaysS(st,n):''}
  function paintDue(){const d=due();box.querySelector('[data-due]').textContent=d?('آخر يوم تقديري للطعن: '+d+' (يوم الواقعة لا يدخل في المدة)'):'أدخل تاريخ البدء وعدد الأيام ليظهر آخر يوم تقديري'}
  function draw(){
   const mine=forCase(c);
   box.innerHTML='<div style="display:flex;align-items:center;gap:8px;margin-bottom:8px"><b style="flex:1;font-size:16px">⚖️ حساب مواعيد الطعن</b><button type="button" class="btn light" data-x>إغلاق</button></div>'+
   '<div style="font-size:13px;color:#445;margin-bottom:8px">القضية: <b>'+X(c.client||'—')+'</b>'+(c.number?' — دعوى رقم '+X(c.number):'')+(c.court?' — '+X(c.court):'')+(c.judgmentSessionDate?'<br>جلسة الحكم: '+X(c.judgmentSessionDate):'')+'</div>'+
   '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">'+
   '<label style="font-size:13px">نوع الطعن<select data-f=type style="width:100%;padding:7px;border:1px solid #cfd6df;border-radius:8px"><option value="">اختر</option><option>استئناف</option><option>نقض</option></select></label>'+
   '<label style="font-size:13px">واقعة بدء الميعاد<select data-f=event style="width:100%;padding:7px;border:1px solid #cfd6df;border-radius:8px"><option>من تاريخ صدور الحكم</option><option>من تاريخ إعلان الحكم</option><option>واقعة أخرى يحددها المحامي</option></select></label>'+
   '<label style="font-size:13px">تاريخ بدء الميعاد<input type="date" data-f=start value="'+X(c.judgmentSessionDate||'')+'" style="width:100%;padding:7px;border:1px solid #cfd6df;border-radius:8px"></label>'+
   '<label style="font-size:13px">عدد أيام الميعاد<input type="number" min="1" max="1000" data-f=days placeholder="يكتبه المحامي" style="width:100%;padding:7px;border:1px solid #cfd6df;border-radius:8px"></label>'+
   '<label style="font-size:13px">التنبيه قبل الميعاد بـ (أيام)<input type="number" min="1" max="60" data-f=lead value="'+suggestLead()+'" style="width:100%;padding:7px;border:1px solid #cfd6df;border-radius:8px"></label>'+
   '</div>'+
   '<div data-due class="notice" style="margin-top:8px"></div>'+
   '<div class="actions" style="margin-top:10px"><button type="button" class="btn goldbtn" data-save>احسب واحفظ على ملف القضية</button></div>'+
   '<div style="font-size:12px;color:#667;margin-top:8px">لا يفترض النظام مدة قانونية من تلقاء نفسه؛ عدد الأيام وواقعة البدء يحددهما المحامي في هذا النموذج ويمكن تعديلهما كل مرة. بعد الحفظ يبدأ تنبيه يومي قبل الميعاد بالمدة المحددة ويستمر حتى تسجيل رفع الطعن.</div>'+
   '<h3 style="margin:14px 0 4px;font-size:14px">المواعيد المحفوظة لهذه القضية</h3><div data-list>'+(mine.length?mine.map(calcRow).join(''):'<div style="padding:8px;color:#778;font-size:13px">لا توجد مواعيد طعن محفوظة لهذه القضية بعد.</div>')+'</div>';
   box.querySelector('[data-x]').onclick=()=>m.remove();
   box.querySelectorAll('[data-f]').forEach(el=>el.addEventListener('input',paintDue));
   box.querySelector('[data-f=type]').addEventListener('change',()=>{const s=suggestDays(box.querySelector('[data-f=type]').value);if(s!==''&&!box.querySelector('[data-f=days]').value)box.querySelector('[data-f=days]').value=s;paintDue()});
   box.querySelector('[data-save]').onclick=async()=>{
    const type=box.querySelector('[data-f=type]').value;
    const event=box.querySelector('[data-f=event]').value;
    const start=box.querySelector('[data-f=start]').value;
    const days=Number(box.querySelector('[data-f=days]').value);
    const ld=Number(box.querySelector('[data-f=lead]').value)||10;
    if(!type)return alert('اختر نوع الطعن (استئناف / نقض).');
    if(!parseD(start))return alert('أدخل تاريخ بدء الميعاد الصحيح.');
    if(!Number.isInteger(days)||days<1||days>1000)return alert('أدخل عدد أيام الميعاد (رقم صحيح من 1 إلى 1000).');
    const dueDate=addDaysS(start,days);
    const item={id:'ac-'+Date.now(),client:c.client||'',caseNumber:c.number||'',court:c.court||'',caseId:String(c.caseId||c.id||''),judgmentDate:c.judgmentSessionDate||'',judgmentText:c.judgmentText||'',appealType:type,startEvent:event,startDate:start,baseDays:days,distanceDays:0,remindBeforeDays:ld,dueDate,filed:false,filedDate:'',calculatedAt:new Date().toISOString(),calculatedBy:(typeof currentUser!=='undefined'&&currentUser&&currentUser.name)||'',status:'تقديري — ينتظر مراجعة واعتماد المحامي'};
    try{if(!Array.isArray(db.appealCalculations))db.appealCalculations=[];db.appealCalculations.unshift(item);c.appealDeadlines=Array.isArray(c.appealDeadlines)?c.appealDeadlines:[];c.appealDeadlines.unshift({...item});}catch(e){}
    await persist();
    alert('تم حفظ الميعاد على ملف القضية.\nآخر يوم تقديري للطعن: '+dueDate+'\nيبدأ التنبيه اليومي قبل الميعاد بـ '+ld+' يوم ويستمر حتى تسجيل رفع الطعن.');
    draw();
   };
   box.querySelectorAll('[data-file]').forEach(b=>b.onclick=()=>markFiled(b.dataset.file));
   const rf=()=>{if(document.body.contains(m))draw()};
   if(!window.__mkaRfs)window.__mkaRfs=[];window.__mkaRfs.push(rf);
   paintDue();
  }
  draw();
 }
 /* daily reminder: starts <lead> days before the deadline (default 10), repeats every day until the filing is recorded */
 const DAYKEY='mk_appeal_remind_v1';
 function dueList(){return calcs().filter(x=>!x.filed&&parseD(x.dueDate)&&left(x)<=lead(x))}
 function remindCheck(force){
  const list=dueList();if(!list.length)return;
  const t=todayS();let seen={};try{seen=JSON.parse(localStorage.getItem(DAYKEY)||'{}')}catch(e){}
  const fresh=list.filter(x=>seen[x.id]!==t);
  if(!force&&!fresh.length)return;
  const show=force?list:fresh;
  show.forEach(x=>seen[x.id]=t);try{localStorage.setItem(DAYKEY,JSON.stringify(seen))}catch(e){}
  let m=document.getElementById('mkAppealRemindModal');if(m)m.remove();
  m=document.createElement('div');m.id='mkAppealRemindModal';m.setAttribute('dir','rtl');
  m.style.cssText='position:fixed;inset:0;z-index:2147482001;background:#0007;display:flex;align-items:center;justify-content:center;padding:12px';
  const box=document.createElement('div');box.style.cssText='background:#fff;color:#172536;border-radius:14px;max-width:560px;width:100%;max-height:85vh;overflow:auto;padding:14px 16px;box-shadow:0 10px 40px #0006';
  m.appendChild(box);document.body.appendChild(m);
  m.addEventListener('mousedown',e=>{if(e.target===m)m.remove()});
  box.innerHTML='<div style="display:flex;align-items:center;gap:8px;margin-bottom:8px"><b style="flex:1;font-size:16px">⏳ تنبيه مواعيد الطعن</b><button type="button" class="btn light" data-x>إغلاق تنبيه اليوم</button></div>'+
   '<div style="font-size:12px;color:#667;margin-bottom:6px">يظهر هذا التنبيه يوميًا حتى يتم تسجيل رفع الطعن لكل ميعاد.</div>'+
   show.map(x=>'<div style="padding:8px 0;border-top:1px solid #e6eaf0;display:flex;gap:8px;align-items:center;flex-wrap:wrap"><div style="flex:1;min-width:210px"><b>'+X(x.client||'—')+'</b> — دعوى '+X(x.caseNumber||'—')+' — '+X(x.appealType||'طعن')+'<div style="font-size:12px;color:#a66">آخر يوم تقديري: <b>'+X(x.dueDate)+'</b> · '+X(statusLine(x))+'</div></div><button type="button" class="btn goldbtn" data-file="'+X(x.id)+'">✔ تسجيل رفع الطعن</button></div>').join('');
  box.querySelector('[data-x]').onclick=()=>m.remove();
  box.querySelectorAll('[data-file]').forEach(b=>b.onclick=async()=>{await markFiled(b.dataset.file);if(document.body.contains(m))m.remove()});
 }
 /* inject a "مواعيد الطعن" button into each finished-case row on the archive page */
 function injectButtons(){
  try{
   if(typeof page==='undefined'||page!=='archive')return;
   const hs=[...document.querySelectorAll('#app h3')].find(h=>h.textContent.indexOf('القضايا والجلسات المنتهية')>=0);
   if(!hs)return;const sec=hs.closest('section');if(!sec)return;
   sec.querySelectorAll('tbody tr').forEach(tr=>{
    if(tr.dataset.mkaBtn)return;tr.dataset.mkaBtn='1';
    const tl=tr.querySelector('button[onclick*="openCaseTimeline109"]');if(!tl)return;
    const mm=/openCaseTimeline109\((\d+)/.exec(tl.getAttribute('onclick')||'');if(!mm)return;
    const b=document.createElement('button');b.type='button';b.className='btn goldbtn';b.textContent='⚖️ مواعيد الطعن';
    b.addEventListener('click',()=>openModal(+mm[1]));
    tl.parentNode.insertBefore(b,tl);
   });
  }catch(e){}
 }
 try{window.__mkAfterRenderExtras=(window.__mkAfterRenderExtras||[]);window.__mkAfterRenderExtras.push(function(){try{injectButtons()}catch(e){}try{remindCheck(false)}catch(e){}})}catch(e){}
 /* offer the calculation right after a case is ended */
 try{const oa=window.archiveCase;if(typeof oa==='function'&&!oa.__mka){const w=function(){const before=(db.caseArchive||[]).length;const r=oa.apply(this,arguments);try{if((db.caseArchive||[]).length>before){const idx=db.caseArchive.length-1;setTimeout(()=>{try{if(confirm('هل تريد حساب مواعيد الطعن (استئناف / نقض) لهذه القضية الآن؟'))openModal(idx)}catch(e){}},60)}}catch(e){}return r};w.__mka=1;window.archiveCase=w}}catch(e){}
 window.mkAppealCaseModal=openModal;window.mkAppealRemindCheck=remindCheck;window.mkAppealMarkFiled=markFiled;
 try{setTimeout(()=>remindCheck(false),4000)}catch(e){}
})();


/* ===== Stability: clear banner + retry on cloud-load failure; pause cloud sync until a load succeeds (added Dec 1) ===== */
;(function(){
 const LIMIT=3;
 function banner(){
  let b=document.getElementById('mkCloudFailBar');
  if(!b){
   b=document.createElement('div');b.id='mkCloudFailBar';b.setAttribute('dir','rtl');
   b.style.cssText='position:fixed;left:12px;right:12px;bottom:12px;z-index:2147481900;background:#7a1f1f;color:#fff;border-radius:12px;padding:10px 14px;display:none;align-items:center;gap:10px;box-shadow:0 8px 30px #0006;font-size:14px';
   b.innerHTML='<span style="flex:1" data-msg></span><button type="button" data-retry style="background:#fff;color:#7a1f1f;border:0;border-radius:8px;padding:7px 14px;font-weight:700;cursor:pointer">إعادة المحاولة</button><button type="button" data-hide style="background:transparent;color:#fff;border:1px solid #fff5;border-radius:8px;padding:7px 10px;cursor:pointer">إخفاء</button>';
   document.body.appendChild(b);
   b.querySelector('[data-retry]').addEventListener('click',async()=>{
    const btn=b.querySelector('[data-retry]');btn.disabled=true;btn.textContent='جارٍ التحميل...';
    try{await window.loadCloudState();}catch(e){}
    btn.disabled=false;btn.textContent='إعادة المحاولة';
    if(window.__mkCloudLoadFailed){try{alert('ما زال التحميل يفشل: '+(window.__mkCloudLoadError||''));}catch(_){}}
   });
   b.querySelector('[data-hide]').addEventListener('click',()=>{b.style.display='none'});
  }
  return b;
 }
 function showFail(msg){const b=banner();b.querySelector('[data-msg]').textContent='تعذر تحميل بيانات السحابة'+(msg?': '+msg:'')+' — المعروض آخر بيانات محفوظة على هذا الجهاز، والمزامنة متوقفة حتى ينجح التحميل.';b.style.display='flex';}
 function hideFail(){const b=document.getElementById('mkCloudFailBar');if(b)b.style.display='none';}
 function reset(){window.__mkCloudFailCount=0;window.__mkCloudLoadFailed=false;window.__mkCloudLoadError='';hideFail();}
 try{
  const orig=window.loadCloudState;
  if(typeof orig==='function'&&!orig.__mkStab){
   const w=async function(){
    try{const r=await orig.apply(this,arguments);reset();return r;}
    catch(e){
     const n=(window.__mkCloudFailCount||0)+1;window.__mkCloudFailCount=n;
     window.__mkCloudLoadError=(e&&e.message)||String(e);
     if(n>=LIMIT){window.__mkCloudLoadFailed=true;try{showFail(window.__mkCloudLoadError)}catch(_){ }}
     throw e;
    }
   };
   w.__mkStab=1;window.loadCloudState=w;
  }
 }catch(e){}
 /* Pause the cloud write only after repeated load failures: local edits keep
    working and save locally, but the cloud sync stops with a clear reason
    instead of risking a stale snapshot overwriting newer cloud data. */
 try{
  const osc=window.saveCloudState;
  if(typeof osc==='function'&&!osc.__mkStab){
   const w=async function(){
    if(window.__mkCloudLoadFailed)throw new Error('المزامنة متوقفة لأن آخر تحميل من السحابة فشل. اضغط «إعادة المحاولة» في الشريط الأحمر ثم احفظ من جديد.');
    return osc.apply(this,arguments);
   };
   w.__mkStab=1;window.saveCloudState=w;
  }
 }catch(e){}
 window.mkCloudFailShow=showFail;window.mkCloudFailHide=hideFail;window.mkCloudFailReset=reset;
})();

/* ===== Archive row dual-write (phase 1 of on-demand loading): every successful shared save also keeps a live copy of the archive sections in a separate state row id='archive'. No behavior change; prepares on-demand loading (added Dec 1) ===== */
;(function(){
 const KEYS=['caseArchive','taskArchive','announcementArchive','clientArchive','poaArchive'];
 async function dualWrite(){
  try{
   if(window.__mkArchiveRowDenied)return;
   if(typeof sb==='undefined'||typeof canManageOffice!=='function'||!canManageOffice())return;
   if(typeof db==='undefined'||!db)return;
   const data={};KEYS.forEach(k=>{data[k]=Array.isArray(db[k])?db[k]:[]});
   const now=new Date().toISOString();
   const r=await sb.from('office_shared_state').upsert({id:'archive',data,updated_at:now},{onConflict:'id'});
   if(r&&r.error){const m=String(r.error.message||r.error);window.__mkArchiveRowError=m;window.__mkArchiveRowOk=false;
    if(/row-level security|permission denied|JWT|403|401/i.test(m))window.__mkArchiveRowDenied=1;return}
   window.__mkArchiveRowError='';window.__mkArchiveRowOk=true;
  }catch(e){window.__mkArchiveRowError=(e&&e.message)||String(e);window.__mkArchiveRowOk=false}
 }
 try{
  const oc=window.callAtomicStateSave;
  if(typeof oc==='function'&&!oc.__mkDual){
   const w=async function(){const r=await oc.apply(this,arguments);try{
    // Skip the archive copy when the save wrote nothing (a no-change delta returns an empty result)
    // and when the archive row was already refused by the database this session.
    const wrote=!!(r&&typeof r==='object'&&('office_shared_state_updated_at' in r||'employee_shared_state_updated_at' in r));
    if(arguments[0]&&arguments[0].shared&&wrote)setTimeout(()=>{try{dualWrite()}catch(e){}},1500)}catch(e){}return r};
   w.__mkDual=1;window.callAtomicStateSave=w;
  }
 }catch(e){}
 window.mkArchiveDualWrite=dualWrite;
})();

/* ===== Stability guard: keep the load-failure and sync-pause wrappers installed (added Dec 1) ===== */
;(function(){
 function install(){
  try{
   const l=window.loadCloudState;
   if(typeof l==='function'&&!l.__mkStab){
    const w=async function(){
     try{const r=await l.apply(this,arguments);window.__mkCloudFailCount=0;window.__mkCloudLoadFailed=false;window.__mkCloudLoadError='';try{window.mkCloudFailHide&&window.mkCloudFailHide()}catch(_){}return r;}
     catch(e){
      const n=(window.__mkCloudFailCount||0)+1;window.__mkCloudFailCount=n;window.__mkCloudLoadError=(e&&e.message)||String(e);
      if(n>=3){window.__mkCloudLoadFailed=true;try{window.mkCloudFailShow&&window.mkCloudFailShow(window.__mkCloudLoadError)}catch(_){}}
      throw e;
     }
    };
    w.__mkStab=1;window.loadCloudState=w;
   }
  }catch(e){}
  try{
   const s=window.saveCloudState;
   if(typeof s==='function'&&!s.__mkStab){
    const w=async function(){
     if(window.__mkCloudLoadFailed)throw new Error('المزامنة متوقفة لأن آخر تحميل من السحابة فشل. اضغط «إعادة المحاولة» في الشريط الأحمر ثم احفظ من جديد.');
     return s.apply(this,arguments);
    };
    w.__mkStab=1;window.saveCloudState=w;
   }
  }catch(e){}
 }
 install();
 try{setInterval(install,2000)}catch(e){}
})();

/* ===== Stability: warn before closing the tab while a cloud save is running or pending (added Dec 1) ===== */
;(function(){
 let inflight=0;
 function wrap(){
  try{
   const s=window.saveCloudState;
   if(typeof s==='function'&&!s.__mkInflight){
    const w=async function(){inflight++;try{return await s.apply(this,arguments);}finally{inflight=Math.max(0,inflight-1);}};
    w.__mkInflight=1;
    for(const k of Object.keys(s)){try{w[k]=s[k];}catch(e){}}
    window.saveCloudState=w;
   }
  }catch(e){}
 }
 wrap();
 try{setInterval(wrap,2000);}catch(e){}
 window.addEventListener('beforeunload',function(e){
  if(inflight>0||window.__maktabyStateSyncPending===true){
   e.preventDefault();e.returnValue='';return '';
  }
 });
 window.mkUnloadGuardState=function(){return {inflight:inflight,pending:window.__maktabyStateSyncPending===true};};
})();


/* ===== Speed: show the saved local copy at once after login, refresh from the cloud in the background (added Dec 1, v2 with server access check) ===== */
;(function(){
 const KEY='mk_cache_owner';
 let firstDone=false;
 function owner(){try{return currentUser?String(currentUser.id)+'|'+String(currentUser.role):'';}catch(e){return '';}}
 function showShield(){
  if(document.getElementById('mkInstantShield'))return;
  const d=document.createElement('div');d.id='mkInstantShield';d.setAttribute('dir','rtl');
  d.style.cssText='position:fixed;inset:0;z-index:2147480000;background:transparent;cursor:progress';
  const t=document.createElement('div');
  t.style.cssText='position:fixed;top:0;left:0;right:0;z-index:2147480001;background:#123b63;color:#fff;text-align:center;font-size:13px;padding:5px 10px';
  t.id='mkInstantBar';t.textContent='جارٍ تحديث البيانات من السحابة… المعروض آخر نسخة محفوظة على هذا الجهاز';
  document.body.appendChild(d);document.body.appendChild(t);
 }
 function hideShield(){['mkInstantShield','mkInstantBar'].forEach(id=>{const e=document.getElementById(id);if(e)e.remove();});}
 function clearMarker(){try{localStorage.removeItem(KEY);}catch(e){}}
 /* The cached copy is drawn only after the server has just confirmed this session can read the shared state row. */
 async function serverAllows(){
  try{
   const table=currentUser.role==='employee'?'employee_shared_state':'office_shared_state';
   const probe=sb.from(table).select('updated_at').eq('id','main').maybeSingle();
   const timeout=new Promise((_,rej)=>setTimeout(()=>rej(new Error('probe timeout')),5000));
   const r=await Promise.race([probe,timeout]);
   return !!(r&&!r.error&&r.data&&r.data.updated_at);
  }catch(e){return false;}
 }
 function install(){
  try{
   const f=window.loadCloudState;
   if(typeof f==='function'&&!f.__mkInstant){
    const w=async function(){
     const first=!firstDone;firstDone=true;
     let shown=false;
     if(first){
      try{
       const me=owner();
       if(me&&localStorage.getItem(KEY)===me&&typeof window.render==='function'&&await serverAllows()&&owner()===me){
        showShield();shown=true;window.render();
       }
      }catch(e){hideShield();shown=false;}
     }
     try{
      const r=await f.apply(this,arguments);
      try{const me=owner();if(me)localStorage.setItem(KEY,me);}catch(e){}
      return r;
     }catch(e){
      clearMarker();
      if(shown){try{const a=document.getElementById('app');if(a)a.innerHTML='';}catch(_){}}
      throw e;
     }finally{
      if(shown)hideShield();
     }
    };
    for(const k of Object.keys(f)){try{w[k]=f[k];}catch(e){}}
    w.__mkInstant=1;window.loadCloudState=w;
   }
  }catch(e){}
 }
 install();
 try{setInterval(install,2000);}catch(e){}
 try{if(window.sb&&sb.auth&&sb.auth.onAuthStateChange)sb.auth.onAuthStateChange(function(ev){if(ev==='SIGNED_OUT'){clearMarker();hideShield();}});}catch(e){}
 window.mkInstantOpenState=function(){return {owner:owner(),cached:(function(){try{return localStorage.getItem(KEY)}catch(e){return null}})(),shield:!!document.getElementById('mkInstantShield')};};
 window.__mkInstantTestReset=function(){firstDone=false;};
})();

/* ===== Admin-only: export a full local backup file now (added Dec 1) ===== */
;(function(){
 function isAdm(){try{return typeof currentUser!=='undefined'&&currentUser&&currentUser.role==='admin';}catch(e){return false;}}
 function stamp(){const d=new Date(),p=n=>String(n).padStart(2,'0');return d.getFullYear()+p(d.getMonth()+1)+p(d.getDate())+'-'+p(d.getHours())+p(d.getMinutes());}
 function doExport(){
  if(!isAdm()){alert('تصدير النسخة الاحتياطية متاح للمدير فقط.');return;}
  try{
   const payload={app:'maktaby',exportedAt:new Date().toISOString(),by:(currentUser&&currentUser.name)||'',data:db};
   const blob=new Blob([JSON.stringify(payload)],{type:'application/json'});
   const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='maktaby-backup-'+stamp()+'.json';
   document.body.appendChild(a);a.click();
   setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1500);
   alert('تم تنزيل النسخة الاحتياطية على جهازك. احفظها في مكان آمن — تحتوي بيانات الموكلين والمالية.');
  }catch(e){alert('تعذر إنشاء النسخة الاحتياطية: '+(e.message||e));}
 }
 function mount(){
  const nav=document.getElementById('nav');if(!nav)return;
  let b=nav.querySelector('[data-mkbackup]');
  if(isAdm()){
   if(!b){b=document.createElement('button');b.type='button';b.dataset.mkbackup='1';b.textContent='نسخة احتياطية الآن';b.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();doExport();});nav.appendChild(b);}
  }else if(b){b.remove();}
 }
 try{mount();setInterval(mount,2000);}catch(e){}
 window.mkExportBackup=doExport;
})();

/* ===== Fix: keep the accounts tabs after custody actions that redraw the page directly (added Dec 2) ===== */
;(function(){
 try{
  if(typeof renderOfficeAccountsV54==='function'&&!renderOfficeAccountsV54.__mkTabs){
   const prior=renderOfficeAccountsV54;
   const w=function(){try{const a=document.getElementById('app');if(a&&a.dataset)delete a.dataset.accountsGrouped}catch(e){}const r=prior.apply(this,arguments);try{if(typeof window.mkAccTabify==='function')window.mkAccTabify()}catch(e){console.warn('mk accounts tabs',e)}return r};
   w.__mkTabs=1;
   renderOfficeAccountsV54=w;
  }
 }catch(e){console.warn('mk accounts tabs wrap',e)}
})();

/* ===== Salaries: totals row "إجمالي المستحق" under the salaries table (added Dec 2) ===== */
;(function(){
 function num(t){const s=String(t||'').replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[^0-9.\-]/g,'');const n=parseFloat(s);return isFinite(n)?n:0}
 function fmt(n,money){return money?(Math.round(n*100)/100).toLocaleString('en-EG',{minimumFractionDigits:2,maximumFractionDigits:2})+' ج.م':String(Math.round(n*100)/100)}
 function addTotals(){
  try{
   if(typeof page==='undefined'||page!=='payroll')return;
   const app=document.getElementById('app');if(!app)return;
   const panel=[...app.querySelectorAll('section')].find(s=>{const h=s.querySelector('h3');return h&&/الرواتب وصافي المستحقات/.test(h.textContent||'')});
   if(!panel)return;
   const t=panel.querySelector('table');if(!t||t.querySelector('tfoot'))return;
   const heads=[...t.querySelectorAll('thead th')].map(x=>x.textContent.trim());
   const rows=[...t.querySelectorAll('tbody tr')];
   if(!heads.length||!rows.length||!heads.includes('صافي المستحق'))return;
   const money=['الراتب الأساسي','البونص المالي','الخصومات','صافي المستحق'],plain=['أيام البونص المعتمدة'];
   const tr=document.createElement('tr');tr.className='mk-total-row';tr.style.cssText='font-weight:800;background:#f4f1e6';
   heads.forEach((h,i)=>{const td=document.createElement('td');
    if(i===0)td.textContent='إجمالي المستحق';
    else if(money.includes(h)||plain.includes(h)){let s=0;rows.forEach(r=>{const c=r.children[i];if(c)s+=num(c.textContent)});td.textContent=fmt(s,money.includes(h))}
    tr.appendChild(td)});
   const f=document.createElement('tfoot');f.appendChild(tr);t.appendChild(f);
  }catch(e){console.warn('mk salaries total',e)}
 }
 window.__mkAfterRenderExtras=(window.__mkAfterRenderExtras||[]);window.__mkAfterRenderExtras.push(function(){addTotals()});
 window.mkSalaryTotals=addTotals;
})();

/* ===== Instant feedback: redraw the screen at once when a save starts, then confirm or restore when it ends (added Dec 2) ===== */
;(function(){
 const stats={early:0,afterFail:0};
 function typing(){try{const el=document.activeElement;return !!(el&&el.matches&&el.matches('#app .session-view input, #app .session-view textarea, #app .session-view select, #app input:focus, #app textarea:focus'));}catch(e){return false}}
 function redraw(kind){
  try{
   if(typeof render!=='function'||typeof currentUser==='undefined'||!currentUser)return;
   if(document.hidden||document.querySelector('#modal.show')||window.__maktabySessionWriteInProgress||typing())return;
   stats[kind]++;render();
  }catch(e){console.warn('mk instant redraw',e)}
 }
 function wrap(name){
  const f=window[name];
  if(typeof f!=='function'||f.__mkInstant2)return;
  const w=async function(){
   setTimeout(()=>redraw('early'),0);
   try{return await f.apply(this,arguments);}
   catch(e){setTimeout(()=>redraw('afterFail'),0);throw e;}
  };
  w.__mkInstant2=1;
  for(const k of Object.keys(f)){try{w[k]=f[k]}catch(e){}}
  window[name]=w;
 }
 try{wrap('saveCloudState');wrap('saveOperationalStateV10');}catch(e){console.warn('mk instant wrap',e)}
 window.mkInstantUiStats=function(){return {early:stats.early,afterFail:stats.afterFail}};
})();

/* ===== Client activity feed: one chronological list of sessions, tasks, announcements, expenses, documents (added Dec 2) ===== */
;(function(){
 const PAGE=25;
 function el(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e}
 function same(a,b){return String(a||'').trim().replace(/\s+/g,' ')===String(b||'').trim().replace(/\s+/g,' ')&&String(a||'').trim()!==''}
 function money(n){return (Number(n)||0).toLocaleString('en-US',{maximumFractionDigits:2})+' ج'}
 function collect(name){
  const ev=[];const d=db||{};
  (d.cases||[]).forEach(c=>{if(same(c.client,name)||(Array.isArray(c.clients)&&c.clients.some(x=>same(x,name))))ev.push({date:String(c.date||'').slice(0,10),icon:'⚖',type:'جلسة',text:['قضية '+(c.number||''),c.court,c.action].filter(Boolean).join(' · '),detail:c.result||''})});
  (d.tasks||[]).forEach(t=>{if(same(t.client,name))ev.push({date:String(t.date||'').slice(0,10),icon:'▤',type:'مهمة',text:[t.task,t.assignee].filter(Boolean).join(' · '),detail:t.status||''})});
  (d.announcements||[]).forEach(a=>{if(same(a.client,name))ev.push({date:String(a.deliveryDate||a.receivedDate||a.session||'').slice(0,10),icon:'⚑',type:'إعلان',text:[a.kind,a.number].filter(Boolean).join(' · '),detail:a.status||''})});
  (d.cloudExpenses||[]).forEach(x=>{if(same(x.client,name))ev.push({date:String(x.date||'').slice(0,10),icon:'＋',type:'مصروف',text:[x.title,x.category].filter(Boolean).join(' · '),detail:canManageOffice()?money(x.amount):''})});
  (d.clientDocuments||[]).forEach(x=>{if(same(x.client_name,name))ev.push({date:String(x.created_at||'').slice(0,10),icon:'📎',type:'مستند',text:x.file_name||'',detail:x.category||''})});
  if(isAdmin())(d.transactions||[]).forEach(x=>{if(x&&!x.voidedAt&&x.kind==='وارد'&&same(x.client,name))ev.push({date:String(x.date||'').slice(0,10),icon:'ج',type:'وارد',text:x.enrollmentNumber?('رقم حصر '+x.enrollmentNumber):'دفعة',detail:money(x.amount)})});
  ev.sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  return ev;
 }
 function build(){
  try{
   if(typeof page==='undefined'||page!=='clientProfile'||typeof currentUser==='undefined'||!currentUser)return;
   const app=document.getElementById('app');if(!app)return;
   const name=typeof selectedClientNameV54!=='undefined'?selectedClientNameV54:'';if(!name)return;
   const old=document.getElementById('mkFeed');if(old)old.remove();
   const ev=collect(name);
   const box=el('details','panel');box.id='mkFeed';box.style.marginTop='14px';box.open=ev.length>0&&ev.length<=PAGE;
   const sum=el('summary',null,'سجل نشاط الموكل ('+ev.length+')');sum.style.cssText='cursor:pointer;font-weight:800';box.appendChild(sum);
   const list=el('div');list.style.marginTop='10px';box.appendChild(list);
   let shown=0;
   const more=el('button','btn light','عرض المزيد');more.type='button';more.style.marginTop='10px';
   function paint(){
    ev.slice(shown,shown+PAGE).forEach(e=>{
     const row=el('div');row.style.cssText='display:flex;gap:10px;align-items:flex-start;padding:8px 0;border-bottom:1px solid #e3e8ef';
     row.appendChild(el('span',null,e.icon)).style.cssText='min-width:22px;text-align:center';
     const mid=el('div');mid.style.flex='1';
     const t=el('div',null,e.type+': '+(e.text||'—'));t.style.fontWeight='700';mid.appendChild(t);
     if(e.detail){const s=el('div',null,e.detail);s.style.cssText='color:#5b6b7c;font-size:13px';mid.appendChild(s)}
     row.appendChild(mid);const dt=el('span',null,e.date||'—');dt.style.cssText='color:#5b6b7c;font-size:13px;white-space:nowrap';row.appendChild(dt);
     list.appendChild(row)});
    shown=Math.min(ev.length,shown+PAGE);more.style.display=shown<ev.length?'':'none';
   }
   more.onclick=paint;
   if(!ev.length)list.appendChild(el('div',null,'لا توجد أنشطة مسجلة لهذا الموكل بعد.'));else paint();
   box.appendChild(more);app.appendChild(box);
  }catch(e){console.warn('mk feed',e)}
 }
 window.__mkAfterRenderExtras=(window.__mkAfterRenderExtras||[]);window.__mkAfterRenderExtras.push(function(){build()});
 try{const a=document.getElementById('app');if(a){let q=null;new MutationObserver(()=>{if(q)return;q=setTimeout(()=>{q=null;try{if(page==='clientProfile'&&!document.getElementById('mkFeed'))build()}catch(e){}},150)}).observe(a,{childList:true})}}catch(e){}
 window.mkClientFeed=build;window.mkClientFeedCollect=collect;
})();

/* ===== Pipeline board: kanban view of the existing CRM leads by status (added Dec 2). Uses the existing crm_leads table and statuses; no new storage. ===== */
;(function(){
 const STAGES=['جديد','تم التواصل','متابعة','تم تحديد مقابلة','تم التعاقد','مرفوض'];
 const PAGEKEY='crmBoard';
 let rows=[],loading=false,loadErr='';
 function el(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e}
 async function load(){
  if(loading)return;loading=true;loadErr='';
  try{
   const r=await sb.from('crm_leads').select('id,client_name,phone,legal_type,lead_status,next_followup,assigned_to,created_at').order('created_at',{ascending:false});
   if(r.error)throw r.error;rows=r.data||[];
  }catch(e){loadErr=e.message||'تعذر التحميل'}
  finally{loading=false}
  if(page===PAGEKEY)draw();
 }
 async function move(id,to){
  const row=rows.find(x=>x.id===id);if(!row||row.lead_status===to)return;
  if(!canManageOffice()){alert('تعديل العملاء المحتملين متاح للمدير ومديرة المكتب فقط.');return}
  const from=row.lead_status;row.lead_status=to;draw();
  try{
   const r=await sb.from('crm_leads').update({lead_status:to,updated_at:new Date().toISOString()}).eq('id',id);
   if(r&&r.error)throw r.error;
  }catch(e){row.lead_status=from;draw();alert('تعذر نقل العميل: '+(e.message||'خطأ في الحفظ')+'\nتمت إعادة البطاقة لمكانها.')}
 }
 function draw(){
  if(page!==PAGEKEY)return;
  const app=document.getElementById('app');if(!app)return;
  if(!canManageOffice()){app.textContent='لوحة المراحل متاحة للمدير ومديرة المكتب فقط.';return}
  app.textContent='';
  const head=el('div','pagehead');const h=el('div');h.appendChild(el('h1',null,'لوحة مراحل العملاء'));h.appendChild(el('div','sub','اسحب البطاقة إلى المرحلة التالية أو اخترها من القائمة. نفس بيانات وحالات العملاء المحتملين في CRM.'));head.appendChild(h);
  const act=el('div','actions');const rf=el('button','btn light','تحديث');rf.type='button';rf.onclick=load;act.appendChild(rf);head.appendChild(act);app.appendChild(head);
  if(loadErr){const n=el('div','notice','تعذر تحميل العملاء المحتملين: '+loadErr);n.setAttribute('role','alert');app.appendChild(n)}
  if(loading&&!rows.length){app.appendChild(el('div','notice','جارٍ التحميل…'));return}
  const t=new Date().toISOString().slice(0,10);
  const wrap=el('div');wrap.style.cssText='display:flex;gap:12px;overflow-x:auto;align-items:flex-start;padding-bottom:12px';wrap.dir='rtl';
  STAGES.forEach(s=>{
   const items=rows.filter(x=>x.lead_status===s);
   const col=el('div');col.style.cssText='flex:0 0 250px;background:#f4f6fa;border:1px solid #e3e8ef;border-radius:12px;padding:10px;min-height:120px';
   col.dataset.stage=s;
   const ch=el('div',null,s+' ('+items.length+')');ch.style.cssText='font-weight:800;margin-bottom:8px';col.appendChild(ch);
   col.addEventListener('dragover',e=>{e.preventDefault();col.style.background='#eaf0f8'});
   col.addEventListener('dragleave',()=>{col.style.background='#f4f6fa'});
   col.addEventListener('drop',e=>{e.preventDefault();col.style.background='#f4f6fa';const id=e.dataTransfer.getData('text/plain');if(id)move(id,s)});
   items.forEach(x=>{
    const c=el('div');c.draggable=true;c.dataset.id=x.id;c.style.cssText='background:#fff;border:1px solid #d8e0e8;border-radius:10px;padding:9px;margin-bottom:8px;cursor:grab';
    c.addEventListener('dragstart',e=>{e.dataTransfer.setData('text/plain',x.id);e.dataTransfer.effectAllowed='move'});
    const n=el('div',null,x.client_name||'—');n.style.fontWeight='700';c.appendChild(n);
    const sub=[x.legal_type,x.phone].filter(Boolean).join(' · ');if(sub){const d=el('div',null,sub);d.style.cssText='font-size:13px;color:#5b6b7c';c.appendChild(d)}
    if(x.next_followup){const late=x.next_followup<=t&&!['تم التعاقد','مرفوض'].includes(s);const f=el('div',null,'متابعة: '+x.next_followup);f.style.cssText='font-size:13px;color:'+(late?'#c0392b':'#5b6b7c')+(late?';font-weight:700':'');c.appendChild(f)}
    const sel=el('select');sel.setAttribute('aria-label','نقل إلى مرحلة');sel.style.cssText='margin-top:6px;width:100%';
    STAGES.forEach(o=>{const op=el('option',null,o);op.value=o;if(o===s)op.selected=true;sel.appendChild(op)});
    sel.onchange=()=>move(x.id,sel.value);c.appendChild(sel);
    col.appendChild(c)});
   wrap.appendChild(col)});
  app.appendChild(wrap);
 }
 function ensureNav(){
  const nav=document.getElementById('nav')||document.querySelector('.nav');if(!nav)return;
  let b=nav.querySelector('[data-page="'+PAGEKEY+'"]');
  if(!canManageOffice()){if(b)b.style.display='none';return}
  if(!b){b=document.createElement('button');b.type='button';b.dataset.page=PAGEKEY;b.textContent='لوحة مراحل العملاء';
   b.onclick=()=>{if(!currentUser)return;page=PAGEKEY;render();};
   const crm=nav.querySelector('[data-page="crm"]');if(crm&&crm.nextSibling)nav.insertBefore(b,crm.nextSibling);else nav.appendChild(b)}
  b.style.display='';
 }
 const prior=render;
 render=function(){
  try{ensureNav()}catch(e){}
  if(typeof page!=='undefined'&&page===PAGEKEY&&typeof currentUser!=='undefined'&&currentUser){
   const t=document.getElementById('topTitle');if(t)t.textContent='لوحة مراحل العملاء';
   document.querySelectorAll('.nav button').forEach(x=>x.classList.toggle('active',x.dataset.page===PAGEKEY));
   draw();if(!rows.length&&!loading)load();else if(rows.length&&!loading&&!window.__mkBoardFresh){window.__mkBoardFresh=1;load();setTimeout(()=>{window.__mkBoardFresh=0},20000)}
   return;
  }
  return prior.apply(this,arguments);
 };
 window.mkBoard={draw,load,move,rows:()=>rows,stages:STAGES};
})();

/* ===== Sync speed: the 15-second fallback poll first checks tiny version stamps and skips the full reload when nothing changed (added Dec 2) ===== */
;(function(){
 const stats={skipped:0,full:0,probeErr:0};
 async function probe(){
  const tabs=currentUser&&currentUser.role==='employee'?['employee_shared_state']:['office_shared_state','employee_shared_state'].concat(currentUser&&currentUser.role==='admin'?['office_financial_state']:[]);
  const run=Promise.all(tabs.map(t=>sb.from(t).select('updated_at').eq('id','main').maybeSingle().then(r=>({t,r}))));
  const to=new Promise((_,rej)=>setTimeout(()=>rej(new Error('probe timeout')),4000));
  const res=await Promise.race([run,to]);
  for(const x of res){if(!x.r||x.r.error||!x.r.data||!x.r.data.updated_at)return false;if(x.r.data.updated_at!==cloudStateVersions[x.t])return false;}
  return true;
 }
 function gate(fn){
  let ticks=0;
  return async function(){
   ticks++;
   try{
    if(!currentUser||document.hidden||window.__maktabyCloudRefreshPending||ticks%4===0||!navigator.onLine){stats.full++;return fn.apply(this,arguments);}
    const same=await probe();
    if(same){stats.skipped++;return;}
   }catch(e){stats.probeErr++;}
   stats.full++;return fn.apply(this,arguments);
  };
 }
 try{
  const si=window.setInterval;
  if(!si.__mkSyncGate){
   const w=function(fn,ms){
    let f=fn;
    try{if(ms===15000&&typeof fn==='function'&&String(fn).indexOf('15-second-fallback')>=0)f=gate(fn);}catch(e){}
    const rest=Array.prototype.slice.call(arguments,2);
    return si.apply(this,[f,ms].concat(rest));
   };
   w.__mkSyncGate=1;window.setInterval=w;
  }
 }catch(e){console.warn('mk sync gate',e)}
 window.mkSyncGate=gate;window.mkSyncGateStats=function(){return {skipped:stats.skipped,full:stats.full,probeErr:stats.probeErr}};
})();

/* ===== Salaries: cancel / undo for deductions and bonuses, kept with a visible mark (added Dec 2) ===== */
;(function(){
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function find(kind,id){return kind==='ded'?(db.payrollEntries||[]).find(x=>String(x.id)===String(id)):(db.approvalRequests||[]).find(x=>String(x.id)===String(id)&&x.request_type==='bonus_request')}
 function meta(kind,x){return kind==='ded'?x:(x.payload||{})}
 async function act(kind,id,undo){
  try{
   if(!isAdmin())return alert('إلغاء الخصم أو البونص متاح للمدير الرئيسي فقط.');
   if(window.__mkPayCancelBusy)return;
   const x=find(kind,id);if(!x)return alert('السجل غير موجود. حدّث الصفحة وحاول مرة أخرى.');
   const m=meta(kind,x);
   if(undo&&!m.cancelledAt)return;if(!undo&&m.cancelledAt)return;
   const what=kind==='ded'?'الخصم':'البونص';
   let reason='';
   if(!undo){reason=prompt('سبب إلغاء '+what+' (إجباري). سيبقى السجل ظاهرًا مع علامة "ملغي" ولا يُحذف:','');if(reason===null)return;if(!reason.trim())return alert('سبب الإلغاء مطلوب.');}
   else if(!confirm('التراجع عن إلغاء '+what+' وإعادته للحساب؟'))return;
   window.__mkPayCancelBusy=true;
   const now=new Date().toISOString(),by=currentUser.name;
   const log=(Array.isArray(m.cancelLog)?m.cancelLog.slice():[]);log.push({action:undo?'restore':'cancel',at:now,by,reason:reason.trim()});
   const apply=o=>{if(undo){delete o.cancelledAt;delete o.cancelledBy;delete o.cancelReason}else{o.cancelledAt=now;o.cancelledBy=by;o.cancelReason=reason.trim()}o.cancelLog=log;return o};
   if(kind==='ded'){
    const snap=JSON.parse(JSON.stringify(x));
    apply(x);
    try{await persistPayrollV951();render();alert(undo?'تمت إعادة الخصم للحساب.':'تم إلغاء الخصم وبقي ظاهرًا بعلامة "ملغي". الصافي أُعيد حسابه.');}
    catch(e){Object.keys(x).forEach(k=>delete x[k]);Object.assign(x,snap);render();alert('تعذر الحفظ ولم يتغير شيء: '+(e.message||e));}
   }else{
    const np=apply({...(x.payload||{})});
    const {data,error}=await sb.from('approval_requests').update({payload:np}).eq('id',x.id).eq('status','approved').select('id');
    if(error||!data?.length){alert('تعذر الحفظ ولم يتغير شيء: '+(error?.message||'السجل لم يعد معتمدًا'));}
    else{await loadCloudState();render();alert(undo?'تمت إعادة البونص للحساب.':'تم إلغاء البونص وبقي ظاهرًا بعلامة "ملغي". الصافي أُعيد حسابه.');}
   }
  }catch(e){alert('تعذر التنفيذ: '+(e.message||e))}
  finally{window.__mkPayCancelBusy=false}
 }
 window.mkPayCancel=(k,i)=>act(k,i,false);window.mkPayRestore=(k,i)=>act(k,i,true);
 function decorate(){
  try{
   if(typeof page==='undefined'||page!=='payroll'||!isAdmin())return;
   const app=document.getElementById('app');if(!app)return;
   const panel=[...app.querySelectorAll('section')].find(s=>{const h=s.querySelector('h3');return h&&/تفاصيل حركات الشهر/.test(h.textContent||'')});
   const t=panel&&panel.querySelector('table');if(!t||t.dataset.mkCancel)return;t.dataset.mkCancel='1';
   const hr=t.querySelector('thead tr');if(hr){const th=document.createElement('th');th.textContent='إلغاء / تراجع';hr.appendChild(th)}
   t.querySelectorAll('tbody tr').forEach(tr=>{
    const kind=tr.dataset.payKind,id=tr.dataset.payId;const td=document.createElement('td');
    if(!kind||!id){tr.appendChild(td);return}
    const x=find(kind,id),m=x?meta(kind,x):{};
    if(m.cancelledAt){
     tr.style.cssText='background:#fdf0f0;color:#8a2b2b';[...tr.children].forEach(c=>c.style.textDecoration='line-through');
     td.innerHTML='<b>ملغي</b><div style="font-size:11px">'+esc(String(m.cancelledAt).slice(0,10))+' — '+esc(m.cancelledBy||'')+'<br>'+esc(m.cancelReason||'')+'</div><button type="button" class="btn light" onclick="mkPayRestore(\''+esc(kind)+'\',\''+esc(id)+'\')">تراجع عن الإلغاء</button>';
    }else td.innerHTML='<button type="button" class="btn danger" onclick="mkPayCancel(\''+esc(kind)+'\',\''+esc(id)+'\')">إلغاء</button>';
    tr.appendChild(td);
   });
  }catch(e){console.warn('mk pay cancel',e)}
 }
 window.__mkAfterRenderExtras=(window.__mkAfterRenderExtras||[]);window.__mkAfterRenderExtras.push(function(){decorate()});
})();

/* ===== Task follow-up board: who finished / who is late, overdue alert, monthly report, tick in "مهامي" (added Dec 3) ===== */
;(function(){
 const X=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const nk=s=>String(s==null?'':s).toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/\./g,' ').replace(/\s+/g,' ').trim();
 const done=s=>{try{return taskStatusIsCompletedV10(s)}catch(e){return ['تم التنفيذ','منتهي'].includes(s)}};
 const td=()=>{try{return today()}catch(e){return new Date().toISOString().slice(0,10)}};
 const mgr=()=>{try{return canManageOffice()}catch(e){return false}};
 const d10=v=>String(v||'').slice(0,10);
 function groups(){
  const g=new Map();
  const get=(id,name)=>{const n=nk(name);let k=id?('id:'+id):(n&&n!=='الاداري'?('n:'+n):'none');
   if(!id&&k.startsWith('n:')){for(const [kk,v] of g){if(v.nk===n&&kk!=='none'){k=kk;break}}}
   if(!g.has(k))g.set(k,{key:k,nk:n,name:k==='none'?'غير مسند':name,open:[],done:[]});return g.get(k)};
  (db.employees||[]).filter(e=>e&&e.id&&e.name).forEach(e=>get(e.id,e.name));
  (db.tasks||[]).forEach(t=>{if(!t)return;const gr=get(t.assigneeId,t.assignee);(done(t.status)?gr.done:gr.open).push(t)});
  (db.taskArchive||[]).forEach(t=>{if(!t)return;const gr=get(t.assigneeId,t.assignee||t.completedBy);gr.done.push(t)});
  return [...g.values()];
 }
 function stats(g,t0){
  const late=g.open.filter(t=>d10(t.date)&&d10(t.date)<t0),dueToday=g.open.filter(t=>d10(t.date)===t0);
  const doneToday=g.done.filter(t=>d10(t.completionDate)===t0);
  return {late,dueToday,doneToday};
 }
 function monthStats(g,m){
  const all=[...g.open,...g.done].filter(t=>d10(t.date).slice(0,7)===m);
  const dn=all.filter(t=>done(t.status));
  const onTime=dn.filter(t=>!d10(t.completionDate)||!d10(t.date)||d10(t.completionDate)<=d10(t.date));
  const t0=td();const notDone=all.length-dn.length;const overdueOpen=all.filter(t=>!done(t.status)&&d10(t.date)<t0).length;
  return {total:all.length,done:dn.length,onTime:onTime.length,lateDone:dn.length-onTime.length,notDone,overdueOpen,rate:all.length?Math.round(dn.length*100/all.length):null};
 }
 let month=td().slice(0,7);
 function monthTable(gs){
  const rows=gs.map(g=>({g,s:monthStats(g,month)})).filter(x=>x.s.total>0);
  if(!rows.length)return '<div class="sub">لا توجد مهام مستحقة في هذا الشهر.</div>';
  return '<table><thead><tr><th>الموظف</th><th>مهام الشهر</th><th>منجزة</th><th>في الموعد</th><th>منجزة متأخرًا</th><th>غير منجزة</th><th>متأخرة حاليًا</th><th>نسبة الإنجاز</th></tr></thead><tbody>'+rows.map(({g,s})=>`<tr><td><b>${X(g.name)}</b></td><td>${s.total}</td><td>${s.done}</td><td>${s.onTime}</td><td>${s.lateDone}</td><td>${s.notDone}</td><td style="${s.overdueOpen?'color:#b3261e;font-weight:700':''}">${s.overdueOpen}</td><td><b>${s.rate==null?'—':s.rate+'%'}</b></td></tr>`).join('')+'</tbody></table>';
 }
 function build(){
  const t0=td(),gs=groups();
  const rows=gs.map(g=>({g,s:stats(g,t0)})).filter(x=>x.g.open.length||x.g.done.length);
  const today_=rows.map(({g,s})=>`<tr><td><b>${X(g.name)}</b></td><td>${g.open.length}</td><td>${s.dueToday.length}</td><td style="${s.late.length?'color:#b3261e;font-weight:800':''}">${s.late.length}</td><td style="color:#1b6e3c;font-weight:700">${s.doneToday.length}</td><td style="font-size:12px">${s.late.slice(0,4).map(t=>X(t.task||'—')+' ('+X(d10(t.date))+')').join('<br>')}${s.late.length>4?'<br>…':''}</td></tr>`).join('');
  return `<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:12px"><h2 style="margin:0;flex:1">متابعة مهام الموظفين</h2><button type="button" class="btn light" onclick="mkBoardPrint()">طباعة تقرير الشهر</button><button type="button" class="btn danger" onclick="mkBoardClose()">إغلاق</button></div>
  <section class="panel"><h3>اليوم (${X(t0)})</h3><div style="overflow:auto"><table><thead><tr><th>الموظف</th><th>مهام مفتوحة</th><th>مستحقة اليوم</th><th>متأخرة</th><th>أُنجزت اليوم</th><th>أقدم المتأخرات</th></tr></thead><tbody>${today_||'<tr><td colspan="6">لا توجد بيانات.</td></tr>'}</tbody></table></div></section>
  <section class="panel" style="margin-top:14px" id="mkBoardMonth"><div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><h3 style="margin:0;flex:1">تقرير الإنجاز الشهري لكل موظف</h3><label>الشهر <input type="month" value="${X(month)}" onchange="mkBoardMonth(this.value)"></label></div><div style="overflow:auto;margin-top:8px" id="mkBoardMonthBody">${monthTable(gs)}</div><div class="sub" style="margin-top:6px">تُحسب المهام حسب تاريخ الاستحقاق. "في الموعد" = أُنجزت في تاريخ الاستحقاق أو قبله.</div></section>`;
 }
 function open(){
  if(!mgr())return;let ov=document.getElementById('mkBoard');
  if(!ov){ov=document.createElement('div');ov.id='mkBoard';ov.dir='rtl';ov.style.cssText='position:fixed;inset:0;z-index:9000;background:#f5f6f8;overflow:auto;padding:18px';document.body.appendChild(ov)}
  ov.innerHTML=build();
 }
 window.mkBoardOpen=open;
 window.mkBoardClose=()=>{const o=document.getElementById('mkBoard');if(o)o.remove()};
 window.mkBoardMonth=v=>{if(!/^\d{4}-\d{2}$/.test(v||''))return;month=v;const b=document.getElementById('mkBoardMonthBody');if(b)b.innerHTML=monthTable(groups())};
 window.mkBoardPrint=()=>{
  const html=`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>تقرير إنجاز المهام ${X(month)}</title><style>body{font-family:Tahoma,Arial,sans-serif;padding:24px}h1{text-align:center;font-size:20px}table{width:100%;border-collapse:collapse;margin-top:14px}th,td{border:1px solid #999;padding:8px;text-align:center}th{background:#eee}</style></head><body><h1>تقرير إنجاز المهام عن شهر ${X(month)}</h1>${monthTable(groups())}<script>window.onload=function(){window.print()}<\/script></body></html>`;
  const w=window.open('','_blank');if(!w)return alert('اسمح بالنوافذ المنبثقة للطباعة.');w.document.open();w.document.write(html);w.document.close();
 };
 function nav(){
  try{
   const n=document.getElementById('nav');if(!n||typeof currentUser==='undefined'||!currentUser)return;
   let b=n.querySelector('[data-mk="taskboard"]');
   if(!mgr()){if(b)b.remove();return}
   if(!b){b=document.createElement('button');b.dataset.mk='taskboard';b.textContent='متابعة المهام';b.type='button';b.onclick=ev=>{ev.stopPropagation();open()};n.appendChild(b)}
  }catch(e){console.warn('mk board nav',e)}
 }
 /* automatic overdue alert, once per day per person per browser session */
 function alertOnce(){
  try{
   if(typeof currentUser==='undefined'||!currentUser||!Array.isArray(db.tasks))return;
   const key='mkOverdueAlert:'+td()+':'+(currentUser.id||currentUser.name);
   if(sessionStorage.getItem(key)||document.getElementById('mkOverdueBar'))return;
   const t0=td();let msg='',act='';
   if(mgr()){
    const gs=groups().map(g=>({g,s:stats(g,t0)})).filter(x=>x.s.late.length);
    const n=gs.reduce((a,x)=>a+x.s.late.length,0);
    if(!n){sessionStorage.setItem(key,'1');return}
    msg=`يوجد ${n} مهمة متأخرة لدى ${gs.length} من الموظفين/البنود.`;act='<button type="button" class="btn goldbtn" onclick="mkBoardOpen();mkBarDismiss()">عرض المتابعة</button>';
   }else{
    const u=currentUser,mine=(db.tasks||[]).filter(t=>!done(t.status)&&((t.assigneeId&&u.id&&t.assigneeId===u.id)||nk(t.assignee)===nk(u.name)));
    const late=mine.filter(t=>d10(t.date)&&d10(t.date)<t0).length,due=mine.filter(t=>d10(t.date)===t0).length;
    if(!late&&!due){sessionStorage.setItem(key,'1');return}
    msg=(late?`لديك ${late} مهمة متأخرة. `:'')+(due?`ولديك ${due} مهمة مستحقة اليوم.`:'');
   }
   const bar=document.createElement('div');bar.id='mkOverdueBar';bar.dir='rtl';bar.style.cssText='position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:9500;background:#fff3f1;border:1px solid #e0a39b;color:#8a2b21;border-radius:12px;padding:10px 16px;box-shadow:0 6px 24px rgba(0,0,0,.18);display:flex;gap:10px;align-items:center;max-width:92vw';
   bar.innerHTML=`<b>⏰ تنبيه المهام</b><span>${X(msg)}</span>${act}<button type="button" class="btn light" onclick="mkBarDismiss()">تم</button>`;
   window.mkBarDismiss=()=>{sessionStorage.setItem(key,'1');bar.remove()};
   document.body.appendChild(bar);
  }catch(e){console.warn('mk overdue alert',e)}
 }
 /* tick button inside "مهامي" using the existing completion flows */
 function ticks(){
  try{
   const box=document.getElementById('mkMine');if(!box||box.dataset.mkTick)return;
   const tb=box.querySelector('table');if(!tb)return;
   const canAdmin=mgr(),canReq=(typeof isLimitedStaff==='function'&&isLimitedStaff());
   box.dataset.mkTick='1';if(!canAdmin&&!canReq)return;
   const t0=td();const hr=tb.querySelector('thead tr');if(hr)hr.appendChild(document.createElement('th'));
   tb.querySelectorAll('tbody tr').forEach(tr=>{
    const c=tr.children;const date=(c[0]?.textContent||'').trim(),name=(c[1]?.textContent||'').trim();
    const cell=document.createElement('td');tr.appendChild(cell);
    if(date&&date<t0)tr.style.background='#fff3f1';
    const idxs=[];(db.tasks||[]).forEach((t,i)=>{if(String(t.task||'').trim()===name&&d10(t.date)===date&&!done(t.status))idxs.push(i)});
    if(idxs.length!==1)return;
    const b=document.createElement('button');b.type='button';b.className='btn goldbtn';b.textContent='✔ تم';
    b.onclick=()=>{const i=idxs[0];if(canAdmin&&typeof completeAdminTaskV745==='function')completeAdminTaskV745(i);else if(typeof requestTaskCompletionV104==='function')requestTaskCompletionV104(i)};
    cell.appendChild(b);
   });
  }catch(e){console.warn('mk ticks',e)}
 }
 window.__mkAfterRenderExtras=(window.__mkAfterRenderExtras||[]);window.__mkAfterRenderExtras.push(function(){nav();ticks();setTimeout(alertOnce,1500)});
 window.mkBoardStats=()=>groups().map(g=>({name:g.name,open:g.open.length,done:g.done.length}));
})();

/* ===== Sync cost: the fallback poll sleeps in a background tab, backs off while the user is idle, and catches up the moment the tab is looked at again (added Dec 3) ===== */
;(function(){
 try{
  const si=window.setInterval,prevGate=window.mkSyncGate;
  if(!si||si.__mkSyncPace)return;
  const cfg=window.mkSyncCfg||(window.mkSyncCfg={});
  if(cfg.idleMs==null)cfg.idleMs=45000;
  if(cfg.idleStride==null)cfg.idleStride=4;
  if(cfg.approvalIdleStride==null)cfg.approvalIdleStride=2;
  if(cfg.resumeJitterMs==null)cfg.resumeJitterMs=1500;
  const stats={ticks:0,hiddenSkipped:0,idleSkipped:0,resume:0,approvalSkipped:0};
  let lastTouch=Date.now(),poller=null,approvals=null,lastResume=0;
  const now=()=>Date.now();
  const isIdle=()=>now()-lastTouch>=(cfg.idleMs||45000);
  function touch(){
   const was=now()-lastTouch;
   lastTouch=now();
   if(was>=(cfg.idleMs||45000))resumeSoon();
  }
  function resumeSoon(){
   if(now()-lastResume<4000)return;
   lastResume=now();stats.resume++;
   setTimeout(()=>{try{if(!document.hidden&&typeof approvals==='function')approvals()}catch(e){}},Math.random()*(cfg.resumeJitterMs||1500));
  }
  ['pointerdown','mousedown','keydown','wheel','touchstart','mousemove','scroll'].forEach(ev=>{try{document.addEventListener(ev,touch,{passive:true,capture:true})}catch(e){}});
  try{document.addEventListener('visibilitychange',()=>{if(!document.hidden){lastTouch=now();resumeSoon()}},false)}catch(e){}
  const w=function(fn,ms){
   let f=fn;
   try{
    const src=typeof fn==='function'?String(fn):'';
    if(ms===15000&&src.indexOf('15-second-fallback')>=0){
     poller=fn;
     f=function(){
      stats.ticks++;
      try{
       if(document.hidden){stats.hiddenSkipped++;return}
       if(!currentUser)return fn.apply(this,arguments);
       if(window.__maktabyCloudRefreshPending){stats.idleSkipped++;return}
       if(isIdle()&&stats.ticks%(cfg.idleStride||4)!==0){stats.idleSkipped++;return}
      }catch(e){}
      return fn.apply(this,arguments);
     };
     if(typeof prevGate==='function')f=prevGate(f);
    }else if(ms===20000&&src.indexOf('refreshApprovalRequests')>=0){
     approvals=fn;let n=0;
     f=function(){
      n++;
      try{
       if(document.hidden){stats.approvalSkipped++;return}
       if(isIdle()&&n%(cfg.approvalIdleStride||2)!==0){stats.approvalSkipped++;return}
      }catch(e){}
      return fn.apply(this,arguments);
     };
    }
   }catch(e){console.warn('mk sync pace',e)}
   const rest=Array.prototype.slice.call(arguments,2);
   return si.apply(this,[f,ms].concat(rest));
  };
  w.__mkSyncPace=1;window.setInterval=w;
  window.mkSyncPaceStats=function(){return {ticks:stats.ticks,hiddenSkipped:stats.hiddenSkipped,idleSkipped:stats.idleSkipped,approvalSkipped:stats.approvalSkipped,resume:stats.resume,idleMs:cfg.idleMs,idleStride:cfg.idleStride,wired:!!poller,approvals:!!approvals}};
 }catch(e){console.warn('mk sync pace init',e)}
})();

/* ===== Save safety: a failed save is said out loud, kept on screen, and a cloud refresh cannot silently drop it (added Dec 3) ===== */
;(function(){
 const S={pending:false,msg:'',conflict:false,at:0,blocked:0,retries:0};
 function bar(){
  let b=document.getElementById('mkSaveFailBar');
  if(!b){
   b=document.createElement('div');b.id='mkSaveFailBar';b.setAttribute('dir','rtl');
   b.style.cssText='position:fixed;left:12px;right:12px;bottom:12px;z-index:2147481950;background:#8a4b00;color:#fff;border-radius:12px;padding:10px 14px;display:none;align-items:center;gap:10px;box-shadow:0 8px 30px #0006;font-size:14px';
   b.innerHTML='<span style="flex:1" data-msg></span><button type="button" data-retry style="background:#fff;color:#8a4b00;border:0;border-radius:8px;padding:7px 14px;font-weight:700;cursor:pointer">إعادة المحاولة</button><button type="button" data-cloud style="background:transparent;color:#fff;border:1px solid #fff6;border-radius:8px;padding:7px 10px;cursor:pointer">تحميل نسخة السحابة</button>';
   document.body.appendChild(b);
   b.querySelector('[data-retry]').addEventListener('click',()=>retry(b));
   b.querySelector('[data-cloud]').addEventListener('click',()=>loadCloudCopy(b));
  }
  return b;
 }
 function show(){
  const b=bar();
  b.querySelector('[data-msg]').textContent=S.conflict
   ?'لم يتم حفظ تعديلك: جهاز آخر حفظ تغييرات أحدث. تعديلك ما زال ظاهرًا على الشاشة ولم يُرسل. اختر «إعادة المحاولة» أو «تحميل نسخة السحابة» للتخلي عن تعديلك.'
   :'لم يتم حفظ تعديلك على السحابة. تعديلك ما زال ظاهرًا على الشاشة ولم يُرسل، والمزامنة موقوفة حتى تحلّ الأمر: «إعادة المحاولة» أو «تحميل نسخة السحابة» للتخلي عن تعديلك.';
  b.style.display='flex';
 }
 function hide(){const b=document.getElementById('mkSaveFailBar');if(b)b.style.display='none'}
 function clear(){S.pending=false;S.msg='';S.conflict=false;S.at=0;window.__mkAllowReload=false;hide()}
 function mark(e){
  const msg=(e&&e.message)||String(e||'');
  // Read-only previews refuse every write. A background/automatic save attempt must not
  // raise the "your edit was not saved" bar when nothing was edited locally.
  if(/PREVIEW_READONLY/.test(msg)){
   try{if(typeof mkLastGoodSnapshot!=='undefined'&&mkLastGoodSnapshot===JSON.stringify(db)){console.warn('[preview] background save blocked, no local change');return;}}catch(_){}
  }
  S.pending=true;S.msg=msg;S.conflict=/تعارض|MAKTABY_CONFLICT|40001/i.test(msg);S.at=Date.now();
  try{show()}catch(_){ }
 }
 async function retry(b){
  const btn=b.querySelector('[data-retry]');if(!btn||btn.disabled)return;
  btn.disabled=true;btn.textContent='جارٍ الحفظ...';S.retries++;
  try{
   if(typeof window.saveCloudState!=='function')throw new Error('دالة الحفظ غير متاحة');
   await window.saveCloudState();
   clear();
  }catch(e){
   mark(e);
   try{alert('ما زال الحفظ يفشل: '+((e&&e.message)||e))}catch(_){}
  }finally{btn.disabled=false;btn.textContent='إعادة المحاولة'}
 }
 async function loadCloudCopy(b){
  const btn=b.querySelector('[data-cloud]');if(!btn||btn.disabled)return;
  if(!confirm('تحميل نسخة السحابة؟ سيتم التخلي عن تعديلك غير المحفوظ واستبدال الشاشة بأحدث نسخة من السحابة.'))return;
  btn.disabled=true;btn.textContent='جارٍ التحميل...';
  try{
   clear();window.__mkAllowReload=true;
   if(typeof window.loadCloudState==='function')await window.loadCloudState();
  }catch(e){
   mark(e);try{alert('تعذر تحميل نسخة السحابة: '+((e&&e.message)||e))}catch(_){}
  }finally{btn.disabled=false;btn.textContent='تحميل نسخة السحابة'}
 }
 /* 1) every save attempt reports failure to the user instead of failing quietly */
 try{
  const oc=window.callAtomicStateSave;
  if(typeof oc==='function'&&!oc.__mkSaveSafe){
   const w=async function(){
    try{const r=await oc.apply(this,arguments);if(S.pending)clear();return r}
    catch(e){mark(e);throw e}
   };
   w.__mkSaveSafe=1;window.callAtomicStateSave=w;
  }
 }catch(e){console.warn('mk save safe',e)}
 /* 2) while an unsaved edit is waiting, a cloud refresh must not replace the screen */
 try{
  const ol=window.loadCloudState;
  if(typeof ol==='function'&&!ol.__mkSaveGuard){
   const w=async function(){
    if(S.pending&&!window.__mkAllowReload){S.blocked++;return null}
    return ol.apply(this,arguments);
   };
   w.__mkSaveGuard=1;window.loadCloudState=w;
  }
 }catch(e){console.warn('mk save guard',e)}
 window.mkSaveFailStats=function(){return {pending:S.pending,conflict:S.conflict,at:S.at,blockedReloads:S.blocked,retries:S.retries,msg:S.msg}};
 window.mkSaveFailClear=clear;
})();
/* ===== Biometric device lock (WebAuthn platform authenticator): optional per-device lock screen on top of the normal login; password login stays fully intact (added Dec 3) ===== */
;(function(){
 const KEY='mkBioLock.v1';
 const b64u=a=>btoa(String.fromCharCode(...new Uint8Array(a))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
 const unb64u=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
 const readLock=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){return null}};
 const hasSession=()=>{try{return Object.keys(localStorage).some(k=>k.startsWith('sb-')&&k.endsWith('-auth-token'))}catch(e){return false}};
 async function supported(){
  if(!window.PublicKeyCredential||!navigator.credentials)return false;
  try{return !!(await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())}catch(e){return false}
 }
 window.mkBioLockSupported=supported;
 window.mkBioLockEnabled=()=>!!readLock();
 window.mkBioLockEnable=async function(){
  if(typeof currentUser==='undefined'||!currentUser)return alert('سجّل الدخول أولًا.');
  if(!(await supported()))return alert('هذا الجهاز أو المتصفح لا يدعم الدخول بالبصمة أو الوجه.');
  try{
   const cred=await navigator.credentials.create({publicKey:{
    challenge:crypto.getRandomValues(new Uint8Array(32)),
    rp:{name:'MAKTABY PRO 10'},
    user:{id:new TextEncoder().encode(String(currentUser.id)),name:String(currentUser.email||currentUser.name),displayName:String(currentUser.name||'')},
    pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],
    authenticatorSelection:{authenticatorAttachment:'platform',userVerification:'required'},
    timeout:60000}});
   if(!cred)return;
   localStorage.setItem(KEY,JSON.stringify({credId:b64u(cred.rawId),uid:currentUser.id,name:currentUser.name,at:Date.now()}));
   paintBtn();alert('تم تفعيل قفل البصمة على هذا الجهاز. عند الفتح القادم سيُطلب إثبات الهوية.\nملاحظة: كلمة السر تبقى متاحة دائمًا.');
  }catch(e){if(e&&e.name==='NotAllowedError')return;alert('تعذر تفعيل البصمة: '+(e&&e.message||e))}
 };
 window.mkBioLockDisable=function(){
  if(!readLock())return;
  if(!confirm('إلغاء قفل البصمة على هذا الجهاز؟'))return;
  localStorage.removeItem(KEY);paintBtn();
 };
 function paintBtn(){
  const b=document.getElementById('mkBioLockBtn');if(b){b.textContent=readLock()?'🔓 إلغاء البصمة':'🔒 قفل بالبصمة';b.onclick=()=>{readLock()?window.mkBioLockDisable():window.mkBioLockEnable()}}
  const on=!!readLock();let bn=document.getElementById('mkBioBanner');
  if(page==='dashboard'&&(typeof currentUser!=='undefined'&&currentUser)){
   const app=document.getElementById('app');
   if(app&&!bn){bn=document.createElement('button');bn.id='mkBioBanner';bn.type='button';app.prepend(bn)}
  }
  if(bn){
   bn.style.cssText='display:block;width:100%;margin:0 0 12px;padding:14px;border:0;border-radius:12px;font:inherit;font-size:17px;font-weight:800;cursor:pointer;text-align:center;'+(on?'background:#e9f3ed;color:#17623b;border:1px solid #bcd8c6':'background:linear-gradient(90deg,#c49a45,#dcb36a);color:#14283f;box-shadow:0 4px 14px #c49a4540');
   bn.textContent=on?'🔓 قفل البصمة مفعّل على هذا الجهاز — اضغط للإلغاء':'🔒 فعّل الدخول بالبصمة على هذا الجهاز — اضغط هنا';
   bn.onclick=()=>{readLock()?window.mkBioLockDisable():window.mkBioLockEnable()};
  }
 }
 async function unlock(st,errEl){
  try{
   const asrt=await navigator.credentials.get({publicKey:{
    challenge:crypto.getRandomValues(new Uint8Array(32)),
    allowCredentials:[{type:'public-key',id:unb64u(st.credId)}],
    userVerification:'required',timeout:60000}});
   if(asrt&&asrt.id===st.credId){document.getElementById('mkBioLock')?.remove();return}
   if(errEl)errEl.textContent='لم يتم التحقق. حاول مرة أخرى.';
  }catch(e){if(e&&e.name==='NotAllowedError'){if(errEl)errEl.textContent='أُلغيت المحاولة. اضغط «افتح بالبصمة» للمحاولة من جديد.'}else if(errEl)errEl.textContent='تعذر التحقق: '+(e&&e.message||e)}
 }
 function showLock(st){
  if(document.getElementById('mkBioLock'))return;
  const ov=document.createElement('div');ov.id='mkBioLock';
  ov.style.cssText='position:fixed;inset:0;z-index:100900;background:#10233b;color:#fff;display:flex;align-items:center;justify-content:center;direction:rtl';
  ov.innerHTML=`<div style="text-align:center;max-width:340px;padding:20px">
   <div style="font-size:22px;font-weight:800">MAKTABY <span style="color:#c49a45">PRO</span> 10</div>
   <div style="font-size:44px;margin:18px 0 6px">🔒</div>
   <div style="font-size:19px;font-weight:700">البرنامج مقفول على هذا الجهاز</div>
   <div style="font-size:14px;color:#c8d4e4;margin-top:6px">${st.name?('الحساب: '+String(st.name).replace(/[&<>"]/g,'')+' — '):''}أثبت هويتك بالبصمة أو الوجه للمتابعة</div>
   <button id="mkBioUnlockBtn" type="button" style="margin-top:18px;width:100%;padding:15px;font-size:18px;font-weight:800;border:0;border-radius:12px;background:#c49a45;color:#14283f;cursor:pointer">افتح بالبصمة</button>
   <div id="mkBioErr" style="min-height:20px;font-size:13px;color:#ffb3ab;margin-top:8px"></div>
   <button id="mkBioPassBtn" type="button" style="margin-top:8px;background:none;border:0;color:#9fb4cc;font-size:14px;text-decoration:underline;cursor:pointer">الدخول بكلمة السر بدلًا من ذلك</button>
  </div>`;
  (document.body||document.documentElement).appendChild(ov);
  ov.querySelector('#mkBioUnlockBtn').onclick=()=>unlock(st,ov.querySelector('#mkBioErr'));
  ov.querySelector('#mkBioPassBtn').onclick=async()=>{
   ov.querySelector('#mkBioErr').textContent='جارٍ تحويلك لشاشة الدخول...';
   try{if(window.sb&&sb.auth)await sb.auth.signOut()}catch(e){}
   try{localStorage.removeItem(KEY)}catch(e){}
   location.reload();
  };
 }
 try{const st=readLock();if(st&&hasSession())showLock(st)}catch(e){}
 window.__mkAfterRenderExtras=(window.__mkAfterRenderExtras||[]);window.__mkAfterRenderExtras.push(function(){
  try{
   if(typeof currentUser==='undefined'||!currentUser)return;
   const tools=document.querySelector('.top-tools');if(!tools)return;
   if(!document.getElementById('mkBioLockBtn')){const b=document.createElement('button');b.id='mkBioLockBtn';b.type='button';b.className='btn light';tools.insertBefore(b,tools.querySelector('#userBadge')||null)}
   paintBtn();
  }catch(e){console.warn('mk biolock btn',e)}
 });
 window.mkBioLockStats=()=>({enabled:!!readLock(),session:hasSession()});
 // Login-screen discovery: explain where the fingerprint lives, before and after enabling.
 function paintLoginHint(){
  const ls=document.getElementById('loginScreen');if(!ls||getComputedStyle(ls).display==='none')return;
  if(document.getElementById('mkBioLoginHint'))return;
  const d=document.createElement('div');d.id='mkBioLoginHint';
  d.style.cssText='margin-top:10px;font-size:13px;color:#8a94a3;text-align:center;line-height:1.8';
  d.textContent=readLock()
   ?'🔒 قفل البصمة مفعّل على هذا الجهاز — سجّل دخولك بكلمة السر هذه المرة، وسيعمل القفل تلقائيًا عند الفتح القادم.'
   :'💡 بعد تسجيل الدخول يمكنك تفعيل «قفل البصمة» من الزر 🔒 أعلى الشاشة — فيطلب البرنامج بصمتك عند كل فتح.';
  ls.appendChild(d);
 }
 try{paintLoginHint();new MutationObserver(()=>paintLoginHint()).observe(document.getElementById('loginScreen')||document.body,{attributes:true,attributeFilter:['style','class'],subtree:false})}catch(e){}
 // Lock vs full logout: when the lock is enabled, خروج offers "lock only" (session stays, fingerprint reopens) or full sign-out (password next time).
 try{
  const plainLogout=window.logout;
  if(typeof plainLogout==='function'&&!plainLogout.__mkBio){
   const wrapped=async function(){
    if(readLock()&&hasSession()){
     if(!confirm('قفل البصمة مفعّل.\n\nاضغط «موافق» للخروج الكامل (ستحتاج كلمة السر في الدخول القادم)،\nأو «إلغاء» للقفل فقط بالبصمة مع بقاء جلستك على هذا الجهاز.')){const st=readLock();if(st)showLock(st);return;}
     try{localStorage.removeItem(KEY)}catch(e){}
    }
    return plainLogout.apply(this,arguments);
   };
   wrapped.__mkBio=1;window.logout=wrapped;
  }
 }catch(e){}
})();

/* ===== Render chain slimming (item 9): one dispatcher runs all extras post-render
   hooks in their original file order, replacing twelve nested render wrappers. */
;(function(){
 if(window.__mkExtrasRenderDispatch)return;window.__mkExtrasRenderDispatch=true;
 const prior=render;
 render=function(){
  const r=prior.apply(this,arguments);
  const hooks=window.__mkAfterRenderExtras||[];
  for(let i=0;i<hooks.length;i++){try{hooks[i]()}catch(e){console.warn('mk afterRender',e)}}
  return r;
 };
 window.mkRenderHookCount=()=>(window.__mkAfterRenderExtras||[]).length;
})();

/* ===== Expense approval: jump to client fee-agreement draft (added Dec 3) ===== */
/* When approving an employee expense fails because the client has no matching fee
   agreement, reviewEmployeeExpenseV54 sets window.__mkFeeDraftFor and opens the
   client's profile. This hook switches the profile to the fees tab, opens the
   «الاتفاق والحسابات» panel and starts the new-agreement draft. One-shot, 60s expiry. */
;(function(){
  function tryOpenFeeDraft(attempts){
    const d=window.__mkFeeDraftFor;
    if(!d)return;
    if(Date.now()-(d.at||0)>60000){window.__mkFeeDraftFor=null;return;}
    if(typeof page==='undefined'||page!=='clientProfile')return;
    const sel=typeof selectedClientNameV54==='string'?selectedClientNameV54.trim():'';
    if(sel!==d.name)return;
    const app=document.getElementById('app');
    const box=app&&app.querySelector('#feeAccountsV10');
    const tabs=app&&app.querySelector('#mkClientTabs');
    if(!box||!tabs){
      if(attempts>0)setTimeout(()=>tryOpenFeeDraft(attempts-1),300);
      return;
    }
    window.__mkFeeDraftFor=null;
    const tabBtn=tabs.querySelector('button[data-tab="fees"]');
    const showFees=()=>{const t=app.querySelector('#mkClientTabs button[data-tab="fees"]');if(t&&app.dataset.mk2cur!=='fees')t.click();const b=app.querySelector('#feeAccountsV10');if(b)b.style.display='block';};
    if(tabBtn)tabBtn.click();
    setTimeout(showFees,150);
    box.style.display='block';
    const toggle=app.querySelector('[data-open-fee-accounts-v10]');
    if(toggle){toggle.setAttribute('aria-expanded','true');toggle.textContent='▣ إخفاء الحسابات';}
    box.scrollIntoView({behavior:'smooth',block:'start'});
    const c=(typeof db!=='undefined'?(db.clients||[]):[]).find(x=>String(x.name||'').trim()===d.name);
    if(c&&typeof window.feeV10AddAgreement==='function')setTimeout(()=>window.feeV10AddAgreement('client',c.id||c.name,c.name),400);
  }
  window.__mkAfterRenderExtras=window.__mkAfterRenderExtras||[];
  window.__mkAfterRenderExtras.push(function(){try{tryOpenFeeDraft(12);}catch(e){console.warn('mk fee draft redirect',e)}});
})();

// v10.10 task form: client details box (read-only summary of the chosen client's cases, announcements and open tasks).
;(function(){
  if(window.__mkTaskClientInfo)return;window.__mkTaskClientInfo=true;
  const E=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const same=(a,b)=>String(a||'').trim()===String(b||'').trim();
  function collect(name){
    const cases=(db.cases||[]).filter(x=>!x.archived&&(same(x.client,name)||(Array.isArray(x.clients)&&x.clients.some(n=>same(n,name)))));
    const ads=(db.announcements||[]).filter(x=>!x.archived&&!x.delivered&&same(x.client,name));
    const tasks=(db.tasks||[]).filter(x=>same(x.client,name)&&!['تم التنفيذ','منتهي'].includes(x.status));
    const archived=(db.caseArchive||[]).filter(x=>same(x.client,name)||(Array.isArray(x.clients)&&x.clients.some(n=>same(n,name))));
    return {cases,ads,tasks,archived};
  }
  function render(){
    const form=document.getElementById('formFields');if(!form||typeof formType==='undefined'||formType!=='task')return;
    const inp=form.querySelector('input[name="client"]');if(!inp)return;
    let box=document.getElementById('mkTaskClientInfo');
    if(!box){box=document.createElement('div');box.id='mkTaskClientInfo';box.className='mk-tci';inp.closest('label,div')?.after?.(box);if(!box.parentNode)form.appendChild(box);}
    const name=String(inp.value||'').trim();
    const known=name&&(db.clients||[]).some(c=>same(c.name,name));
    if(!known){box.innerHTML='';box.style.display='none';return;}
    const {cases,ads,tasks,archived}=collect(name);
    const row=(t,m)=>`<li><b>${E(t)}</b>${m?` <span>${E(m)}</span>`:''}</li>`;
    const sec=(title,arr,fn)=>`<div class="mk-tci-sec"><h4>${title} <small>${arr.length}</small></h4>${arr.length?`<ul>${arr.slice(0,6).map(fn).join('')}</ul>${arr.length>6?`<div class="mk-tci-more">+ ${arr.length-6} أخرى</div>`:''}`:'<div class="mk-tci-none">لا يوجد</div>'}</div>`;
    box.style.display='block';
    box.innerHTML=`<div class="mk-tci-head">بيانات الموكل: ${E(name)}</div>`+
      sec('القضايا والجلسات',cases,x=>row('دعوى '+(x.number||'—')+(x.caseType?' - '+x.caseType:''),[x.court,x.circuit?('دائرة '+x.circuit):'',x.date?('جلسة '+x.date):''].filter(Boolean).join(' | ')))+
      sec('قضايا مؤرشفة',archived,x=>row('دعوى '+(x.number||'—')+(x.caseType?' - '+x.caseType:'')+' (مؤرشفة)',[x.court,x.circuit?('دائرة '+x.circuit):'',x.date?('آخر جلسة '+x.date):''].filter(Boolean).join(' | ')))+
      sec('الإعلانات الجارية',ads,x=>row('إعلان '+(x.number||'—')+(x.kind?' - '+x.kind:''),[x.court,x.status||'قيد الإعلان',x.deliveryDate?('تسليم '+x.deliveryDate):''].filter(Boolean).join(' | ')))+
      sec('مهام مفتوحة',tasks,x=>row(x.task||'—',[x.status,x.date?('استحقاق '+x.date):''].filter(Boolean).join(' | ')));
  }
  let tm=null;const later=()=>{clearTimeout(tm);tm=setTimeout(()=>{try{render()}catch(e){console.warn('mk task client info',e)}},120)};
  document.addEventListener('input',e=>{if(e.target&&e.target.name==='client'&&e.target.closest&&e.target.closest('#formFields'))later()},true);
  document.addEventListener('change',e=>{if(e.target&&e.target.name==='client'&&e.target.closest&&e.target.closest('#formFields'))later()},true);
  const prev=window.openForm;
  if(typeof prev==='function')window.openForm=function(t){const r=prev.apply(this,arguments);if(t==='task')setTimeout(()=>{try{render()}catch(e){}},80);return r};
})();

// v10.10 office accounts: expense insights (admin only, computed in the browser from loaded data; nothing is sent anywhere).
;(function(){
  if(window.__mkExpenseInsights)return;window.__mkExpenseInsights=true;
  const E=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const N=v=>Number(v)||0;
  const money=v=>Math.round(v).toLocaleString('en-US');
  const mkey=d=>String(d||'').slice(0,7);
  const shift=(m,k)=>{const [y,mo]=m.split('-').map(Number);const d=new Date(y,mo-1+k,1);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')};
  function items(){
    const a=(db.transactions||[]).filter(x=>x.kind==='منصرف').map(x=>({d:String(x.date||''),amt:N(x.amount),cat:String(x.category||'أخرى').trim()||'أخرى',title:String(x.title||''),who:String(x.enteredBy||x.employee||'')}));
    const b=(db.cloudExpenses||[]).filter(x=>x.approvalStatus==='approved').map(x=>({d:String(x.date||''),amt:N(x.amount),cat:String(x.category||'أخرى').trim()||'أخرى',title:String(x.title||''),who:String(x.employee||'')}));
    return a.concat(b).filter(x=>x.amt>0&&/^\d{4}-\d{2}/.test(x.d));
  }
  function analyze(month){
    const all=items(),prev=shift(month,-1),prev3=[shift(month,-1),shift(month,-2),shift(month,-3)];
    const inMonth=m=>all.filter(x=>mkey(x.d)===m);
    const cur=inMonth(month),pm=inMonth(prev);
    const sum=a=>a.reduce((s,x)=>s+x.amt,0);
    const tot=sum(cur),ptot=sum(pm),avg3=prev3.reduce((s,m)=>s+sum(inMonth(m)),0)/3;
    const cats={};cur.forEach(x=>{(cats[x.cat]=cats[x.cat]||{cur:0,prev:0,avg:0}).cur+=x.amt});
    pm.forEach(x=>{(cats[x.cat]=cats[x.cat]||{cur:0,prev:0,avg:0}).prev+=x.amt});
    prev3.forEach(m=>inMonth(m).forEach(x=>{(cats[x.cat]=cats[x.cat]||{cur:0,prev:0,avg:0}).avg+=x.amt/3}));
    const catRows=Object.entries(cats).map(([k,v])=>({k,...v})).sort((a,b)=>b.cur-a.cur);
    const notes=[];
    if(ptot>0){const ch=(tot-ptot)/ptot*100;notes.push(`إجمالي المصروفات ${ch>=0?'زاد':'قل'} ${Math.abs(Math.round(ch))}% عن الشهر السابق (${money(ptot)} ← ${money(tot)}).`)}
    if(avg3>0){const ch=(tot-avg3)/avg3*100;if(Math.abs(ch)>=15)notes.push(`الشهر ${ch>0?'أعلى':'أقل'} ${Math.abs(Math.round(ch))}% من متوسط آخر 3 شهور (${money(avg3)}).`)}
    catRows.forEach(c=>{if(c.cur>0&&c.avg>0&&c.cur>c.avg*1.3&&c.cur-c.avg>=Math.max(500,tot*0.05))notes.push(`بند «${c.k}» أعلى من المعتاد بنسبة ${Math.round((c.cur-c.avg)/c.avg*100)}% (${money(c.cur)} مقابل متوسط ${money(c.avg)}).`);if(c.cur>0&&c.avg===0&&c.prev===0&&tot>0&&c.cur>=tot*0.1)notes.push(`بند «${c.k}» ظهر لأول مرة هذا الشهر بقيمة ${money(c.cur)}.`)});
    // unusual single items: compare with the same category's history (last 6 months)
    const hist=all.filter(x=>mkey(x.d)<month&&mkey(x.d)>=shift(month,-6));
    const unusual=cur.map(x=>{const h=hist.filter(y=>y.cat===x.cat).map(y=>y.amt);if(h.length<5)return null;const mean=h.reduce((s,v)=>s+v,0)/h.length;const sd=Math.sqrt(h.reduce((s,v)=>s+(v-mean)*(v-mean),0)/h.length);const med=h.slice().sort((a,b)=>a-b)[Math.floor(h.length/2)];if(x.amt>mean+2*sd&&x.amt>=med*3)return {...x,mean};return null}).filter(Boolean).sort((a,b)=>b.amt-a.amt).slice(0,5);
    const byWho={};cur.forEach(x=>{if(x.who)byWho[x.who]=(byWho[x.who]||0)+x.amt});
    const who=Object.entries(byWho).sort((a,b)=>b[1]-a[1]).slice(0,5);
    let forecast=null;const now=new Date(),nowKey=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');
    if(month===nowKey){const [y,mo]=month.split('-').map(Number);const dim=new Date(y,mo,0).getDate(),day=now.getDate();if(day>=5&&tot>0)forecast=Math.round(tot/day*dim)}
    const income=(db.transactions||[]).filter(x=>x.kind==='وارد'&&mkey(x.date)===month).reduce((s,x)=>s+N(x.amount),0);
    return {month,tot,ptot,avg3,catRows,notes,unusual,who,forecast,income,count:cur.length};
  }
  function html(r){
    const max=Math.max(1,...r.catRows.map(c=>c.cur));
    const delta=c=>c.prev>0?(()=>{const d=Math.round((c.cur-c.prev)/c.prev*100);return `<span class="mk-ei-d ${d>0?'up':'down'}">${d>0?'▲':'▼'} ${Math.abs(d)}%</span>`})():'<span class="mk-ei-d">—</span>';
    return `<div class="mk-ei-cards"><div><b>${money(r.tot)}</b><span>مصروفات ${E(r.month)} (${r.count} حركة)</span></div><div><b>${money(r.ptot)}</b><span>الشهر السابق</span></div><div><b>${money(r.avg3)}</b><span>متوسط آخر 3 شهور</span></div><div><b>${r.forecast==null?'—':money(r.forecast)}</b><span>توقع نهاية الشهر</span></div><div><b>${money(r.income-r.tot)}</b><span>صافي الشهر (وارد − مصروف)</span></div></div>`+
    `<div class="mk-ei-notes"><h4>ملاحظات</h4>${r.notes.length?'<ul>'+r.notes.map(n=>`<li>${E(n)}</li>`).join('')+'</ul>':'<div class="mk-ei-none">لا توجد ملاحظات غير معتادة هذا الشهر.</div>'}</div>`+
    `<div class="mk-ei-grid"><div><h4>حسب البند</h4>${r.catRows.length?r.catRows.map(c=>`<div class="mk-ei-row"><span class="mk-ei-k">${E(c.k)}</span><span class="mk-ei-bar"><i style="width:${Math.round(c.cur/max*100)}%"></i></span><b>${money(c.cur)}</b>${delta(c)}</div>`).join(''):'<div class="mk-ei-none">لا توجد مصروفات في هذا الشهر.</div>'}</div>`+
    `<div><h4>بنود كبيرة على غير المعتاد</h4>${r.unusual.length?'<ul>'+r.unusual.map(x=>`<li><b>${money(x.amt)}</b> ${E(x.cat)}${x.title?' - '+E(x.title):''} <span>(${E(x.d)}، المعتاد ${money(x.mean)})</span></li>`).join('')+'</ul>':'<div class="mk-ei-none">لا يوجد.</div>'}<h4>أعلى الصرف حسب الشخص</h4>${r.who.length?'<ul>'+r.who.map(w=>`<li>${E(w[0])}: <b>${money(w[1])}</b></li>`).join('')+'</ul>':'<div class="mk-ei-none">لا يوجد.</div>'}</div></div>`+
    `<div class="mk-ei-foot">تحليل داخل التطبيق من البيانات المحمّلة فقط، ولا يُرسل أي شيء لأي خدمة خارجية. المبالغ بنفس عملة المكتب.</div>`;
  }
  function inject(){
    if(typeof page==='undefined'||page!=='officeAccounts'||typeof isAdmin!=='function'||!isAdmin())return;
    const app=document.getElementById('app');if(!app||document.getElementById('mkExpInsights'))return;
    const sec=document.createElement('details');sec.id='mkExpInsights';sec.className='panel mk-ei';
    sec.innerHTML='<summary>📊 تحليل المصروفات (للمدير فقط)</summary><div data-b></div>';
    let done=false;
    sec.addEventListener('toggle',()=>{if(sec.open&&!done){done=true;const b=sec.querySelector('[data-b]');try{window.__mkEiLast=analyze(window.officeMonthV54||new Date().toISOString().slice(0,7));b.innerHTML=html(window.__mkEiLast)}catch(e){b.textContent='تعذر بناء التحليل.';console.warn('mk expense insights',e)}}});
    const head=app.querySelector('.pagehead');(head&&head.after)?head.after(sec):app.prepend(sec);
  }
  window.__mkAfterRenderExtras=window.__mkAfterRenderExtras||[];
  window.__mkAfterRenderExtras.push(function(){try{inject()}catch(e){console.warn('mk expense insights',e)}});
})();
// v10.10 AI assist (preview): server-side Gemini via Edge Function "ai-assist". Admin switch default OFF.
// Sends only aggregate expense numbers, or task text after masking. All AI UI stays hidden if the function is missing.
;(function(){
  if(window.__mkAiAssist)return;window.__mkAiAssist=true;
  const E=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const AI_FN='smooth-endpoint'; // Edge Function slug (deployed name)
  let ST=null,stAt=0,stBusy=null;
  async function call(body){
    if(typeof sb==='undefined'||!sb.functions)throw new Error('nofn');
    const r=await sb.functions.invoke(AI_FN,{body});
    if(r.error){let m='failed';try{const j=await r.error.context.json();m=j.error||m}catch(e){}throw new Error(m)}
    return r.data||{};
  }
  async function status(force){
    if(!force&&ST&&Date.now()-stAt<60000)return ST;
    if(stBusy)return stBusy;
    stBusy=call({action:'status'}).then(s=>{ST=s;stAt=Date.now();return s}).catch(()=>{ST=null;return null}).finally(()=>{stBusy=null});
    return stBusy;
  }
  const MSG={disabled:'الذكاء الاصطناعي متوقف حاليا.',daily_limit:'تم الوصول للحد اليومي. جرب غدا.',provider_busy:'الخدمة مشغولة، جرب بعد دقيقة.',no_key:'مفتاح الخدمة غير مضبوط.',forbidden:'غير مسموح لهذا الحساب.',failed:'تعذر الحصول على رد.',empty:'اكتب نص المهمة أولا.'};
  const err=e=>MSG[String(e&&e.message)]||MSG.failed;
  const parse=t=>{try{return JSON.parse(String(t).replace(/^```json|```$/g,'').trim())}catch(e){return null}};
  // ---- masking (browser side, before anything is sent) ----
  function maskText(t){
    let s=String(t||'');
    const names=[];
    (db.clients||[]).forEach(c=>{if(c&&c.name)names.push(c.name)});
    (db.employees||[]).forEach(c=>{if(c&&(c.name||c.fullName))names.push(c.name||c.fullName)});
    (db.tasks||[]).forEach(c=>{if(c&&c.assignee)names.push(c.assignee)});
    names.map(n=>String(n).trim()).filter(n=>n.length>=3).sort((a,b)=>b.length-a.length).forEach(n=>{s=s.split(n).join('[اسم]');n.split(/\s+/).filter(p=>p.length>=4).forEach(p=>{s=s.split(p).join('[اسم]')})});
    s=s.replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g,'[بريد]').replace(/\+?[\d٠-٩][\d٠-٩\s\-\/]{5,}[\d٠-٩]/g,'[رقم]').replace(/[\d٠-٩]{4,}/g,'[رقم]');
    return s.slice(0,500);
  }
  window.__mkAiMask=maskText;
  window.__mkAi={call,status,maskText,err,parse,MSG,E};
  // ---- expense panel ----
  async function expenseBlock(){
    const sec=document.getElementById('mkExpInsights');if(!sec||sec.querySelector('.mk-ai'))return;
    if(typeof isAdmin!=='function'||!isAdmin())return;
    const s=await status();if(!s||!s.canExpenses)return;
    if(sec.querySelector('.mk-ai'))return;
    const box=document.createElement('div');box.className='mk-ai';
    const draw=()=>{
      box.innerHTML=`<div class="mk-ai-head"><b>🤖 الذكاء الاصطناعي (Gemini)</b><label class="mk-ai-sw"><input type="checkbox" data-sw ${ST.enabled?'checked':''}> <span>${ST.enabled?'مفعّل':'متوقف'}</span></label></div>`+
      `<div class="mk-ai-note">عند الضغط يُرسل فقط إجماليات البنود (أرقام) بدون أسماء أو موكلين أو أتعاب. المتبقي اليوم: ${ST.remaining} من ${ST.daily_limit}.</div>`+
      `<button type="button" class="mk-ai-btn" data-go ${ST.enabled&&ST.remaining>0?'':'disabled'}>تحليل بالذكاء الاصطناعي</button><div class="mk-ai-out" data-out></div>`;
    };
    draw();
    box.addEventListener('change',async e=>{if(!e.target.matches('[data-sw]'))return;e.target.disabled=true;try{await call({action:'set_enabled',enabled:e.target.checked});await status(true)}catch(x){alert(err(x))}draw()});
    box.addEventListener('click',async e=>{
      if(!e.target.matches('[data-go]'))return;const out=box.querySelector('[data-out]');e.target.disabled=true;out.textContent='جارٍ التحليل...';
      try{
        const r=window.__mkEiLast;if(!r){out.textContent='افتح التحليل أولا.';return}
        const data={month:r.month,total:r.tot,prevTotal:r.ptot,avg3:r.avg3,income:r.income,categories:r.catRows.slice(0,15).map(c=>({name:c.k,cur:Math.round(c.cur),prev:Math.round(c.prev),avg3:Math.round(c.avg)}))};
        const d=await call({action:'expenses',data});const j=parse(d.result);
        out.innerHTML=j?`<div class="mk-ai-tag">ملخص آلي بالذكاء الاصطناعي، راجعه قبل الاعتماد عليه</div><p>${E(j.summary)}</p>`+(j.points&&j.points.length?'<ul>'+j.points.map(p=>`<li>${E(p)}</li>`).join('')+'</ul>':'')+(j.watch&&j.watch.length?'<h4>يستحق المراجعة</h4><ul>'+j.watch.map(p=>`<li>${E(p)}</li>`).join('')+'</ul>':''):E(MSG.failed);
        await status(true);
      }catch(x){out.textContent=err(x)}
      draw0();
    });
    const draw0=()=>{const b=box.querySelector('[data-go]');if(b)b.disabled=!(ST&&ST.enabled&&ST.remaining>0)};
    sec.appendChild(box);
  }
  // ---- task form ----
  async function taskBlock(){
    const form=document.getElementById('formFields');if(!form||typeof formType==='undefined'||formType!=='task')return;
    if(document.getElementById('mkAiTask'))return;
    const inp=form.querySelector('[name="task"]');if(!inp)return;
    const s=await status();if(!s||!s.canTask||!s.enabled)return;
    if(document.getElementById('mkAiTask'))return;
    const box=document.createElement('div');box.id='mkAiTask';box.className='mk-ai mk-ai-task';
    box.innerHTML='<button type="button" class="mk-ai-btn" data-go>✨ اقتراح بالذكاء</button><span class="mk-ai-note">يُرسل نص المهمة بعد حذف الأسماء والأرقام. الاقتراح لا يُحفظ إلا بعد موافقتك.</span><div class="mk-ai-out" data-out></div>';
    (inp.closest('label,div')||inp).after(box);
    box.addEventListener('click',async e=>{
      const out=box.querySelector('[data-out]');
      if(e.target.matches('[data-apply]')){
        const j=box._j;if(!j)return;
        const set=(n,v)=>{const el=form.querySelector('[name="'+n+'"]');if(el&&v!=null&&v!==''){el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}))}};
        if(j.title)set('task',String(j.title).slice(0,200));
        if(['عادية','متوسطة','عاجلة'].includes(j.priority))set('priority',j.priority);
        const steps=(j.steps||[]).map((x,i)=>(i+1)+'. '+x).join('\n');
        const nt=[steps,j.notes].filter(Boolean).join('\n');
        const n=form.querySelector('[name="notes"]');if(n&&nt&&!n.value)set('notes',nt);
        out.insertAdjacentHTML('beforeend','<div class="mk-ai-tag">تم وضع الاقتراح في الحقول. اضغط حفظ لو مناسب.</div>');return;
      }
      if(!e.target.matches('[data-go]'))return;
      const text=maskText(inp.value);
      if(text.trim().length<3){out.textContent=MSG.empty;return}
      e.target.disabled=true;out.textContent='جارٍ الاقتراح...';
      try{
        const d=await call({action:'task',text});const j=parse(d.result);box._j=j;
        out.innerHTML=j?`<div class="mk-ai-tag">اقتراح آلي، راجعه قبل الاستخدام</div><p><b>${E(j.title||'')}</b> ${j.priority?'('+E(j.priority)+')':''}</p>`+((j.steps||[]).length?'<ul>'+j.steps.map(p=>`<li>${E(p)}</li>`).join('')+'</ul>':'')+(j.notes?`<p>${E(j.notes)}</p>`:'')+'<button type="button" class="mk-ai-btn" data-apply>استخدام الاقتراح</button>':E(MSG.failed);
        await status(true);
      }catch(x){out.textContent=err(x)}
      e.target.disabled=false;
    });
  }
  window.__mkAfterRenderExtras=window.__mkAfterRenderExtras||[];
  window.__mkAfterRenderExtras.push(function(){try{expenseBlock()}catch(e){}});
  const prevOpen=window.openForm;
  if(typeof prevOpen==='function')window.openForm=function(t){const r=prevOpen.apply(this,arguments);if(t==='task')setTimeout(()=>{try{taskBlock()}catch(e){}},200);return r};
  document.addEventListener('toggle',e=>{if(e.target&&e.target.id==='mkExpInsights')setTimeout(()=>{try{expenseBlock()}catch(x){}},100)},true);
})();
// v10.11 AI daily brief (admin only): overdue tasks and late sessions, names masked, same switch and daily cap as the other AI features.
;(function(){
  if(window.__mkAiBrief)return;window.__mkAiBrief=true;
  const d10=v=>String(v||'').slice(0,10);
  const td=()=>{try{return today()}catch(e){return new Date().toISOString().slice(0,10)}};
  const done=s=>{try{return taskStatusIsCompletedV10(s)}catch(e){return ['تم التنفيذ','منتهي'].includes(s)}};
  const days=(a,b)=>Math.max(0,Math.round((new Date(b+'T00:00:00')-new Date(a+'T00:00:00'))/864e5));
  function collect(){
    const A=window.__mkAi,t0=td();
    const labels=new Map();const who=n=>{const k=String(n||'').trim();if(!k)return 'غير مسند';if(!labels.has(k))labels.set(k,'موظف '+(labels.size+1));return labels.get(k)};
    const tasks=(db.tasks||[]).filter(t=>t&&!done(t.status)&&d10(t.date)&&d10(t.date)<t0).sort((a,b)=>d10(a.date)<d10(b.date)?-1:1).slice(0,25)
      .map(t=>({daysLate:days(d10(t.date),t0),priority:String(t.priority||'').slice(0,10),kind:String(t.kind||'').slice(0,20),assignee:who(t.assignee),text:A.maskText(t.task||'').slice(0,160)}));
    const allTasksLate=(db.tasks||[]).filter(t=>t&&!done(t.status)&&d10(t.date)&&d10(t.date)<t0).length;
    let pend=[];try{pend=(db.cases||[]).filter(isPendingDecisionSessionV10)}catch(e){}
    const sessions=pend.sort((a,b)=>d10(a.date)<d10(b.date)?-1:1).slice(0,25).map(c=>({daysLate:days(d10(c.date),t0),caseType:String(c.caseType||'').slice(0,20)}));
    const dueToday=(db.tasks||[]).filter(t=>t&&!done(t.status)&&d10(t.date)===t0).length;
    return {today:t0,overdueTasksTotal:allTasksLate,dueTodayTasks:dueToday,lateSessionsTotal:pend.length,overdueTasks:tasks,lateSessions:sessions};
  }
  async function mount(){
    const ov=document.getElementById('mkBoard');if(!ov||ov.querySelector('.mk-ai-brief'))return;
    const A=window.__mkAi;if(!A||typeof isAdmin!=='function'||!isAdmin())return;
    const s=await A.status();if(!s||!s.canExpenses||!s.enabled)return;
    if(ov.querySelector('.mk-ai-brief'))return;
    const box=document.createElement('div');box.className='mk-ai mk-ai-brief';
    box.innerHTML='<div class="mk-ai-head"><b>🤖 الملخص اليومي بالذكاء الاصطناعي</b></div><div class="mk-ai-note">يُرسل أرقام وأعمار التأخير ونص المهام بعد حذف الأسماء والأرقام. الموظفون يظهرون كـ «موظف 1، 2...» والموكلون لا يُرسلون أبدا.</div><button type="button" class="mk-ai-btn" data-go>ملخص اليوم</button><div class="mk-ai-out" data-out></div>';
    const h=ov.firstElementChild;(h&&h.after)?h.after(box):ov.prepend(box);
    box.addEventListener('click',async e=>{
      if(!e.target.matches('[data-go]'))return;const out=box.querySelector('[data-out]');e.target.disabled=true;out.textContent='جارٍ التلخيص...';
      try{
        const data=collect();
        if(!data.overdueTasksTotal&&!data.lateSessionsTotal){out.textContent='لا توجد مهام متأخرة ولا جلسات تنتظر قرارا اليوم.';return}
        const d=await A.call({action:'brief',data});const j=A.parse(d.result);
        const E=A.E;
        out.innerHTML=j?`<div class="mk-ai-tag">ملخص آلي بالذكاء الاصطناعي، راجعه قبل الاعتماد عليه</div><p><b>${E(j.headline||'')}</b></p>`+(j.priorities&&j.priorities.length?'<h4>الأولويات</h4><ul>'+j.priorities.map(p=>`<li>${E(p)}</li>`).join('')+'</ul>':'')+(j.workload&&j.workload.length?'<h4>توزيع التأخير</h4><ul>'+j.workload.map(p=>`<li>${E(p)}</li>`).join('')+'</ul>':'')+(j.suggestions&&j.suggestions.length?'<h4>اقتراحات</h4><ul>'+j.suggestions.map(p=>`<li>${E(p)}</li>`).join('')+'</ul>':''):E(A.MSG.failed);
        await A.status(true);
      }catch(x){out.textContent=(window.__mkAi.MSG[String(x&&x.message)]||(String(x&&x.message)==='bad_action'?'التحديث على السيرفر لسه ما اتركبش.':window.__mkAi.MSG.failed))}
      e.target.disabled=false;
    });
  }
  try{new MutationObserver(ms=>{for(const m of ms)for(const n of m.addedNodes)if(n&&n.id==='mkBoard'){setTimeout(()=>{try{mount()}catch(e){}},300);return}}).observe(document.body,{childList:true})}catch(e){}
})();
// v10.12 AI case summary (admin and office manager): masked case text is shown first, then sent only after the user confirms. Same switch and daily cap.
;(function(){
  if(window.__mkAiCase)return;window.__mkAiCase=true;
  const d10=v=>String(v||'').slice(0,10);
  const td=()=>{try{return today()}catch(e){return new Date().toISOString().slice(0,10)}};
  const ago=d=>{const x=d10(d);if(!/^\d{4}-\d{2}-\d{2}$/.test(x))return null;return Math.round((new Date(td()+'T00:00:00')-new Date(x+'T00:00:00'))/864e5)};
  function names(c){const a=[];['client','opponent','lawyer','attorney'].forEach(k=>{if(c[k])a.push(c[k])});['clients','opponents'].forEach(k=>{if(Array.isArray(c[k]))c[k].forEach(n=>a.push(n))});return a.map(n=>String(n||'').trim()).filter(n=>n.length>=3)}
  function mk(c){
    const A=window.__mkAi;const extra=names(c);
    const m=t=>{let s=String(t||'');extra.sort((a,b)=>b.length-a.length).forEach(n=>{s=s.split(n).join('[اسم]');n.split(/\s+/).filter(p=>p.length>=4).forEach(p=>{s=s.split(p).join('[اسم]')})});return A.maskText(s).slice(0,200)};
    const hist=(Array.isArray(c.history)?c.history:[]).slice(-8).map(h=>({daysAgo:ago(h.date),subject:m(h.subject),decision:m(h.decision),reason:m(h.reason)}));
    return {caseType:String(c.caseType||'').slice(0,30),subject:m(c.subject),status:c.archived?'مؤرشفة':'جارية',currentSessionDaysFromToday:(function(){const a=ago(c.date);return a==null?null:-a})(),currentResult:m(c.result||c.decision),adjournment:m(c.adjournment),notes:m(c.notes),sessionCount:(Array.isArray(c.history)?c.history.length:0),history:hist};
  }
  function previewText(d){
    const L=[];L.push('نوع القضية: '+(d.caseType||'—'));if(d.subject)L.push('الموضوع: '+d.subject);L.push('الحالة: '+d.status+' | عدد الجلسات السابقة: '+d.sessionCount);
    if(d.currentSessionDaysFromToday!=null)L.push('الجلسة الحالية: '+(d.currentSessionDaysFromToday>=0?'بعد '+d.currentSessionDaysFromToday+' يوم':'منذ '+(-d.currentSessionDaysFromToday)+' يوم'));
    if(d.currentResult)L.push('القرار: '+d.currentResult);if(d.adjournment)L.push('سبب التأجيل: '+d.adjournment);if(d.notes)L.push('ملاحظات: '+d.notes);
    d.history.forEach((h,i)=>L.push((i+1)+') '+(h.daysAgo!=null?'منذ '+h.daysAgo+' يوم: ':'')+[h.subject,h.decision,h.reason].filter(Boolean).join(' | ')));
    return L.join('\n');
  }
  async function ask(idx){
    const A=window.__mkAi;const c=(db.cases||[])[idx];if(!c)return;
    const old=document.getElementById('mkAiCaseDlg');if(old)old.remove();
    const d=mk(c);const ov=document.createElement('div');ov.id='mkAiCaseDlg';ov.dir='rtl';ov.className='mk-ai-dlg';
    ov.innerHTML='<div class="mk-ai-dlg-box"><h3>ملخص القضية بالذكاء الاصطناعي</h3><div class="mk-ai-note">هذا هو النص الوحيد الذي سيُرسل، بعد حذف الأسماء والأرقام المعروفة. راجعه قبل الإرسال. لو ظهر فيه اسم أو رقم، أوقف الإرسال.</div><pre class="mk-ai-pre"></pre><div class="mk-ai-row"><button type="button" class="mk-ai-btn" data-send>إرسال وتلخيص</button> <button type="button" class="btn light" data-close>إغلاق</button></div><div class="mk-ai-out" data-out></div></div>';
    ov.querySelector('pre').textContent=previewText(d);document.body.appendChild(ov);
    ov.addEventListener('click',async e=>{
      if(e.target===ov||e.target.matches('[data-close]')){ov.remove();return}
      if(!e.target.matches('[data-send]'))return;const out=ov.querySelector('[data-out]');e.target.disabled=true;out.textContent='جارٍ التلخيص...';
      try{
        const r=await A.call({action:'case',data:d});const j=A.parse(r.result);const E=A.E;
        out.innerHTML=j?`<div class="mk-ai-tag">ملخص آلي بالذكاء الاصطناعي، راجعه قبل الاعتماد عليه</div><p><b>${E(j.summary||'')}</b></p>`+(j.timeline&&j.timeline.length?'<h4>مسار القضية</h4><ul>'+j.timeline.map(p=>`<li>${E(p)}</li>`).join('')+'</ul>':'')+(j.next_steps&&j.next_steps.length?'<h4>الخطوات المقترحة</h4><ul>'+j.next_steps.map(p=>`<li>${E(p)}</li>`).join('')+'</ul>':'')+(j.watch&&j.watch.length?'<h4>تنبيهات</h4><ul>'+j.watch.map(p=>`<li>${E(p)}</li>`).join('')+'</ul>':''):E(A.MSG.failed);
        await A.status(true);
      }catch(x){const k=String(x&&x.message);out.textContent=A.MSG[k]||(k==='bad_action'?'التحديث على السيرفر لسه ما اتركبش.':A.MSG.failed)}
      e.target.disabled=false;
    });
  }
  async function inject(){
    if(typeof page==='undefined'||page!=='cases')return;
    const A=window.__mkAi;if(!A)return;
    const box=document.querySelector('.v109-detail-actions');if(!box||box.querySelector('[data-mk-aicase]'))return;
    const s=await A.status();if(!s||!s.enabled||!s.canTask)return;
    const b2=document.querySelector('.v109-detail-actions');if(!b2||b2.querySelector('[data-mk-aicase]'))return;
    const b=document.createElement('button');b.type='button';b.className='btn light';b.dataset.mkAicase='1';b.textContent='🤖 ملخص بالذكاء';
    b.onclick=()=>ask(Number(window.caseCompactSelectedIndex));b2.appendChild(b);
  }
  window.__mkAfterRenderExtras=window.__mkAfterRenderExtras||[];
  window.__mkAfterRenderExtras.push(function(){try{inject()}catch(e){}});
})();
// v10.12 AI general check ("فحص شامل", admin only): findings are computed locally; only aggregate counts can be sent to AI, after the admin sees the exact payload.
;(function(){
  if(window.__mkAiAudit)return;window.__mkAiAudit=true;
  const d10=v=>String(v||'').slice(0,10);
  const td=()=>{try{return today()}catch(e){return new Date().toISOString().slice(0,10)}};
  const done=s=>{try{return taskStatusIsCompletedV10(s)}catch(e){return ['تم التنفيذ','منتهي'].includes(s)}};
  const blank=v=>!String(v==null?'':v).trim();
  const daysFrom=d=>{const x=d10(d);if(!/^\d{4}-\d{2}-\d{2}$/.test(x))return null;return Math.round((new Date(td()+'T00:00:00')-new Date(x+'T00:00:00'))/864e5)};
  // key, Arabic label, severity (3 high .. 1 low), where to look
  const DEFS={
    overdueTasks:['مهام متأخرة عن موعدها',3,'متابعة المهام'],
    dueTodayTasks:['مهام مستحقة اليوم',2,'المهام'],
    tasksNoAssignee:['مهام مفتوحة بدون مسؤول',2,'المهام'],
    tasksNoDate:['مهام مفتوحة بدون تاريخ استحقاق',1,'المهام'],
    pendingDecisionSessions:['جلسات مضت ولم يُسجل قرارها',3,'القضايا والجلسات'],
    staleCases:['قضايا جارية آخر جلسة لها قبل أكثر من 60 يوما',2,'القضايا والجلسات'],
    casesNoNumber:['قضايا بدون رقم دعوى',2,'القضايا والجلسات'],
    casesNoCourt:['قضايا بدون محكمة',1,'القضايا والجلسات'],
    casesNoDate:['قضايا جارية بدون تاريخ جلسة',2,'القضايا والجلسات'],
    clientsNoPhone:['موكلون بدون رقم تليفون',2,'العملاء'],
    clientsNoPoa:['موكلون بدون رقم توكيل',1,'العملاء'],
    clientsNoFees:['موكلون بدون أتعاب مسجلة',2,'العملاء'],
    undeliveredAds:['إعلانات لم تُسلّم',2,'الإعلانات'],
    pendingExpenses:['مصروفات موظفين تنتظر الاعتماد',2,'المصروفات'],
    pendingApprovals:['طلبات تنتظر الاعتماد',2,'الاعتمادات']
  };
  function compute(){
    const t0=td(),r={};Object.keys(DEFS).forEach(k=>r[k]=0);
    const tasks=db.tasks||[];
    tasks.forEach(t=>{if(!t||done(t.status))return;const d=d10(t.date);if(d&&d<t0)r.overdueTasks++;if(d===t0)r.dueTodayTasks++;if(blank(t.assignee)&&blank(t.assigneeId))r.tasksNoAssignee++;if(!d)r.tasksNoDate++});
    (db.cases||[]).forEach(c=>{if(!c||c.archived)return;
      let pend=false;try{pend=isPendingDecisionSessionV10(c)}catch(e){}if(pend)r.pendingDecisionSessions++;
      const a=daysFrom(c.date);if(a!=null&&a>60&&!pend)r.staleCases++;
      if(blank(c.number))r.casesNoNumber++;if(blank(c.court))r.casesNoCourt++;if(blank(c.date))r.casesNoDate++});
    (db.clients||[]).forEach(c=>{if(!c)return;if(blank(c.phone)&&blank(c.phone2))r.clientsNoPhone++;if(blank(c.powerOfAttorneyNo))r.clientsNoPoa++;if(blank(c.fees)||Number(c.fees)===0)r.clientsNoFees++});
    (db.announcements||[]).forEach(a=>{if(a&&!a.archived&&!a.delivered)r.undeliveredAds++});
    (db.cloudExpenses||[]).forEach(x=>{if(x&&x.approvalStatus==='pending')r.pendingExpenses++});
    (db.approvalRequests||[]).forEach(x=>{if(x&&x.status==='pending')r.pendingApprovals++});
    r.totals={openTasks:tasks.filter(t=>t&&!done(t.status)).length,activeCases:(db.cases||[]).filter(c=>c&&!c.archived).length,clients:(db.clients||[]).length};
    return r;
  }
  const rows=r=>Object.keys(DEFS).filter(k=>r[k]>0).sort((a,b)=>DEFS[b][1]-DEFS[a][1]||r[b]-r[a]);
  function payload(r){const o={};Object.keys(DEFS).forEach(k=>{o[k]=r[k]});o.openTasks=r.totals.openTasks;o.activeCases=r.totals.activeCases;o.clients=r.totals.clients;return o}
  function html(r){
    const E=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const ks=rows(r);
    return `<div class="pagehead" style="display:flex;gap:10px;align-items:center"><h2 style="margin:0;flex:1">🔍 الفحص الشامل</h2><button type="button" class="btn light" data-close>إغلاق</button></div><div class="mk-ai-note">الفحص يتم داخل التطبيق من بياناتك ولا يُرسل منه شيء. ملخص الإجماليات: ${r.totals.activeCases} قضية جارية، ${r.totals.openTasks} مهمة مفتوحة، ${r.totals.clients} موكل.</div>`+
      (ks.length?'<table style="width:100%"><thead><tr><th>الملاحظة</th><th>العدد</th><th>أين تجدها</th></tr></thead><tbody>'+ks.map(k=>`<tr><td style="${DEFS[k][1]===3?'color:#b3261e;font-weight:800':''}">${E(DEFS[k][0])}</td><td><b>${r[k]}</b></td><td>${E(DEFS[k][2])}</td></tr>`).join('')+'</tbody></table>':'<div class="mk-ai-tag" style="background:#e3f6e8;color:#1b6e3c">لا توجد ملاحظات. البيانات سليمة.</div>')+
      '<div class="mk-ai-box" data-ai></div>';
  }
  async function aiPart(ov,r){
    const A=window.__mkAi;const slot=ov.querySelector('[data-ai]');if(!A||!slot)return;
    const s=await A.status();if(!s||!s.canExpenses||!s.enabled)return;
    const p=payload(r);
    slot.innerHTML='<div class="mk-ai"><div class="mk-ai-head"><b>🤖 تحليل وتوجيه بالذكاء الاصطناعي</b></div><div class="mk-ai-note">هذا هو النص الوحيد الذي سيُرسل: أعداد فقط، بدون أسماء أو أرقام قضايا أو أتعاب.</div><pre class="mk-ai-pre" style="white-space:pre-wrap;background:#f6f8fb;border:1px solid #dbe3ee;border-radius:8px;padding:10px;font-family:inherit;font-size:13px;line-height:1.7"></pre><button type="button" class="mk-ai-btn" data-go>إرسال وتحليل</button><div class="mk-ai-out" data-out></div></div>';
    slot.querySelector('pre').textContent=Object.keys(DEFS).map(k=>DEFS[k][0]+': '+p[k]).join('\n')+'\nقضايا جارية: '+p.activeCases+'\nمهام مفتوحة: '+p.openTasks+'\nموكلون: '+p.clients;
    slot.querySelector('[data-go]').onclick=async e=>{
      const out=slot.querySelector('[data-out]');e.target.disabled=true;out.textContent='جارٍ التحليل...';
      try{
        const d=await A.call({action:'audit',data:p});const j=A.parse(d.result);const E=A.E;
        out.innerHTML=j?`<div class="mk-ai-tag">تحليل آلي بالذكاء الاصطناعي، راجعه قبل الاعتماد عليه</div><p><b>${E(j.headline||'')}</b></p>`+(j.priorities&&j.priorities.length?'<h4>الأولويات</h4><ol>'+j.priorities.map(x=>`<li><b>${E(x.title||'')}</b>${x.why?' - '+E(x.why):''}${x.action?`<br><small>الإجراء: ${E(x.action)}</small>`:''}</li>`).join('')+'</ol>':'')+(j.quick_wins&&j.quick_wins.length?'<h4>إصلاحات سريعة</h4><ul>'+j.quick_wins.map(x=>`<li>${E(x)}</li>`).join('')+'</ul>':''):E(A.MSG.failed);
        await A.status(true);
      }catch(x){const k=String(x&&x.message);out.textContent=A.MSG[k]||(k==='bad_action'?'التحديث على السيرفر لسه ما اتركبش.':A.MSG.failed)}
      e.target.disabled=false;
    };
  }
  function open(){
    if(typeof isAdmin!=='function'||!isAdmin())return;
    let ov=document.getElementById('mkAudit');if(ov)ov.remove();
    ov=document.createElement('div');ov.id='mkAudit';ov.dir='rtl';ov.style.cssText='position:fixed;inset:0;z-index:9000;background:#f5f6f8;overflow:auto;padding:18px';
    const r=compute();ov.innerHTML=html(r);document.body.appendChild(ov);
    ov.addEventListener('click',e=>{if(e.target.matches('[data-close]'))ov.remove()});
    aiPart(ov,r).catch(()=>{});
  }
  window.mkAuditOpen=open;window.__mkAuditCompute=compute;
  function nav(){
    try{const n=document.getElementById('nav');if(!n||typeof currentUser==='undefined'||!currentUser)return;
      let b=n.querySelector('[data-mk="audit"]');
      if(typeof isAdmin!=='function'||!isAdmin()){if(b)b.remove();return}
      if(!b){b=document.createElement('button');b.dataset.mk='audit';b.type='button';b.textContent='🔍 فحص شامل';b.onclick=ev=>{ev.stopPropagation();open()};n.appendChild(b)}}catch(e){}
  }
  window.__mkAfterRenderExtras=window.__mkAfterRenderExtras||[];
  window.__mkAfterRenderExtras.push(function(){try{nav()}catch(e){}});
})();
// v10.13 AI guide + chat (admin only): the audit tells you what to do next and opens the right screen; an admin chat answers from aggregate counters only.
;(function(){
  if(window.__mkAiGuide)return;window.__mkAiGuide=true;
  const E=v=>String(v==null?'':v).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  const PAGES={tasks:'المهام',cases:'القضايا والجلسات',clients:'العملاء',announcements:'الإعلانات',accounts:'المصروفات',approvals:'الاعتمادات'};
  const META={
    overdueTasks:['مهام متأخرة عن موعدها',3,'tasks','راجع كل مهمة متأخرة وحدد موعداً جديداً أو أنهها.'],
    dueTodayTasks:['مهام مستحقة اليوم',2,'tasks','ابدأ بمهام اليوم قبل نهاية اليوم.'],
    tasksNoAssignee:['مهام مفتوحة بدون مسؤول',2,'tasks','حدد مسؤولاً لكل مهمة حتى لا تضيع.'],
    tasksNoDate:['مهام مفتوحة بدون تاريخ استحقاق',1,'tasks','حدد تاريخ استحقاق لكل مهمة.'],
    pendingDecisionSessions:['جلسات مضت ولم يُسجل قرارها',3,'cases','سجل قرار كل جلسة منتهية ثم تاريخ الجلسة القادمة.'],
    staleCases:['قضايا جارية آخر جلسة لها قبل أكثر من 60 يوماً',2,'cases','راجع القضايا الساكنة وحدد موقفها.'],
    casesNoNumber:['قضايا بدون رقم دعوى',2,'cases','أكمل رقم الدعوى لكل قضية.'],
    casesNoCourt:['قضايا بدون محكمة',1,'cases','أكمل المحكمة لكل قضية.'],
    casesNoDate:['قضايا جارية بدون تاريخ جلسة',2,'cases','حدد تاريخ الجلسة القادمة لكل قضية جارية.'],
    clientsNoPhone:['موكلون بدون رقم تليفون',2,'clients','أضف رقم تليفون لكل موكل.'],
    clientsNoPoa:['موكلون بدون رقم توكيل',1,'clients','أكمل رقم التوكيل.'],
    clientsNoFees:['موكلون بدون أتعاب مسجلة',2,'clients','سجل الأتعاب المتفق عليها.'],
    undeliveredAds:['إعلانات لم تُسلّم',2,'announcements','تابع تسليم الإعلانات المسجلة.'],
    pendingExpenses:['مصروفات موظفين تنتظر الاعتماد',2,'accounts','اعتمد أو ارفض المصروفات المعلقة.'],
    pendingApprovals:['طلبات تنتظر الاعتماد',2,'approvals','راجع طلبات الاعتماد المعلقة.']
  };
  const ST='white-space:pre-wrap;background:#f6f8fb;border:1px solid #dbe3ee;border-radius:8px;padding:10px;font-family:inherit;font-size:13px;line-height:1.7';
  const BT='border:1px solid #dbe3ee;background:#fff;border-radius:8px;padding:6px 10px;font-family:inherit;cursor:pointer';
  function compute(){try{return (window.__mkAuditCompute&&window.__mkAuditCompute())||{}}catch(e){return {}}}
  function findings(){const c=compute();return Object.keys(META).map(k=>({k,label:META[k][0],sev:META[k][1],page:META[k][2],action:META[k][3],n:Number(c[k]||0)})).filter(x=>x.n>0).sort((a,b)=>b.sev-a.sev||b.n-a.n)}
  function jump(p){try{if(!PAGES[p])return;if(typeof isAdmin==='function'&&!isAdmin())return;page=p;if(typeof render==='function')render();const ov=document.getElementById('mkAudit');if(ov)ov.remove();const ch=document.getElementById('mkAiChat');if(ch)ch.remove()}catch(e){}}
  function counts(){const c=compute(),o={};Object.keys(META).forEach(k=>o[k]=Number(c[k]||0));return o}

  function html(f){
    const first=f[0];
    const head=first?`<div style="background:#fff7e6;border:1px solid #f0d9a8;border-radius:10px;padding:12px;margin:0 0 12px"><b>ابدأ بـ: ${E(first.label)} (${first.n})</b><div style="margin-top:6px">${E(first.action)}</div><button type="button" data-go="${E(first.page)}" style="${BT};margin-top:8px">افتح ${E(PAGES[first.page])}</button></div>`
      :'<div style="background:#eafaf0;border:1px solid #bfe6cd;border-radius:10px;padding:12px;margin:0 0 12px"><b>لا توجد ملاحظات الآن.</b> كل الأرقام المفحوصة سليمة.</div>';
    const rows=f.map(x=>`<tr><td>${E(x.label)}</td><td style="text-align:center">${x.n}</td><td>${E(x.action)}</td><td style="text-align:center"><button type="button" data-go="${E(x.page)}" style="${BT}">افتح</button></td></tr>`).join('');
    return `<div class="pagehead" style="display:flex;gap:10px;align-items:center"><h2 style="margin:0;flex:1">🔍 الفحص الشامل</h2><button type="button" data-close style="border:1px solid #dbe3ee;background:#fff;border-radius:8px;padding:8px 14px;font-family:inherit;cursor:pointer">إغلاق</button></div>
      <div class="mk-ai-note" style="margin:10px 0;color:#4a5568">الفحص يتم داخل التطبيق من بياناتك، ولا يُرسل منه شيء. ما يُرسل للذكاء الاصطناعي أرقام إجمالية فقط، وبعد ما تشوفها.</div>
      ${head}
      ${f.length?`<table style="width:100%;background:#fff;border-collapse:collapse"><thead><tr><th>الملاحظة</th><th>العدد</th><th>الإجراء المقترح</th><th>الانتقال</th></tr></thead><tbody>${rows}</tbody></table>`:''}
      <div data-ai style="margin-top:14px;background:#fff;border:1px solid #dbe3ee;border-radius:10px;padding:12px"></div>`;
  }

  function aiPart(ov,f){
    const slot=ov.querySelector('[data-ai]');if(!slot)return;
    const payload={action:'audit',data:counts()};
    slot.innerHTML=`<h3 style="margin:0 0 8px">تحليل وترتيب أولويات</h3><div style="color:#4a5568;font-size:13px;margin-bottom:8px">الأرقام التي ستُرسل (بدون أسماء أو أرقام قضايا أو أتعاب):</div><pre style="${ST}">${E(JSON.stringify(payload))}</pre><button type="button" data-send style="${BT}">إرسال وتحليل</button><div data-out style="margin-top:10px"></div>`;
    slot.querySelector('[data-send]').onclick=async e=>{
      const A=window.__mkAi;if(!A)return;
      const out=slot.querySelector('[data-out]');e.target.disabled=true;out.textContent='جارٍ التحليل...';
      try{
        const d=await A.call(payload);const j=A.parse(d.result);const X=A.E;
        const acts=(j&&Array.isArray(j.actions)?j.actions:[]).filter(a=>a&&PAGES[a.page]).slice(0,4);
        out.innerHTML=j?`<div class="mk-ai-tag">تحليل آلي، راجعه قبل الاعتماد عليه</div><p><b>${X(j.headline||'')}</b></p>`+(j.priorities&&j.priorities.length?'<h4>الأولويات</h4><ol>'+j.priorities.map(x=>`<li><b>${X(x.title||'')}</b>${x.why?' - '+X(x.why):''}${x.action?`<br><small>الإجراء: ${X(x.action)}</small>`:''}</li>`).join('')+'</ol>':'')+(acts.length?'<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">'+acts.map(a=>`<button type="button" data-go="${X(a.page)}" style="${BT}">${X(a.label||PAGES[a.page])}</button>`).join('')+'</div>':'')+(j.quick_wins&&j.quick_wins.length?'<h4>إصلاحات سريعة</h4><ul>'+j.quick_wins.map(x=>`<li>${X(x)}</li>`).join('')+'</ul>':''):X(A.MSG.failed);
        await A.status(true);
      }catch(x){const k=String(x&&x.message);out.textContent=A.MSG[k]||(k==='bad_action'?'التحديث على السيرفر لسه ما اتركبش.':A.MSG.failed)}
      e.target.disabled=false;
    };
  }

  function open(){
    if(typeof isAdmin!=='function'||!isAdmin())return;
    let ov=document.getElementById('mkAudit');if(ov)ov.remove();
    const f=findings();
    ov=document.createElement('div');ov.id='mkAudit';ov.dir='rtl';ov.style.cssText='position:fixed;inset:0;z-index:9000;background:#f5f6f8;overflow:auto;padding:18px';
    ov.innerHTML=html(f);document.body.appendChild(ov);
    ov.addEventListener('click',e=>{
      if(e.target.matches('[data-close]')){ov.remove();return}
      const b=e.target.closest('[data-go]');if(b){jump(b.getAttribute('data-go'))}
    });
    aiPart(ov,f);
  }

  const CHAT=[];
  function chatHtml(){
    const msgs=CHAT.map(m=>m.role==='me'
      ?`<div style="align-self:flex-end;background:#e8f0fe;border-radius:12px;padding:8px 12px;max-width:80%">${E(m.text)}</div>`
      :`<div style="align-self:flex-start;background:#fff;border:1px solid #dbe3ee;border-radius:12px;padding:8px 12px;max-width:85%"><div style="white-space:pre-wrap">${E(m.text)}</div>${(m.actions&&m.actions.length)?'<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">'+m.actions.map(a=>`<button type="button" data-go="${E(a.page)}" style="${BT}">${E(a.label||PAGES[a.page])}</button>`).join('')+'</div>':''}</div>`).join('');
    return `<div style="display:flex;align-items:center;gap:10px;margin-bottom:8px"><b style="flex:1">💬 اسأل الذكاء</b><button type="button" data-close style="${BT}">إغلاق</button></div>
      <div style="color:#4a5568;font-size:13px;margin-bottom:8px">يرد من إجماليات البرنامج فقط (أرقام بدون أسماء أو أتعاب). سؤالك والأرقام هي ما يُرسل.</div>
      <div data-msgs style="display:flex;flex-direction:column;gap:8px;min-height:120px;max-height:52vh;overflow:auto;background:#f5f6f8;border-radius:10px;padding:10px">${msgs||'<div style="color:#8a94a6">اكتب سؤالك: مثلاً «أبدأ بإيه النهارده؟» أو «إيه أكتر حاجة مضيّعاني؟»</div>'}</div>
      <div style="display:flex;gap:8px;margin-top:10px"><input data-q placeholder="اكتب سؤالك..." style="flex:1;border:1px solid #dbe3ee;border-radius:8px;padding:10px;font-family:inherit"><button type="button" data-send style="${BT}">إرسال</button></div>
      <div data-err style="color:#b42318;font-size:13px;margin-top:6px"></div>`;
  }
  function openChat(){
    if(typeof isAdmin!=='function'||!isAdmin())return;
    let ov=document.getElementById('mkAiChat');if(ov)ov.remove();
    ov=document.createElement('div');ov.id='mkAiChat';ov.dir='rtl';ov.style.cssText='position:fixed;inset:0;z-index:9100;background:rgba(15,23,42,.35);display:flex;align-items:flex-end;justify-content:flex-start;padding:16px';
    const panel=document.createElement('div');panel.style.cssText='background:#fff;border-radius:14px;padding:14px;width:min(520px,96vw);box-shadow:0 12px 40px rgba(0,0,0,.25)';
    panel.innerHTML=`<div data-body>${chatHtml()}</div>`;ov.appendChild(panel);document.body.appendChild(ov);
    const send=async()=>{
      const inp=panel.querySelector('[data-q]');const q=String(inp&&inp.value||'').trim();const err=panel.querySelector('[data-err]');if(err)err.textContent='';
      if(!q)return;if(q.length>500){if(err)err.textContent='السؤال طويل جداً (500 حرف كحد أقصى).';return}
      const A=window.__mkAi;if(!A)return;
      CHAT.push({role:'me',text:q});inp.value='';panel.querySelector('[data-body]').innerHTML=chatHtml();
      const payload={action:'chat',data:{q:q,...counts()}};
      try{
        const d=await A.call(payload);const j=A.parse(d.result);
        if(!j||!j.answer){CHAT.push({role:'ai',text:A.MSG.failed});}
        else{const acts=(Array.isArray(j.actions)?j.actions:[]).filter(a=>a&&PAGES[a.page]).slice(0,3).map(a=>({page:a.page,label:a.label||PAGES[a.page]}));CHAT.push({role:'ai',text:String(j.answer),actions:acts})}
        await A.status(true);
      }catch(x){const k=String(x&&x.message);CHAT.push({role:'ai',text:A.MSG[k]||(k==='bad_action'?'التحديث على السيرفر لسه ما اتركبش.':A.MSG.failed)})}
      panel.querySelector('[data-body]').innerHTML=chatHtml();
      const box=panel.querySelector('[data-msgs]');if(box)box.scrollTop=box.scrollHeight;
    };
    ov.addEventListener('click',e=>{
      if(e.target.matches('[data-close]')||e.target===ov){ov.remove();return}
      const b=e.target.closest('[data-go]');if(b){jump(b.getAttribute('data-go'));return}
      if(e.target.closest('[data-send]'))send();
    });
    ov.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('[data-q]')){e.preventDefault();send()}});
  }

  window.mkAuditOpen=open;window.mkAiChatOpen=openChat;
  window.__mkAiGuideFindings=findings;
  function bind(){
    try{
      const n=document.getElementById('nav');if(!n||typeof currentUser==='undefined'||!currentUser)return;
      if(typeof isAdmin!=='function'||!isAdmin()){return}
      let b=n.querySelector('[data-mk="audit"]');
      if(!b){b=document.createElement('button');b.dataset.mk='audit';b.type='button';b.textContent='🔍 فحص شامل';n.appendChild(b)}
      b.onclick=ev=>{ev.stopPropagation();open()};
      let c=n.querySelector('[data-mk="aichat"]');
      if(!c){c=document.createElement('button');c.dataset.mk='aichat';c.type='button';c.textContent='💬 اسأل الذكاء';n.appendChild(c)}
      c.onclick=ev=>{ev.stopPropagation();openChat()};
    }catch(e){}
  }
  window.__mkAfterRenderExtras=window.__mkAfterRenderExtras||[];
  window.__mkAfterRenderExtras.push(function(){try{bind()}catch(e){}});
})();
// v10.13 finance doors: one money home (حسابات المكتب) with clear doors, and income has a single entry point.
;(function(){
  if(window.__mkFinDoors)return;window.__mkFinDoors=true;
  const isAdm=()=>{try{return typeof isAdmin==='function'&&isAdmin()}catch(e){return false}};
  const canManage=()=>{try{return typeof canManageOffice==='function'&&canManageOffice()}catch(e){return false}};
  const isEmp=()=>{try{return typeof isEmployee==='function'&&isEmployee()}catch(e){return false}};
  const BT='border:1px solid #dbe3ee;background:#fff;border-radius:8px;padding:7px 12px;font-family:inherit;cursor:pointer';
  function forceHidden(el){
    try{
      if(!el)return;
      if(el.style.getPropertyValue('display')!=='none'||el.style.getPropertyPriority('display')!=='important')el.style.setProperty('display','none','important');
    }catch(e){}
  }
  function hideOne(sel){
    try{ forceHidden(document.querySelector('#nav '+sel)); }catch(e){}
  }
  function hideNav(){ hideOne('[data-page="income"]'); hideOne('[data-page="clientfees"]'); if(!canManage()) hideOne('[data-page="officeAccounts"]'); if(!isAdm()&&!isEmp()) hideOne('[data-page="payroll"]'); }
  function watchNav(){
    try{
      const nav=document.getElementById('nav'); if(!nav||nav.__mkFinWatch)return; nav.__mkFinWatch=true;
      var queued=false;
      new MutationObserver(function(){if(queued)return;queued=true;var run=function(){queued=false;hideNav();};try{requestAnimationFrame(run);}catch(e){setTimeout(run,16);}}).observe(nav,{childList:true,subtree:true,attributes:true,attributeFilter:['style','class']});
    }catch(e){}
  }
  function decorate(){
    try{
      if(typeof page==='undefined'||page!=='officeAccounts')return;
      const head=document.querySelector('#app .pagehead'); if(!head)return;
      const actions=head.querySelector('.actions'); if(!actions)return;
      if(!actions.querySelector('[data-mk-doors]')){
        const row=document.createElement('div'); row.setAttribute('data-mk-doors','1');
        row.style.cssText='display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px';
        const mk=(label,pg,show)=>{ if(!show)return; const b=document.createElement('button'); b.type='button'; b.className='btn light'; b.style.cssText=BT; b.textContent=label;
          b.onclick=ev=>{ev.stopPropagation();try{page=pg;render()}catch(e){}}; row.appendChild(b); };
        mk('📥 دفتر الوارد','income',isAdm());
        mk('🧾 مصروفات الشغل','accounts',true);
        mk('💰 رواتب وبونص','payroll',isAdm());
        actions.insertBefore(row,actions.firstChild);
      }
      const mv=[...actions.querySelectorAll('button')].find(b=>/تسجيل حركة مالية/.test(b.textContent));
      if(mv){
        if(isAdm()&&!actions.querySelector('[data-mk-income]')){
          const ib=document.createElement('button'); ib.type='button'; ib.className='btn goldbtn'; ib.setAttribute('data-mk-income','1'); ib.textContent='+ تسجيل وارد';
          ib.onclick=ev=>{ev.stopPropagation();try{openForm('income')}catch(e){}};
          actions.insertBefore(ib,mv);
        }
        mv.textContent='+ تسجيل منصرف';
        mv.onclick=ev=>{ev.stopPropagation();try{openForm('transaction')}catch(e){}};
      }
    }catch(e){}
  }
  // The money-movement form records spending only; income goes through the income form (duplicate guard + void log).
  try{
    const orig=window.openForm;
    if(typeof orig==='function'&&!orig.__mkFinWrapped){
      const wrapped=function(t){
        const r=orig.apply(this,arguments);
        try{
          if(t==='transaction'){
            const sel=document.querySelector('#formFields select[name="kind"]');
            if(sel){ const opt=[...sel.options].find(o=>String(o.value||o.textContent).trim()==='وارد'); if(opt)opt.remove(); sel.value='منصرف'; }
          }
        }catch(e){}
        return r;
      };
      wrapped.__mkFinWrapped=true; window.openForm=wrapped;
    }
  }catch(e){}
  function run(){try{watchNav();hideNav();decorate()}catch(e){}}
  window.__mkFinHideNav=hideNav;
  window.__mkAfterRenderExtras=window.__mkAfterRenderExtras||[];
  window.__mkAfterRenderExtras.push(run);
  setTimeout(run,600); setTimeout(run,2000);
})();
// v10.13 nav hubs: merge sections into tabbed pages, and fix the header role label, the header
// avatar and the office-manager finance tiles. UI only: no data model, no RLS, no version change.
;(function(){
  if(window.__mkNavHubs)return;window.__mkNavHubs=true;
  const isAdm=()=>{try{return typeof isAdmin==='function'&&isAdmin()}catch(e){return false}};
  const canManage=()=>{try{return typeof canManageOffice==='function'&&canManageOffice()}catch(e){return false}};
  const BTN='border:1px solid #dbe3ee;background:#fff;color:#243447;border-radius:8px;padding:7px 12px;font-family:inherit;cursor:pointer';
  const BTNA='border:1px solid #c6a15b;background:#c6a15b;color:#14283f;border-radius:8px;padding:7px 12px;font-family:inherit;font-weight:bold;cursor:pointer';
  // clientfees is retired in v10 (the app redirects it to clients), so the fees screen is the
  // admin-only overview page. Legal calculator stays on its own for staff, who have no reports page.
  const canEnum=()=>{try{return typeof canViewEnumerations==='function'&&canViewEnumerations()}catch(e){return false}};
  const HUBS=[
    {id:'clientsHub',label:'العملاء والتوكيلات',show:()=>true,
     tabs:()=>{const t=[['clients','العملاء'],['poa','التوكيلات']];if(canManage()){t.push(['crm','العملاء المحتملون']);t.push(['crmBoard','لوحة المراحل']);}return t;}},
    {id:'annHub',label:'المهام والإعلانات',show:()=>true,
     tabs:()=>{const t=[['tasks','المهام الإدارية'],['announcements','الإعلانات']];if(canEnum())t.push(['enumerations','أرقام الحصر']);return t;}},
    {id:'teamHub',label:'الفريق',show:()=>true,
     tabs:()=>{const t=[['employees','شركاء النجاح'],['achievements','الإنجازات']];if(isAdm())t.push(['staffAdmin','الحسابات والصلاحيات']);return t;}},
    {id:'logHub',label:'السجل والأرشيف',show:()=>true,
     tabs:()=>[['archive','الأرشيف'],['auditTrail','سجل النشاطات']]},
    {id:'reportsHub',label:'التقارير والإحصائيات',show:()=>canManage(),
     tabs:()=>[['reports','التقارير'],['legalCalculator','حاسبة الرسوم والفوائد']]}
  ];
  const BASE_REPLACED=['clients','crm','crmBoard','tasks','announcements','enumerations','employees','achievements','staffAdmin','archive','auditTrail','reports'];
  function replaced(){return canManage()?BASE_REPLACED.concat(['legalCalculator']):BASE_REPLACED.slice();}
  function hubFor(pg){
    for(const h of HUBS){ if(!h.show())continue; if(h.tabs().some(function(t){return t[0]===pg}))return h; }
    return null;
  }
  function forceHidden(el){
    try{
      if(!el)return;
      if(el.style.getPropertyValue('display')!=='none'||el.style.getPropertyPriority('display')!=='important')el.style.setProperty('display','none','important');
    }catch(e){}
  }
  function hideOne(sel){
    try{ forceHidden(document.querySelector('#nav '+sel)); }catch(e){}
  }
  // Bug A: the stylesheet forces .nav button{display:flex!important}, which beats a plain inline
  // display:none, so items the app means to hide stay visible. Force every such item back to hidden.
  function fixHidden(){
    try{
      const nav=document.getElementById('nav');if(!nav)return;
      nav.querySelectorAll('button').forEach(function(b){
        if(b.style.getPropertyValue('display')==='none'&&b.style.getPropertyPriority('display')!=='important')b.style.setProperty('display','none','important');
      });
    }catch(e){}
  }
  function hideNav(){
    replaced().forEach(function(p){hideOne('[data-page="'+p+'"]')});
    HUBS.forEach(function(h){if(!h.show())hideOne('[data-page="'+h.id+'"]')});
    fixHidden();
  }
  function buildNav(){
    try{
      const nav=document.getElementById('nav');if(!nav)return;
      HUBS.forEach(function(h){
        let b=nav.querySelector('[data-page="'+h.id+'"]');
        if(!b){
          b=document.createElement('button');b.type='button';b.dataset.page=h.id;b.textContent=h.label;
          const tabs=h.tabs().map(function(t){return t[0]});
          let anchor=null;
          for(const p of replaced()){ if(tabs.indexOf(p)<0)continue; const el=nav.querySelector('[data-page="'+p+'"]'); if(el){anchor=el;break;} }
          if(anchor&&anchor.parentNode===nav)nav.insertBefore(b,anchor);else nav.appendChild(b);
        }
        b.style.display=h.show()?'':'none';
        b.onclick=function(ev){
          ev.preventDefault();ev.stopPropagation();
          if(!h.show()){try{alert('هذا القسم غير متاح لهذا الحساب.')}catch(e){}return;}
          openPage(h.tabs()[0][0]);
        };
      });
    }catch(e){}
  }
  // Some screens (CRM prospects, pipeline board) are painted by their own module through a click
  // handler on their original nav button, not by render(). A hub tab presses that button when it
  // still exists, and only falls back to page+render for screens render() knows about.
  function openPage(pg){
    try{
      const nav=document.getElementById('nav');
      const b=nav&&nav.querySelector('[data-page="'+pg+'"]');
      if(b){b.click();return true}
    }catch(e){}
    try{page=pg;render();return true}catch(e){return false}
  }
  function tabStrip(){
    try{
      const cur=(typeof page!=='undefined')?page:'';
      const h=hubFor(cur);if(!h)return;
      if(h.tabs().length<2)return;
      const app=document.getElementById('app');if(!app)return;
      if(app.querySelector('[data-mk-hubtabs]'))return;
      const row=document.createElement('div');row.setAttribute('data-mk-hubtabs','1');
      row.style.cssText='display:flex;gap:8px;flex-wrap:wrap;margin:0 0 14px';
      h.tabs().forEach(function(t){
        const b=document.createElement('button');b.type='button';
        b.style.cssText=(t[0]===cur?BTNA:BTN);b.textContent=t[1];
        b.onclick=function(ev){ev.stopPropagation();openPage(t[0])};
        row.appendChild(b);
      });
      app.insertBefore(row,app.firstChild);
    }catch(e){}
  }
  function markActive(){
    try{
      const nav=document.getElementById('nav');if(!nav)return;
      const cur=(typeof page!=='undefined')?page:'';
      const cur2=hubFor(cur);
      HUBS.forEach(function(h){
        const b=nav.querySelector('[data-page="'+h.id+'"]');if(!b)return;
        b.classList.toggle('active',!!cur2&&cur2.id===h.id);
      });
    }catch(e){}
  }
  function ensureCss(){
    try{
      if(document.getElementById('mk-hubs-css'))return;
      const st=document.createElement('style');st.id='mk-hubs-css';
      st.textContent='.mk-staff .top-user .avatar img{display:none!important}'
        +'.mk-staff .top-user .avatar{display:flex!important;align-items:center!important;justify-content:center!important;background:#c6a15b!important;color:#14283f!important;font-weight:bold!important;font-size:17px!important;overflow:hidden}'
        +'.mk-staff .top-user .avatar::after{content:var(--mk-ini,"•")}';
      document.head.appendChild(st);
    }catch(e){}
  }
  // Bug B: the header label is hardcoded to "المدير الرئيسي" and the avatar is the owner's photo,
  // so every employee saw the boss's title and picture. Show the real role and their initial.
  function fixHeader(){
    try{
      if(typeof currentUser==='undefined'||!currentUser)return;
      const role=currentUser.role;
      const root=document.documentElement;
      const staff=role!=='admin';
      if(staff){root.classList.add('mk-staff');const ini=String(currentUser.name||'').trim().slice(0,1)||'•';root.style.setProperty('--mk-ini','"'+ini+'"');}
      else root.classList.remove('mk-staff');
      const nm=document.getElementById('topUserName');if(!nm)return;
      const box=nm.parentElement;if(!box)return;
      const want=role==='admin'?'المدير الرئيسي':role==='office_manager'?'مديرة المكتب':'موظف';
      const sm=box.querySelector('small');
      if(sm&&sm.textContent!==want)sm.textContent=want;
    }catch(e){}
  }
  // Bug C: income tiles are always zero for anyone but the admin, because income is not loaded for
  // them. Hide the two income tiles on the accounts page so a manager never reads it as "no income".
  function fixFinanceTiles(){
    try{
      if(typeof page==='undefined'||page!=='officeAccounts')return;
      if(isAdm())return;
      const app=document.getElementById('app');if(!app)return;
      app.querySelectorAll('.card,.panel,.stat').forEach(function(el){
        const t=el.textContent||'';
        if(t.indexOf('إجمالي الوارد')>=0||t.indexOf('رصيد المكتب')>=0)el.style.setProperty('display','none','important');
      });
      app.querySelectorAll('button').forEach(function(b){
        if((b.textContent||'').trim()==='الوارد')b.style.setProperty('display','none','important');
      });
    }catch(e){}
  }
  // Pages that rebuild #app themselves (lists) drop the strip, so watch the container.
  function watchApp(){
    try{
      const app=document.getElementById('app');if(!app||app.__mkHubWatch)return;app.__mkHubWatch=true;
      new MutationObserver(function(){try{if(!app.querySelector('[data-mk-hubtabs]'))tabStrip();if(!app.querySelector('[data-mk-courts]'))courtStrip();}catch(e){}}).observe(app,{childList:true});
    }catch(e){}
  }
  function watchHeader(){
    try{
      const h=document.querySelector('header.top')||document.querySelector('.top-user');if(!h||h.__mkHubHdr)return;h.__mkHubHdr=true;
      new MutationObserver(function(){try{fixHeader()}catch(e){}}).observe(h,{childList:true,subtree:true});
    }catch(e){}
  }
  // Payroll: no second "الرواتب والبونص" item in the sidebar. Admin and office manager reach the
  // page from the الحسابات door only; employees keep the item, that is where they ask for a bonus.
  function hidePayrollNav(){
    try{
      const role=(typeof currentUser!=='undefined'&&currentUser)?currentUser.role:'';
      if(role==='employee')return;
      hideOne('[data-page="payroll"]');
    }catch(e){}
  }
  function wrapPayrollNav(){
    try{
      if(typeof window.addPayrollNav!=='function'||window.addPayrollNav.__mkWrapped)return;
      const prev=window.addPayrollNav;
      const w=function(){prev.apply(this,arguments);hidePayrollNav()};
      w.__mkWrapped=true;window.addPayrollNav=w;
    }catch(e){}
  }
  function watchNav(){
    try{
      const nav=document.getElementById('nav');if(!nav||nav.__mkPayWatch)return;nav.__mkPayWatch=true;
      new MutationObserver(function(){try{hidePayrollNav()}catch(e){}}).observe(nav,{childList:true});
    }catch(e){}
  }
  // The dashboard quick tile is labelled "الرواتب والبونص" but opens the staff page, which is a tab
  // inside الفريق now. Rename it so one label does not point at two screens.
  function fixQuickTile(){
    try{
      if(typeof page==='undefined'||page!=='dashboard')return;
      document.querySelectorAll('#app .quick-tile').forEach(function(b){
        if((b.textContent||'').indexOf('الرواتب والبونص')>=0){const t=b.querySelector('b');if(t)t.textContent='شركاء النجاح';}
      });
    }catch(e){}
  }
  // Hany asked for each court to have its own two buttons: إعلانات and أرقام حصر. Both screens already
  // keep a court field, so this strip only groups what is already loaded and switches the tab with the
/* ===== Task details + print (added Nov 27) ===== */
;(function(){
 const WITH_DETAILS=true,WITH_PRINT=true;
 const X=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const norm=s=>String(s==null?'':s).replace(/\s+/g,' ').trim();
 const lst=v=>(Array.isArray(v)?v:[v]).filter(Boolean).join('، ');
 const clientsOf=x=>lst(Array.isArray(x.clients)&&x.clients.length?x.clients:[x.client]);
 function annFor(x){if(x.source!=='الإعلانات')return null;const m=/رقم\s+(.+)$/.exec(String(x.task||''));const n=m?m[1].trim():'';return (db.announcements||[]).find(a=>a&&String(a.number||'—')===n&&(a.court||'')===(x.court||'')&&(a.client||'')===(x.client||''))||null}
 function caseFor(x){const id=x.sourceCaseId;const all=[...(db.cases||[]),...(db.caseArchive||[])];if(id)return all.find(c=>c&&String(c.caseId||c.id||'')===String(id))||null;if(x.source==='جلسة الغد')return (db.cases||[]).find(c=>c&&c.court===x.court&&c.client===x.client&&c.date===x.date)||null;return null}
 function sections(x){
  const a=annFor(x),c=caseFor(x),S=[];
  const add=(arr,l,v)=>{v=norm(Array.isArray(v)?lst(v):v);if(v)arr.push([l,v])};
  const t=[];add(t,'المهمة',x.task);add(t,'التصنيف',x.kind);add(t,'تاريخ الاستحقاق',x.date);add(t,'الأولوية',x.priority);add(t,'الحالة',x.status);add(t,'المسؤول',x.assignee);add(t,'المصدر',x.source||'يدوي');
  if(!a&&!c){add(t,'الموكل',clientsOf(x));add(t,'الفرع',x.branch);add(t,'المحكمة',x.court);add(t,'رقم القضية',x.caseNumber);add(t,'نوع القضية',x.caseType);add(t,'الموضوع',x.subject);add(t,'الدائرة',x.circuit);add(t,'المقر',x.venue);add(t,'الرول',x.roll);add(t,'تاريخ الجلسة',x.sessionDate)}
  add(t,'ملاحظات',x.notes||x.note);add(t,'تاريخ الإنجاز',x.completionDate);add(t,'ما تم',x.completionNote);
  S.push(['بيانات المهمة',t]);
  if(a){const s=[];add(s,'رقم الإعلان',a.number);add(s,'نوع الإعلان',a.kind);add(s,'الموكل',a.client);add(s,'الفرع',a.branch);add(s,'المحكمة',a.court);add(s,'المحضرون',a.bailiff);add(s,'تاريخ التسليم للمحضرين',a.deliveryDate);add(s,'تاريخ الجلسة',a.session);add(s,'تاريخ الاستلام الفعلي',a.receivedDate);add(s,'من استلم الإعلان',a.receivedBy);add(s,'ملاحظات',a.notes);S.push(['بيانات الإعلان',s])}
  if(c){const s=[];add(s,'الموكلون',Array.isArray(c.clients)&&c.clients.length?c.clients:c.client);add(s,'صفة الموكل',c.clientRole);add(s,'الخصوم',Array.isArray(c.opponents)&&c.opponents.length?c.opponents:c.opponent);add(s,'المحكمة',c.court);add(s,'رقم القضية',c.number);add(s,'نوع القضية',c.caseType);add(s,'الموضوع',c.subject);add(s,'الدائرة',c.circuit);add(s,'المقر',c.venue);add(s,'الرول',c.roll);add(s,'تاريخ الجلسة',c.date);add(s,'الإجراء المطلوب',c.action);add(s,'نتيجة / قرار الجلسة',c.result);add(s,'المسؤول',c.assignee);add(s,'الفرع',c.branch);add(s,'ملاحظات',c.notes);S.push(['بيانات القضية / الجلسة',s])}
  return S;
 }
 const gridHtml=S=>S.map(([h,r])=>`<div class="mkd-sec"><h3>${X(h)}</h3><div class="mkd-grid">${r.map(([l,v])=>`<div class="mkd-f"><span>${X(l)}</span><b>${X(v)}</b></div>`).join('')}</div></div>`).join('');
 const CSS=`.mkd-sec{margin:0 0 12px}.mkd-sec h3{margin:0 0 6px;font-size:14px;color:#8a6a1f;border-bottom:1px solid #e3d3a8;padding-bottom:3px}.mkd-grid{display:grid;grid-template-columns:1fr 1fr;gap:6px 14px}.mkd-f{display:flex;gap:6px;font-size:13px;line-height:1.7}.mkd-f span{color:#6b7a8c;min-width:105px}.mkd-f b{font-weight:600;color:#17283b;word-break:break-word}`;
 let LIST=[];
 function key(date,task,client){return [date,task,client].map(norm).join('|')}
 function decorate(){
  const folders=document.querySelectorAll('.task-folder');if(!folders.length)return;
  let list=[];try{list=tasks()||[]}catch(_){return}
  LIST=list;const used=new Set();
  folders.forEach(f=>{
   f.querySelectorAll('tbody tr').forEach(tr=>{
    const act=tr.querySelector('td.task-row-actions');if(!act)return;
    const date=tr.children[0]?.textContent,task=tr.querySelector('.tasks-task-cell b')?.textContent,client=tr.children[2]?.textContent;
    const k=key(date,task,client);let idx=-1;
    for(let i=0;i<list.length;i++){if(used.has(i))continue;const x=list[i];if(key(x.date||'—',x.task||'—',clientsOf(x)||'—')===k){idx=i;break}}
    if(idx<0)return;used.add(idx);tr.dataset.mkTask=idx;
    if(WITH_DETAILS&&!act.querySelector('.mk-det-btn')){const b=document.createElement('button');b.type='button';b.className='btn light mk-det-btn';b.textContent='تفاصيل';b.onclick=()=>window.mkTaskDetails(idx);act.prepend(b)}
   });
   if(WITH_PRINT){const box=f.querySelector('.task-folder-content');if(box&&!box.querySelector('.mk-print-bar')){const d=document.createElement('div');d.className='mk-print-bar';d.style.cssText='display:flex;justify-content:flex-start;padding:6px 0';const b=document.createElement('button');b.type='button';b.className='btn light';b.textContent='🖨 طباعة مهام هذا المكان بكل التفاصيل';b.onclick=()=>window.mkPrintTasks(f);d.append(b);box.prepend(d)}}
  });
 }
 window.mkTaskDetails=function(idx){
  const x=LIST[idx];if(!x)return;document.getElementById('mkTaskDetailsModal')?.remove();
  const o=document.createElement('div');o.id='mkTaskDetailsModal';o.style.cssText='position:fixed;inset:0;z-index:10050;background:rgba(10,20,35,.6);display:flex;align-items:flex-start;justify-content:center;padding:4vh 12px;overflow:auto';
  o.innerHTML=`<style>${CSS}@media(max-width:640px){.mkd-grid{grid-template-columns:1fr}}</style><div dir="rtl" style="width:min(820px,100%);background:var(--bg,#fff);border-radius:14px;padding:18px;box-shadow:0 20px 60px #0005"><div style="display:flex;justify-content:space-between;gap:10px;align-items:center;margin-bottom:12px"><h2 style="margin:0;font-size:18px">تفاصيل المهمة</h2><span><button class="btn light" type="button" data-p>🖨 طباعة</button> <button class="btn danger" type="button" data-c>إغلاق ×</button></span></div>${gridHtml(sections(x))}</div>`;
  document.body.append(o);o.querySelector('[data-c]').onclick=()=>o.remove();o.addEventListener('click',e=>{if(e.target===o)o.remove()});
  o.querySelector('[data-p]').onclick=()=>printDoc('تفاصيل مهمة',[{name:'',rows:[x]}],null);
 };
 function printDoc(title,groups,sub){
  const blocks=groups.map(g=>{const name=g.name,rows=g.rows;return `<section class="grp">${name?`<h1>${X(name)} <small>(${rows.length} مهمة)</small></h1>`:''}${rows.map((x,i)=>`<article class="tk"><div class="tkh"><b>${i+1}. ${X(x.task||'—')}</b><span>${X(x.date||'')} · ${X(x.status||'')}</span></div>${gridHtml(sections(x))}</article>`).join('')}</section>`}).join('');
  const html=`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${X(title)}</title><style>@page{size:A4;margin:12mm}body{font-family:Tahoma,Arial,sans-serif;color:#17283b;margin:0}.top{text-align:center;border-bottom:2px solid #c49a45;padding-bottom:6px;margin-bottom:10px}.top h2{margin:0;font-size:17px}.top div{font-size:12px;color:#556}.grp{page-break-after:always}.grp:last-child{page-break-after:auto}h1{font-size:16px;margin:6px 0 8px;color:#14283f;border-right:4px solid #c49a45;padding-right:8px}h1 small{color:#778;font-size:12px}.tk{border:1px solid #d8dde4;border-radius:8px;padding:8px 10px;margin:0 0 10px;page-break-inside:avoid}.tkh{display:flex;justify-content:space-between;gap:10px;font-size:14px;margin-bottom:6px;background:#f6f2e6;padding:4px 8px;border-radius:6px}${CSS}</style></head><body><div class="top"><h2>مكتب هاني شحاتة للمحاماة والاستشارات القانونية</h2><div>${X(title)} · طُبع في ${X(new Date().toLocaleDateString('en-GB'))}${sub?' · '+X(sub):''}</div></div>${blocks}</body></html>`;
  const fr=document.createElement('iframe');fr.style.cssText='position:fixed;left:-9999px;width:800px;height:600px';document.body.append(fr);
  const d=fr.contentDocument;d.open();d.write(html);d.close();
  setTimeout(()=>{try{fr.contentWindow.focus();fr.contentWindow.print()}catch(e){alert('تعذر بدء الطباعة')}setTimeout(()=>fr.remove(),60000)},400);
 }
 window.mkPrintTasks=function(folder){
  decorate();
  const folders=[folder];
  const groups=folders.map(f=>({name:f.querySelector('summary b')?.textContent||'',rows:[...f.querySelectorAll('tr[data-mk-task]')].map(tr=>LIST[Number(tr.dataset.mkTask)]).filter(Boolean)})).filter(g=>g.rows.length);
  if(!groups.length)return alert('لا توجد مهام معروضة للطباعة.');
  const q=window.taskSearch?('البحث: '+window.taskSearch):'';
  printDoc(folder?'مهام '+groups[0].name:'قائمة المهام',groups,q);
 };
 window.__mkAfterRenderExtras=(window.__mkAfterRenderExtras||[]);window.__mkAfterRenderExtras.push(function(){try{decorate()}catch(e){console.warn('mk task decorate',e)}});
 try{decorate()}catch(_){}
})();

/* ===== Task print: choose which tasks to print (added Nov 27) ===== */
;(function(){
 const prevPrint=window.mkPrintTasks;if(typeof prevPrint!=='function')return;
 const X=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 window.mkPrintTasks=function(folder){
  if(!folder||!folder.querySelectorAll)return prevPrint.apply(this,arguments);
  const rows=[...folder.querySelectorAll('tr[data-mk-task]')];
  if(!rows.length)return prevPrint.apply(this,arguments);
  const name=folder.querySelector('summary b')?.textContent||'';
  const items=rows.map(tr=>({id:tr.dataset.mkTask,date:(tr.children[0]?.textContent||'').trim(),task:(tr.querySelector('.tasks-task-cell b')?.textContent||'').trim(),client:(tr.children[2]?.textContent||'').trim()}));
  document.getElementById('mkPrintSelModal')?.remove();
  const o=document.createElement('div');o.id='mkPrintSelModal';o.style.cssText='position:fixed;inset:0;z-index:10060;background:rgba(10,20,35,.6);display:flex;align-items:flex-start;justify-content:center;padding:4vh 12px;overflow:auto';
  o.innerHTML=`<div dir="rtl" style="width:min(720px,100%);background:var(--bg,#fff);border-radius:14px;padding:16px;box-shadow:0 20px 60px #0005"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:6px"><h2 style="margin:0;font-size:18px">اختيار المهام للطباعة${name?' · '+X(name):''}</h2><button class="btn danger" type="button" data-c>إغلاق ×</button></div><div style="font-size:12px;color:#667;margin-bottom:8px">كل المهام مختارة. شيل العلامة عن المهمة اللي مش عايز تتطبع.</div><div style="display:flex;gap:8px;align-items:center;margin-bottom:8px;flex-wrap:wrap"><button class="btn light" type="button" data-all>تحديد الكل</button><button class="btn light" type="button" data-none>إلغاء تحديد الكل</button><span data-n style="font-size:13px;color:#445"></span></div><div data-list style="max-height:58vh;overflow:auto;border:1px solid #e1e5ea;border-radius:10px"></div><div style="display:flex;gap:8px;justify-content:flex-start;margin-top:10px"><button class="btn goldbtn" type="button" data-go>🖨 طباعة المختار بكل التفاصيل</button></div></div>`;
  document.body.append(o);
  const list=o.querySelector('[data-list]');
  items.forEach(it=>{const l=document.createElement('label');l.style.cssText='display:flex;gap:10px;align-items:center;padding:7px 10px;border-bottom:1px solid #eef0f3;cursor:pointer;font-size:13px';l.innerHTML=`<input type="checkbox" checked data-id="${X(it.id)}" style="width:auto"><span style="min-width:84px;color:#556">${X(it.date)}</span><b style="flex:1">${X(it.task)}</b><span style="color:#667">${X(it.client)}</span>`;list.append(l)});
  const boxes=()=>[...list.querySelectorAll('input[type=checkbox]')];
  const upd=()=>{const n=boxes().filter(b=>b.checked).length;o.querySelector('[data-n]').textContent=n+' من '+items.length+' مهمة مختارة';o.querySelector('[data-go]').disabled=!n};
  list.addEventListener('change',upd);upd();
  o.querySelector('[data-all]').onclick=()=>{boxes().forEach(b=>b.checked=true);upd()};
  o.querySelector('[data-none]').onclick=()=>{boxes().forEach(b=>b.checked=false);upd()};
  o.querySelector('[data-c]').onclick=()=>o.remove();
  o.addEventListener('click',e=>{if(e.target===o)o.remove()});
  o.querySelector('[data-go]').onclick=()=>{
   const chosen=new Set(boxes().filter(b=>b.checked).map(b=>b.dataset.id));if(!chosen.size)return;
   const fake={querySelector:s=>folder.querySelector(s),querySelectorAll:s=>[...folder.querySelectorAll(s)].filter(tr=>!tr.dataset||tr.dataset.mkTask===undefined||chosen.has(tr.dataset.mkTask))};
   o.remove();prevPrint.call(window,fake);
  };
 };
})();

/* ===== Client timeline (internal, added Nov 27) ===== */
;(function(){
 const X=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const nk=s=>(x=>x==='هاني'?'hany shehata':x)(String(s==null?'':s).replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/\s+/g,' ').trim());
 const D=s=>{const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(String(s||''));return m?m[0]:''};
 const short=(s,n)=>{s=String(s==null?'':s).replace(/\s+/g,' ').trim();return s.length>n?s.slice(0,n)+'…':s};
 const TYPES={manual:['يدوية','✍'],case:['قضايا','⚖'],session:['جلسات','📅'],ann:['إعلانات','📨'],task:['مهام','✔'],poa:['توكيلات','📜'],doc:['مستندات','📎']};
 function matcher(name){
  const raw=String(name||'').trim(),key=nk(raw),multi=key.split(' ').length>=2;
  return function(v){
   const arr=(Array.isArray(v)?v:[v]).map(x=>String(x==null?'':x)).filter(Boolean);
   let best='';
   for(const s0 of arr){
    const s=s0.trim();if(!s)continue;
    if(s===raw)return 'exact';
    const k=nk(s);if(k===key){best='norm';continue}
    if(multi&&best!=='norm'&&(k.includes(key)||(k.split(' ').length>=2&&key.includes(k))))best='review';
   }
   return best;
  };
 }
 function build(name){
  const m=matcher(name),ev=[];
  const push=(e,mt)=>{if(mt){e.match=mt;ev.push(e)}};
  const caseInfo=c=>[c.court,c.number?'رقم '+c.number:'',c.circuit,c.opponent?'ضد '+short(Array.isArray(c.opponents)&&c.opponents.length?c.opponents.join('، '):c.opponent,60):''].filter(Boolean).join(' · ');
  const cases=[].concat((db.cases||[]).map(c=>[c,false]),(db.caseArchive||[]).map(c=>[c,true]));
  cases.forEach(([c,arch])=>{
   if(!c)return;const mt=m([c.client].concat(Array.isArray(c.clients)?c.clients:[]));if(!mt)return;
   const info=caseInfo(c);
   (c.history||[]).forEach(h=>{const d=D(h.date);if(!d)return;push({date:d,type:'session',title:'جلسة'+(h.reason?' · '+short(h.reason,60):''),detail:[h.decision?'القرار: '+short(h.decision,120):'',info].filter(Boolean).join(' — ')},mt)});
   if(!arch&&D(c.date))push({date:D(c.date),type:'session',title:'الجلسة الحالية/القادمة'+(c.action?' · '+short(c.action,60):''),detail:[c.result?'النتيجة: '+short(c.result,120):'',info].filter(Boolean).join(' — ')},mt);
   if(!arch&&D(c.decisionReceivedAt))push({date:D(c.decisionReceivedAt),type:'case',title:'استلام قرار الجلسة',detail:info},mt);
   if(arch)push({date:D(c.archiveDate)||D(c.judgmentSessionDate)||D(c.date),type:'case',title:'أرشفة القضية'+(c.result?' · '+short(c.result,60):''),detail:[c.judgmentText?'الحكم: '+short(c.judgmentText,160):'',info].filter(Boolean).join(' — ')},mt);
  });
  [].concat((db.announcements||[]).map(a=>[a,false]),(db.announcementArchive||[]).map(a=>[a,true])).forEach(([a,arch])=>{
   if(!a)return;const mt=m(a.client);if(!mt)return;
   const t=(a.kind||'إعلان')+(a.number?' رقم '+a.number:''),info=[a.court,a.bailiff?'المحضرون: '+a.bailiff:''].filter(Boolean).join(' · ');
   const n0=ev.length;
   if(D(a.deliveryDate))push({date:D(a.deliveryDate),type:'ann',title:'تسليم '+t+' للمحضرين',detail:info},mt);
   if(D(a.receivedDate))push({date:D(a.receivedDate),type:'ann',title:'استلام '+t,detail:[info,a.receivedBy?'استلمه: '+a.receivedBy:''].filter(Boolean).join(' · ')},mt);
   if(D(a.session))push({date:D(a.session),type:'session',title:'جلسة مرتبطة بـ '+t,detail:info},mt);
   if(ev.length===n0)push({date:D(a.archiveDate),type:'ann',title:t+(a.status?' · '+short(a.status,40):''),detail:info},mt);
  });
  [].concat(db.tasks||[],db.taskArchive||[]).forEach(t=>{
   if(!t)return;const mt=m([t.client].concat(Array.isArray(t.clients)?t.clients:[]));if(!mt)return;
   if(D(t.completionDate))push({date:D(t.completionDate),type:'task',title:'إنجاز مهمة: '+short(t.task,80),detail:t.completionNote?'ما تم: '+short(t.completionNote,140):''},mt);
   else push({date:D(t.date),type:'task',title:'مهمة: '+short(t.task,80),detail:[t.status,t.assignee?'المسؤول: '+t.assignee:''].filter(Boolean).join(' · ')},mt);
  });
  const cl=(db.clients||[]).find(c=>c&&c.name===name),cid=cl&&cl.clientId;
  (db.powerOfAttorneys||[]).forEach(p=>{if(!p)return;const mt=(cid&&p.clientId===cid)?'exact':m(p.name);if(!mt)return;push({date:p.year?String(p.year)+'-01-01':'',dateLabel:p.year?String(p.year):'',type:'poa',title:'توكيل'+(p.poaNumber?' رقم '+p.poaNumber:'')+(p.year?' لسنة '+p.year:''),detail:[p.office,p.serial?'مسلسل '+p.serial:''].filter(Boolean).join(' · ')},mt)});
  (db.clientDocuments||[]).forEach(d=>{if(!d)return;const mt=m(d.client_name);if(!mt)return;push({date:D(d.created_at),type:'doc',title:'مستند: '+short(d.file_name,60),detail:d.category||''},mt)});
  const ck=cid||('name:'+nk(name));
  (db.clientTimeline||[]).forEach(x=>{if(!x||x.clientKey!==ck)return;ev.push({date:D(x.date),type:'manual',title:x.title||'',detail:x.details||'',match:'exact',manualId:x.id,clientVisible:!!x.clientVisible})});
  ev.sort((a,b)=>(b.date||'').localeCompare(a.date||''));
  return ev;
 }
 function keyOf(name){const cl=(db.clients||[]).find(c=>c&&c.name===name);return (cl&&cl.clientId)||('name:'+nk(name))}
 const canEdit=()=>typeof canManageOffice==='function'&&canManageOffice();
 async function persist(mutate){const before=JSON.stringify(db.clientTimeline||[]);try{db.clientTimeline=db.clientTimeline||[];mutate(db.clientTimeline);await saveCloudState();await loadCloudState()}catch(e){db.clientTimeline=JSON.parse(before);try{localStorage.setItem(STORAGE_KEY,JSON.stringify(db))}catch(_){}throw e}return true}
 function dupCount(name){const k=nk(name);return (db.clients||[]).filter(c=>c&&nk(c.name)===k).length}
 const CSS='#mkTl .tlc{display:inline-block;padding:3px 10px;margin:0 0 6px 6px;border:1px solid #cfd6df;border-radius:14px;font-size:12px;cursor:pointer;background:#fff}#mkTl .tlc.on{background:#14283f;color:#fff;border-color:#14283f}#mkTl .tle{display:flex;gap:10px;padding:8px 0;border-bottom:1px solid #eef0f3}#mkTl .tld{min-width:92px;font-size:12px;color:#6b7a8c}#mkTl .tli{width:26px;text-align:center}#mkTl .tlt{font-weight:700;font-size:13px}#mkTl .tlx{font-size:12px;color:#556;margin-top:2px}#mkTl .tlw{background:#fff4d6;border-radius:6px;padding:1px 6px;font-size:11px;color:#8a6a1f;margin-right:6px}';
 function fill(box,name){
  const ev=build(name),main=ev.filter(e=>e.match!=='review'),rev=ev.filter(e=>e.match==='review');
  const dup=dupCount(name);let filt='';
  const row=e=>`<div class="tle" ${e.manualId?'data-mid="'+X(e.manualId)+'"':''}><div class="tli">${TYPES[e.type][1]}</div><div class="tld">${X(e.dateLabel||e.date||'بدون تاريخ')}</div><div style="flex:1"><div class="tlt">${X(e.title)}${e.type==='manual'?'<span class="tlw" style="background:#e3f1e6;color:#25693a">يدوي</span>':''}${e.type==='manual'&&e.clientVisible?'<span class="tlw">ظاهر للعميل</span>':''}${e.match==='norm'?'<span class="tlw">اختلاف بسيط في كتابة الاسم</span>':''}${e.match==='review'?'<span class="tlw">اسم مشابه، راجعه</span>':''}</div>${e.detail?`<div class="tlx" style="white-space:pre-wrap">${X(e.detail)}</div>`:''}</div>${e.manualId&&canEdit()?'<div style="display:flex;gap:4px;align-items:flex-start"><button type="button" class="btn light" data-edit="'+X(e.manualId)+'">تعديل</button><button type="button" class="btn light" data-del="'+X(e.manualId)+'">حذف</button></div>':''}</div>`;
  const refreshAll=()=>fill(box,name);
  const openForm=x=>{const f=box.querySelector('[data-form]');if(!f)return;const t0=new Date(),td=t0.getFullYear()+'-'+String(t0.getMonth()+1).padStart(2,'0')+'-'+String(t0.getDate()).padStart(2,'0');
   f.innerHTML=`<div style="border:1px solid #cfd6df;border-radius:10px;padding:10px;margin-bottom:10px;background:#fafbfc"><div style="display:grid;grid-template-columns:150px 1fr;gap:8px"><div><label style="font-size:12px;color:#556">التاريخ</label><input type="date" data-d style="width:100%;padding:7px;border:1px solid #cfd6df;border-radius:8px"></div><div><label style="font-size:12px;color:#556">عنوان قصير</label><input data-t maxlength="120" placeholder="مثال: تم تقديم مذكرة" style="width:100%;padding:7px;border:1px solid #cfd6df;border-radius:8px"></div></div><label style="font-size:12px;color:#556;display:block;margin-top:6px">التفاصيل (اختياري)</label><textarea data-x rows="3" maxlength="2000" style="width:100%;padding:7px;border:1px solid #cfd6df;border-radius:8px;font:inherit"></textarea><label style="display:flex;gap:6px;align-items:center;margin-top:6px;font-size:12px"><input type="checkbox" data-v style="width:auto"> ظاهر للعميل (للمرحلة القادمة، لا يظهر للعميل حاليا)</label><div style="display:flex;gap:8px;margin-top:8px"><button type="button" class="btn goldbtn" data-s>حفظ</button><button type="button" class="btn light" data-c>إلغاء</button></div></div>`;
   f.querySelector('[data-d]').value=(x&&x.date)||td;f.querySelector('[data-t]').value=(x&&x.title)||'';f.querySelector('[data-x]').value=(x&&x.details)||'';f.querySelector('[data-v]').checked=!!(x&&x.clientVisible);
   f.querySelector('[data-c]').onclick=()=>{f.innerHTML=''};
   f.querySelector('[data-s]').onclick=async()=>{const date=f.querySelector('[data-d]').value,title=f.querySelector('[data-t]').value.trim(),details=f.querySelector('[data-x]').value.trim(),vis=f.querySelector('[data-v]').checked;if(!title)return alert('اكتب عنوانا قصيرا للبند.');if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return alert('اختر التاريخ.');
    const btn=f.querySelector('[data-s]');btn.disabled=true;const id=x?x.id:('tl-'+Date.now().toString(36)+Math.random().toString(36).slice(2,8));const who=(typeof currentUser!=='undefined'&&currentUser&&(currentUser.full_name||currentUser.name||currentUser.email))||'';
    try{await persist(a=>{const i=a.findIndex(z=>z.id===id);const rec={id,clientKey:keyOf(name),clientName:name,date,title,details,clientVisible:vis,updatedAt:new Date().toISOString(),updatedBy:who};if(i>=0)a[i]={...a[i],...rec};else a.unshift({...rec,createdAt:rec.updatedAt,createdBy:who})});if(!(db.clientTimeline||[]).some(z=>z.id===id))throw new Error('لم يتم حفظ البند في السحابة. لم يُعتمد.');refreshAll()}catch(e){alert('تعذر الحفظ: '+e.message);btn.disabled=false}};
  };
  const draw=()=>{
   const list=main.filter(e=>!filt||e.type===filt);
   const counts={};main.forEach(e=>counts[e.type]=(counts[e.type]||0)+1);
   box.innerHTML=`<style>${CSS}</style>${dup>1?`<div style="background:#ffe9e6;border-radius:8px;padding:6px 10px;margin-bottom:8px;font-size:12px">⚠ يوجد ${dup} موكلين بنفس الاسم تقريبا، فالخط الزمني قد يخلط بينهم. راجعه.</div>`:''}<div style="font-size:12px;color:#667;margin-bottom:8px">مبني على بيانات الجلسات والإعلانات والمهام والتوكيلات والمستندات المسجلة باسم الموكل. للعرض الداخلي فقط، ولا يشمل الأتعاب أو الملاحظات الداخلية.</div>${canEdit()?'<div style="margin-bottom:8px"><button type="button" class="btn goldbtn" data-add>＋ إضافة بند يدوي</button></div><div data-form></div>':''}<div><span class="tlc ${filt?'':'on'}" data-f="">الكل (${main.length})</span>${Object.keys(TYPES).filter(k=>counts[k]).map(k=>`<span class="tlc ${filt===k?'on':''}" data-f="${k}">${TYPES[k][0]} (${counts[k]})</span>`).join('')}</div>${list.length?list.map(row).join(''):'<div style="padding:10px;color:#778">لا توجد أحداث مسجلة لهذا الموكل.</div>'}${rev.length?`<details style="margin-top:10px"><summary style="cursor:pointer;color:#8a6a1f">مطابقات تحتاج مراجعة (${rev.length}): أحداث باسم مشابه وغير مطابق تماما</summary>${rev.map(row).join('')}</details>`:''}`;
   box.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{filt=b.dataset.f;draw()});
   const ab=box.querySelector('[data-add]');if(ab)ab.onclick=()=>openForm(null);
   box.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>openForm((db.clientTimeline||[]).find(x=>x.id===b.dataset.edit)));
   box.querySelectorAll('[data-del]').forEach(b=>b.onclick=async()=>{const id=b.dataset.del;if(!confirm('حذف هذا البند اليدوي؟'))return;b.disabled=true;try{await persist(a=>{const i=a.findIndex(x=>x.id===id);if(i>=0)a.splice(i,1)});refreshAll()}catch(e){alert('تعذر الحذف: '+e.message);b.disabled=false}});
  };
  draw();
 }
 function inject(){
  if(typeof page==='undefined'||page!=='clientProfile')return;
  const app=document.getElementById('app');if(!app||document.getElementById('mkTl'))return;
  const name=typeof selectedClientNameV54==='string'?selectedClientNameV54:'';if(!name)return;
  const tabs=app.querySelector('.mk2-tabs'),head=app.querySelector('.pagehead');
  const sec=document.createElement('details');sec.id='mkTl';sec.className='panel';sec.style.margin='10px 0';
  sec.innerHTML='<summary style="cursor:pointer;font-weight:700;font-size:15px">⏱ الخط الزمني للموكل (كل ما تم في ملفه)</summary><div data-b style="margin-top:8px"></div>';
  let done=false;sec.addEventListener('toggle',()=>{if(sec.open&&!done){done=true;try{fill(sec.querySelector('[data-b]'),name)}catch(e){sec.querySelector('[data-b]').textContent='تعذر بناء الخط الزمني.';console.warn(e)}}});
  (tabs||head).after(sec);
 }
 window.__mkAfterRenderExtras=(window.__mkAfterRenderExtras||[]);window.__mkAfterRenderExtras.push(function(){try{inject()}catch(e){console.warn('mk timeline',e)}});
 try{const ap=document.getElementById('app');if(ap)new MutationObserver(()=>{try{inject()}catch(e){}}).observe(ap,{childList:true})}catch(_){}
 try{const sp=sharedPayload;sharedPayload=function(){const p=sp.apply(this,arguments);p.clientTimeline=Array.isArray(db.clientTimeline)?db.clientTimeline:[];return p}}catch(e){console.warn('mk timeline payload',e)}
 window.mkClientTimeline=build;
 try{inject()}catch(_){}
})();


/* ===== Client timeline: print / PDF with office letterhead (added Nov 27) ===== */
;(function(){
 const X=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const ICON={case:'⚖',session:'📅',ann:'📨',task:'✔',poa:'📜',doc:'📎',manual:'✍'};
 const LBL={case:'قضايا',session:'جلسات',ann:'إعلانات',task:'مهام',poa:'توكيلات',doc:'مستندات',manual:'يدوية'};
 function printTimeline(name,filt){
  if(typeof window.mkClientTimeline!=='function')return alert('الخط الزمني غير متاح.');
  let ev=window.mkClientTimeline(name).filter(e=>e.match!=='review');
  if(filt)ev=ev.filter(e=>e.type===filt);
  if(!ev.length)return alert('لا توجد أحداث للطباعة.');
  const byYear={};ev.forEach(e=>{const y=(e.date||'').slice(0,4)||'بدون تاريخ';(byYear[y]=byYear[y]||[]).push(e)});
  const years=Object.keys(byYear).sort((a,b)=>b.localeCompare(a));
  const row=e=>`<div class="ev"><div class="d">${X(e.dateLabel||e.date||'بدون تاريخ')}</div><div class="i">${ICON[e.type]||''}</div><div class="b"><b>${X(e.title)}</b>${e.detail?`<div class="x">${X(e.detail)}</div>`:''}</div></div>`;
  const body=years.map(y=>`<h3>${X(y)}</h3>${byYear[y].map(row).join('')}`).join('');
  const logo=document.querySelector('img[src*="logo"]');let logoUrl='';try{if(logo)logoUrl=new URL(logo.getAttribute('src'),location.href).href}catch(_){}
  const title='الخط الزمني للموكل: '+name;
  const html=`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${X(title)}</title><style>@page{size:A4;margin:12mm}body{font-family:Tahoma,Arial,sans-serif;color:#17283b;margin:0}.top{display:flex;align-items:center;gap:12px;border-bottom:2px solid #c49a45;padding-bottom:8px;margin-bottom:10px}.top img{height:64px}.top .t{flex:1;text-align:center}.top h2{margin:0;font-size:18px;color:#14283f}.top div{font-size:12px;color:#556}h1{font-size:16px;margin:6px 0 4px;color:#14283f;border-right:4px solid #c49a45;padding-right:8px}.meta{font-size:12px;color:#667;margin-bottom:6px}h3{margin:12px 0 4px;font-size:14px;color:#8a6a1f;border-bottom:1px solid #e6dcc3;padding-bottom:2px;page-break-after:avoid}.ev{display:flex;gap:8px;padding:5px 0;border-bottom:1px solid #eef0f3;page-break-inside:avoid;font-size:12.5px}.d{min-width:84px;color:#556}.i{width:20px;text-align:center}.b{flex:1}.x{font-size:11.5px;color:#556;margin-top:2px;white-space:pre-wrap}.foot{margin-top:14px;font-size:11px;color:#778;border-top:1px solid #e1e5ea;padding-top:6px}</style></head><body><div class="top">${logoUrl?`<img src="${X(logoUrl)}" alt="">`:''}<div class="t"><h2>مكتب هاني شحاتة للمحاماة والاستشارات القانونية</h2><div>خطاب رسمي · طُبع في ${X(new Date().toLocaleDateString('en-GB'))}</div></div></div><h1>${X(title)}</h1><div class="meta">${ev.length} حدث${filt?' · النوع: '+X(LBL[filt]||filt):''}</div>${body}<div class="foot">مستخرج من بيانات المكتب. لا يشمل الأتعاب أو الملاحظات الداخلية.</div></body></html>`;
  const fr=document.createElement('iframe');fr.style.cssText='position:fixed;left:-9999px;width:800px;height:600px';document.body.append(fr);
  const d=fr.contentDocument;d.open();d.write(html);d.close();
  const go=()=>{try{fr.contentWindow.focus();fr.contentWindow.print()}catch(e){alert('تعذر بدء الطباعة')}setTimeout(()=>fr.remove(),60000)};
  const im=d.querySelector('img');if(im&&!im.complete){im.onload=im.onerror=()=>setTimeout(go,150);setTimeout(go,2500)}else setTimeout(go,400);
 }
 window.mkPrintClientTimeline=printTimeline;
 function addBtn(){
  const p=document.getElementById('mkTl');if(!p||p.querySelector('[data-print-tl]'))return;
  const b=p.querySelector('[data-b]');if(!b||!b.firstChild)return;
  const btn=document.createElement('button');btn.type='button';btn.className='btn light';btn.setAttribute('data-print-tl','1');btn.style.margin='0 0 8px';btn.textContent='🖨 طباعة / PDF بالورق الرسمي';
  btn.onclick=()=>{const on=p.querySelector('.tlc.on');const f=on?on.dataset.f:'';const name=typeof selectedClientNameV54==='string'?selectedClientNameV54:'';printTimeline(name,f)};
  b.insertBefore(btn,b.firstChild);
 }
 try{new MutationObserver(()=>{try{addBtn()}catch(e){}}).observe(document.body,{childList:true,subtree:true})}catch(_){}
})();

/* ===== In-app reminder: sessions tomorrow (added Nov 27) ===== */
;(function(){
 const X=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const pad=n=>String(n).padStart(2,'0');
 const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
 const tomorrow=()=>{if(window.__mkTmrDay)return window.__mkTmrDay;const d=new Date();d.setDate(d.getDate()+1);return ymd(d)};
 const user=()=>{try{return currentUser}catch(e){return null}};
 const key=()=>{const u=user();return 'mk_tmr_dismiss_'+tomorrow()+'_'+((u&&(u.id||u.email))||'')};
 function sessions(){
  const day=tomorrow();let list=[];try{list=(db.cases||[]).filter(c=>c&&!c.archived&&String(c.date||'').slice(0,10)===day)}catch(e){}
  return list;
 }
 function render(){
  let b=document.getElementById('mkTmr');
  const u=user();
  if(!u){if(b)b.remove();return}
  let dismissed=false;try{dismissed=!!localStorage.getItem(key())}catch(_){}
  const list=dismissed?[]:sessions();
  if(!list.length){if(b)b.remove();return}
  const sig=tomorrow()+'|'+list.length+'|'+list.map(c=>c.number).join(',');
  if(b&&b.dataset.sig===sig)return;
  if(!b){b=document.createElement('div');b.id='mkTmr';}
  b.dataset.sig=sig;
  b.setAttribute('dir','rtl');
  b.style.cssText='margin:8px 12px;padding:10px 14px;border:1px solid #e3c878;background:#fff8e1;border-radius:12px;font-size:13px;color:#4a3a10';
  const rows=list.slice(0,30).map(c=>`<div style="padding:5px 0;border-top:1px solid #f0e2b4"><b>${X(c.client||'—')}</b> · دعوى ${X(c.number||'—')} · ${X(c.court||'—')}${c.circuit?' · '+X(c.circuit):''}${c.action?'<div style="font-size:12px;color:#6b5a2a">المطلوب: '+X(String(c.action).slice(0,120))+'</div>':''}</div>`).join('');
  b.innerHTML=`<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><b style="flex:1">⏰ تذكير: ${list.length} جلسة غدا (${X(tomorrow())})</b><button type="button" class="btn light" data-open>عرض الجلسات</button><button type="button" class="btn light" data-hide>تم، إخفاء اليوم</button></div><details style="margin-top:4px"><summary style="cursor:pointer;font-size:12px">التفاصيل</summary>${rows}${list.length>30?'<div style="font-size:12px">و'+(list.length-30)+' أخرى في صفحة الجلسات</div>':''}</details>`;
  b.querySelector('[data-hide]').onclick=()=>{try{localStorage.setItem(key(),'1')}catch(_){}b.remove()};
  b.querySelector('[data-open]').onclick=()=>{const nav=document.querySelector('#nav [data-page="cases"]');if(nav)nav.click();setTimeout(()=>{const f=document.querySelector('#v91CaseFilters [data-filter="tomorrow"]');if(f)f.click()},500)};
  if(!b.isConnected){const anchor=document.getElementById('v91SmartBar')||document.querySelector('.top');if(anchor)anchor.insertAdjacentElement('afterend',b);else return}
 }
 let t=null;const q=()=>{if(t)clearTimeout(t);t=setTimeout(()=>{t=null;try{render()}catch(e){console.warn('mk reminder',e)}},400)};
 try{new MutationObserver(q).observe(document.body,{childList:true,subtree:true})}catch(_){}
 setInterval(q,10*60*1000);
 window.mkTomorrowSessions=sessions;
 q();
})();

/* ===== My tasks corner + assignee picker (added Nov 28) ===== */
;(function(){
 const X=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const nk=s=>(x=>x==='هاني'?'hany shehata':x)(String(s==null?'':s).toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/^(ا\.|ا\s)\s*/,'').replace(/\./g,' ').replace(/\s+/g,' ').trim());
 const me=()=>{try{return currentUser}catch(e){return null}};
 const mgr=()=>{try{return canManageOffice()}catch(e){return false}};
 const done=s=>{try{return taskStatusIsCompletedV10(s)}catch(e){return ['تم التنفيذ','منتهي'].includes(s)}};
 let staff=null,pending=null;
 function loadStaff(){
  if(staff&&staff.length)return Promise.resolve(staff);if(!me())return Promise.resolve(null);
  if(!pending)pending=(async()=>{try{const r=await sb.from('profiles').select('id,full_name,role,active');if(!r.error&&Array.isArray(r.data)&&r.data.length)staff=r.data.filter(p=>p.active!==false&&p.full_name)}catch(e){}pending=null;return staff})();
  return pending;
 }
 function isMine(t){
  const u=me();if(!u)return false;
  if(t.assigneeId&&u.id&&t.assigneeId===u.id)return true;
  const a=nk(t.assignee);if(!a)return false;
  if(a==='الاداري')return false;
  return a===nk(u.name);
 }
 const unassigned=t=>{const a=nk(t.assignee);return !a||a==='الاداري'};
 function act(t){try{if(!(db.tasks||[]).includes(t)&&t.source==='الإعلانات'&&Number.isInteger(t.annIndex)&&(db.announcements||[])[t.annIndex]){return mgr()?`<button class="btn goldbtn" onclick="markAnnouncementReceived(${t.annIndex})">تأكيد الاستلام</button>`:(typeof isLimitedStaff==='function'&&isLimitedStaff()?`<button class="btn goldbtn" onclick="requestAnnouncementReceived(${t.annIndex})">طلب اعتماد الاستلام</button>`:'—');}const i=(db.tasks||[]).indexOf(t);if(i>=0){return mgr()?`<button class="btn goldbtn" onclick="completeAdminTaskV745(${i})">تم الانتهاء</button>`:(typeof isLimitedStaff==='function'&&isLimitedStaff()?`<button class="btn goldbtn" onclick="requestTaskCompletionV104(${i})">طلب إنهاء</button>`:'—');}return '—';}catch(e){return '—'}}
function row(t){return `<tr><td>${X(String(t.date||'—').slice(0,10))}</td><td><b>${X(t.task||'—')}</b></td><td>${X((Array.isArray(t.clients)&&t.clients.length?t.clients.join('، '):t.client)||'—')}</td><td>${X(t.court||'—')}</td><td>${X(t.status||'—')}</td><td>${act(t)}</td></tr>`}
 const TH='<thead><tr><th>الاستحقاق</th><th>المهمة</th><th>الموكل</th><th>المحكمة</th><th>الحالة</th><th>الإجراء</th></tr></thead>';
 function panel(){
  let all=[];try{all=tasks()}catch(e){all=(db.tasks||[])}
  const mine=all.filter(t=>!done(t.status)&&isMine(t));
  const un=mgr()?all.filter(t=>!done(t.status)&&unassigned(t)):[];
  const d=document.createElement('details');d.id='mkMine';d.className='panel';d.open=true;d.style.margin='10px 0';
  const late=mine.filter(t=>t.date&&String(t.date).slice(0,10)<(typeof today==='function'?today():'9999')).length;
  d.innerHTML=`<summary style="cursor:pointer;font-weight:700;font-size:15px">📌 مهامي <span style="background:#14283f;color:#fff;border-radius:10px;padding:1px 8px;font-size:12px;margin-inline-start:6px">${mine.length}</span>${late?`<span style="background:#ffe9e6;color:#a33;border-radius:10px;padding:1px 8px;font-size:12px;margin-inline-start:6px">${late} متأخرة</span>`:''}</summary><div style="margin-top:8px;overflow:auto">${mine.length?`<table class="table">${TH}<tbody>${mine.slice().sort((a,b)=>String(a.date||'9999').localeCompare(String(b.date||'9999'))).map(row).join('')}</tbody></table>`:'<div style="padding:8px;color:#778">لا توجد مهام مسندة لك حاليا.</div>'}${mgr()?`<details style="margin-top:10px"><summary style="cursor:pointer;color:#8a6a1f">بدون مسؤول / مهام الإداري (${un.length}) · للإدارة فقط</summary><div style="overflow:auto">${un.length?`<table class="table">${TH}<tbody>${un.slice(0,100).map(row).join('')}</tbody></table>`:'<div style="padding:8px;color:#778">لا يوجد.</div>'}</div></details>`:''}</div>`;
  return d;
 }
 function inject(){
  const u=me();if(!u||typeof page==='undefined'||page!=='tasks')return;
  const ws=document.querySelector('#app .task-workspace');if(!ws)return;
  const sig=(()=>{try{return String(tasks().length)}catch(e){return ''}})();
  const ex=document.getElementById('mkMine');
  if(ex&&ex.dataset.sig===sig&&ws.contains(ex))return;
  if(ex)ex.remove();
  const p=panel();p.dataset.sig=sig;
  const anchor=ws.querySelector('.task-kpis');if(anchor)anchor.before(p);else ws.prepend(p);
 }
 function picker(){
  const f=document.querySelector('#modal.show #form');if(!f)return;
  const inp=f.querySelector('input[name="assignee"]');if(!inp||inp.dataset.mkPick)return;
  if(!staff||!staff.length){if(f.dataset.mkTry)return;f.dataset.mkTry='1';loadStaff().then(()=>{setTimeout(picker,50)});return}
  if(!staff||!staff.length)return;
  inp.dataset.mkPick='1';
  const cur=String(inp.value||'').trim();
  const sel=document.createElement('select');sel.className=inp.className;sel.style.cssText=inp.style.cssText;sel.setAttribute('aria-label','المسؤول');
  const hid=f.querySelector('input[name="assigneeId"]')||document.createElement('input');hid.type='hidden';hid.name='assigneeId';if(!hid.parentNode)inp.after(hid);
  const names=staff.map(p=>p.full_name);
  const match=staff.find(p=>nk(p.full_name)===nk(cur));
  sel.innerHTML='<option value="">— بدون مسؤول —</option>'+staff.map(p=>`<option value="${X(p.id)}">${X(p.full_name)}</option>`).join('')+((cur&&!match)?`<option value="__old">${X(cur)} (اسم قديم)</option>`:'');
  const sync=()=>{
   if(sel.value==='__old'){inp.value=cur;hid.value=''}
   else{const p=staff.find(x=>x.id===sel.value);inp.value=p?p.full_name:'';hid.value=p?p.id:''}
  };
  sel.value=match?match.id:(cur?'__old':'');
  sel.onchange=sync;sync();
  inp.type='hidden';inp.after(sel);
 }
 window.__mkAfterRenderExtras=(window.__mkAfterRenderExtras||[]);window.__mkAfterRenderExtras.push(function(){try{inject()}catch(e){console.warn('mk mine',e)}});
 try{let q=null;new MutationObserver(()=>{if(q)return;q=setTimeout(()=>{q=null;try{inject()}catch(e){window.__mkErr=String(e)}try{picker()}catch(e){window.__mkErr2=String(e)}},120)}).observe(document.body,{childList:true,subtree:true})}catch(_){}
 window.mkMyTasksMatch=isMine;window.mkPickerRun=picker;window.mkStaffGet=()=>staff;
})();

/* ===== Send tasks to staff on WhatsApp (wa.me, manual tap) (added Nov 28) ===== */
;(function(){
 const X=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const nk=s=>(x=>x==='هاني'?'hany shehata':x)(String(s==null?'':s).toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/^(ا\.|ا\s)\s*/,'').replace(/\./g,' ').replace(/\s+/g,' ').trim());
 const mgr=()=>{try{return canManageOffice()}catch(e){return false}};
 const me=()=>{try{return currentUser}catch(e){return null}};
 const done=s=>{try{return taskStatusIsCompletedV10(s)}catch(e){return ['تم التنفيذ','منتهي'].includes(s)}};
 const day=()=>{try{return today()}catch(e){return new Date().toISOString().slice(0,10)}};
 let staff=null,phones={},loadedFor=null,busy=false;
 function normPhone(v){
  let d=String(v||'').replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/[^0-9]/g,'');
  if(!d)return '';
  if(d.startsWith('00'))d=d.slice(2);
  else if(/^01[0-9]{9}$/.test(d))d='20'+d.slice(1);
  return /^[0-9]{10,15}$/.test(d)?'+'+d:'';
 }
 function tasksOf(p){
  let all=[];try{all=tasks()}catch(e){all=db.tasks||[]}
  return all.filter(t=>!done(t.status)&&((t.assigneeId&&t.assigneeId===p.id)||(nk(t.assignee)&&nk(t.assignee)!=='الاداري'&&nk(t.assignee)===nk(p.full_name))))
   .sort((a,b)=>String(a.date||'9999').localeCompare(String(b.date||'9999')));
 }
 function message(p,list){
  const td=day();
  const lines=list.slice(0,25).map((t,i)=>{
   const late=t.date&&String(t.date).slice(0,10)<td;
   const cl=(Array.isArray(t.clients)&&t.clients.length?t.clients.join('، '):t.client)||'';
   return (i+1)+') '+(late?'⚠ متأخرة: ':'')+String(t.task||'').replace(/\s+/g,' ').trim().slice(0,140)+(cl?' | الموكل: '+String(cl).slice(0,60):'')+(t.date?' | الاستحقاق: '+String(t.date).slice(0,10):'');
  });
  return 'أهلا '+p.full_name+'،\nمهامك المفتوحة ('+list.length+') بتاريخ '+td+':\n\n'+lines.join('\n')+(list.length>25?'\n... و'+(list.length-25)+' مهمة أخرى في البرنامج':'')+'\n\nمكتب هاني شحاتة للمحاماة';
 }
 async function load(force){
  if(busy)return;busy=true;
  try{
   const r=await sb.from('profiles').select('id,full_name,role,active');
   if(!r.error&&Array.isArray(r.data))staff=r.data.filter(p=>p.active!==false&&p.full_name&&p.role!=='admin');
   const c=await sb.from('staff_contacts').select('profile_id,phone');
   phones={};if(!c.error&&Array.isArray(c.data))c.data.forEach(x=>phones[x.profile_id]=x.phone);
   window.__mkWaTable=c.error?String(c.error.message||c.error):'ok';
  }catch(e){}
  busy=false;loadedFor=me()&&me().id;draw();
 }
 async function savePhone(p,raw){
  const ph=normPhone(raw);
  if(!raw.trim()){const r=await sb.from('staff_contacts').delete().eq('profile_id',p.id);if(r.error)throw r.error;delete phones[p.id];return}
  if(!ph)throw new Error('رقم غير صحيح. اكتب رقم مصري مثل 01xxxxxxxxx أو بصيغة دولية.');
  const r=await sb.from('staff_contacts').upsert({profile_id:p.id,phone:ph,updated_at:new Date().toISOString()},{onConflict:'profile_id'});
  if(r.error)throw r.error;phones[p.id]=ph;
 }
 function draw(){
  const box=document.getElementById('mkWa');if(!box)return;
  const body=box.querySelector('[data-b]');if(!body)return;
  if(!staff){body.innerHTML='<div style="padding:8px;color:#778">جارٍ التحميل...</div>';return}
  if(window.__mkWaTable&&window.__mkWaTable!=='ok'){body.innerHTML='<div style="padding:8px;color:#a33">جدول أرقام الموظفين غير متاح: '+X(window.__mkWaTable)+'</div>';return}
  body.innerHTML='<div style="font-size:12px;color:#667;margin-bottom:6px">الرقم محفوظ في جدول مقيّد (الإدارة فقط). الزر يفتح واتساب بالرسالة جاهزة وتضغط إرسال بنفسك، ولا يتم إرسال أي شيء تلقائيا.</div><div style="overflow:auto"><table class="table"><thead><tr><th>الموظف</th><th>مهام مفتوحة</th><th>الموبايل</th><th></th></tr></thead><tbody>'+staff.map(p=>{
   const n=tasksOf(p).length;
   return '<tr data-id="'+X(p.id)+'"><td><b>'+X(p.full_name)+'</b></td><td>'+n+'</td><td style="white-space:nowrap"><input dir="ltr" data-ph value="'+X(phones[p.id]||'')+'" placeholder="01xxxxxxxxx" style="width:150px;padding:5px;border:1px solid #cfd6df;border-radius:8px"> <button type="button" class="btn light" data-save>حفظ الرقم</button></td><td><button type="button" class="btn goldbtn" data-send '+((phones[p.id]&&n)?'':'disabled')+'>'+(phones[p.id]?(n?'📲 إرسال المهام واتساب':'لا مهام'):'أضف الرقم أولا')+'</button></td></tr>';
  }).join('')+'</tbody></table></div>';
  body.querySelectorAll('tr[data-id]').forEach(tr=>{
   const p=staff.find(x=>x.id===tr.dataset.id);
   tr.querySelector('[data-save]').onclick=async e=>{const b=e.target;b.disabled=true;try{await savePhone(p,tr.querySelector('[data-ph]').value);draw()}catch(err){alert('تعذر حفظ الرقم: '+(err.message||err));b.disabled=false}};
   tr.querySelector('[data-send]').onclick=()=>{
    const ph=phones[p.id];const list=tasksOf(p);if(!ph||!list.length)return;
    const url='https://wa.me/'+ph.replace(/[^0-9]/g,'')+'?text='+encodeURIComponent(message(p,list));
    window.open(url,'_blank','noopener');
   };
  });
 }
 function inject(){
  const u=me();if(!u||!mgr()||typeof page==='undefined'||page!=='tasks')return;
  const ws=document.querySelector('#app .task-workspace');if(!ws)return;
  let box=document.getElementById('mkWa');
  if(box&&ws.contains(box))return;
  box=document.createElement('details');box.id='mkWa';box.className='panel';box.style.margin='10px 0';
  box.innerHTML='<summary style="cursor:pointer;font-weight:700;font-size:15px">📲 إرسال المهام للموظفين على واتساب</summary><div data-b style="margin-top:8px"></div>';
  box.addEventListener('toggle',()=>{if(box.open){if(!staff||loadedFor!==u.id)load();else draw()}});
  const a=document.getElementById('mkMine')||ws.querySelector('.task-kpis');
  if(a&&ws.contains(a))a.after(box);else ws.prepend(box);
 }
 window.__mkAfterRenderExtras=(window.__mkAfterRenderExtras||[]);window.__mkAfterRenderExtras.push(function(){try{inject()}catch(e){console.warn('mk wa',e)}});
 try{let q=null;new MutationObserver(()=>{if(q)return;q=setTimeout(()=>{q=null;try{inject()}catch(e){}},150)}).observe(document.body,{childList:true,subtree:true})}catch(_){}
 window.mkWaMessage=message;window.mkWaNormPhone=normPhone;
})();

/* ===== Clients screen: keep the search box focused while typing (added Nov 28) ===== */
;(function(){
 if(typeof renderClientsV54!=='function')return;
 const orig=renderClientsV54;
 let last={v:'',s:0,e:0};
 document.addEventListener('input',e=>{const t=e.target;if(t&&t.matches&&t.matches('input.search[type="search"]'))last={v:t.value,s:t.selectionStart,e:t.selectionEnd}},true);
 renderClientsV54=async function(){
  const a=document.activeElement;
  const ph=(a&&a.matches&&a.matches('input.search[type="search"]'))?(a.getAttribute('placeholder')||''):null;
  const r=await orig.apply(this,arguments);
  try{
   if(ph!==null&&page==='clients'){
    const t=[...document.querySelectorAll('input.search[type="search"]')].find(el=>(el.getAttribute('placeholder')||'')===ph);
    if(t&&document.activeElement!==t){
     t.focus({preventScroll:true});
     const n=t.value.length;const same=t.value===last.v;
     try{t.setSelectionRange(same?Math.min(last.s,n):n,same?Math.min(last.e,n):n)}catch(_){}
    }
   }
  }catch(e){}
  return r;
 };
})();

/* ===== Dashboard: prospective clients counter works before the CRM screen is opened (added Nov 29) ===== */
;(function(){
 let cache=null,busy=false,at=0;
 const isMgr=()=>{try{return typeof canManageOffice==='function'&&canManageOffice()}catch(_){return false}};
 function patch(){
  if(cache===null||typeof page==='undefined'||page!=='dashboard')return;
  if(typeof crmState!=='undefined'&&Array.isArray(crmState.rows))return;
  const lab=[...document.querySelectorAll('#app *')].find(e=>e.children.length===0&&e.textContent.trim()==='عميل محتمل');
  if(!lab)return;
  const card=lab.parentElement;if(!card)return;
  const num=[...card.querySelectorAll('*')].find(e=>e.children.length===0&&/^\d+$/.test(e.textContent.trim()));
  if(num&&num.textContent.trim()!==String(cache))num.textContent=String(cache);
 }
 async function load(){
  if(busy||!isMgr()||typeof sb==='undefined')return;
  if(cache!==null&&Date.now()-at<60000)return;
  busy=true;
  try{const r=await sb.from('crm_leads').select('lead_status');if(!r.error&&Array.isArray(r.data)){cache=r.data.filter(x=>!['تم التعاقد','مؤرشف'].includes(x.lead_status)).length;at=Date.now()}}catch(_){}
  busy=false;patch();
 }
 try{window.__mkAfterRenderExtras=(window.__mkAfterRenderExtras||[]);window.__mkAfterRenderExtras.push(function(){try{if(page==='dashboard'&&isMgr()&&typeof crmState==='undefined'){patch();load()}}catch(_){}})}catch(_){}
})();

/* ===== Faster tab switching: long tables (clients, POA register) draw the first rows, rest on demand (added Nov 29) ===== */
;(function(){
 const LIMIT=100,STEP=150;
 function trim(){
  try{
   const tb=document.querySelector('#app table tbody');if(!tb||tb.querySelector('#mkMoreRow'))return;
   let rows=[...tb.children].filter(r=>r.tagName==='TR');
   // Alphabetical over the WHOLE list before paging. Serial numbers are only displayed, never changed.
   if(page==='poa'||page==='clients'){
    const nz=s=>String(s||'').trim().replace(/\s+/g,' ').replace(/[\u064B-\u065F\u0640]/g,'').replace(/[\u0623\u0625\u0622]/g,'\u0627').replace(/\u0649/g,'\u064A').replace(/\u0629/g,'\u0647');
    const col=new Intl.Collator('ar',{sensitivity:'base',numeric:true});
    const ni=page==='poa'?1:0;
    const keyed=rows.map((r,i)=>({r,i,k:nz((r.children[ni]||{}).textContent),s:page==='poa'?(Number((r.children[0]||{}).textContent)||0):0}));
    keyed.sort((x,y)=>col.compare(x.k,y.k)||(x.s-y.s)||(x.i-y.i));
    keyed.forEach((o,j)=>{const dup=o.k&&((keyed[j-1]&&keyed[j-1].k===o.k)||(keyed[j+1]&&keyed[j+1].k===o.k));if(dup){o.r.style.background='#fff7e0';o.r.title='اسم مكرر'}});
    rows=keyed.map(o=>o.r);rows.forEach(r=>tb.append(r));
   }
   if(rows.length<=LIMIT+30)return;
   const rest=rows.slice(LIMIT);rest.forEach(r=>r.remove());
   const cols=(tb.closest('table').querySelector('thead tr')||{children:[1]}).children.length||8;
   const tr=document.createElement('tr');tr.id='mkMoreRow';
   const td=document.createElement('td');td.colSpan=cols;td.style.cssText='text-align:center;padding:14px';
   const b=document.createElement('button');b.type='button';b.className='btn light';
   const label=()=>'عرض المزيد ('+rest.length+' متبقي) — أو استخدم البحث';
   b.textContent=label();
   b.onclick=()=>{const part=rest.splice(0,STEP);part.forEach(r=>tr.before(r));if(rest.length)b.textContent=label();else tr.remove()};
   td.append(b);tr.append(td);tb.append(tr);
  }catch(e){console.warn('mk trim',e)}
 }
 try{window.__mkAfterRenderExtras=(window.__mkAfterRenderExtras||[]);window.__mkAfterRenderExtras.push(function(){if(typeof page!=='undefined'&&page==='poa')trim()})}catch(_){}
 try{if(typeof renderClientsV54==='function'){const o=renderClientsV54;renderClientsV54=async function(){const r=await o.apply(this,arguments);if(page==='clients')trim();return r}}}catch(_){}
 window.mkTrimLongTable=trim;
})();

/* ===== Fixed monthly obligations: instant edits, lighter sync, alphabetical order (added Nov 29) ===== */
;(function(){
 if(typeof activeFixedCommitmentEntries!=='function'||typeof deleteFixedCommitmentV54!=='function')return;
 const col=new Intl.Collator('ar',{sensitivity:'base',numeric:true});
 const nz=v=>String(v||'').trim().replace(/\s+/g,' ').replace(/[\u064B-\u065F\u0640]/g,'').replace(/[\u0623\u0625\u0622]/g,'\u0627').replace(/\u0649/g,'\u064A').replace(/\u0629/g,'\u0647');
 // 1) Alphabetical list. Each entry keeps its original index, so edit/delete/pay still hit the right row.
 const origEntries=activeFixedCommitmentEntries;
 activeFixedCommitmentEntries=function(rows){
  return origEntries(rows).sort((a,b)=>col.compare(nz(a.commitment.title),nz(b.commitment.title))||(Number(a.commitment.amount)||0)-(Number(b.commitment.amount)||0)||(Number(a.commitment.dueDay)||0)-(Number(b.commitment.dueDay)||0)||a.index-b.index);
 };
 // 2) Lighter, ordered save: only the financial record (commitments live there), serialized so rapid actions never conflict.
 let chain=Promise.resolve();
 function fastSave(){
  try{localStorage.setItem(STORAGE_KEY,JSON.stringify(db))}catch(_){}
  render();
  if(!currentUser||!canManageOffice())return chain;
  try{setCloudStatus('جارٍ المزامنة...')}catch(_){}
  chain=chain.then(async()=>{
   try{await persistFinancialStateAtomic(db,'تعذر حفظ الالتزامات');try{setCloudStatus('تم الحفظ والمزامنة')}catch(_){}try{render()}catch(_){}}
   catch(e){try{setCloudStatus('تعذر المزامنة: '+(e.message||e))}catch(_){}console.error(e);alert('تم الحفظ محليًا، لكن تعذرت المزامنة مع الإنترنت: '+(e.message||e))}
  });
  return chain;
 }
 function wrap(name){
  const orig=window[name]||globalThis[name];if(typeof orig!=='function')return;
  const w=function(){
   if(typeof isAdmin!=='function'||!isAdmin())return orig.apply(this,arguments);
   const s=save;save=fastSave;
   try{return orig.apply(this,arguments)}finally{save=s}
  };
  try{globalThis[name]=w}catch(_){}
  try{window[name]=w}catch(_){}
 }
 ['addFixedCommitmentV54','editFixedCommitmentV54','deleteFixedCommitmentV54'].forEach(wrap);
 window.mkFixedCommitmentsFast=true;
})();

/* ===== Smart client search box: expense, expense edit, tasks (added Nov 28) ===== */
;(function(){
 const IDS=['maktabyExpenseClientListV10','mkExpEditClientListV10','maktabyTaskClientListV1091'];
 const SEL=IDS.map(i=>'input[list="'+i+'"]').join(',');
 // Another script (smart auto-fill) can swap the input's list attribute, so also find the client field by name inside its own form.
 function findList(t){const l=t.getAttribute&&t.getAttribute('list');if(l&&IDS.indexOf(l)>=0)return l;
  if(!t||t.tagName!=='INPUT'||!/client/i.test(t.name||''))return '';
  const c=t.closest('form,#modal,[role=dialog]');if(!c)return '';
  for(const id of IDS){if(c.querySelector('datalist[id="'+id+'"]'))return id}return ''}
 // Expense form: the client must be an existing client or "مصروفات عامة" (no free-typed names).
 document.addEventListener('submit',e=>{try{
  if(typeof formType==='undefined'||formType!=='expense')return;
  const f=e.target;if(!f||f.id!=='form')return;
  const inp=f.querySelector('input[name="client"]');if(!inp)return;
  const nzc=s=>String(s||'').replace(/[\u064B-\u065F\u0640]/g,'').replace(/\s+/g,' ').trim().toLocaleLowerCase('ar');
  const v=nzc(inp.value);
  if(v==='مصروفات عامة'||(db.clients||[]).some(c=>nzc(c.name)===v&&v))return;
  e.preventDefault();e.stopImmediatePropagation();
  alert('الاسم غير مسجل في العملاء. اختر اسمًا من القائمة أو اكتب «مصروفات عامة».');inp.focus();
 }catch(err){console.warn('mk expense client check',err)}},true);
 const norm=v=>String(v||'').replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[\u0660-\u0669]/g,d=>String(d.charCodeAt(0)-0x660)).trim().replace(/\s+/g,' ').toLocaleLowerCase('ar').replace(/[\u0623\u0625\u0622]/g,'\u0627').replace(/\u0649/g,'\u064A').replace(/\u0629/g,'\u0647');
 function search(q,items,max){
  const toks=norm(q).split(' ').filter(Boolean);max=max||8;
  if(!toks.length)return items.slice(0,max).map(x=>x.name);
  const out=[];
  for(let i=0;i<items.length;i++){const it=items[i];let ok=true;for(let k=0;k<toks.length;k++){if(it.n.indexOf(toks[k])<0){ok=false;break}}
   if(ok)out.push({name:it.name,s:(it.n.indexOf(toks[0])===0?0:1)*1000+it.n.length})}
  out.sort((a,b)=>a.s-b.s);return out.slice(0,max).map(x=>x.name);
 }
 let box=null,cur=null,hi=-1,skip=0,browse=false,cache=new WeakMap();
 function ensureBox(){if(box)return box;box=document.createElement('div');box.id='mkCsBox';box.setAttribute('role','listbox');box.dir='rtl';
  const s=box.style;s.position='fixed';s.zIndex='2147483600';s.background='#fff';s.color='#172536';s.border='1px solid #cbd5e1';s.borderRadius='10px';s.boxShadow='0 8px 28px #0004';s.maxHeight='320px';s.overflow='auto';s.display='none';s.fontSize='15px';
  box.addEventListener('mousedown',e=>e.preventDefault());document.body.appendChild(box);return box}
 function itemsFor(inp){
  let c=cache.get(inp);if(c)return c;
  const id=inp.dataset.mkCsList||inp.getAttribute('list');inp.dataset.mkCsList=id;
  const dl=document.getElementById(id);const names=dl?[...dl.options].map(o=>o.value):[];
  c=names.filter(Boolean).map(name=>({name,n:norm(name)}));cache.set(inp,c);return c}
 function place(inp){const r=inp.getBoundingClientRect();const b=ensureBox();const vv=window.visualViewport;
  const vh=vv?vv.height:window.innerHeight,vt=vv?vv.offsetTop:0;
  const below=vt+vh-r.bottom-8,above=r.top-vt-8;
  b.style.left=Math.max(4,r.left)+'px';b.style.width=Math.max(220,r.width)+'px';
  // Always fit in the visible area (also with the phone keyboard open): below the field if there is room, otherwise above.
  if(below>=180||below>=above){b.style.maxHeight=Math.max(120,Math.min(320,below))+'px';b.style.top=(r.bottom+2)+'px'}
  else{const h=Math.max(120,Math.min(320,above));b.style.maxHeight=h+'px';b.style.top=Math.max(4,r.top-2-Math.min(h,b.scrollHeight))+'px'}}
 function hide(){if(box)box.style.display='none';hi=-1}
 function pick(name){if(!cur)return;skip=Date.now()+500;cur.value=name;cur.dispatchEvent(new Event('input',{bubbles:true}));cur.dispatchEvent(new Event('change',{bubbles:true}));hide();try{cur.setCustomValidity('')}catch(e){}}
 function paint(){
  if(Date.now()<skip)return;const inp=cur;if(!inp)return;const b=ensureBox();const its=itemsFor(inp),cv=String(inp.value||'').trim();const whole=browse||!cv||its.some(x=>x.name===cv);const res=search(whole?'':inp.value,its,whole?80:12);
  b.textContent='';hi=-1;
  if(!res.length){const d=document.createElement('div');d.textContent='لا يوجد موكل مسجل بهذا الاسم. جرّب جزءًا آخر من الاسم، أو سجّل الموكل أولًا.';const s=d.style;s.padding='10px 12px';s.color='#64748b';s.fontSize='13px';b.appendChild(d)}
  res.forEach((name,i)=>{const d=document.createElement('div');d.setAttribute('role','option');d.textContent=name;d.dataset.i=i;const s=d.style;s.padding='10px 12px';s.cursor='pointer';s.borderBottom='1px solid #eef2f7';
   d.addEventListener('mousedown',e=>{e.preventDefault();pick(name)});d.addEventListener('touchstart',()=>{},{passive:true});
   d.addEventListener('mouseenter',()=>mark(i));b.appendChild(d)});
  if(b.parentNode!==document.body||document.body.lastElementChild!==b){document.body.appendChild(b)}
  b.style.display='block';place(inp)}
 function mark(i){if(!box)return;const k=box.querySelectorAll('[role=option]');k.forEach((e,j)=>{e.style.background=j===i?'#e8f0fe':''});hi=i}
 function setup(inp){
  if(inp.dataset.mkCs)return;inp.dataset.mkCs='1';inp.dataset.mkCsList=findList(inp)||inp.getAttribute('list');inp.removeAttribute('list');inp.setAttribute('autocomplete','off');
 }
 document.addEventListener('focusin',e=>{const t=e.target;if(!(t&&t.tagName==='INPUT'))return;
  if(t.matches&&(t.matches(SEL)||findList(t)))setup(t);
  if(t.dataset&&t.dataset.mkCs){cur=t;browse=true;paint();try{t.select()}catch(_){}}else if(box&&cur!==t)hide()});
 document.addEventListener('input',e=>{const t=e.target;if(t&&t.dataset&&t.dataset.mkCs){cur=t;browse=false;paint()}});
 document.addEventListener('click',e=>{const t=e.target;if(t&&t.dataset&&t.dataset.mkCs){cur=t;if(!box||box.style.display==='none')browse=true;paint()}});
 document.addEventListener('keydown',e=>{const t=e.target;if(!(t&&t.dataset&&t.dataset.mkCs)||!box||box.style.display==='none')return;
  const k=box.querySelectorAll('[role=option]');
  if(e.key==='ArrowDown'){e.preventDefault();if(k.length){mark((hi+1)%k.length);k[hi].scrollIntoView({block:'nearest'})}}
  else if(e.key==='ArrowUp'){e.preventDefault();if(k.length){mark((hi-1+k.length)%k.length);k[hi].scrollIntoView({block:'nearest'})}}
  else if(e.key==='Enter'&&hi>=0&&k[hi]){e.preventDefault();pick(k[hi].textContent)}
  else if(e.key==='Escape'){hide()}
  else if(e.key==='Tab'){hide()}},true);
 document.addEventListener('focusout',e=>{const t=e.target;if(t&&t.dataset&&t.dataset.mkCs)setTimeout(()=>{if(document.activeElement!==t)hide()},120)});
 window.addEventListener('resize',()=>{if(cur&&box&&box.style.display!=='none')place(cur)});try{if(window.visualViewport)window.visualViewport.addEventListener('resize',()=>{if(cur&&box&&box.style.display!=='none')place(cur)})}catch(_){}
 window.addEventListener('scroll',()=>{if(cur&&box&&box.style.display!=='none')place(cur)},true);
 window.mkClientSearch=function(q,names){return search(q,names.map(name=>({name,n:norm(name)})),8)};
 window.mkClientNorm=norm;
})();

/* ===== Appeal deadlines: suggested rules + weekend warning (added Nov 28) ===== */
;(function(){
 const PRE=[
  {id:'ar-preset-appeal-40',type:'استئناف',title:'استئناف حكم مدني/تجاري (مقترحة — تحتاج مراجعة المحامي)',days:40,startEvent:'عادةً من صدور الحكم، ومن الإعلان في الأحوال التي يحددها القانون — يحددها المحامي',source:'م227 فقرة 1 قانون المرافعات 13 لسنة 1968',note:'مقترحة من النظام. راجع بدء الميعاد وأي استثناءات (أحكام غيابية، وقف، انقطاع).'},
  {id:'ar-preset-appeal-15',type:'استئناف',title:'استئناف في المواد المستعجلة (مقترحة — تحتاج مراجعة المحامي)',days:15,startEvent:'عادةً من صدور الحكم — يحددها المحامي',source:'م227 فقرة 2 قانون المرافعات 13 لسنة 1968',note:'مقترحة من النظام. تأكد أن المادة مستعجلة فعلًا.'},
  {id:'ar-preset-cassation-60',type:'نقض',title:'طعن بالنقض (مقترحة — تحتاج مراجعة المحامي)',days:60,startEvent:'من تاريخ الحكم أو انقضاء ميعاد المعارضة/الحكم في المعارضة بحسب الحالة — يحددها المحامي',source:'م34 قانون 57 لسنة 1959 (راجع النص الحاكم للنقض المدني)',note:'مقترحة من النظام. يلزم إيداع الأسباب في نفس الميعاد.'},
  {id:'ar-preset-admin-60',type:'طعن إداري',title:'طعن أمام الإدارية العليا (مقترحة — تحتاج مراجعة المحامي)',days:60,startEvent:'من تاريخ صدور الحكم المطعون فيه',source:'م44 قانون مجلس الدولة 47 لسنة 1972',note:'مقترحة من النظام.'}
 ];
 const RM='mk_appeal_preset_removed';
 const removed=()=>{try{return JSON.parse(localStorage.getItem(RM)||'[]')}catch(e){return []}};
 function ensure(){try{
  if(typeof db==='undefined'||!db)return;
  if(!Array.isArray(db.appealRules))db.appealRules=[];
  const rm=removed();
  PRE.forEach(p=>{if(rm.includes(p.id)||db.appealRules.some(r=>r.id===p.id))return;db.appealRules.push({...p,distanceDays:0,extendHoliday:true,active:true,preset:true,createdAt:'',createdBy:'اقتراح النظام'})});
 }catch(e){}}
 try{const prior=render;render=function(){if(page==='cases')ensure();return prior.apply(this,arguments)}}catch(e){}
 try{const orm=window.removeAppealRuleV10;if(typeof orm==='function')window.removeAppealRuleV10=async function(id){
  const had=(db.appealRules||[]).some(r=>r.id===id);const r=await orm.apply(this,arguments);
  try{if(had&&String(id).indexOf('ar-preset-')===0&&!(db.appealRules||[]).some(x=>x.id===id)){const a=removed();a.push(id);localStorage.setItem(RM,JSON.stringify(a))}}catch(e){}
  return r}}catch(e){}
 try{const oc=window.calculateAppealDeadlineV10;if(typeof oc==='function')window.calculateAppealDeadlineV10=async function(){
  try{
   const rule=(db.appealRules||[]).find(x=>x.id===document.getElementById('v10AppealRule')?.value);
   const st=document.getElementById('v10AppealStart')?.value;
   if(rule&&/^\d{4}-\d{2}-\d{2}$/.test(st||'')){
    const p=st.split('-').map(Number);const dt=new Date(p[0],p[1]-1,p[2]+Number(rule.days||0)+Number(rule.distanceDays||0),12);const wd=dt.getDay();
    if(wd===5||wd===6){const nm=wd===5?'الجمعة':'السبت';
     if(!confirm('تنبيه: آخر يوم محسوب يقع يوم '+nm+'. قد يمتد الميعاد إلى أول يوم عمل بعده (م18 مرافعات)، لكن النظام سيحفظ التاريخ المحسوب الأبكر (الأحوط). لا تعتمد المد إلا بعد تأكيد المحامي. المتابعة؟'))return;}
   }
  }catch(e){}
  return oc.apply(this,arguments)}}catch(e){}
 window.mkAppealEnsurePresets=ensure;
})();

/* ===== WhatsApp session reminders, manual send (added Nov 30) ===== */
;(function(){
 const X=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const nz=s=>String(s||'').toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/\s+/g,' ').trim();
 const pad=n=>String(n).padStart(2,'0');
 const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
 const defDay=()=>{if(window.__mkTmrDay)return window.__mkTmrDay;const d=new Date();d.setDate(d.getDate()+1);return ymd(d)};
 const phone=v=>{
  let d=String(v||'').replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/[^0-9]/g,'');
  if(!d)return '';if(d.startsWith('00'))d=d.slice(2);else if(/^01[0-9]{9}$/.test(d))d='20'+d.slice(1);
  return /^[0-9]{10,15}$/.test(d)?d:'';
 };
 const dayName=s=>{try{const p=s.split('-').map(Number);return new Date(p[0],p[1]-1,p[2],12).toLocaleDateString('ar-EG-u-nu-latn',{weekday:'long'})}catch(e){return ''}};
 function sessionsOn(day){try{return (db.cases||[]).filter(c=>c&&!c.archived&&String(c.date||'').slice(0,10)===day)}catch(e){return []}}
 function clientPhone(name){
  const k=nz(name);if(!k)return '';
  const hits=(db.clients||[]).filter(c=>nz(c.name)===k);
  if(hits.length!==1)return '';          // ambiguous or none: never guess a number
  return phone(hits[0].phone)||phone(hits[0].phone2);
 }
 function clientMsg(c,day){
  return 'السيد/ة '+String(c.client||'').trim()+'،\nنذكّركم بأن جلسة دعواكم'+(c.number?' رقم '+c.number:'')+(c.court?' أمام '+c.court:'')+(c.circuit?' ('+c.circuit+')':'')+' يوم '+dayName(day)+' الموافق '+day+'.\nمكتب هاني شحاتة للمحاماة';
 }
 function digest(list,day){
  const rows=list.slice(0,40).map((c,i)=>(i+1)+') '+String(c.client||'—').trim()+' | '+(c.number?'دعوى '+c.number+' | ':'')+(c.court||'—')+(c.circuit?' | '+c.circuit:'')+(c.action?' | المطلوب: '+String(c.action).replace(/\s+/g,' ').slice(0,100):''));
  return 'جلسات يوم '+dayName(day)+' '+day+' ('+list.length+'):\n\n'+rows.join('\n')+(list.length>40?'\n... و'+(list.length-40)+' أخرى':'');
 }
 const open=url=>window.open(url,'_blank','noopener');
 function panel(){
  let day=defDay();
  let m=document.getElementById('mkRemModal');if(m)m.remove();
  m=document.createElement('div');m.id='mkRemModal';m.setAttribute('dir','rtl');
  m.style.cssText='position:fixed;inset:0;z-index:2147482000;background:#0007;display:flex;align-items:center;justify-content:center;padding:12px';
  const box=document.createElement('div');box.style.cssText='background:#fff;color:#172536;border-radius:14px;max-width:640px;width:100%;max-height:88vh;overflow:auto;padding:14px 16px;box-shadow:0 10px 40px #0006';
  m.appendChild(box);document.body.appendChild(m);
  m.addEventListener('mousedown',e=>{if(e.target===m)m.remove()});
  function draw(){
   const list=sessionsOn(day);
   box.innerHTML='<div style="display:flex;align-items:center;gap:8px;margin-bottom:8px"><b style="flex:1;font-size:16px">📲 تذكيرات الجلسات على واتساب</b><button type="button" class="btn light" data-x>إغلاق</button></div>'+
    '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:8px"><label>التاريخ <input type="date" data-d value="'+X(day)+'" style="padding:5px;border:1px solid #cfd6df;border-radius:8px"></label><span style="color:#667;font-size:12px">'+X(dayName(day))+' · '+list.length+' جلسة</span>'+(list.length?'<button type="button" class="btn goldbtn" data-dg>إرسال ملخص اليوم (لك أو للمحامين)</button>':'')+'</div>'+
    '<div style="font-size:12px;color:#667;margin-bottom:6px">كل زر يفتح واتساب بالرسالة جاهزة وتضغط إرسال بنفسك. لا يُرسل شيء تلقائيا. رسالة الموكل لا تحتوي على أتعاب ولا ملاحظات داخلية.</div>'+
    (list.length?list.map((c,i)=>{const p=clientPhone(c.client);return '<div style="padding:8px 0;border-top:1px solid #e6eaf0;display:flex;gap:8px;align-items:center;flex-wrap:wrap"><div style="flex:1;min-width:200px"><b>'+X(c.client||'—')+'</b><div style="font-size:12px;color:#667">'+X(c.number||'')+' · '+X(c.court||'')+(c.circuit?' · '+X(c.circuit):'')+'</div></div>'+(p?'<button type="button" class="btn light" data-c="'+i+'">إرسال للموكل</button>':'<span style="font-size:12px;color:#a66">لا يوجد رقم مسجل لهذا الموكل (أو الاسم مكرر)</span>')+'</div>'}).join(''):'<div style="padding:12px;color:#778">لا توجد جلسات في هذا اليوم.</div>');
   box.querySelector('[data-x]').onclick=()=>m.remove();
   box.querySelector('[data-d]').onchange=e=>{if(/^\d{4}-\d{2}-\d{2}$/.test(e.target.value)){day=e.target.value;draw()}};
   const dg=box.querySelector('[data-dg]');if(dg)dg.onclick=()=>open('https://wa.me/?text='+encodeURIComponent(digest(list,day)));
   box.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>{const c=list[+b.dataset.c];const p=clientPhone(c.client);if(p)open('https://wa.me/'+p+'?text='+encodeURIComponent(clientMsg(c,day)))});
  }
  draw();
 }
 function inject(){
  const b=document.getElementById('mkTmr');if(!b||b.querySelector('[data-rem]'))return;
  const h=b.firstElementChild;if(!h)return;
  const btn=document.createElement('button');btn.type='button';btn.className='btn goldbtn';btn.dataset.rem='1';btn.textContent='📲 إرسال تذكير واتساب';btn.onclick=panel;
  h.insertBefore(btn,h.children[1]||null);
 }
 try{let q=null;new MutationObserver(()=>{if(q)return;q=setTimeout(()=>{q=null;try{inject()}catch(e){}},200)}).observe(document.body,{childList:true,subtree:true})}catch(_){}
 window.mkRemPanel=panel;window.mkRemClientMsg=clientMsg;window.mkRemDigest=digest;
 try{inject()}catch(e){}
})();

/* ===== Accounts page: tabs instead of a long page, compact summary cards (added Dec 1) ===== */
;(function(){
 if(typeof render!=='function')return;
 const KEY='mk_acc_tab';
 if(!document.getElementById('mkAccCss')){const st=document.createElement('style');st.id='mkAccCss';st.textContent=
  '.mk-acc-stats{grid-template-columns:repeat(auto-fit,minmax(170px,1fr))!important;gap:10px!important}'+
  '.mk-acc-stats .card{padding:12px 14px!important;min-height:0!important;height:auto!important}'+
  '.mk-acc-stats .statnum{font-size:22px!important;margin:4px 0!important}'+
  '.mk-acc-stats .statlabel{font-size:13px!important}'+
  '.mk-acc-stats .sub{font-size:11px!important;margin-top:2px!important}'+
  '#mkAccTabs{display:flex;gap:6px;overflow-x:auto;padding:4px 2px 8px;margin:6px 0 10px;border-bottom:1px solid #e3e8ef;-webkit-overflow-scrolling:touch}'+
  '#mkAccTabs button{flex:0 0 auto;border:1px solid #d8e0e8;background:#fff;color:#172536;border-radius:10px;padding:9px 16px;font-weight:700;cursor:pointer;font-size:14px;white-space:nowrap}'+
  '#mkAccTabs button[aria-selected=true]{background:#c9a24b;border-color:#c9a24b;color:#fff}'+
  '#mkAccTabs .mkb{display:inline-block;min-width:18px;margin-inline-start:6px;padding:0 6px;border-radius:9px;background:#d33;color:#fff;font-size:11px}';
  document.head.appendChild(st)}
 function tabify(){
  const app=document.getElementById('app');if(!app||typeof page==='undefined'||page!=='officeAccounts')return;
  const secs=[...app.querySelectorAll(':scope > section.maktaby-account-accordion')];
  if(!secs.length)return;
  const st=app.querySelector(':scope > .stats');if(st)st.classList.add('mk-acc-stats');
  let bar=document.getElementById('mkAccTabs');if(bar)bar.remove();
  const items=secs.map((s,i)=>{const btn=s.querySelector(':scope > button');const body=s.querySelector(':scope > div');
   const title=((btn&&btn.firstElementChild)?btn.firstElementChild.textContent:'').trim()||('قسم '+(i+1));
   const m=(body&&body.querySelector('h3,h4')?body.querySelector('h3,h4').textContent:'').match(/\((\d+)\)/);
   return {s,btn,body,title,count:m?Number(m[1]):0}});
  let active=null;try{active=sessionStorage.getItem(KEY)}catch(_){}
  if(!items.some(x=>x.title===active))active=(items.find(x=>x.count>0)||items[0]).title;
  bar=document.createElement('div');bar.id='mkAccTabs';bar.setAttribute('role','tablist');bar.dir='rtl';
  const show=title=>{try{sessionStorage.setItem(KEY,title)}catch(_){}
   items.forEach(x=>{const on=x.title===title;x.s.style.display=on?'':'none';if(x.body)x.body.hidden=!on;if(x.btn)x.btn.style.display='none';x.tab.setAttribute('aria-selected',String(on))})};
  items.forEach(x=>{const b=document.createElement('button');b.type='button';b.setAttribute('role','tab');b.innerHTML='';b.append(document.createTextNode(x.title));
   if(x.count>0){const c=document.createElement('span');c.className='mkb';c.textContent=String(x.count);b.append(c)}
   b.onclick=()=>show(x.title);x.tab=b;bar.append(b)});
  secs[0].parentNode.insertBefore(bar,secs[0]);
  show(active);
 }
 window.__mkAfterRenderExtras=(window.__mkAfterRenderExtras||[]);window.__mkAfterRenderExtras.push(function(){try{tabify()}catch(e){console.warn('mk accounts tabs',e)}});
 window.mkAccTabify=tabify;
})();


/* ===== Activity log: paging + filters (added Dec 1) ===== */
;(function(){
 const PAGE=50;
 function css(){if(document.getElementById('mkAuditCss'))return;const s=document.createElement('style');s.id='mkAuditCss';
  s.textContent='#mkAuditBar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 12px}#mkAuditBar input,#mkAuditBar select{padding:9px 10px;border:1px solid #cbd5e1;border-radius:10px;font-family:inherit;font-size:14px;background:#fff;color:#172536;min-width:150px}#mkAuditBar input{flex:1 1 220px}#mkAuditBar .mkAuditCount{color:#64748b;font-size:13px}#mkAuditBar button{padding:9px 16px;border-radius:10px;border:1px solid #cbd5e1;background:#fff;cursor:pointer;font-family:inherit;font-size:14px}#mkAuditBar button.mkAuditMore{background:#0f2743;color:#fff;border-color:#0f2743}';
  document.head.appendChild(s)}
 function build(table){
  const tb=table.querySelector('tbody');if(!tb)return;const rows=[...tb.rows];if(!rows.length)return;
  const wrap=table.parentElement;if(!wrap||!wrap.parentElement)return;
  const cell=(r,i)=>(r.cells[i]?r.cells[i].textContent:'').trim();
  const acts=[...new Set(rows.map(r=>cell(r,2)).filter(Boolean))];
  const secs=[...new Set(rows.map(r=>cell(r,3)).filter(Boolean))];
  const SEC={'clients':'العملاء','cases':'القضايا','tasks':'المهام','expenses':'المصروفات','cloud_expenses':'المصروفات','wallet_transactions':'حركات العهد','transactions':'الحركات المالية','announcements':'الإعلانات','announcement_received':'الإعلانات','powers':'التوكيلات','poa':'التوكيلات','employees':'الموظفون','enumerations':'أرقام الحصر','payroll':'الرواتب','agreements':'الاتفاقات','incomes':'الوارد','fees':'الأتعاب','bonus_request':'البونص','staff':'الموظفون','office':'المكتب'};
  const lab=v=>SEC[v]||v;
  const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const bar=document.createElement('div');bar.id='mkAuditBar';
  bar.innerHTML='<input type="search" id="mkAuditQ" placeholder="ابحث في السجل: اسم، رقم، تفاصيل"><select id="mkAuditAct"><option value="">كل الإجراءات</option>'+acts.map(a=>'<option value="'+esc(a)+'">'+esc(a)+'</option>').join('')+'</select><select id="mkAuditSec"><option value="">كل الأقسام</option>'+secs.map(a=>'<option value="'+esc(a)+'">'+esc(lab(a))+'</option>').join('')+'</select><span class="mkAuditCount" id="mkAuditCount"></span><button type="button" class="mkAuditMore" id="mkAuditMore">عرض المزيد</button>';
  wrap.parentElement.insertBefore(bar,wrap);
  const q=bar.querySelector('#mkAuditQ'),sa=bar.querySelector('#mkAuditAct'),ss=bar.querySelector('#mkAuditSec'),cnt=bar.querySelector('#mkAuditCount'),more=bar.querySelector('#mkAuditMore');
  const st={shown:PAGE};
  function apply(){
   const t=(q.value||'').trim().toLowerCase(),a=sa.value,sec=ss.value;
   let matched=0,shown=0;
   for(const r of rows){
    const ok=(!t||r.textContent.toLowerCase().indexOf(t)>=0)&&(!a||cell(r,2)===a)&&(!sec||cell(r,3)===sec);
    if(!ok){r.style.display='none';continue}
    matched++;
    if(shown<st.shown){r.style.display='';shown++}else r.style.display='none';
   }
   cnt.textContent='عرض '+shown+' من '+matched;
   more.style.display=shown<matched?'':'none';
  }
  bar.addEventListener('input',()=>{st.shown=PAGE;apply()});
  bar.addEventListener('change',()=>{st.shown=PAGE;apply()});
  more.addEventListener('click',()=>{st.shown+=PAGE;apply()});
  apply();
 }
 const SKIP=new Set(['record_id','request_id','id','case_id','employee_id','cloudId','user_id','actor_id','created_at','updated_at','section','action','label','before','after','payload','operation']);
 const LBL={amount:'المبلغ',category:'البند',description:'الوصف',expense_date:'تاريخ المصروف',date:'التاريخ',status:'الحالة',client:'الموكل',client_name:'الموكل',number:'الرقم',receivedBy:'من استلم',receivedDate:'تاريخ الاستلام',employee:'الموظف',employee_name:'الموظف',name:'الاسم',court:'المحكمة',roll:'الرول',decision:'القرار',judgment:'الحكم',session:'الجلسة',title:'العنوان',value:'القيمة',reason:'السبب',note:'ملاحظة',total:'الإجمالي',phone:'الهاتف',type:'النوع',entry_type:'نوع الحركة',created_by:'بواسطة',request_type:'نوع الطلب',review_note:'ملاحظة المراجعة',accused:'المتهم',caseNumber:'رقم الدعوى',enrollmentNumber:'رقم الحصر'};
 const VAL={INSERT:'إضافة',UPDATE:'تعديل',DELETE:'حذف',approved:'معتمد',rejected:'مرفوض',pending:'معلق',credit:'إضافة عهدة',debit:'مصروف'};
 function val(v){
  if(v===null||v===undefined||v==='')return '—';
  if(typeof v==='boolean')return v?'نعم':'لا';
  if(typeof v==='object')return JSON.stringify(v);
  const m=VAL[v];
  return m||String(v);
 }
 function pairs(o,d){
  if(!o||typeof o!=='object')return val(o);
  d=d||0;const out=[];
  for(const k of Object.keys(o)){
   if(SKIP.has(k))continue;
   const v=o[k],L=LBL[k]||k;
   if(v&&typeof v==='object'&&!Array.isArray(v)){if(d<2){const sub=pairs(v,d+1);if(sub)out.push(L+': '+sub)}continue}
   out.push(L+': '+val(v));
  }
  return out.join('، ');
 }
 function diffLines(b,a){
  const keys=[...new Set([...Object.keys(b||{}),...Object.keys(a||{})])].filter(k=>!SKIP.has(k));
  const out=[];
  for(const k of keys){
   if(JSON.stringify((b||{})[k])===JSON.stringify((a||{})[k]))continue;
   out.push((LBL[k]||k)+': '+val((b||{})[k])+' ← '+val((a||{})[k]));
  }
  return out;
 }
 function pretty(t){
  for(const r of t.querySelectorAll('tbody tr')){
   const c=r.cells[r.cells.length-1];if(!c)continue;
   const txt=c.textContent.trim();if(!txt||txt[0]!=='{')continue;
   let d;try{d=JSON.parse(txt)}catch(e){continue}
   let lines=[];
   if(d&&(d.before!==undefined||d.after!==undefined)){
    if(d.before&&d.after)lines=diffLines(d.before,d.after);
    else if(d.after){const p=pairs(d.after);if(p)lines=[p]}
    else {const p=pairs(d.before);if(p)lines=[p]}
    if(!lines.length)lines=['لا تغييرات في الحقول المعروضة'];
   }else{const p=pairs(d);lines=p?[p]:[]}
   if(!lines.length)continue;
   c.textContent='';
   const box=document.createElement('div');
   lines.forEach(L=>{const dv=document.createElement('div');dv.style.cssText='white-space:normal;line-height:1.7';dv.textContent=L;box.appendChild(dv)});
   c.appendChild(box);
  }
 }
 function scan(){
  const c=document.getElementById('auditContent');if(!c)return;
  const t=c.querySelector('table');if(!t||t.dataset.mkPaged==='1')return;
  t.dataset.mkPaged='1';css();pretty(t);build(t);
 }
 let tm=null;const kick=()=>{clearTimeout(tm);tm=setTimeout(scan,120)};
 try{new MutationObserver(kick).observe(document.body,{childList:true,subtree:true})}catch(e){}
 kick();
})();

/* ===== Archive page: tabs + row paging (added Dec 1) ===== */
;(function(){
 const PAGE=50;
 function css(){if(document.getElementById('mkArcCss'))return;const s=document.createElement('style');s.id='mkArcCss';
  s.textContent='#mkArcTabs{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 14px}#mkArcTabs [role=tab]{display:inline-flex;align-items:center;gap:6px;padding:9px 14px;border:1px solid #cbd5e1;border-radius:999px;background:#fff;color:#172536;font-family:inherit;font-size:14px;cursor:pointer}#mkArcTabs [role=tab][aria-selected="true"]{background:#c9a227;border-color:#c9a227;color:#fff}#mkArcTabs .mkb{background:#0f2743;color:#fff;border-radius:999px;padding:1px 8px;font-size:12px}#mkArcTabs [role=tab][aria-selected="true"] .mkb{background:#fff;color:#8a6d12}.mkArcMore{display:flex;align-items:center;gap:10px;margin:10px 0 2px}.mkArcMore span{color:#64748b;font-size:13px}.mkArcMore button{padding:9px 16px;border-radius:10px;border:1px solid #0f2743;background:#0f2743;color:#fff;cursor:pointer;font-family:inherit;font-size:14px}';
  document.head.appendChild(s)}
 function pag(table){
  if(!table||table.dataset.mkP==='1')return;const rows=[...table.querySelectorAll('tbody tr')];if(!rows.length)return;
  table.dataset.mkP='1';const wrap=table.parentElement;if(!wrap||!wrap.parentElement)return;
  let shown=PAGE;
  const foot=document.createElement('div');foot.className='mkArcMore';
  const cnt=document.createElement('span'),btn=document.createElement('button');btn.type='button';btn.textContent='عرض المزيد';
  foot.appendChild(cnt);foot.appendChild(btn);
  const apply=()=>{let v=0;rows.forEach((r,i)=>{const on=i<shown;r.style.display=on?'':'none';if(on)v++});cnt.textContent='عرض '+v+' من '+rows.length;btn.style.display=v<rows.length?'':'none'};
  btn.addEventListener('click',()=>{shown+=PAGE;apply()});
  wrap.parentElement.insertBefore(foot,wrap.nextSibling);apply();
 }
 function pagAll(){document.querySelectorAll('#app section.panel table').forEach(pag)}
 function build(){
  const app=document.getElementById('app');if(!app)return;
  if(!document.getElementById('archiveSearchInput'))return;
  if(document.getElementById('mkArcTabs')){pagAll();return}
  const secs=[...app.querySelectorAll('section.panel')].filter(s=>s.querySelector('table'));
  if(!secs.length)return;
  css();
  const items=secs.map(s=>{const h=s.querySelector('h3');const t=(h?h.textContent:'').trim().replace(/\s*—\s*الأرشيف\s*$/,'');const n=s.querySelectorAll('tbody tr').length;return {s,t,n}}).filter(x=>x.t);
  if(!items.length)return;
  const bar=document.createElement('div');bar.id='mkArcTabs';bar.setAttribute('role','tablist');
  let active=sessionStorage.getItem('mk_arc_tab')||'';
  if(!items.some(x=>x.t===active))active=(items.find(x=>x.n>0)||items[0]).t;
  const show=t=>{items.forEach(x=>{x.s.style.display=x.t===t?'':'none'});[...bar.querySelectorAll('[role=tab]')].forEach(b=>b.setAttribute('aria-selected',String(b.dataset.t===t)));try{sessionStorage.setItem('mk_arc_tab',t)}catch(_){}};
  items.forEach(x=>{const b=document.createElement('button');b.type='button';b.setAttribute('role','tab');b.dataset.t=x.t;b.appendChild(document.createTextNode(x.t));
   if(x.n>0){const c=document.createElement('span');c.className='mkb';c.textContent=String(x.n);b.appendChild(c)}
   b.addEventListener('click',()=>show(x.t));bar.appendChild(b)});
  secs[0].parentNode.insertBefore(bar,secs[0]);
  show(active);pagAll();
 }
 let tm=null;const kick=()=>{clearTimeout(tm);tm=setTimeout(build,120)};
 try{new MutationObserver(kick).observe(document.body,{childList:true,subtree:true})}catch(e){}
 kick();
})();

/* ===== Appeal deadline at case end: archive-row button, editable form, daily reminder until filing is recorded (added Dec 1) ===== */
;(function(){
 const X=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const pad=n=>String(n).padStart(2,'0');
 const fmtD=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
 const todayS=()=>fmtD(new Date());
 const parseD=s=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s||''));if(!m)return null;const d=new Date(+m[1],+m[2]-1,+m[3],12);return d.getFullYear()===+m[1]&&d.getMonth()===+m[2]-1&&d.getDate()===+m[3]?d:null;};
 const addDaysS=(s,n)=>{const d=parseD(s);if(!d)return null;d.setDate(d.getDate()+n);return fmtD(d)};
 const left=x=>{const d=parseD(x&&x.dueDate);if(!d)return 99999;const t=new Date();t.setHours(12,0,0,0);return Math.round((d-t)/86400000)};
 const lead=x=>{const n=Number(x&&x.remindBeforeDays);return n>0?n:10};
 function calcs(){try{return (typeof db!=='undefined'&&db&&Array.isArray(db.appealCalculations))?db.appealCalculations:[]}catch(e){return []}}
 function archCase(i){try{return (db.caseArchive||[])[i]||null}catch(e){return null}}
 function forCase(c){if(!c)return [];const id=String(c.caseId||c.id||'');return calcs().filter(x=>(id&&String(x.caseId||'')===id)||(String(x.client||'').trim()===String(c.client||'').trim()&&String(x.caseNumber||'').trim()===String(c.number||'').trim()))}
 function suggestDays(type){const t=calcs().find(x=>x.appealType===type&&Number(x.baseDays)>0);return t?Number(t.baseDays):''}
 function suggestLead(){const t=calcs().find(x=>Number(x.remindBeforeDays)>0);return t?Number(t.remindBeforeDays):10}
 async function persist(){try{if(typeof save==='function')await save();else localStorage.setItem(STORAGE_KEY,JSON.stringify(db));}catch(e){console.warn('mk appeal save',e)}}
 function statusLine(x){if(x.filed)return 'تم رفع الطعن'+(x.filedDate?' في '+x.filedDate:'');const l=left(x);if(l===99999)return x.status||'';if(l<0)return 'متأخر '+Math.abs(l)+' يوم عن آخر يوم تقديري';if(l===0)return 'آخر يوم تقديري هو اليوم';return 'متبقٍ '+l+' يوم';}
 function calcRow(x){
  return '<div style="padding:8px 0;border-top:1px solid #e6eaf0;display:flex;gap:8px;align-items:center;flex-wrap:wrap"><div style="flex:1;min-width:210px"><b>'+X(x.appealType||'طعن')+'</b> — آخر يوم تقديري: <b>'+X(x.dueDate||'—')+'</b><div style="font-size:12px;color:#667">بدء الميعاد: '+X(x.startEvent||'—')+' ('+X(x.startDate||'—')+') · '+Number(x.baseDays||0)+' يوم · التنبيه قبله بـ '+lead(x)+' يوم</div><div style="font-size:12px;color:'+(x.filed?'#27632a':'#a66')+'">'+X(statusLine(x))+'</div></div>'+(x.filed?'':'<button type="button" class="btn light" data-file="'+X(x.id)+'">✔ تسجيل رفع الطعن</button>')+'</div>';
 }
 async function markFiled(id){
  const x=calcs().find(y=>y.id===id);if(!x)return;
  const d=prompt('تاريخ رفع الطعن فعليًا (YYYY-MM-DD):',todayS());if(d===null)return;
  if(!parseD(d))return alert('صيغة التاريخ غير صحيحة.');
  x.filed=true;x.filedDate=d;x.status='تم رفع الطعن في '+d;x.filedBy=(typeof currentUser!=='undefined'&&currentUser&&currentUser.name)||'';
  try{const cs=[...(db.cases||[]),...(db.caseArchive||[])];const cid=String(x.caseId||'');const c=cs.find(y=>(cid&&String(y.caseId||y.id||'')===cid)||(String(y.client||'').trim()===String(x.client||'').trim()&&String(y.number||'').trim()===String(x.caseNumber||'').trim()));if(c&&Array.isArray(c.appealDeadlines)){const r=c.appealDeadlines.find(y=>y.id===x.id);if(r){r.filed=true;r.filedDate=d;r.status=x.status;}}}catch(e){}
  await persist();
  (window.__mkaRfs||[]).forEach(f=>{try{f()}catch(e){}});
 }
 function openModal(archiveIdx){
  const c=archCase(archiveIdx);if(!c)return alert('لم يتم العثور على القضية في الأرشيف.');
  let m=document.getElementById('mkAppealCaseModal');if(m)m.remove();
  m=document.createElement('div');m.id='mkAppealCaseModal';m.setAttribute('dir','rtl');
  m.style.cssText='position:fixed;inset:0;z-index:2147482000;background:#0007;display:flex;align-items:center;justify-content:center;padding:12px';
  const box=document.createElement('div');box.style.cssText='background:#fff;color:#172536;border-radius:14px;max-width:560px;width:100%;max-height:88vh;overflow:auto;padding:14px 16px;box-shadow:0 10px 40px #0006';
  m.appendChild(box);document.body.appendChild(m);
  m.addEventListener('mousedown',e=>{if(e.target===m)m.remove()});
  function due(){const st=box.querySelector('[data-f=start]').value,n=Number(box.querySelector('[data-f=days]').value);return (parseD(st)&&Number.isInteger(n)&&n>0)?addDaysS(st,n):''}
  function paintDue(){const d=due();box.querySelector('[data-due]').textContent=d?('آخر يوم تقديري للطعن: '+d+' (يوم الواقعة لا يدخل في المدة)'):'أدخل تاريخ البدء وعدد الأيام ليظهر آخر يوم تقديري'}
  function draw(){
   const mine=forCase(c);
   box.innerHTML='<div style="display:flex;align-items:center;gap:8px;margin-bottom:8px"><b style="flex:1;font-size:16px">⚖️ حساب مواعيد الطعن</b><button type="button" class="btn light" data-x>إغلاق</button></div>'+
   '<div style="font-size:13px;color:#445;margin-bottom:8px">القضية: <b>'+X(c.client||'—')+'</b>'+(c.number?' — دعوى رقم '+X(c.number):'')+(c.court?' — '+X(c.court):'')+(c.judgmentSessionDate?'<br>جلسة الحكم: '+X(c.judgmentSessionDate):'')+'</div>'+
   '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">'+
   '<label style="font-size:13px">نوع الطعن<select data-f=type style="width:100%;padding:7px;border:1px solid #cfd6df;border-radius:8px"><option value="">اختر</option><option>استئناف</option><option>نقض</option></select></label>'+
   '<label style="font-size:13px">واقعة بدء الميعاد<select data-f=event style="width:100%;padding:7px;border:1px solid #cfd6df;border-radius:8px"><option>من تاريخ صدور الحكم</option><option>من تاريخ إعلان الحكم</option><option>واقعة أخرى يحددها المحامي</option></select></label>'+
   '<label style="font-size:13px">تاريخ بدء الميعاد<input type="date" data-f=start value="'+X(c.judgmentSessionDate||'')+'" style="width:100%;padding:7px;border:1px solid #cfd6df;border-radius:8px"></label>'+
   '<label style="font-size:13px">عدد أيام الميعاد<input type="number" min="1" max="1000" data-f=days placeholder="يكتبه المحامي" style="width:100%;padding:7px;border:1px solid #cfd6df;border-radius:8px"></label>'+
   '<label style="font-size:13px">التنبيه قبل الميعاد بـ (أيام)<input type="number" min="1" max="60" data-f=lead value="'+suggestLead()+'" style="width:100%;padding:7px;border:1px solid #cfd6df;border-radius:8px"></label>'+
   '</div>'+
   '<div data-due class="notice" style="margin-top:8px"></div>'+
   '<div class="actions" style="margin-top:10px"><button type="button" class="btn goldbtn" data-save>احسب واحفظ على ملف القضية</button></div>'+
   '<div style="font-size:12px;color:#667;margin-top:8px">لا يفترض النظام مدة قانونية من تلقاء نفسه؛ عدد الأيام وواقعة البدء يحددهما المحامي في هذا النموذج ويمكن تعديلهما كل مرة. بعد الحفظ يبدأ تنبيه يومي قبل الميعاد بالمدة المحددة ويستمر حتى تسجيل رفع الطعن.</div>'+
   '<h3 style="margin:14px 0 4px;font-size:14px">المواعيد المحفوظة لهذه القضية</h3><div data-list>'+(mine.length?mine.map(calcRow).join(''):'<div style="padding:8px;color:#778;font-size:13px">لا توجد مواعيد طعن محفوظة لهذه القضية بعد.</div>')+'</div>';
   box.querySelector('[data-x]').onclick=()=>m.remove();
   box.querySelectorAll('[data-f]').forEach(el=>el.addEventListener('input',paintDue));
   box.querySelector('[data-f=type]').addEventListener('change',()=>{const s=suggestDays(box.querySelector('[data-f=type]').value);if(s!==''&&!box.querySelector('[data-f=days]').value)box.querySelector('[data-f=days]').value=s;paintDue()});
   box.querySelector('[data-save]').onclick=async()=>{
    const type=box.querySelector('[data-f=type]').value;
    const event=box.querySelector('[data-f=event]').value;
    const start=box.querySelector('[data-f=start]').value;
    const days=Number(box.querySelector('[data-f=days]').value);
    const ld=Number(box.querySelector('[data-f=lead]').value)||10;
    if(!type)return alert('اختر نوع الطعن (استئناف / نقض).');
    if(!parseD(start))return alert('أدخل تاريخ بدء الميعاد الصحيح.');
    if(!Number.isInteger(days)||days<1||days>1000)return alert('أدخل عدد أيام الميعاد (رقم صحيح من 1 إلى 1000).');
    const dueDate=addDaysS(start,days);
    const item={id:'ac-'+Date.now(),client:c.client||'',caseNumber:c.number||'',court:c.court||'',caseId:String(c.caseId||c.id||''),judgmentDate:c.judgmentSessionDate||'',judgmentText:c.judgmentText||'',appealType:type,startEvent:event,startDate:start,baseDays:days,distanceDays:0,remindBeforeDays:ld,dueDate,filed:false,filedDate:'',calculatedAt:new Date().toISOString(),calculatedBy:(typeof currentUser!=='undefined'&&currentUser&&currentUser.name)||'',status:'تقديري — ينتظر مراجعة واعتماد المحامي'};
    try{if(!Array.isArray(db.appealCalculations))db.appealCalculations=[];db.appealCalculations.unshift(item);c.appealDeadlines=Array.isArray(c.appealDeadlines)?c.appealDeadlines:[];c.appealDeadlines.unshift({...item});}catch(e){}
    await persist();
    alert('تم حفظ الميعاد على ملف القضية.\nآخر يوم تقديري للطعن: '+dueDate+'\nيبدأ التنبيه اليومي قبل الميعاد بـ '+ld+' يوم ويستمر حتى تسجيل رفع الطعن.');
    draw();
   };
   box.querySelectorAll('[data-file]').forEach(b=>b.onclick=()=>markFiled(b.dataset.file));
   const rf=()=>{if(document.body.contains(m))draw()};
   if(!window.__mkaRfs)window.__mkaRfs=[];window.__mkaRfs.push(rf);
   paintDue();
  }
  draw();
 }
 /* daily reminder: starts <lead> days before the deadline (default 10), repeats every day until the filing is recorded */
 const DAYKEY='mk_appeal_remind_v1';
 function dueList(){return calcs().filter(x=>!x.filed&&parseD(x.dueDate)&&left(x)<=lead(x))}
 function remindCheck(force){
  const list=dueList();if(!list.length)return;
  const t=todayS();let seen={};try{seen=JSON.parse(localStorage.getItem(DAYKEY)||'{}')}catch(e){}
  const fresh=list.filter(x=>seen[x.id]!==t);
  if(!force&&!fresh.length)return;
  const show=force?list:fresh;
  show.forEach(x=>seen[x.id]=t);try{localStorage.setItem(DAYKEY,JSON.stringify(seen))}catch(e){}
  let m=document.getElementById('mkAppealRemindModal');if(m)m.remove();
  m=document.createElement('div');m.id='mkAppealRemindModal';m.setAttribute('dir','rtl');
  m.style.cssText='position:fixed;inset:0;z-index:2147482001;background:#0007;display:flex;align-items:center;justify-content:center;padding:12px';
  const box=document.createElement('div');box.style.cssText='background:#fff;color:#172536;border-radius:14px;max-width:560px;width:100%;max-height:85vh;overflow:auto;padding:14px 16px;box-shadow:0 10px 40px #0006';
  m.appendChild(box);document.body.appendChild(m);
  m.addEventListener('mousedown',e=>{if(e.target===m)m.remove()});
  box.innerHTML='<div style="display:flex;align-items:center;gap:8px;margin-bottom:8px"><b style="flex:1;font-size:16px">⏳ تنبيه مواعيد الطعن</b><button type="button" class="btn light" data-x>إغلاق تنبيه اليوم</button></div>'+
   '<div style="font-size:12px;color:#667;margin-bottom:6px">يظهر هذا التنبيه يوميًا حتى يتم تسجيل رفع الطعن لكل ميعاد.</div>'+
   show.map(x=>'<div style="padding:8px 0;border-top:1px solid #e6eaf0;display:flex;gap:8px;align-items:center;flex-wrap:wrap"><div style="flex:1;min-width:210px"><b>'+X(x.client||'—')+'</b> — دعوى '+X(x.caseNumber||'—')+' — '+X(x.appealType||'طعن')+'<div style="font-size:12px;color:#a66">آخر يوم تقديري: <b>'+X(x.dueDate)+'</b> · '+X(statusLine(x))+'</div></div><button type="button" class="btn goldbtn" data-file="'+X(x.id)+'">✔ تسجيل رفع الطعن</button></div>').join('');
  box.querySelector('[data-x]').onclick=()=>m.remove();
  box.querySelectorAll('[data-file]').forEach(b=>b.onclick=async()=>{await markFiled(b.dataset.file);if(document.body.contains(m))m.remove()});
 }
 /* inject a "مواعيد الطعن" button into each finished-case row on the archive page */
 function injectButtons(){
  try{
   if(typeof page==='undefined'||page!=='archive')return;
   const hs=[...document.querySelectorAll('#app h3')].find(h=>h.textContent.indexOf('القضايا والجلسات المنتهية')>=0);
   if(!hs)return;const sec=hs.closest('section');if(!sec)return;
   sec.querySelectorAll('tbody tr').forEach(tr=>{
    if(tr.dataset.mkaBtn)return;tr.dataset.mkaBtn='1';
    const tl=tr.querySelector('button[onclick*="openCaseTimeline109"]');if(!tl)return;
    const mm=/openCaseTimeline109\((\d+)/.exec(tl.getAttribute('onclick')||'');if(!mm)return;
    const b=document.createElement('button');b.type='button';b.className='btn goldbtn';b.textContent='⚖️ مواعيد الطعن';
    b.addEventListener('click',()=>openModal(+mm[1]));
    tl.parentNode.insertBefore(b,tl);
   });
  }catch(e){}
 }
 try{window.__mkAfterRenderExtras=(window.__mkAfterRenderExtras||[]);window.__mkAfterRenderExtras.push(function(){try{injectButtons()}catch(e){}try{remindCheck(false)}catch(e){}})}catch(e){}
 /* offer the calculation right after a case is ended */
 try{const oa=window.archiveCase;if(typeof oa==='function'&&!oa.__mka){const w=function(){const before=(db.caseArchive||[]).length;const r=oa.apply(this,arguments);try{if((db.caseArchive||[]).length>before){const idx=db.caseArchive.length-1;setTimeout(()=>{try{if(confirm('هل تريد حساب مواعيد الطعن (استئناف / نقض) لهذه القضية الآن؟'))openModal(idx)}catch(e){}},60)}}catch(e){}return r};w.__mka=1;window.archiveCase=w}}catch(e){}
 window.mkAppealCaseModal=openModal;window.mkAppealRemindCheck=remindCheck;window.mkAppealMarkFiled=markFiled;
 try{setTimeout(()=>remindCheck(false),4000)}catch(e){}
})();


/* ===== Stability: clear banner + retry on cloud-load failure; pause cloud sync until a load succeeds (added Dec 1) ===== */
;(function(){
 const LIMIT=3;
 function banner(){
  let b=document.getElementById('mkCloudFailBar');
  if(!b){
   b=document.createElement('div');b.id='mkCloudFailBar';b.setAttribute('dir','rtl');
   b.style.cssText='position:fixed;left:12px;right:12px;bottom:12px;z-index:2147481900;background:#7a1f1f;color:#fff;border-radius:12px;padding:10px 14px;display:none;align-items:center;gap:10px;box-shadow:0 8px 30px #0006;font-size:14px';
   b.innerHTML='<span style="flex:1" data-msg></span><button type="button" data-retry style="background:#fff;color:#7a1f1f;border:0;border-radius:8px;padding:7px 14px;font-weight:700;cursor:pointer">إعادة المحاولة</button><button type="button" data-hide style="background:transparent;color:#fff;border:1px solid #fff5;border-radius:8px;padding:7px 10px;cursor:pointer">إخفاء</button>';
   document.body.appendChild(b);
   b.querySelector('[data-retry]').addEventListener('click',async()=>{
    const btn=b.querySelector('[data-retry]');btn.disabled=true;btn.textContent='جارٍ التحميل...';
    try{await window.loadCloudState();}catch(e){}
    btn.disabled=false;btn.textContent='إعادة المحاولة';
    if(window.__mkCloudLoadFailed){try{alert('ما زال التحميل يفشل: '+(window.__mkCloudLoadError||''));}catch(_){}}
   });
   b.querySelector('[data-hide]').addEventListener('click',()=>{b.style.display='none'});
  }
  return b;
 }
 function showFail(msg){const b=banner();b.querySelector('[data-msg]').textContent='تعذر تحميل بيانات السحابة'+(msg?': '+msg:'')+' — المعروض آخر بيانات محفوظة على هذا الجهاز، والمزامنة متوقفة حتى ينجح التحميل.';b.style.display='flex';}
 function hideFail(){const b=document.getElementById('mkCloudFailBar');if(b)b.style.display='none';}
 function reset(){window.__mkCloudFailCount=0;window.__mkCloudLoadFailed=false;window.__mkCloudLoadError='';hideFail();}
 try{
  const orig=window.loadCloudState;
  if(typeof orig==='function'&&!orig.__mkStab){
   const w=async function(){
    try{const r=await orig.apply(this,arguments);reset();return r;}
    catch(e){
     const n=(window.__mkCloudFailCount||0)+1;window.__mkCloudFailCount=n;
     window.__mkCloudLoadError=(e&&e.message)||String(e);
     if(n>=LIMIT){window.__mkCloudLoadFailed=true;try{showFail(window.__mkCloudLoadError)}catch(_){ }}
     throw e;
    }
   };
   w.__mkStab=1;window.loadCloudState=w;
  }
 }catch(e){}
 /* Pause the cloud write only after repeated load failures: local edits keep
    working and save locally, but the cloud sync stops with a clear reason
    instead of risking a stale snapshot overwriting newer cloud data. */
 try{
  const osc=window.saveCloudState;
  if(typeof osc==='function'&&!osc.__mkStab){
   const w=async function(){
    if(window.__mkCloudLoadFailed)throw new Error('المزامنة متوقفة لأن آخر تحميل من السحابة فشل. اضغط «إعادة المحاولة» في الشريط الأحمر ثم احفظ من جديد.');
    return osc.apply(this,arguments);
   };
   w.__mkStab=1;window.saveCloudState=w;
  }
 }catch(e){}
 window.mkCloudFailShow=showFail;window.mkCloudFailHide=hideFail;window.mkCloudFailReset=reset;
})();

/* ===== Archive row dual-write (phase 1 of on-demand loading): every successful shared save also keeps a live copy of the archive sections in a separate state row id='archive'. No behavior change; prepares on-demand loading (added Dec 1) ===== */
;(function(){
 const KEYS=['caseArchive','taskArchive','announcementArchive','clientArchive','poaArchive'];
 async function dualWrite(){
  try{
   if(window.__mkArchiveRowDenied)return;
   if(typeof sb==='undefined'||typeof canManageOffice!=='function'||!canManageOffice())return;
   if(typeof db==='undefined'||!db)return;
   const data={};KEYS.forEach(k=>{data[k]=Array.isArray(db[k])?db[k]:[]});
   const now=new Date().toISOString();
   const r=await sb.from('office_shared_state').upsert({id:'archive',data,updated_at:now},{onConflict:'id'});
   if(r&&r.error){const m=String(r.error.message||r.error);window.__mkArchiveRowError=m;window.__mkArchiveRowOk=false;
    if(/row-level security|permission denied|JWT|403|401/i.test(m))window.__mkArchiveRowDenied=1;return}
   window.__mkArchiveRowError='';window.__mkArchiveRowOk=true;
  }catch(e){window.__mkArchiveRowError=(e&&e.message)||String(e);window.__mkArchiveRowOk=false}
 }
 try{
  const oc=window.callAtomicStateSave;
  if(typeof oc==='function'&&!oc.__mkDual){
   const w=async function(){const r=await oc.apply(this,arguments);try{
    // Skip the archive copy when the save wrote nothing (a no-change delta returns an empty result)
    // and when the archive row was already refused by the database this session.
    const wrote=!!(r&&typeof r==='object'&&('office_shared_state_updated_at' in r||'employee_shared_state_updated_at' in r));
    if(arguments[0]&&arguments[0].shared&&wrote)setTimeout(()=>{try{dualWrite()}catch(e){}},1500)}catch(e){}return r};
   w.__mkDual=1;window.callAtomicStateSave=w;
  }
 }catch(e){}
 window.mkArchiveDualWrite=dualWrite;
})();

/* ===== Stability guard: keep the load-failure and sync-pause wrappers installed (added Dec 1) ===== */
;(function(){
 function install(){
  try{
   const l=window.loadCloudState;
   if(typeof l==='function'&&!l.__mkStab){
    const w=async function(){
     try{const r=await l.apply(this,arguments);window.__mkCloudFailCount=0;window.__mkCloudLoadFailed=false;window.__mkCloudLoadError='';try{window.mkCloudFailHide&&window.mkCloudFailHide()}catch(_){}return r;}
     catch(e){
      const n=(window.__mkCloudFailCount||0)+1;window.__mkCloudFailCount=n;window.__mkCloudLoadError=(e&&e.message)||String(e);
      if(n>=3){window.__mkCloudLoadFailed=true;try{window.mkCloudFailShow&&window.mkCloudFailShow(window.__mkCloudLoadError)}catch(_){}}
      throw e;
     }
    };
    w.__mkStab=1;window.loadCloudState=w;
   }
  }catch(e){}
  try{
   const s=window.saveCloudState;
   if(typeof s==='function'&&!s.__mkStab){
    const w=async function(){
     if(window.__mkCloudLoadFailed)throw new Error('المزامنة متوقفة لأن آخر تحميل من السحابة فشل. اضغط «إعادة المحاولة» في الشريط الأحمر ثم احفظ من جديد.');
     return s.apply(this,arguments);
    };
    w.__mkStab=1;window.saveCloudState=w;
   }
  }catch(e){}
 }
 install();
 try{setInterval(install,2000)}catch(e){}
})();

/* ===== Stability: warn before closing the tab while a cloud save is running or pending (added Dec 1) ===== */
;(function(){
 let inflight=0;
 function wrap(){
  try{
   const s=window.saveCloudState;
   if(typeof s==='function'&&!s.__mkInflight){
    const w=async function(){inflight++;try{return await s.apply(this,arguments);}finally{inflight=Math.max(0,inflight-1);}};
    w.__mkInflight=1;
    for(const k of Object.keys(s)){try{w[k]=s[k];}catch(e){}}
    window.saveCloudState=w;
   }
  }catch(e){}
 }
 wrap();
 try{setInterval(wrap,2000);}catch(e){}
 window.addEventListener('beforeunload',function(e){
  if(inflight>0||window.__maktabyStateSyncPending===true){
   e.preventDefault();e.returnValue='';return '';
  }
 });
 window.mkUnloadGuardState=function(){return {inflight:inflight,pending:window.__maktabyStateSyncPending===true};};
})();


/* ===== Speed: show the saved local copy at once after login, refresh from the cloud in the background (added Dec 1, v2 with server access check) ===== */
;(function(){
 const KEY='mk_cache_owner';
 let firstDone=false;
 function owner(){try{return currentUser?String(currentUser.id)+'|'+String(currentUser.role):'';}catch(e){return '';}}
 function showShield(){
  if(document.getElementById('mkInstantShield'))return;
  const d=document.createElement('div');d.id='mkInstantShield';d.setAttribute('dir','rtl');
  d.style.cssText='position:fixed;inset:0;z-index:2147480000;background:transparent;cursor:progress';
  const t=document.createElement('div');
  t.style.cssText='position:fixed;top:0;left:0;right:0;z-index:2147480001;background:#123b63;color:#fff;text-align:center;font-size:13px;padding:5px 10px';
  t.id='mkInstantBar';t.textContent='جارٍ تحديث البيانات من السحابة… المعروض آخر نسخة محفوظة على هذا الجهاز';
  document.body.appendChild(d);document.body.appendChild(t);
 }
 function hideShield(){['mkInstantShield','mkInstantBar'].forEach(id=>{const e=document.getElementById(id);if(e)e.remove();});}
 function clearMarker(){try{localStorage.removeItem(KEY);}catch(e){}}
 /* The cached copy is drawn only after the server has just confirmed this session can read the shared state row. */
 async function serverAllows(){
  try{
   const table=currentUser.role==='employee'?'employee_shared_state':'office_shared_state';
   const probe=sb.from(table).select('updated_at').eq('id','main').maybeSingle();
   const timeout=new Promise((_,rej)=>setTimeout(()=>rej(new Error('probe timeout')),5000));
   const r=await Promise.race([probe,timeout]);
   return !!(r&&!r.error&&r.data&&r.data.updated_at);
  }catch(e){return false;}
 }
 function install(){
  try{
   const f=window.loadCloudState;
   if(typeof f==='function'&&!f.__mkInstant){
    const w=async function(){
     const first=!firstDone;firstDone=true;
     let shown=false;
     if(first){
      try{
       const me=owner();
       if(me&&localStorage.getItem(KEY)===me&&typeof window.render==='function'&&await serverAllows()&&owner()===me){
        showShield();shown=true;window.render();
       }
      }catch(e){hideShield();shown=false;}
     }
     try{
      const r=await f.apply(this,arguments);
      try{const me=owner();if(me)localStorage.setItem(KEY,me);}catch(e){}
      return r;
     }catch(e){
      clearMarker();
      if(shown){try{const a=document.getElementById('app');if(a)a.innerHTML='';}catch(_){}}
      throw e;
     }finally{
      if(shown)hideShield();
     }
    };
    for(const k of Object.keys(f)){try{w[k]=f[k];}catch(e){}}
    w.__mkInstant=1;window.loadCloudState=w;
   }
  }catch(e){}
 }
 install();
 try{setInterval(install,2000);}catch(e){}
 try{if(window.sb&&sb.auth&&sb.auth.onAuthStateChange)sb.auth.onAuthStateChange(function(ev){if(ev==='SIGNED_OUT'){clearMarker();hideShield();}});}catch(e){}
 window.mkInstantOpenState=function(){return {owner:owner(),cached:(function(){try{return localStorage.getItem(KEY)}catch(e){return null}})(),shield:!!document.getElementById('mkInstantShield')};};
 window.__mkInstantTestReset=function(){firstDone=false;};
})();

/* ===== Admin-only: export a full local backup file now (added Dec 1) ===== */
;(function(){
 function isAdm(){try{return typeof currentUser!=='undefined'&&currentUser&&currentUser.role==='admin';}catch(e){return false;}}
 function stamp(){const d=new Date(),p=n=>String(n).padStart(2,'0');return d.getFullYear()+p(d.getMonth()+1)+p(d.getDate())+'-'+p(d.getHours())+p(d.getMinutes());}
 function doExport(){
  if(!isAdm()){alert('تصدير النسخة الاحتياطية متاح للمدير فقط.');return;}
  try{
   const payload={app:'maktaby',exportedAt:new Date().toISOString(),by:(currentUser&&currentUser.name)||'',data:db};
   const blob=new Blob([JSON.stringify(payload)],{type:'application/json'});
   const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='maktaby-backup-'+stamp()+'.json';
   document.body.appendChild(a);a.click();
   setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1500);
   alert('تم تنزيل النسخة الاحتياطية على جهازك. احفظها في مكان آمن — تحتوي بيانات الموكلين والمالية.');
  }catch(e){alert('تعذر إنشاء النسخة الاحتياطية: '+(e.message||e));}
 }
 function mount(){
  const nav=document.getElementById('nav');if(!nav)return;
  let b=nav.querySelector('[data-mkbackup]');
  if(isAdm()){
   if(!b){b=document.createElement('button');b.type='button';b.dataset.mkbackup='1';b.textContent='نسخة احتياطية الآن';b.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();doExport();});nav.appendChild(b);}
  }else if(b){b.remove();}
 }
 try{mount();setInterval(mount,2000);}catch(e){}
 window.mkExportBackup=doExport;
})();

/* ===== Fix: keep the accounts tabs after custody actions that redraw the page directly (added Dec 2) ===== */
;(function(){
 try{
  if(typeof renderOfficeAccountsV54==='function'&&!renderOfficeAccountsV54.__mkTabs){
   const prior=renderOfficeAccountsV54;
   const w=function(){try{const a=document.getElementById('app');if(a&&a.dataset)delete a.dataset.accountsGrouped}catch(e){}const r=prior.apply(this,arguments);try{if(typeof window.mkAccTabify==='function')window.mkAccTabify()}catch(e){console.warn('mk accounts tabs',e)}return r};
   w.__mkTabs=1;
   renderOfficeAccountsV54=w;
  }
 }catch(e){console.warn('mk accounts tabs wrap',e)}
})();

/* ===== Salaries: totals row "إجمالي المستحق" under the salaries table (added Dec 2) ===== */
;(function(){
 function num(t){const s=String(t||'').replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[^0-9.\-]/g,'');const n=parseFloat(s);return isFinite(n)?n:0}
 function fmt(n,money){return money?(Math.round(n*100)/100).toLocaleString('en-EG',{minimumFractionDigits:2,maximumFractionDigits:2})+' ج.م':String(Math.round(n*100)/100)}
 function addTotals(){
  try{
   if(typeof page==='undefined'||page!=='payroll')return;
   const app=document.getElementById('app');if(!app)return;
   const panel=[...app.querySelectorAll('section')].find(s=>{const h=s.querySelector('h3');return h&&/الرواتب وصافي المستحقات/.test(h.textContent||'')});
   if(!panel)return;
   const t=panel.querySelector('table');if(!t||t.querySelector('tfoot'))return;
   const heads=[...t.querySelectorAll('thead th')].map(x=>x.textContent.trim());
   const rows=[...t.querySelectorAll('tbody tr')];
   if(!heads.length||!rows.length||!heads.includes('صافي المستحق'))return;
   const money=['الراتب الأساسي','البونص المالي','الخصومات','صافي المستحق'],plain=['أيام البونص المعتمدة'];
   const tr=document.createElement('tr');tr.className='mk-total-row';tr.style.cssText='font-weight:800;background:#f4f1e6';
   heads.forEach((h,i)=>{const td=document.createElement('td');
    if(i===0)td.textContent='إجمالي المستحق';
    else if(money.includes(h)||plain.includes(h)){let s=0;rows.forEach(r=>{const c=r.children[i];if(c)s+=num(c.textContent)});td.textContent=fmt(s,money.includes(h))}
    tr.appendChild(td)});
   const f=document.createElement('tfoot');f.appendChild(tr);t.appendChild(f);
  }catch(e){console.warn('mk salaries total',e)}
 }
 window.__mkAfterRenderExtras=(window.__mkAfterRenderExtras||[]);window.__mkAfterRenderExtras.push(function(){addTotals()});
 window.mkSalaryTotals=addTotals;
})();

/* ===== Instant feedback: redraw the screen at once when a save starts, then confirm or restore when it ends (added Dec 2) ===== */
;(function(){
 const stats={early:0,afterFail:0};
 function typing(){try{const el=document.activeElement;return !!(el&&el.matches&&el.matches('#app .session-view input, #app .session-view textarea, #app .session-view select, #app input:focus, #app textarea:focus'));}catch(e){return false}}
 function redraw(kind){
  try{
   if(typeof render!=='function'||typeof currentUser==='undefined'||!currentUser)return;
   if(document.hidden||document.querySelector('#modal.show')||window.__maktabySessionWriteInProgress||typing())return;
   stats[kind]++;render();
  }catch(e){console.warn('mk instant redraw',e)}
 }
 function wrap(name){
  const f=window[name];
  if(typeof f!=='function'||f.__mkInstant2)return;
  const w=async function(){
   setTimeout(()=>redraw('early'),0);
   try{return await f.apply(this,arguments);}
   catch(e){setTimeout(()=>redraw('afterFail'),0);throw e;}
  };
  w.__mkInstant2=1;
  for(const k of Object.keys(f)){try{w[k]=f[k]}catch(e){}}
  window[name]=w;
 }
 try{wrap('saveCloudState');wrap('saveOperationalStateV10');}catch(e){console.warn('mk instant wrap',e)}
 window.mkInstantUiStats=function(){return {early:stats.early,afterFail:stats.afterFail}};
})();

/* ===== Client activity feed: one chronological list of sessions, tasks, announcements, expenses, documents (added Dec 2) ===== */
;(function(){
 const PAGE=25;
 function el(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e}
 function same(a,b){return String(a||'').trim().replace(/\s+/g,' ')===String(b||'').trim().replace(/\s+/g,' ')&&String(a||'').trim()!==''}
 function money(n){return (Number(n)||0).toLocaleString('en-US',{maximumFractionDigits:2})+' ج'}
 function collect(name){
  const ev=[];const d=db||{};
  (d.cases||[]).forEach(c=>{if(same(c.client,name)||(Array.isArray(c.clients)&&c.clients.some(x=>same(x,name))))ev.push({date:String(c.date||'').slice(0,10),icon:'⚖',type:'جلسة',text:['قضية '+(c.number||''),c.court,c.action].filter(Boolean).join(' · '),detail:c.result||''})});
  (d.tasks||[]).forEach(t=>{if(same(t.client,name))ev.push({date:String(t.date||'').slice(0,10),icon:'▤',type:'مهمة',text:[t.task,t.assignee].filter(Boolean).join(' · '),detail:t.status||''})});
  (d.announcements||[]).forEach(a=>{if(same(a.client,name))ev.push({date:String(a.deliveryDate||a.receivedDate||a.session||'').slice(0,10),icon:'⚑',type:'إعلان',text:[a.kind,a.number].filter(Boolean).join(' · '),detail:a.status||''})});
  (d.cloudExpenses||[]).forEach(x=>{if(same(x.client,name))ev.push({date:String(x.date||'').slice(0,10),icon:'＋',type:'مصروف',text:[x.title,x.category].filter(Boolean).join(' · '),detail:canManageOffice()?money(x.amount):''})});
  (d.clientDocuments||[]).forEach(x=>{if(same(x.client_name,name))ev.push({date:String(x.created_at||'').slice(0,10),icon:'📎',type:'مستند',text:x.file_name||'',detail:x.category||''})});
  if(isAdmin())(d.transactions||[]).forEach(x=>{if(x&&!x.voidedAt&&x.kind==='وارد'&&same(x.client,name))ev.push({date:String(x.date||'').slice(0,10),icon:'ج',type:'وارد',text:x.enrollmentNumber?('رقم حصر '+x.enrollmentNumber):'دفعة',detail:money(x.amount)})});
  ev.sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  return ev;
 }
 function build(){
  try{
   if(typeof page==='undefined'||page!=='clientProfile'||typeof currentUser==='undefined'||!currentUser)return;
   const app=document.getElementById('app');if(!app)return;
   const name=typeof selectedClientNameV54!=='undefined'?selectedClientNameV54:'';if(!name)return;
   const old=document.getElementById('mkFeed');if(old)old.remove();
   const ev=collect(name);
   const box=el('details','panel');box.id='mkFeed';box.style.marginTop='14px';box.open=ev.length>0&&ev.length<=PAGE;
   const sum=el('summary',null,'سجل نشاط الموكل ('+ev.length+')');sum.style.cssText='cursor:pointer;font-weight:800';box.appendChild(sum);
   const list=el('div');list.style.marginTop='10px';box.appendChild(list);
   let shown=0;
   const more=el('button','btn light','عرض المزيد');more.type='button';more.style.marginTop='10px';
   function paint(){
    ev.slice(shown,shown+PAGE).forEach(e=>{
     const row=el('div');row.style.cssText='display:flex;gap:10px;align-items:flex-start;padding:8px 0;border-bottom:1px solid #e3e8ef';
     row.appendChild(el('span',null,e.icon)).style.cssText='min-width:22px;text-align:center';
     const mid=el('div');mid.style.flex='1';
     const t=el('div',null,e.type+': '+(e.text||'—'));t.style.fontWeight='700';mid.appendChild(t);
     if(e.detail){const s=el('div',null,e.detail);s.style.cssText='color:#5b6b7c;font-size:13px';mid.appendChild(s)}
     row.appendChild(mid);const dt=el('span',null,e.date||'—');dt.style.cssText='color:#5b6b7c;font-size:13px;white-space:nowrap';row.appendChild(dt);
     list.appendChild(row)});
    shown=Math.min(ev.length,shown+PAGE);more.style.display=shown<ev.length?'':'none';
   }
   more.onclick=paint;
   if(!ev.length)list.appendChild(el('div',null,'لا توجد أنشطة مسجلة لهذا الموكل بعد.'));else paint();
   box.appendChild(more);app.appendChild(box);
  }catch(e){console.warn('mk feed',e)}
 }
 window.__mkAfterRenderExtras=(window.__mkAfterRenderExtras||[]);window.__mkAfterRenderExtras.push(function(){build()});
 try{const a=document.getElementById('app');if(a){let q=null;new MutationObserver(()=>{if(q)return;q=setTimeout(()=>{q=null;try{if(page==='clientProfile'&&!document.getElementById('mkFeed'))build()}catch(e){}},150)}).observe(a,{childList:true})}}catch(e){}
 window.mkClientFeed=build;window.mkClientFeedCollect=collect;
})();

/* ===== Pipeline board: kanban view of the existing CRM leads by status (added Dec 2). Uses the existing crm_leads table and statuses; no new storage. ===== */
;(function(){
 const STAGES=['جديد','تم التواصل','متابعة','تم تحديد مقابلة','تم التعاقد','مرفوض'];
 const PAGEKEY='crmBoard';
 let rows=[],loading=false,loadErr='';
 function el(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e}
 async function load(){
  if(loading)return;loading=true;loadErr='';
  try{
   const r=await sb.from('crm_leads').select('id,client_name,phone,legal_type,lead_status,next_followup,assigned_to,created_at').order('created_at',{ascending:false});
   if(r.error)throw r.error;rows=r.data||[];
  }catch(e){loadErr=e.message||'تعذر التحميل'}
  finally{loading=false}
  if(page===PAGEKEY)draw();
 }
 async function move(id,to){
  const row=rows.find(x=>x.id===id);if(!row||row.lead_status===to)return;
  if(!canManageOffice()){alert('تعديل العملاء المحتملين متاح للمدير ومديرة المكتب فقط.');return}
  const from=row.lead_status;row.lead_status=to;draw();
  try{
   const r=await sb.from('crm_leads').update({lead_status:to,updated_at:new Date().toISOString()}).eq('id',id);
   if(r&&r.error)throw r.error;
  }catch(e){row.lead_status=from;draw();alert('تعذر نقل العميل: '+(e.message||'خطأ في الحفظ')+'\nتمت إعادة البطاقة لمكانها.')}
 }
 function draw(){
  if(page!==PAGEKEY)return;
  const app=document.getElementById('app');if(!app)return;
  if(!canManageOffice()){app.textContent='لوحة المراحل متاحة للمدير ومديرة المكتب فقط.';return}
  app.textContent='';
  const head=el('div','pagehead');const h=el('div');h.appendChild(el('h1',null,'لوحة مراحل العملاء'));h.appendChild(el('div','sub','اسحب البطاقة إلى المرحلة التالية أو اخترها من القائمة. نفس بيانات وحالات العملاء المحتملين في CRM.'));head.appendChild(h);
  const act=el('div','actions');const rf=el('button','btn light','تحديث');rf.type='button';rf.onclick=load;act.appendChild(rf);head.appendChild(act);app.appendChild(head);
  if(loadErr){const n=el('div','notice','تعذر تحميل العملاء المحتملين: '+loadErr);n.setAttribute('role','alert');app.appendChild(n)}
  if(loading&&!rows.length){app.appendChild(el('div','notice','جارٍ التحميل…'));return}
  const t=new Date().toISOString().slice(0,10);
  const wrap=el('div');wrap.style.cssText='display:flex;gap:12px;overflow-x:auto;align-items:flex-start;padding-bottom:12px';wrap.dir='rtl';
  STAGES.forEach(s=>{
   const items=rows.filter(x=>x.lead_status===s);
   const col=el('div');col.style.cssText='flex:0 0 250px;background:#f4f6fa;border:1px solid #e3e8ef;border-radius:12px;padding:10px;min-height:120px';
   col.dataset.stage=s;
   const ch=el('div',null,s+' ('+items.length+')');ch.style.cssText='font-weight:800;margin-bottom:8px';col.appendChild(ch);
   col.addEventListener('dragover',e=>{e.preventDefault();col.style.background='#eaf0f8'});
   col.addEventListener('dragleave',()=>{col.style.background='#f4f6fa'});
   col.addEventListener('drop',e=>{e.preventDefault();col.style.background='#f4f6fa';const id=e.dataTransfer.getData('text/plain');if(id)move(id,s)});
   items.forEach(x=>{
    const c=el('div');c.draggable=true;c.dataset.id=x.id;c.style.cssText='background:#fff;border:1px solid #d8e0e8;border-radius:10px;padding:9px;margin-bottom:8px;cursor:grab';
    c.addEventListener('dragstart',e=>{e.dataTransfer.setData('text/plain',x.id);e.dataTransfer.effectAllowed='move'});
    const n=el('div',null,x.client_name||'—');n.style.fontWeight='700';c.appendChild(n);
    const sub=[x.legal_type,x.phone].filter(Boolean).join(' · ');if(sub){const d=el('div',null,sub);d.style.cssText='font-size:13px;color:#5b6b7c';c.appendChild(d)}
    if(x.next_followup){const late=x.next_followup<=t&&!['تم التعاقد','مرفوض'].includes(s);const f=el('div',null,'متابعة: '+x.next_followup);f.style.cssText='font-size:13px;color:'+(late?'#c0392b':'#5b6b7c')+(late?';font-weight:700':'');c.appendChild(f)}
    const sel=el('select');sel.setAttribute('aria-label','نقل إلى مرحلة');sel.style.cssText='margin-top:6px;width:100%';
    STAGES.forEach(o=>{const op=el('option',null,o);op.value=o;if(o===s)op.selected=true;sel.appendChild(op)});
    sel.onchange=()=>move(x.id,sel.value);c.appendChild(sel);
    col.appendChild(c)});
   wrap.appendChild(col)});
  app.appendChild(wrap);
 }
 function ensureNav(){
  const nav=document.getElementById('nav')||document.querySelector('.nav');if(!nav)return;
  let b=nav.querySelector('[data-page="'+PAGEKEY+'"]');
  if(!canManageOffice()){if(b)b.style.display='none';return}
  if(!b){b=document.createElement('button');b.type='button';b.dataset.page=PAGEKEY;b.textContent='لوحة مراحل العملاء';
   b.onclick=()=>{if(!currentUser)return;page=PAGEKEY;render();};
   const crm=nav.querySelector('[data-page="crm"]');if(crm&&crm.nextSibling)nav.insertBefore(b,crm.nextSibling);else nav.appendChild(b)}
  b.style.display='';
 }
 const prior=render;
 render=function(){
  try{ensureNav()}catch(e){}
  if(typeof page!=='undefined'&&page===PAGEKEY&&typeof currentUser!=='undefined'&&currentUser){
   const t=document.getElementById('topTitle');if(t)t.textContent='لوحة مراحل العملاء';
   document.querySelectorAll('.nav button').forEach(x=>x.classList.toggle('active',x.dataset.page===PAGEKEY));
   draw();if(!rows.length&&!loading)load();else if(rows.length&&!loading&&!window.__mkBoardFresh){window.__mkBoardFresh=1;load();setTimeout(()=>{window.__mkBoardFresh=0},20000)}
   return;
  }
  return prior.apply(this,arguments);
 };
 window.mkBoard={draw,load,move,rows:()=>rows,stages:STAGES};
})();

/* ===== Sync speed: the 15-second fallback poll first checks tiny version stamps and skips the full reload when nothing changed (added Dec 2) ===== */
;(function(){
 const stats={skipped:0,full:0,probeErr:0};
 async function probe(){
  const tabs=currentUser&&currentUser.role==='employee'?['employee_shared_state']:['office_shared_state','employee_shared_state'].concat(currentUser&&currentUser.role==='admin'?['office_financial_state']:[]);
  const run=Promise.all(tabs.map(t=>sb.from(t).select('updated_at').eq('id','main').maybeSingle().then(r=>({t,r}))));
  const to=new Promise((_,rej)=>setTimeout(()=>rej(new Error('probe timeout')),4000));
  const res=await Promise.race([run,to]);
  for(const x of res){if(!x.r||x.r.error||!x.r.data||!x.r.data.updated_at)return false;if(x.r.data.updated_at!==cloudStateVersions[x.t])return false;}
  return true;
 }
 function gate(fn){
  let ticks=0;
  return async function(){
   ticks++;
   try{
    if(!currentUser||document.hidden||window.__maktabyCloudRefreshPending||ticks%4===0||!navigator.onLine){stats.full++;return fn.apply(this,arguments);}
    const same=await probe();
    if(same){stats.skipped++;return;}
   }catch(e){stats.probeErr++;}
   stats.full++;return fn.apply(this,arguments);
  };
 }
 try{
  const si=window.setInterval;
  if(!si.__mkSyncGate){
   const w=function(fn,ms){
    let f=fn;
    try{if(ms===15000&&typeof fn==='function'&&String(fn).indexOf('15-second-fallback')>=0)f=gate(fn);}catch(e){}
    const rest=Array.prototype.slice.call(arguments,2);
    return si.apply(this,[f,ms].concat(rest));
   };
   w.__mkSyncGate=1;window.setInterval=w;
  }
 }catch(e){console.warn('mk sync gate',e)}
 window.mkSyncGate=gate;window.mkSyncGateStats=function(){return {skipped:stats.skipped,full:stats.full,probeErr:stats.probeErr}};
})();

/* ===== Salaries: cancel / undo for deductions and bonuses, kept with a visible mark (added Dec 2) ===== */
;(function(){
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function find(kind,id){return kind==='ded'?(db.payrollEntries||[]).find(x=>String(x.id)===String(id)):(db.approvalRequests||[]).find(x=>String(x.id)===String(id)&&x.request_type==='bonus_request')}
 function meta(kind,x){return kind==='ded'?x:(x.payload||{})}
 async function act(kind,id,undo){
  try{
   if(!isAdmin())return alert('إلغاء الخصم أو البونص متاح للمدير الرئيسي فقط.');
   if(window.__mkPayCancelBusy)return;
   const x=find(kind,id);if(!x)return alert('السجل غير موجود. حدّث الصفحة وحاول مرة أخرى.');
   const m=meta(kind,x);
   if(undo&&!m.cancelledAt)return;if(!undo&&m.cancelledAt)return;
   const what=kind==='ded'?'الخصم':'البونص';
   let reason='';
   if(!undo){reason=prompt('سبب إلغاء '+what+' (إجباري). سيبقى السجل ظاهرًا مع علامة "ملغي" ولا يُحذف:','');if(reason===null)return;if(!reason.trim())return alert('سبب الإلغاء مطلوب.');}
   else if(!confirm('التراجع عن إلغاء '+what+' وإعادته للحساب؟'))return;
   window.__mkPayCancelBusy=true;
   const now=new Date().toISOString(),by=currentUser.name;
   const log=(Array.isArray(m.cancelLog)?m.cancelLog.slice():[]);log.push({action:undo?'restore':'cancel',at:now,by,reason:reason.trim()});
   const apply=o=>{if(undo){delete o.cancelledAt;delete o.cancelledBy;delete o.cancelReason}else{o.cancelledAt=now;o.cancelledBy=by;o.cancelReason=reason.trim()}o.cancelLog=log;return o};
   if(kind==='ded'){
    const snap=JSON.parse(JSON.stringify(x));
    apply(x);
    try{await persistPayrollV951();render();alert(undo?'تمت إعادة الخصم للحساب.':'تم إلغاء الخصم وبقي ظاهرًا بعلامة "ملغي". الصافي أُعيد حسابه.');}
    catch(e){Object.keys(x).forEach(k=>delete x[k]);Object.assign(x,snap);render();alert('تعذر الحفظ ولم يتغير شيء: '+(e.message||e));}
   }else{
    const np=apply({...(x.payload||{})});
    const {data,error}=await sb.from('approval_requests').update({payload:np}).eq('id',x.id).eq('status','approved').select('id');
    if(error||!data?.length){alert('تعذر الحفظ ولم يتغير شيء: '+(error?.message||'السجل لم يعد معتمدًا'));}
    else{await loadCloudState();render();alert(undo?'تمت إعادة البونص للحساب.':'تم إلغاء البونص وبقي ظاهرًا بعلامة "ملغي". الصافي أُعيد حسابه.');}
   }
  }catch(e){alert('تعذر التنفيذ: '+(e.message||e))}
  finally{window.__mkPayCancelBusy=false}
 }
 window.mkPayCancel=(k,i)=>act(k,i,false);window.mkPayRestore=(k,i)=>act(k,i,true);
 function decorate(){
  try{
   if(typeof page==='undefined'||page!=='payroll'||!isAdmin())return;
   const app=document.getElementById('app');if(!app)return;
   const panel=[...app.querySelectorAll('section')].find(s=>{const h=s.querySelector('h3');return h&&/تفاصيل حركات الشهر/.test(h.textContent||'')});
   const t=panel&&panel.querySelector('table');if(!t||t.dataset.mkCancel)return;t.dataset.mkCancel='1';
   const hr=t.querySelector('thead tr');if(hr){const th=document.createElement('th');th.textContent='إلغاء / تراجع';hr.appendChild(th)}
   t.querySelectorAll('tbody tr').forEach(tr=>{
    const kind=tr.dataset.payKind,id=tr.dataset.payId;const td=document.createElement('td');
    if(!kind||!id){tr.appendChild(td);return}
    const x=find(kind,id),m=x?meta(kind,x):{};
    if(m.cancelledAt){
     tr.style.cssText='background:#fdf0f0;color:#8a2b2b';[...tr.children].forEach(c=>c.style.textDecoration='line-through');
     td.innerHTML='<b>ملغي</b><div style="font-size:11px">'+esc(String(m.cancelledAt).slice(0,10))+' — '+esc(m.cancelledBy||'')+'<br>'+esc(m.cancelReason||'')+'</div><button type="button" class="btn light" onclick="mkPayRestore(\''+esc(kind)+'\',\''+esc(id)+'\')">تراجع عن الإلغاء</button>';
    }else td.innerHTML='<button type="button" class="btn danger" onclick="mkPayCancel(\''+esc(kind)+'\',\''+esc(id)+'\')">إلغاء</button>';
    tr.appendChild(td);
   });
  }catch(e){console.warn('mk pay cancel',e)}
 }
 window.__mkAfterRenderExtras=(window.__mkAfterRenderExtras||[]);window.__mkAfterRenderExtras.push(function(){decorate()});
})();

/* ===== Task follow-up board: who finished / who is late, overdue alert, monthly report, tick in "مهامي" (added Dec 3) ===== */
;(function(){
 const X=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const nk=s=>String(s==null?'':s).toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/\./g,' ').replace(/\s+/g,' ').trim();
 const done=s=>{try{return taskStatusIsCompletedV10(s)}catch(e){return ['تم التنفيذ','منتهي'].includes(s)}};
 const td=()=>{try{return today()}catch(e){return new Date().toISOString().slice(0,10)}};
 const mgr=()=>{try{return canManageOffice()}catch(e){return false}};
 const d10=v=>String(v||'').slice(0,10);
 function groups(){
  const g=new Map();
  const get=(id,name)=>{const n=nk(name);let k=id?('id:'+id):(n&&n!=='الاداري'?('n:'+n):'none');
   if(!id&&k.startsWith('n:')){for(const [kk,v] of g){if(v.nk===n&&kk!=='none'){k=kk;break}}}
   if(!g.has(k))g.set(k,{key:k,nk:n,name:k==='none'?'غير مسند':name,open:[],done:[]});return g.get(k)};
  (db.employees||[]).filter(e=>e&&e.id&&e.name).forEach(e=>get(e.id,e.name));
  (db.tasks||[]).forEach(t=>{if(!t)return;const gr=get(t.assigneeId,t.assignee);(done(t.status)?gr.done:gr.open).push(t)});
  (db.taskArchive||[]).forEach(t=>{if(!t)return;const gr=get(t.assigneeId,t.assignee||t.completedBy);gr.done.push(t)});
  return [...g.values()];
 }
 function stats(g,t0){
  const late=g.open.filter(t=>d10(t.date)&&d10(t.date)<t0),dueToday=g.open.filter(t=>d10(t.date)===t0);
  const doneToday=g.done.filter(t=>d10(t.completionDate)===t0);
  return {late,dueToday,doneToday};
 }
 function monthStats(g,m){
  const all=[...g.open,...g.done].filter(t=>d10(t.date).slice(0,7)===m);
  const dn=all.filter(t=>done(t.status));
  const onTime=dn.filter(t=>!d10(t.completionDate)||!d10(t.date)||d10(t.completionDate)<=d10(t.date));
  const t0=td();const notDone=all.length-dn.length;const overdueOpen=all.filter(t=>!done(t.status)&&d10(t.date)<t0).length;
  return {total:all.length,done:dn.length,onTime:onTime.length,lateDone:dn.length-onTime.length,notDone,overdueOpen,rate:all.length?Math.round(dn.length*100/all.length):null};
 }
 let month=td().slice(0,7);
 function monthTable(gs){
  const rows=gs.map(g=>({g,s:monthStats(g,month)})).filter(x=>x.s.total>0);
  if(!rows.length)return '<div class="sub">لا توجد مهام مستحقة في هذا الشهر.</div>';
  return '<table><thead><tr><th>الموظف</th><th>مهام الشهر</th><th>منجزة</th><th>في الموعد</th><th>منجزة متأخرًا</th><th>غير منجزة</th><th>متأخرة حاليًا</th><th>نسبة الإنجاز</th></tr></thead><tbody>'+rows.map(({g,s})=>`<tr><td><b>${X(g.name)}</b></td><td>${s.total}</td><td>${s.done}</td><td>${s.onTime}</td><td>${s.lateDone}</td><td>${s.notDone}</td><td style="${s.overdueOpen?'color:#b3261e;font-weight:700':''}">${s.overdueOpen}</td><td><b>${s.rate==null?'—':s.rate+'%'}</b></td></tr>`).join('')+'</tbody></table>';
 }
 function build(){
  const t0=td(),gs=groups();
  const rows=gs.map(g=>({g,s:stats(g,t0)})).filter(x=>x.g.open.length||x.g.done.length);
  const today_=rows.map(({g,s})=>`<tr><td><b>${X(g.name)}</b></td><td>${g.open.length}</td><td>${s.dueToday.length}</td><td style="${s.late.length?'color:#b3261e;font-weight:800':''}">${s.late.length}</td><td style="color:#1b6e3c;font-weight:700">${s.doneToday.length}</td><td style="font-size:12px">${s.late.slice(0,4).map(t=>X(t.task||'—')+' ('+X(d10(t.date))+')').join('<br>')}${s.late.length>4?'<br>…':''}</td></tr>`).join('');
  return `<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:12px"><h2 style="margin:0;flex:1">متابعة مهام الموظفين</h2><button type="button" class="btn light" onclick="mkBoardPrint()">طباعة تقرير الشهر</button><button type="button" class="btn danger" onclick="mkBoardClose()">إغلاق</button></div>
  <section class="panel"><h3>اليوم (${X(t0)})</h3><div style="overflow:auto"><table><thead><tr><th>الموظف</th><th>مهام مفتوحة</th><th>مستحقة اليوم</th><th>متأخرة</th><th>أُنجزت اليوم</th><th>أقدم المتأخرات</th></tr></thead><tbody>${today_||'<tr><td colspan="6">لا توجد بيانات.</td></tr>'}</tbody></table></div></section>
  <section class="panel" style="margin-top:14px" id="mkBoardMonth"><div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><h3 style="margin:0;flex:1">تقرير الإنجاز الشهري لكل موظف</h3><label>الشهر <input type="month" value="${X(month)}" onchange="mkBoardMonth(this.value)"></label></div><div style="overflow:auto;margin-top:8px" id="mkBoardMonthBody">${monthTable(gs)}</div><div class="sub" style="margin-top:6px">تُحسب المهام حسب تاريخ الاستحقاق. "في الموعد" = أُنجزت في تاريخ الاستحقاق أو قبله.</div></section>`;
 }
 function open(){
  if(!mgr())return;let ov=document.getElementById('mkBoard');
  if(!ov){ov=document.createElement('div');ov.id='mkBoard';ov.dir='rtl';ov.style.cssText='position:fixed;inset:0;z-index:9000;background:#f5f6f8;overflow:auto;padding:18px';document.body.appendChild(ov)}
  ov.innerHTML=build();
 }
 window.mkBoardOpen=open;
 window.mkBoardClose=()=>{const o=document.getElementById('mkBoard');if(o)o.remove()};
 window.mkBoardMonth=v=>{if(!/^\d{4}-\d{2}$/.test(v||''))return;month=v;const b=document.getElementById('mkBoardMonthBody');if(b)b.innerHTML=monthTable(groups())};
 window.mkBoardPrint=()=>{
  const html=`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>تقرير إنجاز المهام ${X(month)}</title><style>body{font-family:Tahoma,Arial,sans-serif;padding:24px}h1{text-align:center;font-size:20px}table{width:100%;border-collapse:collapse;margin-top:14px}th,td{border:1px solid #999;padding:8px;text-align:center}th{background:#eee}</style></head><body><h1>تقرير إنجاز المهام عن شهر ${X(month)}</h1>${monthTable(groups())}<script>window.onload=function(){window.print()}<\/script></body></html>`;
  const w=window.open('','_blank');if(!w)return alert('اسمح بالنوافذ المنبثقة للطباعة.');w.document.open();w.document.write(html);w.document.close();
 };
 function nav(){
  try{
   const n=document.getElementById('nav');if(!n||typeof currentUser==='undefined'||!currentUser)return;
   let b=n.querySelector('[data-mk="taskboard"]');
   if(!mgr()){if(b)b.remove();return}
   if(!b){b=document.createElement('button');b.dataset.mk='taskboard';b.textContent='متابعة المهام';b.type='button';b.onclick=ev=>{ev.stopPropagation();open()};n.appendChild(b)}
  }catch(e){console.warn('mk board nav',e)}
 }
 /* automatic overdue alert, once per day per person per browser session */
 function alertOnce(){
  try{
   if(typeof currentUser==='undefined'||!currentUser||!Array.isArray(db.tasks))return;
   const key='mkOverdueAlert:'+td()+':'+(currentUser.id||currentUser.name);
   if(sessionStorage.getItem(key)||document.getElementById('mkOverdueBar'))return;
   const t0=td();let msg='',act='';
   if(mgr()){
    const gs=groups().map(g=>({g,s:stats(g,t0)})).filter(x=>x.s.late.length);
    const n=gs.reduce((a,x)=>a+x.s.late.length,0);
    if(!n){sessionStorage.setItem(key,'1');return}
    msg=`يوجد ${n} مهمة متأخرة لدى ${gs.length} من الموظفين/البنود.`;act='<button type="button" class="btn goldbtn" onclick="mkBoardOpen();mkBarDismiss()">عرض المتابعة</button>';
   }else{
    const u=currentUser,mine=(db.tasks||[]).filter(t=>!done(t.status)&&((t.assigneeId&&u.id&&t.assigneeId===u.id)||nk(t.assignee)===nk(u.name)));
    const late=mine.filter(t=>d10(t.date)&&d10(t.date)<t0).length,due=mine.filter(t=>d10(t.date)===t0).length;
    if(!late&&!due){sessionStorage.setItem(key,'1');return}
    msg=(late?`لديك ${late} مهمة متأخرة. `:'')+(due?`ولديك ${due} مهمة مستحقة اليوم.`:'');
   }
   const bar=document.createElement('div');bar.id='mkOverdueBar';bar.dir='rtl';bar.style.cssText='position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:9500;background:#fff3f1;border:1px solid #e0a39b;color:#8a2b21;border-radius:12px;padding:10px 16px;box-shadow:0 6px 24px rgba(0,0,0,.18);display:flex;gap:10px;align-items:center;max-width:92vw';
   bar.innerHTML=`<b>⏰ تنبيه المهام</b><span>${X(msg)}</span>${act}<button type="button" class="btn light" onclick="mkBarDismiss()">تم</button>`;
   window.mkBarDismiss=()=>{sessionStorage.setItem(key,'1');bar.remove()};
   document.body.appendChild(bar);
  }catch(e){console.warn('mk overdue alert',e)}
 }
 /* tick button inside "مهامي" using the existing completion flows */
 function ticks(){
  try{
   const box=document.getElementById('mkMine');if(!box||box.dataset.mkTick)return;
   const tb=box.querySelector('table');if(!tb)return;
   const canAdmin=mgr(),canReq=(typeof isLimitedStaff==='function'&&isLimitedStaff());
   box.dataset.mkTick='1';if(!canAdmin&&!canReq)return;
   const t0=td();const hr=tb.querySelector('thead tr');if(hr)hr.appendChild(document.createElement('th'));
   tb.querySelectorAll('tbody tr').forEach(tr=>{
    const c=tr.children;const date=(c[0]?.textContent||'').trim(),name=(c[1]?.textContent||'').trim();
    const cell=document.createElement('td');tr.appendChild(cell);
    if(date&&date<t0)tr.style.background='#fff3f1';
    const idxs=[];(db.tasks||[]).forEach((t,i)=>{if(String(t.task||'').trim()===name&&d10(t.date)===date&&!done(t.status))idxs.push(i)});
    if(idxs.length!==1)return;
    const b=document.createElement('button');b.type='button';b.className='btn goldbtn';b.textContent='✔ تم';
    b.onclick=()=>{const i=idxs[0];if(canAdmin&&typeof completeAdminTaskV745==='function')completeAdminTaskV745(i);else if(typeof requestTaskCompletionV104==='function')requestTaskCompletionV104(i)};
    cell.appendChild(b);
   });
  }catch(e){console.warn('mk ticks',e)}
 }
 window.__mkAfterRenderExtras=(window.__mkAfterRenderExtras||[]);window.__mkAfterRenderExtras.push(function(){nav();ticks();setTimeout(alertOnce,1500)});
 window.mkBoardStats=()=>groups().map(g=>({name:g.name,open:g.open.length,done:g.done.length}));
})();

/* ===== Sync cost: the fallback poll sleeps in a background tab, backs off while the user is idle, and catches up the moment the tab is looked at again (added Dec 3) ===== */
;(function(){
 try{
  const si=window.setInterval,prevGate=window.mkSyncGate;
  if(!si||si.__mkSyncPace)return;
  const cfg=window.mkSyncCfg||(window.mkSyncCfg={});
  if(cfg.idleMs==null)cfg.idleMs=45000;
  if(cfg.idleStride==null)cfg.idleStride=4;
  if(cfg.approvalIdleStride==null)cfg.approvalIdleStride=2;
  if(cfg.resumeJitterMs==null)cfg.resumeJitterMs=1500;
  const stats={ticks:0,hiddenSkipped:0,idleSkipped:0,resume:0,approvalSkipped:0};
  let lastTouch=Date.now(),poller=null,approvals=null,lastResume=0;
  const now=()=>Date.now();
  const isIdle=()=>now()-lastTouch>=(cfg.idleMs||45000);
  function touch(){
   const was=now()-lastTouch;
   lastTouch=now();
   if(was>=(cfg.idleMs||45000))resumeSoon();
  }
  function resumeSoon(){
   if(now()-lastResume<4000)return;
   lastResume=now();stats.resume++;
   setTimeout(()=>{try{if(!document.hidden&&typeof approvals==='function')approvals()}catch(e){}},Math.random()*(cfg.resumeJitterMs||1500));
  }
  ['pointerdown','mousedown','keydown','wheel','touchstart','mousemove','scroll'].forEach(ev=>{try{document.addEventListener(ev,touch,{passive:true,capture:true})}catch(e){}});
  try{document.addEventListener('visibilitychange',()=>{if(!document.hidden){lastTouch=now();resumeSoon()}},false)}catch(e){}
  const w=function(fn,ms){
   let f=fn;
   try{
    const src=typeof fn==='function'?String(fn):'';
    if(ms===15000&&src.indexOf('15-second-fallback')>=0){
     poller=fn;
     f=function(){
      stats.ticks++;
      try{
       if(document.hidden){stats.hiddenSkipped++;return}
       if(!currentUser)return fn.apply(this,arguments);
       if(window.__maktabyCloudRefreshPending){stats.idleSkipped++;return}
       if(isIdle()&&stats.ticks%(cfg.idleStride||4)!==0){stats.idleSkipped++;return}
      }catch(e){}
      return fn.apply(this,arguments);
     };
     if(typeof prevGate==='function')f=prevGate(f);
    }else if(ms===20000&&src.indexOf('refreshApprovalRequests')>=0){
     approvals=fn;let n=0;
     f=function(){
      n++;
      try{
       if(document.hidden){stats.approvalSkipped++;return}
       if(isIdle()&&n%(cfg.approvalIdleStride||2)!==0){stats.approvalSkipped++;return}
      }catch(e){}
      return fn.apply(this,arguments);
     };
    }
   }catch(e){console.warn('mk sync pace',e)}
   const rest=Array.prototype.slice.call(arguments,2);
   return si.apply(this,[f,ms].concat(rest));
  };
  w.__mkSyncPace=1;window.setInterval=w;
  window.mkSyncPaceStats=function(){return {ticks:stats.ticks,hiddenSkipped:stats.hiddenSkipped,idleSkipped:stats.idleSkipped,approvalSkipped:stats.approvalSkipped,resume:stats.resume,idleMs:cfg.idleMs,idleStride:cfg.idleStride,wired:!!poller,approvals:!!approvals}};
 }catch(e){console.warn('mk sync pace init',e)}
})();

/* ===== Save safety: a failed save is said out loud, kept on screen, and a cloud refresh cannot silently drop it (added Dec 3) ===== */
;(function(){
 const S={pending:false,msg:'',conflict:false,at:0,blocked:0,retries:0};
 function bar(){
  let b=document.getElementById('mkSaveFailBar');
  if(!b){
   b=document.createElement('div');b.id='mkSaveFailBar';b.setAttribute('dir','rtl');
   b.style.cssText='position:fixed;left:12px;right:12px;bottom:12px;z-index:2147481950;background:#8a4b00;color:#fff;border-radius:12px;padding:10px 14px;display:none;align-items:center;gap:10px;box-shadow:0 8px 30px #0006;font-size:14px';
   b.innerHTML='<span style="flex:1" data-msg></span><button type="button" data-retry style="background:#fff;color:#8a4b00;border:0;border-radius:8px;padding:7px 14px;font-weight:700;cursor:pointer">إعادة المحاولة</button><button type="button" data-cloud style="background:transparent;color:#fff;border:1px solid #fff6;border-radius:8px;padding:7px 10px;cursor:pointer">تحميل نسخة السحابة</button>';
   document.body.appendChild(b);
   b.querySelector('[data-retry]').addEventListener('click',()=>retry(b));
   b.querySelector('[data-cloud]').addEventListener('click',()=>loadCloudCopy(b));
  }
  return b;
 }
 function show(){
  const b=bar();
  b.querySelector('[data-msg]').textContent=S.conflict
   ?'لم يتم حفظ تعديلك: جهاز آخر حفظ تغييرات أحدث. تعديلك ما زال ظاهرًا على الشاشة ولم يُرسل. اختر «إعادة المحاولة» أو «تحميل نسخة السحابة» للتخلي عن تعديلك.'
   :'لم يتم حفظ تعديلك على السحابة. تعديلك ما زال ظاهرًا على الشاشة ولم يُرسل، والمزامنة موقوفة حتى تحلّ الأمر: «إعادة المحاولة» أو «تحميل نسخة السحابة» للتخلي عن تعديلك.';
  b.style.display='flex';
 }
 function hide(){const b=document.getElementById('mkSaveFailBar');if(b)b.style.display='none'}
 function clear(){S.pending=false;S.msg='';S.conflict=false;S.at=0;window.__mkAllowReload=false;hide()}
 function mark(e){
  const msg=(e&&e.message)||String(e||'');
  // Read-only previews refuse every write. A background/automatic save attempt must not
  // raise the "your edit was not saved" bar when nothing was edited locally.
  if(/PREVIEW_READONLY/.test(msg)){
   try{if(typeof mkLastGoodSnapshot!=='undefined'&&mkLastGoodSnapshot===JSON.stringify(db)){console.warn('[preview] background save blocked, no local change');return;}}catch(_){}
  }
  S.pending=true;S.msg=msg;S.conflict=/تعارض|MAKTABY_CONFLICT|40001/i.test(msg);S.at=Date.now();
  try{show()}catch(_){ }
 }
 async function retry(b){
  const btn=b.querySelector('[data-retry]');if(!btn||btn.disabled)return;
  btn.disabled=true;btn.textContent='جارٍ الحفظ...';S.retries++;
  try{
   if(typeof window.saveCloudState!=='function')throw new Error('دالة الحفظ غير متاحة');
   await window.saveCloudState();
   clear();
  }catch(e){
   mark(e);
   try{alert('ما زال الحفظ يفشل: '+((e&&e.message)||e))}catch(_){}
  }finally{btn.disabled=false;btn.textContent='إعادة المحاولة'}
 }
 async function loadCloudCopy(b){
  const btn=b.querySelector('[data-cloud]');if(!btn||btn.disabled)return;
  if(!confirm('تحميل نسخة السحابة؟ سيتم التخلي عن تعديلك غير المحفوظ واستبدال الشاشة بأحدث نسخة من السحابة.'))return;
  btn.disabled=true;btn.textContent='جارٍ التحميل...';
  try{
   clear();window.__mkAllowReload=true;
   if(typeof window.loadCloudState==='function')await window.loadCloudState();
  }catch(e){
   mark(e);try{alert('تعذر تحميل نسخة السحابة: '+((e&&e.message)||e))}catch(_){}
  }finally{btn.disabled=false;btn.textContent='تحميل نسخة السحابة'}
 }
 /* 1) every save attempt reports failure to the user instead of failing quietly */
 try{
  const oc=window.callAtomicStateSave;
  if(typeof oc==='function'&&!oc.__mkSaveSafe){
   const w=async function(){
    try{const r=await oc.apply(this,arguments);if(S.pending)clear();return r}
    catch(e){mark(e);throw e}
   };
   w.__mkSaveSafe=1;window.callAtomicStateSave=w;
  }
 }catch(e){console.warn('mk save safe',e)}
 /* 2) while an unsaved edit is waiting, a cloud refresh must not replace the screen */
 try{
  const ol=window.loadCloudState;
  if(typeof ol==='function'&&!ol.__mkSaveGuard){
   const w=async function(){
    if(S.pending&&!window.__mkAllowReload){S.blocked++;return null}
    return ol.apply(this,arguments);
   };
   w.__mkSaveGuard=1;window.loadCloudState=w;
  }
 }catch(e){console.warn('mk save guard',e)}
 window.mkSaveFailStats=function(){return {pending:S.pending,conflict:S.conflict,at:S.at,blockedReloads:S.blocked,retries:S.retries,msg:S.msg}};
 window.mkSaveFailClear=clear;
})();
/* ===== Biometric device lock (WebAuthn platform authenticator): optional per-device lock screen on top of the normal login; password login stays fully intact (added Dec 3) ===== */
;(function(){
 const KEY='mkBioLock.v1';
 const b64u=a=>btoa(String.fromCharCode(...new Uint8Array(a))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
 const unb64u=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
 const readLock=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){return null}};
 const hasSession=()=>{try{return Object.keys(localStorage).some(k=>k.startsWith('sb-')&&k.endsWith('-auth-token'))}catch(e){return false}};
 async function supported(){
  if(!window.PublicKeyCredential||!navigator.credentials)return false;
  try{return !!(await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())}catch(e){return false}
 }
 window.mkBioLockSupported=supported;
 window.mkBioLockEnabled=()=>!!readLock();
 window.mkBioLockEnable=async function(){
  if(typeof currentUser==='undefined'||!currentUser)return alert('سجّل الدخول أولًا.');
  if(!(await supported()))return alert('هذا الجهاز أو المتصفح لا يدعم الدخول بالبصمة أو الوجه.');
  try{
   const cred=await navigator.credentials.create({publicKey:{
    challenge:crypto.getRandomValues(new Uint8Array(32)),
    rp:{name:'MAKTABY PRO 10'},
    user:{id:new TextEncoder().encode(String(currentUser.id)),name:String(currentUser.email||currentUser.name),displayName:String(currentUser.name||'')},
    pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],
    authenticatorSelection:{authenticatorAttachment:'platform',userVerification:'required'},
    timeout:60000}});
   if(!cred)return;
   localStorage.setItem(KEY,JSON.stringify({credId:b64u(cred.rawId),uid:currentUser.id,name:currentUser.name,at:Date.now()}));
   paintBtn();alert('تم تفعيل قفل البصمة على هذا الجهاز. عند الفتح القادم سيُطلب إثبات الهوية.\nملاحظة: كلمة السر تبقى متاحة دائمًا.');
  }catch(e){if(e&&e.name==='NotAllowedError')return;alert('تعذر تفعيل البصمة: '+(e&&e.message||e))}
 };
 window.mkBioLockDisable=function(){
  if(!readLock())return;
  if(!confirm('إلغاء قفل البصمة على هذا الجهاز؟'))return;
  localStorage.removeItem(KEY);paintBtn();
 };
 function paintBtn(){
  const b=document.getElementById('mkBioLockBtn');if(b){b.textContent=readLock()?'🔓 إلغاء البصمة':'🔒 قفل بالبصمة';b.onclick=()=>{readLock()?window.mkBioLockDisable():window.mkBioLockEnable()}}
  const on=!!readLock();let bn=document.getElementById('mkBioBanner');
  if(page==='dashboard'&&(typeof currentUser!=='undefined'&&currentUser)){
   const app=document.getElementById('app');
   if(app&&!bn){bn=document.createElement('button');bn.id='mkBioBanner';bn.type='button';app.prepend(bn)}
  }
  if(bn){
   bn.style.cssText='display:block;width:100%;margin:0 0 12px;padding:14px;border:0;border-radius:12px;font:inherit;font-size:17px;font-weight:800;cursor:pointer;text-align:center;'+(on?'background:#e9f3ed;color:#17623b;border:1px solid #bcd8c6':'background:linear-gradient(90deg,#c49a45,#dcb36a);color:#14283f;box-shadow:0 4px 14px #c49a4540');
   bn.textContent=on?'🔓 قفل البصمة مفعّل على هذا الجهاز — اضغط للإلغاء':'🔒 فعّل الدخول بالبصمة على هذا الجهاز — اضغط هنا';
   bn.onclick=()=>{readLock()?window.mkBioLockDisable():window.mkBioLockEnable()};
  }
 }
 async function unlock(st,errEl){
  try{
   const asrt=await navigator.credentials.get({publicKey:{
    challenge:crypto.getRandomValues(new Uint8Array(32)),
    allowCredentials:[{type:'public-key',id:unb64u(st.credId)}],
    userVerification:'required',timeout:60000}});
   if(asrt&&asrt.id===st.credId){document.getElementById('mkBioLock')?.remove();return}
   if(errEl)errEl.textContent='لم يتم التحقق. حاول مرة أخرى.';
  }catch(e){if(e&&e.name==='NotAllowedError'){if(errEl)errEl.textContent='أُلغيت المحاولة. اضغط «افتح بالبصمة» للمحاولة من جديد.'}else if(errEl)errEl.textContent='تعذر التحقق: '+(e&&e.message||e)}
 }
 function showLock(st){
  if(document.getElementById('mkBioLock'))return;
  const ov=document.createElement('div');ov.id='mkBioLock';
  ov.style.cssText='position:fixed;inset:0;z-index:100900;background:#10233b;color:#fff;display:flex;align-items:center;justify-content:center;direction:rtl';
  ov.innerHTML=`<div style="text-align:center;max-width:340px;padding:20px">
   <div style="font-size:22px;font-weight:800">MAKTABY <span style="color:#c49a45">PRO</span> 10</div>
   <div style="font-size:44px;margin:18px 0 6px">🔒</div>
   <div style="font-size:19px;font-weight:700">البرنامج مقفول على هذا الجهاز</div>
   <div style="font-size:14px;color:#c8d4e4;margin-top:6px">${st.name?('الحساب: '+String(st.name).replace(/[&<>"]/g,'')+' — '):''}أثبت هويتك بالبصمة أو الوجه للمتابعة</div>
   <button id="mkBioUnlockBtn" type="button" style="margin-top:18px;width:100%;padding:15px;font-size:18px;font-weight:800;border:0;border-radius:12px;background:#c49a45;color:#14283f;cursor:pointer">افتح بالبصمة</button>
   <div id="mkBioErr" style="min-height:20px;font-size:13px;color:#ffb3ab;margin-top:8px"></div>
   <button id="mkBioPassBtn" type="button" style="margin-top:8px;background:none;border:0;color:#9fb4cc;font-size:14px;text-decoration:underline;cursor:pointer">الدخول بكلمة السر بدلًا من ذلك</button>
  </div>`;
  (document.body||document.documentElement).appendChild(ov);
  ov.querySelector('#mkBioUnlockBtn').onclick=()=>unlock(st,ov.querySelector('#mkBioErr'));
  ov.querySelector('#mkBioPassBtn').onclick=async()=>{
   ov.querySelector('#mkBioErr').textContent='جارٍ تحويلك لشاشة الدخول...';
   try{if(window.sb&&sb.auth)await sb.auth.signOut()}catch(e){}
   try{localStorage.removeItem(KEY)}catch(e){}
   location.reload();
  };
 }
 try{const st=readLock();if(st&&hasSession())showLock(st)}catch(e){}
 window.__mkAfterRenderExtras=(window.__mkAfterRenderExtras||[]);window.__mkAfterRenderExtras.push(function(){
  try{
   if(typeof currentUser==='undefined'||!currentUser)return;
   const tools=document.querySelector('.top-tools');if(!tools)return;
   if(!document.getElementById('mkBioLockBtn')){const b=document.createElement('button');b.id='mkBioLockBtn';b.type='button';b.className='btn light';tools.insertBefore(b,tools.querySelector('#userBadge')||null)}
   paintBtn();
  }catch(e){console.warn('mk biolock btn',e)}
 });
 window.mkBioLockStats=()=>({enabled:!!readLock(),session:hasSession()});
 // Login-screen discovery: explain where the fingerprint lives, before and after enabling.
 function paintLoginHint(){
  const ls=document.getElementById('loginScreen');if(!ls||getComputedStyle(ls).display==='none')return;
  if(document.getElementById('mkBioLoginHint'))return;
  const d=document.createElement('div');d.id='mkBioLoginHint';
  d.style.cssText='margin-top:10px;font-size:13px;color:#8a94a3;text-align:center;line-height:1.8';
  d.textContent=readLock()
   ?'🔒 قفل البصمة مفعّل على هذا الجهاز — سجّل دخولك بكلمة السر هذه المرة، وسيعمل القفل تلقائيًا عند الفتح القادم.'
   :'💡 بعد تسجيل الدخول يمكنك تفعيل «قفل البصمة» من الزر 🔒 أعلى الشاشة — فيطلب البرنامج بصمتك عند كل فتح.';
  ls.appendChild(d);
 }
 try{paintLoginHint();new MutationObserver(()=>paintLoginHint()).observe(document.getElementById('loginScreen')||document.body,{attributes:true,attributeFilter:['style','class'],subtree:false})}catch(e){}
 // Lock vs full logout: when the lock is enabled, خروج offers "lock only" (session stays, fingerprint reopens) or full sign-out (password next time).
 try{
  const plainLogout=window.logout;
  if(typeof plainLogout==='function'&&!plainLogout.__mkBio){
   const wrapped=async function(){
    if(readLock()&&hasSession()){
     if(!confirm('قفل البصمة مفعّل.\n\nاضغط «موافق» للخروج الكامل (ستحتاج كلمة السر في الدخول القادم)،\nأو «إلغاء» للقفل فقط بالبصمة مع بقاء جلستك على هذا الجهاز.')){const st=readLock();if(st)showLock(st);return;}
     try{localStorage.removeItem(KEY)}catch(e){}
    }
    return plainLogout.apply(this,arguments);
   };
   wrapped.__mkBio=1;window.logout=wrapped;
  }
 }catch(e){}
})();

/* ===== Render chain slimming (item 9): one dispatcher runs all extras post-render
   hooks in their original file order, replacing twelve nested render wrappers. */
;(function(){
 if(window.__mkExtrasRenderDispatch)return;window.__mkExtrasRenderDispatch=true;
 const prior=render;
 render=function(){
  const r=prior.apply(this,arguments);
  const hooks=window.__mkAfterRenderExtras||[];
  for(let i=0;i<hooks.length;i++){try{hooks[i]()}catch(e){console.warn('mk afterRender',e)}}
  return r;
 };
 window.mkRenderHookCount=()=>(window.__mkAfterRenderExtras||[]).length;
})();

/* ===== Expense approval: jump to client fee-agreement draft (added Dec 3) ===== */
/* When approving an employee expense fails because the client has no matching fee
   agreement, reviewEmployeeExpenseV54 sets window.__mkFeeDraftFor and opens the
   client's profile. This hook switches the profile to the fees tab, opens the
   «الاتفاق والحسابات» panel and starts the new-agreement draft. One-shot, 60s expiry. */
;(function(){
  function tryOpenFeeDraft(attempts){
    const d=window.__mkFeeDraftFor;
    if(!d)return;
    if(Date.now()-(d.at||0)>60000){window.__mkFeeDraftFor=null;return;}
    if(typeof page==='undefined'||page!=='clientProfile')return;
    const sel=typeof selectedClientNameV54==='string'?selectedClientNameV54.trim():'';
    if(sel!==d.name)return;
    const app=document.getElementById('app');
    const box=app&&app.querySelector('#feeAccountsV10');
    const tabs=app&&app.querySelector('#mkClientTabs');
    if(!box||!tabs){
      if(attempts>0)setTimeout(()=>tryOpenFeeDraft(attempts-1),300);
      return;
    }
    window.__mkFeeDraftFor=null;
    const tabBtn=tabs.querySelector('button[data-tab="fees"]');
    const showFees=()=>{const t=app.querySelector('#mkClientTabs button[data-tab="fees"]');if(t&&app.dataset.mk2cur!=='fees')t.click();const b=app.querySelector('#feeAccountsV10');if(b)b.style.display='block';};
    if(tabBtn)tabBtn.click();
    setTimeout(showFees,150);
    box.style.display='block';
    const toggle=app.querySelector('[data-open-fee-accounts-v10]');
    if(toggle){toggle.setAttribute('aria-expanded','true');toggle.textContent='▣ إخفاء الحسابات';}
    box.scrollIntoView({behavior:'smooth',block:'start'});
    const c=(typeof db!=='undefined'?(db.clients||[]):[]).find(x=>String(x.name||'').trim()===d.name);
    if(c&&typeof window.feeV10AddAgreement==='function')setTimeout(()=>window.feeV10AddAgreement('client',c.id||c.name,c.name),400);
  }
  window.__mkAfterRenderExtras=window.__mkAfterRenderExtras||[];
  window.__mkAfterRenderExtras.push(function(){try{tryOpenFeeDraft(12);}catch(e){console.warn('mk fee draft redirect',e)}});
})();

// v10.10 task form: client details box (read-only summary of the chosen client's cases, announcements and open tasks).
;(function(){
  if(window.__mkTaskClientInfo)return;window.__mkTaskClientInfo=true;
  const E=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const same=(a,b)=>String(a||'').trim()===String(b||'').trim();
  function collect(name){
    const cases=(db.cases||[]).filter(x=>!x.archived&&(same(x.client,name)||(Array.isArray(x.clients)&&x.clients.some(n=>same(n,name)))));
    const ads=(db.announcements||[]).filter(x=>!x.archived&&!x.delivered&&same(x.client,name));
    const tasks=(db.tasks||[]).filter(x=>same(x.client,name)&&!['تم التنفيذ','منتهي'].includes(x.status));
    const archived=(db.caseArchive||[]).filter(x=>same(x.client,name)||(Array.isArray(x.clients)&&x.clients.some(n=>same(n,name))));
    return {cases,ads,tasks,archived};
  }
  function render(){
    const form=document.getElementById('formFields');if(!form||typeof formType==='undefined'||formType!=='task')return;
    const inp=form.querySelector('input[name="client"]');if(!inp)return;
    let box=document.getElementById('mkTaskClientInfo');
    if(!box){box=document.createElement('div');box.id='mkTaskClientInfo';box.className='mk-tci';inp.closest('label,div')?.after?.(box);if(!box.parentNode)form.appendChild(box);}
    const name=String(inp.value||'').trim();
    const known=name&&(db.clients||[]).some(c=>same(c.name,name));
    if(!known){box.innerHTML='';box.style.display='none';return;}
    const {cases,ads,tasks,archived}=collect(name);
    const row=(t,m)=>`<li><b>${E(t)}</b>${m?` <span>${E(m)}</span>`:''}</li>`;
    const sec=(title,arr,fn)=>`<div class="mk-tci-sec"><h4>${title} <small>${arr.length}</small></h4>${arr.length?`<ul>${arr.slice(0,6).map(fn).join('')}</ul>${arr.length>6?`<div class="mk-tci-more">+ ${arr.length-6} أخرى</div>`:''}`:'<div class="mk-tci-none">لا يوجد</div>'}</div>`;
    box.style.display='block';
    box.innerHTML=`<div class="mk-tci-head">بيانات الموكل: ${E(name)}</div>`+
      sec('القضايا والجلسات',cases,x=>row('دعوى '+(x.number||'—')+(x.caseType?' - '+x.caseType:''),[x.court,x.circuit?('دائرة '+x.circuit):'',x.date?('جلسة '+x.date):''].filter(Boolean).join(' | ')))+
      sec('قضايا مؤرشفة',archived,x=>row('دعوى '+(x.number||'—')+(x.caseType?' - '+x.caseType:'')+' (مؤرشفة)',[x.court,x.circuit?('دائرة '+x.circuit):'',x.date?('آخر جلسة '+x.date):''].filter(Boolean).join(' | ')))+
      sec('الإعلانات الجارية',ads,x=>row('إعلان '+(x.number||'—')+(x.kind?' - '+x.kind:''),[x.court,x.status||'قيد الإعلان',x.deliveryDate?('تسليم '+x.deliveryDate):''].filter(Boolean).join(' | ')))+
      sec('مهام مفتوحة',tasks,x=>row(x.task||'—',[x.status,x.date?('استحقاق '+x.date):''].filter(Boolean).join(' | ')));
  }
  let tm=null;const later=()=>{clearTimeout(tm);tm=setTimeout(()=>{try{render()}catch(e){console.warn('mk task client info',e)}},120)};
  document.addEventListener('input',e=>{if(e.target&&e.target.name==='client'&&e.target.closest&&e.target.closest('#formFields'))later()},true);
  document.addEventListener('change',e=>{if(e.target&&e.target.name==='client'&&e.target.closest&&e.target.closest('#formFields'))later()},true);
  const prev=window.openForm;
  if(typeof prev==='function')window.openForm=function(t){const r=prev.apply(this,arguments);if(t==='task')setTimeout(()=>{try{render()}catch(e){}},80);return r};
})();

// v10.10 office accounts: expense insights (admin only, computed in the browser from loaded data; nothing is sent anywhere).
;(function(){
  if(window.__mkExpenseInsights)return;window.__mkExpenseInsights=true;
  const E=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const N=v=>Number(v)||0;
  const money=v=>Math.round(v).toLocaleString('en-US');
  const mkey=d=>String(d||'').slice(0,7);
  const shift=(m,k)=>{const [y,mo]=m.split('-').map(Number);const d=new Date(y,mo-1+k,1);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')};
  function items(){
    const a=(db.transactions||[]).filter(x=>x.kind==='منصرف').map(x=>({d:String(x.date||''),amt:N(x.amount),cat:String(x.category||'أخرى').trim()||'أخرى',title:String(x.title||''),who:String(x.enteredBy||x.employee||'')}));
    const b=(db.cloudExpenses||[]).filter(x=>x.approvalStatus==='approved').map(x=>({d:String(x.date||''),amt:N(x.amount),cat:String(x.category||'أخرى').trim()||'أخرى',title:String(x.title||''),who:String(x.employee||'')}));
    return a.concat(b).filter(x=>x.amt>0&&/^\d{4}-\d{2}/.test(x.d));
  }
  function analyze(month){
    const all=items(),prev=shift(month,-1),prev3=[shift(month,-1),shift(month,-2),shift(month,-3)];
    const inMonth=m=>all.filter(x=>mkey(x.d)===m);
    const cur=inMonth(month),pm=inMonth(prev);
    const sum=a=>a.reduce((s,x)=>s+x.amt,0);
    const tot=sum(cur),ptot=sum(pm),avg3=prev3.reduce((s,m)=>s+sum(inMonth(m)),0)/3;
    const cats={};cur.forEach(x=>{(cats[x.cat]=cats[x.cat]||{cur:0,prev:0,avg:0}).cur+=x.amt});
    pm.forEach(x=>{(cats[x.cat]=cats[x.cat]||{cur:0,prev:0,avg:0}).prev+=x.amt});
    prev3.forEach(m=>inMonth(m).forEach(x=>{(cats[x.cat]=cats[x.cat]||{cur:0,prev:0,avg:0}).avg+=x.amt/3}));
    const catRows=Object.entries(cats).map(([k,v])=>({k,...v})).sort((a,b)=>b.cur-a.cur);
    const notes=[];
    if(ptot>0){const ch=(tot-ptot)/ptot*100;notes.push(`إجمالي المصروفات ${ch>=0?'زاد':'قل'} ${Math.abs(Math.round(ch))}% عن الشهر السابق (${money(ptot)} ← ${money(tot)}).`)}
    if(avg3>0){const ch=(tot-avg3)/avg3*100;if(Math.abs(ch)>=15)notes.push(`الشهر ${ch>0?'أعلى':'أقل'} ${Math.abs(Math.round(ch))}% من متوسط آخر 3 شهور (${money(avg3)}).`)}
    catRows.forEach(c=>{if(c.cur>0&&c.avg>0&&c.cur>c.avg*1.3&&c.cur-c.avg>=Math.max(500,tot*0.05))notes.push(`بند «${c.k}» أعلى من المعتاد بنسبة ${Math.round((c.cur-c.avg)/c.avg*100)}% (${money(c.cur)} مقابل متوسط ${money(c.avg)}).`);if(c.cur>0&&c.avg===0&&c.prev===0&&tot>0&&c.cur>=tot*0.1)notes.push(`بند «${c.k}» ظهر لأول مرة هذا الشهر بقيمة ${money(c.cur)}.`)});
    // unusual single items: compare with the same category's history (last 6 months)
    const hist=all.filter(x=>mkey(x.d)<month&&mkey(x.d)>=shift(month,-6));
    const unusual=cur.map(x=>{const h=hist.filter(y=>y.cat===x.cat).map(y=>y.amt);if(h.length<5)return null;const mean=h.reduce((s,v)=>s+v,0)/h.length;const sd=Math.sqrt(h.reduce((s,v)=>s+(v-mean)*(v-mean),0)/h.length);const med=h.slice().sort((a,b)=>a-b)[Math.floor(h.length/2)];if(x.amt>mean+2*sd&&x.amt>=med*3)return {...x,mean};return null}).filter(Boolean).sort((a,b)=>b.amt-a.amt).slice(0,5);
    const byWho={};cur.forEach(x=>{if(x.who)byWho[x.who]=(byWho[x.who]||0)+x.amt});
    const who=Object.entries(byWho).sort((a,b)=>b[1]-a[1]).slice(0,5);
    let forecast=null;const now=new Date(),nowKey=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');
    if(month===nowKey){const [y,mo]=month.split('-').map(Number);const dim=new Date(y,mo,0).getDate(),day=now.getDate();if(day>=5&&tot>0)forecast=Math.round(tot/day*dim)}
    const income=(db.transactions||[]).filter(x=>x.kind==='وارد'&&mkey(x.date)===month).reduce((s,x)=>s+N(x.amount),0);
    return {month,tot,ptot,avg3,catRows,notes,unusual,who,forecast,income,count:cur.length};
  }
  function html(r){
    const max=Math.max(1,...r.catRows.map(c=>c.cur));
    const delta=c=>c.prev>0?(()=>{const d=Math.round((c.cur-c.prev)/c.prev*100);return `<span class="mk-ei-d ${d>0?'up':'down'}">${d>0?'▲':'▼'} ${Math.abs(d)}%</span>`})():'<span class="mk-ei-d">—</span>';
    return `<div class="mk-ei-cards"><div><b>${money(r.tot)}</b><span>مصروفات ${E(r.month)} (${r.count} حركة)</span></div><div><b>${money(r.ptot)}</b><span>الشهر السابق</span></div><div><b>${money(r.avg3)}</b><span>متوسط آخر 3 شهور</span></div><div><b>${r.forecast==null?'—':money(r.forecast)}</b><span>توقع نهاية الشهر</span></div><div><b>${money(r.income-r.tot)}</b><span>صافي الشهر (وارد − مصروف)</span></div></div>`+
    `<div class="mk-ei-notes"><h4>ملاحظات</h4>${r.notes.length?'<ul>'+r.notes.map(n=>`<li>${E(n)}</li>`).join('')+'</ul>':'<div class="mk-ei-none">لا توجد ملاحظات غير معتادة هذا الشهر.</div>'}</div>`+
    `<div class="mk-ei-grid"><div><h4>حسب البند</h4>${r.catRows.length?r.catRows.map(c=>`<div class="mk-ei-row"><span class="mk-ei-k">${E(c.k)}</span><span class="mk-ei-bar"><i style="width:${Math.round(c.cur/max*100)}%"></i></span><b>${money(c.cur)}</b>${delta(c)}</div>`).join(''):'<div class="mk-ei-none">لا توجد مصروفات في هذا الشهر.</div>'}</div>`+
    `<div><h4>بنود كبيرة على غير المعتاد</h4>${r.unusual.length?'<ul>'+r.unusual.map(x=>`<li><b>${money(x.amt)}</b> ${E(x.cat)}${x.title?' - '+E(x.title):''} <span>(${E(x.d)}، المعتاد ${money(x.mean)})</span></li>`).join('')+'</ul>':'<div class="mk-ei-none">لا يوجد.</div>'}<h4>أعلى الصرف حسب الشخص</h4>${r.who.length?'<ul>'+r.who.map(w=>`<li>${E(w[0])}: <b>${money(w[1])}</b></li>`).join('')+'</ul>':'<div class="mk-ei-none">لا يوجد.</div>'}</div></div>`+
    `<div class="mk-ei-foot">تحليل داخل التطبيق من البيانات المحمّلة فقط، ولا يُرسل أي شيء لأي خدمة خارجية. المبالغ بنفس عملة المكتب.</div>`;
  }
  function inject(){
    if(typeof page==='undefined'||page!=='officeAccounts'||typeof isAdmin!=='function'||!isAdmin())return;
    const app=document.getElementById('app');if(!app||document.getElementById('mkExpInsights'))return;
    const sec=document.createElement('details');sec.id='mkExpInsights';sec.className='panel mk-ei';
    sec.innerHTML='<summary>📊 تحليل المصروفات (للمدير فقط)</summary><div data-b></div>';
    let done=false;
    sec.addEventListener('toggle',()=>{if(sec.open&&!done){done=true;const b=sec.querySelector('[data-b]');try{window.__mkEiLast=analyze(window.officeMonthV54||new Date().toISOString().slice(0,7));b.innerHTML=html(window.__mkEiLast)}catch(e){b.textContent='تعذر بناء التحليل.';console.warn('mk expense insights',e)}}});
    const head=app.querySelector('.pagehead');(head&&head.after)?head.after(sec):app.prepend(sec);
  }
  window.__mkAfterRenderExtras=window.__mkAfterRenderExtras||[];
  window.__mkAfterRenderExtras.push(function(){try{inject()}catch(e){console.warn('mk expense insights',e)}});
})();
// v10.10 AI assist (preview): server-side Gemini via Edge Function "ai-assist". Admin switch default OFF.
// Sends only aggregate expense numbers, or task text after masking. All AI UI stays hidden if the function is missing.
;(function(){
  if(window.__mkAiAssist)return;window.__mkAiAssist=true;
  const E=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const AI_FN='smooth-endpoint'; // Edge Function slug (deployed name)
  let ST=null,stAt=0,stBusy=null;
  async function call(body){
    if(typeof sb==='undefined'||!sb.functions)throw new Error('nofn');
    const r=await sb.functions.invoke(AI_FN,{body});
    if(r.error){let m='failed';try{const j=await r.error.context.json();m=j.error||m}catch(e){}throw new Error(m)}
    return r.data||{};
  }
  async function status(force){
    if(!force&&ST&&Date.now()-stAt<60000)return ST;
    if(stBusy)return stBusy;
    stBusy=call({action:'status'}).then(s=>{ST=s;stAt=Date.now();return s}).catch(()=>{ST=null;return null}).finally(()=>{stBusy=null});
    return stBusy;
  }
  const MSG={disabled:'الذكاء الاصطناعي متوقف حاليا.',daily_limit:'تم الوصول للحد اليومي. جرب غدا.',provider_busy:'الخدمة مشغولة، جرب بعد دقيقة.',no_key:'مفتاح الخدمة غير مضبوط.',forbidden:'غير مسموح لهذا الحساب.',failed:'تعذر الحصول على رد.',empty:'اكتب نص المهمة أولا.'};
  const err=e=>MSG[String(e&&e.message)]||MSG.failed;
  const parse=t=>{try{return JSON.parse(String(t).replace(/^```json|```$/g,'').trim())}catch(e){return null}};
  // ---- masking (browser side, before anything is sent) ----
  function maskText(t){
    let s=String(t||'');
    const names=[];
    (db.clients||[]).forEach(c=>{if(c&&c.name)names.push(c.name)});
    (db.employees||[]).forEach(c=>{if(c&&(c.name||c.fullName))names.push(c.name||c.fullName)});
    (db.tasks||[]).forEach(c=>{if(c&&c.assignee)names.push(c.assignee)});
    names.map(n=>String(n).trim()).filter(n=>n.length>=3).sort((a,b)=>b.length-a.length).forEach(n=>{s=s.split(n).join('[اسم]');n.split(/\s+/).filter(p=>p.length>=4).forEach(p=>{s=s.split(p).join('[اسم]')})});
    s=s.replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g,'[بريد]').replace(/\+?[\d٠-٩][\d٠-٩\s\-\/]{5,}[\d٠-٩]/g,'[رقم]').replace(/[\d٠-٩]{4,}/g,'[رقم]');
    return s.slice(0,500);
  }
  window.__mkAiMask=maskText;
  window.__mkAi={call,status,maskText,err,parse,MSG,E};
  // ---- expense panel ----
  async function expenseBlock(){
    const sec=document.getElementById('mkExpInsights');if(!sec||sec.querySelector('.mk-ai'))return;
    if(typeof isAdmin!=='function'||!isAdmin())return;
    const s=await status();if(!s||!s.canExpenses)return;
    if(sec.querySelector('.mk-ai'))return;
    const box=document.createElement('div');box.className='mk-ai';
    const draw=()=>{
      box.innerHTML=`<div class="mk-ai-head"><b>🤖 الذكاء الاصطناعي (Gemini)</b><label class="mk-ai-sw"><input type="checkbox" data-sw ${ST.enabled?'checked':''}> <span>${ST.enabled?'مفعّل':'متوقف'}</span></label></div>`+
      `<div class="mk-ai-note">عند الضغط يُرسل فقط إجماليات البنود (أرقام) بدون أسماء أو موكلين أو أتعاب. المتبقي اليوم: ${ST.remaining} من ${ST.daily_limit}.</div>`+
      `<button type="button" class="mk-ai-btn" data-go ${ST.enabled&&ST.remaining>0?'':'disabled'}>تحليل بالذكاء الاصطناعي</button><div class="mk-ai-out" data-out></div>`;
    };
    draw();
    box.addEventListener('change',async e=>{if(!e.target.matches('[data-sw]'))return;e.target.disabled=true;try{await call({action:'set_enabled',enabled:e.target.checked});await status(true)}catch(x){alert(err(x))}draw()});
    box.addEventListener('click',async e=>{
      if(!e.target.matches('[data-go]'))return;const out=box.querySelector('[data-out]');e.target.disabled=true;out.textContent='جارٍ التحليل...';
      try{
        const r=window.__mkEiLast;if(!r){out.textContent='افتح التحليل أولا.';return}
        const data={month:r.month,total:r.tot,prevTotal:r.ptot,avg3:r.avg3,income:r.income,categories:r.catRows.slice(0,15).map(c=>({name:c.k,cur:Math.round(c.cur),prev:Math.round(c.prev),avg3:Math.round(c.avg)}))};
        const d=await call({action:'expenses',data});const j=parse(d.result);
        out.innerHTML=j?`<div class="mk-ai-tag">ملخص آلي بالذكاء الاصطناعي، راجعه قبل الاعتماد عليه</div><p>${E(j.summary)}</p>`+(j.points&&j.points.length?'<ul>'+j.points.map(p=>`<li>${E(p)}</li>`).join('')+'</ul>':'')+(j.watch&&j.watch.length?'<h4>يستحق المراجعة</h4><ul>'+j.watch.map(p=>`<li>${E(p)}</li>`).join('')+'</ul>':''):E(MSG.failed);
        await status(true);
      }catch(x){out.textContent=err(x)}
      draw0();
    });
    const draw0=()=>{const b=box.querySelector('[data-go]');if(b)b.disabled=!(ST&&ST.enabled&&ST.remaining>0)};
    sec.appendChild(box);
  }
  // ---- task form ----
  async function taskBlock(){
    const form=document.getElementById('formFields');if(!form||typeof formType==='undefined'||formType!=='task')return;
    if(document.getElementById('mkAiTask'))return;
    const inp=form.querySelector('[name="task"]');if(!inp)return;
    const s=await status();if(!s||!s.canTask||!s.enabled)return;
    if(document.getElementById('mkAiTask'))return;
    const box=document.createElement('div');box.id='mkAiTask';box.className='mk-ai mk-ai-task';
    box.innerHTML='<button type="button" class="mk-ai-btn" data-go>✨ اقتراح بالذكاء</button><span class="mk-ai-note">يُرسل نص المهمة بعد حذف الأسماء والأرقام. الاقتراح لا يُحفظ إلا بعد موافقتك.</span><div class="mk-ai-out" data-out></div>';
    (inp.closest('label,div')||inp).after(box);
    box.addEventListener('click',async e=>{
      const out=box.querySelector('[data-out]');
      if(e.target.matches('[data-apply]')){
        const j=box._j;if(!j)return;
        const set=(n,v)=>{const el=form.querySelector('[name="'+n+'"]');if(el&&v!=null&&v!==''){el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}))}};
        if(j.title)set('task',String(j.title).slice(0,200));
        if(['عادية','متوسطة','عاجلة'].includes(j.priority))set('priority',j.priority);
        const steps=(j.steps||[]).map((x,i)=>(i+1)+'. '+x).join('\n');
        const nt=[steps,j.notes].filter(Boolean).join('\n');
        const n=form.querySelector('[name="notes"]');if(n&&nt&&!n.value)set('notes',nt);
        out.insertAdjacentHTML('beforeend','<div class="mk-ai-tag">تم وضع الاقتراح في الحقول. اضغط حفظ لو مناسب.</div>');return;
      }
      if(!e.target.matches('[data-go]'))return;
      const text=maskText(inp.value);
      if(text.trim().length<3){out.textContent=MSG.empty;return}
      e.target.disabled=true;out.textContent='جارٍ الاقتراح...';
      try{
        const d=await call({action:'task',text});const j=parse(d.result);box._j=j;
        out.innerHTML=j?`<div class="mk-ai-tag">اقتراح آلي، راجعه قبل الاستخدام</div><p><b>${E(j.title||'')}</b> ${j.priority?'('+E(j.priority)+')':''}</p>`+((j.steps||[]).length?'<ul>'+j.steps.map(p=>`<li>${E(p)}</li>`).join('')+'</ul>':'')+(j.notes?`<p>${E(j.notes)}</p>`:'')+'<button type="button" class="mk-ai-btn" data-apply>استخدام الاقتراح</button>':E(MSG.failed);
        await status(true);
      }catch(x){out.textContent=err(x)}
      e.target.disabled=false;
    });
  }
  window.__mkAfterRenderExtras=window.__mkAfterRenderExtras||[];
  window.__mkAfterRenderExtras.push(function(){try{expenseBlock()}catch(e){}});
  const prevOpen=window.openForm;
  if(typeof prevOpen==='function')window.openForm=function(t){const r=prevOpen.apply(this,arguments);if(t==='task')setTimeout(()=>{try{taskBlock()}catch(e){}},200);return r};
  document.addEventListener('toggle',e=>{if(e.target&&e.target.id==='mkExpInsights')setTimeout(()=>{try{expenseBlock()}catch(x){}},100)},true);
})();
// v10.11 AI daily brief (admin only): overdue tasks and late sessions, names masked, same switch and daily cap as the other AI features.
;(function(){
  if(window.__mkAiBrief)return;window.__mkAiBrief=true;
  const d10=v=>String(v||'').slice(0,10);
  const td=()=>{try{return today()}catch(e){return new Date().toISOString().slice(0,10)}};
  const done=s=>{try{return taskStatusIsCompletedV10(s)}catch(e){return ['تم التنفيذ','منتهي'].includes(s)}};
  const days=(a,b)=>Math.max(0,Math.round((new Date(b+'T00:00:00')-new Date(a+'T00:00:00'))/864e5));
  function collect(){
    const A=window.__mkAi,t0=td();
    const labels=new Map();const who=n=>{const k=String(n||'').trim();if(!k)return 'غير مسند';if(!labels.has(k))labels.set(k,'موظف '+(labels.size+1));return labels.get(k)};
    const tasks=(db.tasks||[]).filter(t=>t&&!done(t.status)&&d10(t.date)&&d10(t.date)<t0).sort((a,b)=>d10(a.date)<d10(b.date)?-1:1).slice(0,25)
      .map(t=>({daysLate:days(d10(t.date),t0),priority:String(t.priority||'').slice(0,10),kind:String(t.kind||'').slice(0,20),assignee:who(t.assignee),text:A.maskText(t.task||'').slice(0,160)}));
    const allTasksLate=(db.tasks||[]).filter(t=>t&&!done(t.status)&&d10(t.date)&&d10(t.date)<t0).length;
    let pend=[];try{pend=(db.cases||[]).filter(isPendingDecisionSessionV10)}catch(e){}
    const sessions=pend.sort((a,b)=>d10(a.date)<d10(b.date)?-1:1).slice(0,25).map(c=>({daysLate:days(d10(c.date),t0),caseType:String(c.caseType||'').slice(0,20)}));
    const dueToday=(db.tasks||[]).filter(t=>t&&!done(t.status)&&d10(t.date)===t0).length;
    return {today:t0,overdueTasksTotal:allTasksLate,dueTodayTasks:dueToday,lateSessionsTotal:pend.length,overdueTasks:tasks,lateSessions:sessions};
  }
  async function mount(){
    const ov=document.getElementById('mkBoard');if(!ov||ov.querySelector('.mk-ai-brief'))return;
    const A=window.__mkAi;if(!A||typeof isAdmin!=='function'||!isAdmin())return;
    const s=await A.status();if(!s||!s.canExpenses||!s.enabled)return;
    if(ov.querySelector('.mk-ai-brief'))return;
    const box=document.createElement('div');box.className='mk-ai mk-ai-brief';
    box.innerHTML='<div class="mk-ai-head"><b>🤖 الملخص اليومي بالذكاء الاصطناعي</b></div><div class="mk-ai-note">يُرسل أرقام وأعمار التأخير ونص المهام بعد حذف الأسماء والأرقام. الموظفون يظهرون كـ «موظف 1، 2...» والموكلون لا يُرسلون أبدا.</div><button type="button" class="mk-ai-btn" data-go>ملخص اليوم</button><div class="mk-ai-out" data-out></div>';
    const h=ov.firstElementChild;(h&&h.after)?h.after(box):ov.prepend(box);
    box.addEventListener('click',async e=>{
      if(!e.target.matches('[data-go]'))return;const out=box.querySelector('[data-out]');e.target.disabled=true;out.textContent='جارٍ التلخيص...';
      try{
        const data=collect();
        if(!data.overdueTasksTotal&&!data.lateSessionsTotal){out.textContent='لا توجد مهام متأخرة ولا جلسات تنتظر قرارا اليوم.';return}
        const d=await A.call({action:'brief',data});const j=A.parse(d.result);
        const E=A.E;
        out.innerHTML=j?`<div class="mk-ai-tag">ملخص آلي بالذكاء الاصطناعي، راجعه قبل الاعتماد عليه</div><p><b>${E(j.headline||'')}</b></p>`+(j.priorities&&j.priorities.length?'<h4>الأولويات</h4><ul>'+j.priorities.map(p=>`<li>${E(p)}</li>`).join('')+'</ul>':'')+(j.workload&&j.workload.length?'<h4>توزيع التأخير</h4><ul>'+j.workload.map(p=>`<li>${E(p)}</li>`).join('')+'</ul>':'')+(j.suggestions&&j.suggestions.length?'<h4>اقتراحات</h4><ul>'+j.suggestions.map(p=>`<li>${E(p)}</li>`).join('')+'</ul>':''):E(A.MSG.failed);
        await A.status(true);
      }catch(x){out.textContent=(window.__mkAi.MSG[String(x&&x.message)]||(String(x&&x.message)==='bad_action'?'التحديث على السيرفر لسه ما اتركبش.':window.__mkAi.MSG.failed))}
      e.target.disabled=false;
    });
  }
  try{new MutationObserver(ms=>{for(const m of ms)for(const n of m.addedNodes)if(n&&n.id==='mkBoard'){setTimeout(()=>{try{mount()}catch(e){}},300);return}}).observe(document.body,{childList:true})}catch(e){}
})();
// v10.12 AI case summary (admin and office manager): masked case text is shown first, then sent only after the user confirms. Same switch and daily cap.
;(function(){
  if(window.__mkAiCase)return;window.__mkAiCase=true;
  const d10=v=>String(v||'').slice(0,10);
  const td=()=>{try{return today()}catch(e){return new Date().toISOString().slice(0,10)}};
  const ago=d=>{const x=d10(d);if(!/^\d{4}-\d{2}-\d{2}$/.test(x))return null;return Math.round((new Date(td()+'T00:00:00')-new Date(x+'T00:00:00'))/864e5)};
  function names(c){const a=[];['client','opponent','lawyer','attorney'].forEach(k=>{if(c[k])a.push(c[k])});['clients','opponents'].forEach(k=>{if(Array.isArray(c[k]))c[k].forEach(n=>a.push(n))});return a.map(n=>String(n||'').trim()).filter(n=>n.length>=3)}
  function mk(c){
    const A=window.__mkAi;const extra=names(c);
    const m=t=>{let s=String(t||'');extra.sort((a,b)=>b.length-a.length).forEach(n=>{s=s.split(n).join('[اسم]');n.split(/\s+/).filter(p=>p.length>=4).forEach(p=>{s=s.split(p).join('[اسم]')})});return A.maskText(s).slice(0,200)};
    const hist=(Array.isArray(c.history)?c.history:[]).slice(-8).map(h=>({daysAgo:ago(h.date),subject:m(h.subject),decision:m(h.decision),reason:m(h.reason)}));
    return {caseType:String(c.caseType||'').slice(0,30),subject:m(c.subject),status:c.archived?'مؤرشفة':'جارية',currentSessionDaysFromToday:(function(){const a=ago(c.date);return a==null?null:-a})(),currentResult:m(c.result||c.decision),adjournment:m(c.adjournment),notes:m(c.notes),sessionCount:(Array.isArray(c.history)?c.history.length:0),history:hist};
  }
  function previewText(d){
    const L=[];L.push('نوع القضية: '+(d.caseType||'—'));if(d.subject)L.push('الموضوع: '+d.subject);L.push('الحالة: '+d.status+' | عدد الجلسات السابقة: '+d.sessionCount);
    if(d.currentSessionDaysFromToday!=null)L.push('الجلسة الحالية: '+(d.currentSessionDaysFromToday>=0?'بعد '+d.currentSessionDaysFromToday+' يوم':'منذ '+(-d.currentSessionDaysFromToday)+' يوم'));
    if(d.currentResult)L.push('القرار: '+d.currentResult);if(d.adjournment)L.push('سبب التأجيل: '+d.adjournment);if(d.notes)L.push('ملاحظات: '+d.notes);
    d.history.forEach((h,i)=>L.push((i+1)+') '+(h.daysAgo!=null?'منذ '+h.daysAgo+' يوم: ':'')+[h.subject,h.decision,h.reason].filter(Boolean).join(' | ')));
    return L.join('\n');
  }
  async function ask(idx){
    const A=window.__mkAi;const c=(db.cases||[])[idx];if(!c)return;
    const old=document.getElementById('mkAiCaseDlg');if(old)old.remove();
    const d=mk(c);const ov=document.createElement('div');ov.id='mkAiCaseDlg';ov.dir='rtl';ov.className='mk-ai-dlg';
    ov.innerHTML='<div class="mk-ai-dlg-box"><h3>ملخص القضية بالذكاء الاصطناعي</h3><div class="mk-ai-note">هذا هو النص الوحيد الذي سيُرسل، بعد حذف الأسماء والأرقام المعروفة. راجعه قبل الإرسال. لو ظهر فيه اسم أو رقم، أوقف الإرسال.</div><pre class="mk-ai-pre"></pre><div class="mk-ai-row"><button type="button" class="mk-ai-btn" data-send>إرسال وتلخيص</button> <button type="button" class="btn light" data-close>إغلاق</button></div><div class="mk-ai-out" data-out></div></div>';
    ov.querySelector('pre').textContent=previewText(d);document.body.appendChild(ov);
    ov.addEventListener('click',async e=>{
      if(e.target===ov||e.target.matches('[data-close]')){ov.remove();return}
      if(!e.target.matches('[data-send]'))return;const out=ov.querySelector('[data-out]');e.target.disabled=true;out.textContent='جارٍ التلخيص...';
      try{
        const r=await A.call({action:'case',data:d});const j=A.parse(r.result);const E=A.E;
        out.innerHTML=j?`<div class="mk-ai-tag">ملخص آلي بالذكاء الاصطناعي، راجعه قبل الاعتماد عليه</div><p><b>${E(j.summary||'')}</b></p>`+(j.timeline&&j.timeline.length?'<h4>مسار القضية</h4><ul>'+j.timeline.map(p=>`<li>${E(p)}</li>`).join('')+'</ul>':'')+(j.next_steps&&j.next_steps.length?'<h4>الخطوات المقترحة</h4><ul>'+j.next_steps.map(p=>`<li>${E(p)}</li>`).join('')+'</ul>':'')+(j.watch&&j.watch.length?'<h4>تنبيهات</h4><ul>'+j.watch.map(p=>`<li>${E(p)}</li>`).join('')+'</ul>':''):E(A.MSG.failed);
        await A.status(true);
      }catch(x){const k=String(x&&x.message);out.textContent=A.MSG[k]||(k==='bad_action'?'التحديث على السيرفر لسه ما اتركبش.':A.MSG.failed)}
      e.target.disabled=false;
    });
  }
  async function inject(){
    if(typeof page==='undefined'||page!=='cases')return;
    const A=window.__mkAi;if(!A)return;
    const box=document.querySelector('.v109-detail-actions');if(!box||box.querySelector('[data-mk-aicase]'))return;
    const s=await A.status();if(!s||!s.enabled||!s.canTask)return;
    const b2=document.querySelector('.v109-detail-actions');if(!b2||b2.querySelector('[data-mk-aicase]'))return;
    const b=document.createElement('button');b.type='button';b.className='btn light';b.dataset.mkAicase='1';b.textContent='🤖 ملخص بالذكاء';
    b.onclick=()=>ask(Number(window.caseCompactSelectedIndex));b2.appendChild(b);
  }
  window.__mkAfterRenderExtras=window.__mkAfterRenderExtras||[];
  window.__mkAfterRenderExtras.push(function(){try{inject()}catch(e){}});
})();
// v10.12 AI general check ("فحص شامل", admin only): findings are computed locally; only aggregate counts can be sent to AI, after the admin sees the exact payload.
;(function(){
  if(window.__mkAiAudit)return;window.__mkAiAudit=true;
  const d10=v=>String(v||'').slice(0,10);
  const td=()=>{try{return today()}catch(e){return new Date().toISOString().slice(0,10)}};
  const done=s=>{try{return taskStatusIsCompletedV10(s)}catch(e){return ['تم التنفيذ','منتهي'].includes(s)}};
  const blank=v=>!String(v==null?'':v).trim();
  const daysFrom=d=>{const x=d10(d);if(!/^\d{4}-\d{2}-\d{2}$/.test(x))return null;return Math.round((new Date(td()+'T00:00:00')-new Date(x+'T00:00:00'))/864e5)};
  // key, Arabic label, severity (3 high .. 1 low), where to look
  const DEFS={
    overdueTasks:['مهام متأخرة عن موعدها',3,'متابعة المهام'],
    dueTodayTasks:['مهام مستحقة اليوم',2,'المهام'],
    tasksNoAssignee:['مهام مفتوحة بدون مسؤول',2,'المهام'],
    tasksNoDate:['مهام مفتوحة بدون تاريخ استحقاق',1,'المهام'],
    pendingDecisionSessions:['جلسات مضت ولم يُسجل قرارها',3,'القضايا والجلسات'],
    staleCases:['قضايا جارية آخر جلسة لها قبل أكثر من 60 يوما',2,'القضايا والجلسات'],
    casesNoNumber:['قضايا بدون رقم دعوى',2,'القضايا والجلسات'],
    casesNoCourt:['قضايا بدون محكمة',1,'القضايا والجلسات'],
    casesNoDate:['قضايا جارية بدون تاريخ جلسة',2,'القضايا والجلسات'],
    clientsNoPhone:['موكلون بدون رقم تليفون',2,'العملاء'],
    clientsNoPoa:['موكلون بدون رقم توكيل',1,'العملاء'],
    clientsNoFees:['موكلون بدون أتعاب مسجلة',2,'العملاء'],
    undeliveredAds:['إعلانات لم تُسلّم',2,'الإعلانات'],
    pendingExpenses:['مصروفات موظفين تنتظر الاعتماد',2,'المصروفات'],
    pendingApprovals:['طلبات تنتظر الاعتماد',2,'الاعتمادات']
  };
  function compute(){
    const t0=td(),r={};Object.keys(DEFS).forEach(k=>r[k]=0);
    const tasks=db.tasks||[];
    tasks.forEach(t=>{if(!t||done(t.status))return;const d=d10(t.date);if(d&&d<t0)r.overdueTasks++;if(d===t0)r.dueTodayTasks++;if(blank(t.assignee)&&blank(t.assigneeId))r.tasksNoAssignee++;if(!d)r.tasksNoDate++});
    (db.cases||[]).forEach(c=>{if(!c||c.archived)return;
      let pend=false;try{pend=isPendingDecisionSessionV10(c)}catch(e){}if(pend)r.pendingDecisionSessions++;
      const a=daysFrom(c.date);if(a!=null&&a>60&&!pend)r.staleCases++;
      if(blank(c.number))r.casesNoNumber++;if(blank(c.court))r.casesNoCourt++;if(blank(c.date))r.casesNoDate++});
    (db.clients||[]).forEach(c=>{if(!c)return;if(blank(c.phone)&&blank(c.phone2))r.clientsNoPhone++;if(blank(c.powerOfAttorneyNo))r.clientsNoPoa++;if(blank(c.fees)||Number(c.fees)===0)r.clientsNoFees++});
    (db.announcements||[]).forEach(a=>{if(a&&!a.archived&&!a.delivered)r.undeliveredAds++});
    (db.cloudExpenses||[]).forEach(x=>{if(x&&x.approvalStatus==='pending')r.pendingExpenses++});
    (db.approvalRequests||[]).forEach(x=>{if(x&&x.status==='pending')r.pendingApprovals++});
    r.totals={openTasks:tasks.filter(t=>t&&!done(t.status)).length,activeCases:(db.cases||[]).filter(c=>c&&!c.archived).length,clients:(db.clients||[]).length};
    return r;
  }
  const rows=r=>Object.keys(DEFS).filter(k=>r[k]>0).sort((a,b)=>DEFS[b][1]-DEFS[a][1]||r[b]-r[a]);
  function payload(r){const o={};Object.keys(DEFS).forEach(k=>{o[k]=r[k]});o.openTasks=r.totals.openTasks;o.activeCases=r.totals.activeCases;o.clients=r.totals.clients;return o}
  function html(r){
    const E=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const ks=rows(r);
    return `<div class="pagehead" style="display:flex;gap:10px;align-items:center"><h2 style="margin:0;flex:1">🔍 الفحص الشامل</h2><button type="button" class="btn light" data-close>إغلاق</button></div><div class="mk-ai-note">الفحص يتم داخل التطبيق من بياناتك ولا يُرسل منه شيء. ملخص الإجماليات: ${r.totals.activeCases} قضية جارية، ${r.totals.openTasks} مهمة مفتوحة، ${r.totals.clients} موكل.</div>`+
      (ks.length?'<table style="width:100%"><thead><tr><th>الملاحظة</th><th>العدد</th><th>أين تجدها</th></tr></thead><tbody>'+ks.map(k=>`<tr><td style="${DEFS[k][1]===3?'color:#b3261e;font-weight:800':''}">${E(DEFS[k][0])}</td><td><b>${r[k]}</b></td><td>${E(DEFS[k][2])}</td></tr>`).join('')+'</tbody></table>':'<div class="mk-ai-tag" style="background:#e3f6e8;color:#1b6e3c">لا توجد ملاحظات. البيانات سليمة.</div>')+
      '<div class="mk-ai-box" data-ai></div>';
  }
  async function aiPart(ov,r){
    const A=window.__mkAi;const slot=ov.querySelector('[data-ai]');if(!A||!slot)return;
    const s=await A.status();if(!s||!s.canExpenses||!s.enabled)return;
    const p=payload(r);
    slot.innerHTML='<div class="mk-ai"><div class="mk-ai-head"><b>🤖 تحليل وتوجيه بالذكاء الاصطناعي</b></div><div class="mk-ai-note">هذا هو النص الوحيد الذي سيُرسل: أعداد فقط، بدون أسماء أو أرقام قضايا أو أتعاب.</div><pre class="mk-ai-pre" style="white-space:pre-wrap;background:#f6f8fb;border:1px solid #dbe3ee;border-radius:8px;padding:10px;font-family:inherit;font-size:13px;line-height:1.7"></pre><button type="button" class="mk-ai-btn" data-go>إرسال وتحليل</button><div class="mk-ai-out" data-out></div></div>';
    slot.querySelector('pre').textContent=Object.keys(DEFS).map(k=>DEFS[k][0]+': '+p[k]).join('\n')+'\nقضايا جارية: '+p.activeCases+'\nمهام مفتوحة: '+p.openTasks+'\nموكلون: '+p.clients;
    slot.querySelector('[data-go]').onclick=async e=>{
      const out=slot.querySelector('[data-out]');e.target.disabled=true;out.textContent='جارٍ التحليل...';
      try{
        const d=await A.call({action:'audit',data:p});const j=A.parse(d.result);const E=A.E;
        out.innerHTML=j?`<div class="mk-ai-tag">تحليل آلي بالذكاء الاصطناعي، راجعه قبل الاعتماد عليه</div><p><b>${E(j.headline||'')}</b></p>`+(j.priorities&&j.priorities.length?'<h4>الأولويات</h4><ol>'+j.priorities.map(x=>`<li><b>${E(x.title||'')}</b>${x.why?' - '+E(x.why):''}${x.action?`<br><small>الإجراء: ${E(x.action)}</small>`:''}</li>`).join('')+'</ol>':'')+(j.quick_wins&&j.quick_wins.length?'<h4>إصلاحات سريعة</h4><ul>'+j.quick_wins.map(x=>`<li>${E(x)}</li>`).join('')+'</ul>':''):E(A.MSG.failed);
        await A.status(true);
      }catch(x){const k=String(x&&x.message);out.textContent=A.MSG[k]||(k==='bad_action'?'التحديث على السيرفر لسه ما اتركبش.':A.MSG.failed)}
      e.target.disabled=false;
    };
  }
  function open(){
    if(typeof isAdmin!=='function'||!isAdmin())return;
    let ov=document.getElementById('mkAudit');if(ov)ov.remove();
    ov=document.createElement('div');ov.id='mkAudit';ov.dir='rtl';ov.style.cssText='position:fixed;inset:0;z-index:9000;background:#f5f6f8;overflow:auto;padding:18px';
    const r=compute();ov.innerHTML=html(r);document.body.appendChild(ov);
    ov.addEventListener('click',e=>{if(e.target.matches('[data-close]'))ov.remove()});
    aiPart(ov,r).catch(()=>{});
  }
  window.mkAuditOpen=open;window.__mkAuditCompute=compute;
  function nav(){
    try{const n=document.getElementById('nav');if(!n||typeof currentUser==='undefined'||!currentUser)return;
      let b=n.querySelector('[data-mk="audit"]');
      if(typeof isAdmin!=='function'||!isAdmin()){if(b)b.remove();return}
      if(!b){b=document.createElement('button');b.dataset.mk='audit';b.type='button';b.textContent='🔍 فحص شامل';b.onclick=ev=>{ev.stopPropagation();open()};n.appendChild(b)}}catch(e){}
  }
  window.__mkAfterRenderExtras=window.__mkAfterRenderExtras||[];
  window.__mkAfterRenderExtras.push(function(){try{nav()}catch(e){}});
})();
// v10.13 AI guide + chat (admin only): the audit tells you what to do next and opens the right screen; an admin chat answers from aggregate counters only.
;(function(){
  if(window.__mkAiGuide)return;window.__mkAiGuide=true;
  const E=v=>String(v==null?'':v).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  const PAGES={tasks:'المهام',cases:'القضايا والجلسات',clients:'العملاء',announcements:'الإعلانات',accounts:'المصروفات',approvals:'الاعتمادات'};
  const META={
    overdueTasks:['مهام متأخرة عن موعدها',3,'tasks','راجع كل مهمة متأخرة وحدد موعداً جديداً أو أنهها.'],
    dueTodayTasks:['مهام مستحقة اليوم',2,'tasks','ابدأ بمهام اليوم قبل نهاية اليوم.'],
    tasksNoAssignee:['مهام مفتوحة بدون مسؤول',2,'tasks','حدد مسؤولاً لكل مهمة حتى لا تضيع.'],
    tasksNoDate:['مهام مفتوحة بدون تاريخ استحقاق',1,'tasks','حدد تاريخ استحقاق لكل مهمة.'],
    pendingDecisionSessions:['جلسات مضت ولم يُسجل قرارها',3,'cases','سجل قرار كل جلسة منتهية ثم تاريخ الجلسة القادمة.'],
    staleCases:['قضايا جارية آخر جلسة لها قبل أكثر من 60 يوماً',2,'cases','راجع القضايا الساكنة وحدد موقفها.'],
    casesNoNumber:['قضايا بدون رقم دعوى',2,'cases','أكمل رقم الدعوى لكل قضية.'],
    casesNoCourt:['قضايا بدون محكمة',1,'cases','أكمل المحكمة لكل قضية.'],
    casesNoDate:['قضايا جارية بدون تاريخ جلسة',2,'cases','حدد تاريخ الجلسة القادمة لكل قضية جارية.'],
    clientsNoPhone:['موكلون بدون رقم تليفون',2,'clients','أضف رقم تليفون لكل موكل.'],
    clientsNoPoa:['موكلون بدون رقم توكيل',1,'clients','أكمل رقم التوكيل.'],
    clientsNoFees:['موكلون بدون أتعاب مسجلة',2,'clients','سجل الأتعاب المتفق عليها.'],
    undeliveredAds:['إعلانات لم تُسلّم',2,'announcements','تابع تسليم الإعلانات المسجلة.'],
    pendingExpenses:['مصروفات موظفين تنتظر الاعتماد',2,'accounts','اعتمد أو ارفض المصروفات المعلقة.'],
    pendingApprovals:['طلبات تنتظر الاعتماد',2,'approvals','راجع طلبات الاعتماد المعلقة.']
  };
  const ST='white-space:pre-wrap;background:#f6f8fb;border:1px solid #dbe3ee;border-radius:8px;padding:10px;font-family:inherit;font-size:13px;line-height:1.7';
  const BT='border:1px solid #dbe3ee;background:#fff;border-radius:8px;padding:6px 10px;font-family:inherit;cursor:pointer';
  function compute(){try{return (window.__mkAuditCompute&&window.__mkAuditCompute())||{}}catch(e){return {}}}
  function findings(){const c=compute();return Object.keys(META).map(k=>({k,label:META[k][0],sev:META[k][1],page:META[k][2],action:META[k][3],n:Number(c[k]||0)})).filter(x=>x.n>0).sort((a,b)=>b.sev-a.sev||b.n-a.n)}
  function jump(p){try{if(!PAGES[p])return;if(typeof isAdmin==='function'&&!isAdmin())return;page=p;if(typeof render==='function')render();const ov=document.getElementById('mkAudit');if(ov)ov.remove();const ch=document.getElementById('mkAiChat');if(ch)ch.remove()}catch(e){}}
  function counts(){const c=compute(),o={};Object.keys(META).forEach(k=>o[k]=Number(c[k]||0));return o}

  function html(f){
    const first=f[0];
    const head=first?`<div style="background:#fff7e6;border:1px solid #f0d9a8;border-radius:10px;padding:12px;margin:0 0 12px"><b>ابدأ بـ: ${E(first.label)} (${first.n})</b><div style="margin-top:6px">${E(first.action)}</div><button type="button" data-go="${E(first.page)}" style="${BT};margin-top:8px">افتح ${E(PAGES[first.page])}</button></div>`
      :'<div style="background:#eafaf0;border:1px solid #bfe6cd;border-radius:10px;padding:12px;margin:0 0 12px"><b>لا توجد ملاحظات الآن.</b> كل الأرقام المفحوصة سليمة.</div>';
    const rows=f.map(x=>`<tr><td>${E(x.label)}</td><td style="text-align:center">${x.n}</td><td>${E(x.action)}</td><td style="text-align:center"><button type="button" data-go="${E(x.page)}" style="${BT}">افتح</button></td></tr>`).join('');
    return `<div class="pagehead" style="display:flex;gap:10px;align-items:center"><h2 style="margin:0;flex:1">🔍 الفحص الشامل</h2><button type="button" data-close style="border:1px solid #dbe3ee;background:#fff;border-radius:8px;padding:8px 14px;font-family:inherit;cursor:pointer">إغلاق</button></div>
      <div class="mk-ai-note" style="margin:10px 0;color:#4a5568">الفحص يتم داخل التطبيق من بياناتك، ولا يُرسل منه شيء. ما يُرسل للذكاء الاصطناعي أرقام إجمالية فقط، وبعد ما تشوفها.</div>
      ${head}
      ${f.length?`<table style="width:100%;background:#fff;border-collapse:collapse"><thead><tr><th>الملاحظة</th><th>العدد</th><th>الإجراء المقترح</th><th>الانتقال</th></tr></thead><tbody>${rows}</tbody></table>`:''}
      <div data-ai style="margin-top:14px;background:#fff;border:1px solid #dbe3ee;border-radius:10px;padding:12px"></div>`;
  }

  function aiPart(ov,f){
    const slot=ov.querySelector('[data-ai]');if(!slot)return;
    const payload={action:'audit',data:counts()};
    slot.innerHTML=`<h3 style="margin:0 0 8px">تحليل وترتيب أولويات</h3><div style="color:#4a5568;font-size:13px;margin-bottom:8px">الأرقام التي ستُرسل (بدون أسماء أو أرقام قضايا أو أتعاب):</div><pre style="${ST}">${E(JSON.stringify(payload))}</pre><button type="button" data-send style="${BT}">إرسال وتحليل</button><div data-out style="margin-top:10px"></div>`;
    slot.querySelector('[data-send]').onclick=async e=>{
      const A=window.__mkAi;if(!A)return;
      const out=slot.querySelector('[data-out]');e.target.disabled=true;out.textContent='جارٍ التحليل...';
      try{
        const d=await A.call(payload);const j=A.parse(d.result);const X=A.E;
        const acts=(j&&Array.isArray(j.actions)?j.actions:[]).filter(a=>a&&PAGES[a.page]).slice(0,4);
        out.innerHTML=j?`<div class="mk-ai-tag">تحليل آلي، راجعه قبل الاعتماد عليه</div><p><b>${X(j.headline||'')}</b></p>`+(j.priorities&&j.priorities.length?'<h4>الأولويات</h4><ol>'+j.priorities.map(x=>`<li><b>${X(x.title||'')}</b>${x.why?' - '+X(x.why):''}${x.action?`<br><small>الإجراء: ${X(x.action)}</small>`:''}</li>`).join('')+'</ol>':'')+(acts.length?'<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">'+acts.map(a=>`<button type="button" data-go="${X(a.page)}" style="${BT}">${X(a.label||PAGES[a.page])}</button>`).join('')+'</div>':'')+(j.quick_wins&&j.quick_wins.length?'<h4>إصلاحات سريعة</h4><ul>'+j.quick_wins.map(x=>`<li>${X(x)}</li>`).join('')+'</ul>':''):X(A.MSG.failed);
        await A.status(true);
      }catch(x){const k=String(x&&x.message);out.textContent=A.MSG[k]||(k==='bad_action'?'التحديث على السيرفر لسه ما اتركبش.':A.MSG.failed)}
      e.target.disabled=false;
    };
  }

  function open(){
    if(typeof isAdmin!=='function'||!isAdmin())return;
    let ov=document.getElementById('mkAudit');if(ov)ov.remove();
    const f=findings();
    ov=document.createElement('div');ov.id='mkAudit';ov.dir='rtl';ov.style.cssText='position:fixed;inset:0;z-index:9000;background:#f5f6f8;overflow:auto;padding:18px';
    ov.innerHTML=html(f);document.body.appendChild(ov);
    ov.addEventListener('click',e=>{
      if(e.target.matches('[data-close]')){ov.remove();return}
      const b=e.target.closest('[data-go]');if(b){jump(b.getAttribute('data-go'))}
    });
    aiPart(ov,f);
  }

  const CHAT=[];
  function chatHtml(){
    const msgs=CHAT.map(m=>m.role==='me'
      ?`<div style="align-self:flex-end;background:#e8f0fe;border-radius:12px;padding:8px 12px;max-width:80%">${E(m.text)}</div>`
      :`<div style="align-self:flex-start;background:#fff;border:1px solid #dbe3ee;border-radius:12px;padding:8px 12px;max-width:85%"><div style="white-space:pre-wrap">${E(m.text)}</div>${(m.actions&&m.actions.length)?'<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">'+m.actions.map(a=>`<button type="button" data-go="${E(a.page)}" style="${BT}">${E(a.label||PAGES[a.page])}</button>`).join('')+'</div>':''}</div>`).join('');
    return `<div style="display:flex;align-items:center;gap:10px;margin-bottom:8px"><b style="flex:1">💬 اسأل الذكاء</b><button type="button" data-close style="${BT}">إغلاق</button></div>
      <div style="color:#4a5568;font-size:13px;margin-bottom:8px">يرد من إجماليات البرنامج فقط (أرقام بدون أسماء أو أتعاب). سؤالك والأرقام هي ما يُرسل.</div>
      <div data-msgs style="display:flex;flex-direction:column;gap:8px;min-height:120px;max-height:52vh;overflow:auto;background:#f5f6f8;border-radius:10px;padding:10px">${msgs||'<div style="color:#8a94a6">اكتب سؤالك: مثلاً «أبدأ بإيه النهارده؟» أو «إيه أكتر حاجة مضيّعاني؟»</div>'}</div>
      <div style="display:flex;gap:8px;margin-top:10px"><input data-q placeholder="اكتب سؤالك..." style="flex:1;border:1px solid #dbe3ee;border-radius:8px;padding:10px;font-family:inherit"><button type="button" data-send style="${BT}">إرسال</button></div>
      <div data-err style="color:#b42318;font-size:13px;margin-top:6px"></div>`;
  }
  function openChat(){
    if(typeof isAdmin!=='function'||!isAdmin())return;
    let ov=document.getElementById('mkAiChat');if(ov)ov.remove();
    ov=document.createElement('div');ov.id='mkAiChat';ov.dir='rtl';ov.style.cssText='position:fixed;inset:0;z-index:9100;background:rgba(15,23,42,.35);display:flex;align-items:flex-end;justify-content:flex-start;padding:16px';
    const panel=document.createElement('div');panel.style.cssText='background:#fff;border-radius:14px;padding:14px;width:min(520px,96vw);box-shadow:0 12px 40px rgba(0,0,0,.25)';
    panel.innerHTML=`<div data-body>${chatHtml()}</div>`;ov.appendChild(panel);document.body.appendChild(ov);
    const send=async()=>{
      const inp=panel.querySelector('[data-q]');const q=String(inp&&inp.value||'').trim();const err=panel.querySelector('[data-err]');if(err)err.textContent='';
      if(!q)return;if(q.length>500){if(err)err.textContent='السؤال طويل جداً (500 حرف كحد أقصى).';return}
      const A=window.__mkAi;if(!A)return;
      CHAT.push({role:'me',text:q});inp.value='';panel.querySelector('[data-body]').innerHTML=chatHtml();
      const payload={action:'chat',data:{q:q,...counts()}};
      try{
        const d=await A.call(payload);const j=A.parse(d.result);
        if(!j||!j.answer){CHAT.push({role:'ai',text:A.MSG.failed});}
        else{const acts=(Array.isArray(j.actions)?j.actions:[]).filter(a=>a&&PAGES[a.page]).slice(0,3).map(a=>({page:a.page,label:a.label||PAGES[a.page]}));CHAT.push({role:'ai',text:String(j.answer),actions:acts})}
        await A.status(true);
      }catch(x){const k=String(x&&x.message);CHAT.push({role:'ai',text:A.MSG[k]||(k==='bad_action'?'التحديث على السيرفر لسه ما اتركبش.':A.MSG.failed)})}
      panel.querySelector('[data-body]').innerHTML=chatHtml();
      const box=panel.querySelector('[data-msgs]');if(box)box.scrollTop=box.scrollHeight;
    };
    ov.addEventListener('click',e=>{
      if(e.target.matches('[data-close]')||e.target===ov){ov.remove();return}
      const b=e.target.closest('[data-go]');if(b){jump(b.getAttribute('data-go'));return}
      if(e.target.closest('[data-send]'))send();
    });
    ov.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('[data-q]')){e.preventDefault();send()}});
  }

  window.mkAuditOpen=open;window.mkAiChatOpen=openChat;
  window.__mkAiGuideFindings=findings;
  function bind(){
    try{
      const n=document.getElementById('nav');if(!n||typeof currentUser==='undefined'||!currentUser)return;
      if(typeof isAdmin!=='function'||!isAdmin()){return}
      let b=n.querySelector('[data-mk="audit"]');
      if(!b){b=document.createElement('button');b.dataset.mk='audit';b.type='button';b.textContent='🔍 فحص شامل';n.appendChild(b)}
      b.onclick=ev=>{ev.stopPropagation();open()};
      let c=n.querySelector('[data-mk="aichat"]');
      if(!c){c=document.createElement('button');c.dataset.mk='aichat';c.type='button';c.textContent='💬 اسأل الذكاء';n.appendChild(c)}
      c.onclick=ev=>{ev.stopPropagation();openChat()};
    }catch(e){}
  }
  window.__mkAfterRenderExtras=window.__mkAfterRenderExtras||[];
  window.__mkAfterRenderExtras.push(function(){try{bind()}catch(e){}});
})();
// v10.13 finance doors: one money home (حسابات المكتب) with clear doors, and income has a single entry point.
;(function(){
  if(window.__mkFinDoors)return;window.__mkFinDoors=true;
  const isAdm=()=>{try{return typeof isAdmin==='function'&&isAdmin()}catch(e){return false}};
  const canManage=()=>{try{return typeof canManageOffice==='function'&&canManageOffice()}catch(e){return false}};
  const isEmp=()=>{try{return typeof isEmployee==='function'&&isEmployee()}catch(e){return false}};
  const BT='border:1px solid #dbe3ee;background:#fff;border-radius:8px;padding:7px 12px;font-family:inherit;cursor:pointer';
  function forceHidden(el){
    try{
      if(!el)return;
      if(el.style.getPropertyValue('display')!=='none'||el.style.getPropertyPriority('display')!=='important')el.style.setProperty('display','none','important');
    }catch(e){}
  }
  function hideOne(sel){
    try{ forceHidden(document.querySelector('#nav '+sel)); }catch(e){}
  }
  function hideNav(){ hideOne('[data-page="income"]'); hideOne('[data-page="clientfees"]'); if(!canManage()) hideOne('[data-page="officeAccounts"]'); if(!isAdm()&&!isEmp()) hideOne('[data-page="payroll"]'); }
  function watchNav(){
    try{
      const nav=document.getElementById('nav'); if(!nav||nav.__mkFinWatch)return; nav.__mkFinWatch=true;
      var queued=false;
      new MutationObserver(function(){if(queued)return;queued=true;var run=function(){queued=false;hideNav();};try{requestAnimationFrame(run);}catch(e){setTimeout(run,16);}}).observe(nav,{childList:true,subtree:true,attributes:true,attributeFilter:['style','class']});
    }catch(e){}
  }
  function decorate(){
    try{
      if(typeof page==='undefined'||page!=='officeAccounts')return;
      const head=document.querySelector('#app .pagehead'); if(!head)return;
      const actions=head.querySelector('.actions'); if(!actions)return;
      if(!actions.querySelector('[data-mk-doors]')){
        const row=document.createElement('div'); row.setAttribute('data-mk-doors','1');
        row.style.cssText='display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px';
        const mk=(label,pg,show)=>{ if(!show)return; const b=document.createElement('button'); b.type='button'; b.className='btn light'; b.style.cssText=BT; b.textContent=label;
          b.onclick=ev=>{ev.stopPropagation();try{page=pg;render()}catch(e){}}; row.appendChild(b); };
        mk('📥 دفتر الوارد','income',isAdm());
        mk('🧾 مصروفات الشغل','accounts',true);
        mk('💰 رواتب وبونص','payroll',isAdm());
        actions.insertBefore(row,actions.firstChild);
      }
      const mv=[...actions.querySelectorAll('button')].find(b=>/تسجيل حركة مالية/.test(b.textContent));
      if(mv){
        if(isAdm()&&!actions.querySelector('[data-mk-income]')){
          const ib=document.createElement('button'); ib.type='button'; ib.className='btn goldbtn'; ib.setAttribute('data-mk-income','1'); ib.textContent='+ تسجيل وارد';
          ib.onclick=ev=>{ev.stopPropagation();try{openForm('income')}catch(e){}};
          actions.insertBefore(ib,mv);
        }
        mv.textContent='+ تسجيل منصرف';
        mv.onclick=ev=>{ev.stopPropagation();try{openForm('transaction')}catch(e){}};
      }
    }catch(e){}
  }
  // The money-movement form records spending only; income goes through the income form (duplicate guard + void log).
  try{
    const orig=window.openForm;
    if(typeof orig==='function'&&!orig.__mkFinWrapped){
      const wrapped=function(t){
        const r=orig.apply(this,arguments);
        try{
          if(t==='transaction'){
            const sel=document.querySelector('#formFields select[name="kind"]');
            if(sel){ const opt=[...sel.options].find(o=>String(o.value||o.textContent).trim()==='وارد'); if(opt)opt.remove(); sel.value='منصرف'; }
          }
        }catch(e){}
        return r;
      };
      wrapped.__mkFinWrapped=true; window.openForm=wrapped;
    }
  }catch(e){}
  function run(){try{watchNav();hideNav();decorate()}catch(e){}}
  window.__mkFinHideNav=hideNav;
  window.__mkAfterRenderExtras=window.__mkAfterRenderExtras||[];
  window.__mkAfterRenderExtras.push(run);
  setTimeout(run,600); setTimeout(run,2000);
})();
// v10.13 nav hubs: merge sections into tabbed pages, and fix the header role label, the header
// avatar and the office-manager finance tiles. UI only: no data model, no RLS, no version change.
;(function(){
  if(window.__mkNavHubs)return;window.__mkNavHubs=true;
  const isAdm=()=>{try{return typeof isAdmin==='function'&&isAdmin()}catch(e){return false}};
  const canManage=()=>{try{return typeof canManageOffice==='function'&&canManageOffice()}catch(e){return false}};
  const BTN='border:1px solid #dbe3ee;background:#fff;color:#243447;border-radius:8px;padding:7px 12px;font-family:inherit;cursor:pointer';
  const BTNA='border:1px solid #c6a15b;background:#c6a15b;color:#14283f;border-radius:8px;padding:7px 12px;font-family:inherit;font-weight:bold;cursor:pointer';
  // clientfees is retired in v10 (the app redirects it to clients), so the fees screen is the
  // admin-only overview page. Legal calculator stays on its own for staff, who have no reports page.
  const canEnum=()=>{try{return typeof canViewEnumerations==='function'&&canViewEnumerations()}catch(e){return false}};
  const HUBS=[
    {id:'clientsHub',label:'العملاء والتوكيلات',show:()=>true,
     tabs:()=>{const t=[['clients','العملاء'],['poa','التوكيلات']];if(canManage()){t.push(['crm','العملاء المحتملون']);t.push(['crmBoard','لوحة المراحل']);}return t;}},
    {id:'annHub',label:'المهام والإعلانات',show:()=>true,
     tabs:()=>{const t=[['tasks','المهام الإدارية'],['announcements','الإعلانات']];if(canEnum())t.push(['enumerations','أرقام الحصر']);return t;}},
    {id:'teamHub',label:'الفريق',show:()=>true,
     tabs:()=>{const t=[['employees','شركاء النجاح'],['achievements','الإنجازات']];if(isAdm())t.push(['staffAdmin','الحسابات والصلاحيات']);return t;}},
    {id:'logHub',label:'السجل والأرشيف',show:()=>true,
     tabs:()=>[['archive','الأرشيف'],['auditTrail','سجل النشاطات']]},
    {id:'reportsHub',label:'التقارير والإحصائيات',show:()=>canManage(),
     tabs:()=>[['reports','التقارير'],['legalCalculator','حاسبة الرسوم والفوائد']]}
  ];
  const BASE_REPLACED=['clients','crm','crmBoard','tasks','announcements','enumerations','employees','achievements','staffAdmin','archive','auditTrail','reports'];
  function replaced(){return canManage()?BASE_REPLACED.concat(['legalCalculator']):BASE_REPLACED.slice();}
  function hubFor(pg){
    for(const h of HUBS){ if(!h.show())continue; if(h.tabs().some(function(t){return t[0]===pg}))return h; }
    return null;
  }
  function forceHidden(el){
    try{
      if(!el)return;
      if(el.style.getPropertyValue('display')!=='none'||el.style.getPropertyPriority('display')!=='important')el.style.setProperty('display','none','important');
    }catch(e){}
  }
  function hideOne(sel){
    try{ forceHidden(document.querySelector('#nav '+sel)); }catch(e){}
  }
  // Bug A: the stylesheet forces .nav button{display:flex!important}, which beats a plain inline
  // display:none, so items the app means to hide stay visible. Force every such item back to hidden.
  function fixHidden(){
    try{
      const nav=document.getElementById('nav');if(!nav)return;
      nav.querySelectorAll('button').forEach(function(b){
        if(b.style.getPropertyValue('display')==='none'&&b.style.getPropertyPriority('display')!=='important')b.style.setProperty('display','none','important');
      });
    }catch(e){}
  }
  function hideNav(){
    replaced().forEach(function(p){hideOne('[data-page="'+p+'"]')});
    HUBS.forEach(function(h){if(!h.show())hideOne('[data-page="'+h.id+'"]')});
    fixHidden();
  }
  function buildNav(){
    try{
      const nav=document.getElementById('nav');if(!nav)return;
      HUBS.forEach(function(h){
        let b=nav.querySelector('[data-page="'+h.id+'"]');
        if(!b){
          b=document.createElement('button');b.type='button';b.dataset.page=h.id;b.textContent=h.label;
          const tabs=h.tabs().map(function(t){return t[0]});
          let anchor=null;
          for(const p of replaced()){ if(tabs.indexOf(p)<0)continue; const el=nav.querySelector('[data-page="'+p+'"]'); if(el){anchor=el;break;} }
          if(anchor&&anchor.parentNode===nav)nav.insertBefore(b,anchor);else nav.appendChild(b);
        }
        b.style.display=h.show()?'':'none';
        b.onclick=function(ev){
          ev.preventDefault();ev.stopPropagation();
          if(!h.show()){try{alert('هذا القسم غير متاح لهذا الحساب.')}catch(e){}return;}
          openPage(h.tabs()[0][0]);
        };
      });
    }catch(e){}
  }
  // Some screens (CRM prospects, pipeline board) are painted by their own module through a click
  // handler on their original nav button, not by render(). A hub tab presses that button when it
  // still exists, and only falls back to page+render for screens render() knows about.
  function openPage(pg){
    try{
      const nav=document.getElementById('nav');
      const b=nav&&nav.querySelector('[data-page="'+pg+'"]');
      if(b){b.click();return true}
    }catch(e){}
    try{page=pg;render();return true}catch(e){return false}
  }
  function tabStrip(){
    try{
      const cur=(typeof page!=='undefined')?page:'';
      const h=hubFor(cur);if(!h)return;
      if(h.tabs().length<2)return;
      const app=document.getElementById('app');if(!app)return;
      if(app.querySelector('[data-mk-hubtabs]'))return;
      const row=document.createElement('div');row.setAttribute('data-mk-hubtabs','1');
      row.style.cssText='display:flex;gap:8px;flex-wrap:wrap;margin:0 0 14px';
      h.tabs().forEach(function(t){
        const b=document.createElement('button');b.type='button';
        b.style.cssText=(t[0]===cur?BTNA:BTN);b.textContent=t[1];
        b.onclick=function(ev){ev.stopPropagation();openPage(t[0])};
        row.appendChild(b);
      });
      app.insertBefore(row,app.firstChild);
    }catch(e){}
  }
  function markActive(){
    try{
      const nav=document.getElementById('nav');if(!nav)return;
      const cur=(typeof page!=='undefined')?page:'';
      const cur2=hubFor(cur);
      HUBS.forEach(function(h){
        const b=nav.querySelector('[data-page="'+h.id+'"]');if(!b)return;
        b.classList.toggle('active',!!cur2&&cur2.id===h.id);
      });
    }catch(e){}
  }
  function ensureCss(){
    try{
      if(document.getElementById('mk-hubs-css'))return;
      const st=document.createElement('style');st.id='mk-hubs-css';
      st.textContent='.mk-staff .top-user .avatar img{display:none!important}'
        +'.mk-staff .top-user .avatar{display:flex!important;align-items:center!important;justify-content:center!important;background:#c6a15b!important;color:#14283f!important;font-weight:bold!important;font-size:17px!important;overflow:hidden}'
        +'.mk-staff .top-user .avatar::after{content:var(--mk-ini,"•")}';
      document.head.appendChild(st);
    }catch(e){}
  }
  // Bug B: the header label is hardcoded to "المدير الرئيسي" and the avatar is the owner's photo,
  // so every employee saw the boss's title and picture. Show the real role and their initial.
  function fixHeader(){
    try{
      if(typeof currentUser==='undefined'||!currentUser)return;
      const role=currentUser.role;
      const root=document.documentElement;
      const staff=role!=='admin';
      if(staff){root.classList.add('mk-staff');const ini=String(currentUser.name||'').trim().slice(0,1)||'•';root.style.setProperty('--mk-ini','"'+ini+'"');}
      else root.classList.remove('mk-staff');
      const nm=document.getElementById('topUserName');if(!nm)return;
      const box=nm.parentElement;if(!box)return;
      const want=role==='admin'?'المدير الرئيسي':role==='office_manager'?'مديرة المكتب':'موظف';
      const sm=box.querySelector('small');
      if(sm&&sm.textContent!==want)sm.textContent=want;
    }catch(e){}
  }
  // Bug C: income tiles are always zero for anyone but the admin, because income is not loaded for
  // them. Hide the two income tiles on the accounts page so a manager never reads it as "no income".
  function fixFinanceTiles(){
    try{
      if(typeof page==='undefined'||page!=='officeAccounts')return;
      if(isAdm())return;
      const app=document.getElementById('app');if(!app)return;
      app.querySelectorAll('.card,.panel,.stat').forEach(function(el){
        const t=el.textContent||'';
        if(t.indexOf('إجمالي الوارد')>=0||t.indexOf('رصيد المكتب')>=0)el.style.setProperty('display','none','important');
      });
      app.querySelectorAll('button').forEach(function(b){
        if((b.textContent||'').trim()==='الوارد')b.style.setProperty('display','none','important');
      });
    }catch(e){}
  }
  // Pages that rebuild #app themselves (lists) drop the strip, so watch the container.
  function watchApp(){
    try{
      const app=document.getElementById('app');if(!app||app.__mkHubWatch)return;app.__mkHubWatch=true;
      new MutationObserver(function(){try{if(!app.querySelector('[data-mk-hubtabs]'))tabStrip();if(!app.querySelector('[data-mk-courts]'))courtStrip();}catch(e){}}).observe(app,{childList:true});
    }catch(e){}
  }
  function watchHeader(){
    try{
      const h=document.querySelector('header.top')||document.querySelector('.top-user');if(!h||h.__mkHubHdr)return;h.__mkHubHdr=true;
      new MutationObserver(function(){try{fixHeader()}catch(e){}}).observe(h,{childList:true,subtree:true});
    }catch(e){}
  }
  // Payroll: no second "الرواتب والبونص" item in the sidebar. Admin and office manager reach the
  // page from the الحسابات door only; employees keep the item, that is where they ask for a bonus.
  function hidePayrollNav(){
    try{
      const role=(typeof currentUser!=='undefined'&&currentUser)?currentUser.role:'';
      if(role==='employee')return;
      hideOne('[data-page="payroll"]');
    }catch(e){}
  }
  function wrapPayrollNav(){
    try{
      if(typeof window.addPayrollNav!=='function'||window.addPayrollNav.__mkWrapped)return;
      const prev=window.addPayrollNav;
      const w=function(){prev.apply(this,arguments);hidePayrollNav()};
      w.__mkWrapped=true;window.addPayrollNav=w;
    }catch(e){}
  }
  function watchNav(){
    try{
      const nav=document.getElementById('nav');if(!nav||nav.__mkPayWatch)return;nav.__mkPayWatch=true;
      new MutationObserver(function(){try{hidePayrollNav()}catch(e){}}).observe(nav,{childList:true});
    }catch(e){}
  }
  // The dashboard quick tile is labelled "الرواتب والبونص" but opens the staff page, which is a tab
  // inside الفريق now. Rename it so one label does not point at two screens.
  function fixQuickTile(){
    try{
      if(typeof page==='undefined'||page!=='dashboard')return;
      document.querySelectorAll('#app .quick-tile').forEach(function(b){
        if((b.textContent||'').indexOf('الرواتب والبونص')>=0){const t=b.querySelector('b');if(t)t.textContent='شركاء النجاح';}
      });
    }catch(e){}
  }
  // Hany asked for each court to have its own two buttons: إعلانات and أرقام حصر. Both screens already
  // keep a court field, so this strip only groups what is already loaded and switches the tab with the
  // court typed into that screen's own search box. No new data, no new writes.
  function courtKey(c){return String(c||'').trim()||'محكمة غير محددة'}
  function pickCourt(court,target){
    try{
      const term=(court==='محكمة غير محددة')?'':court;
      if(target==='enumerations'){window.enumerationCourt=term;window.enumerationSearch='';page='enumerations'}
      else{window.announcementSearch=term;page='announcements'}
      render();
    }catch(e){}
  }
  function courtStrip(){
    try{
      const cur=(typeof page!=='undefined')?page:'';
      if(cur!=='announcements'&&cur!=='enumerations')return;
      const app=document.getElementById('app');if(!app)return;
      if(app.querySelector('[data-mk-courts]'))return;
      const ann=(typeof db!=='undefined'&&db&&db.announcements)?db.announcements.filter(function(a){return a&&!a.archived&&!a.delivered}):[];
      const enu=(typeof db!=='undefined'&&db&&db.enumerations)?db.enumerations:[];
      const map={};
      ann.forEach(function(a){const k=courtKey(a.court);(map[k]=map[k]||{a:0,e:0}).a++});
      enu.forEach(function(x){const k=courtKey(x.court);(map[k]=map[k]||{a:0,e:0}).e++});
      const courts=Object.keys(map).sort(function(x,y){return x.localeCompare(y,'ar')});
      if(!courts.length)return;
      const wrap=document.createElement('div');wrap.setAttribute('data-mk-courts','1');
      wrap.style.cssText='margin:0 0 14px;padding:10px 12px;border:1px solid #e6ecf5;border-radius:10px;background:#fbfcfe';
      const head=document.createElement('div');head.style.cssText='font-size:13px;color:#5b6b7f;margin-bottom:8px';
      head.textContent='لكل محكمة زرّان: الإعلانات وأرقام الحصر';wrap.appendChild(head);
      courts.forEach(function(k){
        const line=document.createElement('div');line.style.cssText='display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:4px 0;border-top:1px solid #eef2f7';
        const nm=document.createElement('b');nm.style.cssText='min-width:190px;font-size:13px;color:#243447';nm.textContent=k;line.appendChild(nm);
        const mkBtn=function(label,count,target){
          const b=document.createElement('button');b.type='button';
          b.style.cssText=(target===cur?BTNA:BTN)+';font-size:12px;padding:5px 10px';
          b.textContent=label+' ('+count+')';
          b.onclick=function(ev){ev.stopPropagation();pickCourt(k,target)};
          return b;
        };
        if(map[k].a)line.appendChild(mkBtn('الإعلانات',map[k].a,'announcements'));
        if(canEnum()&&map[k].e)line.appendChild(mkBtn('أرقام حصر',map[k].e,'enumerations'));
        wrap.appendChild(line);
      });
      const tabs=app.querySelector('[data-mk-hubtabs]');
      if(tabs&&tabs.parentNode===app)tabs.insertAdjacentElement('afterend',wrap);
      else app.insertBefore(wrap,app.firstChild);
    }catch(e){}
  }
  function run(){
    try{ensureCss();buildNav();hideNav();hidePayrollNav();wrapPayrollNav();watchNav();tabStrip();courtStrip();markActive();fixHeader();fixFinanceTiles();fixQuickTile();watchApp();watchHeader()}catch(e){}
  }
  window.__mkNavHubsRun=run;
  window.__mkAfterRenderExtras=window.__mkAfterRenderExtras||[];
  window.__mkAfterRenderExtras.push(run);
  setTimeout(run,700);setTimeout(run,2200);
})();
