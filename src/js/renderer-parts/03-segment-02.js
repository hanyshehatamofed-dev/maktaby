/* ===== Legacy UI segment 02 (preserved order) ===== */

/* VERSION 6.0 — office finance, employee wallets, client dossier and searchable fields */
let selectedClientNameV54 = '';
let editingClientIndexV54 = null;
const renderV53Original = render;
const inputFieldV53Original = inputField;
const formSubmitV53Original = $('#form').onsubmit;

const closeModalV53Original = closeModal;
closeModal = function(){ editingClientIndexV54=null; closeModalV53Original(); };

// Client pickers become searchable inputs with a datalist.
inputField = function(f){
  const [k,label,type,req]=f;
  if(type==='client') return `<div class="field"><label>${label}</label><input name="${k}" list="clientOptionsV54" ${req?'required':''} placeholder="اكتب اسم الموكل للبحث أو اختره"><datalist id="clientOptionsV54">${(db.clients||[]).map(c=>`<option value="${esc(c.name)}"></option>`).join('')}</datalist></div>`;
  return inputFieldV53Original(f);
};

// Keep editing support for the full client dossier.
editClient = function(i){
  if(!canManageOffice()) return;
  if(!db.clients[i]) return;
  editingClientIndexV54=i;
  openForm('client');
  fillFormValues(db.clients[i]);
  $('#modalTitle').textContent='تعديل ملف الموكل';
};
$('#form').onsubmit = function(e){
  if(formType==='client' && editingClientIndexV54!==null){
    e.preventDefault();
    const obj=Object.fromEntries(new FormData(e.target).entries());
    const old=db.clients[editingClientIndexV54];
    db.clients[editingClientIndexV54]={...old,...obj};
    editingClientIndexV54=null;closeModal();save();return;
  }
  return formSubmitV53Original.call(this,e);
};

function walletBalanceV54(employeeId){
  return (db.walletTransactions||[]).filter(x=>x.employee_id===employeeId).reduce((s,x)=>s+(x.entry_type==='credit'?1:-1)*(Number(x.amount)||0),0);
}
function moneyV54(n){return (Number(n)||0).toLocaleString('en-US',{maximumFractionDigits:2})+' ج';}
function setV54Page(title,active){
  $('#topTitle').textContent=title;
  document.querySelectorAll('.nav button').forEach(b=>b.classList.toggle('active',b.dataset.page===active));
  const nav=document.getElementById('officeAccountsNav');if(nav)nav.style.display=canManageOffice()?'block':'none';
  const a=document.querySelector('[data-page="accounts"]');if(a)a.textContent=isEmployee()?'مصروفاتي':'مصروفات الشغل';
}
function openClientProfile(name){selectedClientNameV54=name;page='clientProfile';render();}
function openClientProfileByIndexV54(i){const c=(db.clients||[])[i];if(c)openClientProfile(c.name);}
let clientsWorkerRenderSeq=0;
async function renderClientsV54(){
  const renderSeq=++clientsWorkerRenderSeq;
  const q=(window.clientSearchV54||'').trim().toLocaleLowerCase('ar');
  const clients=Array.isArray(db.clients)?db.clients:[];
  const cases=Array.isArray(db.cases)?db.cases:[];
  // One linear pass replaces the old per-client full cases.filter() scan.
  const caseCounts=new Map();
  for(const item of cases){
    const name=String(item?.client||'');
    if(name)caseCounts.set(name,(caseCounts.get(name)||0)+1);
  }
  const indexed=clients.map((client,index)=>({client,index}));
  const matchedIndexes=await window.MAKTABY_COMPUTE.search(indexed.map(({client:c})=>[c.name,c.phone,c.phone2,c.powerOfAttorneyNo,c.subject].map(v=>String(v||'')).join(' ')),q);
  if(renderSeq!==clientsWorkerRenderSeq||page!=='clients')return;
  const matchedSet=new Set(matchedIndexes);const rows=indexed.filter((_,i)=>matchedSet.has(i));
  $('#app').innerHTML=`<div class="pagehead"><div><h1>العملاء</h1><div class="sub">افتح اسم الموكل لعرض ملفه الكامل: القضايا والجلسات والإعلانات والمستندات والمصروفات والوارد.</div></div>${canManageOffice()?'<button class="btn goldbtn" onclick="openForm(\'client\')">+ إضافة موكل</button>':''}</div><div class="toolbar"><input class="search" type="search" placeholder="بحث باسم الموكل أو الهاتف أو رقم التوكيل..." value="${esc(window.clientSearchV54||'')}" oninput="window.clientSearchV54=this.value;scheduleSearchRender()"></div>${table(['اسم الموكل','الهاتف','رقم التوكيل','موضوع الموكل','عدد القضايا','فتح الملف','تعديل'],rows.map(({client:c,index})=>`<tr><td><button class="btn light" onclick="openClientProfileByIndexV54(${index})">${esc(c.name)}</button></td><td>${esc(c.phone||'—')}</td><td>${esc(c.powerOfAttorneyNo||'—')}</td><td>${esc(c.subject||'—')}</td><td>${caseCounts.get(String(c.name||''))||0}</td><td><button class="btn goldbtn" onclick="openClientProfileByIndexV54(${index})">عرض الملف</button></td><td>${canManageOffice()?`<button class="btn light" onclick="editClient(${index})">تعديل</button> <button class="btn danger" onclick="archiveClientV87(${index})">حذف</button>`:'—'}</td></tr>`))}`;
  setV54Page('العملاء','clients');
}

