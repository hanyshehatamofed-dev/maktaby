/* MAKTABY PRO 10 — admin-only client fees on the office accounts screen.
   Shows agreed / collected / remaining per client from the existing
   clientFeeAgreements + clientFeePayments records, plus a fee field that saves
   through the existing admin-only persistFinancialStateAtomic path.
   No new tables, no schema change, no backfill. Office manager and employees see nothing. */
function __mkCmpAr(x,y){return (__mkArColl||(__mkArColl=new Intl.Collator('ar'))).compare(String(x==null?'':x),String(y==null?'':y));}
var __mkArColl=null;
var __mkTaskIdxCache=null;
function __mkTaskIndex(x){
  var t=(typeof db!=='undefined'&&Array.isArray(db.tasks))?db.tasks:[];
  if(!__mkTaskIdxCache||__mkTaskIdxCache.src!==t||__mkTaskIdxCache.len!==t.length){
    var m=new Map();for(var i=0;i<t.length;i++)m.set(t[i],i);
    __mkTaskIdxCache={src:t,len:t.length,m:m};
  }
  return __mkTaskIdxCache.m.has(x)?__mkTaskIdxCache.m.get(x):-1;
}
(function(){
  'use strict';
  const escA=v=>typeof esc==='function'?esc(String(v==null?'':v)):String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const moneyA=v=>(Number(v)||0).toLocaleString('ar-EG',{minimumFractionDigits:2,maximumFractionDigits:2})+' ج.م';
  const r2A=v=>Math.round((Number(v)||0)*100)/100;
  const agreeAll=()=>{if(!Array.isArray(db.clientFeeAgreements))db.clientFeeAgreements=[];return db.clientFeeAgreements;};
  const payAll=()=>{if(!Array.isArray(db.clientFeePayments))db.clientFeePayments=[];return db.clientFeePayments;};
  const activeAgreements=()=>agreeAll().filter(a=>!a.deletedAt&&!a.voidedAt);
  const paidOf=id=>payAll().filter(p=>String(p.agreementId)===String(id)).reduce((n,p)=>n+Math.max(0,Number(p.amount)||0),0);
  const keyOf=c=>String(c.id!=null&&c.id!==''?c.id:c.name);
  const ownsClient=(a,c)=>{
    if(a.ownerType&&a.ownerId)return a.ownerType==='client'&&String(a.ownerId)===keyOf(c);
    return !a.ownerType&&!a.ownerId&&String(a.client||'').trim()===String(c.name||'').trim();
  };
  function statsFor(c){
    const rows=activeAgreements().filter(a=>ownsClient(a,c));
    let total=0,collected=0,remaining=0;
    for(const a of rows){const t=Math.max(0,Number(a.total)||0),p=paidOf(a.id);total+=t;collected+=p;remaining+=Math.max(0,t-p);}
    return {rows,total:r2A(total),collected:r2A(collected),remaining:r2A(remaining)};
  }
  function totals(){
    let total=0,collected=0,remaining=0,n=0;
    for(const a of activeAgreements()){const t=Math.max(0,Number(a.total)||0),p=paidOf(a.id);total+=t;collected+=p;remaining+=Math.max(0,t-p);n++;}
    return {total:r2A(total),collected:r2A(collected),remaining:r2A(remaining),n};
  }
  const LIMIT=60;
  const search=()=>String(window.mkFeesSearchV11||'').trim().toLocaleLowerCase('ar');
  function rowsToShow(){
    const q=search(),clients=Array.isArray(db.clients)?db.clients:[],out=[];
    for(const c of clients){
      const s=statsFor(c),hasFee=s.rows.length>0||s.total>0||s.collected>0;
      if(!q&&!hasFee)continue;
      if(q&&!String(c.name||'').toLocaleLowerCase('ar').includes(q))continue;
      out.push({c,s});
      if(out.length>=LIMIT)break;
    }
    return out;
  }
  function html(){
    const t=totals(),rows=rowsToShow(),q=search();
    return '<section class="panel" id="mkFeesAdminPanelV11" style="margin-top:16px">'
      +'<div class="pagehead"><div><h3>أتعاب الموكلين والمتبقي</h3><div class="sub">خانة الأتعاب لكل موكل، والمتفق عليه والمحصل والمتبقي محسوبة من الاتفاقات والتحصيلات المسجلة. للمدير فقط.</div></div></div>'
      +'<div class="stats"><div class="card"><div class="statlabel">إجمالي الأتعاب المتفق عليها</div><div class="statnum gold">'+moneyA(t.total)+'</div></div>'
      +'<div class="card"><div class="statlabel">إجمالي المحصل</div><div class="statnum">'+moneyA(t.collected)+'</div></div>'
      +'<div class="card"><div class="statlabel">إجمالي المتبقي</div><div class="statnum">'+moneyA(t.remaining)+'</div></div>'
      +'<div class="card"><div class="statlabel">عدد الاتفاقات</div><div class="statnum">'+t.n+'</div></div></div>'
      +'<div class="toolbar"><input class="search" type="search" id="mkFeesSearchV11" placeholder="ابحث باسم الموكل لإدخال أتعابه..." value="'+escA(window.mkFeesSearchV11||'')+'"><span class="sub">'+(q?rows.length+' نتيجة':'الموكلون المسجل لهم أتعاب')+'</span></div>'
      +(rows.length?'<div style="overflow:auto">'+table(['الموكل','المتفق عليه','المحصل','المتبقي','خانة الأتعاب','الإجراء'],rows.map(function(r){
          const c=r.c,s=r.s,multi=s.rows.length>1;
          const val=multi?'':(s.rows.length===1?(Number(s.rows[0].total)||0):'');
          const note=multi?'<div class="sub">'+s.rows.length+' اتفاق — تُعدل من ملف الموكل</div>':'';
          return '<tr><td><b>'+escA(c.name||'—')+'</b>'+note+'</td><td>'+moneyA(s.total)+'</td><td>'+moneyA(s.collected)+'</td><td><b>'+moneyA(s.remaining)+'</b></td>'
            +'<td>'+(multi?'—':'<input type="number" min="0" step="0.01" inputmode="decimal" style="max-width:150px" data-fee-input="'+escA(keyOf(c))+'" value="'+(val===''?'':escA(val))+'">')+'</td>'
            +'<td>'+(multi?'—':'<button class="btn goldbtn" type="button" data-fee-save="'+escA(keyOf(c))+'">حفظ الأتعاب</button>')+'</td></tr>';
        }).join(''))+'</div>':'<div class="empty">'+(q?'لا يوجد موكل مطابق للبحث.':'لا توجد أتعاب مسجلة بعد. ابحث باسم الموكل لإدخال أتعابه.')+'</div>')
      +'<div class="notice" style="margin-top:12px">المتبقي = قيمة الأتعاب ناقص إجمالي التحصيل المسجل. الحفظ يمر عبر نفس مسار حفظ الحسابات المخصص للمدير، ولا يغيّر أي صلاحية ولا يضيف جداول جديدة.</div></section>';
  }
  async function saveFee(key){
    if(typeof isAdmin!=='function'||!isAdmin())return alert('خانة الأتعاب متاحة للمدير فقط.');
    const c=(Array.isArray(db.clients)?db.clients:[]).find(x=>keyOf(x)===String(key));
    if(!c)return alert('تعذر تحديد الموكل. حدّث الصفحة وحاول مرة أخرى.');
    const box=document.getElementById('mkFeesAdminPanelV11');
    const input=box?box.querySelector('[data-fee-input="'+(window.CSS&&CSS.escape?CSS.escape(String(key)):String(key).replace(/"/g,''))+'"]'):null;
    const raw=input?input.value:'';
    if(String(raw).trim()==='')return alert('أدخل قيمة الأتعاب أولًا.');
    const total=r2A(raw);
    if(!Number.isFinite(total)||total<0)return alert('أدخل قيمة أتعاب صحيحة.');
    const rows=activeAgreements().filter(a=>ownsClient(a,c));
    if(rows.length>1)return alert('لهذا الموكل أكثر من اتفاق أتعاب. عدّل كل اتفاق من ملف الموكل حتى لا تتغير القيم بالخطأ.');
    let undo=null;
    if(rows.length===1){const a=rows[0],prev=a.total;a.total=total;undo=function(){a.total=prev;};}
    else{const rec={id:'fee11-'+(globalThis.crypto&&crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)),ownerType:'client',ownerId:keyOf(c),client:String(c.name||'').trim(),description:'أتعاب الموكل',caseNumber:'',total:total,dueDate:'',notes:'',createdAt:new Date().toISOString(),createdBy:(typeof currentUser!=='undefined'&&currentUser&&currentUser.name)||''};
      agreeAll().push(rec);undo=function(){const i=agreeAll().findIndex(x=>x.id===rec.id);if(i>=0)agreeAll().splice(i,1);};}
    if(input)input.disabled=true;
    try{await persistFinancialStateAtomic(db,'تعذر حفظ الأتعاب');}
    catch(e){if(undo){try{undo();}catch(_){}}if(input)input.disabled=false;return alert((e&&e.message)||'تعذر حفظ الأتعاب.');}
    if(input)input.disabled=false;
    if(typeof setCloudStatus==='function')setCloudStatus('تم حفظ أتعاب الموكل ومزامنتها');
    mount();
  }
  function mount(){
    if(typeof page==='undefined'||page!=='officeAccounts')return;
    if(typeof isAdmin!=='function'||!isAdmin())return;
    const app=document.getElementById('app');if(!app)return;
    const old=app.querySelector('#mkFeesAdminPanelV11');if(old)old.remove();
    app.insertAdjacentHTML('beforeend',html());
    const box=app.querySelector('#mkFeesAdminPanelV11');if(!box)return;
    const inp=box.querySelector('#mkFeesSearchV11');
    if(inp)inp.addEventListener('input',function(){
      window.mkFeesSearchV11=inp.value;const pos=inp.selectionStart;
      mount();
      const n=document.querySelector('#mkFeesSearchV11');
      if(n){n.focus();try{n.setSelectionRange(pos,pos);}catch(_){}}
    });
    box.querySelectorAll('[data-fee-save]').forEach(b=>b.addEventListener('click',()=>{saveFee(b.dataset.feeSave);}));
  }
  if(typeof render==='function'){
    const prevRender=render;
    render=function(){prevRender();try{mount();}catch(e){console.warn('mk fees admin panel',e);}};
  }
})();
