/* MAKTABY 9.5.1 — FINAL INLINE SESSION EDIT GUARD.
   The earlier refresh gate only protected calls routed through safeRefresh().
   Legacy timers/listeners can call loadCloudState() or render() directly, so
   protect the central mutation points as well. */
(()=>{'use strict';
 const sessionEditorIsActive=()=>{
   const el=document.activeElement;
   return !!(typeof page!=='undefined'&&page==='cases'&&el&&el.matches&&
     el.matches('#app .session-view input, #app .session-view textarea, #app .session-view select'));
 };
 const originalRender=render;
 render=function(...args){
   if(sessionEditorIsActive()&&!window.__maktabySessionWriteInProgress){
     window.__maktabyRenderPending=true;
     return;
   }
   window.__maktabyRenderPending=false;
   return originalRender.apply(this,args);
 };
 const originalLoad=loadCloudState;
 loadCloudState=async function(...args){
   if(sessionEditorIsActive()||window.__maktabySessionWriteInProgress||document.querySelector('#modal.show')){
     window.__maktabyCloudRefreshPending=true;
     return;
   }
   return originalLoad.apply(this,args);
 };
 document.addEventListener('focusout',e=>{
   if(!e.target?.matches?.('#app .session-view input, #app .session-view textarea, #app .session-view select'))return;
   setTimeout(()=>{
     if(sessionEditorIsActive()||window.__maktabySessionWriteInProgress)return;
     if(window.__maktabyCloudRefreshPending){
       window.__maktabyCloudRefreshPending=false;
       if(typeof refreshCloud==='function')refreshCloud();
       else loadCloudState().catch(err=>console.warn('[MAKTABY deferred refresh]',err));
     }else if(window.__maktabyRenderPending){
       window.__maktabyRenderPending=false;
       render();
     }
   },120);
 },true);
 window.MAKTABY_SESSION_EDIT_GUARD={active:sessionEditorIsActive};
})();