let expensesWorkerRenderSeq=0;
async function renderEmployeeExpensesV54(){
  const renderSeq=++expensesWorkerRenderSeq;
  const month=window.accountMonth||today().slice(0,7), q=(window.expenseSearchV54||'').trim().toLocaleLowerCase('ar');
  const monthRows=(db.cloudExpenses||[]).filter(x=>String(x.date||'').startsWith(month));
  const matchedIndexes=await window.MAKTABY_COMPUTE.search(monthRows.map(x=>[x.client,x.category,x.title,x.employee,x.approvalStatus].map(v=>String(v||'')).join(' ')),q);
  if(renderSeq!==expensesWorkerRenderSeq||page!=='accounts')return;
  const matchedSet=new Set(matchedIndexes);const rows=monthRows.filter((_,i)=>matchedSet.has(i));
  // Aggregate once instead of running separate filter/reduce passes during every render.
  const expenseSummary=rows.reduce((acc,item)=>{
    if(item.approvalStatus==='pending')acc.pending++;
    if(item.approvalStatus==='approved')acc.approvedTotal+=(Number(item.amount)||0);
    return acc;
  },{pending:0,approvedTotal:0});
  const bal=isEmployee()?walletBalanceV54(currentUser.id):null;
  $('#app').innerHTML=`<div class="pagehead"><div><h1>${isEmployee()?'مصروفاتي':'مصروفات الشغل'}</h1><div class="sub">كل مصروف يرسله الموظف يظل معلقًا ولا يخصم من رصيده إلا بعد اعتماد هاني أو أماني.</div></div>${isEmployee()||canManageOffice()?'<button class="btn goldbtn" onclick="openForm(\'expense\')">'+(isEmployee()?'+ تسجيل مصروف عهدة':'+ تسجيل مصروف مكتب')+'</button>':''}</div>${isEmployee()?`<div class="stats"><div class="card"><div class="statlabel">رصيدي الحالي</div><div class="statnum gold">${moneyV54(bal)}</div></div><div class="card"><div class="statlabel">طلبات معلقة</div><div class="statnum">${expenseSummary.pending}</div></div></div>`:''}<div class="toolbar"><label>الشهر:</label><input type="month" value="${month}" onchange="window.accountMonth=this.value;render()"><input class="search" type="search" placeholder="بحث في المصروفات بالموكل أو البند أو البيان أو الموظف..." value="${esc(window.expenseSearchV54||'')}" oninput="window.expenseSearchV54=this.value;scheduleSearchRender()"></div><div class="stats"><div class="card"><div class="statlabel">إجمالي المصروفات المعتمدة</div><div class="statnum">${moneyV54(expenseSummary.approvedTotal)}</div></div><div class="card"><div class="statlabel">عدد الحركات</div><div class="statnum">${rows.length}</div></div></div>${table(['التاريخ','الموكل','البند','البيان','المبلغ','الموظف','الحالة','ملاحظة الاعتماد',...(canReview()?['الإجراء']:[])],rows.map(x=>`<tr><td>${esc(x.date||'—')}</td><td>${esc(x.client||'—')}</td><td>${esc(x.category||'—')}</td><td>${esc(x.title||'—')}</td><td>${moneyV54(x.amount)}</td><td>${esc(x.employee||'—')}</td><td><span class="pill ${x.approvalStatus==='approved'?'done':x.approvalStatus==='rejected'?'late':'open'}">${x.approvalStatus==='approved'?'معتمد':x.approvalStatus==='rejected'?'مرفوض':'بانتظار الاعتماد'}</span></td><td>${esc(x.reviewNote||'—')}</td>${canReview()?`<td>${x.approvalStatus==='pending'?`<button class="btn light" type="button" data-expense-edit-id="${esc(x.cloudId)}">تعديل</button>`:'—'}</td>`:''}</tr>`))}`;
  setV54Page(isEmployee()?'مصروفاتي':'مصروفات الشغل','accounts');
}
function addEmployeeFundsV54(employeeId){
  if(!canManageOffice())return;
  const emp=(db.employees||[]).find(x=>x.id===employeeId);
  if(!emp){alert('لم يتم العثور على حساب الموظف. حدّث الحسابات وتحقق من حالة الحساب في المستخدمين.');return;}
  // Use an in-page dialog instead of window.prompt: Electron/embedded Chromium
  // may suppress or fail to display native prompt dialogs.
  const old=document.getElementById('employeeFundsDialogV928');if(old)old.remove();
  const overlay=document.createElement('div');overlay.id='employeeFundsDialogV928';
  overlay.style.cssText='position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.62);display:flex;align-items:center;justify-content:center;padding:18px;direction:rtl;font-family:Tahoma,Arial,sans-serif';
  overlay.innerHTML=`<section role="dialog" aria-modal="true" aria-labelledby="employeeFundsTitleV928" style="width:min(440px,100%);background:#fff;border-radius:14px;padding:22px;box-shadow:0 18px 60px #0008;color:#172536"><h3 id="employeeFundsTitleV928" style="margin:0 0 8px;color:#14283f">إضافة عهدة للموظف</h3><div style="margin-bottom:16px;color:#536273">الموظف: <b>${String(emp.name||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}</b></div><label style="display:block;margin:10px 0 6px">المبلغ بالجنيه</label><input id="employeeFundsAmountV928" type="number" min="0.01" step="0.01" inputmode="decimal" style="box-sizing:border-box;width:100%;padding:12px;border:1px solid #cbd5df;border-radius:8px;font-size:17px"><label style="display:block;margin:12px 0 6px">بيان الحركة</label><input id="employeeFundsDescV928" type="text" value="تغذية عهدة الموظف" style="box-sizing:border-box;width:100%;padding:12px;border:1px solid #cbd5df;border-radius:8px;font-size:15px"><div id="employeeFundsErrorV928" role="alert" style="color:#b42318;margin-top:9px;min-height:20px"></div><div style="display:flex;gap:10px;justify-content:flex-start;margin-top:12px"><button type="button" id="employeeFundsSaveV928" style="background:#b58a37;color:#fff;border:0;border-radius:8px;padding:10px 20px;cursor:pointer;font-weight:bold">حفظ العهدة</button><button type="button" id="employeeFundsCancelV928" style="background:#e8edf2;color:#243447;border:0;border-radius:8px;padding:10px 18px;cursor:pointer">إلغاء</button></div></section>`;
  document.body.appendChild(overlay);
  const amountInput=overlay.querySelector('#employeeFundsAmountV928');
  const descInput=overlay.querySelector('#employeeFundsDescV928');
  const saveBtn=overlay.querySelector('#employeeFundsSaveV928');
  const close=()=>overlay.remove();
  overlay.querySelector('#employeeFundsCancelV928').addEventListener('click',close);
  overlay.addEventListener('click',e=>{if(e.target===overlay)close();});
  amountInput.focus();
  saveBtn.addEventListener('click',async()=>{
    const amount=Number(amountInput.value);
    if(!Number.isFinite(amount)||amount<=0){overlay.querySelector('#employeeFundsErrorV928').textContent='أدخل مبلغًا صحيحًا أكبر من صفر.';amountInput.focus();return;}
    const description=(descInput.value||'').trim()||'تغذية عهدة الموظف';
    saveBtn.disabled=true;saveBtn.textContent='جارٍ الحفظ...';
    try{
      const {error}=await sb.from('wallet_transactions').insert({employee_id:emp.id,employee_name:emp.name,entry_type:'credit',amount,description,created_by:currentUser.id});
      if(error)throw error;
      close();
      try{await loadCloudState();alert('تمت إضافة العهدة بنجاح.');}
      catch(refreshError){alert('تم تسجيل العهدة على السحابة، لكن تعذر تحديث الشاشة: '+(refreshError.message||refreshError)+'. لا تعِد الإضافة حتى لا تتكرر الحركة.');}
    }catch(err){
      saveBtn.disabled=false;saveBtn.textContent='حفظ العهدة';
      overlay.querySelector('#employeeFundsErrorV928').textContent='تعذر إضافة العهدة: '+(err.message||err);
    }
  });
}
async function editPendingEmployeeExpenseV10(expenseId){
  if(!canReview()){alert('تعديل المصروفات المعلقة متاح للمدير ومديرة المكتب فقط.');return;}
  const item=(db.cloudExpenses||[]).find(x=>String(x.cloudId)===String(expenseId));
  if(!item||item.approvalStatus!=='pending'){alert('لا يمكن تعديل هذا المصروف؛ ربما تمت مراجعته بالفعل. حدّث الشاشة وحاول مرة أخرى.');return;}
  document.getElementById('maktabyPendingExpenseEditV10')?.remove();
  const escV10Edit=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const overlay=document.createElement('div');overlay.id='maktabyPendingExpenseEditV10';
  overlay.style.cssText='position:fixed;inset:0;z-index:2147483000;background:#10203399;display:flex;align-items:center;justify-content:center;padding:16px;direction:rtl';
  const currentClientName=String(item.client||'').trim();
  const clientOptions=(db.clients||[]).filter(c=>c&&String(c.name||'').trim()).map(c=>`<option value="${escV10Edit(String(c.name).trim())}"></option>`).join('');
  const isCurrentGeneral=!item.clientId&&currentClientName==='مصروفات عامة';
  overlay.innerHTML=`<section role="dialog" aria-modal="true" style="width:min(560px,100%);max-height:90vh;overflow:auto;background:#fff;color:#172536;border-radius:16px;padding:22px;box-shadow:0 18px 60px #0005"><h3 style="margin:0 0 6px">تعديل مصروف موظف — قبل الاعتماد</h3><p style="color:#64748b;margin:0 0 16px">الموظف: <b>${escV10Edit(item.employee||'—')}</b> · الحالة: معلق</p><div class="formgrid"><label style="grid-column:1/-1">اسم الموكل / مصروف مكتب<input id="mkExpEditClientV10" type="text" list="mkExpEditClientListV10" maxlength="200" required autocomplete="off" value="${escV10Edit(isCurrentGeneral?'مصروفات عامة':currentClientName)}" placeholder="اكتب للبحث باسم العميل"><datalist id="mkExpEditClientListV10"><option value="مصروفات عامة"></option>${clientOptions}</datalist><small style="display:block;color:#64748b;margin-top:5px">يمكنك الكتابة للبحث، لكن يجب أن يطابق الاسم عميلًا مسجلًا بالضبط، أو اكتب «مصروفات عامة».</small></label><label>قيمة المصروف<input id="mkExpEditAmountV10" type="number" min="0.01" step="0.01" value="${escV10Edit(item.amount)}"></label><label>تاريخ المصروف<input id="mkExpEditDateV10" type="date" value="${escV10Edit(item.date)}"></label><label>نوع المصروف<input id="mkExpEditTypeV10" type="text" maxlength="120" value="${escV10Edit(item.category)}"></label><label style="grid-column:1/-1">البيان / الوصف<input id="mkExpEditDescriptionV10" type="text" maxlength="1000" value="${escV10Edit(item.title)}"></label></div><p style="font-size:12px;color:#64748b">عند تغيير الموكل أو تحويل المصروف إلى مصروف مكتب عام، يُلغى أي ربط سابق بقضية أو اتفاق لهذا الطلب المعلق فقط؛ وسيُختار الاتفاق الصحيح عند الاعتماد إذا كان مصروف موكل.</p><div id="mkExpEditErrorV10" role="alert" style="color:#b42318;min-height:20px"></div><div class="actions"><button type="button" class="btn goldbtn" id="mkExpEditSaveV10">حفظ التعديلات</button><button type="button" class="btn light" id="mkExpEditCancelV10">إلغاء</button></div></section>`;
  document.body.appendChild(overlay);
  const close=()=>overlay.remove();overlay.querySelector('#mkExpEditCancelV10').onclick=close;overlay.addEventListener('click',e=>{if(e.target===overlay)close();});
  overlay.querySelector('#mkExpEditSaveV10').onclick=async()=>{
    const selectedClient=overlay.querySelector('#mkExpEditClientV10').value.trim();
    const normClientName=v=>String(v||'').trim().replace(/\s+/g,' ').toLocaleLowerCase('ar');
    const officeGeneral=normClientName(selectedClient)==='مصروفات عامة';
    const selectedClientRecord=(db.clients||[]).find(c=>c&&normClientName(c.name)===normClientName(selectedClient));
    const clientName=officeGeneral?'مصروفات عامة':String(selectedClientRecord?.name||'').trim();
    const amount=Number(overlay.querySelector('#mkExpEditAmountV10').value),date=overlay.querySelector('#mkExpEditDateV10').value;
    const expenseType=overlay.querySelector('#mkExpEditTypeV10').value.trim(),description=overlay.querySelector('#mkExpEditDescriptionV10').value.trim();
    const errorBox=overlay.querySelector('#mkExpEditErrorV10'),button=overlay.querySelector('#mkExpEditSaveV10');
    if(!Number.isFinite(amount)||amount<=0){errorBox.textContent='أدخل مبلغًا أكبر من صفر.';return;}
    if((!officeGeneral&&!selectedClientRecord)||!date||!expenseType||!description){errorBox.textContent='الاسم غير مسجل في العملاء. اكتب اسمًا مطابقًا لعميل موجود أو «مصروفات عامة»، وأكمل باقي البيانات.';return;}
    button.disabled=true;button.textContent='جارٍ الحفظ...';errorBox.textContent='';
    try{
      const {error}=await sb.rpc('update_pending_employee_expense_v10_v2',{p_expense_id:expenseId,p_client_name:clientName,p_amount:amount,p_expense_type:expenseType,p_description:description,p_expense_date:date});
      if(error)throw error;
      close();await loadCloudState();render();alert('تم حفظ تعديل المصروف. أصبح جاهزًا للمراجعة والاعتماد بالقيمة والبيانات الجديدة.');
    }catch(err){button.disabled=false;button.textContent='حفظ التعديلات';errorBox.textContent='تعذر حفظ التعديل: '+(err?.message||err);}
  };
}
window.editPendingEmployeeExpenseV10=editPendingEmployeeExpenseV10;

