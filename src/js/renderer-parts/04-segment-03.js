/* ===== Legacy UI segment 03 (preserved order) ===== */

/* CRM PRO is isolated in maktaby-crm.js and loaded on first navigation. */

/* V6.9 — ASCII-safe storage keys for Arabic filenames + company custody ledger */
(function(){
 const priorRender=render;
 const fmt=n=>moneyV54(Number(n)||0);
 const escx=s=>esc(String(s??''));
 function custodyTotals(id){const rows=(db.companyCustodyTransactions||[]).filter(x=>x.companyId===id);return {in:rows.filter(x=>x.type==='credit').reduce((a,x)=>a+(+x.amount||0),0),out:rows.filter(x=>x.type==='debit').reduce((a,x)=>a+(+x.amount||0),0),rows};}
 async function saveCustodies(){
   await persistFinancialStateAtomic(db,'تعذر حفظ العهد');
 }
 window.addCompanyCustodyV673=async()=>{
   if(!canManageOffice())return;const name=prompt('اسم الشركة صاحبة العهدة:');if(!name||!name.trim())return;
   const amount=Number(prompt('قيمة العهدة الافتتاحية بالجنيه (اكتب 0 إذا لم يتم تسليم مبلغ الآن):','0'));
   if(!Number.isFinite(amount)||amount<0){alert('أدخل مبلغًا صحيحًا.');return;}
   db.companyCustodies=db.companyCustodies||[];db.companyCustodyTransactions=db.companyCustodyTransactions||[];
   const c={id:'co-'+(globalThis.crypto?.randomUUID?.()||Date.now()+'-'+Math.random().toString(36).slice(2)),name:name.trim(),createdAt:new Date().toISOString(),active:true};db.companyCustodies.push(c);
   if(amount>0)db.companyCustodyTransactions.push({id:'ct-'+(globalThis.crypto?.randomUUID?.()||Date.now()+'-'+Math.random().toString(36).slice(2)),companyId:c.id,companyName:c.name,type:'credit',amount,date:today(),description:'عهدة افتتاحية',createdBy:currentUser.name});
   try{await saveCustodies();renderOfficeAccountsV54();alert('تم إنشاء عهدة الشركة.');}catch(e){alert('تعذر حفظ عهدة الشركة: '+e.message);}
 };
 window.addCompanyCustodyFundsV673=async(id)=>{
   if(!canManageOffice())return;const c=(db.companyCustodies||[]).find(x=>x.id===id);if(!c)return;
   const amount=Number(prompt('قيمة المبلغ المضاف لعهدة '+c.name+':','0'));if(!Number.isFinite(amount)||amount<=0){alert('أدخل مبلغًا أكبر من صفر.');return;}
   const description=prompt('بيان تغذية العهدة:','إضافة عهدة')||'إضافة عهدة';
   db.companyCustodyTransactions.push({id:'ct-'+(globalThis.crypto?.randomUUID?.()||Date.now()+'-'+Math.random().toString(36).slice(2)),companyId:id,companyName:c.name,type:'credit',amount,date:today(),description,createdBy:currentUser.name});
   try{await saveCustodies();renderOfficeAccountsV54();}catch(e){alert('تعذر الحفظ: '+e.message);}
 };
 window.addCompanyCustodyExpenseV673=async(id)=>{
   if(!canManageOffice())return;const c=(db.companyCustodies||[]).find(x=>x.id===id);if(!c)return;
   const bal=custodyTotals(id),remaining=bal.in-bal.out;
   const amount=Number(prompt('المبلغ المصروف من عهدة '+c.name+' (الرصيد الحالي '+fmt(remaining)+'):','0'));
   if(!Number.isFinite(amount)||amount<=0){alert('أدخل مبلغًا أكبر من صفر.');return;}if(amount>remaining){alert('المبلغ أكبر من الرصيد المتاح في العهدة.');return;}
   const category=prompt('بند المصروف (انتقالات، رسوم، طباعة، مشتريات...):','مصروفات متنوعة');if(category===null)return;
   const description=prompt('تفاصيل المصروف:','');if(description===null)return;
   const date=prompt('تاريخ المصروف YYYY-MM-DD:',today())||today();
   db.companyCustodyTransactions.push({id:'ct-'+(globalThis.crypto?.randomUUID?.()||Date.now()+'-'+Math.random().toString(36).slice(2)),companyId:id,companyName:c.name,type:'debit',amount,date,category,description,createdBy:currentUser.name,documents:[]});
   try{await saveCustodies();renderOfficeAccountsV54();alert('تم تسجيل المصروف وخصمه من عهدة الشركة.');}catch(e){alert('تعذر الحفظ: '+e.message);}
 };
 window.uploadCompanyCustodyDocV673=async(id,transactionId,input)=>{
   if(!canManageOffice())return;const file=input?.files?.[0];if(!file)return;if(file.size>10*1024*1024){alert('الحد الأقصى 10 ميجابايت.');return;}
   const c=(db.companyCustodies||[]).find(x=>x.id===id);if(!c)return;
   const ext=(file.name.match(/\.([A-Za-z0-9]{1,10})$/)||[])[1]?.toLowerCase()||'bin';const path=`company-custodies/${crypto.randomUUID()}/${crypto.randomUUID()}.${ext}`;
   try{
     const {error}=await sb.storage.from('client-documents').upload(path,file,{contentType:file.type||'application/octet-stream',upsert:false});
     if(error){if(/mime type .* not supported|mime type.*not supported/i.test(error.message||''))throw new Error('نوع الملف غير مسموح به في إعدادات Bucket client-documents. أضف MIME type للملف في Supabase Storage.');throw new Error(error.message+' (Bucket: client-documents)');}
     const doc={id:'doc-'+Date.now(),file_name:file.name,storage_path:path,mime_type:file.type||'application/octet-stream',size_bytes:file.size,uploaded_at:new Date().toISOString(),uploaded_by:currentUser.name};
     if(transactionId){const t=(db.companyCustodyTransactions||[]).find(x=>x.id===transactionId);if(t)t.documents=[...(t.documents||[]),doc];}
     else c.documents=[...(c.documents||[]),doc];
     await saveCustodies();renderOfficeAccountsV54();alert('تم رفع المستند وربطه بالعهدة.');
   }catch(e){alert('فشل رفع مستند العهدة: '+e.message+' — أرسل لي نص الخطأ أو صورة منه حتى أحدد هل المشكلة من الـ Bucket أم صلاحيات التخزين.');}
   finally{if(input)input.value='';}
 };
 window.openCompanyCustodyDocV673=async(path,name)=>{try{const {data,error}=await sb.storage.from('client-documents').createSignedUrl(path,300,{download:name||true});if(error)throw error;window.open(data.signedUrl,'_blank','noopener');}catch(e){alert('تعذر فتح المستند: '+e.message);}};
 window.finishCompanyCustodyV674=async(id)=>{
   if(!canManageOffice())return;const c=(db.companyCustodies||[]).find(x=>x.id===id);if(!c)return;
   const t=custodyTotals(id),balance=t.in-t.out;
   if(Math.abs(balance)>0.00001&&!confirm('رصيد العهدة الحالي '+fmt(balance)+' جنيه. هل تريد إنهاءها وأرشفتها بهذا الرصيد؟'))return;
   if(Math.abs(balance)<=0.00001&&!confirm('تأكيد إنهاء عهدة '+c.name+' ونقلها إلى الأرشيف؟'))return;
   const before={...c};c.active=false;c.status='finished';c.finishedAt=new Date().toISOString();c.finishedBy=currentUser.name;c.finalBalance=balance;
   db.companyCustodyArchive=db.companyCustodyArchive||[];db.companyCustodyArchive=db.companyCustodyArchive.filter(x=>x.id!==id);db.companyCustodyArchive.unshift({...c});
   try{await saveCustodies();renderOfficeAccountsV54();alert('تم إنهاء العهدة ونقلها إلى الأرشيف مع الاحتفاظ بكل الحركات والمستندات.');}catch(e){Object.assign(c,before);db.companyCustodyArchive=db.companyCustodyArchive.filter(x=>x.id!==id);alert('تعذر حفظ إنهاء العهدة: '+e.message);}
 };
 window.deleteCompanyCustodyV674=async(id)=>{
   if(!canManageOffice())return;const c=(db.companyCustodies||[]).find(x=>x.id===id);if(!c)return;
   const hasTx=(db.companyCustodyTransactions||[]).some(x=>x.companyId===id);
   const hasDocs=(c.documents||[]).length>0||(db.companyCustodyTransactions||[]).some(x=>x.companyId===id&&(x.documents||[]).length>0);
   if(hasTx||hasDocs){alert('لا يمكن حذف عهدة لها حركات أو مستندات حتى لا تضيع السجلات المالية. استخدم «إنهاء وأرشفة» بدلًا من ذلك.');return;}
   if(!confirm('حذف العهدة الفارغة '+c.name+' نهائيًا؟'))return;
   const before={...c};c.active=false;c.deleted=true;c.deletedAt=new Date().toISOString();
   try{await saveCustodies();renderOfficeAccountsV54();alert('تم حذف العهدة الفارغة.');}catch(e){Object.assign(c,before);alert('تعذر حذف العهدة: '+e.message);}
 };
 window.restoreCompanyCustodyV674=async(id)=>{
   if(!canManageOffice())return;const c=(db.companyCustodyArchive||[]).find(x=>x.id===id);if(!c)return;
   if(!confirm('إعادة عهدة '+c.name+' إلى العهد النشطة؟'))return;
   const archivedCopy={...c};db.companyCustodyArchive=db.companyCustodyArchive.filter(x=>x.id!==id);db.companyCustodies=db.companyCustodies||[];const existing=db.companyCustodies.find(x=>x.id===id),existingBefore=existing?{...existing}:null;c.active=true;c.status='active';delete c.deleted;delete c.deletedAt;delete c.finishedAt;delete c.finishedBy;if(existing)Object.assign(existing,c);else db.companyCustodies.push(c);
   try{await saveCustodies();renderOfficeAccountsV54();}catch(e){if(existing)Object.assign(existing,existingBefore);else db.companyCustodies=db.companyCustodies.filter(x=>x.id!==id);db.companyCustodyArchive.unshift(archivedCopy);alert('تعذر استعادة العهدة: '+e.message);}
 };
 window.exportCompanyCustodyV673=id=>{
   const c=(db.companyCustodies||[]).find(x=>x.id===id)||(db.companyCustodyArchive||[]).find(x=>x.id===id);if(!c)return;const rows=(db.companyCustodyTransactions||[]).filter(x=>x.companyId===id).sort((a,b)=>String(a.date).localeCompare(String(b.date)));
   const data=[['التاريخ','نوع الحركة','الشركة','البند','التفاصيل','إضافة','مصروف','الرصيد']];let balance=0;rows.forEach(x=>{balance+=(x.type==='credit'?1:-1)*(+x.amount||0);data.push([x.date,x.type==='credit'?'إضافة عهدة':'مصروف',c.name,x.category||'',x.description||'',x.type==='credit'?x.amount:'',x.type==='debit'?x.amount:'',balance]);});
   const csv='\ufeff'+data.map(r=>r.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(',')).join('\r\n');const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));a.download='عهدة-'+c.name+'-'+today()+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
 };
 function makeAccountsSectionsCollapsibleV10(){
   const app=document.getElementById('app');if(!app||app.dataset.accountsGrouped==='1')return;
   // Split the combined monthly details into independent incoming and expense panels.
   const detail=[...app.querySelectorAll(':scope > section.panel')].find(x=>/تفاصيل حركة الشهر/.test(x.textContent||''));
   if(detail){
     const hs=[...detail.querySelectorAll('h4')];
     if(hs.length>=2){
       const make=(title,heading)=>{const panel=document.createElement('section');panel.className='panel';panel.style.marginBottom='12px';const h=document.createElement('h3');h.textContent=title;panel.appendChild(h);let n=heading;while(n){const next=n.nextSibling;panel.appendChild(n);if(n.tagName==='H4'&&n!==heading)break;n=next;}return panel;};
       const income=make('الوارد',hs[0]);const expenses=make('المصروفات',hs[1]);detail.replaceWith(income,expenses);
     }
   }
   const panels=[...app.querySelectorAll(':scope > section.panel')];
   const labelFor=panel=>{const h=panel.querySelector('h3,h4');const t=(h?.textContent||'').trim();if(/طلبات مصروفات/.test(t))return 'طلبات المصروفات المعلقة';if(/أرصدة الموظفين/.test(t))return 'عهد الموظفين';if(/الالتزامات الثابتة/.test(t))return 'الالتزامات';if(/عهدة الشركات/.test(t))return 'عهد الشركات';if(/^الوارد/.test(t))return 'الوارد';if(/^المصروفات/.test(t))return 'المصروفات';return t||'تفاصيل الحسابات';};
   panels.forEach((panel,i)=>{if(panel.dataset.accountsAccordion==='1')return;const title=labelFor(panel);if(!title)return;const wrap=document.createElement('section');wrap.className='panel maktaby-account-accordion';wrap.style.cssText='margin:10px 0;padding:0;overflow:hidden';const btn=document.createElement('button');btn.type='button';btn.className='btn light';btn.style.cssText='width:100%;display:flex;justify-content:space-between;align-items:center;padding:15px 18px;border:0;border-radius:10px;font-weight:700';btn.innerHTML=`<span>${title}</span><span aria-hidden="true">＋</span>`;const body=document.createElement('div');body.hidden=true;body.style.padding='0 14px 14px';panel.parentNode.insertBefore(wrap,panel);wrap.append(btn,body);body.appendChild(panel);panel.dataset.accountsAccordion='1';btn.setAttribute('aria-expanded','false');btn.addEventListener('click',()=>{body.hidden=!body.hidden;btn.setAttribute('aria-expanded',String(!body.hidden));btn.lastElementChild.textContent=body.hidden?'＋':'−';});});
   app.dataset.accountsGrouped='1';
 }
 const oldAccountsRender=renderOfficeAccountsV54;
 renderOfficeAccountsV54=function(){
   oldAccountsRender();if(!canManageOffice())return;
   const companies=(db.companyCustodies||[]).filter(c=>c.active!==false&&!c.deleted&&c.status!=='finished'),archived=db.companyCustodyArchive||[],tx=db.companyCustodyTransactions||[];
   const html=`<section class="panel" style="margin:18px 0"><div class="pagehead"><div><h3>عهدة الشركات</h3><div class="sub">عهدة مستقلة لكل شركة، مع تسجيل التغذية والمصروفات والمستندات وتصدير كشف تفصيلي.</div></div><button class="btn goldbtn" onclick="addCompanyCustodyV673()">+ إضافة شركة / عهدة</button></div>
   ${companies.length?companies.map(c=>{const t=custodyTotals(c.id),balance=t.in-t.out;const docs=c.documents||[];return `<div class="panel" style="margin:12px 0;border:1px solid var(--line)"><div class="pagehead"><div><h4 style="margin:0">${escx(c.name)}</h4><div class="sub">إجمالي العهدة: ${fmt(t.in)} — المصروف: ${fmt(t.out)} — الرصيد: <b>${fmt(balance)}</b></div></div><div class="actions"><button class="btn light" onclick="addCompanyCustodyFundsV673('${c.id}')">+ تغذية العهدة</button><button class="btn goldbtn" onclick="addCompanyCustodyExpenseV673('${c.id}')">+ تسجيل مصروف</button><button class="btn light" onclick="exportCompanyCustodyV673('${c.id}')">تصدير كشف</button><button class="btn light" onclick="finishCompanyCustodyV674('${c.id}')">إنهاء وأرشفة</button><button class="btn danger" onclick="deleteCompanyCustodyV674('${c.id}')">حذف</button></div></div>
   <div class="toolbar"><label>مستند عام للعهدة:</label><input type="file" accept="image/*,.pdf,.doc,.docx,.xls,.xlsx" onchange="uploadCompanyCustodyDocV673('${c.id}',null,this)"></div>
   ${docs.length?'<h5>مستندات العهدة</h5>'+table(['المستند','تاريخ الرفع','فتح'],docs.map(d=>`<tr><td>${escx(d.file_name)}</td><td>${escx(String(d.uploaded_at||'').slice(0,10))}</td><td><button class="btn light" onclick="openCompanyCustodyDocV673('${escx(d.storage_path)}','${escx(d.file_name)}')">فتح</button></td></tr>`)):''}
   <h5>حركة العهدة</h5>${table(['التاريخ','الحركة','البند','التفاصيل','إضافة','مصروف','المرفقات'],t.rows.sort((a,b)=>String(b.date).localeCompare(String(a.date))).map(x=>`<tr><td>${escx(x.date)}</td><td>${x.type==='credit'?'تغذية عهدة':'مصروف'}</td><td>${escx(x.category||'—')}</td><td>${escx(x.description||'—')}</td><td>${x.type==='credit'?fmt(x.amount):'—'}</td><td>${x.type==='debit'?fmt(x.amount):'—'}</td><td>${(x.documents||[]).map(d=>`<button class="btn light" onclick="openCompanyCustodyDocV673('${escx(d.storage_path)}','${escx(d.file_name)}')">${escx(d.file_name)}</button>`).join(' ')||'—'} ${x.type==='debit'?`<input type="file" style="max-width:170px" onchange="uploadCompanyCustodyDocV673('${c.id}','${x.id}',this)">`:''}</td></tr>`))}</div>`}).join(''):'<div class="empty">لم تتم إضافة شركات حتى الآن.</div>'}<section style="margin-top:18px"><h3>أرشيف عهد الشركات</h3>${archived.length?table(['الشركة','تاريخ الإنهاء','الرصيد الختامي','كشف الحركات','الإجراء'],archived.map(c=>`<tr><td>${escx(c.name)}</td><td>${escx(String(c.finishedAt||'').slice(0,10))}</td><td>${fmt(c.finalBalance||0)}</td><td><button class="btn light" onclick="exportCompanyCustodyV673('${c.id}')">تصدير كشف</button></td><td><button class="btn light" onclick="restoreCompanyCustodyV674('${c.id}')">استعادة</button></td></tr>`)):'<div class="empty">لا توجد عهد منتهية في الأرشيف.</div>'}</section></section>`;
   $('#app').insertAdjacentHTML('beforeend',html);
   makeAccountsSectionsCollapsibleV10();
 };
 render=function(){priorRender();const c=document.querySelector('[data-page="clients"]');if(c)c.textContent='العملاء';const e=document.querySelector('[data-page="employees"]');if(e)e.textContent='شركاء النجاح';};
})();


