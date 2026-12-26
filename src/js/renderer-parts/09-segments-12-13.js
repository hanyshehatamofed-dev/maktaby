/* ===== Legacy UI segment 12 (preserved order) ===== */

(()=>{'use strict';
 const $=s=>document.querySelector(s), getUser=()=>{try{return currentUser}catch(e){return window.currentUser}}, getDb=()=>{try{return db}catch(e){return window.db||{}}}, isManager=()=>{try{return canManageOffice()}catch(e){return !!window.canManageOffice?.()}}, esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const labels=['تاريخ الجلسة الحالية','الموكل','رقم الدعوى','نوع الدعوى','الخصم','تاريخ الجلسة القادمة','المحكمة / الدائرة','المطلوب','سبب التأجيل','الإجراءات'];
 let lastTaskPopupDay='',activeCaseFilter='all',activeAnnFilter='all';
 function pendingApprovals(){const a=Array.isArray(getDb().approvalRequests)?getDb().approvalRequests:[];return a.filter(x=>!['approved','مقبول','تم الاعتماد','rejected','مرفوض','تم الرفض','cancelled','ملغي'].includes(String(x.status||x.state||'').toLowerCase())).length;}
 function ensureBar(){if(!getUser()||!isManager())return;let b=$('#v91SmartBar');if(!b){b=document.createElement('div');b.id='v91SmartBar';const top=$('.top');if(top)top.insertAdjacentElement('afterend',b);}
 const n=pendingApprovals();b.innerHTML=`<strong>تنبيهات المكتب</strong><span class="v91-count">${n} طلب اعتماد معلق</span><span>آخر تحديث: ${new Date().toLocaleTimeString('ar-EG',{hour:'2-digit',minute:'2-digit'})}</span><button type="button" id="v91OpenApprovals">عرض الطلبات</button>`;
 const btn=$('#v91OpenApprovals');if(btn)btn.onclick=()=>{try{if(location.hash!=='#approvals')location.hash='approvals';}catch(_){} if(!window.maktabyOpenApprovalsCenter())alert('تعذر فتح طلبات الاعتماد — اعمل تحديث للصفحة وحاول تاني.');};
 }
 function openApprovalsCenter(){
  try{
    if(!getUser())return false;
    const app=document.getElementById('app');
    const api=window.MAKTABY_APPROVALS_V931;
    if(api&&typeof api.refresh==='function'){
      try{window.page='approvals';page='approvals';}catch(_){}
      if(app)app.innerHTML='<section class="panel"><h3>مركز الاعتمادات</h3><div class="empty">جارٍ تحميل الطلبات مباشرة من قاعدة البيانات...</div></section>';
      Promise.resolve(api.refresh()).then(()=>{window.maktabyQuietApprovalOverlays();window.maktabyScrollToContent();}).catch(err=>{
        if(app)app.innerHTML='<section class="panel"><h3>تعذر تحميل طلبات الاعتماد</h3><div class="notice">'+esc(String(err&&err.message||err))+'</div><button class="btn goldbtn" id="mkRetryApprovalsBtn" type="button">إعادة المحاولة</button></section>';
        const r=document.getElementById('mkRetryApprovalsBtn');if(r)r.onclick=()=>window.maktabyOpenApprovalsCenter();
      });
      return true;
    }
    try{page='approvals';window.page='approvals';if(typeof render==='function'){render();window.maktabyQuietApprovalOverlays();window.maktabyScrollToContent();return true;}}catch(_){}
    const nav=document.querySelector('#nav [data-page="approvals"]');
    if(nav&&nav.isConnected){nav.click();return true;}
    if(app)app.innerHTML='<section class="panel"><h3>طلبات الاعتماد</h3><div class="notice">تعذر فتح الصفحة على النسخة الحالية — اعمل تحديث للصفحة وحاول تاني.</div></section>';
    return true;
  }catch(e){console.warn('[MAKTABY open approvals]',e);return false;}
 }
 window.maktabyQuietApprovalOverlays=function(){try{
  const ids=['mkOverdueBar','mkFloatingNotifPanel'];
  ids.forEach(id=>{const el=document.getElementById(id);if(!el||el.style.display==='none')return;
    el.dataset.mkPrevDisplay=el.style.display||'';el.style.display='none';
    const app=document.getElementById('app');
    if(app&&window.MutationObserver){const mo=new MutationObserver(()=>{try{if(!/طلبات الاعتماد/.test(String(app.innerText||'').slice(0,120))){el.style.display=el.dataset.mkPrevDisplay||'';mo.disconnect();}}catch(_){}});mo.observe(app,{childList:true});}
  });
 }catch(_){}};
 window.maktabyScrollToContent=function(){try{const a=document.getElementById('app');if(!a)return;const r=a.getBoundingClientRect();if(r.top>40||r.bottom<120){a.scrollIntoView({behavior:'smooth',block:'start'});}}catch(_){}};
 window.maktabyOpenApprovalsCenter=openApprovalsCenter;
 function routeApprovalsHash(){
  try{
    if(String(location.hash||'')!=='#approvals')return;
    if(!getUser())return;
    const now=Date.now();
    if(window.__mkApprovalsRoutedAt&&now-window.__mkApprovalsRoutedAt<600)return;
    window.__mkApprovalsRoutedAt=now;
    openApprovalsCenter();
  }catch(e){}
 }
 window.addEventListener('hashchange',routeApprovalsHash);
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>{routeApprovalsHash();setTimeout(routeApprovalsHash,1200);setTimeout(routeApprovalsHash,3000);},{once:true});
 else {routeApprovalsHash();setTimeout(routeApprovalsHash,1200);setTimeout(routeApprovalsHash,3000);}
 function showTodayTasks(){if(!getUser())return;const __pd=new Date().toISOString().slice(0,10);let __seen='';try{__seen=localStorage.getItem('mk_v91_task_popup_day')||'';}catch(_){}if(lastTaskPopupDay===__pd||__seen===__pd)return;lastTaskPopupDay=__pd;try{localStorage.setItem('mk_v91_task_popup_day',__pd);}catch(_){}const day=typeof window.today==='function'?today():new Date().toISOString().slice(0,10);const tasks=(getDb().tasks||[]).filter(t=>String(t.date||t.dueDate||'').slice(0,10)===day&&!['تم التنفيذ','منفذ','completed','done'].includes(String(t.status||'').toLowerCase()));const cases=(getDb().cases||[]).filter(c=>String(c.date||'').slice(0,10)===day&&!c.archived);if(!tasks.length&&!cases.length)return;
 const box=document.createElement('div');box.id='v91TodayTasks';box.innerHTML=`<div class="v91-dialog" dir="rtl"><h3>ملخص مهام اليوم</h3><p>لديك ${tasks.length} مهمة و${cases.length} جلسة بتاريخ اليوم.</p>${tasks.map(t=>`<div class="v91-task"><b>${esc(t.task||t.title||'مهمة')}</b><br>${esc(t.client||'')} ${esc(t.court||'')} — ${esc(t.status||'مفتوحة')}</div>`).join('')}${cases.map(c=>`<div class="v91-task"><b>جلسة: ${esc(c.client||'—')}</b><br>دعوى ${esc(c.number||'—')} — ${esc(c.court||'—')}</div>`).join('')}<div style="display:flex;gap:8px;margin-top:14px"><button class="btn goldbtn" id="v91GoCases">فتح الجلسات</button><button class="btn light" id="v91CloseTasks">إغلاق</button></div></div>`;document.body.appendChild(box);$('#v91CloseTasks').onclick=()=>box.remove();$('#v91GoCases').onclick=()=>{box.remove();const n=$('#nav [data-page="cases"]');if(n)n.click();};box.addEventListener('click',e=>{if(e.target===box)box.remove();});
 }
 function makeFilters(){const app=$('#app');if(!app)return;
 if(window.page==='cases'||$('#app .session-view')){const view=$('#app .session-view');if(view&&!$('#v91CaseFilters')){const f=document.createElement('div');f.id='v91CaseFilters';f.className='v91-filters';f.innerHTML=[['all','كل الجلسات'],['today','جلسات اليوم'],['tomorrow','جلسات الغد'],['civil','مدني'],['family','أسرة']].map(([k,t])=>`<button type="button" data-filter="${k}" class="${k===activeCaseFilter?'active':''}">${t}</button>`).join('');view.parentNode.insertBefore(f,view);f.addEventListener('click',e=>{const b=e.target.closest('button[data-filter]');if(!b)return;activeCaseFilter=b.dataset.filter;f.querySelectorAll('button').forEach(x=>x.classList.toggle('active',x===b));filterRows(view,activeCaseFilter);});}
 if(view){view.querySelectorAll('tbody tr').forEach(tr=>tr.querySelectorAll('td').forEach((td,i)=>td.setAttribute('data-v91-label',labels[i]||'تفاصيل')));filterRows(view,activeCaseFilter);}}
 if($('#app table')&&/الإعلانات/.test($('#topTitle')?.textContent||'')){const table=$('#app table');if(table&&!$('#v91AnnFilters')){const f=document.createElement('div');f.id='v91AnnFilters';f.className='v91-filters';f.innerHTML='<button data-af="all" class="active">كل الإعلانات</button><button data-af="late">الإعلانات المتأخرة</button>';table.parentNode.insertBefore(f,table);f.onclick=e=>{const b=e.target.closest('button[data-af]');if(!b)return;activeAnnFilter=b.dataset.af;f.querySelectorAll('button').forEach(x=>x.classList.toggle('active',x===b));filterAnnouncementRows(table,activeAnnFilter);};}filterAnnouncementRows(table,activeAnnFilter);}}
 function filterRows(view,filter){const rows=view.querySelectorAll('tbody tr');const now=new Date();const day=now.toISOString().slice(0,10);const tomorrow=new Date(now);tomorrow.setDate(tomorrow.getDate()+1);const next=tomorrow.toISOString().slice(0,10);rows.forEach(r=>{const cells=r.querySelectorAll('td');const date=(cells[0]?.innerText||'').trim();const text=r.innerText.toLocaleLowerCase('ar');let ok=true;if(filter==='today')ok=date===day;else if(filter==='tomorrow')ok=date===next;else if(filter==='civil')ok=/مدني|تعويض|إيجار|تجاري/.test(text);else if(filter==='family')ok=/أسرة|نفقة|طلاق|خلع|رؤية|حضانة/.test(text);r.style.display=ok?'':'none';});}
 function filterAnnouncementRows(table,filter){table.querySelectorAll('tbody tr').forEach(r=>{if(filter==='all'){r.style.display='';return;}const t=r.innerText;const dateMatch=t.match(/\d{4}-\d{2}-\d{2}/);const date=dateMatch?.[0];r.style.display=date&&date<new Date().toISOString().slice(0,10)?'':'none';});}
 // Performance: coalesce DOM mutations. The former 1.2s timer repeatedly scanned
 // every case/announcement row and rebuilt the smart bar even when nothing changed.
 let refreshTimer=null;
 function refresh(){ensureBar();makeFilters();showTodayTasks();}
 function queueRefresh(){if(refreshTimer)clearTimeout(refreshTimer);refreshTimer=setTimeout(()=>{refreshTimer=null;refresh();},180);}
 const observer=new MutationObserver(()=>queueRefresh());
 const app=$('#app');if(app)observer.observe(app,{childList:true,subtree:true});
 // Initial pass plus foreground/login-related DOM updates; no perpetual UI polling.
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',queueRefresh,{once:true});
 else queueRefresh();
 window.addEventListener('focus',queueRefresh,{passive:true});
 window.MAKTABY_V91={version:'10.0.0',refresh,filterRows};
})();


/* ===== Legacy UI segment 13 (preserved order) ===== */

/* Employee achievements/reporting is isolated in maktaby-achievements.js. */

/* ===== Legacy UI segment 14 (preserved order) ===== */
