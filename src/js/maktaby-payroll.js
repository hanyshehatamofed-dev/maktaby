/* MAKTABY 9.5.1 maintenance additions: court-grouped enumerations,
   admin-only agreement voiding, bonus approval workflow and payroll deductions.
   Payroll data is stored in the existing office_financial_state JSON record. */
(()=>{'use strict';
 const cashV951=n=>(Number(n)||0).toLocaleString('en-EG',{minimumFractionDigits:2,maximumFractionDigits:2})+' ج.م';
 const escV951=s=>esc(String(s??''));
 const ensurePayroll=()=>{db.payrollSettings=Array.isArray(db.payrollSettings)?db.payrollSettings:[];db.payrollEntries=Array.isArray(db.payrollEntries)?db.payrollEntries:[];};
 const isActiveAgreement=a=>!a.deletedAt&&!a.voidedAt;

 // Keep the agreement ledger auditable: admin-only soft deletion, never erase receipts.
 const oldRenderFees=window.renderFeesV712;
 if(typeof oldRenderFees==='function'){
   window.feeDeleteAgreementV951=async id=>{
     if(!isAdmin()){alert('إلغاء اتفاق الأتعاب متاح للأدمن فقط.');return;}
     const a=(db.clientFeeAgreements||[]).find(x=>String(x.id)===String(id));if(!a||!isActiveAgreement(a))return;
     const previous={...a};const paid=(db.clientFeePayments||[]).filter(x=>String(x.agreementId)===String(id)).reduce((n,x)=>n+(Number(x.amount)||0),0);
     const reason=prompt('سبب إلغاء / أرشفة الاتفاق. ستظل الدفعات محفوظة ولن تُحذف:', '');if(reason===null)return;if(!reason.trim())return alert('سبب الإلغاء مطلوب للتوثيق.');
     if(!confirm('تأكيد إلغاء الاتفاق؟ سيتم استبعاده من إجماليات الاتفاقات النشطة مع الاحتفاظ بكل الدفعات وسجل الاتفاق. إجمالي الدفعات المرتبطة: '+cashV951(paid)))return;
     a.deletedAt=new Date().toISOString();a.deletedBy=currentUser?.name||'admin';a.deleteReason=reason.trim();a.status='voided';
     try{await window.MAKTABY_PERSIST_FEES_V951();window.renderFeesV712();alert('تم إلغاء الاتفاق مع الاحتفاظ بسجل الدفعات.');}catch(e){Object.keys(a).forEach(k=>delete a[k]);Object.assign(a,previous);alert('تعذر حفظ الإلغاء: '+e.message);}
   };
   // Replace the fee renderer without changing its existing receipt/payment logic.
   window.renderFeesV712=async function(){
     const all=db.clientFeeAgreements||[],active=all.filter(isActiveAgreement),archived=all.filter(a=>!isActiveAgreement(a));
     const original=window.MAKTABY_ORIGINAL_FEE_RENDER_V951;
     if(!original)return;
     const before=all.slice();
     db.clientFeeAgreements=active;
     try{await original();}finally{db.clientFeeAgreements=before;}
     if(page!=='clientfees')return;
     const app=document.getElementById('app');if(!app)return;
     if(isAdmin()){
       const body=archived.map(a=>{const paid=(db.clientFeePayments||[]).filter(p=>String(p.agreementId)===String(a.id)).reduce((n,p)=>n+(Number(p.amount)||0),0);return `<tr><td>${escV951(a.client)}</td><td>${escV951(a.caseNumber||'—')}</td><td>${cashV951(a.total)}</td><td>${cashV951(paid)}</td><td>${escV951(a.deletedAt||a.voidedAt||'—')}</td><td>${escV951(a.deletedBy||'—')}</td><td>${escV951(a.deleteReason||'—')}</td></tr>`;}).join('');
       app.insertAdjacentHTML('beforeend',`<details class="panel" style="margin-top:16px"><summary style="cursor:pointer;font-weight:800">اتفاقات ملغاة / مؤرشفة (${archived.length}) — محفوظة للمراجعة</summary>${table(['الموكل','رقم القضية','قيمة الاتفاق','الدفعات المحفوظة','تاريخ الإلغاء','بواسطة','السبب'],body)}</details>`);
       const rows=app.querySelectorAll('tbody tr');
       // Add the action only to active agreement rows, matching the visible agreement ID order.
       const activeSorted=active.filter(a=>{const q=(window.clientFeesQuery||'').trim().toLocaleLowerCase('ar');return !q||[a.client,a.description,a.caseNumber].some(v=>String(v||'').toLocaleLowerCase('ar').includes(q));}).sort((a,b)=>String(b.createdAt||'').localeCompare(String(a.createdAt||'')));
       const feeTable=app.querySelector('section.panel table');
       if(feeTable){const trs=[...feeTable.querySelectorAll('tbody tr')];trs.forEach((tr,i)=>{const a=activeSorted[i];if(!a)return;const cell=tr.querySelector('td:last-child');if(cell)cell.insertAdjacentHTML('beforeend',` <button class="btn danger" onclick="feeDeleteAgreementV951('${String(a.id).replace(/'/g,'')}')">إلغاء</button>`);});}
     }
   };
   window.MAKTABY_ORIGINAL_FEE_RENDER_V951=oldRenderFees;
   window.MAKTABY_PERSIST_FEES_V951=async()=>{
     if(!canManageOffice())throw new Error('لا توجد صلاحية لحفظ الحسابات.');
     await persistFinancialStateAtomic(db,'تعذر حفظ اتفاق الأتعاب');
   };
 }

 // Payroll persistence uses the already-existing financial JSON record; no destructive schema migration.
 window.persistPayrollV951=async()=>{
   if(!isAdmin())throw new Error('إدارة الرواتب متاحة للمدير الرئيسي فقط حتى اكتمال التحقق من صلاحيات قاعدة البيانات.');
   ensurePayroll();
   await persistFinancialStateAtomic(db,'تعذر حفظ الرواتب والخصومات');
 };
 window.setEmployeeSalaryV951=async employeeId=>{
   if(!isAdmin())return alert('تعديل الراتب الأساسي متاح للمدير الرئيسي فقط.');ensurePayroll();const e=(db.employees||[]).find(x=>String(x.id)===String(employeeId));if(!e)return;
   const old=db.payrollSettings.find(x=>String(x.employeeId)===String(employeeId));const raw=prompt('الراتب الشهري الأساسي للموظف: '+e.name,String(old?.monthlySalary??''));if(raw===null)return;const amount=Number(raw);if(!Number.isFinite(amount)||amount<0)return alert('أدخل راتبًا صحيحًا غير سالب.');
   const row={id:'salary-'+String(employeeId),employeeId:String(employeeId),employeeName:e.name,monthlySalary:amount,updatedAt:new Date().toISOString(),updatedBy:currentUser.name};const oldSnapshot=old?{...old}:null;if(old)Object.assign(old,row);else db.payrollSettings.push(row);
   try{await persistPayrollV951();render();alert('تم حفظ الراتب الأساسي.');}catch(err){if(old&&oldSnapshot)Object.assign(old,oldSnapshot);else db.payrollSettings=db.payrollSettings.filter(x=>String(x.employeeId)!==String(employeeId));alert('تعذر حفظ الراتب؛ أُعيدت البيانات المعروضة إلى حالتها السابقة: '+err.message);}
 };
 window.addPayrollDeductionV951=async()=>{
   if(!isAdmin())return alert('تسجيل خصم الراتب متاح للمدير الرئيسي فقط.');ensurePayroll();const employeeId=document.getElementById('payEmployeeV951')?.value;const e=(db.employees||[]).find(x=>String(x.id)===String(employeeId));if(!e)return alert('اختر الموظف.');
   const month=document.getElementById('payMonthV951')?.value||today().slice(0,7),type=document.getElementById('deductionTypeV951')?.value,raw=document.getElementById('deductionAmountV951')?.value,reason=document.getElementById('deductionReasonV951')?.value.trim();const val=Number(raw);if(!Number.isFinite(val)||val<=0||!reason)return alert('أدخل قيمة الخصم وسببه.');
   const setting=db.payrollSettings.find(x=>String(x.employeeId)===String(employeeId));if(!setting)return alert('حدد الراتب الشهري للموظف أولًا.');
   const amount=type==='days'?setting.monthlySalary/30*val:val;if(type==='days'&&val>30)return alert('خصم الأيام لا يمكن أن يتجاوز 30 يومًا في الشهر.');const approvedBonus=(db.approvalRequests||[]).filter(x=>x.request_type==='bonus_request'&&x.status==='approved'&&String(x.payload?.employeeId||x.requested_by)===String(employeeId)&&(x.payload?.month||String(x.created_at||'').slice(0,7))===month).reduce((n,x)=>n+(Number(x.payload?.approvedAmount)||0),0);const alreadyDeducted=db.payrollEntries.filter(x=>String(x.employeeId)===String(employeeId)&&x.month===month&&x.kind==='deduction').reduce((n,x)=>n+(Number(x.amount)||0),0);const available=Math.max(0,Number(setting.monthlySalary||0)+approvedBonus-alreadyDeducted);if(amount>available+0.00001)return alert('قيمة الخصم تتجاوز صافي المستحق المتاح لهذا الشهر: '+cashV951(available));
   const deductionRow={id:'ded-'+(globalThis.crypto?.randomUUID?.()||Date.now()),employeeId:String(employeeId),employeeName:e.name,month,kind:'deduction',deductionType:type,inputValue:val,amount,reason,createdAt:new Date().toISOString(),createdBy:currentUser.name};db.payrollEntries.push(deductionRow);
   try{await persistPayrollV951();render();alert('تم تسجيل الخصم للشهر المحدد: '+cashV951(amount));}catch(err){db.payrollEntries=db.payrollEntries.filter(x=>x.id!==deductionRow.id);alert('تعذر حفظ الخصم؛ لم يُترك في البيانات المحلية: '+err.message);}
 };
 window.submitBonusRequestV951=async()=>{
   if(!currentUser?.id||!isEmployee())return alert('إرسال طلب البونص متاح لحساب الموظف فقط.');const amount=Number(document.getElementById('bonusAmountV951')?.value||0),days=Number(document.getElementById('bonusDaysV104')?.value||0),reason=document.getElementById('bonusReasonV951')?.value.trim();if((!Number.isFinite(amount)||amount<0)||(!Number.isFinite(days)||days<0)||(!amount&&!days)||days>30||!reason)return alert('أدخل مبلغًا أو أيامًا أو الاثنين معًا، بحد أقصى 30 يومًا، مع توضيح السبب.');
   if(window.__bonusSubmitBusyV951)return;window.__bonusSubmitBusyV951=true;const btn=document.querySelector('[data-bonus-submit]');if(btn)btn.disabled=true;
   try{
     const {data:{user},error:ue}=await sb.auth.getUser();
     if(ue||!user?.id)throw ue||new Error('تعذر تحديد حساب الموظف. سجّل الخروج ثم الدخول مرة أخرى.');
     const pending=await sb.from('approval_requests').select('id').eq('requested_by',user.id).eq('request_type','bonus_request').eq('status','pending').limit(1);
     if(pending.error){const e=pending.error;throw new Error('تعذر التحقق من الطلبات السابقة. لم نرسل طلبًا جديدًا منعًا للتكرار. '+e.message+' [Code: '+(e.code||'—')+'] '+(e.details||'')+' '+(e.hint||''));}
     if(pending.data?.length)return alert('لديك بالفعل طلب بونص قيد المراجعة. انتظر قرار الإدارة قبل إرسال طلب جديد.');
     const payload={amount,days,approvedAmount:0,approvedDays:0,reason,month:today().slice(0,7),bonusDate:(document.getElementById('bonusDateV110')?.value||today().slice(0,10)),client:(document.getElementById('bonusClientV110')?.value||''),employeeId:user.id,employeeName:currentUser.name,bonusType:amount&&days?'money_and_days':days?'days':'money'};
     const {data:created,error}=await sb.from('approval_requests').insert({requested_by:user.id,requested_by_name:currentUser.name,request_type:'bonus_request',payload,status:'pending'}).select('id').single();
     if(error){const code=error.code||'';let hint='';if(code==='42501'||/row-level security|permission denied/i.test(error.message||''))hint='السبب المرجح: سياسة RLS أو صلاحية INSERT على جدول approval_requests؛ يلزم مراجعة سياسة السماح للموظف بإرسال طلبه الشخصي من النوع bonus_request.';else if(code==='23514')hint='السبب المرجح: قيد CHECK في قاعدة البيانات لا يسمح بالقيمة bonus_request أو ببنية الطلب.';else if(code==='42703'||code==='PGRST204')hint='يوجد اختلاف بين أعمدة الجدول والكود المنشور.';throw new Error((error.message||'فشل INSERT')+' [Code: '+(code||'غير متاح')+'] '+(error.details||'')+' '+(error.hint||'')+' '+hint);}
     if(!created?.id)throw new Error('لم تؤكد قاعدة البيانات إنشاء الطلب؛ لم يتم مسح بيانات النموذج.');
     const history=document.getElementById('myBonusRequestsV951');if(history)history.textContent='تم إرسال الطلب بنجاح، وهو الآن قيد مراجعة الإدارة. رقم الطلب: '+created.id+' — لن يتغير الراتب قبل الاعتماد.';
     const a=document.getElementById('bonusAmountV951'),d=document.getElementById('bonusDaysV104'),r=document.getElementById('bonusReasonV951');if(a)a.value='';if(d)d.value='';if(r)r.value='';
     alert('تم إرسال طلب البونص للمدير. رقم الطلب: '+created.id+' — لن يدخل الراتب إلا بعد الاعتماد.');
   }catch(e){console.error('MAKTABY bonus request submission failed',e);alert('تعذر إرسال طلب البونص: '+(e.message||String(e))+'\n\nلم يتم تغيير الراتب أو إنشاء حركة مالية. احتفظ بالمبلغ والسبب، وأرسل كود الخطأ للإدارة الفنية إذا استمر العطل.');}
   finally{window.__bonusSubmitBusyV951=false;if(btn)btn.disabled=false;}
 };
 window.addBonusForEmployeeV951=async()=>{
   if(!isAdmin())return alert('إضافة بونص مباشر متاحة للمدير الرئيسي فقط.');
   if(window.__bonusAdminBusyV951)return;
   const employeeId=document.getElementById('adminBonusEmployeeV951')?.value;
   const employee=(db.employees||[]).find(e=>String(e.id)===String(employeeId));
   const amount=Number(document.getElementById('adminBonusAmountV951')?.value);
   const reason=String(document.getElementById('adminBonusReasonV951')?.value||'').trim();
   const month=document.getElementById('adminBonusMonthV951')?.value||today().slice(0,7);
   if(!employee)return alert('اختر الموظف المستحق للبونص.');
   if(!Number.isFinite(amount)||amount<=0)return alert('أدخل مبلغ بونص صحيحًا أكبر من صفر.');
   if(!reason)return alert('اكتب سبب منح البونص.');
   if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))return alert('اختر شهرًا صحيحًا.');
   if(!confirm(`تأكيد إضافة بونص ${cashV951(amount)} للموظف ${employee.name} عن شهر ${month}؟ سيضاف للمستحقات فور اعتماده.`))return;
   window.__bonusAdminBusyV951=true;const btn=document.querySelector('[data-admin-bonus-submit]');if(btn)btn.disabled=true;
   try{
     const {data:{user},error:authError}=await sb.auth.getUser();if(authError||!user?.id)throw authError||new Error('تعذر التحقق من حساب المدير.');
     // Read existing direct grants for this employee/month and block an exact repeat.
     // This is a safety preflight; the database status guard below remains the final approval guard.
     const {data:existing,error:existingError}=await sb.from('approval_requests').select('id,status,payload').eq('request_type','bonus_request').eq('payload->>employeeId',String(employee.id)).eq('payload->>month',month).eq('payload->>managerGranted','true').in('status',['pending','approved']).limit(100);
     if(existingError)throw new Error('تعذر التحقق من منح بونص سابق؛ لم يتم إنشاء طلب جديد: '+existingError.message);
     const duplicate=(existing||[]).find(x=>Number(x.payload?.amount)===amount&&String(x.payload?.reason||'').trim()===reason);
     if(duplicate)throw new Error(`يوجد بالفعل بونص مباشر مطابق لهذا الموظف والشهر (${duplicate.status==='approved'?'معتمد':'قيد المراجعة'}). لن نكرر إضافته. إذا كانت مكافأة أخرى مستقلة، سجّل سببًا يميزها بوضوح.`);
     const payload={amount,approvedAmount:amount,reason,month,employeeId:String(employee.id),employeeName:employee.name,managerGranted:true,grantedBy:currentUser.name,grantedAt:new Date().toISOString()};
     // Create a pending audit row first, then approve it using the existing guarded review flow.
     const {data:created,error:insertError}=await sb.from('approval_requests').insert({requested_by:user.id,requested_by_name:currentUser.name,request_type:'bonus_request',payload,status:'pending'}).select('id').single();
     if(insertError)throw insertError;
     const {data:approved,error:updateError}=await sb.from('approval_requests').update({status:'approved',reviewed_by:user.id,reviewed_by_name:currentUser.name,reviewed_at:new Date().toISOString(),review_note:'منح مباشر من المدير',payload}).eq('id',created.id).eq('status','pending').select('id');
     if(updateError||!approved?.length){await loadCloudState();throw new Error('تم تسجيل طلب البونص لكنه لم يعتمد تلقائيًا؛ ستجده ضمن الطلبات المعلقة ويمكن اعتماده من نفس الشاشة. '+(updateError?.message||''));}
     await loadCloudState();alert('تمت إضافة البونص واعتماده للموظف، وسيظهر ضمن مستحقات الشهر المحدد.');
   }catch(e){alert('تعذر إضافة البونص: '+e.message);}finally{window.__bonusAdminBusyV951=false;if(btn)btn.disabled=false;}
 };
 window.__bonusReviewLocksV951=window.__bonusReviewLocksV951||new Set();
 window.reviewBonusRequestV951=async(id,approve)=>{
   if(!isAdmin())return alert('اعتماد البونص متاح للمدير الرئيسي فقط.');
   const key=String(id||'');
   if(!key)return alert('رقم طلب البونص غير صالح.');
   if(window.__bonusReviewLocksV951.has(key))return;
   window.__bonusReviewLocksV951.add(key);
   try{
     // Always re-read the row from the database; never approve from a stale UI snapshot.
     const {data:req,error:readError}=await sb.from('approval_requests').select('id,requested_by,requested_by_name,request_type,payload,status,created_at').eq('id',key).maybeSingle();
     if(readError)throw new Error('تعذر إعادة قراءة الطلب من قاعدة البيانات؛ لم يتم اتخاذ أي إجراء: '+readError.message);
     if(!req||req.request_type!=='bonus_request')throw new Error('طلب البونص غير موجود أو نوعه غير صحيح.');
     if(req.status!=='pending')throw new Error('هذا الطلب لم يعد معلقًا؛ ربما تمت معالجته من مستخدم آخر.');
     const p=req.payload||{};
     const month=String(p.month||String(req.created_at||'').slice(0,7));
     if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))throw new Error('شهر الطلب غير صحيح؛ أوقفنا الاعتماد لحين مراجعته.');
     const requestedAmount=Number(p.amount||0),requestedDays=Number(p.days||0);
     if(!Number.isFinite(requestedAmount)||requestedAmount<0||!Number.isFinite(requestedDays)||requestedDays<0||(!requestedAmount&&!requestedDays)||requestedDays>30)throw new Error('بيانات مبلغ/أيام البونص غير صحيحة؛ لم يتم الاعتماد.');
     const managerGranted=p.managerGranted===true||p.managerGranted==='true';
     if(managerGranted&&!isAdmin())throw new Error('منح البونص المباشر لا يعتمده إلا المدير الرئيسي.');
     if(!managerGranted&&String(p.employeeId||'')!==String(req.requested_by||''))throw new Error('هوية الموظف داخل الطلب لا تطابق صاحب الطلب؛ تم إيقاف الاعتماد للمراجعة.');
     const employee=(db.employees||[]).find(e=>String(e.id)===String(p.employeeId||req.requested_by));
     if(!employee)throw new Error('الموظف المرتبط بالطلب غير موجود في سجل الموظفين.');
     let approvedAmount=0,approvedDays=0,reason='';
     if(approve){
       const raw=prompt('المبلغ المالي المعتمد بالجنيه (صفر إذا لا يوجد):',String(requestedAmount));
       if(raw===null)return;approvedAmount=Number(raw);
       const rawDays=prompt('أيام البونص المعتمدة (صفر إذا لا توجد):',String(requestedDays));
       if(rawDays===null)return;approvedDays=Number(rawDays);
       if(!Number.isFinite(approvedAmount)||approvedAmount<0||!Number.isFinite(approvedDays)||approvedDays<0||approvedDays>30||(!approvedAmount&&!approvedDays))return alert('يجب اعتماد مبلغ أو أيام صحيحة.');
       reason=prompt('ملاحظة الاعتماد (اختياري):','')||'';
     }else{
       reason=prompt('سبب رفض طلب البونص (إجباري):','');
       if(reason===null)return;
       if(!reason.trim())return alert('سبب الرفض مطلوب.');
     }
     const reviewedAt=new Date().toISOString();
     const finalPayload=approve?{...p,month,approvedAmount,approvedDays,approvedAt:reviewedAt,approvedBy:currentUser.name}:{...p,month};
     // The status predicate is the final optimistic lock: only one reviewer can win.
     const {data,error}=await sb.from('approval_requests').update({status:approve?'approved':'rejected',reviewed_by:currentUser.id,reviewed_by_name:currentUser.name,reviewed_at:reviewedAt,review_note:reason.trim(),payload:finalPayload}).eq('id',key).eq('status','pending').select('id');
     if(error)throw error;
     if(!data?.length)throw new Error('سبق أن عالج مستخدم آخر هذا الطلب؛ لم يتم تكرار الاعتماد.');
     await loadCloudState();
     alert(approve?'تم اعتماد البونص نهائيًا وسيُحتسب في مستحقات الشهر.':'تم رفض طلب البونص مع حفظ سبب الرفض.');
   }catch(e){alert('تعذر معالجة طلب البونص: '+e.message);}
   finally{window.__bonusReviewLocksV951.delete(key);}
 };

 window.createSessionFromIncomeV1=async index=>{
   if(!canManageOffice())return alert('تحديد جلسة من الوارد متاح للمدير فقط.');const tx=db.transactions[index];if(!tx||tx.kind!=='وارد')return;
   const sourceId=tx.id||('tx-'+index+'-'+tx.date+'-'+tx.amount);const already=db.cases.find(c=>String(c.caseId||c.id)===String(tx.linkedCaseId||'')||String(c.sourceTransactionId||'')===String(sourceId));if(already){tx.linkedCaseId=already.caseId||already.id;localStorage.setItem(STORAGE_KEY,JSON.stringify(db));return alert('تم ترحيل هذه الحركة بالفعل إلى الجلسات: '+(already.number||''));}
   const number=prompt('رقم الدعوى:','');if(number===null)return;if(!number.trim())return alert('رقم الدعوى مطلوب.');const court=prompt('اسم المحكمة / الدائرة:','');if(court===null)return;if(!court.trim())return alert('اسم المحكمة مطلوب.');const date=prompt('تاريخ الجلسة YYYY-MM-DD:',today());if(date===null)return;if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return alert('صيغة التاريخ غير صحيحة.');const caseType=prompt('نوع الدعوى (اختياري):','')||'';const opponent=prompt('اسم الخصم (اختياري):','')||'';
   const rec={caseId:'case-'+(globalThis.crypto?.randomUUID?.()||Date.now()),sourceTransactionId:sourceId,client:tx.client||'',number:number.trim(),court:court.trim(),date,caseType,opponent,action:tx.title||'',result:'',adjournment:'',history:[],archived:false};db.cases.push(rec);tx.linkedCaseId=rec.caseId;
   try{localStorage.setItem(STORAGE_KEY,JSON.stringify(db));await saveCloudState();render();alert('تم إنشاء جلسة وربطها بحركة الوارد.');}catch(e){localStorage.setItem(STORAGE_KEY,JSON.stringify(db));render();alert('تعذر تأكيد المزامنة الكاملة للجلسة: '+e.message+'\nاحتفظنا بالسجل محليًا ولم نحذفه. لا تكرر الترحيل قبل مراجعة الاتصال.');}
 };

 window.editIncomeV951=(index)=>{if(!canManageOffice())return;const x=db.transactions[index];if(!x||x.kind!=='وارد'||x.voidedAt)return;openForm('income');window.editingIncomeIndexV951=index;document.getElementById('modalTitle').textContent='تعديل حركة وارد';fillFormValues(x);};
 window.voidIncomeV951=async(index)=>{if(!isAdmin())return alert('حذف الوارد متاح للأدمن فقط.');const x=db.transactions[index];if(!x||x.kind!=='وارد'||x.voidedAt)return;const reason=prompt('سبب إلغاء حركة الوارد (مطلوب):','');if(reason===null)return;if(!reason.trim())return alert('سبب الإلغاء مطلوب.');if(!confirm('تأكيد إلغاء حركة الوارد؟ ستُستبعد من الإجماليات مع الاحتفاظ بسجلها للمراجعة.'))return;const old={...x};const __mkSnap=(typeof window.mkMoneySnapshot==='function')?window.mkMoneySnapshot():null;x.voidedAt=new Date().toISOString();x.voidedBy=currentUser.name;x.voidReason=reason.trim();let __mkVoidPay=null;try{if(typeof window.mkMoneyVoidIncome==='function')__mkVoidPay=window.mkMoneyVoidIncome(x.id,x.voidReason);}catch(_e){console.warn('[MAKTABY money void]',_e);}try{await saveCloudState();render();alert('تم إلغاء حركة الوارد'+((__mkVoidPay&&__mkVoidPay.voided)?' وإلغاء دفعة الأتعاب المربوطة بيها':'')+' مع الاحتفاظ بأثرها.');}catch(e){Object.assign(x,old);if(__mkSnap&&typeof window.mkMoneyRestore==='function'){try{window.mkMoneyRestore(__mkSnap);}catch(_e){}}alert('تعذر حفظ الإلغاء: '+e.message);}};
 window.printEmployeePayrollStatementV10=(employeeId,month)=>{
   if(!canManageOffice())return alert('طباعة مفردات المرتب متاحة للإدارة فقط.');
   ensurePayroll();
   if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(month||'')))return alert('اختر شهرًا صحيحًا.');
   const employee=(db.employees||[]).find(e=>String(e.id)===String(employeeId));
   if(!employee)return alert('الموظف غير موجود.');
   const setting=(db.payrollSettings||[]).find(x=>String(x.employeeId)===String(employeeId));
   const base=Math.max(0,Number(setting?.monthlySalary)||0);
   const bonuses=(db.approvalRequests||[]).filter(x=>x.request_type==='bonus_request'&&x.status==='approved'&&!x.payload?.cancelledAt&&String(x.payload?.employeeId||x.requested_by)===String(employeeId)&&(x.payload?.month||String(x.created_at||'').slice(0,7))===month);
   const deductions=(db.payrollEntries||[]).filter(x=>String(x.employeeId)===String(employeeId)&&x.month===month&&x.kind==='deduction'&&!x.cancelledAt);
   const bonusTotal=bonuses.reduce((n,x)=>n+Math.max(0,Number(x.payload?.approvedAmount)||0),0);
   const deductionTotal=deductions.reduce((n,x)=>n+Math.max(0,Number(x.amount)||0),0);
   const net=base+bonusTotal-deductionTotal;
   const rows=[...bonuses.map(x=>({type:'بونص معتمد',amount:Number(x.payload?.approvedAmount)||0,reason:x.payload?.reason||x.review_note||'—',date:String(x.reviewed_at||x.created_at||'').slice(0,10),by:x.reviewed_by_name||x.payload?.approvedBy||x.payload?.grantedBy||x.requested_by_name||'—'})),...deductions.map(x=>({type:x.deductionType==='days'?'خصم أيام':'خصم مبلغ ثابت',amount:Number(x.amount)||0,reason:x.reason||'—',date:String(x.createdAt||'').slice(0,10),by:x.createdBy||'—'}))];
   const esc=v=>String(v??'—').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
   const money=v=>(Number(v)||0).toLocaleString('ar-EG',{minimumFractionDigits:2,maximumFractionDigits:2})+' ج.م';
   const frame=document.createElement('iframe');frame.style.cssText='position:fixed;width:0;height:0;border:0;right:0;bottom:0';document.body.appendChild(frame);
   const doc=frame.contentDocument;doc.open();doc.write(`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>مفردات مرتب ${esc(employee.name)} - ${esc(month)}</title><style>body{font-family:Tahoma,Arial,sans-serif;padding:28px;color:#222}h1{text-align:center;font-size:22px;margin:0 0 8px}.meta{text-align:center;margin-bottom:24px;color:#555}.box{border:1px solid #bbb;padding:14px;margin:12px 0;border-radius:8px}.totals{display:grid;grid-template-columns:repeat(2,1fr);gap:10px}.total{padding:12px;border:1px solid #ddd}.net{font-size:20px;font-weight:bold}table{width:100%;border-collapse:collapse;margin-top:16px}th,td{border:1px solid #aaa;padding:9px;text-align:right}th{background:#eee}.sign{display:flex;justify-content:space-between;margin-top:55px}@media print{body{padding:10mm}}</style></head><body><h1>مكتبي للمحاماة</h1><div class="meta">مفردات مرتب شهر ${esc(month)}</div><div class="box"><b>اسم الموظف:</b> ${esc(employee.name)}<br><b>الشهر:</b> ${esc(month)}</div><div class="totals"><div class="total">الراتب الأساسي<br><b>${money(base)}</b></div><div class="total">البونص المعتمد<br><b>${money(bonusTotal)}</b></div><div class="total">إجمالي الخصومات<br><b>${money(deductionTotal)}</b></div><div class="total net">صافي المستحق<br>${money(net)}</div></div><h3>تفاصيل الحركات</h3><table><thead><tr><th>النوع</th><th>القيمة</th><th>السبب</th><th>التاريخ</th><th>المعتمد / المصدر</th></tr></thead><tbody>${rows.length?rows.map(x=>`<tr><td>${esc(x.type)}</td><td>${money(x.amount)}</td><td>${esc(x.reason)}</td><td>${esc(x.date)}</td><td>${esc(x.by)}</td></tr>`).join(''):'<tr><td colspan="5">لا توجد حركات إضافية خلال هذا الشهر.</td></tr>'}</tbody></table><div class="sign"><span>توقيع الموظف: ....................</span><span>اعتماد الإدارة: ....................</span></div><script>window.onload=()=>setTimeout(()=>window.print(),250);window.onafterprint=()=>parent.postMessage('maktaby-payroll-print-done','*');<\/script></body></html>`);doc.close();
   const cleanup=()=>{frame.remove();window.removeEventListener('message',done);};const done=e=>{if(e.data==='maktaby-payroll-print-done')cleanup();};window.addEventListener('message',done);setTimeout(cleanup,120000);
 };
 // Phase 8.7: payroll data lives in office_financial_state and its write path is admin-only.
 // Fail closed for office_manager until database-side payroll permissions are explicitly verified.
 const canAccessPayrollV10=()=>!!currentUser&&(isAdmin()||isEmployee());
 function addPayrollNav(){const nav=document.getElementById('nav');if(!nav)return;let b=nav.querySelector('[data-page="payroll"]');if(!b){b=document.createElement('button');b.dataset.page='payroll';b.textContent='الرواتب والبونص';nav.appendChild(b);}b.style.display=canAccessPayrollV10()?'block':'none';b.onclick=()=>{if(!canAccessPayrollV10()){alert('صفحة الرواتب متاحة للمدير الرئيسي والموظف فقط في الوقت الحالي.');return;}page='payroll';render();};}
 const baseRender=render;
 render=function(){
   addPayrollNav();
   if(page==='clientfees'&&typeof window.renderFeesV712==='function'){window.renderFeesV712();return;}
   if(page==='payroll'&&!canAccessPayrollV10()){
     page='dashboard';
     baseRender();
     const app=document.getElementById('app');
     if(app)app.insertAdjacentHTML('afterbegin','<div class="notice" role="alert">تم منع فتح شاشة الرواتب لأن هذا الحساب لا يملك صلاحية الوصول.</div>');
     addPayrollNav();
     return;
   }
   if(page==='payroll'){
     ensurePayroll();const month=window.payrollMonthV951||today().slice(0,7);
     if(isAdmin()){
       const employees=(db.employees||[]).filter(e=>e.id);const requests=(db.approvalRequests||[]).filter(x=>x.request_type==='bonus_request'&&x.status==='pending');
       const summaries=employees.map(e=>{const setting=db.payrollSettings.find(x=>String(x.employeeId)===String(e.id));const entries=db.payrollEntries.filter(x=>String(x.employeeId)===String(e.id)&&x.month===month&&x.kind==='deduction'&&!x.cancelledAt);const bonusRows=(db.approvalRequests||[]).filter(x=>x.request_type==='bonus_request'&&x.status==='approved'&&!x.payload?.cancelledAt&&String(x.payload?.employeeId||x.requested_by)===String(e.id)&&(x.payload?.month||String(x.created_at||'').slice(0,7))===month),bonus=bonusRows.reduce((n,x)=>n+(Number(x.payload?.approvedAmount)||0),0),bonusDays=bonusRows.reduce((n,x)=>n+(Number(x.payload?.approvedDays)||0),0),ded=entries.reduce((n,x)=>n+(Number(x.amount)||0),0),base=Number(setting?.monthlySalary)||0;return {e,base,bonus,bonusDays,ded,net:base+bonus-ded};});
       document.getElementById('app').innerHTML=`<div class="pagehead"><div><h1>الرواتب والبونص</h1><div class="sub">البونص لا يدخل المستحقات إلا بعد الاعتماد النهائي. خصم الأيام محسوب على أساس 30 يومًا.</div></div><div class="toolbar"><label>الشهر</label><input id="payMonthV951" type="month" value="${month}" onchange="window.payrollMonthV951=this.value;render()"></div></div><div class="notice">قيمة اليوم = الراتب الشهري ÷ 30. الخصم الثابت يُخصم كما أُدخل. لا يتم تعديل الحركات المالية القديمة.</div><section class="panel"><h3>طلبات البونص المعلقة (${requests.length})</h3>${table(['الموظف','المبلغ المطلوب','الأيام المطلوبة','السبب','الشهر','الإجراء'],requests.map(x=>`<tr><td>${escV951(x.payload?.employeeName||x.requested_by_name)}</td><td>${cashV951(x.payload?.amount)}</td><td>${Number(x.payload?.days||0)}</td><td>${escV951(x.payload?.reason)}</td><td>${escV951(x.payload?.month||'—')}</td><td><button type="button" class="btn goldbtn" onclick="reviewBonusRequestV951('${x.id}',true)">قبول / تعديل المبلغ</button> <button type="button" class="btn danger" onclick="reviewBonusRequestV951('${x.id}',false)">رفض</button></td></tr>`))}</section><section class="panel" style="margin-top:14px;display:${isAdmin()?'block':'none'}"><h3>إضافة بونص مباشر — المدير الرئيسي</h3><div class="formgrid"><label>الموظف<select id="adminBonusEmployeeV951"><option value="">اختر الموظف</option>${employees.map(e=>`<option value="${escV951(e.id)}">${escV951(e.name)}</option>`).join('')}</select></label><label>مبلغ البونص<input id="adminBonusAmountV951" type="number" min="0.01" step="0.01" placeholder="جنيه"></label><label>الشهر المستحق<input id="adminBonusMonthV951" type="month" value="${month}"></label><label>سبب منح البونص<input id="adminBonusReasonV951" type="text" maxlength="500" placeholder="سبب المكافأة"></label></div><div class="actions" style="margin-top:12px"><button type="button" class="btn goldbtn" data-admin-bonus-submit onclick="addBonusForEmployeeV951()">إضافة واعتماد البونص</button></div><div class="sub">هذه الصلاحية للمدير الرئيسي فقط، وكل عملية تُسجل باسم من منح البونص وسبب المنح والشهر المستحق.</div></section><section class="panel" style="margin-top:14px"><h3>الرواتب وصافي المستحقات</h3>${table(['الموظف','الراتب الأساسي','البونص المالي','أيام البونص المعتمدة','الخصومات','صافي المستحق','الإعداد'],summaries.map(x=>`<tr><td>${escV951(x.e.name)}</td><td>${cashV951(x.base)}</td><td>${cashV951(x.bonus)}</td><td>${Number(x.bonusDays||0)}</td><td>${cashV951(x.ded)}</td><td><b>${cashV951(x.net)}</b></td><td><button type="button" class="btn light" onclick="setEmployeeSalaryV951('${x.e.id}')">تحديد / تعديل الراتب</button> <button type="button" class="btn light" onclick="printEmployeePayrollStatementV10('${String(x.e.id).replace(/'/g, "\\'")}', '${month}')">طباعة مفردات المرتب</button></td></tr>`))}</section><section class="panel" style="margin-top:14px"><h3>تسجيل خصم على الراتب</h3><div class="formgrid"><label>الموظف<select id="payEmployeeV951"><option value="">اختر الموظف</option>${employees.map(e=>`<option value="${escV951(e.id)}">${escV951(e.name)}</option>`).join('')}</select></label><label>نوع الخصم<select id="deductionTypeV951"><option value="days">عدد أيام</option><option value="fixed">مبلغ مالي ثابت</option></select></label><label>القيمة<input id="deductionAmountV951" type="number" min="0.01" step="0.01"></label><label>سبب الخصم<input id="deductionReasonV951" type="text"></label></div><div class="actions" style="margin-top:12px"><button type="button" class="btn goldbtn" onclick="addPayrollDeductionV951()">اعتماد الخصم للشهر</button></div></section><section class="panel" style="margin-top:14px"><h3>تفاصيل حركات الشهر</h3>${table(['الموظف','النوع','القيمة المدخلة','قيمة الحركة','السبب / الملاحظة','المعتمد / المصدر','التاريخ'],[...db.payrollEntries.filter(x=>x.month===month).map(x=>`<tr data-pay-kind="ded" data-pay-id="${escV951(x.id)}" ${x.cancelledAt?'data-pay-cancelled="1"':''}><td>${escV951(x.employeeName)}</td><td>${x.deductionType==='days'?'خصم أيام':'خصم مبلغ ثابت'}</td><td>${escV951(x.inputValue??'—')}</td><td>${cashV951(x.amount)}</td><td>${escV951(x.reason||'—')}</td><td>${escV951(x.createdBy||'—')}</td><td>${escV951(String(x.createdAt||'').slice(0,10)||'—')}</td></tr>`),...(db.approvalRequests||[]).filter(x=>x.request_type==='bonus_request'&&x.status==='approved'&&(x.payload?.month||String(x.created_at||'').slice(0,7))===month).map(x=>`<tr data-pay-kind="bonus" data-pay-id="${escV951(x.id)}" ${x.payload?.cancelledAt?'data-pay-cancelled="1"':''}><td>${escV951(x.payload?.employeeName||x.requested_by_name)}</td><td>بونص معتمد</td><td>${cashV951(x.payload?.amount)}</td><td>${Number(x.payload?.approvedDays||0)} يوم</td><td>${cashV951(x.payload?.approvedAmount)}</td><td>${escV951(x.payload?.reason||x.review_note||'—')}</td><td>${escV951(x.reviewed_by_name||x.payload?.approvedBy||x.payload?.grantedBy||x.requested_by_name||'—')}</td><td>${escV951(String(x.reviewed_at||'').slice(0,10)||'—')}</td></tr>`)] )}</section>`;
     }else if(isEmployee()){
       document.getElementById('app').innerHTML=`<div class="pagehead"><div><h1>طلب بونص</h1><div class="sub">اطلب بونصًا ماليًا أو أيامًا إضافية أو الاثنين معًا. لا يضاف أي استحقاق إلا بعد اعتماد الإدارة.</div></div></div><section class="panel"><div class="formgrid"><label>مبلغ البونص بالجنيه (اختياري)<input id="bonusAmountV951" type="number" min="0" step="0.01"></label><label>عدد أيام البونص (اختياري)<input id="bonusDaysV104" type="number" min="0" max="30" step="0.5"></label><label>سبب الطلب<input id="bonusReasonV951" type="text" maxlength="500"></label><label>تاريخ البونص<input id="bonusDateV110" type="date"></label><label>العميل الذي يتحمّل البونص (اختياري)<select id="bonusClientV110"><option value="">— بدون عميل —</option></select></label></div><div class="actions" style="margin-top:12px"><button type="button" data-bonus-submit class="btn goldbtn" onclick="submitBonusRequestV951()">إرسال طلب البونص</button></div></section><section class="panel" style="margin-top:14px"><h3>طلباتي السابقة</h3><div id="myBonusRequestsV951" class="sub">جارٍ تحميل الطلبات…</div></section>`;
       try{const dEl=document.getElementById('bonusDateV110');if(dEl&&!dEl.value)dEl.value=today().slice(0,10);const cEl=document.getElementById('bonusClientV110');if(cEl){const names=[...new Set((db.clients||[]).map(c=>String(c.name||'').trim()).filter(Boolean))].sort(function(a,b){return a.localeCompare(b,'ar')});cEl.innerHTML='<option value="">— بدون عميل —</option>'+names.map(function(n){return '<option value="'+escV951(n)+'">'+escV951(n)+'</option>'}).join('');}}catch(e){}
sb.from('approval_requests').select('id,status,payload,created_at,review_note,reviewed_at').eq('requested_by',currentUser.id).eq('request_type','bonus_request').order('created_at',{ascending:false}).then(({data,error})=>{const el=document.getElementById('myBonusRequestsV951');if(!el)return;if(error){el.textContent='تعذر تحميل الطلبات: '+error.message;return;}el.innerHTML=table(['المبلغ المطلوب','الأيام المطلوبة','المبلغ المعتمد','الأيام المعتمدة','الشهر','الحالة','ملاحظة الإدارة','التاريخ'],(data||[]).map(x=>`<tr><td>${cashV951(x.payload?.amount)}</td><td>${Number(x.payload?.days||0)}</td><td>${x.status==='approved'?cashV951(x.payload?.approvedAmount):'—'}</td><td>${x.status==='approved'?Number(x.payload?.approvedDays||0):'—'}</td><td>${escV951(x.payload?.month||'—')}</td><td>${x.status==='approved'?(x.payload?.cancelledAt?'ملغي':'معتمد'):x.status==='rejected'?'مرفوض':'قيد المراجعة'}</td><td>${escV951(x.review_note||'—')}</td><td>${escV951(String(x.created_at||'').slice(0,10))}</td></tr>`));});
     }else{
       page='dashboard';
       baseRender();
       addPayrollNav();
       return;
     }
     document.getElementById('topTitle').textContent='الرواتب والبونص';document.querySelectorAll('.nav button').forEach(x=>x.classList.toggle('active',x.dataset.page==='payroll'));return;
   }
   if(page==='calendar')page='dashboard';baseRender();addPayrollNav();document.querySelectorAll('#nav [data-page="agenda"],#nav [data-page="calendar"]').forEach(x=>x.remove());
   if(page==='income'&&isAdmin()){const voided=(db.transactions||[]).filter(x=>x.kind==='وارد'&&x.voidedAt);if(voided.length){document.getElementById('app')?.insertAdjacentHTML('beforeend',`<details class="panel" style="margin-top:14px"><summary style="cursor:pointer;font-weight:800">حركات وارد ملغاة ومحفوظة (${voided.length})</summary>${table(['التاريخ','الموكل','رقم الحصر','المبلغ','تاريخ الإلغاء','بواسطة','السبب'],voided.map(x=>`<tr><td>${escV951(x.date)}</td><td>${escV951(x.client)}</td><td>${escV951(x.enrollmentNumber||'—')}</td><td>${cashV951(x.amount)}</td><td>${escV951(x.voidedAt)}</td><td>${escV951(x.voidedBy)}</td><td>${escV951(x.voidReason)}</td></tr>`))}</details>`);}}
   // Expose bonus requests in the manager approvals inbox with explicit approval amount flow.
   if(page==='approvals'&&isAdmin()){
     const rows=(db.approvalRequests||[]).filter(x=>x.status==='pending'&&x.request_type==='bonus_request');
     if(rows.length){const box=document.createElement('section');box.className='panel';box.style.marginTop='16px';box.innerHTML=`<h3>طلبات البونص (${rows.length})</h3>${table(['الموظف','المبلغ المطلوب','الأيام المطلوبة','السبب','الإجراء'],rows.map(x=>`<tr><td>${escV951(x.payload?.employeeName||x.requested_by_name)}</td><td>${cashV951(x.payload?.amount)}</td><td>${Number(x.payload?.days||0)}</td><td>${escV951(x.payload?.reason)}</td><td><button type="button" class="btn goldbtn" onclick="reviewBonusRequestV951('${x.id}',true)">قبول / تعديل</button> <button type="button" class="btn danger" onclick="reviewBonusRequestV951('${x.id}',false)">رفض</button></td></tr>`))}`;document.getElementById('app')?.appendChild(box);}
   }
 };
 // Ensure legacy fee nav continues to work and payroll remains accessible after rerenders.
 // Hide any old agenda navigation if one was injected; never delete its historical data.
 document.querySelectorAll('#nav [data-page="agenda"],#nav [data-page="calendar"]').forEach(x=>x.remove());
 // This bundle now loads after login instead of inside the boot renderer, so put the payroll
 // entry in the nav as soon as the module arrives instead of waiting for the next render.
 try{addPayrollNav();}catch(e){console.warn('[MAKTABY payroll]',e);}
})();
