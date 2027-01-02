/* MAKTABY — شل الموبايل: الشريط السفلي + الهيدر الرفيع + شيت «المزيد».
   اتطلع من الـcore renderer (كان جوه 20-batch3-batch4.js) عشان حجم الـrenderer الأساسي
   يقل، وبيتحمّل مع boot التطبيق على شاشات الموبايل بس (مش deferral). */
(function(){
 'use strict';
 if(window.__mkMobileShell)return;window.__mkMobileShell=true;
 const $id=id=>document.getElementById(id);
 const isPhone=()=>window.matchMedia&&window.matchMedia('(max-width:760px)').matches;
 const host=()=>window.MAKTABY_SHELL_HOST||{getPage:()=>window.page||'dashboard',openSearch:()=>{if(window.mkOpenSearch)window.mkOpenSearch();}};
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
  if(PAGE_TITLES[host().getPage()])return PAGE_TITLES[host().getPage()];
  const n=document.querySelector('#nav [data-page="'+host().getPage()+'"]');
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
  btn.addEventListener('click',()=>{try{host().openSearch();}catch(e){const s=$id('mkSearchBtn');if(s)s.click();}});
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
   b.classList.toggle('on',g.indexOf(host().getPage())>-1);
  });
  paintTopBar();
 }

 function afterRender(){buildBar();paintBar();placeAccount();}
 function refresh(){try{buildBar();paintBar();placeAccount();}catch(e){}}
 window.MAKTABY_MOBILE_SHELL={afterRender:afterRender,refresh:refresh,paintTopBar:paintTopBar};
 function start(){
  window.addEventListener('scroll',onScroll,{passive:true});
  window.addEventListener('resize',()=>{try{placeAccount();paintTopBar();}catch(e){}},{passive:true});
  setInterval(refresh,2000);
  refresh();
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
