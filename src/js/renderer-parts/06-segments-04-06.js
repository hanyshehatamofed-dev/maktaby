/* ===== Legacy UI segment 04 (preserved order) ===== */

/* V7.4.4 — alert rows are also direct navigation shortcuts */
(function(){
 if(window.__v743DashboardLinks)return;window.__v743DashboardLinks=true;
 const style=document.createElement('style');style.textContent='[data-dashboard-go]{cursor:pointer;transition:transform .15s,box-shadow .15s}[data-dashboard-go]:focus-visible{outline:3px solid #b99a58;outline-offset:3px}.v70-stat[data-dashboard-go]:hover{transform:translateY(-2px);box-shadow:0 8px 22px #162b4418}.v70-achieve[data-dashboard-go]:hover{background:#f8f6f0;border-radius:7px}.v70-panel tr[data-dashboard-go]:hover{background:#f7f4ed}';document.head.appendChild(style);
 function go(el){const target=el&&el.getAttribute('data-dashboard-go');if(!target)return;
  if(target==='income'&&!canManageOffice())return;if(target==='enumerations'&&!canViewEnumerations())return;if(target==='approvals'&&!canReview())return;
  if(currentUser?.role==='employee'&&!['dashboard','cases','announcements','tasks','accounts',...(isLimitedStaff()?['enumerations']:[])].includes(target))return;
  if(target==='poa'&&!canManageOffice())return;
  page=target;render();
 }
 document.addEventListener('click',e=>{const el=e.target.closest&&e.target.closest('[data-dashboard-go]');if(el){e.preventDefault();go(el);}});
 document.addEventListener('keydown',e=>{if(e.key!=='Enter'&&e.key!==' ')return;const el=e.target.closest&&e.target.closest('[data-dashboard-go]');if(el&&el.tagName!=='TR'){e.preventDefault();go(el);}});
})();


/* ===== Legacy UI segment 05 (preserved order) ===== */


/* V7.4.6 — تطبيق قرارات مراجعة هاني لربط التوكيلات بالعملاء
   لا يدمج سجلات العملاء ولا يحذف أو يعدل أي حركة مالية أو قضائية.
   التنفيذ يدوي من زر المدير بعد تحميل بيانات المكتب. */
(function(){
  const APPROVED_POA_LINKS_V746 = [];
  const normApprovedV746 = s => String(s||'').normalize('NFKC')
    .replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه')
    .replace(/[\s\-ـ]+/g,' ').trim().toLocaleLowerCase('ar');

  function applyApprovedPoaLinksV746(){
    if(typeof canManageOffice!=='function' || !canManageOffice()){
      alert('اعتماد ربط التوكيلات متاح للمدير أو مديرة المكتب فقط.'); return;
    }
    const clients=db.clients||[], poas=db.powerOfAttorneys||[];
    let linked=0, already=0, skipped=[];
    for(const item of APPROVED_POA_LINKS_V746){
      const ps=poas.filter(p=>String(p.serial)===String(item.serial) &&
        normApprovedV746(p.name)===normApprovedV746(item.poaName));
      const cs=clients.filter(c=>normApprovedV746(c.name)===normApprovedV746(item.clientName));
      if(ps.length!==1){skipped.push('التوكيل مسلسل '+item.serial+': '+(ps.length?'تكرار سجل التوكيل':'غير موجود'));continue;}
      if(cs.length!==1){skipped.push('العميل «'+item.clientName+'»: '+(cs.length?'اسم عميل مكرر':'ملف العميل غير موجود'));continue;}
      const p=ps[0], c=cs[0];
      if(p.clientId===c.clientId){already++;continue;}
      if(p.clientId){skipped.push('التوكيل مسلسل '+item.serial+': مرتبط مسبقًا بملف آخر');continue;}
      p.clientId=c.clientId;
      linked++;
    }
    if(linked){ 
      try{localStorage.setItem(STORAGE_KEY,JSON.stringify(db));}catch(e){}
      Promise.resolve(save()).then(()=>{
        let msg='تم اعتماد '+linked+' ربطًا جديدًا.';
        if(already)msg+='\n'+already+' توكيلات كانت مرتبطة بالفعل.';
        if(skipped.length)msg+='\n\nحالات لم تُنفذ حفاظًا على سلامة البيانات ('+skipped.length+'):\n'+skipped.join('\n');
        alert(msg);
      }).catch(e=>alert('تم تحديث البيانات محليًا، لكن تعذرت المزامنة: '+(e.message||e)));
    } else {
      alert('لم يتم إجراء تغييرات.'+(already?'\n'+already+' توكيلات مرتبطة بالفعل.':'')+
        (skipped.length?'\n\nحالات تحتاج مراجعة:\n'+skipped.join('\n'):''));
    }
  }
  window.applyApprovedPoaLinksV746=applyApprovedPoaLinksV746;
  function addApprovedButtonV746(){
    const nav=document.getElementById('nav');
    if(!nav || nav.querySelector('[data-approved-poa-v746]'))return;
    const b=document.createElement('button');
    b.type='button'; b.dataset.approvedPoaV746='1';
    b.textContent='اعتماد ربط التوكيلات';
    b.title='تطبيق قرارات المراجعة المعتمدة دون دمج ملفات العملاء';
    b.style.cssText='border:1px solid #b58b3b;color:#8a641e;font-weight:700;';
    b.addEventListener('click',applyApprovedPoaLinksV746);
    nav.appendChild(b);
  }
  setInterval(addApprovedButtonV746,5000);
})();



