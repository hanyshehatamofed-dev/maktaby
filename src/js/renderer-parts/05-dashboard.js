/* MAKTABY PRO 10 — exact reference dashboard renderer.
   Keep the established business logic and data model; replace only the dashboard presentation. */
(function(){
  const previousRender=render;
  const money=n=>Number(n||0).toLocaleString('en-US');
  const safeDate=v=>{if(!v)return '—';try{return new Date(String(v).slice(0,10)+'T00:00:00').toLocaleDateString('ar-EG',{day:'2-digit',month:'2-digit'})}catch(_){return String(v)}};
  const go=(target)=>{page=target;render();};

  // صفحات معروفة فقط؛ أي مسار غير معروف يظهر للمستخدم بدل السكوت.
  const DASHBOARD_TARGETS={dashboard:1,clients:1,crm:1,cases:1,announcements:1,enumerations:1,tasks:1,accounts:1,officeAccounts:1,income:1,employees:1,reports:1,archive:1,approvals:1};
  function dashboardError(message){
    let box=document.getElementById('mkDashNavError');
    if(!box){
      box=document.createElement('div');
      box.id='mkDashNavError';
      box.setAttribute('role','alert');
      box.style.cssText='position:fixed;bottom:18px;left:50%;transform:translateX(-50%);z-index:2147482000;background:#7f1d1d;color:#fff;padding:12px 18px;border-radius:10px;box-shadow:0 8px 24px #0003;font:14px Tahoma,Arial;max-width:92vw;text-align:center';
      document.body.appendChild(box);
    }
    box.textContent=message;
    box.style.display='block';
    clearTimeout(window.__mkDashNavErrorTimer);
    window.__mkDashNavErrorTimer=setTimeout(()=>{box.style.display='none';},6000);
  }
  function openDashboardTarget(target, tab){
    try{
      if(!target||!DASHBOARD_TARGETS[target])throw new Error('مسار غير معروف: '+(target||'فاضي'));
      page=target;
      render();
      if(page!==target)throw new Error('لم يتم الانتقال إلى الصفحة المطلوبة');
      if(tab==='session'&&target==='cases'){
        try{ if(typeof window.setCaseCompactTabV10==='function'){const el=document.querySelector('.v109-tabs button[type="button"]');window.setCaseCompactTabV10('session',el);} }catch(_e){}
      }
      try{ if(typeof window.maktabyScrollToContent==='function')window.maktabyScrollToContent(); }catch(_e){}
      return true;
    }catch(err){
      dashboardError('تعذر فتح الصفحة: '+((err&&err.message)||err));
      return false;
    }
  }
  window.maktabyOpenDashboardTarget=openDashboardTarget;
  render=function(){
    previousRender.apply(this,arguments);
    if(page!=='dashboard'||!currentUser)return;
    const todayKey=today();
    const allCases=(db.cases||[]).filter(c=>!c.archived);
    const upcomingAll=allCases.filter(c=>String(c.date||'')>=todayKey).sort((a,b)=>String(a.date||'').localeCompare(String(b.date||'')));
    const upcoming=upcomingAll.slice(0,4);
    const weekEnd=new Date(todayKey+'T00:00:00');weekEnd.setDate(weekEnd.getDate()+6);
    const weekEndKey=[weekEnd.getFullYear(),String(weekEnd.getMonth()+1).padStart(2,'0'),String(weekEnd.getDate()).padStart(2,'0')].join('-');
    const weekSessions=allCases.filter(c=>String(c.date||'')>=todayKey&&String(c.date||'')<=weekEndKey);
    const allTasks=(tasks()||[]);
    const isTaskDone=x=>['تم التنفيذ','منتهي','منفذ','completed','done'].includes(String(x.status||'').trim().toLowerCase());
    const openTasks=allTasks.filter(x=>!isTaskDone(x));
    const overdueTasks=openTasks.filter(x=>x.date&&String(x.date).slice(0,10)<todayKey);
    const dueTodayTasks=openTasks.filter(x=>x.date&&String(x.date).slice(0,10)===todayKey);
    const pendingTasks=openTasks.slice().sort((a,b)=>String(a.date||'').localeCompare(String(b.date||''))).slice(0,5);
    const todaySessions=allCases.filter(c=>String(c.date||'').slice(0,10)===todayKey);
    const nextSession=upcoming[0]||null;
    const urgentTasks=[...overdueTasks,...dueTodayTasks].slice(0,3);
    const approvalItems=canManageOffice()?(db.approvalRequests||[]).filter(x=>x.status==='pending').length:0;
    const completedStatus=x=>['تم التنفيذ','منتهي','منفذ','completed','done'].includes(String(x.status||'').trim().toLowerCase());
    const archivedTasks=Array.isArray(db.taskArchive)?db.taskArchive:[];
    const storedTasks=Array.isArray(db.tasks)?db.tasks:[];
    const completedTasks=archivedTasks.length+storedTasks.filter(completedStatus).length;
    const trackedOpenTasks=storedTasks.filter(x=>!completedStatus(x));
    const totalTrackedTasks=completedTasks+trackedOpenTasks.length;
    const taskCompletionRate=totalTrackedTasks?Math.round(completedTasks/totalTrackedTasks*100):0;
    const pendingAnnouncements=(db.announcements||[]).filter(a=>!a.archived&&!a.delivered&&!a.receivedDate&&a.status!=='تم الاستلام');
    const elapsedSessions=allCases.filter(c=>c.date&&String(c.date).slice(0,10)<todayKey&&!String(c.result||'').trim());
    const pendingApprovalCount=canManageOffice()?(db.approvalRequests||[]).filter(x=>x.status==='pending').length:null;
    const expensesTotal=(db.transactions||[]).filter(x=>x.kind==='منصرف'&&!x.voidedAt).reduce((n,x)=>n+(Number(x.amount)||0),0)+(db.cloudExpenses||[]).filter(x=>x.approvalStatus==='approved').reduce((n,x)=>n+(Number(x.amount)||0),0);
    const leads=(typeof crmState!=='undefined'&&Array.isArray(crmState.rows))?crmState.rows.filter(x=>!['تم التعاقد','مؤرشف'].includes(x.lead_status)).length:0;
    // كل كارت يفتح صفحته؛ target هو مفتاح الصفحة الداخلي، وtab اختياري للتاب داخل الصفحة.
    const stats=[
      {label:'قضايا جديدة',value:allCases.length,icon:'↗',tone:'green',target:'cases'},
      {label:'عميل محتمل',value:leads,icon:'●●●',tone:'blue',target:'crm'},
      {label:'عميل موكل',value:(db.clients||[]).length,icon:'♟',tone:'purple',target:'clients'},
      {label:'جلسة قادمة',value:upcomingAll.length,icon:'▦',tone:'orange',target:'cases',tab:'session'},
      {label:'إجمالي المصروفات',value:money(expensesTotal),icon:'▤',tone:'teal',target:'accounts'}
    ];
    const shortcuts=[
      {label:'العملاء المحتملين',icon:'♙',target:'crm'},
      {label:'العملاء',icon:'♟',target:'clients'},
      {label:'القضايا والجلسات',icon:'⚖',target:'cases'},
      {label:'المصروفات',icon:'▤',target:'accounts'},
      {label:'الرواتب والبونص',icon:'＄',target:'employees'},
      {label:'التقارير',icon:'▥',target:'reports'}
    ];
    const statHtml=stats.map(x=>`<button type="button" class="ref-stat ${x.tone}" data-ref-go="${x.target}"${x.tab?' data-ref-tab="'+x.tab+'"':''} aria-label="فتح ${esc(x.label)}"><span class="ref-stat-icon">${x.icon}</span><strong>${x.value}</strong><b>${x.label}</b><small>بيانات المكتب الحالية</small></button>`).join('');
    const taskHtml=pendingTasks.length?pendingTasks.map(x=>`<div class="ref-row"><span class="ref-row-icon ${x.status==='متأخر'?'warn':''}">${x.status==='متأخر'?'!':'●'}</span><div class="ref-row-copy"><b>${esc(x.task||'مهمة مكتبية')}</b><small>${esc(x.client||x.court||'متابعة إدارية')}</small></div><time>${safeDate(x.date)}</time></div>`).join(''):'<div class="empty">لا توجد مهام للمتابعة حاليًا.</div>';
    const sessionHtml=upcoming.length?upcoming.map(c=>`<div class="ref-row"><span class="ref-row-icon court">⚖</span><div class="ref-row-copy"><b>${esc(c.client||'جلسة قضية رقم '+(c.number||'—'))}</b><small>${esc(c.number||'')} · ${esc(c.court||'')}</small></div><time>${safeDate(c.date)}</time></div>`).join(''):'<div class="empty">لا توجد جلسات قادمة مسجلة.</div>';
    const quickHtml=shortcuts.map(x=>`<button class="ref-quick" type="button" data-ref-go="${x.target}"><span>${x.icon}</span><b>${x.label}</b></button>`).join('');
    const attentionItems=[
      {label:'مهام متأخرة',value:overdueTasks.length,target:'tasks',tone:overdueTasks.length?'danger':'ok',detail:'تحتاج إلى متابعة'},
      {label:'مهام مستحقة اليوم',value:dueTodayTasks.length,target:'tasks',tone:dueTodayTasks.length?'warning':'ok',detail:'موعدها اليوم'},
      {label:'إعلانات قيد المتابعة',value:pendingAnnouncements.length,target:'announcements',tone:pendingAnnouncements.length?'warning':'ok',detail:'لم يتم إثبات استلامها'},
      {label:'جلسات تحتاج تسجيل القرار',value:elapsedSessions.length,target:'cases',tone:elapsedSessions.length?'danger':'ok',detail:'راجع القرار وحدد الجلسة التالية'},
      ...(pendingApprovalCount!==null?[{label:'طلبات اعتماد معلقة',value:pendingApprovalCount,target:'approvals',tone:pendingApprovalCount?'warning':'ok',detail:'بانتظار مراجعة الإدارة'}]:[])
    ];
    const attentionHtml=attentionItems.map(x=>`<button type="button" class="ref-attention-item ${x.tone}" data-ref-go="${x.target}"><span>${x.label}</span><strong>${x.value}</strong><small>${x.detail}</small></button>`).join('');
    const commandSession=nextSession?`<div class="mk-command-main"><span class="mk-command-icon">⚖</span><div><small>${todaySessions.length?'جلسات اليوم':'أقرب جلسة قادمة'}</small><b>${esc(nextSession.client||'قضية رقم '+(nextSession.number||'—'))}</b><span>${esc(nextSession.number||'')} · ${esc(nextSession.court||'')}</span></div><time>${safeDate(nextSession.date)}</time></div>`:`<div class="mk-command-empty">لا توجد جلسات قادمة مسجلة حاليًا.</div>`;
    const urgentHtml=urgentTasks.length?urgentTasks.map(x=>`<button type="button" class="mk-command-task" data-ref-go="tasks"><span class="${overdueTasks.includes(x)?'is-late':''}">${overdueTasks.includes(x)?'متأخرة':'اليوم'}</span><b>${esc(x.task||'مهمة مكتبية')}</b><small>${safeDate(x.date)}</small></button>`).join(''):'<div class="mk-command-empty">لا توجد مهام عاجلة. العمل يسير بشكل جيد.</div>';
    const weeklyOverviewHtml=window.MAKTABY_WEEKLY_OVERVIEW_109?.render({todayKey,allCases,openTasks,safeDate,sessionCount:weekSessions.length})||'';
    const networkOnline=typeof navigator==='undefined'||navigator.onLine;
    const html=`<section class="mk-command-center" aria-label="مركز القيادة والمتابعة"><div class="mk-command-heading"><div><small>MAKTABY COMMAND CENTER</small><h2>مركز القيادة والمتابعة</h2><p>ملخص عملي لما يحتاج انتباهك الآن</p></div><span class="mk-command-live ${networkOnline?'':'is-offline'}" id="mkDashboardNetwork"><i></i>${networkOnline?'اتصال الإنترنت متاح':'لا يوجد اتصال بالإنترنت'}</span></div><div class="mk-command-grid"><article class="mk-command-card mk-command-session"><h3>⚖ الجلسات</h3>${commandSession}<small class="mk-command-foot">${todaySessions.length} جلسة بتاريخ اليوم</small></article><article class="mk-command-card mk-command-urgent"><h3>◷ المهام العاجلة <em>${overdueTasks.length+dueTodayTasks.length}</em></h3><div class="mk-command-task-list">${urgentHtml}</div></article><article class="mk-command-card mk-command-actions"><h3>ϟ إجراءات سريعة</h3><div class="mk-command-action-grid"><button data-ref-go="cases">＋ تسجيل جلسة</button><button data-ref-go="tasks">＋ إنشاء مهمة</button><button data-ref-go="clients">＋ إضافة عميل</button>${canManageOffice()?'<button data-ref-go="approvals">✓ طلبات الاعتماد ('+approvalItems+')</button>':''}</div></article></div></section>
      <style>.ref-stats button.ref-stat{width:100%;font:inherit;color:inherit;text-align:right;cursor:pointer;transition:transform .12s ease,box-shadow .12s ease}.ref-stats button.ref-stat:hover{transform:translateY(-2px);box-shadow:0 8px 18px #132e5122}.ref-stats button.ref-stat:active{transform:translateY(0)}.ref-stats button.ref-stat:focus-visible{outline:3px solid #14283f;outline-offset:2px}</style>
      <section class="ref-stats" aria-label="ملخص المكتب">${statHtml}</section>
      ${weeklyOverviewHtml}
      <section class="ref-attention" aria-label="ما يحتاج إلى انتباه"><div class="ref-attention-head"><b>مركز المتابعة</b><small>مؤشرات محسوبة من البيانات المحملة حالياً</small></div><div class="ref-attention-grid">${attentionHtml}</div></section>
      <section class="ref-operations" aria-label="مؤشرات التشغيل"><div class="ref-operations-head"><div><b>مؤشرات التشغيل</b><small>متابعة إنجاز المهام وحركة العمل</small></div><button type="button" class="ref-operations-link" data-ref-go="tasks">فتح إدارة المهام ←</button></div><div class="ref-operations-grid"><div class="ref-progress-card"><div class="ref-progress-top"><span>معدل إنجاز المهام المسجلة</span><strong>${taskCompletionRate}%</strong></div><div class="ref-progress-track"><i style="width:${taskCompletionRate}%"></i></div><small>${completedTasks} من ${totalTrackedTasks} مهمة محفوظة</small></div><div class="ref-operation-number"><span>مهام مكتملة / مؤرشفة</span><b>${completedTasks}</b><small>تم إنهاؤها واعتمادها</small></div><div class="ref-operation-number"><span>مهام قيد التنفيذ</span><b>${trackedOpenTasks.length}</b><small>تحتاج إلى متابعة</small></div><div class="ref-operation-number"><span>إعلانات غير مستلمة</span><b>${pendingAnnouncements.length}</b><small>تحت الإجراء</small></div></div></section>
      <section class="ref-dashboard-bottom">
        <article class="ref-panel ref-activity"><h3><span>◷</span> آخر الأنشطة</h3><div class="ref-panel-body">${taskHtml}</div></article>
        <article class="ref-panel ref-upcoming"><h3><span>▦</span> المهام القادمة</h3><div class="ref-panel-body">${sessionHtml}</div></article>
        <article class="ref-panel ref-shortcuts"><h3><span>ϟ</span> أدوات سريعة</h3><div class="ref-quick-grid">${quickHtml}</div></article>
      </section>`;
    const host=document.getElementById('app');if(host)host.innerHTML=html;
    document.querySelectorAll('[data-ref-go]').forEach(el=>el.addEventListener('click',()=>openDashboardTarget(el.dataset.refGo,el.dataset.refTab||'')));
    const networkBadge=document.getElementById('mkDashboardNetwork');
    if(networkBadge){const updateNetwork=()=>{const online=navigator.onLine;networkBadge.classList.toggle('is-offline',!online);networkBadge.innerHTML='<i></i>'+(online?'اتصال الإنترنت متاح':'لا يوجد اتصال بالإنترنت');};window.addEventListener('online',updateNetwork);window.addEventListener('offline',updateNetwork);}
    const title=document.getElementById('topTitle');if(title)title.textContent='الرئيسية';
    document.querySelectorAll('#nav button').forEach(b=>b.classList.toggle('active',b.dataset.page==='dashboard'));
    const pendingApprovals=(db.approvalRequests||[]).filter(x=>x.status==='pending').length;
    const alertCount=(canManageOffice()?(db.approvalRequests||[]).filter(x=>x.status==='pending').length:0)+overdueTasks.length+dueTodayTasks.length;
    const bell=document.getElementById('refNotificationCount');if(bell){bell.textContent=alertCount;bell.style.display=alertCount?'inline-flex':'none';}
  };
})();

