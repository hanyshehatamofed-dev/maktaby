/* MAKTABY — إصلاح زرار «✔ تم» في بانل «📌 مهامي» و«بدون مسؤول».
   المشكلة: ticks() في maktaby-office-extras.js بيزيّن أول جدول بس، وبيشترط مهمة واحدة مطابقة بالنص الحرفي.
   الموديول ده مستقل: بيشتغل على كل جداول البانل، وبيحط الزرار جوه آخر خلية (مش عمود جديد)،
   وبيغطي صفوف الإعلانات عبر markAnnouncementReceived. لا يغيّر أي بيانات بنفسه. */
(function(){
  if(window.__mkTaskTicksAllV1)return;
  window.__mkTaskTicksAllV1=true;
  var norm=function(s){return String(s==null?'':s).replace(/[\u2026]|\.{2,}/g,' ').replace(/\s+/g,' ').trim();};
  var d10=function(s){return String(s||'').slice(0,10);};
  var isDone=function(s){try{return typeof taskStatusIsCompletedV10==='function'?taskStatusIsCompletedV10(s):['تم التنفيذ','منتهي','منفذ','completed','done'].indexOf(String(s||''))>=0;}catch(e){return false;}};
  var mgr=function(){try{return canManageOffice();}catch(e){return false;}};
  var limited=function(){try{return typeof isLimitedStaff==='function'&&isLimitedStaff();}catch(e){return false;}};
  var todayStr=function(){try{return typeof today==='function'?today():new Date().toISOString().slice(0,10);}catch(e){return new Date().toISOString().slice(0,10);}};

  function decorate(){
    try{
      var box=document.getElementById('mkMine');
      if(!box||(!mgr()&&!limited()))return;
      var t0=todayStr();
      var tables=box.querySelectorAll('table');
      for(var ti=0;ti<tables.length;ti++){
        var rows=tables[ti].querySelectorAll('tbody tr');
        for(var ri=0;ri<rows.length;ri++){
          var tr=rows[ri];
          if(tr.getAttribute('data-mkTickAll'))continue;
          var c=tr.children;
          if(!c||c.length<2)continue;
          tr.setAttribute('data-mkTickAll','1');
          var date=norm(c[0].textContent),name=norm(c[1].textContent);
          if(date&&date<t0)tr.style.background='#fff3f1';
          var idxs=[];
          try{
            (db.tasks||[]).forEach(function(t,i){
              if(!t||isDone(t.status))return;
              if(d10(t.date)!==date)return;
              var tn=norm(t.task);
              if(!tn||!name)return;
              if(tn===name)idxs.unshift(i);
              else if(tn.indexOf(name)===0||name.indexOf(tn)===0)idxs.push(i);
            });
          }catch(e){}
          var act=null;
          if(idxs.length){
            var i=idxs[0];
            act=function(){try{if(mgr()&&typeof completeAdminTaskV745==='function')completeAdminTaskV745(i);else if(typeof requestTaskCompletionV104==='function')requestTaskCompletionV104(i);}catch(e){console.warn('[MAKTABY tick]',e);}};
          }else{
            var annIdx=null;
            try{
              var list=(typeof tasks==='function')?tasks():[];
              (list||[]).forEach(function(x){
                if(annIdx!=null)return;
                if(x&&Number.isInteger(x.annIndex)&&d10(x.date)===date&&norm(x.task)===name)annIdx=x.annIndex;
              });
            }catch(e){}
            if(annIdx!=null&&typeof markAnnouncementReceived==='function'){
              act=function(){try{markAnnouncementReceived(annIdx);}catch(e){console.warn('[MAKTABY tick ann]',e);}};
            }
          }
          if(!act)continue;
          var cell=c[c.length-1];
          if(!cell)continue;
          cell.style.whiteSpace='nowrap';
          if(cell.querySelector('[data-mkTickBtn]'))continue;
          var b=document.createElement('button');
          b.type='button';b.className='btn goldbtn';b.textContent='✔ تم';
          b.setAttribute('data-mkTickBtn','1');b.style.marginInlineStart='6px';
          b.onclick=act;
          cell.appendChild(b);
        }
      }
    }catch(e){}
  }
  window.mkTaskTicksDecorate=decorate;
  document.addEventListener('click',function(){setTimeout(decorate,300);},true);
  try{new MutationObserver(function(){clearTimeout(window.__mkTickAllT);window.__mkTickAllT=setTimeout(decorate,250);}).observe(document.body,{childList:true,subtree:true});}catch(e){}
  setInterval(decorate,3000);
})();