/* مكتبي للمحاماة V6.9 — سجل التوكيلات واستيراد Excel */
let editingPoaIndex = null;
(function(){
  db.powerOfAttorneys = db.powerOfAttorneys || [];
  db.meta = db.meta || {};
  const originalSharedPayload = sharedPayload;
  sharedPayload = function(){ const p=originalSharedPayload(); p.powerOfAttorneys=db.powerOfAttorneys||[]; return p; };
  const originalEmployeePayload = employeePayload;
  employeePayload = function(){ const p=originalEmployeePayload(); p.powerOfAttorneys=db.powerOfAttorneys||[]; return p; };
  const originalLoadCloudState = loadCloudState;
  loadCloudState = async function(){
    await originalLoadCloudState();
    // V8.5.4: an outer legacy wrapper must also honor the modal lock.
    // The inner cloud loader can safely abort after a network wait, but this
    // wrapper used to continue its post-load work while a form was open.
    if(document.querySelector('#modal.show')){window.__maktabyCloudRefreshPending=true;return;}
    db.powerOfAttorneys=db.powerOfAttorneys||[];
    db.meta=db.meta||{};
    // No embedded seed import. Existing local/cloud records remain as loaded.

  };
  const nav=document.querySelector('.nav');
  if(nav && !nav.querySelector('[data-page="poa"]')){
    const b=document.createElement('button');b.type='button';b.dataset.page='poa';b.textContent='التوكيلات';nav.insertBefore(b,nav.querySelector('[data-page="tasks"]'));
    b.onclick=()=>{if(!currentUser)return;page='poa';render();};
  }
  const oldRender=render;
  render=function(){
    if(page!=='poa'){oldRender();return;}
    db.powerOfAttorneys=db.powerOfAttorneys||[];
    const q=(window.poaSearch||'').trim().toLocaleLowerCase('ar');
    const list=db.powerOfAttorneys.filter(x=>!q||[x.serial,x.name,x.poaNumber,x.year,x.office,x.notes].some(v=>String(v??'').toLocaleLowerCase('ar').includes(q)))
      .slice().sort((a,b)=>(Number(a.serial)||0)-(Number(b.serial)||0));
    const nextSerial=db.powerOfAttorneys.reduce((m,x)=>Math.max(m,Number(x.serial)||0),0)+1;
    // Speed: the register renders a page of rows instead of all of them.
    // Building all 1070 rows produced a 561 KB innerHTML block (~125 ms of parsing).
    const poaLimit=Math.max(100,Number(window.poaLimit)||200);
    const shown=list.slice(0,poaLimit);
    const rows=shown.map(x=>{
      const i=db.powerOfAttorneys.indexOf(x), photos=x.photos||[];
      return `<tr><td>${esc(String(x.serial??''))}</td><td><strong>${esc(x.name||'—')}</strong></td><td>${esc(x.poaNumber||'—')}</td><td>${esc(x.year||'—')}</td><td>${esc(x.office||'—')}</td><td>${esc(x.notes||'—')}</td><td>${photos.length}</td><td class="actions-cell">${canManageOffice()?`<button class="btn light" onclick="editPoaV69(${i})">تعديل</button><button class="btn danger" onclick="archivePoaV87(${i})">حذف</button><button class="btn light" onclick="document.getElementById('poaPhoto_${i}').click()">رفع صورة</button><input id="poaPhoto_${i}" type="file" accept="image/*,application/pdf" style="display:none" onchange="uploadPoaPhotoV69(${i},this)">`:''}${photos.length?`<button class="btn light" onclick="viewPoaPhotosV69(${i})">عرض المرفقات</button>`:''}</td></tr>`;
    });
    $('#app').innerHTML=`<div class="pagehead"><div><h1>سجل التوكيلات</h1><div class="sub">قاعدة بيانات التوكيلات — ${db.powerOfAttorneys.length.toLocaleString('en-US')} سجل، مع الاحتفاظ بتكرار أرقام المسلسل كسجلات مستقلة.</div></div>${canManageOffice()?`<button class="btn goldbtn" onclick="addPoaV69(${nextSerial})">+ إضافة توكيل</button>`:''}</div><div class="toolbar" style="margin-bottom:12px"><input class="search" type="search" placeholder="ابحث بالاسم أو رقم التوكيل أو السنة أو مكتب التوثيق..." value="${esc(window.poaSearch||'')}" oninput="window.poaSearch=this.value;window.poaLimit=200;scheduleSearchRender()"><span class="badge">نتائج البحث: ${list.length}</span><button class="btn light" onclick="exportPoaCsvV69()">تصدير كشف CSV</button></div>${table(['المسلسل','الاسم','رقم التوكيل','السنة / التاريخ','مكتب التوثيق','ملاحظات','المرفقات','الإجراءات'],rows)}${list.length>shown.length?`<div style="margin:14px 0;text-align:center"><button class="btn light" type="button" onclick="window.poaLimit=${poaLimit+300};render()">عرض المزيد (${(list.length-shown.length).toLocaleString('en-US')} متبقي)</button></div>`:''}`;
    $('#topTitle').textContent='التوكيلات';
    document.querySelectorAll('.nav button').forEach(b=>b.classList.toggle('active',b.dataset.page==='poa'));
  };
  function openPoaEditorV11(index,serial){
    if(!canManageOffice())return;
    const existing=Number.isInteger(index)?db.powerOfAttorneys[index]:null;
    if(Number.isInteger(index)&&!existing)return;
    document.getElementById('maktabyPoaEditorV11')?.remove();
    const clients=(db.clients||[]).filter(c=>c&&String(c.name||'').trim());
    const client=existing?.clientId?clients.find(c=>c.clientId===existing.clientId):null;
    const overlay=document.createElement('div');overlay.id='maktabyPoaEditorV11';overlay.className='modal show';overlay.style.zIndex='10020';
    overlay.innerHTML=`<div class="dialog" style="max-width:680px;width:min(94vw,680px);max-height:90vh;overflow:auto"><div class="dialoghead"><h2>${existing?'تعديل بيانات التوكيل':'إضافة توكيل جديد'}</h2><button type="button" class="btn light" data-close>إغلاق</button></div><form id="maktabyPoaFormV11"><div class="formgrid"><div class="field"><label>رقم المسلسل</label><input name="serial" type="number" step="1" min="0" value="${esc(String(existing?.serial??serial??''))}" required><small class="muted">يمكن تغيير المسلسل يدويًا، ويسمح النظام بتكرار أرقام المسلسل كما في السجلات الحالية.</small></div><div class="field"><label>اسم صاحب التوكيل / الموكل</label><input name="name" type="text" list="maktabyPoaClientListV11" value="${esc(existing?.name||'')}" maxlength="200" autocomplete="off" required placeholder="اكتب الاسم لتظهر أسماء العملاء"><datalist id="maktabyPoaClientListV11">${clients.map(c=>`<option value="${esc(c.name)}"></option>`).join('')}</datalist><small class="muted">عند اختيار اسم عميل مسجل سيتم ربط التوكيل بملفه تلقائيًا.</small></div><div class="field"><label>رقم التوكيل</label><input name="poaNumber" value="${esc(existing?.poaNumber||'')}" maxlength="100"></div><div class="field"><label>السنة أو تاريخ التوكيل</label><input name="year" value="${esc(existing?.year||'')}" maxlength="80"></div><div class="field"><label>مكتب التوثيق</label><input name="office" value="${esc(existing?.office||'')}" maxlength="160"></div><div class="field"><label>ملاحظات</label><input name="notes" value="${esc(existing?.notes||'')}" maxlength="500"></div></div><div class="actions" style="justify-content:flex-end;margin-top:16px"><button type="button" class="btn light" data-close>إلغاء</button><button type="submit" class="btn goldbtn">${existing?'حفظ التعديلات':'حفظ التوكيل'}</button></div></form></div>`;
    document.body.appendChild(overlay);
    overlay.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>overlay.remove()));
    overlay.addEventListener('click',e=>{if(e.target===overlay)overlay.remove();});
    overlay.querySelector('form').addEventListener('submit',async e=>{
      e.preventDefault();const fd=new FormData(e.currentTarget);const rawSerial=String(fd.get('serial')||'').trim();const n=Number(rawSerial);const name=String(fd.get('name')||'').trim();
      if(!rawSerial||!Number.isSafeInteger(n)||n<0){alert('أدخل رقم مسلسل صحيحًا.');return;}
      if(!name){alert('اكتب اسم صاحب التوكيل.');return;}
      const norm=v=>String(v||'').normalize('NFKC').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[\s\-ـ]+/g,' ').trim().toLocaleLowerCase('ar');
      const matched=clients.find(c=>norm(c.name)===norm(name));
      const record={...(existing||{}),serial:n,name,poaNumber:String(fd.get('poaNumber')||'').trim(),year:String(fd.get('year')||'').trim(),office:String(fd.get('office')||'').trim(),notes:String(fd.get('notes')||'').trim(),photos:existing?.photos||[]};
      if(matched)record.clientId=matched.clientId;else if(existing?.clientId)delete record.clientId;
      if(existing)db.powerOfAttorneys[index]=record;else db.powerOfAttorneys.push({...record,poaId:'poa_'+(crypto.randomUUID?.()||Date.now())});
      overlay.remove();await save();render();alert(existing?'تم تعديل بيانات التوكيل ورقم المسلسل.':'تمت إضافة التوكيل بنجاح.');
    });
    overlay.querySelector('[name="name"]')?.focus();
  }
  window.addPoaV69=function(serial){openPoaEditorV11(null,serial);};
  window.editPoaV69=function(i){openPoaEditorV11(i);};
  window.uploadPoaPhotoV69=async function(i,input){
    if(!canManageOffice())return;const f=input.files&&input.files[0];if(!f)return;
    if(f.size>10*1024*1024){alert('الحد الأقصى لحجم الملف 10 ميجابايت.');input.value='';return;}
    try{
      const ext=(f.name.match(/\.([A-Za-z0-9]{1,10})$/)||[])[1]?.toLowerCase()||'jpg';
      const path=`power-of-attorneys/${crypto.randomUUID()}/${crypto.randomUUID()}.${ext}`;
      const {error}=await sb.storage.from('client-documents').upload(path,f,{contentType:f.type||'application/octet-stream',upsert:false});
      if(error)throw error;
      const x=db.powerOfAttorneys[i];x.photos=x.photos||[];x.photos.push({path,fileName:f.name,mimeType:f.type||'',uploadedAt:new Date().toISOString()});
      await saveCloudState();localStorage.setItem(STORAGE_KEY,JSON.stringify(db));render();alert('تم رفع المرفق وحفظه بنجاح.');
    }catch(e){alert('تعذر رفع المرفق: '+(e.message||e));}finally{input.value='';}
  };
  window.viewPoaPhotosV69=async function(i){
    const x=db.powerOfAttorneys[i];if(!x||!x.photos?.length)return;
    const menu=x.photos.map((p,n)=>`${n+1}) ${p.fileName}`).join('\n');
    const choice=Number(prompt('اختر رقم المرفق لفتحه:\n'+menu,'1'))-1;if(!Number.isInteger(choice)||choice<0||choice>=x.photos.length)return;
    try{const {data,error}=await sb.storage.from('client-documents').createSignedUrl(x.photos[choice].path,300,{download:x.photos[choice].fileName||true});if(error)throw error;window.open(data.signedUrl,'_blank','noopener');}
    catch(e){alert('تعذر فتح المرفق: '+(e.message||e));}
  };
  window.exportPoaCsvV69=function(){
    const headers=['المسلسل','الاسم','رقم التوكيل','السنة/التاريخ','مكتب التوثيق','ملاحظات'];
    const lines=[headers,...db.powerOfAttorneys.map(x=>[x.serial,x.name,x.poaNumber,x.year,x.office,x.notes])].map(row=>row.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(','));
    const blob=new Blob(['\ufeff'+lines.join('\r\n')],{type:'text/csv;charset=utf-8;'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='سجل_التوكيلات.csv';a.click();URL.revokeObjectURL(a.href);
  };
})();
