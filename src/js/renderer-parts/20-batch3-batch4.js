/* MAKTABY PRO 10 — Batch 3: faster navigation (back button, quick search, bottom bar on phone, recent items, faster forms). Display/navigation only; no data or permission code is touched. */
(function(){
 if(window.__maktabyBatch3)return;window.__maktabyBatch3=true;
 const $id=id=>document.getElementById(id);
 const isPhone=()=>window.matchMedia&&window.matchMedia('(max-width:760px)').matches;
 const st=document.createElement('style');st.textContent=`
 #mkBottomBar{position:fixed;left:0;right:0;bottom:0;z-index:9000;display:none;direction:rtl;background:#fff;border-top:1px solid #d9e2ec;box-shadow:0 -4px 14px rgba(7,29,53,.1);padding:4px 4px calc(4px + env(safe-area-inset-bottom))}
 #mkBottomBar button{flex:1;border:0;background:none;padding:7px 2px 5px;font:700 11px Tahoma,Arial,sans-serif;color:#51657d;display:flex;flex-direction:column;align-items:center;gap:2px;cursor:pointer;border-radius:10px}
 #mkBottomBar button i{font-style:normal;font-size:19px;line-height:1}
 #mkBottomBar button.on{color:#8a6a12;background:#fdf6e6}
 #mkBottomBar button.on i{color:#c9a227}
 #mkBottomBar button.on::before{content:"";position:absolute;top:0;right:14%;left:14%;height:3px;border-radius:0 0 3px 3px;background:#c9a227}
 #mkBottomBar button{position:relative}
 #mkTopBar{position:fixed;top:0;left:0;right:0;z-index:9600;display:none;align-items:center;gap:8px;direction:rtl;background:#14283f;color:#fff;padding:6px 10px;padding-top:calc(6px + env(safe-area-inset-top));box-shadow:0 2px 10px rgba(7,29,53,.25);transition:transform .22s ease;will-change:transform}
 #mkTopBar.hide{transform:translateY(-100%)}
 #mkTopBar img{height:26px;width:26px;border-radius:7px;background:#fff;object-fit:contain;flex:0 0 auto}
 #mkTopBar .mk-top-title{flex:1;min-width:0;text-align:center;font:700 14px Tahoma,Arial,sans-serif;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
 #mkTopBar .mk-top-sub{display:block;font:400 10px Tahoma,Arial,sans-serif;color:#c9d6e6;margin-top:1px}
 #mkTopBar button{flex:0 0 auto;border:1px solid rgba(255,255,255,.22);background:rgba(255,255,255,.08);color:#fff;border-radius:9px;width:34px;height:32px;font-size:15px;cursor:pointer;display:flex;align-items:center;justify-content:center}
 #mkTopBar button:active{background:rgba(255,255,255,.2)}
 #mkMoreSheet{position:fixed;left:0;right:0;bottom:0;z-index:9100;background:#fff;border-radius:18px 18px 0 0;box-shadow:0 -10px 40px rgba(7,29,53,.3);padding:12px 12px calc(72px + env(safe-area-inset-bottom));direction:rtl;display:none;max-height:75vh;overflow:auto}
 #mkMoreSheet.open{display:grid;grid-template-columns:1fr 1fr;gap:8px}
 #mkMoreSheet button{border:1px solid #dbe5f1;background:#f7faff;border-radius:11px;padding:13px 8px;font:700 13px Tahoma,Arial,sans-serif;color:#14283f;cursor:pointer}
 #mkMoreSheet .mk-sheet-acct{grid-column:1/-1;border-top:1px solid #e3ecf6;padding-top:10px;margin-top:4px}
 #mkMoreSheet .mk-sidebar-account{display:block!important;margin:0!important;border:1px solid #dbe5f1!important;border-radius:12px!important;background:#f7faff!important;color:#14283f!important;padding:11px 12px!important}
 #mkMoreSheet .mk-sidebar-account .mk-account-label{color:#8a6a12!important}
 #mkMoreSheet .mk-sidebar-account .mk-account-role{color:#51657d!important}
 #mkMoreSheet .mk-sidebar-account .mk-account-actions button{background:#fff!important;color:#14283f!important;border:1px solid #d7e2ef!important}
 #mkMoreSheet .mk-sidebar-account .mk-account-actions button.mk-logout{background:#fdecec!important;color:#a3261b!important;border-color:#f3c9c5!important}
 #mkMoreScrim{position:fixed;inset:0;z-index:9050;background:rgba(4,17,33,.35);display:none}
 #mkMoreScrim.open{display:block}
 #mkSearchBtn{border:1px solid #d7e2ef;background:#f7faff;color:#14283f;border-radius:10px;padding:8px 13px;font:700 13px Tahoma,Arial,sans-serif;cursor:pointer;display:inline-flex;align-items:center;gap:6px}
 #mkRecent{margin:0 0 12px;padding:10px 12px;border:1px solid #dbe5f1;border-radius:12px;background:#fff;direction:rtl}
 #mkRecent b{font-size:12px;color:#51657d;display:block;margin-bottom:7px}
 #mkRecent .mk-chips{display:flex;gap:7px;overflow-x:auto;padding-bottom:2px}
 #mkRecent button{white-space:nowrap;border:1px solid #d7e2ef;background:#f7faff;border-radius:18px;padding:7px 13px;font:700 12px Tahoma,Arial,sans-serif;color:#14283f;cursor:pointer}
 #form .mk-addmore{margin-inline-start:8px}
 @media(max-width:760px){
  #mkBottomBar{display:flex}
  #mkTopBar{display:flex}
  body{padding-bottom:calc(72px + env(safe-area-inset-bottom))}
  /* الهيدر القديم: اللوجو والاسم والتابات وكارت الحساب بيتشالوا من فوق على الموبايل */
  html body .layout>.side{padding:0!important;min-height:0!important;height:0!important;overflow:visible!important;background:none!important;border:0!important;box-shadow:none!important}
  html body .layout>.side .brand{display:none!important}
  html body .layout>.side #nav{display:none!important}
  html body .layout>.side #mkSidebarAccount{display:none!important}
  html body .layout>.main{padding-top:calc(52px + env(safe-area-inset-top))!important;width:100%!important;max-width:100%!important}
  /* الهيدر القديم كله بيتشال على الموبايل: العنوان بقى في الشريط الرفيع فوق، والحساب في «المزيد» */
  html body header.top.reference-topbar{display:none!important}
  html body #mkTopBar .mk-top-title{max-width:52vw}
  html body #mkHubBtn{bottom:calc(72px + env(safe-area-inset-bottom))!important}
  html body #mkHubMenu{bottom:calc(124px + env(safe-area-inset-bottom))!important}
  html body .footer-connection{bottom:calc(74px + env(safe-area-inset-bottom))!important}
  html body #mkFloatingNotifPanel{bottom:calc(124px + env(safe-area-inset-bottom))!important;max-height:58vh!important}
  html body #mkCourtFab{bottom:calc(72px + env(safe-area-inset-bottom))!important}
  /* زرار «أدوات الجلسات» العائم كان بيغطي الشريط السفلي في صفحة القضايا */
  html body #mkSessionsToolsBtn,html body .mk-sessions-tools-fab{bottom:calc(72px + env(safe-area-inset-bottom))!important}
  /* أي شريط/لوحة ثابتة فوق بتتحرك تحت الهيدر الرفيع بدل ما تغطيه */
  html body #mkOverdueBar{top:calc(50px + env(safe-area-inset-top))!important;max-height:42vh;overflow:auto}
  html body #mkFloatingNotifPanel{top:calc(50px + env(safe-area-inset-top))!important}
 }
 @media(min-width:761px){
  #mkTopBar{display:none!important}
 }
 body:has(#mkMoreSheet.open) #mkHubBtn,body:has(#modal.show) #mkBottomBar,body:has(#modal.show) #mkHubBtn,body:has(#modal.show) #mkMoreSheet,body:has(#modal.show) #mkMoreScrim{display:none!important}
 @media print{#mkBottomBar,#mkMoreSheet,#mkSearchBtn,#mkRecent{display:none!important}}`;
 document.head.appendChild(st);

 /* 1) Back button: sections and client files get history entries; back closes an open form first. */
 let lastKey='',restoring=false,firstDone=false,closingByBack=false;
 const keyNow=()=>String(page)+'|'+(page==='clientProfile'?String(selectedClientNameV54||''):'');
 function pushIfChanged(){
  if(restoring)return;const k=keyNow();if(k===lastKey)return;lastKey=k;
  const s={mk:1,page:page,client:page==='clientProfile'?selectedClientNameV54:null};
  try{if(!firstDone){firstDone=true;history.replaceState(s,'');}else history.pushState(s,'');}catch(e){}
 }
 window.addEventListener('popstate',e=>{
  const modal=$id('modal');
  if(modal&&modal.classList.contains('show')){closingByBack=true;try{closeModal();}finally{closingByBack=false;}
   if(!(e.state&&e.state.mkModal)){/* we left the modal entry: stay on the same section */}
   return;}
  const s=e.state;if(!s||!s.mk||s.mkModal)return;
  restoring=true;
  try{if(s.page==='clientProfile'&&s.client){selectedClientNameV54=s.client;page='clientProfile';}else{page=s.page;}render();lastKey=keyNow();}
  catch(err){console.error('MAKTABY back',err);}finally{restoring=false;}
 });
 const baseRender=render;
 render=function(){const r=baseRender.apply(this,arguments);try{pushIfChanged();}catch(e){}try{afterRender();}catch(e){console.error('MAKTABY batch3 render',e);}return r;};
 /* opening a form adds one history entry so the back button closes it; closing it by buttons removes that entry */
 const baseOpenForm=openForm;
 openForm=function(){const r=baseOpenForm.apply(this,arguments);try{const m=$id('modal');if(m&&m.classList.contains('show')&&!(history.state&&history.state.mkModal))history.pushState({mk:1,mkModal:1,page:page},'');}catch(e){}return r;};
 const baseClose=closeModal;
 closeModal=function(){const __again=!!window.__mkAddAnother&&editingClientIndexV54===null,__t=formType;const r=baseClose.apply(this,arguments);try{if(!closingByBack&&history.state&&history.state.mkModal){closingByBack=true;history.back();setTimeout(()=>{closingByBack=false;},300);}}catch(e){}try{if(__again){window.__mkAddAnother=false;if(__t&&typeof fields==='object'&&fields[__t])setTimeout(()=>{try{openForm(__t);}catch(e){}},120);}}catch(e){}return r;};

 /* 2) Quick search: opens the existing command palette (works on phone). */
 function openSearch(){
  if(window.MAKTABY_COMMAND_PALETTE&&window.MAKTABY_COMMAND_PALETTE.open){window.MAKTABY_COMMAND_PALETTE.open();return;}
  document.dispatchEvent(new KeyboardEvent('keydown',{key:'k',ctrlKey:true,bubbles:true,cancelable:true}));
 }
 window.mkOpenSearch=openSearch;

 /* 4) Recent items (clients and cases), saved on this device only. */
 const RK='mk_recent_v1';
 const recents=()=>{try{return JSON.parse(localStorage.getItem(RK)||'[]');}catch(_){return [];}};
 function addRecent(it){try{const l=recents().filter(x=>!(x.t===it.t&&x.k===it.k));l.unshift(it);localStorage.setItem(RK,JSON.stringify(l.slice(0,5)));}catch(_){}}
 const baseOpenClient=openClientProfile;
 openClientProfile=function(name){try{if(name)addRecent({t:'client',k:String(name),l:String(name)});}catch(e){}return baseOpenClient.apply(this,arguments);};
 if(typeof window.selectCaseCompactV10==='function'){const baseSel=window.selectCaseCompactV10;window.selectCaseCompactV10=function(i){try{const c=(db.cases||[])[Number(i)];if(c&&c.number)addRecent({t:'case',k:String(c.number)+'|'+String(c.client||''),l:'قضية '+c.number+(c.client?' · '+c.client:'')});}catch(e){}return baseSel.apply(this,arguments);};}
 function openRecent(it){
  if(it.t==='client'){openClientProfile(it.k);return;}
  const [num,cl]=String(it.k).split('|');const i=(db.cases||[]).findIndex(c=>String(c.number)===num&&String(c.client||'')===cl);
  if(i<0){alert('هذه القضية لم تعد موجودة في القائمة.');return;}
  page='cases';window.selectCaseCompactV10?window.selectCaseCompactV10(i):render();
 }
 function paintRecent(){
  const app=$id('app');if(!app||page!=='dashboard')return;
  const old=$id('mkRecent');if(old)old.remove();
  const l=recents();if(!l.length)return;
  const d=document.createElement('div');d.id='mkRecent';d.innerHTML='<b>فتحتها مؤخرًا</b><div class="mk-chips"></div>';
  const chips=d.querySelector('.mk-chips');
  l.forEach(it=>{const b=document.createElement('button');b.type='button';b.textContent=(it.t==='client'?'👤 ':'⚖ ')+it.l;b.addEventListener('click',()=>openRecent(it));chips.appendChild(b);});
  app.insertBefore(d,app.firstChild);
 }

 /* 3) Bottom bar on phone, with the rest of the sections under "المزيد". */
 const MAIN=[
  ['dashboard','الرئيسية','⌂','الرئيسية'],
  ['clientsHub','العملاء','♟','العملاء والتوكيلات'],
  ['cases','القضايا','⚖','القضايا والجلسات'],
  ['annHub','المهام','▤','المهام والإعلانات'],
  ['officeAccounts','الحسابات','₪','الحسابات']
 ];
 /* الصفحات اللي بتعتبر تاب معيّن نشط */
 const GROUPS={dashboard:['dashboard'],clientsHub:['clientsHub','clients','clientProfile'],cases:['cases','caseProfile','caseTimeline','courts'],annHub:['annHub','tasks','announcements','enumerations','taskArchive'],officeAccounts:['officeAccounts','accounts','income','expenses']};
 const PAGE_TITLES={dashboard:'الرئيسية',clientsHub:'العملاء والتوكيلات',clients:'العملاء والتوكيلات',clientProfile:'ملف الموكل',cases:'القضايا والجلسات',annHub:'المهام والإعلانات',tasks:'المهام',announcements:'الإعلانات',enumerations:'أرقام الحصر',officeAccounts:'الحسابات',accounts:'مصروفات الشغل',income:'الوارد',companies:'الشركات',crm:'العملاء المحتملون',teamHub:'الفريق',employees:'شركاء النجاح',reportsHub:'التقارير',reports:'التقارير',logHub:'السجل والأرشيف',archive:'الأرشيف',approvals:'طلبات الاعتماد',auditTrail:'سجل النشاطات',staffAdmin:'الموظفون والصلاحيات',achievements:'إنجازات الموظفين',legalCalculator:'حاسبة الرسوم',payroll:'الرواتب والبونص'};
 let bar,sheet,scrim;
 function navBtn(p){return document.querySelector('#nav [data-page="'+p+'"]');}
 function closeMore(){sheet&&sheet.classList.remove('open');scrim&&scrim.classList.remove('open');}
 function buildBar(){
  if($id('mkBottomBar')||!document.body)return;
  bar=document.createElement('nav');bar.id='mkBottomBar';bar.setAttribute('aria-label','التنقل بين الأقسام');
  MAIN.forEach(([p,l,ic,full])=>{const b=document.createElement('button');b.type='button';b.dataset.p=p;b.setAttribute('aria-label',full||l);b.innerHTML='<i aria-hidden="true">'+ic+'</i>'+l;b.addEventListener('click',()=>{closeMore();titleOverride='';const n=navBtn(p)||navBtn(l);if(n)n.click();});bar.appendChild(b);});
  const m=document.createElement('button');m.type='button';m.dataset.p='more';m.setAttribute('aria-label','كل الأقسام والحساب');m.innerHTML='<i aria-hidden="true">☰</i>المزيد';m.addEventListener('click',()=>{if(sheet.classList.contains('open')){closeMore();return;}buildSheet();sheet.classList.add('open');scrim.classList.add('open');});bar.appendChild(m);
  sheet=document.createElement('div');sheet.id='mkMoreSheet';scrim=document.createElement('div');scrim.id='mkMoreScrim';scrim.addEventListener('click',closeMore);
  document.body.append(scrim,sheet,bar);
  buildTopBar();
 }
 /* كارت الحساب الحالي بيتنقل من الشريط الجانبي لشيت «المزيد» على الموبايل، ويرجع مكانه على الديسكتوب. */
 function placeAccount(){
  const card=$id('mkSidebarAccount');if(!card)return;
  if(isPhone()){
    if(!sheet)return;
    let wrap=$id('mkSheetAcct');
    if(!wrap){wrap=document.createElement('div');wrap.id='mkSheetAcct';wrap.className='mk-sheet-acct';}
    if(card.parentElement!==wrap)wrap.appendChild(card);
    if(wrap.parentElement!==sheet)sheet.appendChild(wrap);
  } else {
    const side=document.querySelector('.layout>.side');
    if(side&&card.parentElement!==side)side.appendChild(card);
    const w=$id('mkSheetAcct');if(w&&w.parentElement)w.parentElement.removeChild(w);
  }
 }
 function buildSheet(){
  /* كارت الحساب عايش بره الشيت: بنمسك العقدة قبل ما نفضّي المحتوى ونرجّعها في الآخر */
  const acct=$id('mkSidebarAccount');
  sheet.innerHTML='';
  /* كل أزرار القائمة: فيه أقسام بتتضاف من موديولات (زي «الشركات») بـdata-mk من غير data-page */
  document.querySelectorAll('#nav button').forEach(n=>{
   if(n.dataset.page&&MAIN.some(x=>x[0]===n.dataset.page))return;
   if(getComputedStyle(n).display==='none')return;
   const label=(n.textContent||'').trim();
   const b=document.createElement('button');b.type='button';b.textContent=label;
   b.addEventListener('click',()=>{closeMore();titleOverride=n.dataset.page?'':(n.dataset.mk?label:titleOverride);n.click();setTimeout(paintTopBar,120);});
   sheet.appendChild(b);
  });
  if(acct){const wrap=document.createElement('div');wrap.id='mkSheetAcct';wrap.className='mk-sheet-acct';wrap.appendChild(acct);sheet.appendChild(wrap);}
  else placeAccount();
 }
 function pageTitle(){
  if(PAGE_TITLES[page])return PAGE_TITLES[page];
  const n=document.querySelector('#nav [data-page="'+page+'"]');
  const t=n?(n.textContent||'').trim():'';
  return t||'مكتبي للمحاماة';
 }
 function buildTopBar(){
  if($id('mkTopBar')||!document.body)return;
  const t=document.createElement('div');t.id='mkTopBar';
  const logo=document.querySelector('.side .brand img')||document.querySelector('img');
  const img=document.createElement('img');img.alt='شعار المكتب';img.src=logo?(logo.getAttribute('src')||''):'assets/maktaby-approved-logo.e64ef0e452.webp';
  const title=document.createElement('div');title.className='mk-top-title';title.id='mkTopTitle';title.textContent=pageTitle();
  const btn=document.createElement('button');btn.type='button';btn.id='mkTopSearch';btn.setAttribute('aria-label','بحث سريع');btn.innerHTML='🔍';
  btn.addEventListener('click',()=>{try{openSearch();}catch(e){const s=$id('mkSearchBtn');if(s)s.click();}});
  t.append(btn,title,img);
  document.body.appendChild(t);
  paintTopBar();
 }
 /* عنوان الصفحة: الأقسام اللي بتترسم من موديولات (زي «الشركات») مش بتغير page،
    فبناخد العنوان من زرار القسم نفسه وبنتأكد إن الصفحة لسه مفتوحة قبل ما نعرضه. */
 let titleOverride='';
 function domHeadTitle(){
  const app=$id('app');if(!app)return '';
  const h=app.querySelector('.pagehead h1,.pagehead h2,.pagehead h3');
  return h?(h.textContent||'').trim():'';
 }
 function paintTopBar(){
  const t=$id('mkTopBar');if(!t)return;
  /* بنمسح العنوان بس لو الصفحة رسمت عنوان تاني فعليًا — مش لما تكون لسه بترسم (عنوان فاضي) */
  const dh=domHeadTitle();
  if(titleOverride&&dh&&dh!==titleOverride)titleOverride='';
  const el=$id('mkTopTitle');if(el){const v=titleOverride||pageTitle();if(el.textContent!==v)el.textContent=v;}
 }
 let lastY=0;
 function onScroll(){
  const t=$id('mkTopBar');if(!t)return;
  const y=window.scrollY||document.documentElement.scrollTop||0;
  if(y>lastY+6&&y>70){t.classList.add('hide');}else if(y<lastY-6||y<=70){t.classList.remove('hide');}
  lastY=y;
 }
 function paintBar(){
  if(!bar)return;
  bar.querySelectorAll('button[data-p]').forEach(b=>{
   const p=b.dataset.p;
   if(p==='more'){b.classList.toggle('on',!!(sheet&&sheet.classList.contains('open')));return;}
   const g=GROUPS[p]||[p];
   b.classList.toggle('on',g.indexOf(page)>-1);
  });
  paintTopBar();
 }
 function mountSearchBtn(){
  if($id('mkSearchBtn'))return;const top=document.querySelector('.reference-topbar');if(!top)return;
  const b=document.createElement('button');b.type='button';b.id='mkSearchBtn';b.innerHTML='🔍 <span>بحث سريع</span>';b.setAttribute('aria-label','بحث سريع عن موكل أو قضية أو قسم');b.addEventListener('click',openSearch);top.appendChild(b);
 }
 function afterRender(){buildBar();paintBar();mountSearchBtn();paintRecent();placeAccount();}

 /* 5) Faster forms: focus first field, Enter moves to the next field, keyboard hints, save and add another. */
 const FORM_OK=new Set(['client','case','announcement','task','enumeration','transaction','income','expense']);
 function enhanceForm(){
  const root=$id('formFields');if(!root||root.dataset.mkFast==='1')return;root.dataset.mkFast='1';
  root.querySelectorAll('input[name="amount"]').forEach(i=>{i.setAttribute('inputmode','decimal');});
  root.querySelectorAll('input[name="phone"],input[name="phone2"]').forEach(i=>{i.setAttribute('inputmode','tel');i.setAttribute('autocomplete','tel');});
  root.querySelectorAll('input[name="nationalId"]').forEach(i=>i.setAttribute('inputmode','numeric'));
  const first=root.querySelector('input:not([type=hidden]):not([type=checkbox]):not([disabled]),select,textarea');
  if(first&&!first.value)setTimeout(()=>{try{first.focus({preventScroll:false});}catch(e){}},80);
  const form=$id('form');
  if(form&&!form.querySelector('.mk-addmore')&&FORM_OK.has(formType)&&editingClientIndexV54===null&&!(typeof editingCaseIndex!=='undefined'&&editingCaseIndex!==null)){
   const sub=form.querySelector('button[type=submit],button.goldbtn,button:not([type=button])');
   if(sub){const b=document.createElement('button');b.type='button';b.className='btn light mk-addmore';b.textContent='حفظ وإضافة آخر';
    b.addEventListener('click',()=>{window.__mkAddAnother=true;clearTimeout(window.__mkAddT);window.__mkAddT=setTimeout(()=>{window.__mkAddAnother=false;},5000);if(form.requestSubmit)form.requestSubmit(sub);else sub.click();});
    sub.after(b);}
  }
 }
 document.addEventListener('keydown',e=>{
  if(e.key!=='Enter'||e.shiftKey||e.ctrlKey||e.isComposing)return;
  const t=e.target;if(!t||!t.closest||!t.closest('#formFields'))return;
  if(t.tagName!=='INPUT'||t.hasAttribute('list'))return;
  const type=(t.getAttribute('type')||'text').toLowerCase();if(['button','submit','checkbox','radio','file'].includes(type))return;
  const all=[...document.querySelectorAll('#formFields input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([disabled]),#formFields select:not([disabled]),#formFields textarea:not([disabled])')].filter(x=>x.offsetParent!==null);
  const i=all.indexOf(t);if(i<0||i===all.length-1)return;
  e.preventDefault();all[i+1].focus();
 },true);
 const mo=new MutationObserver(()=>{const m=$id('modal');if(m&&m.classList.contains('show')){const r=$id('formFields');if(r&&r.dataset.mkFast!=='1')enhanceForm();}else{const r=$id('formFields');if(r)r.dataset.mkFast='';}});
 function startFormWatch(){const m=$id('modal');if(m)mo.observe(m,{attributes:true,attributeFilter:['class']});const f=$id('formFields');if(f)mo.observe(f,{childList:true});}

 /* 6) Desktop shortcuts: "/" opens search; G then H/C/L/T goes home/cases/clients/tasks. */
 let gAt=0;
 document.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey)return;const t=e.target;
  if(t&&(t.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)))return;
  const m=$id('modal');if(m&&m.classList.contains('show'))return;
  if(typeof currentUser==='undefined'||!currentUser)return;
  const k=e.key.toLowerCase();
  if(k==='/'){e.preventDefault();openSearch();return;}
  if(k==='g'){gAt=Date.now();return;}
  if(Date.now()-gAt<1200){const map={h:'dashboard',c:'cases',l:'clients',t:'tasks'};if(map[k]){gAt=0;const n=navBtn(map[k]);if(n&&getComputedStyle(n).display!=='none'){e.preventDefault();n.click();}}}
 });

 document.addEventListener('invalid',()=>{window.__mkAddAnother=false;},true);
 function start(){
  startFormWatch();
  window.addEventListener('scroll',onScroll,{passive:true});
  window.addEventListener('resize',()=>{try{placeAccount();paintTopBar();}catch(e){}},{passive:true});
  setInterval(()=>{try{buildBar();paintBar();mountSearchBtn();startFormWatch();placeAccount();}catch(e){}},2000);
}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();

