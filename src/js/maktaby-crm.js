/* MAKTABY CRM feature bundle — lazy-loaded on first navigation. */
// V6.2 CRM PRO additive module for Hany Law Office V5.4
(function(){
 const crmState={rows:[],activities:[],q:'',status:'',selected:null,showArchive:false};window.__maktabyClearCrmOnLogout=()=>{crmState.rows=[];crmState.activities=[];crmState.selected=null;crmState.loaded=false;crmState.q='';crmState.status='';crmState.showArchive=false;};
 const oldRender=render;
 const escC=s=>esc(String(s??''));
 function crmNav(){const nav=document.getElementById('nav');if(!nav)return;let b=nav.querySelector('[data-page="crm"]');if(!canManageOffice()){if(b)b.remove();return;}if(!b){b=document.createElement('button');b.dataset.page='crm';b.textContent='CRM — العملاء المحتملون';nav.insertBefore(b,nav.children[1]||null);b.onclick=()=>{if(!currentUser||!canManageOffice())return;page='crm';render();};}b.hidden=false;}
 async function loadCRM(){if(!canManageOffice()){crmState.rows=[];crmState.activities=[];crmState.selected=null;throw new Error('بيانات العملاء المحتملين متاحة للمدير ومديرة المكتب فقط.');}const {data,error}=await sb.from('crm_leads').select('id,client_name,phone,phone2,national_id,email,address,legal_type,lead_source,notes,expected_fees,assigned_to,lead_status,next_followup,created_at,updated_at').order('created_at',{ascending:false});if(error)throw error;crmState.rows=data||[];}
 async function loadActivities(id){const {data,error}=await sb.from('crm_activities').select('id,lead_id,activity_type,activity_date,next_followup,description,created_by').eq('lead_id',id).order('activity_date',{ascending:false});if(error)throw error;crmState.activities=data||[];}
 // Coalesce simultaneous CRM reads; every later call fetches fresh data.
 let crmLeadsReadInFlight=null;const loadCRMOriginal=loadCRM;loadCRM=async function(){if(crmLeadsReadInFlight)return crmLeadsReadInFlight;const task=loadCRMOriginal();crmLeadsReadInFlight=task;try{return await task;}finally{if(crmLeadsReadInFlight===task)crmLeadsReadInFlight=null;}};
 const crmActivityReadsInFlight=new Map();const loadActivitiesOriginal=loadActivities;loadActivities=async function(id){const key=String(id);if(crmActivityReadsInFlight.has(key))return crmActivityReadsInFlight.get(key);const task=loadActivitiesOriginal(id);crmActivityReadsInFlight.set(key,task);try{return await task;}finally{if(crmActivityReadsInFlight.get(key)===task)crmActivityReadsInFlight.delete(key);}};
 const statuses=['جديد','تم التواصل','متابعة','تم تحديد مقابلة','تم التعاقد','مرفوض'];
 window.crmRefreshV6=async()=>{try{await loadCRM();await renderCRM();}catch(e){alert('تعذر تحميل CRM: '+e.message);}};
 window.crmAddV6=()=>{const f=document.getElementById('crmLeadForm');if(!f)return;f.reset();f.dataset.editId='';f.dataset.editing='0';const h=document.getElementById('crmLeadFormTitle'),b=document.getElementById('crmLeadSubmit'),c=document.getElementById('crmLeadCancel');if(h)h.textContent='إضافة عميل محتمل';if(b)b.textContent='حفظ العميل المحتمل';if(c)c.hidden=true;f.client_name.focus();};
 window.crmEditLeadV10=id=>{if(!canManageOffice())return alert('تعديل بيانات العملاء المحتملين متاح للمدير ومديرة المكتب فقط.');const x=crmState.rows.find(a=>String(a.id)===String(id));if(!x)return alert('تعذر العثور على العميل المحتمل.');const f=document.getElementById('crmLeadForm');if(!f)return;f.reset();for(const k of ['client_name','phone','national_id','phone2','email','address','legal_type','lead_source','lead_status','expected_fees','next_followup','assigned_to','notes']){const el=f.elements.namedItem(k);if(el)el.value=x[k]??'';}f.dataset.editId=String(id);f.dataset.editing='1';const h=document.getElementById('crmLeadFormTitle'),b=document.getElementById('crmLeadSubmit'),c=document.getElementById('crmLeadCancel');if(h)h.textContent='تعديل بيانات العميل المحتمل';if(b)b.textContent='حفظ التعديلات';if(c)c.hidden=false;f.scrollIntoView({behavior:'smooth',block:'center'});f.elements.namedItem('client_name')?.focus();};
 window.crmCancelEditV10=()=>window.crmAddV6();
 window.crmSaveLeadV6=async(e)=>{e.preventDefault();if(!canManageOffice())return alert('إضافة العملاء المحتملين أو تعديل بياناتهم متاح للمدير ومديرة المكتب فقط.');const f=e.target;const editId=f.dataset.editId||'';const v=Object.fromEntries(new FormData(f).entries());v.client_name=String(v.client_name||'').trim();v.phone=String(v.phone||'').trim();v.national_id=String(v.national_id||'').trim();if(v.national_id&&!/^\d{14}$/.test(v.national_id)){alert('الرقم القومي يجب أن يتكون من 14 رقمًا.');return;}v.expected_fees=v.expected_fees?Number(v.expected_fees):null;v.assigned_to=v.assigned_to||null;v.next_followup=v.next_followup||null;const norm=x=>String(x||'').replace(/[\s()+-]/g,'').toLocaleLowerCase('ar');const duplicate=crmState.rows.find(x=>String(x.id)!==String(editId)&&(norm(v.phone)&&norm(x.phone)===norm(v.phone)||norm(v.client_name)&&norm(x.client_name)===norm(v.client_name)));if(duplicate){alert('يوجد عميل آخر مسجل بالفعل بالاسم أو رقم الهاتف نفسه. لم يتم حفظ التعديل.');return;}try{let result;if(editId){result=await sb.from('crm_leads').update({...v,updated_at:new Date().toISOString()}).eq('id',editId).select('id').maybeSingle();if(result.error)throw result.error;if(!result.data)throw new Error('لم يتم تأكيد تحديث السجل؛ راجع صلاحيات قاعدة البيانات.');}else{result=await sb.from('crm_leads').insert(v);if(result.error)throw result.error;}f.dataset.editId='';f.dataset.editing='0';f.reset();await loadCRM();await renderCRM();alert(editId?'تم تحديث بيانات العميل المحتمل بنجاح.':'تم حفظ العميل المحتمل.');}catch(err){alert('تعذر '+(editId?'تحديث':'حفظ')+' بيانات العميل المحتمل: '+err.message);}};
 window.crmStatusV6=async(id,value)=>{if(!canManageOffice())return alert('تعديل العملاء المحتملين متاح للمدير ومديرة المكتب فقط.');const {error}=await sb.from('crm_leads').update({lead_status:value,updated_at:new Date().toISOString()}).eq('id',id);if(error){alert('تعذر تحديث الحالة: '+error.message);return;}await loadCRM();await renderCRM();};
 window.crmOpenV6=async(id)=>{if(!canManageOffice())return alert('عرض متابعات العملاء المحتملين متاح للمدير ومديرة المكتب فقط.');crmState.selected=id;try{await loadActivities(id);await renderCRM();const lead=crmState.rows.find(x=>x.id===id);if(lead&&window.mountFeeAccountsV10)window.mountFeeAccountsV10({type:'lead',id:lead.id,name:lead.client_name,container:$('#app')});}catch(e){alert('تعذر تحميل سجل المتابعة: '+e.message);}};
 window.crmAddActivityV6=async(e)=>{e.preventDefault();if(!canManageOffice())return alert('إضافة المتابعات متاحة للمدير ومديرة المكتب فقط.');const f=e.target;const v=Object.fromEntries(new FormData(f).entries());v.lead_id=crmState.selected;v.created_by=currentUser.id;v.activity_date=v.activity_date?new Date(v.activity_date).toISOString():new Date().toISOString();v.next_followup=v.next_followup||null;try{const {error}=await sb.from('crm_activities').insert(v);if(error)throw error;if(v.next_followup){const {error:followErr}=await sb.from('crm_leads').update({next_followup:v.next_followup,updated_at:new Date().toISOString()}).eq('id',crmState.selected);if(followErr)throw followErr;}await loadCRM();await loadActivities(crmState.selected);await renderCRM();alert('تم حفظ المتابعة وتحديث موعد المتابعة القادمة.');}catch(err){alert('تم تسجيل المتابعة أو تعذر استكمال تحديث الموعد: '+err.message);}};
 const crmConverting=new Set();
 const crmNorm=v=>String(v??'').trim().replace(/\s+/g,' ').toLocaleLowerCase('ar');
 const crmPhoneNorm=v=>String(v??'').replace(/[^0-9]/g,'');
 function crmFindClientForLead(lead){
  const clients=Array.isArray(db.clients)?db.clients:[];
  return clients.find(c=>String(c.crmLeadId||'')===String(lead.id)) || clients.find(c=>crmNorm(c.name)===crmNorm(lead.client_name)||(crmPhoneNorm(lead.phone)&&crmPhoneNorm(c.phone)===crmPhoneNorm(lead.phone))) || null;
 }
 window.crmConvertV6=async(id)=>{
  const lead=crmState.rows.find(x=>String(x.id)===String(id));if(!lead)return;
  if(!canManageOffice()){alert('تحويل العميل المحتمل إلى موكل متاح للمدير أو مديرة المكتب فقط.');return;}
  if(crmConverting.has(String(id)))return;
  db.clients=Array.isArray(db.clients)?db.clients:[];
  const linked=db.clients.find(c=>String(c.crmLeadId||'')===String(id));
  if(linked){
   try{const {data,error}=await sb.from('crm_leads').update({lead_status:'تم التعاقد',updated_at:new Date().toISOString()}).eq('id',id).select('id').maybeSingle();if(error)throw error;if(!data)throw new Error('ملف الموكل موجود بالفعل، لكن تعذر تحديث حالة العميل المحتمل.');await loadCRM();await renderCRM();alert('العميل مرتبط بالفعل بملف موكل: '+linked.name+' — تم التحقق من الربط.');}catch(e){alert('ملف الموكل موجود بالفعل، وتعذر استكمال تحديث حالة العميل المحتمل: '+e.message);}return;
  }
  const duplicate=crmFindClientForLead(lead);
  if(duplicate){alert('يوجد ملف موكل مطابق بالاسم أو رقم الهاتف ('+duplicate.name+'). لم يتم إنشاء ملف مكرر. راجع ملف الموكل الموجود.');return;}
  if(!confirm('إنشاء ملف موكل جديد من بيانات «'+lead.client_name+'»؟ سيتم الاحتفاظ بسجل العميل المحتمل ومتابعاته، ولن تُنشأ قضية تلقائيًا.'))return;
  crmConverting.add(String(id));
  const before=db.clients.slice();
  try{
   const clientId='client_'+(globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'_'+Math.random().toString(36).slice(2));
   const client={clientId,crmLeadId:String(lead.id),name:String(lead.client_name||'').trim(),nationalId:String(lead.national_id||'').trim(),phone:lead.phone||'',phone2:lead.phone2||'',address:lead.address||'',email:lead.email||'',subject:lead.legal_type||'',fees:lead.expected_fees??'',notes:('مصدر CRM: '+(lead.lead_source||'غير محدد')+' | '+(lead.notes||'')).trim()};
   db.clients.push(client);
   try{await saveCloudState();}catch(saveErr){db.clients=before;try{localStorage.setItem(STORAGE_KEY,JSON.stringify(db));}catch(_){}throw saveErr;}
   const {data:updated,error:upErr}=await sb.from('crm_leads').update({lead_status:'تم التعاقد',updated_at:new Date().toISOString()}).eq('id',id).select('id').maybeSingle();
   if(upErr||!updated){
    // Keep the created client linked by crmLeadId so retrying cannot create a duplicate.
    throw upErr||new Error('تم حفظ ملف الموكل، لكن تعذر تأكيد حالة العميل المحتمل. حدّث البيانات ثم أعد المحاولة؛ لن ينشأ ملف موكل مكرر.');
   }
   await loadCloudState();await loadCRM();await renderCRM();alert('تم تحويل العميل المحتمل بنجاح إلى ملف موكل. رقم الملف: '+clientId+' — وتم الاحتفاظ بسجل المتابعات.');
  }catch(err){alert('تعذر إتمام التحويل: '+(err?.message||err));}
  finally{crmConverting.delete(String(id));}
 };
 window.crmToggleArchiveV87=async()=>{crmState.showArchive=!crmState.showArchive;crmState.q='';crmState.status='';await renderCRM()};
 window.crmArchiveLeadV87=async(id)=>{if(!canManageOffice()){alert('نقل العملاء المحتملين للأرشيف متاح للمدير أو مديرة المكتب فقط.');return;}const x=crmState.rows.find(a=>a.id===id);if(!x)return alert('لم يتم العثور على العميل المحتمل.');if(x.lead_status==='مؤرشف'){crmState.showArchive=true;await renderCRM();return alert('العميل موجود بالفعل في الأرشيف.');}if(!confirm('نقل العميل المحتمل «'+x.client_name+'» إلى أرشيف العملاء المحتملين؟ لن يتم حذف بياناته أو سجل متابعاته.'))return;try{const {data,error}=await sb.from('crm_leads').update({lead_status:'مؤرشف',updated_at:new Date().toISOString()}).eq('id',id).neq('lead_status','مؤرشف').select('id').maybeSingle();if(error)throw error;if(!data)throw new Error('لم يتم تأكيد تحديث السجل. لم نحذف أي بيانات. راجع صلاحيات قاعدة البيانات RLS أو حدّث الصفحة للتحقق.');crmState.selected=null;await loadCRM();crmState.showArchive=true;await renderCRM();alert('تم نقل العميل المحتمل إلى الأرشيف بنجاح. بيانات العميل وسجل المتابعات ما زالت محفوظة.');}catch(e){alert('تعذر نقل العميل المحتمل للأرشيف. لم ينفذ النظام أي حذف نهائي. التفاصيل: '+e.message);}};
 window.crmRestoreLeadV87=async(id)=>{if(!canManageOffice())return;const x=crmState.rows.find(a=>a.id===id);if(!x)return alert('لم يتم العثور على العميل المحتمل في الأرشيف.');const restoreStatus=(x.archived_from_status&&x.archived_from_status!=='مؤرشف')?x.archived_from_status:'متابعة';const {data,error}=await sb.from('crm_leads').update({lead_status:restoreStatus,updated_at:new Date().toISOString()}).eq('id',id).eq('lead_status','مؤرشف').select('id').maybeSingle();if(error)return alert('تعذرت الاستعادة: '+error.message);if(!data)return alert('لم تتم الاستعادة؛ لم يتم العثور على السجل أو لا توجد صلاحية للتعديل.');await loadCRM();crmState.showArchive=false;await renderCRM();alert('تمت استعادة العميل المحتمل.');};
 window.crmPurgeLeadV87=async(id)=>{if(!canManageOffice())return;const x=crmState.rows.find(a=>a.id===id);if(!x||!confirm('حذف نهائي للعميل «'+x.client_name+'»؟ لا يمكن التراجع عن هذه الخطوة.'))return;const {error:activityError}=await sb.from('crm_activities').delete().eq('lead_id',id);if(activityError)return alert('تعذر حذف سجل المتابعات المرتبط: '+activityError.message);const {error}=await sb.from('crm_leads').delete().eq('id',id);if(error)return alert('تعذر الحذف النهائي: '+error.message);await loadCRM();await renderCRM()};
 function openLeadDocumentV87(id,tab){if(!canManageOffice())return alert('مستندات العملاء المحتملين متاحة للمدير ومديرة المكتب فقط.');const x=crmState.rows.find(a=>a.id===id);if(!x)return;document.getElementById('maktabyLeadDocsModal')?.remove();const modal=document.createElement('div');modal.id='maktabyLeadDocsModal';modal.style.cssText='position:fixed;inset:0;z-index:10050;background:rgba(10,20,35,.72);display:flex;align-items:flex-start;justify-content:center;padding:3vh 12px;overflow:auto';modal.innerHTML='<div style="width:min(1050px,100%);max-height:94vh;overflow:auto;background:var(--bg,#fff);border-radius:14px;padding:18px;box-shadow:0 20px 60px #0005"><div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px"><h2 style="margin:0">إصدار '+(tab==='poa'?'توكيل':'عقد اتفاق أتعاب')+'</h2><button class="btn danger" type="button" onclick="document.getElementById(\'maktabyLeadDocsModal\').remove()">إغلاق ×</button></div><div id="docsTab"></div></div>';document.body.appendChild(modal);window.maktabyDocsTab(tab);if(tab==='poa'){document.getElementById('pClient').value=x.client_name||'';document.getElementById('pNid').value=x.national_id||'';}else{document.getElementById('cClient').value=x.client_name||'';document.getElementById('cNid').value=x.national_id||'';document.getElementById('cAddress').value=x.address||'';document.getElementById('cScope').value=x.legal_type||'';document.getElementById('cFee').value=x.expected_fees||'';}}
 window.crmIssuePoaV87=id=>openLeadDocumentV87(id,'poa');window.crmIssueContractV87=id=>openLeadDocumentV87(id,'contract');
 let crmWorkerRenderSeq=0;
 function contractedSectionV10(q){
  const rows=crmState.rows.filter(x=>x.lead_status==='تم التعاقد').filter(x=>!q||[x.client_name,x.phone,x.legal_type].map(v=>String(v||'')).join(' ').toLocaleLowerCase('ar').includes(q));
  const total=rows.reduce((t,x)=>t+(Number(x.expected_fees)||0),0);
  const body=rows.length?table(['العميل','الهاتف','نوع المسألة','المصدر','الحالة','قيمة الأتعاب','إجراء'],rows.map(x=>`<tr><td><b>${escC(x.client_name)}</b></td><td>${x.phone?`<a href="tel:${escC(x.phone)}">${escC(x.phone)}</a>`:'—'}</td><td>${escC(x.legal_type||'—')}</td><td>${escC(x.lead_source||'—')}</td><td><select onchange="crmStatusV6('${x.id}',this.value)">${statuses.map(s=>`<option ${x.lead_status===s?'selected':''}>${s}</option>`).join('')}</select></td><td>${moneyV54(x.expected_fees||0)}</td><td><button class="btn light" onclick="crmOpenV6('${x.id}')">المتابعات</button>${canManageOffice()?` <button class="btn goldbtn" onclick="crmConvertV6('${x.id}')">${db.clients?.some(c=>String(c.crmLeadId||'')===String(x.id))?'تم التحويل ✓':'تحويل إلى موكل'}</button> <button class="btn light" onclick="crmIssuePoaV87('${x.id}')">إصدار توكيل</button> <button class="btn light" onclick="crmIssueContractV87('${x.id}')">إصدار عقد</button>`:''}</td></tr>`)):'<div class="empty">لا يوجد عملاء متعاقدون حاليًا.</div>';
  return `<section class="panel" id="crmContractedV10" style="margin-bottom:16px"><div class="pagehead"><div><h3>العملاء المتعاقدون (${rows.length})</h3><div class="sub">العملاء الذين تم التعاقد معهم. لا تُحسب أتعابهم ضمن إجماليات العملاء المحتملين.</div></div><div class="sub">إجمالي أتعاب المتعاقدين: <b>${moneyV54(total)}</b></div></div>${body}</section>`;
 }
 async function renderCRM(){
  const renderSeq=++crmWorkerRenderSeq;
  if(!canManageOffice()){crmState.rows=[];crmState.activities=[];crmState.selected=null;const app=document.getElementById('app');if(app)app.innerHTML='<div class="notice" role="alert">قسم العملاء المحتملين متاح للمدير ومديرة المكتب فقط.</div>';return;}
  // CRM lead-entry isolation: never replace the CRM DOM while the temporary lead form is being edited.
  const activeLeadForm=document.getElementById('crmLeadForm');
  if(activeLeadForm && activeLeadForm.dataset.editing==='1') return;
  const q=crmState.q.toLocaleLowerCase('ar');const eligible=crmState.rows.filter(x=>(crmState.showArchive?x.lead_status==='مؤرشف':x.lead_status!=='مؤرشف'&&x.lead_status!=='تم التعاقد')&&(!crmState.status||x.lead_status===crmState.status));
  const matchedIndexes=await window.MAKTABY_COMPUTE.search(eligible.map(x=>[x.client_name,x.phone,x.phone2,x.national_id,x.email,x.address,x.legal_type,x.lead_source,x.notes].map(v=>String(v||'')).join(' ')),q);
  if(renderSeq!==crmWorkerRenderSeq||page!=='crm')return;
  const matchedSet=new Set(matchedIndexes);const rows=eligible.filter((x,i)=>matchedSet.has(i));
  const total=crmState.rows.filter(x=>x.lead_status!=='تم التعاقد').length,contracted=crmState.rows.filter(x=>x.lead_status==='تم التعاقد').length,follow=crmState.rows.filter(x=>x.next_followup&&x.next_followup<=today()&&!['تم التعاقد','مرفوض'].includes(x.lead_status)).length;
  const selected=crmState.rows.find(x=>x.id===crmState.selected);
  $('#app').innerHTML=`<div class="pagehead"><div><h1>إدارة العملاء المحتملين — CRM PRO</h1><div class="sub">إدارة بيانات العملاء المحتملين، منع التكرار، متابعة الاتصالات، والانتقال المنظم إلى سجل الموكلين.</div></div><div class="actions"><button class="btn light" onclick="crmRefreshV6()">تحديث</button></div></div>
  <div class="stats"><div class="card"><div class="statlabel">إجمالي العملاء المحتملين</div><div class="statnum gold">${total}</div></div><div class="card"><div class="statlabel">متابعات مستحقة</div><div class="statnum">${follow}</div></div><div class="card"><div class="statlabel">تم التعاقد</div><div class="statnum">${contracted}</div></div><div class="card"><div class="statlabel">قيمة الأتعاب المتوقعة</div><div class="statnum gold">${moneyV54(crmState.rows.filter(x=>x.lead_status!=='تم التعاقد').reduce((s,x)=>s+(Number(x.expected_fees)||0),0))}</div></div></div>
  <section class="panel" style="margin-bottom:16px"><h3 id="crmLeadFormTitle">إضافة عميل محتمل</h3><form id="crmLeadForm" onfocusin="this.dataset.editing='1'" onsubmit="crmSaveLeadV6(event)"><div class="formgrid">
  <div class="field"><label>اسم العميل *</label><input name="client_name" required></div><div class="field"><label>رقم الهاتف *</label><input name="phone" required></div><div class="field"><label>الرقم القومي</label><input name="national_id" maxlength="14" inputmode="numeric" placeholder="14 رقمًا"></div><div class="field"><label>هاتف إضافي</label><input name="phone2"></div><div class="field"><label>البريد الإلكتروني</label><input name="email" type="email"></div><div class="field"><label>العنوان</label><input name="address"></div><div class="field"><label>نوع المسألة القانونية</label><input name="legal_type" placeholder="مدني، جنائي، أسرة، شركات..."></div><div class="field"><label>مصدر العميل</label><select name="lead_source"><option value="إحالة">إحالة</option><option value="فيسبوك">فيسبوك</option><option value="واتساب">واتساب</option><option value="عميل سابق">عميل سابق</option><option value="إعلان">إعلان</option><option value="أخرى">أخرى</option></select></div><div class="field"><label>الحالة</label><select name="lead_status">${statuses.map(s=>`<option>${s}</option>`).join('')}</select></div><div class="field"><label>الأتعاب المتوقعة (جنيه)</label><input name="expected_fees" type="number" min="0" step="0.01"></div><div class="field"><label>تاريخ المتابعة القادمة</label><input name="next_followup" type="date"></div><div class="field"><label>الموظف المسؤول</label><select name="assigned_to"><option value="">بدون تحديد</option>${(db.employees||[]).map(emp=>`<option value="${escC(emp.id)}" ${emp.id===currentUser?.id?'selected':''}>${escC(emp.name||emp.username||'موظف')}</option>`).join('')}</select></div><div class="field full"><label>ملاحظات</label><textarea name="notes" rows="2"></textarea></div></div><div class="actions" style="margin-top:14px"><button id="crmLeadSubmit" class="btn goldbtn" type="submit">حفظ العميل المحتمل</button><button id="crmLeadCancel" class="btn light" type="button" onclick="crmCancelEditV10()" hidden>إلغاء التعديل</button></div></form></section>
  <section class="panel" style="margin-bottom:16px"><div class="toolbar"><button class="btn light" onclick="crmToggleArchiveV87()">${crmState.showArchive?'العودة للعملاء المحتملين':'أرشيف العملاء المحتملين'}</button><input class="search" placeholder="بحث بالاسم أو الهاتف أو الرقم القومي أو نوع المسألة..." value="${escC(crmState.q)}" oninput="crmStateSearchV6(this.value)"><select onchange="crmStatusFilterV6(this.value)"><option value="">كل الحالات</option>${statuses.map(s=>`<option ${crmState.status===s?'selected':''}>${s}</option>`).join('')}</select></div>${table(['العميل','الهاتف','الرقم القومي','نوع المسألة','المصدر','الحالة','الأتعاب المتوقعة','المتابعة القادمة','إجراء'],rows.map(x=>`<tr><td><div style="display:flex;flex-direction:column;align-items:flex-start;gap:6px"><b>${escC(x.client_name)}</b>${crmState.showArchive?"":`<button class="btn danger" style="padding:5px 9px;font-size:12px;white-space:nowrap" title="نقل العميل المحتمل إلى الأرشيف" onclick="crmArchiveLeadV87('${x.id}')">حذف / نقل للأرشيف</button>`}</div></td><td>${x.phone?`<a href="tel:${escC(x.phone)}">${escC(x.phone)}</a> <a target="_blank" rel="noopener" href="https://wa.me/${String(x.phone).replace(/[^0-9]/g,'')}" title="واتساب">واتساب</a>`:'—'}</td><td>${escC(x.national_id||'—')}</td><td>${escC(x.legal_type||'—')}</td><td>${escC(x.lead_source||'—')}</td><td>${crmState.showArchive?'<span class="pill">مؤرشف</span>':`<select onchange="crmStatusV6('${x.id}',this.value)">${statuses.map(s=>`<option ${x.lead_status===s?'selected':''}>${s}</option>`).join('')}</select>`}</td><td>${moneyV54(x.expected_fees||0)}</td><td>${escC(x.next_followup||'—')}</td><td><button class="btn light" onclick="crmOpenV6('${x.id}')">المتابعات</button> ${!crmState.showArchive&&canManageOffice()?`<button class="btn light" onclick="crmEditLeadV10('${x.id}')">تعديل البيانات</button>`:''} ${crmState.showArchive?`<button class="btn light" onclick="crmRestoreLeadV87('${x.id}')">استعادة</button><button class="btn danger" onclick="crmPurgeLeadV87('${x.id}')">حذف نهائي</button>`:!canManageOffice()?'':`<button class="btn goldbtn" style="display:block;min-width:125px;margin-bottom:6px" onclick="crmConvertV6('${x.id}')">${db.clients?.some(c=>String(c.crmLeadId||'')===String(x.id))?'تم التحويل ✓':'تحويل إلى موكل'}</button><button class="btn light" onclick="crmIssuePoaV87('${x.id}')">إصدار توكيل</button><button class="btn light" onclick="crmIssueContractV87('${x.id}')">إصدار عقد</button><button class="btn danger" title="نقل العميل المحتمل للأرشيف مع الاحتفاظ ببياناته" onclick="crmArchiveLeadV87('${x.id}')">حذف / نقل للأرشيف</button>`}</td></tr>`))}</section>
  ${crmState.showArchive?'':contractedSectionV10(q)}
  ${selected?`<section class="panel"><div class="pagehead"><div><h3>سجل متابعة: ${escC(selected.client_name)}</h3><div class="sub">${escC(selected.phone||'')} — ${escC(selected.email||'')}</div></div><button class="btn light" onclick="crmCloseDetailV6()">إغلاق</button></div><form onsubmit="crmAddActivityV6(event)"><div class="formgrid"><div class="field"><label>نوع التواصل</label><select name="activity_type"><option>مكالمة</option><option>واتساب</option><option>اجتماع</option><option>بريد إلكتروني</option><option>أخرى</option></select></div><div class="field"><label>تاريخ التواصل</label><input name="activity_date" type="datetime-local"></div><div class="field"><label>المتابعة القادمة</label><input name="next_followup" type="date"></div><div class="field full"><label>تفاصيل التواصل</label><textarea name="description" required rows="2"></textarea></div></div><button class="btn goldbtn" style="margin-top:12px">حفظ المتابعة</button></form><h3 style="margin-top:20px">سجل الاتصالات والاجتماعات</h3>${table(['النوع','التاريخ','التفاصيل','المتابعة القادمة'],crmState.activities.map(a=>`<tr><td>${escC(a.activity_type)}</td><td>${escC(String(a.activity_date||'').replace('T',' ').slice(0,16))}</td><td>${escC(a.description)}</td><td>${escC(a.next_followup||'—')}</td></tr>`))}</section>`:''}`;
  $('#topTitle').textContent='CRM — العملاء المحتملون';document.querySelectorAll('.nav button').forEach(b=>b.classList.toggle('active',b.dataset.page==='crm'));
 }
 window.crmStateSearchV6=v=>{crmState.q=v;clearTimeout(window.__maktabyCrmSearchTimer);window.__maktabyCrmSearchTimer=setTimeout(()=>{if(page==='crm'){renderCRM().then(()=>{if(page!=='crm'||crmState.q!==v)return;const el=$('#app input.search');if(el){el.focus();try{el.setSelectionRange(v.length,v.length);}catch(_){}}});}},220);};
 window.crmStatusFilterV6=async v=>{crmState.status=v;await renderCRM();};window.crmCloseDetailV6=async()=>{crmState.selected=null;await renderCRM();};
 function crmLoadErrorText(e){return (e&&e.name==='MaktabyTimeout')?'انتهت مهلة تحميل بيانات العملاء المحتملين من السيرفر. تحقق من الاتصال ثم أعد المحاولة.':'تعذر تحميل بيانات العملاء المحتملين الآن. تحقق من الاتصال ثم أعد المحاولة.';}
 // Keep the raw error in the console; show the office a clear, retryable message instead.
 function crmShowLoadFailure(e){crmState.loaded=false;try{console.error('CRM load failed:',e);}catch(_){}const app=$('#app');if(app)app.innerHTML=`<div class="panel" role="alert"><h3>تعذر تحميل بيانات CRM</h3><p class="muted">${escC(crmLoadErrorText(e))}</p><div class="actions"><button class="btn goldbtn" type="button" onclick="crmRetryLoadV11()">إعادة المحاولة</button></div></div>`;}
 window.crmRetryLoadV11=async function(){if(window.__mkCrmRetrying)return;window.__mkCrmRetrying=true;const app=$('#app');if(app)app.innerHTML='<div class="panel">جارٍ إعادة تحميل بيانات CRM...</div>';try{await loadCRM();crmState.loaded=true;await renderCRM();}catch(e){crmShowLoadFailure(e);}finally{window.__mkCrmRetrying=false;}};
 render=function(){crmNav();if(page==='crm'&&!canManageOffice()){page='dashboard';crmState.rows=[];crmState.activities=[];crmState.selected=null;crmState.loaded=false;oldRender();return;}if(page==='crm'){if(!currentUser){return;}if(!crmState.loaded){$('#app').innerHTML='<div class="panel">جارٍ تحميل بيانات CRM...</div>';crmState.loaded=true;loadCRM().then(()=>renderCRM()).then(()=>{const lead=crmState.rows.find(x=>x.id===crmState.selected);if(page==='crm'&&lead&&window.mountFeeAccountsV10)window.mountFeeAccountsV10({type:'lead',id:lead.id,name:lead.client_name,container:$('#app')});}).catch(e=>{crmShowLoadFailure(e);});return;}renderCRM().then(()=>{const lead=crmState.rows.find(x=>x.id===crmState.selected);if(page==='crm'&&lead&&window.mountFeeAccountsV10)window.mountFeeAccountsV10({type:'lead',id:lead.id,name:lead.client_name,container:$('#app')});});return;}oldRender();if(page==='dashboard'&&canManageOffice()&&!crmState.loaded&&!crmState.dashboardLoadInFlight){crmState.dashboardLoadInFlight=true;loadCRM().then(()=>{crmState.loaded=true;if(page==='dashboard'){const card=[...document.querySelectorAll('.dash-stat')].find(el=>el.querySelector('.dash-stat-label')?.textContent?.trim()==='عميل محتمل');const value=card?.querySelector('.dash-stat-value');if(value)value.textContent=crmState.rows.filter(x=>!['تم التعاقد','مؤرشف'].includes(x.lead_status)).length;}}).catch(err=>{crmState.loaded=false;console.warn('تعذر تحديث عداد العملاء المحتملين:',err);const card=[...document.querySelectorAll('.dash-stat')].find(el=>el.querySelector('.dash-stat-label')?.textContent?.trim()==='عميل محتمل');const value=card?.querySelector('.dash-stat-value');if(value)value.textContent='—';}).finally(()=>{crmState.dashboardLoadInFlight=false;});}};
 const oldLogin=doLogin;doLogin=async function(){crmState.rows=[];crmState.activities=[];crmState.selected=null;crmState.loaded=false;await oldLogin();if(currentUser){crmState.loaded=false;crmNav();}};
 const oldBootRender=render; // navigation is injected on every render after login
 document.addEventListener('click',e=>{const b=e.target.closest('[data-page="crm"]');if(b&&currentUser){e.preventDefault();if(!canManageOffice()){b.remove();alert('قسم العملاء المحتملين متاح للمدير ومديرة المكتب فقط.');return;}page='crm';crmState.loaded=false;render();}});
})();