async function reviewEmployeeExpenseV54(expenseId,approve){
  if(!canReview())return;
  const note=prompt(approve?'ملاحظة الاعتماد (اختياري)':'سبب الرفض (اختياري)','');if(note===null)return;
  let feeFileId=null;
  if(approve){
    // General office expenses are never linked to a client agreement.
    const {data:expense,error:expenseError}=await sb.from('expenses').select('id,client_id,case_id,client_name,fee_file_id').eq('id',expenseId).single();
    if(expenseError)throw expenseError;
    const norm=v=>String(v||'').trim().replace(/\s+/g,' ').toLocaleLowerCase('ar');
    const isGeneralExpense=norm(expense.client_name)==='مصروفات عامة';
    if(!isGeneralExpense){
      let fq=(isAdmin()?sb.from('fee_files'):sb.from('fee_files_lookup')).select(isAdmin()?'id,title,case_number,client_name,client_id,case_id,agreed_amount':'id,title,case_number,client_name,client_id,case_id').eq('status','open').order('created_at',{ascending:false});
      if(expense.client_id)fq=fq.eq('client_id',expense.client_id);
      const {data:files,error:fileError}=await fq;
      if(fileError)throw fileError;
      const eligible=(files||[]).filter(f=>{
        const sameClient=expense.client_id?String(f.client_id||'')===String(expense.client_id):!!norm(expense.client_name)&&norm(f.client_name)===norm(expense.client_name);
        const sameCase=!expense.case_id||String(f.case_id||'')===String(expense.case_id);
        return sameClient&&sameCase;
      });
      if(!eligible.length){
        // Legacy agreements are stored in the synchronized office state, not in fee_files.
        // Convert only an explicitly matched agreement into a fee_files accounting reference.
        const legacy=(Array.isArray(db.clientFeeAgreements)?db.clientFeeAgreements:[]).filter(a=>!a.deletedAt&&!a.voidedAt&&norm(a.client)===norm(expense.client_name));
        if(!legacy.length){
        const noAgreementClient=(db.clients||[]).find(c=>expense.client_id&&String(c.id)===String(expense.client_id))||(db.clients||[]).find(c=>norm(c.name)===norm(expense.client_name));
        if(noAgreementClient){
          window.__mkFeeDraftFor={name:String(noAgreementClient.name||'').trim(),at:Date.now()};
          alert('لا يوجد اتفاق أتعاب مطابق لهذا الموكل، لذا لا يمكن اعتماد المصروف الآن. سينقلك البرنامج إلى صفحة الموكل مباشرة لتسجيل الاتفاق، وبعد حفظه أعد اعتماد المصروف.');
          openClientProfile(noAgreementClient.name);
          return;
        }
        throw new Error('لم نعثر على اتفاق أتعاب مطابق في ملفات الحسابات أو في الاتفاقات القديمة المتزامنة. راجع اسم الموكل في الاتفاق، ثم افتح «الاتفاق والحسابات» وتأكد من حفظ الاتفاق.');
      }
        let chosenLegacy=legacy[0];
        if(legacy.length>1){const choices=legacy.map((a,i)=>`${i+1}) ${a.description||'اتفاق أتعاب'} — القضية: ${a.caseNumber||'غير محددة'} — المتفق: ${Number(a.total||0)} ج`).join('\n');const answer=prompt('وجدنا أكثر من اتفاق قديم بنفس اسم الموكل. اختر الاتفاق الصحيح قبل الاعتماد:\n'+choices,'1');if(answer===null)return;const n=Number(answer);if(!Number.isInteger(n)||n<1||n>legacy.length)throw new Error('رقم الاتفاق المختار غير صحيح.');chosenLegacy=legacy[n-1];}
        if(!(Number(chosenLegacy.total)>0))throw new Error('الاتفاق القديم لا يحتوي قيمة أتعاب صحيحة؛ راجعه قبل الاعتماد.');
        const legacyId=String(chosenLegacy.id||'');if(!legacyId)throw new Error('الاتفاق القديم لا يحتوي رقمًا تعريفيًا؛ تعذر ربطه بأمان.');
        const {data:created,error:createError}=await sb.from('fee_files').insert({client_name:String(chosenLegacy.client||expense.client_name),case_number:String(chosenLegacy.caseNumber||''),title:String(chosenLegacy.description||'اتفاق أتعاب'),agreed_amount:Number(chosenLegacy.total),legacy_agreement_id:legacyId,status:'open'}).select('id,title,case_number,client_name,agreed_amount').single();
        if(createError){const {data:existing,error:lookupError}=await sb.from('fee_files').select('id,title,case_number,client_name,agreed_amount').eq('legacy_agreement_id',legacyId).maybeSingle();if(lookupError||!existing)throw new Error('تعذر إنشاء مرجع محاسبي للاتفاق القديم: '+(createError.message||createError));eligible.push(existing);}else eligible.push(created);
      }
      let selected=eligible.find(f=>String(f.id)===String(expense.fee_file_id));
      if(!selected){
        const choices=eligible.map((f,i)=>`${i+1}) ${f.title||'اتفاق بدون عنوان'} — ${f.case_number||'بدون رقم قضية'}${isAdmin()?' — '+f.agreed_amount+' ج':''}`).join('\n');
        const answer=prompt('اختر اتفاق الأتعاب الذي سيُرحّل إليه المصروف بكتابة رقمه:\n'+choices,'1');
        if(answer===null)return;
        const n=Number(answer);if(!Number.isInteger(n)||n<1||n>eligible.length)throw new Error('رقم الاتفاق المختار غير صحيح.');
        selected=eligible[n-1];
      }
      feeFileId=selected.id;
    }
  }
  const {error}=await sb.rpc('review_employee_expense_atomic',{p_expense_id:expenseId,p_approve:!!approve,p_note:note,p_fee_file_id:feeFileId});
  if(error)throw error;
  await loadCloudState();
  alert(approve?(feeFileId?'تم اعتماد المصروف وخصمه من عهدة الموظف وترحيله إلى اتفاق الأتعاب.':'تم اعتماد المصروف العام دون ربطه باتفاق أتعاب.'):'تم رفض المصروف ولم يُخصم من عهدة الموظف.');
}
function fixedCommitmentViewV940(c,index){
  const title=String(c?.title??c?.item??'التزام غير مسمى');
  const storedAmount=Number(c?.amount??c?.monthlyAmount)||0;
  /* بند «مرتب <اسم>» بياخد قيمته من صفحة الرواتب (مصدر واحد للحقيقة) بدل رقم مكتوب بإيده. */
  let amount=storedAmount,salaryLinked=false;
  try{
    const normName=v=>String(v||'').replace(/[\u064B-\u065F\u0670]/g,'').replace(/[إأآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/\s+/g,' ').trim().replace(/^[ادم]\s*\.\s*/,'');
    const m=/^مرتب\s+(.+)$/.exec(title.trim().replace(/\s+/g,' '));
    if(m){
      const who=normName(m[1]);
      const rows=((db&&db.payrollSettings)||[]).map(r=>({r,n:normName(r.employeeName)})).filter(x=>x.n);
      let hit=rows.find(x=>x.n===who);
      if(!hit&&who) hit=rows.find(x=>{const parts=x.n.split(' ');return parts.includes(who)||who.split(' ').every(w=>parts.includes(w));});
      const sal=Number(hit&&hit.r&&hit.r.monthlySalary)||0;
      if(sal>0){amount=sal;salaryLinked=true;}
    }
  }catch(e){}
  const dueDay=Number(c?.dueDay)||1;
  const identity='fixed:'+JSON.stringify([title.trim().replace(/\s+/g,' ').toLocaleLowerCase('ar'),storedAmount,dueDay]);
  return {...c,id:c?.id||('legacy-'+identity),title,amount,dueDay,active:c?.active!==false,salaryLinked};
}
// Keep the source-array index attached while hiding soft-deleted rows.
// UI actions must target the original db.fixedCommitments index, never the filtered index.
function activeFixedCommitmentEntries(rows){
  return (Array.isArray(rows)?rows:[]).map((raw,index)=>({index,commitment:fixedCommitmentViewV940(raw,index)}))
    .filter(entry=>entry.commitment.active!==false);
}
function addFixedCommitmentV54(){
  if(!canManageOffice())return;
  const title=prompt('اسم الالتزام الثابت (مثل الإيجار أو الإنترنت)');if(!title)return;
  const amount=Number(prompt('القيمة الشهرية بالجنيه','0'));if(!Number.isFinite(amount)||amount<=0){alert('أدخل مبلغًا صحيحًا.');return;}
  const dueDay=Number(prompt('يوم الاستحقاق من الشهر (1 إلى 31)','1'))||1;
  db.fixedCommitments=db.fixedCommitments||[];db.fixedCommitments.push({id:'commit-'+(globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)),title:title.trim(),amount,dueDay:Math.min(31,Math.max(1,dueDay)),active:true,createdAt:new Date().toISOString(),createdBy:currentUser?.id||null});save();
}
function editFixedCommitmentV54(i){
 if(!canManageOffice())return;const raw=(db.fixedCommitments||[])[i];if(!raw)return;const c=fixedCommitmentViewV940(raw,i);
 const title=prompt('تعديل اسم الالتزام',c.title);if(title===null)return;if(!title.trim()){alert('اسم الالتزام مطلوب.');return;}
 const amountRaw=prompt('تعديل القيمة الشهرية بالجنيه',String(c.amount));if(amountRaw===null)return;const amount=Number(amountRaw);if(!Number.isFinite(amount)||amount<=0){alert('أدخل مبلغًا صحيحًا أكبر من صفر.');return;}
 const dayRaw=prompt('تعديل يوم الاستحقاق (1 إلى 31)',String(c.dueDay));if(dayRaw===null)return;const dueDay=Number(dayRaw);if(!Number.isInteger(dueDay)||dueDay<1||dueDay>31){alert('يوم الاستحقاق يجب أن يكون من 1 إلى 31.');return;}
 db.fixedCommitments[i]={...raw,id:c.id,title:title.trim(),amount,dueDay,active:true};save();render();
}
function deleteFixedCommitmentV54(i){
 if(!canManageOffice())return;const raw=(db.fixedCommitments||[])[i];if(!raw)return;const c=fixedCommitmentViewV940(raw,i);
 if(!confirm('تأكيد حذف الالتزام «'+c.title+'» من القائمة؟\nلن يتم حذف أي حركات سداد سابقة أو تعديل الحسابات التاريخية.'))return;
 // Soft-delete to preserve payment history and prevent orphaning past transactions.
 db.fixedCommitments[i]={...raw,id:c.id,active:false};save();render();
}
async function payFixedCommitmentV54(i){
  if(!canManageOffice())return;
  // A local action lock prevents a rapid double-click from recording two payments.
  if(window.__maktabyFixedPaymentBusy){alert('جارٍ تسجيل عملية سداد أخرى؛ انتظر اكتمالها.');return;}
  window.__maktabyFixedPaymentBusy=true;
  try{
    const rawCommitment=(db.fixedCommitments||[])[i];if(!rawCommitment)return;
    const c=fixedCommitmentViewV940(rawCommitment,i),month=window.officeMonthV54||today().slice(0,7);
    const paid=(db.transactions||[]).filter(x=>x.commitmentId===c.id&&x.commitmentMonth===month).reduce((s,x)=>s+(Number(x.amount)||0),0);
    const remaining=Math.max(0,Number(c.amount)-paid);
    if(remaining<=0.00001){alert('تم سداد الالتزام بالكامل عن هذا الشهر.');return;}
    const raw=prompt('المبلغ المراد سداده الآن؟\nقيمة الالتزام: '+moneyV54(c.amount)+'\nالمسدد سابقًا: '+moneyV54(paid)+'\nالمتبقي: '+moneyV54(remaining),String(remaining));
    if(raw===null)return;const amount=Number(raw);
    if(!Number.isFinite(amount)||amount<=0){alert('أدخل مبلغًا صحيحًا أكبر من صفر.');return;}
    if(amount>remaining+0.00001){alert('المبلغ أكبر من المتبقي. المتبقي '+moneyV54(remaining));return;}
    db.transactions.push({id:'tx-'+(globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)),date:today(),kind:'منصرف',category:'التزامات ثابتة',client:'',title:c.title,amount,notes:'سداد '+(amount>=remaining-0.00001?'نهائي':'جزئي')+' لالتزام ثابت',enteredBy:currentUser.name,commitmentId:c.id,commitmentMonth:month,createdAt:new Date().toISOString()});
    await save();
  }finally{window.__maktabyFixedPaymentBusy=false;}
}
function renderOfficeAccountsV54(){
  if(!canManageOffice()){alert('الحسابات متاحة للمدير ومديرة المكتب فقط.');page='dashboard';render();return;}
  const month=window.officeMonthV54||today().slice(0,7);
  const inc=(db.transactions||[]).filter(x=>x.kind==='وارد'&&String(x.date||'').startsWith(month));
  const oldOut=(db.transactions||[]).filter(x=>x.kind==='منصرف'&&String(x.date||'').startsWith(month));
  const exp=(db.cloudExpenses||[]).filter(x=>x.approvalStatus==='approved'&&String(x.date||'').startsWith(month));
  const officeExpenseQ=(window.officeExpenseSearchV54||'').trim().toLocaleLowerCase('ar');
  const oldOutShown=oldOut.filter(x=>!officeExpenseQ||[x.client,x.category,x.title,x.enteredBy].some(v=>String(v||'').toLocaleLowerCase('ar').includes(officeExpenseQ)));
  const expShown=exp.filter(x=>!officeExpenseQ||[x.client,x.category,x.title,x.employee].some(v=>String(v||'').toLocaleLowerCase('ar').includes(officeExpenseQ)));
  const incomeTotal=inc.reduce((s,x)=>s+(+x.amount||0),0);
  const manualExpenseTotal=oldOut.reduce((s,x)=>s+(Number(x.amount)||0),0);
  const approvedEmployeeExpenseTotal=exp.reduce((s,x)=>s+(Number(x.amount)||0),0);
  const expenseTotal=manualExpenseTotal+approvedEmployeeExpenseTotal;
  const balance=incomeTotal-expenseTotal;
  const allIncome=(db.transactions||[]).filter(x=>x.kind==='وارد').reduce((s,x)=>s+(+x.amount||0),0);
  const allOldOut=(db.transactions||[]).filter(x=>x.kind==='منصرف').reduce((s,x)=>s+(+x.amount||0),0);
  const allApproved=(db.cloudExpenses||[]).filter(x=>x.approvalStatus==='approved').reduce((s,x)=>s+(+x.amount||0),0);
  const cumulativeBalance=allIncome-allOldOut-allApproved;
  const pending=(db.cloudExpenses||[]).filter(x=>x.approvalStatus==='pending');
  const commitments=activeFixedCommitmentEntries(db.fixedCommitments);
  const commitmentTotal=commitments.reduce((s,x)=>s+(Number(x.commitment.amount)||0),0);
  const paidIds=new Set((db.transactions||[]).filter(x=>x.commitmentMonth===month&&x.commitmentId).map(x=>x.commitmentId));
  const staff=(db.employees||[]).filter(x=>x.role==='employee'||x.role==='office_manager');
  $('#app').innerHTML=`<div class="pagehead"><div><h1>الحسابات — الإدارة</h1><div class="sub">ملخص الوارد والمصروفات والرصيد النقدي، مع أرصدة عهد الموظفين والالتزامات الثابتة.</div></div><div class="actions"><button class="btn goldbtn" onclick="openForm('transaction')">+ تسجيل حركة مالية</button><div class="toolbar"><label>الشهر:</label><input type="month" value="${month}" onchange="window.officeMonthV54=this.value;render()"></div></div></div><div class="stats"><div class="card"><div class="statlabel">إجمالي الوارد للشهر</div><div class="statnum gold">${moneyV54(incomeTotal)}</div></div><div class="card"><div class="statlabel">إجمالي المصروفات المعتمدة</div><div class="statnum">${moneyV54(expenseTotal)}</div><div class="sub">حركات منصرف المكتب: ${moneyV54(manualExpenseTotal)} + مصروفات الموظفين المعتمدة: ${moneyV54(approvedEmployeeExpenseTotal)}</div></div><div class="card"><div class="statlabel">رصيد المكتب (الوارد − المصروفات)</div><div class="statnum ${balance>=0?'gold':''}">${moneyV54(balance)}</div></div><div class="card"><div class="statlabel">الالتزامات الثابتة الشهرية</div><div class="statnum">${moneyV54(commitmentTotal)}</div></div><div class="card"><div class="statlabel">صافي الرصيد التراكمي المسجل</div><div class="statnum gold">${moneyV54(cumulativeBalance)}</div></div></div><section class="panel" style="margin-bottom:16px"><div class="pagehead"><h3>طلبات مصروفات الشغل المعلقة (${pending.length})</h3></div>${table(['الموظف','التاريخ','الموكل','البيان','المبلغ','رصيد الموظف قبل الاعتماد','الإجراء'],pending.map(x=>`<tr><td>${esc(x.employee||'—')}</td><td>${esc(x.date)}</td><td>${esc(x.client||'—')}</td><td>${esc(x.title||'—')}</td><td>${moneyV54(x.amount)}</td><td>${moneyV54(walletBalanceV54(x.employeeId))}</td><td><button class="btn light" type="button" data-expense-edit-id="${esc(x.cloudId)}">تعديل</button> <button class="btn goldbtn maktaby-expense-review" type="button" data-expense-review-id="${esc(x.cloudId)}" data-expense-approve="1">اعتماد وخصم</button> <button class="btn light maktaby-expense-review" type="button" data-expense-review-id="${esc(x.cloudId)}" data-expense-approve="0">رفض</button></td></tr>`))}</section><section class="panel" style="margin-bottom:16px"><div class="pagehead"><h3>أرصدة الموظفين</h3></div>${table(['الموظف','الرصيد الحالي','إضافة رصيد'],staff.map(e=>`<tr><td>${esc(e.name)}</td><td><strong>${moneyV54(walletBalanceV54(e.id))}</strong></td><td><button class="btn goldbtn" onclick="addEmployeeFundsV54('${e.id}')">إضافة عهدة</button></td></tr>`))}</section><section class="panel" style="margin-bottom:16px"><div class="pagehead"><h3>الالتزامات الثابتة</h3><button class="btn goldbtn" onclick="addFixedCommitmentV54()">+ إضافة التزام</button></div>${table(['الالتزام','القيمة الشهرية','يوم الاستحقاق','المسدد هذا الشهر','المتبقي','حالة السداد','الإجراء'],commitments.map(({commitment:c,index:sourceIndex})=>{const paid=(db.transactions||[]).filter(x=>x.commitmentId===c.id&&x.commitmentMonth===month).reduce((s,x)=>s+(Number(x.amount)||0),0);const remaining=Math.max(0,Number(c.amount)-paid);const status=remaining<=0.00001?'تم السداد':paid>0?'سداد جزئي':'لم يسدد';return `<tr><td>${esc(c.title)}</td><td>${moneyV54(c.amount)}</td><td>${c.dueDay||'—'}</td><td>${moneyV54(paid)}</td><td>${moneyV54(remaining)}</td><td><span class="pill ${remaining<=0.00001?'done':paid>0?'open':'late'}">${status}</span></td><td>${remaining>0.00001?`<button class="btn light" onclick="payFixedCommitmentV54(${sourceIndex})">تسجيل سداد</button> `:''}<button class="btn light" onclick="editFixedCommitmentV54(${sourceIndex})">تعديل</button> <button class="btn danger" onclick="deleteFixedCommitmentV54(${sourceIndex})">حذف</button></td></tr>`}))}</section><section class="panel"><h3>تفاصيل حركة الشهر</h3><div class="toolbar"><input class="search" type="search" placeholder="بحث في المصروفات بالموكل أو البند أو البيان أو الموظف..." value="${esc(window.officeExpenseSearchV54||'')}" oninput="window.officeExpenseSearchV54=this.value;scheduleSearchRender()"></div><h4>الوارد</h4>${table(['التاريخ','الموكل','البيان','المبلغ'],inc.map(x=>`<tr><td>${esc(x.date)}</td><td>${esc(x.client||'—')}</td><td>${esc(x.title||'—')}</td><td>${moneyV54(x.amount)}</td></tr>`))}<h4>المصروفات المعتمدة</h4>${table(['التاريخ','الموكل','البند','البيان','المبلغ','الموظف'],[...oldOutShown.map(x=>`<tr><td>${esc(x.date)}</td><td>${esc(x.client||'—')}</td><td>${esc(x.category||'—')}</td><td>${esc(x.title||'—')}</td><td>${moneyV54(x.amount)}</td><td>${esc(x.enteredBy||'—')}</td></tr>`),...expShown.map(x=>`<tr><td>${esc(x.date)}</td><td>${esc(x.client||'—')}</td><td>${esc(x.category||'—')}</td><td>${esc(x.title||'—')}</td><td>${moneyV54(x.amount)}</td><td>${esc(x.employee||'—')}</td></tr>`)])}</section>`;
  setV54Page('الحسابات','officeAccounts');
}
async function openClientDocumentV54(id){
  let doc=(db.clientDocuments||[]).find(x=>String(x.id)===String(id));
  if(!doc){alert('بيانات الملف غير موجودة في القائمة. حدّث ملف الموكل وحاول مرة أخرى.');return;}
  const win=window.open('about:blank','_blank');
  try{
    const {data,error}=await sb.storage.from('client-documents').createSignedUrl(doc.storage_path,300,{download:doc.file_name||true});
    if(error)throw error;
    if(!data?.signedUrl)throw new Error('لم يتم إنشاء رابط تحميل للملف.');
    if(win)win.location.href=data.signedUrl;else window.location.href=data.signedUrl;
  }catch(e){if(win)win.close();console.error('openClientDocumentV54',e);alert('تعذر فتح / تحميل الملف: '+(e?.message||String(e)));}
}
async function uploadClientDocumentV54(){
  if(!canManageOffice()){alert('رفع مستندات الموكل متاح للمدير ومديرة المكتب.');return;}
  const input=$('#clientDocumentFileV54');const file=input?.files?.[0];
  if(!file){alert('اختر صورة أو ملفًا أولًا.');return;}
  if(file.size>10*1024*1024){alert('الحد الأقصى لحجم الملف 10 ميجابايت.');return;}
  const button=document.querySelector('button[onclick="uploadClientDocumentV54()"]');
  if(button){button.disabled=true;button.dataset.oldText=button.textContent;button.textContent='جارٍ الرفع والحفظ...';}
  const category=$('#clientDocumentCategoryV54')?.value||'مستند';const isPhoto=category==='صورة الموكل';
  const ext=(file.name.match(/\.([A-Za-z0-9]{1,10})$/)||[])[1]?.toLowerCase()||'bin';
  // Storage keys use ASCII-only generated names; original Arabic filename stays in client_documents.file_name.
  const path=`clients/${crypto.randomUUID()}/${crypto.randomUUID()}.${ext}`;
  try{
    const {error:upError}=await sb.storage.from('client-documents').upload(path,file,{contentType:file.type||'application/octet-stream',upsert:false});
    if(upError){const m=upError.message||String(upError);if(/mime type .* not supported|mime type.*not supported/i.test(m))throw new Error('نوع الملف غير مسموح به في إعدادات مساحة التخزين client-documents. يلزم إضافة نوع الملف إلى Allowed MIME types في Supabase (أو جعلها غير محددة).');throw new Error('فشل رفع الملف إلى مساحة التخزين (client-documents). التفاصيل: '+m+' — راجع وجود Bucket وسياسات INSERT/SELECT.');}
    const payload={client_name:selectedClientNameV54,category,file_name:file.name,storage_path:path,mime_type:file.type||'application/octet-stream',size_bytes:file.size,is_profile_photo:isPhoto,uploaded_by:currentUser.id};
    const {data:inserted,error:dbError}=await sb.from('client_documents').insert(payload).select('id,client_name,category,file_name,storage_path,mime_type,size_bytes,is_profile_photo,uploaded_by,created_at').single();
    if(dbError){console.error('client_documents insert failed; storage object retained',dbError,path);alert('تم رفع الملف إلى التخزين، لكن تعذر تسجيله في قائمة مستندات الموكل. لم نحذف الملف حتى لا يضيع. سبب المشكلة: '+dbError.message);return;}
    const saved=inserted||{...payload,id:crypto.randomUUID(),created_at:new Date().toISOString()};
    db.clientDocuments=[saved,...(db.clientDocuments||[]).filter(x=>x.storage_path!==path)];
    localStorage.setItem(STORAGE_KEY,JSON.stringify(db));
    if(input)input.value='';
    await renderClientProfileV54();
    alert('تم رفع الملف وحفظه، وأصبح ظاهرًا الآن في قائمة المستندات.');
  }catch(err){console.error('uploadClientDocumentV54',err);alert(err.message||'حدث خطأ غير متوقع أثناء رفع الملف.');}
  finally{if(button){button.disabled=false;button.textContent=button.dataset.oldText||'رفع وحفظ';}}
}
async function renderClientProfileV54(){
  const c=(db.clients||[]).find(x=>x.name===selectedClientNameV54);if(!c){page='clients';render();return;}
  const cases=(db.cases||[]).filter(x=>x.client===c.name&&!x.archived);
  const ads=[...(db.announcements||[]),...(db.announcementArchive||[])].filter(x=>x.client===c.name);
  // Always fetch this client's documents directly from Supabase; do not rely only on the cached office state.
  let docs=[]; let docsLoadError='';
  try{
    const {data:clientDocs,error:clientDocsError}=await sb.from('client_documents').select('id,client_name,category,file_name,storage_path,mime_type,size_bytes,is_profile_photo,uploaded_by,created_at').eq('client_name',c.name).order('created_at',{ascending:false});
    if(clientDocsError) throw clientDocsError;
    docs=clientDocs||[];
    db.clientDocuments=[...docs,...(db.clientDocuments||[]).filter(x=>x.client_name!==c.name)];
  }catch(e){
    docsLoadError=e?.message||String(e);
    console.error('client documents list failed',e);
    docs=(db.clientDocuments||[]).filter(x=>x.client_name===c.name);
  }
  const expenses=(db.cloudExpenses||[]).filter(x=>x.client===c.name&&(isEmployee()?x.employeeId===currentUser.id:true));
  const clientOfficeExpenses=canManageOffice()?(db.transactions||[]).filter(x=>x.kind==='منصرف'&&x.client===c.name):[];
 const clientAllExpenses=clientOfficeExpenses.concat(clientBonuses);
 /* بونص الموظفين على الموكل: عرض من المصدر (طلب البونص المعتمد) — مفيش قيد في transactions */
 /* بونص الموظفين على الموكل: قيد مشتق من طلب البونص المعتمد (مفيش صف في transactions،
    فمصاريف المكتب وإجمالياتها ما بتتأثرش — مفيش ازدواج). بيدخل في مصاريف العميل ومجموعها. */
 const clientBonuses=canManageOffice()?(db.approvalRequests||[]).filter(x=>x.request_type==='bonus_request'&&x.status==='approved'&&!x.payload?.cancelledAt&&String(x.payload?.client||'')===String(c.name)).map(x=>({id:'bonus:'+x.id,date:x.payload?.bonusDate||String(x.created_at||'').slice(0,10),category:'بونص موظف',title:(x.payload?.employeeName||'—')+' — '+(x.payload?.bonusType==='days'?'أيام':x.payload?.bonusType==='money_and_days'?'مبلغ وأيام':'مبلغ'),amount:Number(x.payload?.approvedAmount||x.payload?.amount||0),enteredBy:x.requested_by_name||'—',approvalStatus:'approved',source:'bonus'})):[];
  const income=canManageOffice()?(db.transactions||[]).filter(x=>x.kind==='وارد'&&x.client===c.name):[];
  $('#app').innerHTML=`<div class="pagehead"><div><h1>ملف الموكل: ${esc(c.name)}</h1><div class="sub">ملف موحد يضم البيانات الأساسية والقضايا والإعلانات والمستندات والحركة المالية.</div></div><div class="actions"><button class="btn light" onclick="page='clients';render()">العودة للموكلين</button>${canManageOffice()?`<button class="btn goldbtn" onclick="editClient(${db.clients.indexOf(c)})">تعديل بيانات الموكل</button>`:''}</div></div><section class="panel" style="margin-bottom:16px"><div class="grid"><div><h3>البيانات الأساسية</h3><p><b>رقم التوكيل:</b> ${esc(c.powerOfAttorneyNo||'—')}</p><p><b>الهاتف:</b> ${esc(c.phone||'—')} ${c.phone2?' / '+esc(c.phone2):''}</p><p><b>موضوع الموكل:</b> ${esc(c.subject||'—')}</p><p><b>ملاحظات:</b> ${esc(c.notes||'—')}</p></div><div><h3>صورة الموكل</h3><div id="clientPhotoV54" class="empty">لا توجد صورة مرفوعة</div></div></div></section><section class="panel" style="margin-bottom:16px"><div class="pagehead"><h3>المستندات والصور</h3>${canManageOffice()?`<div class="actions"><select id="clientDocumentCategoryV54"><option>مستند</option><option>بطاقة / هوية</option><option>توكيل</option><option>صورة الموكل</option><option>أخرى</option></select><input id="clientDocumentFileV54" type="file" accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.rtf"><button class="btn goldbtn" onclick="uploadClientDocumentV54()">رفع وحفظ</button></div>`:''}</div>${docsLoadError?`<div class="empty" style="color:#9b2c2c">تعذر تحميل قائمة المستندات من قاعدة البيانات: ${esc(docsLoadError)}</div>`:''}${docs.length?table(['اسم الملف','التصنيف','تاريخ الرفع','الحجم','الفتح / التحميل'],docs.map(d=>`<tr><td>${esc(d.file_name||'ملف بدون اسم')}</td><td>${esc(d.category||'مستند')}</td><td>${esc(String(d.created_at||'').slice(0,10))}</td><td>${((Number(d.size_bytes)||0)/1024/1024).toFixed(2)} MB</td><td><button class="btn light" onclick="openClientDocumentV54('${d.id}')">عرض / تحميل</button></td></tr>`)): `<div class="empty">لا توجد مستندات مسجلة لهذا الموكل حتى الآن.</div>`}</section><section class="panel" style="margin-bottom:16px"><h3>القضايا والجلسات</h3>${table(['رقم الدعوى','المحكمة','تاريخ الجلسة الحالية','القرار / المطلوب'],cases.map(x=>`<tr><td>${esc(x.number||'—')}</td><td>${esc(x.court||'—')}</td><td>${esc(x.date||'—')}</td><td>${esc(x.result||x.adjournment||x.action||'—')}</td></tr>`))}</section><section class="panel" style="margin-bottom:16px"><h3>الإعلانات</h3>${table(['رقم الإعلان','المحكمة','تاريخ التسليم','تاريخ الاستلام','من استلم'],ads.map(x=>`<tr><td>${esc(x.number||'—')}</td><td>${esc(x.court||'—')}</td><td>${esc(x.deliveryDate||'—')}</td><td>${esc(x.receivedDate||'—')}</td><td>${esc(x.receivedBy||'—')}</td></tr>`))}</section>${canManageOffice()||isEmployee()?`<section class="panel" style="margin-bottom:16px"><h3>مصروفات الموكل</h3>${table(['التاريخ','البند','البيان','المبلغ','الموظف','الحالة'],[...expenses.map(x=>`<tr><td>${esc(x.date)}</td><td>${esc(x.category||'—')}</td><td>${esc(x.title||'—')}</td><td>${moneyV54(x.amount)}</td><td>${esc(x.employee||'—')}</td><td>${esc(x.approvalStatus==='approved'?'معتمد':x.approvalStatus==='rejected'?'مرفوض':'معلق')}</td></tr>`),...clientAllExpenses.map(x=>`<tr${x.source==='bonus'?' data-bonus="1"':''}><td>${esc(x.date)}</td><td>${esc(x.category||'—')}</td><td>${esc(x.title||'—')}</td><td>${moneyV54(x.amount)}</td><td>${esc(x.enteredBy||'—')}</td><td>معتمد</td></tr>`)])}</section>`:''}`;
  setV54Page('ملف الموكل','clients');
  if(typeof window.mountFeeAccountsV10==='function') window.mountFeeAccountsV10({type:'client',id:c.id||c.name,name:c.name,container:$('#app')});
  const photo=docs.find(x=>x.is_profile_photo);if(photo){const {data}=await sb.storage.from('client-documents').createSignedUrl(photo.storage_path,300);if(data?.signedUrl)$('#clientPhotoV54').innerHTML=`<img src="${data.signedUrl}" alt="صورة الموكل" style="max-width:180px;max-height:180px;object-fit:contain;border-radius:12px">`;}
}
function renderAnnouncementsV54(){
  const q=(window.announcementSearch||'').trim().toLocaleLowerCase('ar');
  const rows=(db.announcements||[]).map((a,index)=>({a,index})).filter(({a})=>!a.archived&&!a.delivered&&(!q||[a.client,a.number,a.court,a.bailiff,a.kind,a.status].some(v=>String(v||'').toLocaleLowerCase('ar').includes(q)))).sort((x,y)=>{
    const courtX=String(x.a.court||'محكمة غير محددة').trim(),courtY=String(y.a.court||'محكمة غير محددة').trim();
    const courtOrder=courtX.localeCompare(courtY,'ar',{sensitivity:'base'});
    return courtOrder||String(x.a.deliveryDate||'9999-12-31').localeCompare(String(y.a.deliveryDate||'9999-12-31'));
  });
  let selected=rows.find(x=>x.index===Number(window.announcementSelectedIndex));
  if(!selected&&rows.length){selected=rows[0];window.announcementSelectedIndex=selected.index;}
  const a=selected?.a, idx=selected?.index;
  const state=a?.status||'قيد الإعلان';
  const stateClass=state==='تم الاستلام'?'received':state==='تم الإعلان'?'done':state==='بانتظار الاستلام'?'waiting':state.includes('أعيد')?'returned':'pending';
  const action=isLimitedStaff()?`<button class="btn light" onclick="event.stopPropagation();editAnnouncement(${idx})">طلب تعديل</button> <button class="btn goldbtn" onclick="event.stopPropagation();requestAnnouncementReceived(${idx})">طلب اعتماد الاستلام</button>`:isEmployee()?`<button class="btn goldbtn" onclick="event.stopPropagation();requestAnnouncementReceived(${idx})">طلب اعتماد الاستلام</button>`:canManageOffice()?`<button class="btn light" onclick="event.stopPropagation();editAnnouncement(${idx})">تعديل</button> <button class="btn goldbtn" onclick="event.stopPropagation();markAnnouncementReceived(${idx})">تأكيد الاستلام</button>`:'—';
  const statusControl=canManageOffice()&&a?`<label class="v109-ad-status-control">تحديث حالة الإعلان<select onchange="setAnnouncementLifecycleV10(${idx},this.value)">${['تم التسليم للمحضرين','قيد الإعلان','أعلن لجهة الإدارة','أعيد بدون إعلان لعدم الاستدلال','تم الإعلان','تم الاستلام'].map(st=>`<option value="${esc(st)}" ${(a.status||'قيد الإعلان')===st?'selected':''}>${esc(st)}</option>`).join('')}</select></label>`:'';
  const details=a?`<section class="panel v109-ad-detail" aria-live="polite">
    <div class="v109-ad-detail-head"><h3>بيان الإعلان المحدد</h3><span class="v109-ad-badge ${stateClass}">${esc(state)}</span></div>
    <div class="v109-ad-detail-grid">
      <div><span>الموكل</span><b>${esc(a.client||'—')}</b></div><div><span>رقم الإعلان</span><b>${esc(a.number||'—')}</b></div><div><span>المحكمة</span><b>${esc(a.court||'—')}</b></div>
      <div><span>نوع الإعلان</span><b>${esc(a.kind||'—')}</b></div><div><span>تاريخ التسليم للمحضرين</span><b>${esc(a.deliveryDate||'—')}</b></div><div><span>تاريخ الجلسة</span><b>${esc(a.session||'—')}</b></div>
      <div><span>المحضر</span><b>${esc(a.bailiff||'—')}</b></div><div><span>تاريخ الاستلام</span><b>${esc(a.receivedDate||'—')}</b></div><div><span>من استلم</span><b>${esc(a.receivedBy||'—')}</b></div>
      <div class="wide"><span>ملاحظات الإعلان</span><b>${esc(a.notes||'—')}</b></div>
    </div>
    <div class="v109-ad-detail-actions">${statusControl}<div class="v109-ad-buttons">${action}</div></div>
  </section>`:`<section class="panel v109-ad-detail v109-ad-empty"><h3>بيان الإعلان</h3><p>لا توجد إعلانات مطابقة للبحث حاليًا.</p></section>`;
  $('#app').innerHTML=`<div class="pagehead"><div><h1>الإعلانات</h1><div class="sub">متابعة الإعلان وتاريخ التسليم والاستلام واسم مستلم الإعلان.</div></div>${canManageOffice()||isLimitedStaff()?`<button class="btn goldbtn" onclick="openForm('announcement')">${isLimitedStaff()?'طلب إضافة إعلان':'+ إضافة إعلان'}</button>`:''}</div>
  <div class="toolbar v109-ad-toolbar"><input class="search" type="search" placeholder="بحث بالموكل أو رقم الإعلان أو المحكمة أو المحضر..." value="${esc(window.announcementSearch||'')}" oninput="window.announcementSearch=this.value;scheduleSearchRender()"></div>
  <section class="panel v109-ad-list-panel"><div class="v109-ad-list-title"><h3>قائمة الإعلانات</h3><span>${rows.length} إعلان</span></div><div class="v109-ad-table-scroll"><table class="v109-ad-table"><thead><tr><th>#</th><th>الموكل</th><th>رقم الإعلان</th><th>المحكمة</th><th>نوع الإعلان</th><th>المحضر</th><th>تاريخ الإعلان</th><th>الحالة</th><th>إجراءات</th></tr></thead><tbody>${(()=>{let lastCourt=null;return rows.map(({a:r,index},n)=>{const court=String(r.court||'محكمة غير محددة').trim()||'محكمة غير محددة';const heading=court!==lastCourt?`<tr class="v109-ad-court-group"><td colspan="9"><span>⚖ ${esc(court)}</span><small>${rows.filter(x=>(String(x.a.court||'محكمة غير محددة').trim()||'محكمة غير محددة')===court).length} إعلان</small></td></tr>`:'';lastCourt=court;return heading+`<tr class="${index===idx?'selected':''}" onclick="window.announcementSelectedIndex=${index};renderAnnouncementsV54()"><td>${n+1}</td><td>${esc(r.client||'—')}</td><td>${esc(r.number||'—')}</td><td class="v109-ad-court-cell">${esc(r.court||'—')}</td><td>${esc(r.kind||'—')}</td><td>${esc(r.bailiff||'—')}</td><td>${esc(r.deliveryDate||'—')}</td><td><span class="v109-ad-badge ${((r.status||'قيد الإعلان')==='تم الاستلام'?'received':(r.status||'').includes('تم الإعلان')?'done':(r.status||'').includes('بانتظار')?'waiting':(r.status||'').includes('أعيد')?'returned':'pending')}">${esc(r.status||'قيد الإعلان')}</span></td><td><button class="v109-ad-more" type="button" onclick="event.stopPropagation();window.announcementSelectedIndex=${index};renderAnnouncementsV54()">•••</button></td></tr>`;}).join('')})()||`<tr><td colspan="9" class="empty">لا توجد إعلانات قيد المتابعة.</td></tr>`}</tbody></table></div></section>${details}`;
  setV54Page('الإعلانات','announcements');
}
window.renderEnumerationsV11=function(){
  const q=(window.enumerationSearch||'').trim().toLocaleLowerCase('ar');
  const courtFilter=window.enumerationCourt||'';
  const UNK='محكمة غير محددة';
  const courtOf=x=>String(x.court||'').trim()||UNK;
  const src=db.enumerations||[];
  const allCourts=[...new Set(src.map(courtOf))].sort((a,b)=>a.localeCompare(b,'ar'));
  const rows=src.map((x,i)=>({x,i})).filter(({x})=>(!courtFilter||courtOf(x)===courtFilter)&&(!q||[x.accused,x.caseNumber,x.enrollmentNumber,x.court,x.prosecution,x.victim].some(v=>String(v||'').toLocaleLowerCase('ar').includes(q))));
  rows.sort((a,b)=>courtOf(a.x).localeCompare(courtOf(b.x),'ar')||String(a.x.enrollmentNumber||'').localeCompare(String(b.x.enrollmentNumber||''),'ar',{numeric:true}));
  const limit=Number(window.enumerationLimit)||300;
  const shown=rows.slice(0,limit);
  const counts={};rows.forEach(({x})=>{const c=courtOf(x);counts[c]=(counts[c]||0)+1});
  const prosec=new Set(src.map(x=>String(x.prosecution||'').trim()).filter(Boolean)).size;
  const noCourt=src.filter(x=>!String(x.court||'').trim()).length;
  const canEdit=canManageOffice();
  const stat=(n,l)=>`<div class="v11-en-stat"><b>${n}</b><span>${l}</span></div>`;
  let last=null;
  const body=shown.map(({x,i},n)=>{
    const c=courtOf(x);
    const head=c!==last?`<tr class="v109-ad-court-group"><td colspan="9"><span>⚖ ${esc(c)}</span><small>${counts[c]} رقم حصر</small></td></tr>`:'';
    last=c;
    const acts=canEdit?`<button class="v11-en-btn" type="button" onclick="editEnumeration(${i})">تعديل</button><button class="v11-en-btn danger" type="button" onclick="deleteEnumerationV10(${i})">حذف</button>`:'—';
    return head+`<tr><td>${n+1}</td><td><span class="v11-en-no">${esc(x.enrollmentNumber||'—')}</span></td><td class="v11-en-name">${esc(x.accused||'—')}</td><td>${esc(x.caseNumber||'—')}</td><td>${esc(x.prosecution||'—')}</td><td>${esc(x.lastSessionDate||'—')}</td><td>${esc(x.lastQuestionDate||'—')}</td><td>${esc(x.victim||'—')}</td><td class="v11-en-acts">${acts}</td></tr>`;
  }).join('');
  const more=rows.length>shown.length?`<div class="v11-en-more"><button class="v11-en-btn" type="button" onclick="window.enumerationLimit=${limit+300};render()">عرض المزيد (${rows.length-shown.length} متبقي)</button></div>`:'';
  $('#app').innerHTML=`<div class="pagehead"><div><h1>أرقام الحصر</h1><div class="sub">سجل متابعة أرقام الحصر مجمّعة حسب المحكمة، مع النيابة وآخر جلسة وآخر سؤال.</div></div>${canManageOffice()||isLimitedStaff()?'<button class="btn goldbtn" onclick="openForm(\'enumeration\')">+ إضافة رقم حصر</button>':''}</div>
  <div class="v11-en-stats">${stat(src.length,'إجمالي أرقام الحصر')}${stat(allCourts.filter(c=>c!==UNK).length,'محكمة')}${stat(prosec,'نيابة')}${stat(noCourt,'بدون محكمة محددة')}</div>
  <div class="toolbar v109-ad-toolbar"><input class="search" type="search" placeholder="بحث بالمتهم أو رقم القضية أو رقم الحصر أو النيابة أو المجني عليه..." value="${esc(window.enumerationSearch||'')}" oninput="window.enumerationSearch=this.value;window.enumerationLimit=300;scheduleSearchRender()"><select class="v11-en-select" onchange="window.enumerationCourt=this.value;window.enumerationLimit=300;render()"><option value="">كل المحاكم</option>${allCourts.map(c=>`<option value="${esc(c)}" ${c===courtFilter?'selected':''}>${esc(c)}</option>`).join('')}</select></div>
  <section class="panel v109-ad-list-panel"><div class="v109-ad-list-title"><h3>سجل أرقام الحصر</h3><span>${rows.length} رقم حصر</span></div><div class="v11-en-scroll"><table class="v109-ad-table v11-en-table"><thead><tr><th>#</th><th>رقم الحصر</th><th>اسم المتهم</th><th>رقم القضية</th><th>النيابة</th><th>آخر جلسة</th><th>آخر سؤال</th><th>المجني عليه</th><th>إجراءات</th></tr></thead><tbody>${body||'<tr><td colspan="9" class="empty">لا توجد أرقام حصر مطابقة للبحث.</td></tr>'}</tbody></table></div>${more}</section>`;
  if(typeof setV54Page==='function')setV54Page('أرقام الحصر','enumerations');
};
render = function(){
  if(page==='officeAccounts'){renderOfficeAccountsV54();return;}
  if(page==='clientProfile'){renderClientProfileV54();return;}
  if(page==='clients'){renderClientsV54();return;}
  if(page==='accounts'){renderEmployeeExpensesV54();return;}
  if(page==='announcements'){renderAnnouncementsV54();return;}
  if(page==='enumerations'&&typeof canViewEnumerations==='function'&&canViewEnumerations()){window.renderEnumerationsV11();return;}
  renderV53Original();
  if(page==='approvals'&&canReview()){const pendingExpenses=(db.cloudExpenses||[]).filter(x=>x.approvalStatus==='pending');$('#app').insertAdjacentHTML('beforeend',`<section class="panel" style="margin-top:18px"><h3>طلبات اعتماد مصروفات الشغل (${pendingExpenses.length})</h3>${table(['الموظف','التاريخ','الموكل','البيان','المبلغ','الإجراء'],pendingExpenses.map(x=>`<tr><td>${esc(x.employee||'—')}</td><td>${esc(x.date||'—')}</td><td>${esc(x.client||'—')}</td><td>${esc(x.title||'—')}</td><td>${moneyV54(x.amount)}</td><td><button class="btn light" type="button" data-expense-edit-id="${esc(x.cloudId)}">تعديل</button> <button class="btn goldbtn maktaby-expense-review" type="button" data-expense-review-id="${esc(x.cloudId)}" data-expense-approve="1">اعتماد وخصم</button> <button class="btn light maktaby-expense-review" type="button" data-expense-review-id="${esc(x.cloudId)}" data-expense-approve="0">رفض</button></td></tr>`))}</section>`);}
  const nav=document.getElementById('officeAccountsNav');if(nav)nav.style.display=canManageOffice()?'block':'none';
  const a=document.querySelector('[data-page="accounts"]');if(a)a.textContent=isEmployee()?'مصروفاتي':'مصروفات الشغل';
};