// V7.0.1 FIX: keep search input focused after live filtering re-renders the page.
// Previously each keystroke rebuilt #app, removing the active input and forcing one-character searches.
const renderV70SearchFixOriginal = render;
render = function(){
  const active = document.activeElement;
  const isSearch = active && active.matches && active.matches('input.search[type="search"]');
  const state = isSearch ? {
    placeholder: active.getAttribute('placeholder') || '',
    value: active.value,
    start: active.selectionStart,
    end: active.selectionEnd
  } : null;
  const result = renderV70SearchFixOriginal.apply(this, arguments);
  if(state){
    const candidates = Array.from(document.querySelectorAll('input.search[type="search"]'));
    const target = candidates.find(el => (el.getAttribute('placeholder') || '') === state.placeholder);
    if(target){
      target.focus({preventScroll:true});
      try { target.setSelectionRange(state.start, state.end); } catch(e) {}
    }
  }
  return result;
};



/* V7.1 — Client fee agreements, installments and receipts. Stored inside the existing
   office_financial_state JSON record: no SQL/table migration and no employee exposure. */
(function(){
 const baseRender=render;
 const cash=n=>Number(n||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})+' ج.م';
 const safe=s=>esc(String(s??''));
 const agreements=()=>db.clientFeeAgreements||(db.clientFeeAgreements=[]);
 const payments=()=>db.clientFeePayments||(db.clientFeePayments=[]);
 const paidFor=id=>payments().filter(x=>x.agreementId===id).reduce((a,x)=>a+(Number(x.amount)||0),0);
 async function persistFees(){
   if(!canManageOffice())throw new Error('إدارة أتعاب الموكلين متاحة للمدير ومديرة المكتب فقط.');
   await persistFinancialStateAtomic(db,'تعذر حفظ اتفاق الأتعاب');
 }
 function addNav(){const nav=document.getElementById('nav');if(nav&&!nav.querySelector('[data-page="clientfees"]')){const b=document.createElement('button');b.dataset.page='clientfees';b.textContent='أتعاب الموكلين والتحصيل';nav.appendChild(b);b.onclick=()=>{if(!canManageOffice()){alert('هذه الصفحة متاحة للمدير ومديرة المكتب فقط.');return;}page='clientfees';render();};}}
 async function renderFees(){
   if(!canManageOffice()){alert('إدارة أتعاب الموكلين متاحة للمدير ومديرة المكتب فقط.');page='dashboard';baseRender();return;}
   const q=(window.clientFeesQuery||'').trim().toLocaleLowerCase('ar');
   // Search, payment aggregation and overdue count run in a dedicated Worker when available.
   // The fallback reproduces the same calculation on the main thread without changing ledger data.
   const allAgreements=agreements(), allPayments=payments(), nowDate=today();
   const computed=await window.MAKTABY_COMPUTE.feeLedger(allAgreements,allPayments,q,nowDate);
   if(page!=='clientfees')return; // discard stale worker results after navigation
   const paidById=new Map(computed.paidEntries),amountPaid=id=>paidById.get(id)||0;
   const rows=computed.matched.map(i=>allAgreements[i]).filter(Boolean);
   const total=computed.total,paid=computed.paid,remain=computed.remain,due=computed.due;
   const body=rows.slice().sort((a,b)=>String(b.createdAt||'').localeCompare(String(a.createdAt||''))).map(a=>{const got=amountPaid(a.id),left=Math.max(0,(Number(a.total)||0)-got);return `<tr><td><b>${safe(a.client)}</b><div class="sub">${safe(a.caseNumber||'بدون رقم قضية')}</div></td><td>${safe(a.description||'—')}</td><td>${cash(a.total)}</td><td>${cash(got)}</td><td><b>${cash(left)}</b></td><td>${safe(a.dueDate||'—')}</td><td><span class="pill ${left<=0?'done':a.dueDate&&a.dueDate<nowDate?'late':'open'}">${left<=0?'مسدد':a.dueDate&&a.dueDate<nowDate?'متأخر':'قيد السداد'}</span></td><td><div class="actions"><button class="btn goldbtn" onclick="feeAddPaymentV71('${a.id}')">تسجيل دفعة</button><button class="btn light" onclick="feeReceiptV71('${a.id}')">كشف حساب</button></div></td></tr>`;}).join('')
   document.getElementById('app').innerHTML=`<div class="pagehead"><div><h1>إدارة أتعاب الموكلين والتحصيل</h1><div class="sub">متابعة الاتفاقات والدفعات والمتبقي والمتأخرات — بيانات مالية خاصة بالمدير.</div></div><div class="actions"><button class="btn goldbtn" onclick="feeAddAgreementV71()">+ اتفاق أتعاب جديد</button></div></div>
   <div class="notice">يتم حفظ اتفاقات الأتعاب والدفعات داخل سجل الحسابات المالي الحالي، دون إنشاء جداول جديدة أو تغيير صلاحيات الموظفين.</div>
   <div class="stats"><div class="card"><div class="statlabel">إجمالي الأتعاب المتفق عليها</div><div class="statnum gold">${cash(total)}</div></div><div class="card"><div class="statlabel">إجمالي المحصّل</div><div class="statnum">${cash(paid)}</div></div><div class="card"><div class="statlabel">إجمالي المتبقي</div><div class="statnum">${cash(remain)}</div></div><div class="card"><div class="statlabel">اتفاقات بها متأخرات</div><div class="statnum">${due}</div></div></div>
   <section class="panel"><div class="toolbar"><input class="search" type="search" placeholder="بحث باسم الموكل أو رقم القضية أو وصف الاتفاق..." value="${safe(q)}" oninput="window.clientFeesQuery=this.value;clearTimeout(window._feeSearchTimer);window._feeSearchTimer=setTimeout(()=>{if(page==='clientfees')renderFeesV712()},180)"><span class="sub">عدد الاتفاقات: ${agreements().length}</span></div><div style="overflow:auto">${table(['الموكل / القضية','وصف الاتفاق','المتفق عليه','المحصّل','المتبقي','موعد الاستحقاق','الحالة','الإجراءات'],body)}</div></section>
   <section class="panel" style="margin-top:16px"><h3>آخر الدفعات المسجلة</h3>${table(['التاريخ','الموكل','المبلغ','طريقة السداد','ملاحظات'],payments().slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))).slice(0,12).map(x=>{const a=agreements().find(y=>y.id===x.agreementId);return `<tr><td>${safe(x.date)}</td><td>${safe(a?.client||x.client||'—')}</td><td>${cash(x.amount)}</td><td>${safe(x.method||'—')}</td><td>${safe(x.notes||'—')}</td></tr>`;}))}</section>`;
   document.getElementById('topTitle').textContent='أتعاب الموكلين والتحصيل';document.querySelectorAll('.nav button').forEach(b=>b.classList.toggle('active',b.dataset.page==='clientfees'));
 }
 window.feeAddAgreementV71=async()=>{
   if(!canManageOffice())return;
   const clients=(db.clients||[]).map(c=>c.name).filter(Boolean);if(!clients.length){alert('أضف بيانات الموكلين أولًا.');return;}
   const name=prompt('اسم الموكل:\n'+clients.join(' — '),clients[0]);if(name===null)return;if(!name.trim()){alert('اسم الموكل مطلوب.');return;}
   const total=Number(prompt('إجمالي الأتعاب المتفق عليها بالجنيه:','0'));if(!Number.isFinite(total)||total<=0){alert('أدخل قيمة أكبر من صفر.');return;}
   const caseNumber=prompt('رقم القضية (اختياري):','')||'';const description=prompt('وصف الاتفاق / نطاق العمل:','أتعاب القضية')||'أتعاب القضية';const dueDate=prompt('تاريخ الاستحقاق النهائي YYYY-MM-DD (اختياري):','')||'';const notes=prompt('ملاحظات (اختياري):','')||'';
   agreements().push({id:'fee-'+Date.now()+'-'+Math.random().toString(36).slice(2,7),client:name.trim(),total,caseNumber,description,dueDate,notes,createdAt:new Date().toISOString(),createdBy:currentUser.name});
   try{await persistFees();renderFees();alert('تم حفظ اتفاق الأتعاب.');}catch(e){alert('تعذر حفظ اتفاق الأتعاب: '+e.message);}
 };
 window.feeAddPaymentV71=async id=>{
   if(!canManageOffice())return;const a=agreements().find(x=>x.id===id);if(!a||a.deletedAt||a.voidedAt)return;const remaining=Math.max(0,(+a.total||0)-paidFor(id));if(remaining<=0){alert('تم سداد الاتفاق بالكامل.');return;}
   const raw=prompt('قيمة الدفعة بالجنيه. المتبقي: '+cash(remaining),String(remaining));if(raw===null)return;const amount=Number(raw);if(!Number.isFinite(amount)||amount<=0||amount>remaining+0.00001){alert('أدخل مبلغًا صحيحًا لا يتجاوز المتبقي.');return;}
   const date=prompt('تاريخ السداد YYYY-MM-DD:',today());if(date===null)return;const method=prompt('طريقة السداد (نقدي / تحويل / إنستا باي / أخرى):','نقدي');if(method===null)return;const notes=prompt('ملاحظات الدفعة:','')||'';
   payments().push({id:'pay-'+Date.now(),agreementId:id,client:a.client,amount,date:date||today(),method,notes,receivedBy:currentUser.name,createdAt:new Date().toISOString()});
   try{await persistFees();renderFees();alert('تم تسجيل الدفعة بنجاح.');}catch(e){alert('تعذر حفظ الدفعة: '+e.message);}
 };
 window.feeReceiptV71=id=>{const a=agreements().find(x=>x.id===id);if(!a)return;const ps=payments().filter(x=>x.agreementId===id).sort((x,y)=>String(x.date).localeCompare(String(y.date)));const got=paidFor(id),left=Math.max(0,(+a.total||0)-got);const w=window.open('','_blank');if(!w){alert('اسمح بفتح النوافذ المنبثقة لطباعة كشف الحساب.');return;}w.document.write(`<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><title>كشف حساب أتعاب</title><style>body{font-family:Tahoma,Arial;padding:35px;color:#172b45}h1{color:#102b4a;border-bottom:3px solid #c99b3b;padding-bottom:12px}.box{border:1px solid #ddd;padding:14px;margin:12px 0}table{width:100%;border-collapse:collapse}td,th{padding:10px;border:1px solid #ddd;text-align:right}.sum{font-size:18px;font-weight:bold}</style><h1>مكتبي للمحاماة — مكتب هاني شحاتة</h1><h2>كشف حساب أتعاب موكل</h2><div class="box">الموكل: <b>${safe(a.client)}</b><br>رقم القضية: ${safe(a.caseNumber||'—')}<br>وصف الاتفاق: ${safe(a.description||'—')}</div><div class="box sum">المتفق عليه: ${cash(a.total)} — المحصّل: ${cash(got)} — المتبقي: ${cash(left)}</div><table><tr><th>التاريخ</th><th>المبلغ</th><th>طريقة السداد</th><th>ملاحظات</th></tr>${ps.map(x=>`<tr><td>${safe(x.date)}</td><td>${cash(x.amount)}</td><td>${safe(x.method||'—')}</td><td>${safe(x.notes||'—')}</td></tr>`).join('')}</table><p>صدر بتاريخ: ${safe(today())}</p><script>window.onload=()=>window.print()<\/script>

</html>`);w.document.close();};
 window.renderFeesV712=renderFees;
 function navClickV71(e){const b=e.target.closest('[data-page="clientfees"]');if(b&&currentUser){e.preventDefault();if(!canManageOffice()){alert('هذه الصفحة متاحة للمدير ومديرة المكتب فقط.');return;}page='clientfees';render();}}
 render=function(){addNav();if(page==='clientfees'){renderFees();return;}baseRender();addNav();};
 // Ensure manager-only visibility even after the regular renderer rebuilds page content.
 const oldLoad=loadCloudState;loadCloudState=async function(){await oldLoad();if(canManageOffice()){db.clientFeeAgreements=db.clientFeeAgreements||[];db.clientFeePayments=db.clientFeePayments||[];}};
})();