/* ===== Lead POA: official general litigation POA draft (added Nov 27) ===== */
;(function(){
 const X=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const KEY='mkPoaAgentsV1';
 const loadAgents=()=>{try{const a=JSON.parse(localStorage.getItem(KEY)||'[]');return Array.isArray(a)?a:[]}catch(_){return[]}};
 const saveAgents=a=>{try{localStorage.setItem(KEY,JSON.stringify(a))}catch(_){}};
 const prevClear=window.__maktabyClearCrmOnLogout;
 window.__maktabyClearCrmOnLogout=function(){try{localStorage.removeItem(KEY)}catch(_){}if(typeof prevClear==='function')return prevClear.apply(this,arguments)};
 const BODY='وذلك في جميع القضايا التي ترفع منه أو عليه أمام جميع المحاكم، وفي تقديم الأوراق لقلم المحضرين وتسلمها، وفي الطعن بالتزوير وطلب تحليف اليمين الحاسمة وردها وقبولها، والطعن في تقارير الخبراء والمحكمين وردهم واستبدالهم، وفي طلب تعيين الخبراء، وفي الحضور أمام جميع المحاكم بكافة أنواعها من قضايا وتصرفات وخلافه، والمحاكم الحسبية للأحوال الشخصية، وفي التقرير بعمل المعارضات والالتماسات والإشكالات والاستئناف في جميع القضايا المدنية والجنائية والأحوال الشخصية، وفي التقرير بالنقض في الأحكام وتقديم المذكرات، وفي اتخاذ جميع ما تقتضيه إجراءات التقاضي مما جميعه، وفي استلام صور الأحكام وتنفيذها، وفي الحضور أمام الجهات الإدارية أيا كانت ومصالح الحكومة ومصلحة الشهر العقاري ومكاتبها ومأمورياتها، وتقديم الطلبات والتوقيع عليها وعلى الالتماسات والمذكرات، وتسلم الأوراق والمستندات والعقود العرفية والرسمية، وفي الحضور أمام مصلحة الضرائب ومأمورياتها ولجان الطعن والتصالح، وتقديم المذكرات وتسلم صور التقريرات والتقديرات والمناقشة فيها وقبول ما يرى قبوله ورفض ما يرى رفضه، وفي تقديم الرسوم والأمانات للمحاكم وتسويتها وقبض باقيها، وفي تسلم وتسليم الأوراق والأوامر والمستندات والعقود العرفية والرسمية من وإلى قلم كتاب المحاكم والجهات الإدارية والرسمية والتوقيع نيابة عنه بالتسليم في كل ما ذكر، وفي التقرير بفقد القسائم والتوقيع على محاضر المخالفات، والحضور أمام محكمة القضاء الإداري (مجلس الدولة)، والتوقيع أمام المساحة وهيئة التنمية الصناعية والبريد المصري والجمارك، والتعامل مع السجل التجاري والغرفة التجارية وتأسيس الشركات والمنشآت الفردية وتعديلها، والتوقيع أمام هيئة الاستثمار، والتعامل مع الجوازات والسجل المدني والتأمينات والسجل الصناعي والتنمية الصناعية واتحاد الصناعات، والمرور في التراخيص والتجديد واستلام الرخصة وشهادة البيانات لكافة السيارات والدرجات البخارية والعلامات التجارية وسجل الموردين والمصدرين وجميع الجهات الحكومية وغير الحكومية، والتعامل والتوقيع وتمثيله، والتوقيع الإلكتروني والختم الإلكتروني وشركة إيجي ترست، والتعامل مع السجل المدني في استخراج وتسلم واستلام الوثائق وتعديل البيانات، والتعامل مع مصلحة الجوازات في استخراج شهادة التحركات، والتوقيع على العقود كمشتري. وللوكيل أن يوكل من يشاء في كل أو بعض ما ذكر. وبما ذكر تحرر التوكيل وتم التوقيع عليه من الموكل بعد تلاوته عليه.';
 const todayStr=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
 function dots(v,n){v=String(v||'').trim();return v?X(v):'.'.repeat(n||20)}
 function pageHtml(f){
  const dateParts=(f.date||'').split('-');const dd=dateParts.length===3?dateParts[2]+' / '+dateParts[1]+' / '+dateParts[0]:'..... / ..... / ........';
  const agents=(f.agents||[]).filter(a=>a.name||a.nid);
  const princ=f.title+' / '+(f.name||'................')+(f.nid?' – ب.ق '+f.nid:'');
  return `<div class="kp-pg"><div class="kp-hd"><div>وزارة العدل</div><div>مصلحة الشهر العقاري</div><div class="kp-tt">توكيل رسمي عام في القضايا</div></div>
  <div class="kp-box1"><div>إنه في يوم ${dots('',8)} الموافق ${dd}</div><div>مكتب توثيق مكتب: ${dots(f.office,22)} &nbsp; في تمام الساعة ${dots(f.time,6)}</div><div>أمامنا نحن: ${dots(f.notary,28)} موثق العقود بالمكتب المذكور</div></div>
  <div class="kp-row"><div class="kp-side"><table class="kp-st"><tr><th>رقم المجموعة</th></tr><tr><td>&nbsp;</td></tr><tr><th>رقم الإيصال</th></tr><tr><td>&nbsp;</td></tr><tr><td>&nbsp;</td></tr></table><table class="kp-st kp-fee"><tr><td>مقرر</td></tr><tr><td>دمغة محاماة</td></tr><tr><td>محاكم</td></tr><tr><td>تنمية</td></tr><tr><td>حفظ</td></tr><tr><td>ضريبة نوعية</td></tr><tr><td>تصوير</td></tr><tr><th>الإجمالي</th></tr></table><div class="kp-tot">الإجمالي الكلي للرسوم ........ جنيه</div></div>
  <div class="kp-main"><h4>حضــــر</h4><p class="kp-b">${X(princ)}</p><p>ومقيم في ${dots(f.address,30)}</p><p>وقرر أنه وكل عنه كلا من:</p>
  ${agents.length?agents.map((a,i)=>`<p class="kp-ag"><span>${X(a.name)}</span><span>${X(a.nid)}</span></p>`).join(''):'<p class="kp-ag"><span>................................</span><span>................</span></p>'}
  <p class="kp-body">${X(BODY)}</p>
  <div class="kp-sig"><span>الموكل</span><span>الموثق</span></div></div></div></div>`;
 }
 const CSS=`@page{size:A4;margin:10mm}*{box-sizing:border-box}body{margin:0;font-family:Tahoma,'Traditional Arabic',Arial,sans-serif;color:#000}.kp-pg{width:100%;min-height:270mm;padding:4mm}.kp-hd{text-align:center;line-height:1.7;font-size:16px}.kp-hd .kp-tt{font-size:19px;font-weight:700;text-decoration:underline;margin-top:4px}.kp-box1{margin:10px 0 10px 40%;border:1px solid #000;padding:8px 12px;font-size:14px;line-height:2}.kp-row{display:flex;gap:10px;align-items:flex-start;flex-direction:row-reverse}.kp-main{flex:1;border:1px solid #000;padding:10px 12px;min-height:215mm;font-size:13.5px;line-height:1.95}.kp-main h4{text-align:center;margin:0 0 6px;font-size:15px}.kp-main p{margin:2px 0}.kp-main .kp-b{font-weight:700}.kp-ag{display:flex;gap:30px;font-weight:700}.kp-body{text-align:justify;margin-top:6px!important}.kp-sig{display:flex;justify-content:space-around;margin-top:16px;font-weight:700}.kp-side{width:150px;font-size:12px}.kp-st{width:100%;border-collapse:collapse;margin-bottom:10px}.kp-st th,.kp-st td{border:1px solid #000;padding:3px 5px;text-align:center}.kp-fee td{text-align:right}.kp-tot{font-size:11px;margin-top:8px}`;
 function readForm(o){const g=n=>o.querySelector('[name="'+n+'"]');return{title:g('title').value,name:g('name').value.trim(),nid:g('nid').value.trim(),address:g('address').value.trim(),date:g('date').value,time:g('time').value.trim(),office:g('office').value.trim(),notary:g('notary').value.trim(),agents:[...o.querySelectorAll('.mkp-ag')].map(r=>({name:r.querySelector('[name=an]').value.trim(),nid:r.querySelector('[name=ai]').value.trim()}))}}
 function agentRow(a){const d=document.createElement('div');d.className='mkp-ag';d.style.cssText='display:flex;gap:6px;margin-bottom:6px';d.innerHTML='<input name="an" placeholder="اسم الوكيل" style="flex:2"><input name="ai" placeholder="الرقم القومي" inputmode="numeric" maxlength="14" style="flex:1.2"><button type="button" class="btn light" title="حذف">−</button>';d.querySelector('[name=an]').value=a?.name||'';d.querySelector('[name=ai]').value=a?.nid||'';d.querySelector('button').onclick=()=>d.remove();return d}
 window.mkLeadPoa=function(lead){
  lead=lead||{};document.getElementById('mkLeadPoaModal')?.remove();
  const o=document.createElement('div');o.id='mkLeadPoaModal';o.style.cssText='position:fixed;inset:0;z-index:10050;background:rgba(10,20,35,.7);display:flex;align-items:flex-start;justify-content:center;padding:3vh 10px;overflow:auto';
  o.innerHTML=`<style>#mkLeadPoaModal input,#mkLeadPoaModal select{width:100%;padding:8px 10px;border:1px solid #cfd6df;border-radius:8px;font:inherit;background:#fff}#mkLeadPoaModal label{display:block;font-size:12px;color:#556;margin:8px 0 3px}.mkp-wrap{display:grid;grid-template-columns:minmax(300px,380px) 1fr;gap:16px}@media(max-width:900px){.mkp-wrap{grid-template-columns:1fr}}.mkp-prev{background:#e9edf3;border-radius:10px;padding:10px;overflow:auto;max-height:78vh}.mkp-paper{background:#fff;width:100%;max-width:640px;margin:0 auto;box-shadow:0 2px 12px #0003;transform-origin:top center}</style>
  <div dir="rtl" style="width:min(1150px,100%);background:var(--bg,#fff);border-radius:14px;padding:16px"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:8px"><h2 style="margin:0;font-size:18px">إصدار توكيل رسمي عام في القضايا</h2><span><button class="btn goldbtn" type="button" data-print>🖨 طباعة / PDF</button> <button class="btn danger" type="button" data-close>إغلاق ×</button></span></div>
  <div style="font-size:12px;color:#667;margin-bottom:6px">مسودة جاهزة لتقديمها لمكتب التوثيق، وتُستكمل بياناته (رقم المجموعة والإيصال والرسوم) بمعرفة المكتب.</div>
  <div class="mkp-wrap"><form data-form onsubmit="return false"><label>صفة الموكل</label><select name="title"><option>السيد</option><option>السيدة</option></select><label>اسم الموكل</label><input name="name"><label>الرقم القومي</label><input name="nid" inputmode="numeric" maxlength="14"><label>محل الإقامة</label><input name="address"><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><div><label>التاريخ</label><input name="date" type="date"></div><div><label>الساعة</label><input name="time" placeholder="مثال: 11:30 ص"></div></div><label>مكتب التوثيق</label><input name="office"><label>الموثق (اختياري)</label><input name="notary"><label>الوكلاء</label><div data-agents></div><div style="display:flex;gap:8px;margin-top:4px"><button type="button" class="btn light" data-add>＋ وكيل</button><button type="button" class="btn light" data-save>حفظ الوكلاء كافتراضي</button></div><div style="font-size:11px;color:#778;margin-top:4px">الوكلاء المحفوظون يبقون على هذا الجهاز حتى تسجيل الخروج.</div></form>
  <div class="mkp-prev"><div class="mkp-paper" data-paper></div></div></div></div>`;
  document.body.append(o);
  const g=n=>o.querySelector('[name="'+n+'"]');g('name').value=lead.client_name||'';g('nid').value=lead.national_id||'';g('address').value=lead.address||'';g('date').value=todayStr();
  const box=o.querySelector('[data-agents]');const saved=loadAgents();(saved.length?saved:[{}]).forEach(a=>box.append(agentRow(a)));
  const paper=o.querySelector('[data-paper]');
  const refresh=()=>{paper.innerHTML='<style>'+CSS.replace(/@page\{[^}]*\}/,'').replace(/body\{[^}]*\}/,'').replace('*{box-sizing:border-box}','')+'.kp-pg{min-height:0;font-size:9px}.kp-hd{font-size:12px}.kp-hd .kp-tt{font-size:14px}.kp-box1,.kp-main,.kp-side{font-size:9px}.kp-main{min-height:0;font-size:9px;line-height:1.8}.kp-box1{font-size:10px;margin-left:20%}</style>'+pageHtml(readForm(o))};
  refresh();o.querySelector('[data-form]').addEventListener('input',refresh);
  o.querySelector('[data-add]').onclick=()=>{box.append(agentRow());refresh()};box.addEventListener('click',()=>setTimeout(refresh,0));
  o.querySelector('[data-save]').onclick=()=>{saveAgents(readForm(o).agents.filter(a=>a.name||a.nid));alert('تم حفظ الوكلاء على هذا الجهاز.')};
  o.querySelector('[data-close]').onclick=()=>o.remove();
  o.querySelector('[data-print]').onclick=()=>{const f=readForm(o);if(!f.name)return alert('اكتب اسم الموكل أولا.');
   const fr=document.createElement('iframe');fr.style.cssText='position:fixed;left:-9999px;width:800px;height:1000px';document.body.append(fr);const d=fr.contentDocument;d.open();d.write('<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>توكيل رسمي عام في القضايا</title><style>'+CSS+'</style></head><body>'+pageHtml(f)+'</body></html>');d.close();
   setTimeout(()=>{try{fr.contentWindow.focus();fr.contentWindow.print()}catch(e){alert('تعذر بدء الطباعة')}setTimeout(()=>fr.remove(),60000)},400)};
 };
 const oldIssue=window.crmIssuePoaV87;
 window.crmIssuePoaV87=async function(id){
  if(typeof canManageOffice==='function'&&!canManageOffice())return alert('إصدار التوكيل متاح للمدير ومديرة المكتب فقط.');
  try{const {data,error}=await sb.from('crm_leads').select('id,client_name,national_id,address,phone').eq('id',id).maybeSingle();if(error)throw error;window.mkLeadPoa(data||{})}
  catch(e){if(typeof oldIssue==='function')return oldIssue(id);alert('تعذر تحميل بيانات العميل المحتمل.')}
 };
})();

