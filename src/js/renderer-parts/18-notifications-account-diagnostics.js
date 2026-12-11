/* MAKTABY PRO 10 — floating animated notification center */
(function(){
 if(window.__maktabyFloatingNotif10)return;window.__maktabyFloatingNotif10=true;
 const escN=v=>typeof esc==='function'?esc(String(v??'')):String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const todayN=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
 const addN=n=>{const d=new Date();d.setDate(d.getDate()+n);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
 function collect(){
  if(typeof db==='undefined'||!db)return [];
  const t=todayN(),out=[];
  (db.cases||[]).forEach(c=>{if(!c.archived&&c.date&&c.date>=t&&c.date<=addN(3))out.push({kind:'جلسة قريبة',date:c.date,who:c.client,detail:[c.number&&'قضية '+c.number,c.court].filter(Boolean).join(' — '),level:c.date===t?'urgent':'soon',target:'cases',icon:'⚖'});});
  let taskList=[];try{taskList=typeof tasks==='function'?tasks():(db.tasks||[])}catch(_){taskList=db.tasks||[]}
  (taskList||[]).forEach(x=>{if(x.status!=='تم التنفيذ'&&x.date&&x.date<t)out.push({kind:'مهمة متأخرة',date:x.date,who:x.client,detail:[x.task,x.assignee&&'المسؤول: '+x.assignee].filter(Boolean).join(' — '),level:'urgent',target:'tasks',icon:'📌'});});
  (db.announcements||[]).forEach(a=>{const d=a.deliveryDate||a.session;if(!a.archived&&!a.delivered&&a.status!=='تم الاستلام'&&d&&d<t)out.push({kind:'إعلان متأخر عن المتابعة',date:d,who:a.client,detail:[a.number&&'إعلان '+a.number,a.court].filter(Boolean).join(' — '),level:'urgent',target:'announcements',icon:'📣'});});
  (db.approvalRequests||[]).filter(x=>x.status==='pending').forEach(x=>out.push({kind:'طلب اعتماد معلق',date:x.created_at||x.createdAt||'',who:x.employee_name||x.employeeName||x.requested_by||'',detail:x.description||x.reason||x.type||'طلب يحتاج إلى مراجعة',level:'pending',target:'approvals',icon:'📝'}));
  (db.appealCalculations||[]).forEach(x=>{if(!x.filed&&!x.filedDate&&x.dueDate&&x.dueDate>=t&&x.dueDate<=addN(7))out.push({kind:'ميعاد طعن يقترب',date:x.dueDate,who:x.client,detail:'قضية '+(x.caseNumber||'—')+' · '+(x.appealType||'ميعاد طعن'),level:'urgent',target:'cases',icon:'⏳'});});
  return out.sort((a,b)=>(a.date||'').localeCompare(b.date||''));
 }
 function close(){const panel=document.getElementById('mkFloatingNotifPanel'),btn=document.getElementById('mkFloatingNotifBtn');panel?.classList.remove('open');btn?.setAttribute('aria-expanded','false');}
 function mount(){
  if(document.getElementById('mkFloatingNotifBtn'))return;
  const topBell=document.querySelector('.reference-topbar .notification-btn');if(topBell){topBell.setAttribute('aria-hidden','true');topBell.tabIndex=-1;}
  const btn=document.createElement('button');btn.type='button';btn.id='mkFloatingNotifBtn';btn.className='mk-floating-notif-btn';btn.setAttribute('aria-label','فتح مركز التنبيهات');btn.setAttribute('aria-controls','mkFloatingNotifPanel');btn.setAttribute('aria-expanded','false');btn.innerHTML='<span class="mk-floating-bell" aria-hidden="true">🔔</span><span class="mk-floating-label">التنبيهات</span><span id="mkFloatingNotifCount" class="mk-floating-count" style="display:none">0</span>';
  const panel=document.createElement('section');panel.id='mkFloatingNotifPanel';panel.className='mk-floating-notif-panel';panel.setAttribute('aria-label','مركز التنبيهات');panel.setAttribute('aria-hidden','true');panel.innerHTML='<header><div><strong>مركز التنبيهات</strong><small>المواعيد والمهام والطلبات التي تحتاج متابعة</small></div><button type="button" class="mk-floating-close" aria-label="إغلاق مركز التنبيهات">×</button></header><div id="mkFloatingNotifList" class="mk-floating-notif-list" aria-live="polite"></div>';
  document.body.append(btn,panel);
  btn.addEventListener('click',()=>{const open=!panel.classList.contains('open');panel.classList.toggle('open',open);panel.setAttribute('aria-hidden',String(!open));btn.setAttribute('aria-expanded',String(open));if(open){try{localStorage.setItem('mk_notif_seen_v1',JSON.stringify(collect().map(x=>[x.kind,x.who,x.date,x.detail].join('|')).slice(-500)));}catch(_){}refresh();}});
  panel.querySelector('.mk-floating-close').addEventListener('click',close);
  panel.addEventListener('click',e=>{const item=e.target.closest('[data-mk-target]');if(!item)return;const target=item.getAttribute('data-mk-target');if(target==='approvals'&&typeof canReview==='function'&&!canReview()){alert('طلبات الاعتماد متاحة للمخولين بالمراجعة فقط.');return;}if(typeof page!=='undefined')page=target;close();if(typeof render==='function')render();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')close();});
  document.addEventListener('click',e=>{if(panel.classList.contains('open')&&!panel.contains(e.target)&&!btn.contains(e.target))close();});
  refresh();
 }
 function refresh(){
  const list=collect(),count=document.getElementById('mkFloatingNotifCount'),body=document.getElementById('mkFloatingNotifList');if(!body)return;
  if(count){let __s=new Set();try{__s=new Set(JSON.parse(localStorage.getItem('mk_notif_seen_v1')||'[]'));}catch(_){}const __un=list.filter(x=>!__s.has([x.kind,x.who,x.date,x.detail].join('|'))).length;count.textContent=String(__un);count.style.display=__un?'inline-flex':'none';}
  body.innerHTML=list.length?list.map(x=>`<button type="button" class="mk-floating-notif-item ${x.level==='urgent'?'urgent':x.level==='pending'?'pending':''}" data-mk-target="${escN(x.target)}"><i>${x.icon}</i><span><b>${escN(x.kind)}</b><small>${escN(x.who||'بدون اسم')} · ${escN(x.date||'حديث')}</small><em>${escN(x.detail|| (x.level==='urgent'?'يتطلب متابعة عاجلة':x.level==='pending'?'بانتظار الاعتماد':'موعد قريب'))}</em></span><span class="mk-floating-arrow">‹</span></button>`).join(''):'<div class="mk-floating-empty">لا توجد تنبيهات حالية.<br>ستظهر هنا الجلسات والمهام والإعلانات والاعتمادات التي تحتاج متابعة.</div>';
 }
 function start(){mount();const oldRender=typeof render==='function'?render:null;if(oldRender&&!oldRender.__mkFloatingNotifWrapped){const wrapped=function(){oldRender.apply(this,arguments);mount();refresh();};wrapped.__mkFloatingNotifWrapped=true;render=wrapped;}setInterval(()=>{mount();refresh();},20000);}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();

/* MAKTABY PRO 10 — persistent account controls in the right sidebar */
(function(){
 if(window.__maktabySidebarAccount10)return;window.__maktabySidebarAccount10=true;
 const style=document.createElement('style');style.textContent=`
 .mk-sidebar-account{margin-top:12px;padding:13px 12px;border:1px solid rgba(220,190,130,.32);border-radius:13px;background:rgba(255,255,255,.075);color:#fff;display:none;flex:0 0 auto}
 .mk-sidebar-account.is-active{display:block}
 .mk-sidebar-account .mk-account-label{font-size:10px;color:#d9bd83;margin-bottom:5px}
 .mk-sidebar-account .mk-account-name{font-size:13px;font-weight:800;overflow-wrap:anywhere;margin-bottom:3px}
 .mk-sidebar-account .mk-account-role{font-size:11px;color:#c5d2df;margin-bottom:10px}
 .mk-sidebar-account .mk-account-actions{display:flex;gap:7px}
 .mk-sidebar-account button{border:1px solid rgba(255,255,255,.25);border-radius:8px;padding:7px 9px;background:rgba(255,255,255,.1);color:#fff;font:inherit;font-size:11px;cursor:pointer;flex:1}
 .mk-sidebar-account button:hover{background:rgba(255,255,255,.2)}
 .mk-sidebar-account button.mk-logout{background:#8d3434;border-color:#a95454}
 .side{display:flex;flex-direction:column;min-height:100vh}
 .mk-sidebar-notifications{flex:0 1 auto;min-height:90px}
 @media(max-width:700px){.side{min-height:0}.mk-sidebar-account{margin-top:8px}.mk-sidebar-account .mk-account-actions{max-width:360px}}
 `;document.head.appendChild(style);
 function roleLabel(role){return role==='admin'?'مدير النظام':role==='office_manager'?'مديرة المكتب':'موظف';}
 function mount(){const side=document.querySelector('.layout>.side');if(!side)return;let box=side.querySelector('.mk-sidebar-account');if(!box){box=document.createElement('section');box.className='mk-sidebar-account';box.id='mkSidebarAccount';box.innerHTML='<div class="mk-account-label">الحساب الحالي</div><div class="mk-account-name" id="mkSidebarAccountName"></div><div class="mk-account-role" id="mkSidebarAccountRole"></div><div class="mk-account-actions"><button type="button" id="mkSwitchAccount">تبديل المستخدم</button><button type="button" class="mk-logout" id="mkLogout">تسجيل الخروج</button></div>';side.appendChild(box);box.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(typeof logout==='function')logout();});}
  const user=typeof currentUser!=='undefined'?currentUser:null;box.classList.toggle('is-active',!!user);if(user){const n=document.getElementById('mkSidebarAccountName'),r=document.getElementById('mkSidebarAccountRole');if(n)n.textContent=user.name||user.email||'مستخدم المكتب';if(r)r.textContent=roleLabel(user.role);}
 }
 function sync(){mount();const badge=document.getElementById('userBadge');if(badge&&typeof currentUser!=='undefined'&&currentUser)badge.textContent=currentUser.name||currentUser.email||'مستخدم المكتب';}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',sync,{once:true});else sync();
 setInterval(sync,15000);window.addEventListener('focus',sync,{passive:true});document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync();});
})();

/* MAKTABY PRO 10 — opt-in, privacy-safe performance diagnostics (R4)
 * Enable only for a troubleshooting session with ?mkperf=1.
 * Records durations/counts only; never records names, form values, IDs or payloads.
 */
(function(){
 'use strict';
 let enabled=false;
 try{enabled=new URLSearchParams(location.search).get('mkperf')==='1';}catch(_){return;}
 if(!enabled||window.__maktabyPerfDiagnostics10)return;
 window.__maktabyPerfDiagnostics10=true;
 const metrics=Object.create(null);
 function record(name,start){
  const ms=Math.max(0,performance.now()-start),m=metrics[name]||(metrics[name]={count:0,totalMs:0,maxMs:0,lastMs:0});
  m.count++;m.totalMs+=ms;m.maxMs=Math.max(m.maxMs,ms);m.lastMs=ms;
 }
 function wrapSync(name,fn){return function(){const start=performance.now();try{return fn.apply(this,arguments);}finally{record(name,start);}};}
 function wrapAsync(name,fn){return async function(){const start=performance.now();try{return await fn.apply(this,arguments);}finally{record(name,start);}};}
 if(typeof render==='function'&&!render.__mkPerfWrapped10){const original=render;const wrapped=wrapSync('render',original);wrapped.__mkPerfWrapped10=true;render=wrapped;}
 if(typeof saveCloudState==='function'&&!saveCloudState.__mkPerfWrapped10){const original=saveCloudState;const wrapped=wrapAsync('saveCloudState',original);wrapped.__mkPerfWrapped10=true;saveCloudState=wrapped;}
 if(typeof loadCloudState==='function'&&!loadCloudState.__mkPerfWrapped10){const original=loadCloudState;const wrapped=wrapAsync('loadCloudState',original);wrapped.__mkPerfWrapped10=true;loadCloudState=wrapped;}
 window.__mkPerfReport10=function(){
  const report={};Object.keys(metrics).forEach(k=>{const m=metrics[k];report[k]={count:m.count,avgMs:Math.round(m.totalMs/m.count),maxMs:Math.round(m.maxMs),lastMs:Math.round(m.lastMs)};});
  console.table(report);return report;
 };
 window.__mkPerfReset10=function(){Object.keys(metrics).forEach(k=>delete metrics[k]);console.info('MAKTABY performance counters reset');};
 console.info('MAKTABY diagnostics enabled. Run __mkPerfReport10() in DevTools Console; __mkPerfReset10() resets counters. No business data is collected.');
})();

/* MAKTABY PRO 10 — Global Search v1 (client-side, read-only, permission-aware). */
(function(){
  if(window.__maktabyGlobalSearchV1)return;
  window.__maktabyGlobalSearchV1=true;
  const norm=v=>String(v??'').toLocaleLowerCase('ar-EG').normalize('NFKC').replace(/[ً-ٰٟـ]/g,'').trim();
  const escv=v=>typeof esc==='function'?esc(String(v??'')):String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const textOf=(...v)=>v.filter(x=>x!==undefined&&x!==null&&String(x).trim()).join(' · ');
  function records(){
    const out=[];
    (db.clients||[]).forEach((x,i)=>out.push({kind:'عميل',icon:'👤',title:x.name||x.client||x.client_name||'عميل',sub:textOf(x.phone,x.caseNumber,x.notes),target:'clients',hay:[x.name,x.client,x.client_name,x.phone,x.caseNumber,x.notes]}));
    (db.cases||[]).filter(x=>!x.archived).forEach(x=>out.push({kind:'قضية / جلسة',icon:'⚖️',title:x.client||('قضية رقم '+(x.number||'—')),sub:textOf(x.number,x.court,x.date,x.subject),target:'cases',hay:[x.client,x.number,x.court,x.date,x.subject,x.details,x.topic]}));
    (typeof tasks==='function'?tasks():[]).forEach(x=>out.push({kind:'مهمة',icon:'✓',title:x.task||'مهمة مكتبية',sub:textOf(x.client,x.court,x.date,x.status),target:'tasks',hay:[x.task,x.client,x.court,x.date,x.status,x.notes]}));
    (db.announcements||[]).filter(x=>!x.archived).forEach(x=>out.push({kind:'إعلان / إجراء',icon:'📨',title:x.client||x.name||x.subject||'إجراء',sub:textOf(x.type,x.date,x.status,x.details),target:'announcements',hay:[x.client,x.name,x.subject,x.type,x.date,x.status,x.details,x.notes]}));
    if(typeof canManageOffice==='function'&&canManageOffice()&&typeof crmState!=='undefined'&&Array.isArray(crmState.rows))crmState.rows.filter(x=>!['مؤرشف'].includes(x.lead_status)).forEach(x=>out.push({kind:'عميل محتمل',icon:'◎',title:x.client_name||'عميل محتمل',sub:textOf(x.phone,x.lead_status,x.source),target:'crm',hay:[x.client_name,x.phone,x.lead_status,x.source,x.notes]}));
    return out;
  }
  function mount(){
    if(!currentUser||document.getElementById('mkGlobalSearchBtn'))return;
    const tools=document.querySelector('.top-tools');if(!tools)return;
    const btn=document.createElement('button');btn.type='button';btn.id='mkGlobalSearchBtn';btn.className='btn light mk-global-search-btn';btn.innerHTML='⌕ <span>بحث شامل</span> <kbd>Ctrl K</kbd>';btn.setAttribute('aria-label','بحث شامل في البرنامج');
    tools.insertBefore(btn,tools.firstChild);
    const layer=document.createElement('div');layer.id='mkGlobalSearchLayer';layer.className='mk-global-search-layer';layer.hidden=true;layer.innerHTML='<section class="mk-global-search-dialog" role="dialog" aria-modal="true" aria-label="البحث الشامل"><header><strong>البحث الشامل</strong><button type="button" id="mkGlobalSearchClose" aria-label="إغلاق">×</button></header><input id="mkGlobalSearchInput" type="search" autocomplete="off" placeholder="ابحث باسم موكل أو قضية أو جلسة أو مهمة أو إجراء..."/><small class="mk-global-search-hint">اكتب كلمتين أو أكثر لتضييق النتائج · Esc للإغلاق</small><div id="mkGlobalSearchResults" class="mk-global-search-results"><div class="empty">ابدأ بكتابة كلمة للبحث في بيانات المكتب.</div></div></section>';
    document.body.appendChild(layer);
    const input=layer.querySelector('#mkGlobalSearchInput'),results=layer.querySelector('#mkGlobalSearchResults');
    function close(){layer.hidden=true;btn.setAttribute('aria-expanded','false');}
    function open(){layer.hidden=false;btn.setAttribute('aria-expanded','true');setTimeout(()=>input.focus(),20);}
    function run(){const q=norm(input.value);if(q.length<2){results.innerHTML='<div class="empty">اكتب حرفين على الأقل لعرض النتائج.</div>';return;}const words=q.split(/\s+/).filter(Boolean);const found=records().filter(r=>{const hay=norm([r.title,r.sub,...r.hay].join(' '));return words.every(w=>hay.includes(w));}).slice(0,15);results.innerHTML=found.length?found.map((r,i)=>`<button type="button" class="mk-global-result" data-result-index="${i}"><span class="mk-global-result-icon">${r.icon}</span><span><b>${escv(r.title)}</b><small>${escv(r.kind)}${r.sub?' · '+escv(r.sub):''}</small></span><em>فتح القسم ←</em></button>`).join(''):'<div class="empty">لا توجد نتائج مطابقة في البيانات المتاحة لحسابك.</div>';results._rows=found;}
    btn.addEventListener('click',open);layer.querySelector('#mkGlobalSearchClose').addEventListener('click',close);layer.addEventListener('click',e=>{if(e.target===layer)close();});input.addEventListener('input',run);
    results.addEventListener('click',e=>{const b=e.target.closest('[data-result-index]');if(!b)return;const row=results._rows?.[Number(b.dataset.resultIndex)];if(!row)return;close();page=row.target;render();});
    document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();open();}else if(e.key==='Escape'&&!layer.hidden)close();});
  }
  const base=render;render=function(){base.apply(this,arguments);mount();};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount);else setTimeout(mount,0);
})();

