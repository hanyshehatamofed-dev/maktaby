/* ===== Legacy UI segment 10 (preserved order) ===== */


/* V9.1.5: permanent-delete actions for every general archive category. */
window.purgeArchiveItemV914=async(type,index)=>{
 if(!canManageOffice()){alert('الحذف النهائي متاح للمدير أو مديرة المكتب فقط.');return;}
 const map={announcement:{key:'announcementArchive',label:'الإعلان'},case:{key:'caseArchive',label:'القضية والجلسات السابقة'},task:{key:'taskArchive',label:'المهمة'}};
 const spec=map[type];if(!spec)return;const arr=db[spec.key]||[];const item=arr[index];if(!item)return alert('السجل غير موجود في الأرشيف.');
 if(!confirm('تأكيد الحذف النهائي لـ '+spec.label+'؟ لا يمكن استعادة هذا السجل بعد الحذف.'))return;
 const snapshot=arr.slice();try{arr.splice(index,1);await save();alert('تم الحذف النهائي من الأرشيف.');}
 catch(e){db[spec.key]=snapshot;localStorage.setItem(STORAGE_KEY,JSON.stringify(db));render();alert('تعذر الحذف النهائي: '+(e.message||e));}
};
/* V8.8 — archive instead of destructive removal for clients and POAs */
window.archiveClientV87=async i=>{if(!canManageOffice()){alert('أرشفة ملفات الموكلين متاحة للمدير أو مديرة المكتب فقط.');return;}const c=db.clients[i];if(!c)return alert('لم يتم العثور على ملف الموكل.');if(!confirm('نقل ملف الموكل «'+c.name+'» إلى الأرشيف؟\nلن تُحذف القضايا أو الجلسات أو التوكيلات المرتبطة. ويمكنك استعادته لاحقًا.'))return;const beforeClients=db.clients.slice(),beforeArchive=(db.clientArchive||[]).slice();try{db.clientArchive=db.clientArchive||[];db.clientArchive.unshift({...c,archivedAt:new Date().toISOString()});db.clients.splice(i,1);await saveCloudState();await loadCloudState();page='clients';render();alert('تم نقل ملف الموكل إلى الأرشيف بنجاح.');}catch(e){db.clients=beforeClients;db.clientArchive=beforeArchive;localStorage.setItem(STORAGE_KEY,JSON.stringify(db));render();alert('لم تكتمل الأرشفة ولم يتم اعتماد الحذف. السبب: '+e.message);}};
window.archivePoaV87=async i=>{if(!canManageOffice())return;const x=db.powerOfAttorneys[i];if(!x||!confirm('نقل التوكيل إلى الأرشيف؟'))return;const beforeActive=db.powerOfAttorneys.slice(),beforeArchive=(db.poaArchive||[]).slice();try{db.poaArchive=db.poaArchive||[];db.poaArchive.unshift({...x,archivedAt:new Date().toISOString()});db.powerOfAttorneys.splice(i,1);await saveCloudState();await loadCloudState();render();}catch(e){db.powerOfAttorneys=beforeActive;db.poaArchive=beforeArchive;localStorage.setItem(STORAGE_KEY,JSON.stringify(db));render();alert('تعذر حفظ الأرشفة ولم يتم اعتماد الحذف: '+e.message);}};
window.restoreArchivedRecordV87=async(type,i)=>{if(!canManageOffice())return;const arr=type==='client'?db.clientArchive:db.poaArchive;const x=arr?.[i];if(!x)return;const target=type==='client'?db.clients:db.powerOfAttorneys;const beforeTarget=target.slice(),beforeArchive=arr.slice();const duplicate=type==='client'?target.some(c=>c.name===x.name&&c.phone===x.phone):target.some(p=>p.poaId&&p.poaId===x.poaId);if(duplicate&&!confirm('يوجد سجل مشابه بالفعل. هل تريد الاستعادة رغم ذلك؟'))return;const copy={...x};delete copy.archivedAt;target.push(copy);arr.splice(i,1);try{await saveCloudState();await loadCloudState();render();}catch(e){if(type==='client')db.clients=beforeTarget;else db.powerOfAttorneys=beforeTarget;if(type==='client')db.clientArchive=beforeArchive;else db.poaArchive=beforeArchive;localStorage.setItem(STORAGE_KEY,JSON.stringify(db));render();alert('تعذرت الاستعادة ولم يتم اعتماد التغيير: '+e.message);}};
window.purgeArchivedRecordV87=async(type,i)=>{if(!canManageOffice())return;const arr=type==='client'?db.clientArchive:db.poaArchive;if(!arr?.[i]||!confirm('حذف نهائي؟ لا يمكن استعادة هذا السجل بعد الحذف.'))return;const snapshot=arr.slice();try{arr.splice(i,1);await saveCloudState();await loadCloudState();render();alert('تم الحذف النهائي من الأرشيف.');}catch(e){if(type==='client')db.clientArchive=snapshot;else db.poaArchive=snapshot;localStorage.setItem(STORAGE_KEY,JSON.stringify(db));render();alert('لم يكتمل الحذف النهائي ولم يتم اعتماد التغيير: '+e.message);}};


