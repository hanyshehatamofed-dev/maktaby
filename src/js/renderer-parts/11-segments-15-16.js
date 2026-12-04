/* ===== Legacy UI segment 15 (preserved order) ===== */

(()=>{
  const busy=new Set();
  const wrap=(name,keyFn)=>{
    const original=window[name];if(typeof original!=='function'||original.__maktabyGuarded)return;
    const guarded=async function(...args){
      const key=keyFn(...args);if(busy.has(key)){alert('الطلب قيد التنفيذ بالفعل. انتظر انتهاء العملية قبل المحاولة مرة أخرى.');return;}
      busy.add(key);try{return await original.apply(this,args);}finally{busy.delete(key);}
    };guarded.__maktabyGuarded=true;window[name]=guarded;
  };
  wrap('reviewApproval',(id)=>'approval:'+id);
  wrap('reviewEmployeeExpenseV54',(id)=>'expense:'+id);
  window.MAKTABY_PRO_VERSION='10.13.0';
})();


/* ===== Legacy UI segment 16 (preserved order) ===== */

(()=>{'use strict';
 const busy=new Set();
 const canManage=()=>{try{return typeof canReview==='function'&&canReview()}catch{return false}};
 const setButton=(b,on,label)=>{if(!b)return;b.disabled=on;if(on){b.dataset.oldLabel=b.textContent;b.textContent=label||'جارٍ التنفيذ...'}else if(b.dataset.oldLabel){b.textContent=b.dataset.oldLabel;delete b.dataset.oldLabel}};
 let approvalFetchInFlight=null;
 async function fetchRequests(){
   if(!canManage())throw new Error('طلبات الاعتماد متاحة للمدير ومديرة المكتب فقط.');
   if(approvalFetchInFlight)return approvalFetchInFlight;
   const fetchTask=(async()=>{
   const {data,error}=await sb.from('approval_requests').select('id,requested_by,requested_by_name,request_type,payload,status,created_at,reviewed_by,reviewed_by_name,reviewed_at,review_note').order('created_at',{ascending:false});
   if(error)throw error;
   db.approvalRequests=Array.isArray(data)?data:[];
   if(typeof knownPendingApprovalIds!=='undefined')knownPendingApprovalIds=new Set(db.approvalRequests.filter(x=>x.status==='pending').map(x=>x.id));
   return db.approvalRequests;
   })();
   approvalFetchInFlight=fetchTask;
   try{return await fetchTask;}finally{if(approvalFetchInFlight===fetchTask)approvalFetchInFlight=null;}
 }
 async function review(id,approve,button){
   const key='approval:'+id;if(busy.has(key))return;
   if(!canManage()){alert('ليس لديك صلاحية اعتماد الطلبات.');return;}
   busy.add(key);setButton(button,true,'جارٍ التحقق...');
   try{
     // Always read the live row from Supabase. Never trust a stale in-memory approval list.
     await fetchRequests();
     const req=db.approvalRequests.find(x=>String(x.id)===String(id));
     if(!req){throw new Error('لم يتم العثور على الطلب في قاعدة البيانات. حدّث الصفحة وتأكد من صلاحيات الحساب.');}
     if(String(req.status||'').toLowerCase()!=='pending'){
       alert('هذا الطلب لم يعد معلقًا. تم تحديث حالته من قاعدة البيانات.');
       render();return;
     }
     const legacy=window.reviewApproval;
     if(typeof legacy!=='function')throw new Error('تعذر تحميل وظيفة الاعتماد. أعد فتح البرنامج أو حدّث الصفحة.');
     // The legacy business rules are retained; only the data lookup and click routing are hardened.
     setButton(button,true,approve?'جارٍ الاعتماد...':'جارٍ الرفض...');
     await legacy.call(window,id,!!approve);
     await fetchRequests();
     render();
   }catch(err){console.error('[MAKTABY approval]',err);alert('تعذر تنفيذ طلب الاعتماد: '+(err?.message||err));try{await fetchRequests();render()}catch(refreshErr){console.error('[MAKTABY approval refresh]',refreshErr)}}
   finally{busy.delete(key);setButton(button,false);}
 }
 async function reviewExpense(id,approve,button){
   const key='expense:'+id;if(busy.has(key))return;
   if(!canManage()){alert('ليس لديك صلاحية اعتماد المصروفات.');return;}
   busy.add(key);setButton(button,true,approve?'جارٍ الاعتماد والخصم...':'جارٍ الرفض...');
   try{
     const fn=window.reviewEmployeeExpenseV54;
     if(typeof fn!=='function')throw new Error('وظيفة اعتماد المصروفات غير محمّلة.');
     await fn.call(window,id,!!approve);
     if(typeof loadCloudState==='function')await loadCloudState();
     render();
   }catch(err){console.error('[MAKTABY expense approval]',err);alert('تعذر اعتماد المصروف: '+(err?.message||err));}
   finally{busy.delete(key);setButton(button,false);}
 }
 document.addEventListener('click',async e=>{
   const editExpense=e.target.closest?.('[data-expense-edit-id]');
   if(editExpense){e.preventDefault();e.stopImmediatePropagation();try{await window.editPendingEmployeeExpenseV10(editExpense.getAttribute('data-expense-edit-id'));}catch(err){console.error('[MAKTABY expense edit]',err);alert('تعذر فتح تعديل المصروف: '+(err?.message||err));}return;}
   const nav=e.target.closest?.('#nav [data-page="approvals"]');
   if(nav){
     e.preventDefault();e.stopImmediatePropagation();
     if(!canManage()){alert('طلبات الاعتماد متاحة للمدير ومديرة المكتب فقط.');return;}
     page='approvals';const app=document.getElementById('app');if(app)app.innerHTML='<section class="panel"><h3>مركز الاعتمادات</h3><div class="empty">جارٍ تحميل الطلبات مباشرة من قاعدة البيانات...</div></section>';
     try{await fetchRequests();render();}catch(err){console.error(err);if(app)app.innerHTML='<section class="panel"><h3>تعذر تحميل طلبات الاعتماد</h3><div class="notice">'+String(err?.message||err).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))+'</div><button class="btn goldbtn" id="maktabyRetryApprovals">إعادة المحاولة</button></section>';document.getElementById('maktabyRetryApprovals')?.addEventListener('click',()=>nav.click());}
     return;
   }
   const b=e.target.closest?.('[data-review-id]');
   if(b){e.preventDefault();e.stopImmediatePropagation();await review(b.dataset.reviewId,b.dataset.reviewApprove==='1',b);return;}
   const x=e.target.closest?.('[data-expense-review-id]');
   if(x){e.preventDefault();e.stopImmediatePropagation();await reviewExpense(x.dataset.expenseReviewId,x.dataset.expenseApprove==='1',x);}
 },true);
 window.MAKTABY_APPROVALS_V931={refresh:async()=>{await fetchRequests();render()},review};
 window.MAKTABY_PRO_VERSION='10.13.0';
})();