/* V7.5 FIX — visible client actions, POA owner import and merge */
(function(){
 'use strict';
 const norm=s=>String(s||'').normalize('NFKC').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[\s\-ـ]+/g,' ').trim().toLocaleLowerCase('ar');
 const newId=()=> 'client_'+(window.crypto&&crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+'_'+Math.random().toString(36).slice(2));
 const escV=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 window.importPoaOwnersAsClientsV75=async function(){
  if(!canManageOffice()){alert('هذه العملية متاحة للمدير أو مديرة المكتب فقط.');return;}
  db.clients=db.clients||[];db.powerOfAttorneys=db.powerOfAttorneys||[];
  const poas=db.powerOfAttorneys.filter(p=>String(p.name||'').trim());
  if(!poas.length){alert('لم يتم العثور على أسماء في سجل التوكيلات. افتح سجل التوكيلات وتأكد من تحميل البيانات أولًا.');return;}
  const existing=new Map();db.clients.forEach(c=>{const k=norm(c.name);if(k&&!existing.has(k))existing.set(k,c);});
  const unique=new Map();poas.forEach(p=>{const k=norm(p.name);if(k&&!unique.has(k))unique.set(k,String(p.name).trim());});
  const toAdd=[...unique.entries()].filter(([k])=>!existing.has(k));
  const unlinked=poas.filter(p=>!p.clientId).length;
  if(!confirm(`سجل التوكيلات يحتوي على ${poas.length} توكيلًا بأسماء أصحابها.\nأسماء أصحاب التوكيلات المختلفة: ${unique.size}\nعملاء جدد ستتم إضافتهم: ${toAdd.length}\nتوكيلات غير مرتبطة حاليًا: ${unlinked}\n\nسيتم إنشاء ملف لكل اسم غير موجود وربط التوكيلات بملف الاسم المطابق. الأسماء المتشابهة غير المتطابقة ستظل منفصلة. هل نبدأ؟`))return;
  let added=0,linked=0,kept=0;
  for(const [k,name] of toAdd){const c={clientId:newId(),name,phone:'',phone2:'',powerOfAttorneyNo:'',subject:'',fees:'',notes:'تم إنشاء ملف العميل من سجل التوكيلات.'};db.clients.push(c);existing.set(k,c);added++;}
  for(const p of poas){const c=existing.get(norm(p.name));if(!c)continue;if(!p.clientId){p.clientId=c.clientId;linked++;}else if(p.clientId===c.clientId)kept++;}
  try{await save();alert(`تمت الإضافة والربط بنجاح.\nعملاء جدد: ${added}\nتوكيلات تم ربطها الآن: ${linked}\nتوكيلات كانت مرتبطة بالفعل: ${kept}\n\nافتح صفحة العملاء وستجد الأسماء ضمن القائمة، ويمكنك البحث باسم صاحب التوكيل.`);page='clients';render();}
  catch(e){alert('لم تكتمل المزامنة مع السحابة. لا تعتمد التعديل قبل ظهور حالة «تم الحفظ والمزامنة». التفاصيل: '+(e.message||e));}
 };
 function chooseClient(title,excludeId){
  const list=(db.clients||[]).filter(c=>c.clientId!==excludeId).slice().sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'ar'));
  const q=prompt(title+'\nاكتب جزءًا من اسم العميل للبحث:','');if(q===null)return null;
  const matches=list.filter(c=>norm(c.name).includes(norm(q))).slice(0,40);
  if(!matches.length){alert('لا توجد أسماء مطابقة. جرّب جزءًا آخر من الاسم.');return null;}
  const menu=matches.map((c,i)=>`${i+1}) ${c.name}${c.phone?' — '+c.phone:''}`).join('\n');
  const n=Number(prompt('اختر رقم العميل من النتائج:\n'+menu,'1'));
  if(!Number.isInteger(n)||n<1||n>matches.length)return null;
  return matches[n-1];
 }
 window.mergeClientsV75=async function(){
  if(!isAdmin()){alert('لضمان نقل البيانات المالية والمستندات بشكل صحيح، تنفيذ الدمج متاح لحساب المدير الرئيسي فقط.');return;}
  db.clients=db.clients||[];if(db.clients.length<2){alert('لا يوجد عميلان للدمج.');return;}
  const src=chooseClient('الخطوة الأولى: اختر العميل المكرر الذي تريد ضمه.');if(!src)return;
  const dst=chooseClient('الخطوة الثانية: اختر العميل الأساسي الذي سيبقى في السجل.',src.clientId);if(!dst)return;
  if(!confirm(`تأكيد دمج «${src.name}» داخل «${dst.name}»؟\n\nسيتم نقل ارتباطات القضايا والجلسات والإعلانات والتوكيلات والمصروفات والحركات المالية والأتعاب إلى العميل الأساسي، مع تحديث مستنداته. سيُحذف ملف العميل المكرر فقط بعد نجاح الحفظ.`))return;
  const oldName=src.name,newName=dst.name,oldId=src.clientId,newId=dst.clientId;
  const arrays=['cases','announcements','announcementArchive','caseArchive','cloudExpenses','transactions','clientFeeAgreements','clientFeePayments','manualFeeExpenses'];
  let changed=0;
  for(const key of arrays){for(const row of (db[key]||[])){let hit=false;if(row.clientId===oldId){row.clientId=newId;hit=true;}if(row.client===oldName){row.client=newName;hit=true;}if(row.clientName===oldName){row.clientName=newName;hit=true;}if(row.client_name===oldName){row.client_name=newName;hit=true;}if(hit)changed++;}}
  for(const p of (db.powerOfAttorneys||[])){if(p.clientId===oldId){p.clientId=newId;changed++;}}
  // Preserve all profile fields that are missing on the surviving client.
  ['phone','phone2','powerOfAttorneyNo','subject','fees'].forEach(k=>{if(!dst[k]&&src[k])dst[k]=src[k];});
  if(src.notes)dst.notes=[dst.notes,src.notes].filter(Boolean).join('\n');
  try{
   // Save shared + financial office state first; keep source profile until success.
   await saveCloudState();
   // Documents are stored separately and keyed by client_name in this app.
   const {error:docError}=await sb.from('client_documents').update({client_name:newName}).eq('client_name',oldName);
   if(docError)throw new Error('تم حفظ بيانات المكتب لكن تعذر نقل أسماء المستندات: '+docError.message+' — لم نحذف ملف العميل المكرر.');
   db.clients=db.clients.filter(c=>c.clientId!==oldId);
   await saveCloudState();
   try{localStorage.setItem(STORAGE_KEY,JSON.stringify(db));}catch(e){}
   alert(`تم الدمج بنجاح.\nالعميل المدموج: ${oldName}\nالعميل الأساسي: ${newName}\nالارتباطات التي تم تحديثها: ${changed}\nتم تحديث اسم صاحب المستندات أيضًا.`);
   page='clients';render();
  }catch(e){
   try{localStorage.setItem(STORAGE_KEY,JSON.stringify(db));}catch(_e){}
   alert('توقف الدمج لحماية البيانات: '+(e.message||e)+'\nلم يتم حذف ملف العميل المكرر إذا لم يكتمل النقل. راجع حالة المزامنة قبل إعادة المحاولة.');
  }
 };
 function addClientActions(){
  if(page!=='clients'||!currentUser||!canManageOffice())return;
  const app=document.getElementById('app');if(!app)return;
  const head=app.querySelector('.pagehead');if(!head)return;
  let box=app.querySelector('[data-v75-actions]');if(box)return;
  box=document.createElement('div');box.dataset.v75Actions='1';box.style.cssText='display:flex;gap:9px;flex-wrap:wrap;margin:0 0 14px;';
  box.innerHTML='<button type="button" class="btn goldbtn" onclick="importPoaOwnersAsClientsV75()">إضافة أصحاب التوكيلات إلى العملاء</button><button type="button" class="btn light" onclick="mergeClientsV75()">دمج عميلين مكررين</button>';
  head.insertAdjacentElement('afterend',box);
 }
 // Avoid waking the legacy DOM scan every 3 seconds while the user is elsewhere.
 // The navigation click still mounts the actions immediately; focus/visibility
 // handlers cover returning to the tab without changing client data or permissions.
 setInterval(()=>{if(!document.hidden)addClientActions();},15000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)addClientActions();});
 window.addEventListener('focus',addClientActions,{passive:true});
 document.addEventListener('click',e=>{const b=e.target.closest('[data-page="clients"]');if(b)setTimeout(addClientActions,150);},true);
})();


/* ===== Legacy UI segment 06 (preserved order) ===== */

/* V8.4 modal refresh guard: remove the V8.2 active form polling/MutationObserver guard. It could race with mobile input and restore stale values. Form contents are no longer polled or forcibly rewritten. */
window.__maktabyV82Installed=false;