/* ===== Lead POA: Word export ===== */
;(function(){
 const X=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const dots=(v,n)=>String(v||'').trim()?X(String(v).trim()):'.'.repeat(n||20);
 function wordDoc(o){
  const g=n=>o.querySelector('[name="'+n+'"]').value.trim();
  const d=g('date').split('-');const dd=d.length===3?d[2]+' / '+d[1]+' / '+d[0]:'..... / ..... / ........';
  const ags=[...o.querySelectorAll('.mkp-ag')].map(r=>({n:r.querySelector('[name=an]').value.trim(),i:r.querySelector('[name=ai]').value.trim()})).filter(a=>a.n||a.i);
  const body=o.querySelector('.kp-body')?.textContent||'';
  const princ=o.querySelector('[name="title"]').value+' / '+(g('name')||'................')+(g('nid')?' – ب.ق '+g('nid'):'');
  const side='<table border="1" cellspacing="0" cellpadding="3" style="border-collapse:collapse;width:100%;font-size:10pt;text-align:center"><tr><td><b>رقم المجموعة</b></td></tr><tr><td>&nbsp;</td></tr><tr><td><b>رقم الإيصال</b></td></tr><tr><td>&nbsp;</td></tr></table><br><table border="1" cellspacing="0" cellpadding="3" style="border-collapse:collapse;width:100%;font-size:10pt;text-align:right"><tr><td>مقرر</td></tr><tr><td>دمغة محاماة</td></tr><tr><td>محاكم</td></tr><tr><td>تنمية</td></tr><tr><td>حفظ</td></tr><tr><td>ضريبة نوعية</td></tr><tr><td>تصوير</td></tr><tr><td><b>الإجمالي</b></td></tr></table><p style="font-size:9pt">الإجمالي الكلي للرسوم ........ جنيه</p>';
  const main=`<p align="center"><b>حضــــر</b></p><p><b>${X(princ)}</b></p><p>ومقيم في ${dots(g('address'),30)}</p><p>وقرر أنه وكل عنه كلا من:</p>${ags.length?ags.map(a=>`<p><b>${X(a.n)} &nbsp;&nbsp;&nbsp; ${X(a.i)}</b></p>`).join(''):'<p><b>................................ &nbsp;&nbsp; ................</b></p>'}<p style="text-align:justify">${X(body)}</p><p>&nbsp;</p><table width="100%"><tr><td align="center"><b>الموكل</b></td><td align="center"><b>الموثق</b></td></tr></table>`;
  return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><title>توكيل رسمي عام في القضايا</title><!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom><w:BiDi/></w:WordDocument></xml><![endif]--><style>@page Section1{size:21cm 29.7cm;margin:1.5cm;mso-page-orientation:portrait}div.Section1{page:Section1}body{font-family:'Traditional Arabic',Tahoma,Arial,sans-serif;direction:rtl;text-align:right;font-size:13pt;line-height:1.7}p{margin:2pt 0}</style></head><body dir="rtl"><div class="Section1"><p align="center">وزارة العدل<br>مصلحة الشهر العقاري</p><p align="center" style="font-size:16pt"><b><u>توكيل رسمي عام في القضايا</u></b></p><table border="1" cellspacing="0" cellpadding="6" style="border-collapse:collapse;width:60%;margin-right:0"><tr><td>إنه في يوم ........ الموافق ${dd}<br>مكتب توثيق مكتب: ${dots(g('office'),22)} &nbsp; في تمام الساعة ${dots(g('time'),6)}<br>أمامنا نحن: ${dots(g('notary'),28)} موثق العقود بالمكتب المذكور</td></tr></table><p>&nbsp;</p><table width="100%" cellspacing="6"><tr><td valign="top" style="border:1px solid #000;padding:8pt">${main}</td><td valign="top" width="22%">${side}</td></tr></table></div></body></html>`;
 }
 window.mkPoaWordDoc=wordDoc;
 const prev=window.mkLeadPoa;
 window.mkLeadPoa=function(lead){
  prev.apply(this,arguments);
  const o=document.getElementById('mkLeadPoaModal');if(!o)return;
  const p=o.querySelector('[data-print]');if(!p||o.querySelector('[data-word]'))return;
  const b=document.createElement('button');b.type='button';b.className='btn light';b.dataset.word='1';b.textContent='⬇ تصدير Word';
  b.onclick=()=>{const nm=o.querySelector('[name="name"]').value.trim();if(!nm)return alert('اكتب اسم الموكل أولا.');
   const blob=new Blob(['\ufeff',wordDoc(o)],{type:'application/msword'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='توكيل-'+nm.replace(/[\\/:*?"<>|]+/g,'-')+'.doc';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000)};
  p.after(' ',b);
 };
})();

/* ===== Lead POA: official general litigation POA draft (added Nov 27) ===== */
;(function(){
 const X=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const KEY='mkPoaAgentsV1';
 const loadAgents=()=>{try{const a=JSON.parse(localStorage.getItem(KEY)||'[]');return Array.isArray(a)?a:[]}catch(_){return[]}};
 const saveAgents=a=>{try{localStorage.setItem(KEY,JSON.stringify(a))}catch(_){}};
 const prevClear=window.__maktabyClearCrmOnLogout;
 window.__maktabyClearCrmOnLogout=function(){try{localStorage.removeItem(KEY);localStorage.removeItem('mkPoaLawyersV1')}catch(_){}if(typeof prevClear==='function')return prevClear.apply(this,arguments)};
 const BODY='وذلك في جميع القضايا التي ترفع منه أو عليه أمام جميع المحاكم، وفي تقديم الأوراق لقلم المحضرين وتسلمها، وفي الطعن بالتزوير وطلب تحليف اليمين الحاسمة وردها وقبولها، والطعن في تقارير الخبراء والمحكمين وردهم واستبدالهم، وفي طلب تعيين الخبراء، وفي الحضور أمام جميع المحاكم بكافة أنواعها من قضايا وتصرفات وخلافه، والمحاكم الحسبية للأحوال الشخصية، وفي التقرير بعمل المعارضات والالتماسات والإشكالات والاستئناف في جميع القضايا المدنية والجنائية والأحوال الشخصية، وفي التقرير بالنقض في الأحكام وتقديم المذكرات، وفي اتخاذ جميع ما تقتضيه إجراءات التقاضي مما جميعه، وفي استلام صور الأحكام وتنفيذها، وفي الحضور أمام الجهات الإدارية أيا كانت ومصالح الحكومة ومصلحة الشهر العقاري ومكاتبها ومأمورياتها، وتقديم الطلبات والتوقيع عليها وعلى الالتماسات والمذكرات، وتسلم الأوراق والمستندات والعقود العرفية والرسمية، وفي الحضور أمام مصلحة الضرائب ومأمورياتها ولجان الطعن والتصالح، وتقديم المذكرات وتسلم صور التقريرات والتقديرات والمناقشة فيها وقبول ما يرى قبوله ورفض ما يرى رفضه، وفي تقديم الرسوم والأمانات للمحاكم وتسويتها وقبض باقيها، وفي تسلم وتسليم الأوراق والأوامر والمستندات والعقود العرفية والرسمية من وإلى قلم كتاب المحاكم والجهات الإدارية والرسمية والتوقيع نيابة عنه بالتسليم في كل ما ذكر، وفي التقرير بفقد القسائم والتوقيع على محاضر المخالفات، والحضور أمام محكمة القضاء الإداري (مجلس الدولة)، والتوقيع أمام المساحة وهيئة التنمية الصناعية والبريد المصري والجمارك، والتعامل مع السجل التجاري والغرفة التجارية وتأسيس الشركات والمنشآت الفردية وتعديلها، والتوقيع أمام هيئة الاستثمار، والتعامل مع الجوازات والسجل المدني والتأمينات والسجل الصناعي والتنمية الصناعية واتحاد الصناعات، والمرور في التراخيص والتجديد واستلام الرخصة وشهادة البيانات لكافة السيارات والدرجات البخارية والعلامات التجارية وسجل الموردين والمصدرين وجميع الجهات الحكومية وغير الحكومية، والتعامل والتوقيع وتمثيله، والتوقيع الإلكتروني والختم الإلكتروني وشركة إيجي ترست، والتعامل مع السجل المدني في استخراج وتسلم واستلام الوثائق وتعديل البيانات، والتعامل مع مصلحة الجوازات في استخراج شهادة التحركات، والتوقيع على العقود كمشتري. وللوكيل أن يوكل من يشاء في كل أو بعض ما ذكر. وبما ذكر تحرر التوكيل وتم التوقيع عليه من الموكل بعد تلاوته عليه.';
 const todayStr=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
 function dots(v,n){v=String(v||'').trim();return v?X(v):'.'.repeat(n||20)}
 function pageHtml(f){
  const dateParts=(f.date||'').split('-');const dd=dateParts.length===3?dateParts[2]+' / '+dateParts[1]+' / '+dateParts[0]:'..... / ..... / ........';
  const agents=(f.agents||[]).filter(a=>a.name||a.nid);
  const princ=f.title+' / '+(f.name||'................')+(f.nid?' – ب.ق '+f.nid:'');
  return `<div class="kp-pg"><div class="kp-hd"><div>وزارة العدل</div><div>مصلحة الشهر العقاري</div><div class="kp-tt">توكيل رسمي عام في القضايا</div></div>
  <div class="kp-box1"><div>إنه في يوم ${dots('',8)} الموافق ${dd}</div><div>مكتب توثيق مكتب: ${dots(f.office,22)} &nbsp; في تمام الساعة ${dots(f.time,6)}</div><div>أمامنا نحن: ${dots(f.notary,28)} موثق العقود بالمكتب المذكور</div></div>
  <div class="kp-row"><div class="kp-side"><table class="kp-st"><tr><th>رقم المجموعة</th></tr><tr><td>&nbsp;</td></tr><tr><th>رقم الإيصال</th></tr><tr><td>&nbsp;</td></tr><tr><td>&nbsp;</td></tr></table><table class="kp-st kp-fee"><tr><td>مقرر</td></tr><tr><td>دمغة محاماة</td></tr><tr><td>محاكم</td></tr><tr><td>تنمية</td></tr><tr><td>حفظ</td></tr><tr><td>ضريبة نوعية</td></tr><tr><td>تصوير</td></tr><tr><th>الإجمالي</th></tr></table><div class="kp-tot">الإجمالي الكلي للرسوم ........ جنيه</div></div>
  <div class="kp-main"><h4>حضــــر</h4><p class="kp-b">${X(princ)}</p><p>ومقيم في ${dots(f.address,30)}</p><p>وقرر أنه وكل عنه كلا من:</p>
  ${agents.length?agents.map((a,i)=>`<p class="kp-ag"><span>${X(a.name)}</span><span>${X(a.nid)}</span></p>`).join(''):'<p class="kp-ag"><span>................................</span><span>................</span></p>'}
  <p class="kp-body">${X(f.body!=null&&f.body!==''?f.body:BODY)}</p>
  <div class="kp-sig"><span>الموكل</span><span>الموثق</span></div></div></div></div>`;
 }
 const CSS=`@page{size:A4;margin:10mm}*{box-sizing:border-box}body{margin:0;font-family:Tahoma,'Traditional Arabic',Arial,sans-serif;color:#000}.kp-pg{width:100%;min-height:270mm;padding:4mm}.kp-hd{text-align:center;line-height:1.7;font-size:16px}.kp-hd .kp-tt{font-size:19px;font-weight:700;text-decoration:underline;margin-top:4px}.kp-box1{margin:10px 0 10px 40%;border:1px solid #000;padding:8px 12px;font-size:14px;line-height:2}.kp-row{display:flex;gap:10px;align-items:flex-start;flex-direction:row-reverse}.kp-main{flex:1;border:1px solid #000;padding:10px 12px;min-height:215mm;font-size:13.5px;line-height:1.95}.kp-main h4{text-align:center;margin:0 0 6px;font-size:15px}.kp-main p{margin:2px 0}.kp-main .kp-b{font-weight:700}.kp-ag{display:flex;gap:30px;font-weight:700}.kp-body{text-align:justify;margin-top:6px!important}.kp-sig{display:flex;justify-content:space-around;margin-top:16px;font-weight:700}.kp-side{width:150px;font-size:12px}.kp-st{width:100%;border-collapse:collapse;margin-bottom:10px}.kp-st th,.kp-st td{border:1px solid #000;padding:3px 5px;text-align:center}.kp-fee td{text-align:right}.kp-tot{font-size:11px;margin-top:8px}`;
 function readForm(o){const g=n=>o.querySelector('[name="'+n+'"]');return{title:g('title').value,name:g('name').value.trim(),nid:g('nid').value.trim(),address:g('address').value.trim(),date:g('date').value,time:g('time').value.trim(),office:g('office').value.trim(),notary:g('notary').value.trim(),agents:[...o.querySelectorAll('.mkp-ag')].map(r=>({name:r.querySelector('[name=an]').value.trim(),nid:r.querySelector('[name=ai]').value.trim()})),body:[...o.querySelectorAll('.mkp-cl textarea')].map(t=>t.value.trim()).filter(Boolean).join('، ')}}
 function agentRow(a){const d=document.createElement('div');d.className='mkp-ag';d.style.cssText='display:flex;gap:6px;margin-bottom:6px';d.innerHTML='<input name="an" placeholder="اسم الوكيل" style="flex:2"><input name="ai" placeholder="الرقم القومي" inputmode="numeric" maxlength="14" style="flex:1.2"><button type="button" class="btn light" title="حذف">−</button>';d.querySelector('[name=an]').value=a?.name||'';d.querySelector('[name=ai]').value=a?.nid||'';d.querySelector('button').onclick=()=>d.remove();return d}
 window.mkLeadPoa=function(lead){
  lead=lead||{};document.getElementById('mkLeadPoaModal')?.remove();
  const o=document.createElement('div');o.id='mkLeadPoaModal';o.style.cssText='position:fixed;inset:0;z-index:10050;background:rgba(10,20,35,.7);display:flex;align-items:flex-start;justify-content:center;padding:3vh 10px;overflow:auto';
  o.innerHTML=`<style>#mkLeadPoaModal input,#mkLeadPoaModal select{width:100%;padding:8px 10px;border:1px solid #cfd6df;border-radius:8px;font:inherit;background:#fff}#mkLeadPoaModal label{display:block;font-size:12px;color:#556;margin:8px 0 3px}.mkp-wrap{display:grid;grid-template-columns:minmax(300px,380px) 1fr;gap:16px}@media(max-width:900px){.mkp-wrap{grid-template-columns:1fr}}.mkp-prev{background:#e9edf3;border-radius:10px;padding:10px;overflow:auto;max-height:78vh}.mkp-paper{background:#fff;width:100%;max-width:640px;margin:0 auto;box-shadow:0 2px 12px #0003;transform-origin:top center}</style>
  <div dir="rtl" style="width:min(1150px,100%);background:var(--bg,#fff);border-radius:14px;padding:16px"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:8px"><h2 style="margin:0;font-size:18px">إصدار توكيل رسمي عام في القضايا</h2><span><button class="btn goldbtn" type="button" data-print>🖨 طباعة / PDF</button> <button class="btn danger" type="button" data-close>إغلاق ×</button></span></div>
  <div style="font-size:12px;color:#667;margin-bottom:6px">مسودة جاهزة لتقديمها لمكتب التوثيق، وتُستكمل بياناته (رقم المجموعة والإيصال والرسوم) بمعرفة المكتب.</div>
  <div class="mkp-wrap"><form data-form onsubmit="return false"><label>صفة الموكل</label><select name="title"><option>السيد</option><option>السيدة</option></select><label>اسم الموكل</label><input name="name"><label>الرقم القومي</label><input name="nid" inputmode="numeric" maxlength="14"><label>محل الإقامة</label><input name="address"><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><div><label>التاريخ</label><input name="date" type="date"></div><div><label>الساعة</label><input name="time" placeholder="مثال: 11:30 ص"></div></div><label>مكتب التوثيق</label><input name="office"><label>الموثق (اختياري)</label><input name="notary"><label>الوكلاء</label><div data-agents></div><div style="display:flex;gap:8px;margin-top:4px"><button type="button" class="btn light" data-add>＋ وكيل</button><button type="button" class="btn light" data-save>حفظ الوكلاء كافتراضي</button></div><div style="font-size:11px;color:#778;margin-top:4px">الوكلاء المحفوظون يبقون على هذا الجهاز حتى تسجيل الخروج.</div>
  <details data-lwbox style="margin-top:10px;border:1px solid #cfd6df;border-radius:8px;padding:6px 10px"><summary style="cursor:pointer;font-weight:700">محامو المكتب (اختر الوكلاء)</summary><div data-lw style="margin-top:6px;max-height:190px;overflow:auto"></div><div data-lwmsg style="font-size:11px;color:#778;margin:4px 0"></div><button type="button" class="btn light" data-lwadd>＋ إضافة محامٍ للقائمة</button></details>
  <details data-clbox style="margin-top:10px;border:1px solid #cfd6df;border-radius:8px;padding:6px 10px"><summary style="cursor:pointer;font-weight:700">تعديل نص التوكيل (بنود)</summary><div data-cl style="margin-top:6px"></div><div style="display:flex;gap:8px;margin-top:4px"><button type="button" class="btn light" data-cladd>＋ بند</button><button type="button" class="btn light" data-clreset>استرجاع النص الأصلي</button></div><div style="font-size:11px;color:#778;margin-top:4px">التعديل يخص هذا التوكيل فقط ولا يغيّر النص الأصلي.</div></details></form>
  <div class="mkp-prev"><div class="mkp-paper" data-paper></div></div></div></div>`;
  document.body.append(o);
  const g=n=>o.querySelector('[name="'+n+'"]');g('name').value=lead.client_name||'';g('nid').value=lead.national_id||'';g('address').value=lead.address||'';g('date').value=todayStr();
  const box=o.querySelector('[data-agents]');const saved=loadAgents();(saved.length?saved:[{}]).forEach(a=>box.append(agentRow(a)));
  const paper=o.querySelector('[data-paper]');
  const refresh=()=>{paper.innerHTML='<style>'+CSS.replace(/@page\{[^}]*\}/,'').replace(/body\{[^}]*\}/,'').replace('*{box-sizing:border-box}','')+'.kp-pg{min-height:0;font-size:9px}.kp-hd{font-size:12px}.kp-hd .kp-tt{font-size:14px}.kp-box1,.kp-main,.kp-side{font-size:9px}.kp-main{min-height:0;font-size:9px;line-height:1.8}.kp-box1{font-size:10px;margin-left:20%}</style>'+pageHtml(readForm(o))};
  const clBox=o.querySelector('[data-cl]');
  const clRow=t=>{const d=document.createElement('div');d.className='mkp-cl';d.style.cssText='display:flex;gap:6px;margin-bottom:6px;align-items:flex-start';d.innerHTML='<textarea rows="2" style="flex:1;width:100%;padding:6px 8px;border:1px solid #cfd6df;border-radius:8px;font:inherit;resize:vertical"></textarea><button type="button" class="btn light" title="حذف البند">−</button>';d.querySelector('textarea').value=t||'';d.querySelector('button').onclick=()=>{d.remove();refresh()};return d};
  const resetClauses=()=>{clBox.innerHTML='';BODY.split(/،\s*(?=وفي )/).forEach(t=>clBox.append(clRow(t)))};
  resetClauses();
  o.querySelector('[data-cladd]').onclick=()=>{clBox.append(clRow(''));clBox.lastChild.querySelector('textarea').focus();refresh()};
  o.querySelector('[data-clreset]').onclick=()=>{if(confirm('استرجاع النص الأصلي؟ ستضيع تعديلات هذا التوكيل.')){resetClauses();refresh()}};
  const lwBox=o.querySelector('[data-lw]'),lwMsg=o.querySelector('[data-lwmsg]');let lawyers=[],lwDb=false;
  const LKEY='mkPoaLawyersV1';
  const lwLocal=()=>{try{const a=JSON.parse(localStorage.getItem(LKEY)||'[]');return Array.isArray(a)?a:[]}catch(_){return[]}};
  const isAgentNid=n=>[...o.querySelectorAll('.mkp-ag')].find(r=>r.querySelector('[name=ai]').value.trim()===n);
  function lwRender(){lwBox.innerHTML='';if(!lawyers.length){lwBox.innerHTML='<div style="font-size:12px;color:#778">لا يوجد محامون في القائمة بعد. أضف محاميا بالزر بالأسفل.</div>'}
   lawyers.forEach(l=>{const r=document.createElement('label');r.style.cssText='display:flex;gap:8px;align-items:center;margin:3px 0;font-size:13px;color:#223';const c=document.createElement('input');c.type='checkbox';c.style.cssText='width:auto';c.checked=!!isAgentNid(l.national_id);
    c.onchange=()=>{if(c.checked){if(!isAgentNid(l.national_id)){const rows=[...o.querySelectorAll('.mkp-ag')];const empty=rows.find(x=>!x.querySelector('[name=an]').value.trim()&&!x.querySelector('[name=ai]').value.trim());const nr=agentRow({name:l.full_name,nid:l.national_id});if(empty)empty.replaceWith(nr);else box.append(nr)}}else{isAgentNid(l.national_id)?.remove()}refresh()};
    const t=document.createElement('span');t.style.flex='1';t.textContent=l.full_name+' · '+l.national_id;r.append(c,t);
    if(typeof isAdmin==='function'&&isAdmin()){const x=document.createElement('button');x.type='button';x.className='btn light';x.textContent='×';x.title='حذف من القائمة';x.onclick=async ev=>{ev.preventDefault();if(!confirm('حذف '+l.full_name+' من قائمة محامي المكتب؟'))return;await lwDelete(l)};r.append(x)}
    lwBox.append(r)});
   lwMsg.textContent=lwDb?'القائمة محفوظة في النظام لكل المكتب.':'القائمة محفوظة على هذا الجهاز فقط (لم يتم تفعيل جدول محامي المكتب بعد).'}
  async function lwLoad(){try{const {data,error}=await sb.from('office_lawyers').select('id,full_name,national_id').eq('active',true).order('sort_order',{ascending:true}).order('full_name',{ascending:true});if(error)throw error;lawyers=data||[];lwDb=true}catch(_){lawyers=lwLocal();lwDb=false}lwRender()}
  async function lwDelete(l){if(lwDb){try{const {error}=await sb.from('office_lawyers').delete().eq('id',l.id);if(error)throw error}catch(e){return alert('تعذر الحذف (للمدير فقط).')}}else{try{localStorage.setItem(LKEY,JSON.stringify(lwLocal().filter(x=>x.national_id!==l.national_id)))}catch(_){}}await lwLoad()}
  o.querySelector('[data-lwadd]').onclick=async()=>{const n=(prompt('اسم المحامي:')||'').trim();if(!n)return;const id=(prompt('الرقم القومي (14 رقم):')||'').trim();if(!/^\d{14}$/.test(id))return alert('الرقم القومي لازم يكون 14 رقم.');if(lawyers.some(x=>x.national_id===id))return alert('المحامي ده موجود بالفعل.');
   if(lwDb){try{const {error}=await sb.from('office_lawyers').insert({full_name:n,national_id:id,sort_order:lawyers.length+1});if(error)throw error}catch(e){return alert('تعذرت الإضافة للقائمة المشتركة (متاحة للمدير فقط).')}}else{try{localStorage.setItem(LKEY,JSON.stringify(lwLocal().concat([{full_name:n,national_id:id}])))}catch(_){}}await lwLoad()};
  lwLoad();
  refresh();o.querySelector('[data-form]').addEventListener('input',refresh);o.querySelector('[data-form]').addEventListener('click',()=>setTimeout(()=>{refresh();lwRender()},0));
  o.querySelector('[data-add]').onclick=()=>{box.append(agentRow());refresh()};box.addEventListener('click',()=>setTimeout(refresh,0));
  o.querySelector('[data-save]').onclick=()=>{saveAgents(readForm(o).agents.filter(a=>a.name||a.nid));alert('تم حفظ الوكلاء على هذا الجهاز.')};
  o.querySelector('[data-close]').onclick=()=>o.remove();
  o.querySelector('[data-print]').onclick=()=>{const f=readForm(o);if(!f.name)return alert('اكتب اسم الموكل أولا.');
   const fr=document.createElement('iframe');fr.style.cssText='position:fixed;left:-9999px;width:800px;height:1000px';document.body.append(fr);const d=fr.contentDocument;d.open();d.write('<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>توكيل رسمي عام في القضايا</title><style>'+CSS+'</style></head><body>'+pageHtml(f)+'</body></html>');d.close();
   setTimeout(()=>{try{fr.contentWindow.focus();fr.contentWindow.print()}catch(e){alert('تعذر بدء الطباعة')}setTimeout(()=>fr.remove(),60000)},400)};
 };
 window.mkPoaParts={CSS,pageHtml,readForm};
 const oldIssue=window.crmIssuePoaV87;
 window.crmIssuePoaV87=async function(id){
  if(typeof canManageOffice==='function'&&!canManageOffice())return alert('إصدار التوكيل متاح للمدير ومديرة المكتب فقط.');
  try{const {data,error}=await sb.from('crm_leads').select('id,client_name,national_id,address,phone').eq('id',id).maybeSingle();if(error)throw error;window.mkLeadPoa(data||{})}
  catch(e){if(typeof oldIssue==='function')return oldIssue(id);alert('تعذر تحميل بيانات العميل المحتمل.')}
 };
})();