/* V7.2 — Smart calendar and in-app/browser reminders. Events are derived from
   existing sessions, administrative tasks and pending announcements; no schema changes. */
(function(){
 const style=document.createElement('style');
 style.textContent=`
 .v72-head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:14px}
 .v72-controls{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.v72-month{font-weight:800;color:#17324d;font-size:19px;min-width:155px;text-align:center}
 .v72-layout{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(280px,.75fr);gap:14px}
 .v72-calendar,.v72-list{background:#fff;border:1px solid #e7eaf0;border-radius:15px;padding:14px;min-width:0;box-shadow:0 4px 15px #162b4408}
 .v72-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:5px}
 .v72-weekday{text-align:center;color:#718096;font-size:12px;padding:7px 0;font-weight:700}
 .v72-day{border:1px solid #edf0f4;border-radius:10px;min-height:78px;padding:7px 5px;background:#fff;text-align:right;cursor:pointer;color:#26394d;min-width:0}
 .v72-day:hover,.v72-day.selected{border-color:#b99a56;background:#fbf8f0}.v72-day.muted{opacity:.38}.v72-day.today{box-shadow:inset 0 0 0 1px #b99a56}.v72-daynum{font-size:12px;font-weight:800}.v72-dots{display:flex;gap:3px;margin-top:8px;flex-wrap:wrap}.v72-dot{width:7px;height:7px;border-radius:50%;display:inline-block;background:#b28d42}.v72-dot.task{background:#3b789c}.v72-dot.ad{background:#b65a5a}.v72-count{font-size:10px;color:#66758a;margin-top:4px}
 .v72-event{padding:10px 0;border-bottom:1px solid #edf0f4;display:flex;gap:9px;align-items:flex-start}.v72-event:last-child{border-bottom:0}.v72-eventmark{width:9px;height:9px;border-radius:50%;margin-top:5px;flex:none;background:#b28d42}.v72-eventmark.task{background:#3b789c}.v72-eventmark.ad{background:#b65a5a}.v72-event strong{display:block;color:#17324d;font-size:13px}.v72-event small{display:block;color:#7b8796;margin-top:3px;font-size:11px}.v72-empty{padding:22px 8px;text-align:center;color:#8994a2;font-size:13px}
 .v72-alert{border:1px solid #eadfbe;background:#fbf8ef;color:#705a2d;border-radius:12px;padding:11px 13px;margin-bottom:13px;font-size:13px}
 @media(max-width:850px){.v72-layout{grid-template-columns:1fr}.v72-day{min-height:60px;padding:5px 3px}.v72-count{font-size:9px}}
 `;document.head.appendChild(style);
 const baseRender=render;
 const pad=n=>String(n).padStart(2,'0');
 const dateKey=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
 const parseDate=s=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(String(s||'')))return null;const [y,m,d]=s.split('-').map(Number);const x=new Date(y,m-1,d);return x.getFullYear()===y&&x.getMonth()===m-1&&x.getDate()===d?x:null;};
 const monthState=()=>{if(!window.v72Month){const n=new Date();window.v72Month=new Date(n.getFullYear(),n.getMonth(),1);}return window.v72Month;};
 const events=()=>{
   const out=[];
   (db.cases||[]).forEach((x,i)=>{if(!x.archived&&parseDate(x.date))out.push({id:`session-${i}-${x.date}`,date:x.date,type:'session',title:'جلسة قضية',client:x.client,detail:[x.number&&'قضية '+x.number,x.court].filter(Boolean).join(' — ')});});
   (tasks()||[]).forEach((x,i)=>{if(parseDate(x.date)&&x.status!=='تم التنفيذ')out.push({id:`task-${i}-${x.date}-${x.task||''}`,date:x.date,type:'task',title:x.task||'مهمة إدارية',client:x.client,detail:[x.court,x.assignee&&'المسؤول: '+x.assignee].filter(Boolean).join(' — ')});});
   (db.announcements||[]).forEach((x,i)=>{const d=x.deliveryDate||x.session;if(!x.archived&&!x.delivered&&parseDate(d))out.push({id:`ad-${i}-${d}`,date:d,type:'ad',title:'متابعة إعلان رقم '+(x.number||'—'),client:x.client,detail:[x.court,x.bailiff&&'المحضر: '+x.bailiff].filter(Boolean).join(' — ')});});
   return out.sort((a,b)=>a.date.localeCompare(b.date)||a.type.localeCompare(b.type));
 };
 const fmt=d=>{const x=parseDate(d);return x?x.toLocaleDateString('ar-EG',{weekday:'long',day:'numeric',month:'long',year:'numeric'}):d;};
 function renderCalendar(){
   const month=monthState(), year=month.getFullYear(), m=month.getMonth(), first=new Date(year,m,1), start=new Date(year,m,1-first.getDay());
   const all=events(), todayKey=dateKey(new Date());
   if(!window.v72SelectedDate)window.v72SelectedDate=todayKey;
   const selected=window.v72SelectedDate;
   const dayNames=['الأحد','الإثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
   let cells='';
   for(let i=0;i<42;i++){
     const d=new Date(start.getFullYear(),start.getMonth(),start.getDate()+i), key=dateKey(d), items=all.filter(e=>e.date===key);
     const dots=items.slice(0,5).map(e=>`<i class="v72-dot ${e.type==='task'?'task':e.type==='ad'?'ad':''}"></i>`).join('');
     cells+=`<button class="v72-day ${d.getMonth()!==m?'muted':''} ${key===todayKey?'today':''} ${key===selected?'selected':''}" onclick="v72SelectDate('${key}')"><span class="v72-daynum">${d.getDate()}</span><div class="v72-dots">${dots}</div>${items.length?`<div class="v72-count">${items.length} موعد</div>`:''}</button>`;
   }
   const selectedEvents=all.filter(e=>e.date===selected);
   const upcoming=all.filter(e=>e.date>=todayKey).slice(0,8);
   const todayEvents=all.filter(e=>e.date===todayKey);
   const list=selectedEvents.length?selectedEvents.map(e=>`<div class="v72-event"><i class="v72-eventmark ${e.type==='task'?'task':e.type==='ad'?'ad':''}"></i><div><strong>${esc(e.title)}${e.client?' — '+esc(e.client):''}</strong><small>${esc(e.detail||'')}</small></div></div>`).join(''):'<div class="v72-empty">لا توجد مواعيد مسجلة في هذا اليوم.</div>';
   document.getElementById('app').innerHTML=`<div class="pagehead"><div><h1>الأجندة والتقويم الذكي</h1><div class="sub">عرض موحد للجلسات والمهام ومواعيد متابعة الإعلانات المسجلة بالمكتب.</div></div><div class="actions"><button class="btn light" onclick="v72EnableNotifications()">تفعيل تنبيهات المتصفح</button></div></div>
   ${todayEvents.length?`<div class="v72-alert">🔔 لديك اليوم ${todayEvents.length} موعد/مهمة تحتاج المتابعة. راجع تفاصيل اليوم في الأجندة.</div>`:''}
   <div class="v72-layout"><section class="v72-calendar"><div class="v72-head"><div class="v72-controls"><button class="btn light" onclick="v72MoveMonth(-1)">‹</button><div class="v72-month">${month.toLocaleDateString('ar-EG',{month:'long',year:'numeric'})}</div><button class="btn light" onclick="v72MoveMonth(1)">›</button></div><button class="btn light" onclick="v72GoToday()">اليوم</button></div><div class="v72-grid">${dayNames.map(x=>`<div class="v72-weekday">${x}</div>`).join('')}${cells}</div><div class="sub" style="margin-top:12px">🟡 جلسات　🔵 مهام　🔴 إعلانات — اضغط على أي يوم لعرض تفاصيله.</div></section>
   <section class="v72-list"><h3 style="margin:2px 0 5px;color:#17324d">مواعيد ${esc(fmt(selected))}</h3>${list}<hr style="border:0;border-top:1px solid #edf0f4;margin:14px 0"><h3 style="margin:0 0 8px;color:#17324d">أقرب المواعيد القادمة</h3>${upcoming.length?upcoming.map(e=>`<div class="v72-event"><i class="v72-eventmark ${e.type==='task'?'task':e.type==='ad'?'ad':''}"></i><div><strong>${esc(e.title)}${e.client?' — '+esc(e.client):''}</strong><small>${esc(fmt(e.date))} ${e.detail?' · '+esc(e.detail):''}</small></div></div>`).join(''):'<div class="v72-empty">لا توجد مواعيد قادمة مسجلة.</div>'}</section></div>`;
   document.getElementById('topTitle').textContent='الأجندة والتقويم الذكي';document.querySelectorAll('.nav button').forEach(b=>b.classList.toggle('active',b.dataset.page==='calendar'));
   notifyToday(todayEvents);
 }
 window.v72SelectDate=d=>{window.v72SelectedDate=d;renderCalendar();};
 window.v72MoveMonth=n=>{const m=monthState();window.v72Month=new Date(m.getFullYear(),m.getMonth()+n,1);renderCalendar();};
 window.v72GoToday=()=>{const n=new Date();window.v72Month=new Date(n.getFullYear(),n.getMonth(),1);window.v72SelectedDate=dateKey(n);renderCalendar();};
 window.v72EnableNotifications=async()=>{if(!('Notification'in window)){alert('المتصفح لا يدعم تنبيهات سطح المكتب.');return;}try{const p=await Notification.requestPermission();alert(p==='granted'?'تم تفعيل تنبيهات المتصفح. ستظهر تنبيهات مواعيد اليوم عند فتح البرنامج.': 'لم يتم منح إذن التنبيهات. يمكنك تفعيله من إعدادات الموقع في المتصفح.');}catch(e){alert('تعذر تفعيل التنبيهات في هذا المتصفح.');}};
 function notifyToday(items){
   if(!items.length||!('Notification'in window)||Notification.permission!=='granted')return;
   const key='maktaby_v72_notified_'+dateKey(new Date());if(localStorage.getItem(key))return;
   try{new Notification('مكتبي للمحاماة — مواعيد اليوم',{body:`لديك ${items.length} موعد/مهمة اليوم. افتح الأجندة لمراجعتها.`,icon:''});localStorage.setItem(key,'1');}catch(e){}
 }
 function addNav(){const nav=document.getElementById('nav');if(nav&&!nav.querySelector('[data-page="calendar"]')){const b=document.createElement('button');b.dataset.page='calendar';b.textContent='الأجندة والتقويم';nav.insertBefore(b,nav.querySelector('[data-page="cases"]')?.nextSibling||null);b.onclick=()=>{if(!currentUser)return;page='calendar';renderCalendar();};}}
 const oldRender=render;
 render=function(){addNav();if(page==='calendar'){renderCalendar();return;}oldRender();addNav();};
})();