/* Task KPIs fix: count archived tasks in the tasks page numbers (done tasks move to the archive automatically). */
(function(){
 if(window.__mkTaskKpiFix)return;window.__mkTaskKpiFix=true;
 function fix(){
  try{
   if(page!=='tasks')return;
   const done=document.querySelector('.task-kpi-done strong');
   if(!done||done.dataset.mkFixed)return;
   const total=document.querySelector('.task-kpi-total strong');
   const q=String(window.taskSearch||'').trim().toLocaleLowerCase('ar');
   const arch=(db.taskArchive||[]).filter(x=>!q||[x.task,x.client,x.court,x.assignee,x.status,x.priority,x.source,x.notes].some(v=>String(v||'').toLocaleLowerCase('ar').includes(q))).length;
   if(!arch)return;
   const d=(parseInt(done.textContent,10)||0)+arch,t=(parseInt(total.textContent,10)||0)+arch;
   done.textContent=d;done.dataset.mkFixed='1';total.textContent=t;
   const em=done.parentElement.querySelector('em');if(em)em.textContent='منها '+arch+' في الأرشيف';
   const te=total.parentElement.querySelector('em');if(te)te.textContent='تشمل المؤرشفة';
   const pct=t?Math.round(d/t*100):0;
   const ps=document.querySelector('.task-progress-heading>strong');if(ps)ps.textContent=pct+'%';
   const bar=document.querySelector('.task-progress-track i');if(bar)bar.style.width=pct+'%';
  }catch(e){}
 }
 const prev=render;
 render=function(){const r=prev.apply(this,arguments);fix();return r;};
})();

