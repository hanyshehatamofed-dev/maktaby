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

/* MAKTABY — زرار «✔ تم» في بانل «📌 مهامي» و«بدون مسؤول» (نسخة ٢).
   المشكلة اللي كانت: الربط بين الصف والمهمة كان بالنص + التاريخ بس، وأول مهمة مطابقة هي اللي بتتنهي.
   لما يكون فيه أكتر من مهمة بنفس النص ونفس التاريخ (مهام مولّدة لكل قضية)، الضغط على صف كان بينهي
   مهمة صف تاني — والصف اللي اتضغط عليه يفضل موجود، فالمستخدم يحس إن «تم» مش شغالة.
   دلوقتي: الربط بيستخدم العميل والمحكمة كمان، والتنفيذ بالهوية (_id) وقت الضغط، والزر في خلية مستقلة
   مش جوه خلية التاريخ، وفيه رسالة واضحة لو الخطوات اتلغت أو الإنهاء محتاج اعتماد. */
(function(){
  if(window.__mkTaskTicksV2)return;
  window.__mkTaskTicksV2=true;
  var norm=function(s){return String(s==null?'':s).replace(/[\u2026]|\.{2,}/g,' ').replace(/\s+/g,' ').trim();};
  var d10=function(s){return String(s||'').slice(0,10);};
  var isDone=function(s){try{return typeof taskStatusIsCompletedV10==='function'?taskStatusIsCompletedV10(s):['تم التنفيذ','منتهي','منفذ','completed','done'].indexOf(String(s||''))>=0;}catch(e){return false;}};
  var mgr=function(){try{return canManageOffice();}catch(e){return false;}};
  var limited=function(){try{return typeof isLimitedStaff==='function'&&isLimitedStaff();}catch(e){return false;}};
  var HDR={date:'الاستحقاق',task:'المهمة',client:'الموكل',court:'المحكمة',status:'الحالة'};

  function headerMap(table){
    var map={};var hr=table.querySelector('thead tr');if(!hr)return null;
    var ths=hr.children;
    for(var i=0;i<ths.length;i++){
      var t=norm(ths[i].textContent);
      for(var k in HDR){if(HDR[k]===t)map[k]=i;}
    }
    return (map.date!=null&&map.task!=null)?map:null;
  }

  /* يحوّل صف الجدول إلى مهمة محددة. دالة نقية عشان تتفحص في الاختبارات. */
  function resolveRow(row,map,tasksList,generatedList){
    if(!row||!map)return null;
    var c=row.children;if(!c)return null;
    var date=norm((c[map.date]||{}).textContent);
    var name=norm((c[map.task]||{}).textContent);
    if(!date||!name)return null;
    var client=map.client!=null?norm((c[map.client]||{}).textContent):'';
    var court=map.court!=null?norm((c[map.court]||{}).textContent):'';
    if(client==='—')client='';
    if(court==='—')court='';
    var cands=[];
    (tasksList||[]).forEach(function(t,i){
      if(!t||isDone(t.status))return;
      if(d10(t.date)!==date)return;
      var tn=norm(t.task);
      if(!tn)return;
      var exact=tn===name;
      if(!exact&&tn.indexOf(name)!==0&&name.indexOf(tn)!==0)return;
      var tc=norm(t.client),tr=norm(t.court);
      if(client&&tc&&tc!==client)return;
      if(court&&tr&&tr!==court)return;
      cands.push({index:i,exact:exact,id:String(t._id||t.id||'')});
    });
    if(cands.length){
      var exacts=cands.filter(function(x){return x.exact;});
      var pick=(exacts.length?exacts:cands)[0];
      return {kind:'task',index:pick.index,id:pick.id};
    }
    var annIndex=null;
    (generatedList||[]).forEach(function(x){
      if(annIndex!=null||!x)return;
      if(!Number.isInteger(x.annIndex))return;
      if(d10(x.date)!==date)return;
      if(norm(x.task)!==name)return;
      if(client&&x.client&&norm(x.client)!==client)return;
      annIndex=x.annIndex;
    });
    if(annIndex!=null)return {kind:'announcement',index:annIndex,id:''};
    return null;
  }
  window.mkTickResolveRow=resolveRow;

  var toastTimer=null;
  function toast(msg){
    try{
      var el=document.getElementById('mkTickToast');
      if(!el){el=document.createElement('div');el.id='mkTickToast';el.dir='rtl';document.body.appendChild(el);}
      el.style.cssText='position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:2147483000;background:#14283f;color:#fff;border-radius:12px;padding:10px 16px;font-family:Tahoma,Arial,sans-serif;font-size:13px;box-shadow:0 8px 26px #0005;max-width:92vw;text-align:center';
      el.textContent=msg;
      clearTimeout(toastTimer);
      toastTimer=setTimeout(function(){try{el.remove();}catch(e){}},4500);
    }catch(e){}
  }

  function run(row,res){
    if(!res)return;
    if(res.kind==='announcement'){
      if(typeof markAnnouncementReceived==='function')markAnnouncementReceived(res.index);
      else toast('تسجيل استلام الإعلان غير متاح لحسابك.');
      return;
    }
    var idx=res.index;
    if(res.id){
      var byId=-1;
      (db.tasks||[]).forEach(function(t,i){if(t&&String(t._id||t.id||'')===res.id)byId=i;});
      if(byId>=0)idx=byId;
    }
    var task=(db.tasks||[])[idx];
    if(!task){toast('المهمة لم تعد موجودة في القائمة — حدّث الصفحة.');return;}
    if(isDone(task.status)){toast('المهمة منتهية بالفعل.');return;}
    var beforeStatus=String(task.status||'');
    var canAdmin=mgr();
    if(canAdmin&&typeof completeAdminTaskV745==='function'){
      completeAdminTaskV745(idx);
    }else if(typeof requestTaskCompletionV104==='function'&&limited()){
      requestTaskCompletionV104(idx);
      toast('تم إرسال طلب إنهاء المهمة — بانتظار اعتماد الإدارة.');
      return;
    }else{
      toast('إنهاء المهمة متاح للمدير أو لصاحب صلاحية الإداري.');
      return;
    }
    setTimeout(function(){
      var after=(db.tasks||[])[idx];
      if(after&&String(after.status||'')===beforeStatus&&!isDone(after.status)){
        toast('المهمة لسه مفتوحة: لازم تكمل خطوات الحفظ (اسم المنفّذ وبيان الإنجاز).');
      }else{
        decorate();
      }
    },700);
  }

  function decorate(){
    try{
      var box=document.getElementById('mkMine');
      if(!box||(!mgr()&&!limited()))return;
      /* شيل أي زرار «تم» قديم (من ticks() القديمة في office-extras) عشان يبقى زرار واحد لكل صف */
      var stale=box.querySelectorAll('button');
      for(var si=0;si<stale.length;si++){
        var sb=stale[si];
        if(sb.getAttribute('data-mkTickV2'))continue;
        if(String(sb.textContent||'').replace(/\s+/g,' ').trim()!=='✔ تم')continue;
        try{sb.remove();}catch(e){}
      }
      var tables=box.querySelectorAll('table');
      var generated=[];try{generated=(typeof tasks==='function')?tasks():[];}catch(e){generated=[];}
      for(var ti=0;ti<tables.length;ti++){
        var map=headerMap(tables[ti]);if(!map)continue;
        var rows=tables[ti].querySelectorAll('tbody tr');
        for(var ri=0;ri<rows.length;ri++){
          var tr=rows[ri];
          if(tr.getAttribute('data-mkTickAll'))continue;
          if(tr.querySelector('[data-mkTickBtn]')){tr.setAttribute('data-mkTickAll','1');continue;}
          var res=resolveRow(tr,map,db.tasks,generated);
          tr.setAttribute('data-mkTickAll','1');
          if(!res)continue;
          /* الزرار بيتحط جوه خلية «الحالة» (آخر عمود ظاهر) عشان يفضل ظاهر من غير سكرول أفقي،
             ومن غير ما يلمس خلية التاريخ اللي بيتم الربط بيها. */
          var cell=null;
          if(map.status!=null&&tr.children[map.status])cell=tr.children[map.status];
          if(cell){cell.style.whiteSpace='nowrap';}
          else{cell=document.createElement('td');cell.style.whiteSpace='nowrap';}
          var b=document.createElement('button');
          b.type='button';b.className='btn goldbtn';b.textContent='✔ تم';
          b.setAttribute('data-mkTickBtn','1');
          b.setAttribute('data-mkTickV2','1');
          b.style.cssText='padding:2px 8px;font-size:11px;line-height:1.6;white-space:nowrap;margin-inline-start:6px';
          b.onclick=function(r){return function(ev){try{ev.preventDefault();ev.stopPropagation();}catch(e){}run(null,r);};}(res);
          if(cell.tagName==='TD'&&cell.parentNode===tr){cell.appendChild(b);}
          else{cell.appendChild(b);}
        }
      }
    }catch(e){}
  }
  window.mkTaskTicksDecorate=decorate;
  document.addEventListener('click',function(){setTimeout(decorate,300);},true);
  try{new MutationObserver(function(){clearTimeout(window.__mkTickAllT);window.__mkTickAllT=setTimeout(decorate,250);}).observe(document.body,{childList:true,subtree:true});}catch(e){}
  setInterval(decorate,3000);
})();

/* rebuild trigger: 2349 */
