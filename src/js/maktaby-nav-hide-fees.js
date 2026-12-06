/* MAKTABY PRO 10 — nav guard: hides the legacy "الأتعاب والمتبقي" sidebar entry (page key feesOverview).
   The page itself and its code stay in place; delete this file and its one script tag in index.html to restore the item. */
(function(){
  if(window.__mkNavHideFeesV1)return;
  window.__mkNavHideFeesV1=true;
  var KEY='feesOverview';
  function hideOne(el){
    try{
      if(!el||el.getAttribute('data-page')!==KEY)return;
      if(el.style.display!=='none')el.style.display='none';
      if(el.getAttribute('aria-hidden')!=='true')el.setAttribute('aria-hidden','true');
      if(el.tabIndex!==-1)el.tabIndex=-1;
    }catch(e){}
  }
  function scan(){
    try{
      var list=document.querySelectorAll('#nav [data-page="'+KEY+'"]');
      for(var i=0;i<list.length;i++)hideOne(list[i]);
    }catch(e){}
  }
  function boot(){
    scan();
    try{
      var nav=document.getElementById('nav');
      if(nav&&window.MutationObserver)new MutationObserver(scan).observe(nav,{childList:true,subtree:true,attributes:true,attributeFilter:['style','data-page']});
    }catch(e){}
    setInterval(scan,2000);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});
  else boot();
})();
