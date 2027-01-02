/* MAKTABY PRO 10 — reliable cross-client synchronization and desktop wrapper support.
   Supabase remains the single source of truth. Realtime is primary; polling and
   reconnect/visibility refresh are safety nets. No local data is pushed blindly. */
(()=>{'use strict';
  const SYNC_VERSION='10.0.0';
  let poller=null, refreshTimer=null, refreshInFlight=false, lastSuccessfulSync=0, realtimeState='connecting', safetyPoller=null;
  const status=(msg)=>{try{if(typeof setCloudStatus==='function')setCloudStatus(msg);const b=document.getElementById('cloudStatus');if(b)b.title='MAKTABY '+SYNC_VERSION+' | آخر اتصال ناجح: '+(lastSuccessfulSync?new Date(lastSuccessfulSync).toLocaleTimeString('ar-EG'):'لم يتم بعد');}catch{}};
  function sessionEditorIsActive(){
    const el=document.activeElement;
    return !!(page==='cases' && el && el.matches && el.matches('#app .session-view input, #app .session-view textarea, #app .session-view select'));
  }
  async function safeRefresh(reason){
    if(!currentUser||refreshInFlight||!navigator.onLine)return;
    // Never replace the cases DOM while the user is typing a session date,
    // adjournment reason, or decision. Realtime and polling refreshes are deferred.
    if(window.__maktabySessionWriteInProgress||sessionEditorIsActive()){
      window.__maktabyCloudRefreshPending=true;
      return;
    }
    if(document.querySelector('#modal.show')){window.__maktabyCloudRefreshPending=true;return;}
    refreshInFlight=true;
    try{
      // Cheap revision check first: download the office state only when the server
      // actually moved. A quiet poll now costs a few KB instead of the whole state.
      const stale=(typeof mkStateIsStale==='function')?await mkStateIsStale():true;
      if(!stale){lastSuccessfulSync=Date.now();status('متصل ومتزامن ✓');return;}
      status('جارٍ تحديث البيانات من السحابة…');
      await loadCloudState();
      lastSuccessfulSync=Date.now();
      status('متصل ومتزامن ✓');
    }catch(e){
      console.warn('MAKTABY sync refresh ('+reason+'):',e);
      status('تعذر التحديث — إعادة المحاولة تلقائياً');
    }finally{refreshInFlight=false;}
  }
  function queueRefresh(reason,delay=350){clearTimeout(refreshTimer);refreshTimer=setTimeout(()=>safeRefresh(reason),delay);}
  // After the user leaves an inline session field, wait for a short quiet
  // period before applying any deferred cloud refresh.
  document.addEventListener('focusout',e=>{
    if(!e.target?.matches?.('#app .session-view input, #app .session-view textarea, #app .session-view select'))return;
    setTimeout(()=>{
      if(!sessionEditorIsActive()&&window.__maktabyCloudRefreshPending&&!window.__maktabySessionWriteInProgress){
        window.__maktabyCloudRefreshPending=false;
        queueRefresh('session-editor-blur',900);
      }
    },700);
  },true);
  // A realtime echo of our own save is not a change: the server revision already equals the one
  // we hold locally. Skipping that echo saves a full state download (~1.2 s, ~855 KB) per save.
  // When the event carries no revision we fall back to a short time window after our own save.
  function queueStateRefresh(table,payload){
    try{
      const nv=payload&&payload.new&&payload.new.updated_at;
      const ours=(typeof cloudStateVersions!=='undefined'&&cloudStateVersions)?cloudStateVersions[table]:null;
      if(nv){if(ours&&nv===ours)return;}
      else if(window.__mkSelfSaveAt&&Date.now()-window.__mkSelfSaveAt<4000)return;
    }catch(e){}
    queueRefresh(table);
  }
    // Replace the previous fire-and-forget realtime setup with status-aware subscriptions.
  window.startRealtime=function(){
    try{if(realtimeChannel)sb.removeChannel(realtimeChannel);}catch{}
    realtimeChannel=sb.channel('maktaby-pro10-live')
      .on('postgres_changes',{event:'*',schema:'public',table:'office_shared_state'},(p)=>queueStateRefresh('office_shared_state',p))
      .on('postgres_changes',{event:'*',schema:'public',table:'employee_shared_state'},(p)=>queueStateRefresh('employee_shared_state',p))
      .on('postgres_changes',{event:'*',schema:'public',table:'expenses'},()=>queueRefresh('expenses'))
      .on('postgres_changes',{event:'*',schema:'public',table:'wallet_transactions'},()=>queueRefresh('wallet_transactions'))
      .on('postgres_changes',{event:'*',schema:'public',table:'client_documents'},()=>queueRefresh('client_documents'))
      .on('postgres_changes',{event:'*',schema:'public',table:'office_financial_state'},(p)=>queueStateRefresh('office_financial_state',p))
      .on('postgres_changes',{event:'*',schema:'public',table:'approval_requests'},()=>{queueRefresh('approval_requests');if(typeof refreshApprovalRequests==='function')refreshApprovalRequests(false).catch(()=>{});})
      .subscribe((state)=>{
        realtimeState=state;try{window.__mkRealtimeState=state;}catch(e){}
        if(state==='SUBSCRIBED'){status('اتصال مباشر — المزامنة الفورية مفعّلة ✓');queueRefresh('realtime-connected',100);}
        else if(state==='CHANNEL_ERROR'||state==='TIMED_OUT'||state==='CLOSED'){status('الاتصال المباشر غير مستقر — المزامنة الاحتياطية تعمل');}
      });
    if(poller)clearInterval(poller);
    /* poller = fallback فقط: بيشتغل لو Realtime مش متصل، وبيقف لما التاب مخفي. */
    poller=setInterval(()=>{
      if(document.hidden)return;
      if(realtimeState==='SUBSCRIBED')return;
      safeRefresh('15-second-fallback');
    },15000);
    if(approvalPoller)clearInterval(approvalPoller);
    if(typeof canReview==='function'&&canReview()&&typeof refreshApprovalRequests==='function')
      approvalPoller=setInterval(()=>{
        if(document.hidden)return;
        if(realtimeState==='SUBSCRIBED')return;
        refreshApprovalRequests(true).catch(()=>{});
      },20000);
    /* safety net بطيء (٥ دقايق) بدل السؤال كل ١٥ ثانية. */
    if(safetyPoller)clearInterval(safetyPoller);
    safetyPoller=setInterval(()=>{
      if(document.hidden)return;
      if(realtimeState!=='SUBSCRIBED')return;
      safeRefresh('5-minute-safety-net');
    },300000);
    status('تم تشغيل المزامنة — جارٍ التحقق…');
  };
  // Recheck immediately when the app returns to foreground or network is restored.
  window.addEventListener('online',()=>{status('عاد الإنترنت — جارٍ استرجاع المزامنة…');queueRefresh('online',100);});
  window.addEventListener('offline',()=>status('غير متصل — لن تُعتمد التعديلات حتى عودة الاتصال'));
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)queueRefresh('app-visible',100);});
  window.addEventListener('focus',()=>queueRefresh('window-focus',100));
  // Expose a harmless diagnostic for support; it contains no client or financial data.
  window.MAKTABY_SYNC_DIAGNOSTICS=()=>({version:SYNC_VERSION,online:navigator.onLine,lastSuccessfulSync:lastSuccessfulSync?new Date(lastSuccessfulSync).toISOString():null,realtimeActive:!!realtimeChannel,freshnessProbe:typeof __mkMarkerSignature==='function'?__mkMarkerSignature(__mkSyncMarkers):null,skippedFullLoads:typeof __mkMarkerSkips==='number'?__mkMarkerSkips:null});
})();