/* ===== Lead POA: Word export ===== */
;(function(){
 const X=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const dots=(v,n)=>String(v||'').trim()?X(String(v).trim()):'.'.repeat(n||20);
 function wordDoc(o){
  const g=n=>o.querySelector('[name="'+n+'"]').value.trim();
  const d=g('date').split('-');const dd=d.length===3?d[2]+' / '+d[1]+' / '+d[0]:'..... / ..... / ........';
  const ags=[...o.querySelectorAll('.mkp-ag')].map(r=>({n:r.querySelector('[name=an]').value.trim(),i:r.querySelector('[name=ai]').value.trim()})).filter(a=>a.n||a.i);
  const body=o.querySelector('.kp-body')?.textContent||'';
  const princ=o.querySelector('[name="title"]').value+' / '+(g('name')||'................')+(g('nid')?' – ب.ق '+g('nid'):'');
  const side='<table border="1" cellspacing="0" cellpadding="3" style="border-collapse:collapse;width:100%;font-size:10pt;text-align:center"><tr><td><b>رقم المجموعة</b></td></tr><tr><td>&nbsp;</td></tr><tr><td><b>رقم الإيصال</b></td></tr><tr><td>&nbsp;</td></tr></table><br><table border="1" cellspacing="0" cellpadding="3" style="border-collapse:collapse;width:100%;font-size:10pt;text-align:right"><tr><td>مقرر</td></tr><tr><td>دمغة محاماة</td></tr><tr><td>محاكم</td></tr><tr><td>تنمية</td></tr><tr><td>حفظ</td></tr><tr><td>ضريبة نوعية</td></tr><tr><td>تصوير</td></tr><tr><td><b>الإجمالي</b></td></tr></table><p style="font-size:9pt">الإجمالي الكلي للرسوم ........ جنيه</p>';
  const main=`<p align="center"><b>حضــــر</b></p><p><b>${X(princ)}</b></p><p>ومقيم في ${dots(g('address'),30)}</p><p>وقرر أنه وكل عنه كلا من:</p>${ags.length?ags.map(a=>`<p><b>${X(a.n)} &nbsp;&nbsp;&nbsp; ${X(a.i)}</b></p>`).join(''):'<p><b>................................ &nbsp;&nbsp; ................</b></p>'}<p style="text-align:justify">${X(body)}</p><p>&nbsp;</p><table width="100%"><tr><td align="center"><b>الموكل</b></td><td align="center"><b>الموثق</b></td></tr></table>`;
  return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><title>توكيل رسمي عام في القضايا</title><!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom><w:BiDi/></w:WordDocument></xml><![endif]--><style>@page Section1{size:21cm 29.7cm;margin:1.5cm;mso-page-orientation:portrait}div.Section1{page:Section1}body{font-family:'Traditional Arabic',Tahoma,Arial,sans-serif;direction:rtl;text-align:right;font-size:13pt;line-height:1.7}p{margin:2pt 0}</style></head><body dir="rtl"><div class="Section1"><p align="center">وزارة العدل<br>مصلحة الشهر العقاري</p><p align="center" style="font-size:16pt"><b><u>توكيل رسمي عام في القضايا</u></b></p><table border="1" cellspacing="0" cellpadding="6" style="border-collapse:collapse;width:60%;margin-right:0"><tr><td>إنه في يوم ........ الموافق ${dd}<br>مكتب توثيق مكتب: ${dots(g('office'),22)} &nbsp; في تمام الساعة ${dots(g('time'),6)}<br>أمامنا نحن: ${dots(g('notary'),28)} موثق العقود بالمكتب المذكور</td></tr></table><p>&nbsp;</p><table width="100%" cellspacing="6"><tr><td valign="top" style="border:1px solid #000;padding:8pt">${main}</td><td valign="top" width="22%">${side}</td></tr></table></div></body></html>`;
 }
 const prev=window.mkLeadPoa;
 window.mkLeadPoa=function(lead){
  prev.apply(this,arguments);
  const o=document.getElementById('mkLeadPoaModal');if(!o)return;
  const p=o.querySelector('[data-print]');if(!p||o.querySelector('[data-word]'))return;
  const b=document.createElement('button');b.type='button';b.className='btn light';b.dataset.word='1';b.textContent='⬇ تصدير Word';
  b.onclick=()=>{const nm=o.querySelector('[name="name"]').value.trim();if(!nm)return alert('اكتب اسم الموكل أولا.');
   const blob=new Blob(['\ufeff',wordDoc(o)],{type:'application/msword'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='توكيل-'+nm.replace(/[\\/:*?"<>|]+/g,'-')+'.doc';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000)};
  p.after(' ',b);
 };
})();

/* ===== Lead POA: send PDF + Word on WhatsApp (manual, no auto-send) (added Nov 28) ===== */
;(function(){
 const prev=window.mkLeadPoa;if(typeof prev!=='function'||!window.mkPoaParts||!window.mkPoaWordDoc)return;
 const P=window.mkPoaParts;
 const normPhone=v=>{let d=String(v||'').replace(/[\u0660-\u0669]/g,x=>String(x.charCodeAt(0)-0x660)).replace(/[^0-9]/g,'');if(d.startsWith('00'))d=d.slice(2);if(/^01\d{9}$/.test(d))d='20'+d.slice(1);else if(/^1\d{9}$/.test(d))d='20'+d;return /^\d{10,15}$/.test(d)?d:''};
 const PW=794,PH=1123;
 function pdfFromJpegs(jpgs){ // jpgs: [{bytes:Uint8Array,w,h}] -> Uint8Array (A4, one image per page)
  const enc=new TextEncoder();const parts=[];let len=0;const offs=[];
  const push=b=>{const u=typeof b==='string'?enc.encode(b):b;parts.push(u);len+=u.length};
  const n=jpgs.length;push('%PDF-1.4\n');
  const obj=(i,body)=>{offs[i]=len;push(i+' 0 obj\n');if(typeof body==='string')push(body);else body();push('\nendobj\n')};
  obj(1,'<< /Type /Catalog /Pages 2 0 R >>');
  obj(2,'<< /Type /Pages /Kids ['+jpgs.map((_,k)=>(3+k*3)+' 0 R').join(' ')+'] /Count '+n+' >>');
  jpgs.forEach((j,k)=>{const pg=3+k*3,im=pg+1,ct=pg+2;
   obj(pg,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 '+im+' 0 R >> >> /Contents '+ct+' 0 R >>');
   obj(im,()=>{push('<< /Type /XObject /Subtype /Image /Width '+j.w+' /Height '+j.h+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+j.bytes.length+' >>\nstream\n');push(j.bytes);push('\nendstream')});
   const c='q 595.28 0 0 841.89 0 0 cm /Im0 Do Q';obj(ct,'<< /Length '+c.length+' >>\nstream\n'+c+'\nendstream');});
  const xr=len;const total=2+n*3;let x='xref\n0 '+(total+1)+'\n0000000000 65535 f \n';for(let i=1;i<=total;i++)x+=String(offs[i]).padStart(10,'0')+' 00000 n \n';
  push(x+'trailer\n<< /Size '+(total+1)+' /Root 1 0 R >>\nstartxref\n'+xr+'\n%%EOF');
  const out=new Uint8Array(len);let p=0;parts.forEach(u=>{out.set(u,p);p+=u.length});return out}
 async function buildPdf(o){
  const f=P.readForm(o);
  const fr=document.createElement('iframe');fr.style.cssText='position:fixed;left:-9999px;top:0;width:'+PW+'px;height:'+PH+'px;border:0';document.body.append(fr);
  try{
   const d=fr.contentDocument;d.open();d.write('<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><style>'+P.CSS.replace(/@page\{[^}]*\}/,'')+'html,body{margin:0;background:#fff}body{padding:30px;width:'+(PW-60)+'px}.kp-pg{min-height:0}</style></head><body>'+P.pageHtml(f)+'</body></html>');d.close();
   await new Promise(r=>setTimeout(r,250));
   const H=Math.max(200,Math.ceil(d.body.getBoundingClientRect().height));
   const css=[...d.querySelectorAll('style')].map(s=>s.textContent).join('').replace(/&/g,'&amp;').replace(/</g,'&lt;');
   const body=new XMLSerializer().serializeToString(d.body);
   const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+PW+'" height="'+H+'"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml" dir="rtl" style="width:'+PW+'px;background:#fff;font-family:Tahoma,Arial,sans-serif"><style>'+css+'</style>'+body.replace(/^<body[^>]*>/,'').replace(/<\/body>$/,'')+'</div></foreignObject></svg>';
   const img=new Image();await new Promise((res,rej)=>{img.onload=res;img.onerror=()=>rej(new Error('render'));img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)});
   const S=2,pages=H<=PH*1.15?1:Math.ceil(H/PH),jp=[];
   for(let k=0;k<pages;k++){const cv=document.createElement('canvas');cv.width=PW*S;cv.height=PH*S;const x=cv.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,cv.width,cv.height);if(pages===1&&H>PH){const fz=PH/H;x.drawImage(img,0,0,PW,H,PW*S*(1-fz)/2,0,PW*S*fz,PH*S)}else x.drawImage(img,0,k*PH,PW,PH,0,0,PW*S,PH*S);
    const u=cv.toDataURL('image/jpeg',0.92);const bin=atob(u.split(',')[1]);const by=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)by[i]=bin.charCodeAt(i);jp.push({bytes:by,w:cv.width,h:cv.height})}
   return pdfFromJpegs(jp);
  }finally{fr.remove()}
 }
 function dl(file){const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=file.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),8000)}
 window.mkPoaBuildPdf=buildPdf;
 window.mkLeadPoa=function(lead){
  prev.apply(this,arguments);
  const o=document.getElementById('mkLeadPoaModal');if(!o||o.querySelector('[data-wa]'))return;
  const anchor=o.querySelector('[data-print]');if(!anchor)return;
  const b=document.createElement('button');b.type='button';b.className='btn goldbtn';b.dataset.wa='1';b.textContent='📲 إرسال واتساب (PDF + Word)';
  b.onclick=async()=>{
   const nm=(o.querySelector('[name="name"]')?.value||'').trim();
   if(!nm)return alert('اكتب اسم الموكل أولا.');
   if(!(o.querySelector('.mkp-ag [name=an]')?.value||'').trim())return alert('اختر الوكيل أو أضف اسمه أولا.');
   const old=b.textContent;b.disabled=true;b.textContent='جارٍ تجهيز الملفين...';
   try{
    const safe=nm.replace(/[\\/:*?"<>|]+/g,'-');
    const word=new File(['\ufeff',window.mkPoaWordDoc(o)],'توكيل-'+safe+'.doc',{type:'application/msword'});
    let pdf=null;try{const by=await buildPdf(o);pdf=new File([by],'توكيل-'+safe+'.pdf',{type:'application/pdf'})}catch(e){console.warn('poa pdf',e)}
    const files=pdf?[pdf,word]:[word];
    const text='مرفق مسودة التوكيل الرسمي العام في القضايا (PDF وWord). برجاء مراجعة البيانات وإفادتنا قبل التوثيق.';
    let shared=false;
    try{if(navigator.canShare&&navigator.canShare({files})){await navigator.share({files,text});shared=true}}catch(e){if(e&&e.name==='AbortError'){shared=true}}
    if(!shared){
     files.forEach((f,i)=>setTimeout(()=>dl(f),i*400));
     let ph=normPhone(lead&&lead.phone);
     if(!ph){const x=prompt('رقم واتساب الموكل (مثال 01012345678)، أو اتركه فارغًا لفتح واتساب بدون رقم:')||'';ph=normPhone(x)}
     setTimeout(()=>{window.open('https://wa.me/'+ph+'?text='+encodeURIComponent(text),'_blank','noopener')},1200);
     alert('تم تنزيل '+(pdf?'ملفي PDF وWord':'ملف Word')+(pdf?'':' (تعذر تجهيز PDF، استخدم زر الطباعة / PDF)')+'. افتح المحادثة في واتساب وأرفقهما بزر المشبك ثم أرسل.');
    }
   }catch(e){alert('تعذر التجهيز: '+(e.message||e))}
   finally{b.disabled=false;b.textContent=old}
  };
  anchor.before(b,' ');
  const h=o.querySelector('h2');if(h)h.textContent='توكيل رسمي عام في القضايا — إرسال PDF وWord';
 };
})();