/* V7.2.1 hotfix: reliable navigation to client fees page.
   Capture the click before older sidebar handlers can overwrite/intercept it. */
document.addEventListener('click',function(e){
  const b=e.target&&e.target.closest?e.target.closest('#nav [data-page="clientfees"]'):null;
  if(!b)return;
  e.preventDefault();e.stopImmediatePropagation();
  if(!currentUser)return;
  if(!canManageOffice()){alert('صفحة أتعاب الموكلين والتحصيل متاحة للمدير ومديرة المكتب فقط.');return;}
  page='clientfees';
  try{render();}
  catch(err){console.error('فتح صفحة الأتعاب',err);
    const app=document.getElementById('app');
    if(app)app.innerHTML='<div class="notice">تعذر فتح صفحة الأتعاب: '+esc(String(err&&err.message||err))+'</div>';
  }
},true);

/* V7.3 — unified client & power-of-attorney dossier; non-destructive linking */
(function(){
  const makeId=(prefix)=>prefix+'_'+(window.crypto&&crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+'_'+Math.random().toString(36).slice(2));
  function ensureStableIds(){
    let changed=false;
    db.clients=db.clients||[]; db.powerOfAttorneys=db.powerOfAttorneys||[];
    db.clients.forEach(c=>{if(!c.clientId){c.clientId=makeId('client');changed=true;}});
    db.powerOfAttorneys.forEach(p=>{if(!p.poaId){p.poaId=makeId('poa');changed=true;}});
    return changed;
  }
  ensureStableIds();
  try{localStorage.setItem(STORAGE_KEY,JSON.stringify(db));}catch(e){}

  const oldSharedPayload=sharedPayload;
  sharedPayload=function(){const p=oldSharedPayload();p.clients=(db.clients||[]).map(c=>({...c,clientId:c.clientId}));p.powerOfAttorneys=(db.powerOfAttorneys||[]).map(x=>({...x}));return p;};
  const oldEmployeePayload=employeePayload;
  employeePayload=function(){const p=oldEmployeePayload();p.clients=(db.clients||[]).map(c=>({...c,clientId:c.clientId}));p.powerOfAttorneys=(db.powerOfAttorneys||[]).map(x=>({...x}));return p;};

  const oldLoadCloud=loadCloudState;
  loadCloudState=async function(){
    await oldLoadCloud();
    // V8.5.4 ROOT-CAUSE GUARD: do not let this later wrapper mutate state,
    // upload IDs, or call render() if the inner load aborted because a modal
    // opened while Supabase requests were in flight.
    if(document.querySelector('#modal.show')){window.__maktabyCloudRefreshPending=true;return;}
    const changed=ensureStableIds();
    if(changed&&canManageOffice()) await saveCloudState();
    try{localStorage.setItem(STORAGE_KEY,JSON.stringify(db));}catch(e){}
    if(changed) render();
  };

  const norm=s=>String(s||'').normalize('NFKC').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[\s\-ـ]+/g,' ').trim().toLocaleLowerCase('ar');
  const clientById=id=>(db.clients||[]).find(c=>c.clientId===id);
  const linkedPoas=id=>(db.powerOfAttorneys||[]).filter(p=>p.clientId===id);

  window.linkPoaToClientV73=function(poaIndex){
    if(!canManageOffice()){alert('ربط التوكيلات بالموكلين متاح للمدير أو مديرة المكتب فقط.');return;}
    const p=db.powerOfAttorneys&&db.powerOfAttorneys[poaIndex];if(!p)return;
    const q=prompt('اكتب اسم الموكل للبحث عن ملفه.\nلن يتم الربط تلقائيًا حتى لا نربط توكيلاً بموكل غير صحيح:',p.name||'');
    if(q===null)return;
    const nq=norm(q);if(!nq){alert('اكتب اسمًا للبحث.');return;}
    const matches=(db.clients||[]).map((c,i)=>({c,i,score:norm(c.name)===nq?0:norm(c.name).includes(nq)?1:2})).filter(x=>x.score<2).sort((a,b)=>a.score-b.score||String(a.c.name).localeCompare(String(b.c.name),'ar')).slice(0,40);
    if(!matches.length){alert('لم يتم العثور على موكل مطابق. يمكنك إضافة الموكل أولاً ثم إعادة الربط.');return;}
    const menu=matches.map((x,i)=>`${i+1}) ${x.c.name}${x.c.phone?' — '+x.c.phone:''}${norm(x.c.name)===norm(p.name)?' (مطابقة اسم)':''}`).join('\n');
    const choice=Number(prompt('اختر رقم ملف الموكل الصحيح:\n'+menu,'1'))-1;
    if(!Number.isInteger(choice)||choice<0||choice>=matches.length)return;
    const target=matches[choice].c;
    if(p.clientId&&p.clientId!==target.clientId){const old=clientById(p.clientId);if(!confirm(`هذا التوكيل مرتبط حاليًا بالموكل: ${old?.name||'غير معروف'}. هل تريد نقله إلى ${target.name}؟`))return;}
    p.clientId=target.clientId;
    save();
    alert('تم ربط التوكيل بملف الموكل. لم يتم حذف أو تغيير أي بيانات في سجل التوكيلات.');
  };
  window.unlinkPoaFromClientV73=function(poaIndex){
    if(!canManageOffice())return;const p=db.powerOfAttorneys&&db.powerOfAttorneys[poaIndex];if(!p||!p.clientId)return;
    const c=clientById(p.clientId);if(!confirm(`إلغاء ربط التوكيل بملف ${c?.name||'الموكل'}؟\nسيظل التوكيل محفوظًا في سجل التوكيلات.`))return;
    delete p.clientId;save();
  };
  window.openLinkedClientV73=function(id){const c=clientById(id);if(c)openClientProfile(c.name);};

  // Replace the clients list with a unified, searchable client index.
  let clientsWorkerRenderSeqV73=0;
  renderClientsV54=async function(){
    const renderSeq=++clientsWorkerRenderSeqV73;
    ensureStableIds();
    const q=norm(window.clientSearchV54||'');
    const clients=Array.isArray(db.clients)?db.clients:[];
    const cases=Array.isArray(db.cases)?db.cases:[];
    const poas=Array.isArray(db.powerOfAttorneys)?db.powerOfAttorneys:[];

    // Build both indexes in one pass each. The former implementation scanned
    // every POA and every case again for every client (O(clients × records)).
    const poasByClient=new Map();
    for(const poa of poas){
      const key=poa?.clientId;
      if(!key)continue;
      if(!poasByClient.has(key))poasByClient.set(key,[]);
      poasByClient.get(key).push(poa);
    }
    const caseCountsByClientName=new Map();
    for(const item of cases){
      const key=String(item?.client||'');
      if(key)caseCountsByClientName.set(key,(caseCountsByClientName.get(key)||0)+1);
    }

    const candidates=clients.map((client,index)=>{
      const clientPoas=poasByClient.get(client.clientId)||[];
      const searchable=[client.name,client.phone,client.phone2,client.powerOfAttorneyNo,client.subject,
        ...clientPoas.flatMap(p=>[p.serial,p.name,p.poaNumber,p.year,p.office])];
      return {client,index,poas:clientPoas,caseCount:caseCountsByClientName.get(String(client.name||''))||0,searchText:norm(searchable.join(' '))};
    });
    const matchedIndexes=await window.MAKTABY_COMPUTE.search(candidates.map(x=>x.searchText),q);
    if(renderSeq!==clientsWorkerRenderSeqV73||page!=='clients')return;
    const matchedSet=new Set(matchedIndexes);
    const rows=candidates.filter((_,i)=>matchedSet.has(i));

    const htmlRows=rows.map(({client:c,index,poas:clientPoas,caseCount})=>{
      const linkedNumbers=clientPoas.slice(0,2).map(p=>p.poaNumber||('مسلسل '+p.serial)).join('، ');
      // The POA number is what people actually ask for, so it shows under the
      // client name in the list itself, without opening anything.
      const allNumbers=clientPoas.map(p=>String(p.poaNumber||'').trim()||('مسلسل '+String(p.serial??''))).filter(Boolean);
      const numbersLine=allNumbers.length?allNumbers.join(' • '):String(c.powerOfAttorneyNo||'').trim();
      const actions=canManageOffice()?`<button class="btn light" onclick="editClient(${index})">تعديل</button> <button class="btn danger" onclick="archiveClientV87(${index})">نقل للأرشيف</button>`:'—';
      return `<tr><td><button class="btn light" onclick="openClientProfileByIndexV54(${index})">${esc(c.name)}</button>${numbersLine?`<div class="muted" style="font-size:12px;margin-top:3px">توكيل: ${esc(numbersLine)}</div>`:''}</td><td>${esc(c.phone||'—')}</td><td>${clientPoas.length}</td><td>${esc(linkedNumbers||c.powerOfAttorneyNo||'—')}</td><td>${esc(c.subject||'—')}</td><td>${caseCount}</td><td><button class="btn goldbtn" onclick="openClientProfileByIndexV54(${index})">الملف الموحد</button></td><td>${actions}</td></tr>`;
    });
    $('#app').innerHTML=`<div class="pagehead"><div><h1>ملفات الموكلين الموحدة</h1><div class="sub">كل موكل في ملف رئيسي واحد. الحذف ينقل الملف إلى الأرشيف ولا يمسح القضايا أو التوكيلات المرتبطة.</div></div><div class="actions">${canManageOffice()?'<button class="btn light" onclick="page=\'archive\';render()">أرشيف المحذوفات</button><button class="btn goldbtn" onclick="openForm(\'client\')">+ إضافة موكل</button>':''}</div></div><div class="toolbar"><input class="search" type="search" placeholder="بحث بالاسم أو الهاتف أو رقم التوكيل أو مسلسل التوكيل..." value="${esc(window.clientSearchV54||'')}" oninput="window.clientSearchV54=this.value;scheduleSearchRender()"><span class="badge">${rows.length} ملف</span></div>${table(['اسم الموكل','الهاتف','التوكيلات المرتبطة','أرقام التوكيلات','موضوع الموكل','عدد القضايا','فتح الملف','الإجراءات'],htmlRows)}`;
    setV54Page('ملفات الموكلين','clients');
  };

  // Add a linked-POA section to the existing full client dossier.
  const oldProfile=renderClientProfileV54;
  renderClientProfileV54=async function(){
    await oldProfile();
    const c=(db.clients||[]).find(x=>x.name===selectedClientNameV54);if(!c)return;
    const app=$('#app');if(!app||app.querySelector('#clientPoaPanelV73'))return;
    const ps=linkedPoas(c.clientId).slice().sort((a,b)=>(Number(a.serial)||0)-(Number(b.serial)||0));
    window.copyPoaNumberV90=function(txt){try{navigator.clipboard.writeText(txt).then(()=>alert('تم نسخ رقم التوكيل: '+txt),()=>prompt('انسخ رقم التوكيل:',txt));}catch(_){prompt('انسخ رقم التوكيل:',txt);}};
    const poaRows=ps.map(p=>{const i=db.powerOfAttorneys.indexOf(p);return `<tr><td>${esc(p.serial??'—')}</td><td>${esc(p.name||'—')}</td><td><strong style="font-size:15px">${esc(p.poaNumber||'—')}</strong>${p.poaNumber?` <button class="btn light" onclick="copyPoaNumberV90(${JSON.stringify(String(p.poaNumber)).replace(/"/g,'&quot;')})">نسخ</button>`:''}</td><td>${esc(p.year||'—')}</td><td>${esc(p.office||'—')}</td><td>${(p.photos||[]).length}</td><td>${canManageOffice()?`<button class="btn light" onclick="unlinkPoaFromClientV73(${i})">إلغاء الربط</button>`:'—'}</td></tr>`;});
    const unlinked=(db.powerOfAttorneys||[]).filter(p=>{const lc=clientById(p.clientId);return (!p.clientId||!lc)&&norm(p.name)===norm(c.name);});
    const panel=document.createElement('section');panel.id='clientPoaPanelV73';panel.className='panel';panel.style.marginBottom='16px';
    const numsLine=ps.map(p=>String(p.poaNumber||'').trim()).filter(Boolean);
    panel.innerHTML=`<div class="pagehead"><div><h3>التوكيلات المرتبطة بالموكل</h3><div class="sub">التوكيلات المرتبطة بهذا الملف: ${ps.length}. كل سجل توكيل يظل مستقلًا حتى عند تكرار الرقم أو الاسم.</div>${numsLine.length?`<div style="margin-top:8px"><b style="font-size:14px">رقم التوكيل:</b> <span style="font-size:30px;font-weight:800;letter-spacing:1px;line-height:1.1">${esc(numsLine.join(' / '))}</span> <button class="btn light" onclick="copyPoaNumberV90(${JSON.stringify(numsLine.join(' / ')).replace(/"/g,'&quot;')})">نسخ الرقم</button></div>`:''}</div><div class="actions">${canManageOffice()?`<button class="btn goldbtn" onclick="page='poa';render()">فتح سجل التوكيلات لربط سجل</button>`:''}</div></div>${unlinked.length?`<div class="notice">وجدنا ${unlinked.length} سجل توكيل غير مرتبط بنفس اسم الموكل. راجعها واربط الصحيح يدويًا من سجل التوكيلات؛ لم نربطها تلقائيًا.</div>`:''}${ps.length?table(['المسلسل','اسم صاحب التوكيل','رقم التوكيل','التاريخ / السنة','مكتب التوثيق','المرفقات','الإجراء'],poaRows):'<div class="empty">لا توجد توكيلات مرتبطة بهذا الموكل حتى الآن. يمكنك ربطها من سجل التوكيلات.</div>'}`;
    app.appendChild(panel);
  };

  // Enhance the existing POA register with current client link status and a safe manual link action.
  const priorRender=render;
  // One screen, two tabs: the clients dossier and the POA register are the same
  // subject from two angles, so both pages now carry the same tab bar.
  const mkTabsBarV90=()=>{const nc=(db.clients||[]).length,np=(db.powerOfAttorneys||[]).length;
    return `<div id="mkClientsPoaTabsV90" class="toolbar" style="gap:8px;margin-bottom:12px;align-items:center"><button type="button" class="btn ${page==='clients'?'goldbtn':'light'}" onclick="page='clients';render()">العملاء (${nc})</button><button type="button" class="btn ${page==='poa'?'goldbtn':'light'}" onclick="page='poa';render()">التوكيلات (${np})</button><span class="muted" style="margin-inline-start:auto">شاشة واحدة — تبويبان</span></div>`;};
  render=function(){
    priorRender();
    if(page!=='poa')return;
    const tabsHost=$('#app');
    const tableEl=$('#app table');if(!tableEl)return;
    const head=tableEl.querySelector('thead tr');if(head&&!head.querySelector('[data-v73="client"]')){const th=document.createElement('th');th.dataset.v73='client';th.textContent='ملف الموكل';head.appendChild(th);}
    const q=norm(window.poaSearch||'');
    const visible=(db.powerOfAttorneys||[]).filter(x=>!q||[x.serial,x.name,x.poaNumber,x.year,x.office,x.notes].some(v=>norm(v).includes(q))).slice().sort((a,b)=>(Number(a.serial)||0)-(Number(b.serial)||0));
    [...tableEl.querySelectorAll('tbody tr')].forEach((tr,i)=>{
      const p=visible[i];if(!p||tr.querySelector('[data-v73="client"]'))return;
      const td=document.createElement('td');td.dataset.v73='client';const client=clientById(p.clientId);
      const nmClient=client||(db.clients||[]).find(x=>norm(x.name)===norm(p.name));
      const numCell=tr.cells[2];
      if(numCell&&nmClient&&!numCell.querySelector('[data-v90="nm"]')){const d2=document.createElement('div');d2.dataset.v90='nm';d2.className='muted';d2.style.cssText='font-size:11px;margin-top:2px;white-space:nowrap';d2.textContent='الموكل: '+nmClient.name;numCell.appendChild(d2);}
      if(client){td.innerHTML=`<button class="btn light" onclick="openLinkedClientV73(${JSON.stringify(client.clientId).replace(/"/g,'&quot;')})">${esc(client.name)}</button>${canManageOffice()?`<button class="btn light" style="margin-inline-start:4px" onclick="linkPoaToClientV73(${db.powerOfAttorneys.indexOf(p)})">تغيير</button>`:''}`;}
      else{
        // UI-only name fallback: records whose stored clientId no longer resolves are
        // still identifiable when the name matches a client. Nothing is written here;
        // the existing link action does the write when the office manager confirms.
        const byName=(db.clients||[]).find(x=>norm(x.name)===norm(p.name));
        if(byName){td.innerHTML=`<span class="pill open">مطابقة بالاسم</span> <button class="btn light" onclick="openLinkedClientV73(${JSON.stringify(byName.clientId).replace(/"/g,'&quot;')})">${esc(byName.name)}</button>${canManageOffice()?`<button class="btn goldbtn" style="margin-inline-start:4px" onclick="linkPoaToClientV73(${db.powerOfAttorneys.indexOf(p)})">ربط</button>`:''}`;}
        else td.innerHTML=`<span class="pill open">غير مربوط</span> ${canManageOffice()?`<button class="btn goldbtn" onclick="linkPoaToClientV73(${db.powerOfAttorneys.indexOf(p)})">ربط بموكل</button>`:''}`;
      }
      tr.appendChild(td);
    });
  };

  // Ensure any newly added clients and POAs receive stable identifiers before persistence.
  const oldSave=save;
  save=async function(){ensureStableIds();return oldSave();};
  console.info('MAKTABY V7.3 unified client/POA linking loaded');
})();