// Expenses submitted by employees remain pending; manager-entered office expenses are immediately approved.
const expenseSubmitV54Original = $('#form').onsubmit;
$('#form').onsubmit = function(e){
  if(formType==='client' && editingClientIndexV54!==null){
    e.preventDefault();const obj=Object.fromEntries(new FormData(e.target).entries());const old=db.clients[editingClientIndexV54];db.clients[editingClientIndexV54]={...old,...obj};editingClientIndexV54=null;closeModal();save();return;
  }
  if(formType==='announcement' && editingAnnouncementIndex!==null && canManageOffice()){
    e.preventDefault();const obj=Object.fromEntries(new FormData(e.target).entries());obj.delivered=!!obj.receivedDate;obj.archived=!!obj.receivedDate;obj.status=obj.receivedDate?'تم الاستلام':'قيد الإعلان';if(obj.receivedDate&&!obj.receivedBy)obj.receivedBy=currentUser.name;const idx=editingAnnouncementIndex;editingAnnouncementIndex=null;if(obj.receivedDate){db.announcements.splice(idx,1);db.announcementArchive.push({...obj,archiveDate:today()});}else db.announcements[idx]={...db.announcements[idx],...obj};closeModal();save();return;
  }
  if(formType==='expense'){
    e.preventDefault();if(!isEmployee()&&!canManageOffice()){alert('ليس لديك صلاحية تسجيل المصروفات.');return;}
    const form=e.target;if(form.dataset.expenseSubmitting==='1')return;
    const obj=Object.fromEntries(new FormData(form).entries());
    (async()=>{
      const submitButtons=[...form.querySelectorAll('button[type=submit],input[type=submit]')];
      const oldLabels=submitButtons.map(b=>b.textContent||b.value||'');
      form.dataset.expenseSubmitting='1';submitButtons.forEach(b=>{b.disabled=true;if(b.tagName==='INPUT')b.value='جارٍ الحفظ...';else b.textContent='جارٍ الحفظ...';});
      let storageKey='';
      try{
        if(!navigator.onLine){
          const {data:{session},error:sessionError}=await sb.auth.getSession();
          if(sessionError||!session?.user?.id)throw sessionError||new Error('لا توجد جلسة دخول محفوظة؛ لا يمكن حفظ المصروف دون اتصال.');
          const generalName=String(obj.client||'').trim().replace(/\s+/g,' ').toLocaleLowerCase('ar');
          if(isAdmin() && generalName==='مصروفات عامة')throw new Error('مصروفات المكتب العامة تحتاج اتصالًا مباشرًا لاعتمادها؛ لم نسجلها محليًا. اترك النافذة مفتوحة وأعد المحاولة عند عودة الاتصال.');
          const amount=Number(obj.amount);if(!Number.isFinite(amount)||amount<=0)throw new Error('أدخل مبلغًا صحيحًا أكبر من صفر.');
          const user=session.user;
          const fingerprint=JSON.stringify([user.id,obj.client||'',obj.category||'',obj.title||'',obj.notes||'',amount,obj.date||today()]);
          let hash=2166136261;for(let i=0;i<fingerprint.length;i++){hash^=fingerprint.charCodeAt(i);hash=Math.imul(hash,16777619);}
          storageKey='maktaby:expense-submit:'+user.id+':'+(hash>>>0).toString(16);
          let submissionKey=localStorage.getItem(storageKey);
          if(!submissionKey){submissionKey=globalThis.crypto?.randomUUID?.();if(!submissionKey)throw new Error('المتصفح لا يدعم إنشاء معرف آمن لطلب المصروف.');localStorage.setItem(storageKey,submissionKey);}
          const offlinePayload={client_name:obj.client,expense_type:obj.category,description:obj.title+(obj.notes?' | '+obj.notes:''),amount,expense_date:obj.date||today(),employee_id:user.id,employee_name:currentUser.name,approval_status:'pending',submission_key:submissionKey};
          if(!window.MAKTABY_OFFLINE?.enqueueExpense)throw new Error('التخزين المحلي الآمن غير متاح؛ لم يتم حفظ المصروف.');
          await window.MAKTABY_OFFLINE.enqueueExpense(offlinePayload,user.id,storageKey);
          closeModal();alert('تم حفظ المصروف على هذا الجهاز في قائمة انتظار آمنة، ولم يُرسل بعد. سيُرسل تلقائيًا عند عودة الإنترنت مع بقاء البرنامج مفتوحًا وتسجيل الدخول بالحساب نفسه.');return;
        }
        const {data:{user},error:userError}=await sb.auth.getUser();if(userError||!user?.id)throw userError||new Error('تعذر تحديد حساب المستخدم.');
        const fingerprint=JSON.stringify([user.id,obj.client||'',obj.category||'',obj.title||'',obj.notes||'',Number(obj.amount),obj.date||today()]);
        let hash=2166136261;for(let i=0;i<fingerprint.length;i++){hash^=fingerprint.charCodeAt(i);hash=Math.imul(hash,16777619);}
        storageKey='maktaby:expense-submit:'+user.id+':'+(hash>>>0).toString(16);
        let submissionKey=localStorage.getItem(storageKey);
        if(!submissionKey){submissionKey=globalThis.crypto?.randomUUID?.();if(!submissionKey)throw new Error('المتصفح لا يدعم إنشاء معرف آمن لطلب المصروف.');localStorage.setItem(storageKey,submissionKey);}
        const payload={client_name:obj.client,expense_type:obj.category,description:obj.title+(obj.notes?' | '+obj.notes:''),amount:Number(obj.amount),expense_date:obj.date||today(),employee_id:user.id,employee_name:currentUser.name,approval_status:'pending',submission_key:submissionKey};
        if(isAdmin() && (String(currentUser?.name||'').toLocaleLowerCase('ar').includes('هاني') || /hany.*shehata|shehata.*hany/i.test(String(currentUser?.name||'')))){
          const generalName=String(obj.client||'').trim().replace(/\s+/g,' ').toLocaleLowerCase('ar');
          if(generalName==='مصروفات عامة'){
            const {error:directError}=await sb.rpc('create_manager_expense_direct_v10',{p_client_name:'مصروفات عامة',p_expense_type:obj.category,p_description:obj.title+(obj.notes?' | '+obj.notes:''),p_amount:Number(obj.amount),p_expense_date:obj.date||today(),p_employee_name:currentUser.name});
            if(directError)throw directError;localStorage.removeItem(storageKey);closeModal();await loadCloudState();alert('تم تسجيل مصروف المكتب مباشرة واعتماده دون الخصم من عهدة الموظف أو انتظار اعتماد.');return;
          }
          // Hany's client-specific expenses follow the normal pending workflow so the manager can
          // select the correct fee agreement at review; never route them through the office-only RPC.
        }
        const {error:insertError}=await sb.from('expenses').insert(payload);
        if(insertError){
          // A retry after a lost response reuses the same key. Treat the unique hit as success only if its row exists.
          if(insertError.code==='23505'){
            const existing=await sb.from('expenses').select('id').eq('submission_key',submissionKey).maybeSingle();
            if(existing.error||!existing.data?.id)throw insertError;
          }else throw insertError;
        }
        localStorage.removeItem(storageKey);closeModal();await loadCloudState();alert('تم تسجيل المصروف وإرساله للاعتماد. مصروفات الموكل تُراجع وتُرحّل إلى اتفاقها، أما «مصروفات عامة» فلا تحتاج إلى اتفاق أتعاب.');
      }catch(err){
        // A dropped connection may occur after the browser reported itself online.
        // Reuse the same idempotency key so a server-side success is never duplicated.
        if((!navigator.onLine || err instanceof TypeError || /fetch|network|connection|اتصال/i.test(String(err?.message||''))) && window.MAKTABY_OFFLINE?.enqueueExpense){
          try{
            const {data:{session}}=await sb.auth.getSession();
            const generalName=String(obj.client||'').trim().replace(/\s+/g,' ').toLocaleLowerCase('ar');
            if(session?.user?.id && !(isAdmin() && generalName==='مصروفات عامة')){
              const amount=Number(obj.amount);if(!Number.isFinite(amount)||amount<=0)throw new Error('قيمة المصروف غير صحيحة.');
              const user=session.user;
              const fingerprint=JSON.stringify([user.id,obj.client||'',obj.category||'',obj.title||'',obj.notes||'',amount,obj.date||today()]);
              let hash=2166136261;for(let i=0;i<fingerprint.length;i++){hash^=fingerprint.charCodeAt(i);hash=Math.imul(hash,16777619);}
              storageKey='maktaby:expense-submit:'+user.id+':'+(hash>>>0).toString(16);
              let submissionKey=localStorage.getItem(storageKey);if(!submissionKey){submissionKey=globalThis.crypto?.randomUUID?.();if(!submissionKey)throw new Error('معرف المحاولة الآمن غير متاح.');localStorage.setItem(storageKey,submissionKey);}
              const retryPayload={client_name:obj.client,expense_type:obj.category,description:obj.title+(obj.notes?' | '+obj.notes:''),amount,expense_date:obj.date||today(),employee_id:user.id,employee_name:currentUser.name,approval_status:'pending',submission_key:submissionKey};
              await window.MAKTABY_OFFLINE.enqueueExpense(retryPayload,user.id,storageKey);closeModal();
              alert('انقطع الاتصال أثناء الإرسال؛ احتفظنا بالمصروف في قائمة الانتظار بنفس معرف العملية لمنع التكرار. سيعاد إرساله عند عودة الاتصال مع بقاء البرنامج مفتوحًا.');return;
            }
          }catch(queueError){console.warn('MAKTABY could not queue interrupted expense:',queueError);}
        }
        alert('تعذر تأكيد تسجيل المصروف: '+err.message+'\nاحتفظنا بمعرف المحاولة لإعادة المحاولة بأمان؛ لا تنشئ طلبًا جديدًا قبل مراجعة الحالة.');
      }finally{
        if(form.isConnected){delete form.dataset.expenseSubmitting;submitButtons.forEach((b,i)=>{b.disabled=false;if(b.tagName==='INPUT')b.value=oldLabels[i];else b.textContent=oldLabels[i];});}
      }
    })();return;
  }
  return expenseSubmitV54Original.call(this,e);
};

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