/* ===== MAKTABY Batch 4: faster start + cleaner numbers ===== */
(function(){
 if(window.__mkBatch4)return;window.__mkBatch4=true;
 /* Latin digits in every Arabic date/time/number the app prints, so numbers look the same everywhere. */
 try{
  const fix=l=>{if(l===undefined||l===null)return l;const s=String(Array.isArray(l)?l[0]:l);if(!/^ar/i.test(s)||/-nu-/.test(s))return l;return s+(/-u-/.test(s)?'':'-u')+'-nu-latn';};
  ['toLocaleDateString','toLocaleTimeString','toLocaleString'].forEach(m=>{const o=Date.prototype[m];Date.prototype[m]=function(l,...r){return o.call(this,fix(l),...r);};});
  const on=Number.prototype.toLocaleString;Number.prototype.toLocaleString=function(l,...r){return on.call(this,fix(l),...r);};
  const d=new Date(),w=document.getElementById('topWeekday'),f=document.getElementById('topFullDate');
  if(w)w.textContent=d.toLocaleDateString('ar-EG',{weekday:'long'});
  if(f)f.textContent=d.toLocaleDateString('ar-EG',{day:'numeric',month:'long',year:'numeric'});
 }catch(_){}
 /* Instant start: a returning, still-signed-in user sees the last saved office data at once, while the live data loads in the background. */
 const PK='mkProfileCache1';
 const wipe=()=>{try{localStorage.removeItem(PK);}catch(_){}};
 let provisional=false;
 const banner=(on)=>{let b=document.getElementById('mkSyncBanner');if(!on){if(b)b.remove();return;}if(!b){b=document.createElement('div');b.id='mkSyncBanner';b.textContent='جارٍ تحديث بيانات المكتب… التعديل يتاح خلال ثوانٍ';b.style.cssText='position:fixed;top:0;left:50%;transform:translateX(-50%);z-index:9999;background:#14283f;color:#fff;font-size:12px;padding:5px 14px;border-radius:0 0 10px 10px;box-shadow:0 2px 8px #0003';document.body.appendChild(b);}};
 try{
  const prev=loadCloudState;
  loadCloudState=async function(){
   const r=await prev.apply(this,arguments);try{performance.mark('mk-cloud-load-done');}catch(_){}
   try{if(currentUser&&currentUser.id)localStorage.setItem(PK,JSON.stringify({id:currentUser.id,name:currentUser.name,role:currentUser.role}));}catch(_){}
   if(provisional){provisional=false;banner(false);}
   return r;
  };
  const guard=(name)=>{const o=window[name];if(typeof o!=='function')return;window[name]=function(){if(provisional)throw new Error('جارٍ تحديث بيانات المكتب. انتظر ثواني ثم أعد المحاولة.');return o.apply(this,arguments);};};
  ['openForm','save','saveCloudState'].forEach(guard);
  const lo=logout;logout=async function(){const r=await lo.apply(this,arguments);if(!currentUser)wipe();return r;};
  if(window.sb&&sb.auth&&sb.auth.onAuthStateChange)sb.auth.onAuthStateChange(ev=>{if(ev==='SIGNED_OUT')wipe();});
 }catch(_){}
 (async function(){
  try{
   let p=null;try{p=JSON.parse(localStorage.getItem(PK)||'null');}catch(_){}
   if(!p||!p.id||!window.sb||!localStorage.getItem(STORAGE_KEY))return;
   const {data:{session}}=await sb.auth.getSession();
   if(!session||session.user.id!==p.id){wipe();return;}
   if(currentUser)return;
   currentUser={id:p.id,email:session.user.email,name:p.name,role:p.role};
   provisional=true;
   if($('#topUserName'))$('#topUserName').textContent=currentUser.name;
   $('#loginScreen').style.display='none';
   $('#userBadge').innerHTML=esc(currentUser.name)+' — <a href="#" onclick="logout();return false" style="color:inherit">خروج</a>';
   $('#importBtn').style.display=isAdmin()?'inline-block':'none';$('#backupBtn').style.display=isAdmin()?'inline-block':'none';
   if($('#recoveryBackupBtn'))$('#recoveryBackupBtn').style.display=isAdmin()?'inline-block':'none';
   if($('#recoveryHealthBtn'))$('#recoveryHealthBtn').style.display=isAdmin()?'inline-block':'none';
   $('#syncBtn').style.display=canManageOffice()?'inline-block':'none';
   banner(true);render();try{performance.mark('mk-instant-render');}catch(_){}
   /* If the live load has not finished in 25s (offline, expired, or account disabled), fall back to the normal screen. */
   setTimeout(()=>{if(provisional){provisional=false;banner(false);}},25000);
  }catch(_){}
 })();
})();
/* mobile shell: عنوان الهيدر للأقسام اللي بتترسم من موديولات (rebuild trigger) */