/* V7.4 — management reports, date filters, CSV export and print */
(function(){
 const escHtml=s=>typeof esc==='function'?esc(String(s??'')):String(s??'');
 const todayKey=()=>typeof today==='function'?today():new Date().toISOString().slice(0,10);
 function reportData(){
   const from=document.getElementById('rFrom')?.value||'';
   const to=document.getElementById('rTo')?.value||'';
   const inRange=d=>!!d&&(!from||d>=from)&&(!to||d<=to);
   const cases=[...(db.cases||[]),...(db.caseArchive||[])];
   const hearings=cases.filter(c=>inRange(c.date));
   const announcements=[...(db.announcements||[]),...(db.announcementArchive||[])];
   const ads=announcements.filter(a=>inRange(a.deliveryDate||a.receivedDate||a.session));
   const taskRows=(typeof tasks==='function'?tasks():db.tasks||[]).filter(t=>inRange(t.date));
   return {from,to,cases,hearings,announcements,ads,taskRows};
 }
 function renderReports(){
   if(!canManageOffice()){alert('التقارير الإدارية متاحة للمدير ومديرة المكتب فقط.');page='dashboard';render();return;}
   const d=reportData();
   const activeCases=(db.cases||[]).filter(c=>!c.archived);
   const doneCases=(db.caseArchive||[]).length;
   const pendingAds=(db.announcements||[]).filter(a=>!a.delivered&&!a.archived);
   const doneAds=(db.announcementArchive||[]).length;
   const openTasks=d.taskRows.filter(t=>t.status!=='تم التنفيذ');
   const doneTasks=d.taskRows.filter(t=>t.status==='تم التنفيذ');
   const lateTasks=d.taskRows.filter(t=>t.status==='متأخر');
   const courtMap={};d.hearings.forEach(c=>{const k=c.court||'غير محدد';courtMap[k]=(courtMap[k]||0)+1;});
   const courtRows=Object.entries(courtMap).sort((a,b)=>b[1]-a[1]).slice(0,10);
   const clientRows=(db.clients||[]).map(c=>({name:c.name,count:d.hearings.filter(x=>x.client===c.name).length})).filter(x=>x.count).sort((a,b)=>b.count-a.count).slice(0,10);
   const metric=(label,value,sub='')=>`<div class="card"><div class="statlabel">${label}</div><div class="statnum gold">${value}</div><div class="sub">${sub}</div></div>`;
   const from=d.from||'—',to=d.to||'—';
   document.getElementById('app').innerHTML=`<div class="pagehead"><div><h1>مركز التقارير والإحصائيات</h1><div class="sub">مؤشرات تشغيلية للمكتب وفق البيانات المسجلة. اختر فترة التقرير ثم اطبع أو صدّر النتائج.</div></div><div class="actions"><button class="btn light" onclick="window.print()">طباعة التقرير</button><button class="btn goldbtn" onclick="exportReportsV74()">تصدير CSV</button></div></div>
   <section class="panel" style="margin-bottom:14px"><div class="toolbar"><label>من <input id="rFrom" type="date" value="${escHtml(d.from)}"></label><label>إلى <input id="rTo" type="date" value="${escHtml(d.to)}"></label><button class="btn goldbtn" onclick="renderReportsV74()">تحديث التقرير</button><button class="btn light" onclick="document.getElementById('rFrom').value='';document.getElementById('rTo').value='';renderReportsV74()">كل الفترات</button></div><div class="sub">الفترة الحالية: ${escHtml(from)} إلى ${escHtml(to)}. مؤشرات الأرصدة الحالية مستقلة عن فلتر الفترة.</div></section>
   <div class="stats">${metric('إجمالي الموكلين',(db.clients||[]).length,'ملفات الموكلين')}${metric('القضايا النشطة',activeCases.length,'القضايا الموجودة حاليًا')}${metric('القضايا المؤرشفة',doneCases,'القضايا المنتهية / المؤرشفة')}${metric('جلسات داخل الفترة',d.hearings.length,'حسب تاريخ الجلسة المسجل')}${metric('إعلانات لم تستلم',pendingAds.length,'الرصيد الحالي')}${metric('إعلانات مؤرشفة',doneAds,'تم إثبات استلامها')}${metric('مهام مفتوحة داخل الفترة',openTasks.length,'غير مكتملة')}${metric('مهام متأخرة داخل الفترة',lateTasks.length,'تحتاج متابعة')}</div>
   <div class="grid"><section class="panel"><h3>حركة الجلسات حسب المحكمة</h3>${table(['المحكمة / الدائرة','عدد الجلسات'],courtRows.map(x=>`<tr><td>${escHtml(x[0])}</td><td>${x[1]}</td></tr>`))}</section><section class="panel"><h3>أكثر الموكلين جلسات خلال الفترة</h3>${table(['الموكل','عدد الجلسات'],clientRows.map(x=>`<tr><td>${escHtml(x.name)}</td><td>${x.count}</td></tr>`))}</section></div>
   <div class="grid" style="margin-top:14px"><section class="panel"><h3>ملخص المهام داخل الفترة</h3>${table(['المؤشر','العدد'],[['مهام مسجلة',d.taskRows.length],['مكتملة',doneTasks.length],['مفتوحة',openTasks.length],['متأخرة',lateTasks.length]].map(x=>`<tr><td>${x[0]}</td><td>${x[1]}</td></tr>`))}</section><section class="panel"><h3>ملخص الإعلانات داخل الفترة</h3>${table(['المؤشر','العدد'],[['إعلانات ضمن الفترة',d.ads.length],['قيد المتابعة حاليًا',pendingAds.length],['مؤرشفة / مستلمة إجمالًا',doneAds]].map(x=>`<tr><td>${x[0]}</td><td>${x[1]}</td></tr>`))}</section></div>
   <div class="notice" style="margin-top:14px">تنبيه: التقرير يعتمد على التواريخ المسجلة حاليًا (تاريخ الجلسة / التسليم / المهمة)، ولا يستنتج تاريخ فتح القضية أو تاريخ إنشاء الموكل إذا لم يكن محفوظًا في السجل. لا يتضمن هذا الإصدار تسوية مالية أو حساب أرباح.</div>`;
   document.getElementById('topTitle').textContent='مركز التقارير والإحصائيات';document.querySelectorAll('.nav button').forEach(b=>b.classList.toggle('active',b.dataset.page==='reports'));
 }
 window.renderReportsV74=renderReports;
 window.exportReportsV74=function(){
   const d=reportData();const rows=[['نوع التقرير','التاريخ','الموكل','رقم القضية/الإعلان','المحكمة','الحالة/القرار']];
   d.hearings.forEach(c=>rows.push(['جلسة',c.date||'',c.client||'',c.number||'',c.court||'',c.result||'']));
   d.ads.forEach(a=>rows.push(['إعلان',a.deliveryDate||a.receivedDate||a.session||'',a.client||'',a.number||'',a.court||'',a.status||(a.delivered?'تم الاستلام':'قيد الإعلان')]));
   d.taskRows.forEach(t=>rows.push(['مهمة',t.date||'',t.client||'',t.task||'',t.court||'',t.status||'']));
   const csv='\ufeff'+rows.map(r=>r.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(',')).join('\r\n');
   const blob=new Blob([csv],{type:'text/csv;charset=utf-8;'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='Maktaby_Reports_'+todayKey()+'.csv';document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);
 };
 const nav=document.getElementById('nav');
 if(nav&&!nav.querySelector('[data-page="reports"]')){const b=document.createElement('button');b.dataset.page='reports';b.textContent='التقارير والإحصائيات';const anchor=nav.querySelector('[data-page="employees"]')||nav.querySelector('[data-page="tasks"]');if(anchor)anchor.insertAdjacentElement('afterend',b);else nav.appendChild(b);b.onclick=()=>{if(!currentUser)return;if(!canManageOffice()){alert('التقارير الإدارية متاحة للمدير ومديرة المكتب فقط.');return;}page='reports';renderReports();};}
 const prev=render;render=function(){if(page==='reports'){renderReports();return;}prev();};
})();


/* V7.4.2 dashboard alert panel removed: alerts are displayed only in the permanent sidebar box. */

