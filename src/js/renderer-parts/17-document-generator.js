/* MAKTABY PRO 10 — document generator lazy stub.
   Keeps the legaldocs toolbar button and page headings in core; the generator
   implementation lives in js/maktaby-docgen.js and is fetched on first click. */
(function(){
 'use strict';
 window.__mkDocGenLoad=function(){
   if(window.__mkDocGenPromise)return window.__mkDocGenPromise;
   window.__mkDocGenPromise=new Promise((res,rej)=>{
     const el=document.createElement('script');
     el.src=(typeof window.MAKTABY_ASSET_URL==='function'?window.MAKTABY_ASSET_URL('js/maktaby-docgen.js'):'js/maktaby-docgen.js');
     el.async=true;
     el.onload=()=>res();
     el.onerror=()=>{window.__mkDocGenPromise=null;rej(new Error('تعذر تحميل مولّد المحررات. حدّث الصفحة وحاول مرة أخرى.'));};
     document.head.appendChild(el);
   });
   return window.__mkDocGenPromise;
 };
 function mountButton(){if(page!=='legaldocs')return;const root=document.getElementById('app');if(!root||root.querySelector('#v10DocGenBtn'))return;
   const toolbar=root.querySelector('.toolbar');if(toolbar){const b=document.createElement('button');b.id='v10DocGenBtn';b.className='btn goldbtn';b.type='button';b.textContent='مولّد العقود والإنذارات';b.onclick=()=>{b.disabled=true;window.__mkDocGenLoad().then(()=>window.maktabyLegalDocTabV10()).catch(e=>alert(e.message||'تعذر تحميل مولّد المحررات.')).finally(()=>{b.disabled=false;});};toolbar.appendChild(b);}
   const h=root.querySelector('.pagehead h1');if(h)h.textContent='العقود والإنذارات والمحررات';
   const sub=root.querySelector('.pagehead .sub');if(sub)sub.textContent='إنشاء مسودات قابلة للمراجعة والطباعة باستخدام بيانات الموكل والقضية المسجلة.';
 }
 const oldRender=render;render=function(){oldRender();setTimeout(mountButton,0);};
})();