/* ===== Legacy UI segment 11 (preserved order) ===== */

/* V8.9 — Audit Trail + weekly backup reminder.
   Approval notifications already use Supabase Realtime and a 20-second fallback poller. */
(()=>{'use strict';
 const escA=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const AUDIT_TABLE='office_audit_logs';
 const tracked=['cases','transactions','cloudExpenses','announcements','clients','tasks','powerOfAttorneys','clientFeeAgreements','clientFeePayments','manualFeeExpenses'];
 // Prefer immutable identifiers. For legacy rows without IDs, use a content-based
 // composite key (never the array index, which changes after sorting/deletion).
 const stableKey=(x)=>String(x?.id??x?.caseId??x?.poaId??x?._id??[
   x?.number||x?.caseNumber||x?.client||x?.name||x?.employee||'',
   x?.date||x?.session||x?.expense_date||x?.deliveryDate||'',
   x?.court||x?.category||x?.expense_type||'',
   x?.description||x?.title||x?.subject||''
 ].join('|'));
 const auditView=x=>({
   sessionDate:x?.date??x?.sessionDate??null,
   previousSessionDate:x?.previousSession??null,
   nextSessionDate:x?.nextDate??null,
   amount:x?.amount??x?.fees??x?.total??null,
   status:x?.approvalStatus??x?.approval_status??x?.status??null,
   decision:x?.result??x?.decision??null,
   description:x?.description??x?.title??x?.subject??null,
   client:x?.client??x?.client_name??null,
   caseNumber:x?.number??x?.caseNumber??null,
   court:x?.court??null
 });
 const snapshot=()=>{const o={};tracked.forEach(k=>o[k]=JSON.parse(JSON.stringify(Array.isArray(db?.[k])?db[k]:[])));return o;};
 let lastSnapshot=null;
 async function writeAudit(action,entityType,entityLabel,details){
   if(!currentUser?.id)return;
   try{const {error}=await sb.from(AUDIT_TABLE).insert({actor_id:currentUser.id,actor_name:currentUser.name||currentUser.email,action,entity_type:entityType,entity_label:entityLabel||'',details:details||{}});if(error)console.warn('Audit log not saved:',error.message);}
   catch(e){console.warn('Audit log not saved:',e?.message||e);}
 }
 const oldLoad=window.loadCloudState;
 if(typeof oldLoad==='function')window.loadCloudState=async function(){const r=await oldLoad.apply(this,arguments);lastSnapshot=snapshot();return r;};
 const oldSave=window.saveCloudState;
 if(typeof oldSave==='function')window.saveCloudState=async function(){
   const before=lastSnapshot||snapshot();
   const r=await oldSave.apply(this,arguments);
   const after=snapshot();
   const changes=[];
   for(const k of tracked){
     const a=before[k]||[],b=after[k]||[];const am=new Map(a.map(x=>[stableKey(x),x]));const bm=new Map(b.map(x=>[stableKey(x),x]));
     for(const [id,x] of am){
       if(!bm.has(id))changes.push({section:k,action:'حذف',label:x.client||x.client_name||x.name||x.number||x.description||id,before:auditView(x),after:null});
       else {const y=bm.get(id);if(JSON.stringify(x)!==JSON.stringify(y))changes.push({section:k,action:'تعديل',label:x.client||x.client_name||x.name||x.number||x.description||id,before:auditView(x),after:auditView(y)});}
     }
     for(const [id,x] of bm){if(!am.has(id))changes.push({section:k,action:'إضافة',label:x.client||x.client_name||x.name||x.number||x.description||id,before:null,after:auditView(x)});}
   }
   if(changes.length){for(const c of changes.slice(0,80))await writeAudit(c.action,c.section,c.label,c);}
   lastSnapshot=after;
   return r;
 };
 // A dedicated activity page is inserted without changing the existing render pipeline.
 const nav=document.getElementById('nav');
 if(nav&&!nav.querySelector('[data-page="auditTrail"]')){const b=document.createElement('button');b.type='button';b.dataset.page='auditTrail';b.textContent='سجل النشاطات';nav.appendChild(b);}
 async function showAuditPage(){
   if(!canManageOffice()){alert('سجل النشاطات متاح للمدير ومديرة المكتب فقط.');return;}
   document.querySelectorAll('#nav button').forEach(b=>b.classList.toggle('active',b.dataset.page==='auditTrail'));
   document.getElementById('topTitle').textContent='سجل النشاطات';
   const app=document.getElementById('app');app.innerHTML='<section class="panel"><h2>سجل النشاطات</h2><p class="sub">تحميل سجل التعديلات والحذف والإضافات مع اسم المستخدم والتوقيت. السجل لا يُعد بديلًا عن سجل النظام المحاسبي أو النسخ الاحتياطي.</p><div id="auditContent" class="empty">جارٍ تحميل السجل...</div></section>';
   const box=document.getElementById('auditContent');
   const {data,error}=await sb.from(AUDIT_TABLE).select('id,created_at,actor_id,actor_name,action,entity_type,entity_label,details').order('created_at',{ascending:false}).limit(300);
   if(error){box.innerHTML='<div class="notice">تعذر تحميل سجل النشاطات. شغّل ملف SQL الخاص بالنسخة V8.9 ثم أعد المحاولة.<br>'+escA(error.message)+'</div>';return;}
   const rows=data||[];
   if(!rows.length){box.innerHTML='<div class="empty">لا توجد نشاطات مسجلة حتى الآن.</div>';return;}
   box.innerHTML='<div style="overflow:auto"><table><thead><tr><th>التاريخ والوقت</th><th>المستخدم</th><th>الإجراء</th><th>القسم</th><th>السجل</th><th>التفاصيل</th></tr></thead><tbody>'+rows.map(x=>'<tr><td>'+escA(new Date(x.created_at).toLocaleString('ar-EG'))+'</td><td>'+escA(x.actor_name||'—')+'</td><td>'+escA(x.action||'—')+'</td><td>'+escA(x.entity_type||'—')+'</td><td>'+escA(x.entity_label||'—')+'</td><td style="white-space:normal;max-width:360px">'+escA(JSON.stringify(x.details||{}))+'</td></tr>').join('')+'</tbody></table></div>';
 }
 document.addEventListener('click',e=>{const b=e.target.closest('#nav [data-page="auditTrail"]');if(!b)return;e.preventDefault();e.stopImmediatePropagation();showAuditPage();},true);
 // Staff admin page (admin only): activate/deactivate employees and set roles.
 // New sign-ups are created inactive by the database, so someone must be able to activate them from the app.
 const nav2=document.getElementById('nav');
 if(nav2&&!nav2.querySelector('[data-page="staffAdmin"]')){const b=document.createElement('button');b.type='button';b.dataset.page='staffAdmin';b.textContent='الموظفون والصلاحيات';b.style.display='none';nav2.appendChild(b);}
 const staffNavTimer=setInterval(()=>{if(currentUser){clearInterval(staffNavTimer);const b=document.querySelector('#nav [data-page="staffAdmin"]');if(b)b.style.display=isAdmin()?'':'none';}},500);
 const STAFF_ROLES=[['admin','مدير'],['office_manager','مديرة مكتب'],['employee','موظف']];
 async function staffAudit(action,label,details){try{await sb.from('office_audit_logs').insert({actor_id:currentUser?.id,actor_name:currentUser?.name||'مدير المكتب',action,entity_type:'موظف',entity_label:String(label||''),details:details||{}});}catch(e){console.warn('staff audit failed',e);}}
 async function showStaffPage(){
   if(!isAdmin()){alert('إدارة الموظفين متاحة للمدير فقط.');return;}
   document.querySelectorAll('#nav button').forEach(b=>b.classList.toggle('active',b.dataset.page==='staffAdmin'));
   document.getElementById('topTitle').textContent='الموظفون والصلاحيات';
   const app=document.getElementById('app');
   app.innerHTML='<section class="panel"><h2>الموظفون والصلاحيات</h2><p class="sub">الحسابات الجديدة تُنشأ غير مفعّلة. فعّل الموظف من هنا بعد التأكد من هويته. التعديل يظهر في سجل النشاطات.</p><div id="staffContent" class="empty">جارٍ تحميل الموظفين...</div></section>';
   const box=document.getElementById('staffContent');
   const {data,error}=await sb.from('profiles').select('id,full_name,role,active').order('active',{ascending:true}).order('full_name',{ascending:true});
   if(error){box.innerHTML='<div class="notice">تعذر تحميل الموظفين.<br>'+escA(error.message)+'</div>';return;}
   const rows=data||[];
   if(!rows.length){box.innerHTML='<div class="empty">لا يوجد موظفون.</div>';return;}
   const roleLabel=r=>(STAFF_ROLES.find(x=>x[0]===r)||[r,r||'—'])[1];
   box.innerHTML='<div style="overflow:auto"><table><thead><tr><th>الاسم</th><th>الدور</th><th>الحالة</th><th>إجراء</th></tr></thead><tbody>'+rows.map(x=>{
     const me=x.id===currentUser?.id;
     const opts=STAFF_ROLES.map(r=>'<option value="'+escA(r[0])+'"'+(x.role===r[0]?' selected':'')+'>'+escA(r[1])+'</option>').join('');
     return '<tr data-id="'+escA(x.id)+'"><td>'+escA(x.full_name||'بدون اسم')+(me?' <small>(أنت)</small>':'')+'</td>'
       +'<td><select class="staffRole"'+(me?' disabled title="لا يمكنك تغيير دورك بنفسك"':'')+'>'+opts+'</select></td>'
       +'<td>'+(x.active?'<b style="color:#157347">مفعّل</b>':'<b style="color:#b42318">غير مفعّل</b>')+'</td>'
       +'<td>'+(me?'—':'<button type="button" class="btn '+(x.active?'light':'goldbtn')+' staffToggle">'+(x.active?'إيقاف':'تفعيل')+'</button>')+'</td></tr>';}).join('')+'</tbody></table></div>';
   const byId=new Map(rows.map(x=>[x.id,x]));
   box.querySelectorAll('.staffToggle').forEach(btn=>btn.onclick=async()=>{
     const id=btn.closest('tr').dataset.id,x=byId.get(id);if(!x||id===currentUser?.id)return;
     const next=!x.active;
     if(!confirm((next?'تفعيل ':'إيقاف ')+(x.full_name||'هذا الحساب')+'؟'))return;
     btn.disabled=true;
     const {error:e}=await sb.from('profiles').update({active:next}).eq('id',id);
     if(e){alert('تعذر التعديل: '+e.message);btn.disabled=false;return;}
     await staffAudit(next?'تفعيل':'إيقاف',x.full_name||id,{userId:id,active:next});
     showStaffPage();
   });
   box.querySelectorAll('.staffRole').forEach(sel=>sel.onchange=async()=>{
     const id=sel.closest('tr').dataset.id,x=byId.get(id);if(!x||id===currentUser?.id)return;
     const role=sel.value;
     if(!confirm('تغيير دور '+(x.full_name||'هذا الحساب')+' إلى '+roleLabel(role)+'؟')){sel.value=x.role;return;}
     sel.disabled=true;
     const {error:e}=await sb.from('profiles').update({role}).eq('id',id);
     if(e){alert('تعذر التعديل: '+e.message);sel.value=x.role;sel.disabled=false;return;}
     await staffAudit('تغيير الدور',x.full_name||id,{userId:id,from:x.role,to:role});
     showStaffPage();
   });
 }
 document.addEventListener('click',e=>{const b=e.target.closest('#nav [data-page="staffAdmin"]');if(!b)return;e.preventDefault();e.stopImmediatePropagation();showStaffPage();},true);
 // Weekly reminder is local to this browser/device. Export is still a manual download.
 const BACKUP_KEY='maktaby_v89_last_backup_at';
 const oldExport=window.exportBackup;
 if(typeof oldExport==='function')window.exportBackup=function(){oldExport.apply(this,arguments);try{localStorage.setItem(BACKUP_KEY,new Date().toISOString());}catch(e){};};
 let reminderShown=false;
 function backupReminder(){if(reminderShown||!isAdmin())return;reminderShown=true;let last=0;try{last=Date.parse(localStorage.getItem(BACKUP_KEY)||'')||0;}catch(e){};if(last&&Date.now()-last<7*86400000)return;
   const n=document.createElement('div');n.id='maktabyWeeklyBackupNotice';n.style.cssText='position:fixed;bottom:18px;left:18px;z-index:10020;background:#fff8e8;border:1px solid #d6a843;color:#26384d;padding:14px 16px;border-radius:12px;box-shadow:0 8px 28px #0002;max-width:360px;font:13px Tahoma,Arial;line-height:1.8';
   n.innerHTML='<b>تذكير النسخة الاحتياطية الأسبوعية</b><br>مرّ أسبوع أو أكثر منذ آخر نسخة احتياطية على هذا الجهاز. نزّل نسخة JSON واحفظها في مكان آمن.<div style="display:flex;gap:8px;margin-top:9px"><button type="button" class="btn goldbtn" id="maktabyBackupNow">تنزيل النسخة الآن</button><button type="button" class="btn light" id="maktabyBackupLater">لاحقًا</button></div>';document.body.appendChild(n);
   n.querySelector('#maktabyBackupNow').onclick=()=>{window.exportBackup();n.remove();};n.querySelector('#maktabyBackupLater').onclick=()=>n.remove();
 }
 const timer=setInterval(()=>{if(currentUser){clearInterval(timer);setTimeout(backupReminder,1800);}},500);
})();


