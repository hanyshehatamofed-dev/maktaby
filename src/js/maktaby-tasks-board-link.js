/* MAKTABY PRO 10 — adds a "متابعة المهام" button to the tasks screen header.
   It opens the existing employee task board overlay (window.mkBoardOpen from maktaby-office-extras.js).
   No calculation is touched: the board keeps reading db.tasks / db.taskArchive itself.
   Delete this file and its one script tag in index.html to remove the button. */
(function(){
  if(window.__mkTasksBoardLinkV1)return;
  window.__mkTasksBoardLinkV1=true;
  var ID='mkTasksBoardBtn';
  function allowed(){
    try{return typeof window.mkBoardOpen==='function'&&!!document.querySelector('#nav [data-mk="taskboard"]');}catch(e){return false;}
  }
  function inject(){
    try{
      if(typeof page==='undefined'||page!=='tasks')return;
      var host=document.querySelector('#app .task-hero-actions');
      if(!host||document.getElementById(ID)||!allowed())return;
      var b=document.createElement('button');
      b.type='button';b.id=ID;b.className='btn light';
      b.setAttribute('aria-label','فتح متابعة مهام الموظفين');
      b.innerHTML='<span aria-hidden="true">▤</span> متابعة المهام';
      b.addEventListener('click',function(ev){
        try{ev.preventDefault();ev.stopPropagation();if(typeof window.mkBoardOpen==='function')window.mkBoardOpen();}catch(e){console.warn('MAKTABY board open',e);}
      });
      host.appendChild(b);
    }catch(e){}
  }
  function watch(el){
    try{if(el&&window.MutationObserver)new MutationObserver(inject).observe(el,{childList:true,subtree:true});}catch(e){}
  }
  function wrap(){
    if(typeof window.render!=='function')return false;
    var base=window.render;
    window.render=function(){var r=base.apply(this,arguments);inject();return r;};
    return true;
  }
  function boot(){
    if(!wrap()){var n=0,t=setInterval(function(){if(wrap()||++n>40)clearInterval(t);},250);}
    watch(document.getElementById('app'));
    watch(document.getElementById('nav'));
    inject();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});
  else boot();
})();
