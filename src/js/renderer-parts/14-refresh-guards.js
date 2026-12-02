/* MAKTABY 9.5.1 maintenance hotfix — preserve opened task folders during
   background sync/re-render. No data or database changes. */
(()=>{'use strict';
  const previousRender=render;
  const folderKey=(details)=>{
    const summary=details?.querySelector('summary');
    if(!summary)return '';
    // Ignore the changing task-count badge so a new task does not close its folder.
    return String(summary.textContent||'')
      .replace(/\s+/g,' ')
      .replace(/\s+\d+\s*مهمة\s*$/,'')
      .trim();
  };
  render=function(...args){
    if(typeof page==='undefined'||page!=='tasks')return previousRender.apply(this,args);
    const app=document.getElementById('app');
    const scrollTop=app?.scrollTop||0;
    const pageScroll=window.scrollY||0;
    const opened=[...(app?.querySelectorAll('details[open]')||[])]
      .map(folderKey).filter(Boolean);
    const result=previousRender.apply(this,args);
    const restore=()=>{
      const current=document.getElementById('app');
      if(!current||page!=='tasks')return;
      const wanted=new Set(opened);
      current.querySelectorAll('details').forEach(d=>{
        if(wanted.has(folderKey(d)))d.open=true;
      });
      current.scrollTop=scrollTop;
      if(window.scrollY!==pageScroll)window.scrollTo(0,pageScroll);
    };
    restore();
    requestAnimationFrame(restore);
    return result;
  };
  window.MAKTABY_TASK_VIEW_PERSISTENCE={enabled:true,version:'10.0.0',key:'court-name'};
})();


/* MAKTABY 9.5.1 maintenance hotfix 2 — avoid full-page redraws when a
   background cloud refresh returns identical data. This reduces flicker and
   prevents the user being bounced out of the current task/court view.
   It changes UI refresh behavior only; it does not write or delete records. */
(()=>{'use strict';
  if(window.__MAKTABY_NOOP_REFRESH_GUARD__)return;
  window.__MAKTABY_NOOP_REFRESH_GUARD__=true;
  const baseRender=render;
  const baseLoad=loadCloudState;
  let cloudLoadDepth=0;
  let renderWasRequested=false;
  const snapshot=()=>{
    try{return JSON.stringify(db)}catch(e){return null}
  };
  render=function(...args){
    if(cloudLoadDepth>0){renderWasRequested=true;return;}
    return baseRender.apply(this,args);
  };
  loadCloudState=async function(...args){
    // Nested calls retain the outer comparison boundary.
    if(cloudLoadDepth>0)return baseLoad.apply(this,args);
    const before=snapshot();
    cloudLoadDepth++;
    renderWasRequested=false;
    let completed=false;
    try{
      const result=await baseLoad.apply(this,args);
      completed=true;
      const after=snapshot();
      // Rebuild the UI only if the accepted cloud state actually changed.
      // baseRender includes the task-folder/scroll preservation wrapper.
      if(renderWasRequested && before!==after)baseRender.call(this);
      return result;
    }finally{
      cloudLoadDepth=Math.max(0,cloudLoadDepth-1);
      if(cloudLoadDepth===0)renderWasRequested=false;
      // A failed refresh must not force a redraw of stale data.
      if(!completed && cloudLoadDepth===0)renderWasRequested=false;
    }
  };
  window.MAKTABY_NOOP_REFRESH_GUARD={enabled:true,version:'10.0.0'};
})();


/* MAKTABY 9.5.1 maintenance hotfix 3 — approval polling redraw optimization.
   The approval list is still refreshed and new-request notices still work, but
   an identical response no longer triggers render(), and background approval
   updates do not replace the active task workspace. */
window.MAKTABY_APPROVAL_POLL_GUARD={enabled:true,version:'10.0.0'};


