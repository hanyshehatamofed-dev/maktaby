/* MAKTABY PRO 10 — embedded agreement & account workspace (safe legacy-state phase).
   Existing agreements/payments remain untouched. No production SQL or historical backfill.
   Expense posting is intentionally withheld until custody debit + fee posting are atomic. */
(function(){
  'use strict';
  const esc10=v=>typeof esc==='function'?esc(String(v??'')):String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const money10=v=>(Number(v)||0).toLocaleString('ar-EG',{minimumFractionDigits:2,maximumFractionDigits:2})+' ج.م';
  const allA=()=>{if(!Array.isArray(db.clientFeeAgreements))db.clientFeeAgreements=[];return db.clientFeeAgreements;};
  const allP=()=>{if(!Array.isArray(db.clientFeePayments))db.clientFeePayments=[];return db.clientFeePayments;};
  const allManualExpenses=()=>{if(!Array.isArray(db.manualFeeExpenses))db.manualFeeExpenses=[];return db.manualFeeExpenses;};
  const validDate10=v=>{if(v==null||String(v).trim()==='')return true;const s=String(v).trim();const m=s.match(/^(\d{4})-(\d{2})-(\d{2})$/);if(!m)return false;const y=Number(m[1]),mo=Number(m[2]),day=Number(m[3]);const d=new Date(Date.UTC(y,mo-1,day));return d.getUTCFullYear()===y&&d.getUTCMonth()===mo-1&&d.getUTCDate()===day;};
  const ownerMatches=(a,o)=>{
    if(a.ownerType&&a.ownerId)return a.ownerType===o.type&&String(a.ownerId)===String(o.id);
    // Legacy JSON agreements belong to client files only; never leak them into a same-name CRM lead.
    return o.type==='client'&&!a.ownerType&&!a.ownerId&&String(a.client||'').trim()===String(o.name||'').trim();
  };
  const paid=id=>allP().filter(p=>String(p.agreementId)===String(id)).reduce((n,p)=>n+Math.max(0,Number(p.amount)||0),0);
  // Resolve legacy agreement -> fee_files only when the client + exact agreed amount
  // produce a one-to-one match on BOTH sides. Never guess by client name alone.
  let feeFileIndexPromise=null,feeFileIndex=null;
  const normFeeAccount=v=>String(v||'').trim().replace(/\s+/g,' ').toLocaleLowerCase('ar');
  const centsFeeAccount=v=>Math.round((Number(v)||0)*100);
  async function loadFeeFileIndex(){
    if(feeFileIndex)return feeFileIndex;
    if(!feeFileIndexPromise)feeFileIndexPromise=(async()=>{
      const {data,error}=await sb.from('fee_files').select('id,client_name,agreed_amount,status');
      if(error)throw error;
      const files=Array.isArray(data)?data:[],agreements=allA().filter(a=>!a.deletedAt&&!a.voidedAt);
      const resolved=new Map();
      for(const a of agreements){
        if(a.feeFileId)continue;
        const client=normFeeAccount(a.client),amount=centsFeeAccount(a.total);
        if(!client||amount<=0)continue;
        const sameAgreements=agreements.filter(z=>!z.feeFileId&&normFeeAccount(z.client)===client&&centsFeeAccount(z.total)===amount);
        if(sameAgreements.length!==1)continue;
        const candidates=files.filter(f=>normFeeAccount(f.client_name)===client&&centsFeeAccount(f.agreed_amount)===amount);
        if(candidates.length===1)resolved.set(String(a.id),String(candidates[0].id));
      }
      feeFileIndex=resolved;return resolved;
    })();
    try{return await feeFileIndexPromise;}catch(e){feeFileIndexPromise=null;console.warn('MAKTABY fee account safe link resolution unavailable',e);return new Map();}
  }
  const feeFileIdFor=a=>a.feeFileId||feeFileIndex?.get(String(a.id))||null;
  const expenseRowsFor=a=>{const feeFileId=feeFileIdFor(a);return (Array.isArray(db.cloudExpenses)?db.cloudExpenses:[]).filter(x=>x.approvalStatus==='approved'&&((feeFileId&&x.feeFileId&&String(x.feeFileId)===String(feeFileId))||(x.agreementId&&String(x.agreementId)===String(a.id))));};
  const manualExpenseRowsFor=a=>allManualExpenses().filter(x=>String(x.agreementId)===String(a.id));
  const expensesFor=a=>expenseRowsFor(a).reduce((n,x)=>n+Math.max(0,Number(x.amount)||0),0)+manualExpenseRowsFor(a).reduce((n,x)=>n+Math.max(0,Number(x.amount)||0),0);
  const stats=o=>{const rows=allA().filter(a=>!a.deletedAt&&!a.voidedAt&&ownerMatches(a,o));const collected=rows.reduce((n,a)=>n+paid(a.id),0),expenses=rows.reduce((n,a)=>n+expensesFor(a),0),total=rows.reduce((n,a)=>n+Math.max(0,Number(a.total)||0),0);return {rows,total,collected,expenses,net:collected-expenses,remaining:rows.reduce((n,a)=>n+Math.max(0,(Number(a.total)||0)-paid(a.id)),0),overCollected:rows.reduce((n,a)=>n+Math.max(0,paid(a.id)-(Number(a.total)||0)),0)};};
  async function save(){if(!isAdmin())throw new Error('حفظ الاتفاقات والحسابات متاح لحساب المدير فقط حاليًا؛ لم يتم تغيير الصلاحيات.');await persistFinancialStateAtomic(db,'تعذر حفظ الاتفاق والحسابات');}
  function refreshAfterSave(o){try{if(typeof window.mkMoneyRefresh==='function')window.mkMoneyRefresh();}catch(_e){}try{window.mountFeeAccountsV10({...o,container:document.getElementById('app')});}catch(e){console.error('MAKTABY PRO 10 refresh after successful save',e);alert('تم الحفظ بنجاح على السحابة، لكن تعذر تحديث العرض. أعد فتح الملف لمراجعة البيانات، ولا تكرر العملية.');}}
  window.feeV10AddAgreement=async(type,id,name)=>{
    if(!isAdmin())return alert('إضافة الاتفاقات متاحة لحساب المدير فقط حاليًا.');
    if(!['client','lead'].includes(type)||id==null||!String(name||'').trim())return alert('تعذر تحديد ملف العميل بشكل صحيح.');
    const description=prompt('موضوع الاتفاق / نطاق العمل:','أتعاب قضية');if(description===null)return;
    const caseNumber=prompt('رقم القضية أو مرجع الموضوع (اختياري):','');if(caseNumber===null)return;
    const rawTotal=prompt('قيمة الأتعاب المتفق عليها بالجنيه:','0');if(rawTotal===null)return;
    const total=Math.round(Number(rawTotal)*100)/100;
    if(!Number.isFinite(total)||total<=0)return alert('أدخل قيمة صحيحة أكبر من صفر.');
    const dueDate=prompt('تاريخ الاستحقاق YYYY-MM-DD (اختياري):','');if(dueDate===null)return;
    if(!validDate10(dueDate.trim()))return alert('صيغة تاريخ الاستحقاق غير صحيحة. استخدم YYYY-MM-DD.');
    const rec={id:'fee10-'+(crypto.randomUUID?.()||Date.now()+'-'+Math.random().toString(36).slice(2)),ownerType:type,ownerId:String(id),client:String(name).trim(),description:description.trim()||'اتفاق أتعاب',caseNumber:caseNumber.trim(),total,dueDate:dueDate.trim(),notes:'',createdAt:new Date().toISOString(),createdBy:currentUser?.name||''};
    allA().push(rec);
    try{await save();}catch(e){const i=allA().findIndex(x=>x.id===rec.id);if(i>=0)allA().splice(i,1);return alert(e.message||'تعذر حفظ الاتفاق.');}
    refreshAfterSave({type,id,name});alert('تم حفظ الاتفاق وربطه بهذا الملف.');
  };
  const expenseLinkBusy=new Set();
  const normFeeLink=v=>String(v||'').trim().replace(/\s+/g,' ').toLocaleLowerCase('ar');
  window.feeV10LinkExpenseFile=async(id,type,ownerId,name)=>{
    if(!isAdmin())return alert('ربط ملفات المصروفات متاح لحساب المدير فقط.');
    const key=String(id);if(expenseLinkBusy.has(key))return;
    const a=allA().find(x=>String(x.id)===key&&!x.deletedAt&&!x.voidedAt);if(!a)return alert('الاتفاق غير موجود أو غير نشط.');
    expenseLinkBusy.add(key);
    try{
      const {data,error}=await sb.from('fee_files').select('id,title,case_number,client_name,agreed_amount,status,created_at').order('created_at',{ascending:false});
      if(error)throw error;
      const candidates=(data||[]).filter(f=>normFeeLink(f.client_name)===normFeeLink(a.client));
      if(!candidates.length)throw new Error('لم نعثر على ملف مصروفات مطابق لاسم الموكل في قاعدة البيانات. لم يتم إنشاء ربط تلقائي.');
      const ranked=candidates.slice().sort((x,y)=>{
        const exactX=normFeeLink(x.case_number)===normFeeLink(a.caseNumber)&&!!a.caseNumber?1:0;
        const exactY=normFeeLink(y.case_number)===normFeeLink(a.caseNumber)&&!!a.caseNumber?1:0;
        return exactY-exactX;
      });
      const choices=ranked.slice(0,40).map((f,i)=>`${i+1}) ${f.title||'ملف أتعاب'} — القضية: ${f.case_number||'غير محددة'} — المتفق: ${Number(f.agreed_amount||0).toLocaleString('ar-EG')} ج.م — الحالة: ${f.status==='open'?'مفتوح':'مغلق'}${String(f.id)===String(a.feeFileId)?' — مرتبط حاليًا':''}`).join('\n');
      const answer=prompt('اختر ملف المصروفات الذي يخص هذا الاتفاق بكتابة رقمه. راجع القضية والقيمة قبل الاختيار:\n'+choices,'1');
      if(answer===null)return;
      const n=Number(answer);if(!Number.isInteger(n)||n<1||n>Math.min(ranked.length,40))throw new Error('رقم الاختيار غير صحيح.');
      const selected=ranked[n-1];
      if(String(selected.id)===String(a.feeFileId))return alert('هذا الملف مرتبط بالفعل بهذا الاتفاق.');
      if(!confirm(`تأكيد ربط الاتفاق «${a.description||'اتفاق أتعاب'}» بملف المصروفات «${selected.title||'ملف أتعاب'}»؟\nالقضية: ${selected.case_number||'غير محددة'}\nالمبلغ المسجل: ${selected.agreed_amount||0} ج.م\n\nسيؤثر الربط على عرض المصروفات المعتمدة المرتبطة بهذا الملف فقط، ولن ينقل أو يغيّر أي حركة مالية.`))return;
      const previous=a.feeFileId;a.feeFileId=selected.id;
      try{await save();}catch(e){a.feeFileId=previous;throw e;}
      refreshAfterSave({type,id:ownerId,name});
      alert('تم حفظ الربط. أعد فتح حساب الاتفاق إذا لم تظهر المصروفات فورًا. لم يتم تعديل أو ترحيل أي حركة مالية.');
    }catch(e){alert('تعذر ربط ملف المصروفات: '+(e.message||e));}
    finally{expenseLinkBusy.delete(key);}
  };
  const paymentBusy=new Set();
  window.feeV10AddPayment=async(id,type,ownerId,name)=>{
    if(!isAdmin())return alert('تسجيل التحصيل متاح لحساب المدير فقط حاليًا.');
    if(paymentBusy.has(String(id)))return;
    const a=allA().find(x=>String(x.id)===String(id)&&!x.deletedAt&&!x.voidedAt);if(!a)return alert('الاتفاق غير موجود أو غير نشط.');
    const remaining=Math.max(0,Math.round(((Number(a.total)||0)-paid(id))*100)/100);
    const rawAmount=prompt('قيمة التحصيل بالجنيه. المتبقي قبل التحصيل: '+money10(remaining)+' — يمكنك إدخال مبلغ أكبر من الاتفاق.',String(remaining||0));if(rawAmount===null)return;
    const amount=Math.round(Number(rawAmount)*100)/100;if(!Number.isFinite(amount)||amount<=0)return alert('أدخل مبلغ تحصيل صحيحًا أكبر من صفر.');
    const rawDate=prompt('تاريخ التحصيل YYYY-MM-DD:',typeof today==='function'?today():new Date().toISOString().slice(0,10));if(rawDate===null)return;
    const date=rawDate.trim();if(!validDate10(date)||!date)return alert('تاريخ التحصيل غير صحيح. استخدم YYYY-MM-DD.');
    const method=prompt('طريقة التحصيل:','نقدي');if(method===null)return;if(!method.trim())return alert('أدخل طريقة التحصيل.');
    const rec={id:'pay10-'+(crypto.randomUUID?.()||Date.now()+'-'+Math.random().toString(36).slice(2)),agreementId:a.id,client:a.client,amount,date,method:method.trim(),notes:'',receivedBy:currentUser?.name||'',createdAt:new Date().toISOString()};
    paymentBusy.add(String(id));allP().push(rec);
    try{await save();}catch(e){const i=allP().findIndex(x=>x.id===rec.id);if(i>=0)allP().splice(i,1);paymentBusy.delete(String(id));return alert(e.message||'تعذر حفظ التحصيل.');}
    paymentBusy.delete(String(id));refreshAfterSave({type,id:ownerId,name});alert('تم تسجيل التحصيل.');
  };
  const manualExpenseBusy=new Set();
  window.feeV10AddExpense=async(id,type,ownerId,name)=>{
    if(!isAdmin())return alert('إضافة مصروف مباشر للاتفاق متاحة لحساب المدير فقط.');
    const key=String(id);if(manualExpenseBusy.has(key))return;
    const a=allA().find(x=>String(x.id)===key&&!x.deletedAt&&!x.voidedAt);if(!a)return alert('الاتفاق غير موجود أو غير نشط.');
    const category=prompt('بند المصروف (انتقالات / رسوم / تصوير / خبير / أخرى):','مصروفات أخرى');if(category===null)return;
    const raw=prompt('قيمة المصروف بالجنيه:','0');if(raw===null)return;
    const amount=Math.round(Number(raw)*100)/100;if(!Number.isFinite(amount)||amount<=0)return alert('أدخل مبلغًا صحيحًا أكبر من صفر.');
    const rawDate=prompt('تاريخ المصروف YYYY-MM-DD:',typeof today==='function'?today():new Date().toISOString().slice(0,10));if(rawDate===null)return;
    const date=rawDate.trim();if(!validDate10(date)||!date)return alert('تاريخ المصروف غير صحيح. استخدم YYYY-MM-DD.');
    const description=prompt('بيان المصروف:','');if(description===null)return;
    const rec={id:'mfee-exp-'+(crypto.randomUUID?.()||Date.now()+'-'+Math.random().toString(36).slice(2)),agreementId:a.id,ownerType:a.ownerType||type,ownerId:String(a.ownerId??ownerId),client:a.client,amount,date,category:category.trim()||'مصروفات أخرى',description:description.trim(),createdAt:new Date().toISOString(),createdBy:currentUser?.name||'',source:'manual_agreement_expense'};
    manualExpenseBusy.add(key);allManualExpenses().push(rec);
    try{await save();}catch(e){const i=allManualExpenses().findIndex(x=>x.id===rec.id);if(i>=0)allManualExpenses().splice(i,1);manualExpenseBusy.delete(key);return alert(e.message||'تعذر حفظ المصروف.');}
    manualExpenseBusy.delete(key);refreshAfterSave({type,id:ownerId,name});alert('تم تسجيل المصروف المباشر في حساب الاتفاق. لم يتم خصمه من عهدة موظف ولم يُنشأ طلب اعتماد مصروف موظف.');
  };
  // Read-only expense-link audit: deliberately does not write, approve, debit custody,
  // create links, or alter historical financial records.
  function renderExpenseLinkAuditV108(owner,container){
    const ownerId=String(owner.id);
    const ownerName=String(owner.name||'').trim();
    const rows=(Array.isArray(db.cloudExpenses)?db.cloudExpenses:[]).filter(x=>{
      // Prefer the stable client ID whenever the expense has one. Name fallback is
      // reserved for legacy rows without an ID, preventing same-name clients from
      // leaking into each other's diagnostic totals.
      if(owner.type==='client'&&x.clientId!=null&&String(x.clientId).trim()!=='')
        return String(x.clientId)===ownerId;
      return !!ownerName&&String(x.client||'').trim()===ownerName;
    });
    const agreements=allA().filter(a=>!a.deletedAt&&!a.voidedAt&&ownerMatches(a,owner));
    const linkedIds=new Set(agreements.map(a=>String(feeFileIdFor(a)||'')).filter(Boolean));
    const classified=rows.map(x=>{
      let status='غير محدد';
      if(x.approvalStatus==='pending')status='طلب معلق — لم يُعتمد';
      else if(x.approvalStatus==='rejected')status='مرفوض — لا يدخل الحساب';
      else if(x.approvalStatus==='approved'&&x.feeFileId)status=linkedIds.has(String(x.feeFileId))?'مرتبط باتفاق ظاهر':'مرتبط بملف أتعاب — يلزم مطابقة الاتفاق';
      else if(x.approvalStatus==='approved')status='مصروف معتمد غير مربوط';
      return {x,status};
    });
    const totals={approved:0,pending:0,unlinked:0,review:0};
    for(const {x,status} of classified){
      const amount=Math.max(0,Number(x.amount)||0);
      if(x.approvalStatus==='approved')totals.approved+=amount;
      if(x.approvalStatus==='pending')totals.pending+=amount;
      if(status==='مصروف معتمد غير مربوط')totals.unlinked+=amount;
      if(status==='مرتبط بملف أتعاب — يلزم مطابقة الاتفاق')totals.review+=amount;
    }
    const host=container.querySelector('#expenseLinkAuditV108');if(!host)return;
    host.innerHTML=`<div class="stats" style="margin:10px 0"><div class="card"><div class="statlabel">مصروفات معتمدة للموكل</div><div class="statnum">${money10(totals.approved)}</div></div><div class="card"><div class="statlabel">معتمدة غير مربوطة</div><div class="statnum">${money10(totals.unlinked)}</div></div><div class="card"><div class="statlabel">تحتاج مطابقة اتفاق</div><div class="statnum">${money10(totals.review)}</div></div><div class="card"><div class="statlabel">طلبات معلقة</div><div class="statnum">${money10(totals.pending)}</div></div></div>
      <div class="sub" style="margin:8px 0">مراجعة للقراءة فقط. لا يتم إنشاء أو تغيير أي ربط أو اعتماد أو خصم عهدة أو ترحيل مالي.</div>
      ${classified.length?`<div style="overflow:auto">${table(['التاريخ','البيان','المبلغ','حالة الاعتماد','مرجع ملف الأتعاب','نتيجة المراجعة'],classified.map(({x,status})=>`<tr><td>${esc10(x.date||'—')}</td><td>${esc10(x.title||x.category||'مصروف')}</td><td>${money10(x.amount)}</td><td>${esc10(x.approvalStatus||'غير محدد')}</td><td style="direction:ltr;text-align:left">${esc10(x.feeFileId||'—')}</td><td>${esc10(status)}</td></tr>`))}</div>`:'<div class="empty">لا توجد حركات مصروفات محملة لهذا الموكل.</div>'}`;
  }
  window.mountFeeAccountsV10=({type,id,name,container})=>{
    // persistFinancialStateAtomic is admin-only; do not show controls to office_manager users.
    if(!container||!isAdmin()||!['client','lead'].includes(type)||id==null)return;
    const o={type,id,name};const {rows,total,collected,expenses:totalExpenses,net:netOffice,remaining:totalRemaining,overCollected:totalOverCollected}=stats(o);
    const old=container.querySelector('#feeAccountsV10');if(old)old.remove();
    container.querySelectorAll('[data-open-fee-accounts-v10]').forEach(x=>x.remove());
    const box=document.createElement('section');box.id='feeAccountsV10';box.className='panel';box.style.marginTop='16px';box.style.display='none';
    box.innerHTML=`<div class="pagehead"><div><h3>الاتفاق والحسابات</h3><div class="sub">كل اتفاقاته وتحصيلاته ومصروفاته وصافي الحساب والمتبقي في مكان واحد.</div></div><button class="btn goldbtn" type="button" id="feeV10AddBtn">+ اتفاق جديد</button></div>
      <div class="stats"><div class="card"><div class="statlabel">إجمالي المتفق عليه</div><div class="statnum gold">${money10(total)}</div></div><div class="card"><div class="statlabel">إجمالي المحصل</div><div class="statnum">${money10(collected)}</div></div><div class="card"><div class="statlabel">زيادة التحصيل عن الاتفاق</div><div class="statnum">${money10(totalOverCollected)}</div></div><div class="card"><div class="statlabel">المصروفات المعتمدة واليدوية المرتبطة</div><div class="statnum">${money10(totalExpenses)}</div></div><div class="card"><div class="statlabel">صافي المحصل بعد المصروفات</div><div class="statnum">${money10(netOffice)}</div></div><div class="card"><div class="statlabel">المتبقي على الموكل من الأتعاب</div><div class="statnum">${money10(totalRemaining)}</div></div></div>
      ${rows.length?`<div style="overflow:auto">${table(['القضية / الموضوع','المتفق عليه','المحصل','زيادة التحصيل','المصروفات المرتبطة','صافي المحصل','المتبقي من الاتفاق','الاستحقاق','ربط المصروفات','الحركات'],rows.map(a=>{const got=paid(a.id),expenseRows=[...expenseRowsFor(a),...manualExpenseRowsFor(a)],spent=expensesFor(a),net=got-spent,left=Math.max(0,Math.round(((Number(a.total)||0)-got)*100)/100),over=Math.max(0,Math.round((got-(Number(a.total)||0))*100)/100);const expenseDetails=expenseRows.length?`<details class="sub" style="margin-top:5px"><summary>عرض ${expenseRows.length} حركة مصروف</summary>${expenseRows.map(x=>`<div style="padding:4px 0;border-bottom:1px solid #eee">${esc10(x.date||'—')} · ${esc10(x.description||x.title||x.category||'مصروف')} · ${money10(x.amount)}${x.source==='manual_agreement_expense'?' · مصروف مباشر':''}</div>`).join('')}</details>`:'<div class="sub">لا توجد مصروفات معتمدة مرتبطة</div>';return `<tr><td><b>${esc10(a.description||'اتفاق أتعاب')}</b><div class="sub">${esc10(a.caseNumber||'بدون رقم قضية')}</div></td><td>${money10(a.total)}</td><td>${money10(got)}</td><td>${over>0?`<b>${money10(over)}</b>`:'—'}</td><td>${money10(spent)}${expenseDetails}</td><td><b>${money10(net)}</b></td><td><b>${money10(left)}</b></td><td>${esc10(a.dueDate||'—')}</td><td><button class="btn light" type="button" data-fee-link="${esc10(a.id)}">${feeFileIdFor(a)?'مراجعة / تغيير الربط':'ربط ملف المصروفات'}</button><div class="sub">${feeFileIdFor(a)?'مرتبط بملف مطابق بصورة فريدة':'غير مربوط'}</div></td><td><button class="btn light" type="button" data-fee-payment="${esc10(a.id)}">تسجيل تحصيل</button> <button class="btn light" type="button" data-fee-expense="${esc10(a.id)}">إضافة مصروف</button></td></tr>`;}).join(''))}</div>`:`<div class="empty">لا توجد اتفاقات مرتبطة بهذا الملف حتى الآن. يمكنك إضافة أكثر من اتفاق دون التأثير على الاتفاقات الأخرى.</div>`}
      <div class="notice" style="margin-top:12px">صافي المحصل = إجمالي التحصيل ناقص المصروفات المرتبطة. المتبقي من الاتفاق = قيمة الاتفاق ناقص إجمالي التحصيل، وتظهر زيادة التحصيل بصورة مستقلة إذا تجاوزت الدفعات قيمة الاتفاق. يمكن للمدير إضافة مصروف مباشر على الاتفاق؛ يظهر منفصلًا عن المصروفات المعتمدة من دورة عهد الموظفين ولا يخصم عهدة موظف. المصروفات غير المرتبطة بمعرّف واضح لا تُنسب تلقائيًا لأي اتفاق، ولا يتم ترحيل أو خصم أي مصروف قديم تلقائيًا.</div>
      <section class="panel" style="margin-top:12px;border:1px solid #dce3ec"><div class="pagehead"><div><h4 style="margin:0">مراجعة ربط المصروفات</h4><div class="sub">كشف تشخيصي للقراءة فقط على بيانات الموكل المحملة حاليًا.</div></div><button type="button" class="btn light" id="feeV108AuditBtn">عرض المراجعة</button></div><div id="expenseLinkAuditV108" hidden></div></section>`;
    const anchor=container.querySelector('.pagehead');
    const actions=anchor?.querySelector('.actions');
    const toggle=document.createElement('button');toggle.type='button';toggle.className='btn goldbtn';toggle.setAttribute('data-open-fee-accounts-v10','');toggle.setAttribute('aria-expanded','false');toggle.textContent='▣ الاتفاق والحسابات';
    if(actions)actions.prepend(toggle);else if(anchor)anchor.appendChild(toggle);else container.insertBefore(toggle,container.firstChild);
    if(anchor&&anchor.nextSibling)container.insertBefore(box,anchor.nextSibling);else container.appendChild(box);
    toggle.addEventListener('click',()=>{const opening=box.style.display==='none';box.style.display=opening?'block':'none';toggle.setAttribute('aria-expanded',String(opening));toggle.textContent=opening?'▣ إخفاء الحسابات':'▣ الاتفاق والحسابات';if(opening)box.scrollIntoView({behavior:'smooth',block:'start'});});
    box.querySelector('#feeV10AddBtn')?.addEventListener('click',()=>window.feeV10AddAgreement(type,id,name));
    box.querySelector('#feeV108AuditBtn')?.addEventListener('click',()=>{const host=box.querySelector('#expenseLinkAuditV108');if(!host)return;host.hidden=!host.hidden;if(!host.hidden){renderExpenseLinkAuditV108(o,box);host.scrollIntoView({behavior:'smooth',block:'nearest'});}});
    box.querySelectorAll('[data-fee-payment]').forEach(b=>b.addEventListener('click',()=>window.feeV10AddPayment(b.dataset.feePayment,type,id,name)));
    box.querySelectorAll('[data-fee-expense]').forEach(b=>b.addEventListener('click',()=>window.feeV10AddExpense(b.dataset.feeExpense,type,id,name)));
    box.querySelectorAll('[data-fee-link]').forEach(b=>b.addEventListener('click',()=>window.feeV10LinkExpenseFile(b.dataset.feeLink,type,id,name)));
    if(!feeFileIndex&&!feeFileIndexPromise){
      loadFeeFileIndex().then(()=>{
        if(container.isConnected&&container.querySelector('#feeAccountsV10'))window.mountFeeAccountsV10({type,id,name,container});
      });
    }
  };
})();


