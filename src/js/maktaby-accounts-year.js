/* MAKTABY PRO 10 — الحسابات سنة بسنة: فلتر سنة + كشف قفل لكل سنة + منع التعديل على سنة مقفولة. */
(function(){
  if(window.__mkAccountsYear)return;
  window.__mkAccountsYear=true;
  const $=id=>document.getElementById(id);
  const yOf=d=>String(d||'').slice(0,4);
  const cy=()=>String(new Date().getFullYear());
  const escx=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const money=n=>(Number(n)||0).toLocaleString('en-US');
  const closed=y=>((db.closedYears)||[]).some(x=>String(x.year)===String(y));
  const info=y=>((db.closedYears)||[]).find(x=>String(x.year)===String(y))||null;

  function summary(y){
    y=String(y);
    const tx=(db.transactions||[]).filter(x=>!x.voidedAt&&yOf(x.date)===y);
    const inc=tx.filter(x=>x.kind==='وارد');
    const man=tx.filter(x=>x.kind!=='وارد');
    const emp=(db.cloudExpenses||[]).filter(x=>x.approvalStatus==='approved'&&yOf(x.date)===y);
    const income=inc.reduce((s,x)=>s+(+x.amount||0),0);
    const manual=man.reduce((s,x)=>s+(+x.amount||0),0);
    const empT=emp.reduce((s,x)=>s+(+x.amount||0),0);
    const by={};
    const add=(list,k)=>list.forEach(x=>{const c=String(x.category||'بدون بند').trim();by[c]=by[c]||{cat:c,in:0,out:0};by[c][k]+=+x.amount||0;});
    add(inc,'in');add(man,'out');add(emp,'out');
    const months=[];
    for(let m=1;m<=12;m++){
      const k=y+'-'+String(m).padStart(2,'0');
      const i2=(db.transactions||[]).filter(x=>!x.voidedAt&&x.kind==='وارد'&&String(x.date||'').startsWith(k)).reduce((s,x)=>s+(+x.amount||0),0);
      const o2=(db.transactions||[]).filter(x=>!x.voidedAt&&x.kind!=='وارد'&&String(x.date||'').startsWith(k)).reduce((s,x)=>s+(+x.amount||0),0)
        +(db.cloudExpenses||[]).filter(x=>x.approvalStatus==='approved'&&String(x.date||'').startsWith(k)).reduce((s,x)=>s+(+x.amount||0),0);
      months.push({m:k,i:i2,o:o2});
    }
    return {year:y,income,expense:manual+empT,manual,empT,net:income-(manual+empT),count:tx.length+emp.length,by:Object.values(by).sort((a,b)=>(b.in+b.out)-(a.in+a.out)),months};
  }

  function years(){
    const s=new Set([cy()]);
    (db.transactions||[]).forEach(x=>{const y=yOf(x.date);if(y)s.add(y);});
    (db.cloudExpenses||[]).forEach(x=>{const y=yOf(x.date);if(y)s.add(y);});
    ((db.closedYears)||[]).forEach(x=>s.add(String(x.year)));
    return [...s].sort().reverse();
  }

  function html(y){
    const s=summary(y), isC=closed(y), ci=info(y);
    const rows=s.by.map(r=>`<tr><td>${escx(r.cat)}</td><td>${r.in?money(r.in):'—'}</td><td>${r.out?money(r.out):'—'}</td><td>${money(r.in-r.out)}</td></tr>`).join('');
    const mrows=s.months.map(m=>`<tr><td>${escx(m.m)}</td><td>${m.i?money(m.i):'—'}</td><td>${m.o?money(m.o):'—'}</td><td>${money(m.i-m.o)}</td></tr>`).join('');
    return `<section class="panel" id="mkYearPanel" style="margin:14px 0">
      <div class="pagehead" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
        <div style="flex:1"><h3 style="margin:0">كشف حساب سنة ${escx(y)} ${isC?'<span class="pill done" style="margin-inline-start:8px">مقفولة</span>':''}</h3>
        <div class="sub">إجمالي الوارد والمصروف والصافي للسنة كلها، مع تفصيل بالبند وبالشهر.</div></div>
        <div class="actions" style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn light" type="button" id="mkYearCsv">تصدير Excel</button>
          <button class="btn light" type="button" id="mkYearPdf">تصدير PDF</button>
          ${isAdmin()&&!isC?`<button class="btn goldbtn" type="button" id="mkYearClose">اقفل سنة ${escx(y)}</button>`:''}
          ${isAdmin()&&isC?`<button class="btn light" type="button" id="mkYearOpen">إلغاء قفل ${escx(y)}</button>`:''}
        </div>
      </div>
      ${isC?`<div class="notice" style="margin:10px 0"><b>سنة ${escx(y)} مقفولة.</b> تتشاف وتتصدّر بس، ومينفعش يتضاف أو يتعدّل عليها أي قيد.${ci&&ci.closedAt?' اتقفلت في '+escx(String(ci.closedAt).slice(0,10))+'.':''}</div>`:''}
      <div class="stats">
        <div class="card"><div class="statlabel">إجمالي الوارد ${escx(y)}</div><div class="statnum gold">${money(s.income)} ج</div></div>
        <div class="card"><div class="statlabel">إجمالي المصروف ${escx(y)}</div><div class="statnum">${money(s.expense)} ج</div><div class="sub">منصرف: ${money(s.manual)} + مصروفات موظفين معتمدة: ${money(s.empT)}</div></div>
        <div class="card"><div class="statlabel">صافي السنة</div><div class="statnum ${s.net>=0?'gold':''}">${money(s.net)} ج</div></div>
        <div class="card"><div class="statlabel">عدد الحركات</div><div class="statnum">${s.count}</div></div>
      </div>
      <h4 style="margin:16px 0 8px">التفصيل بالبند</h4>
      ${s.by.length?`<table class="table"><thead><tr><th>البند</th><th>وارد</th><th>مصروف</th><th>الصافي</th></tr></thead><tbody>${rows}</tbody></table>`:'<div class="empty">لا توجد حركات في هذه السنة.</div>'}
      <h4 style="margin:16px 0 8px">التفصيل بالشهر</h4>
      <table class="table"><thead><tr><th>الشهر</th><th>وارد</th><th>مصروف</th><th>الصافي</th></tr></thead><tbody>${mrows}</tbody></table>
    </section>`;
  }

  function inject(){
    try{
      if(typeof page==='undefined'||!['officeAccounts','income','accounts'].includes(page))return;
      const app=$('app'); if(!app)return;
      const y=window.mkYear||cy();
      let bar=$('mkYearBar');
      if(!bar){
        bar=document.createElement('div');bar.id='mkYearBar';bar.className='toolbar';
        bar.style.cssText='display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:10px 0';
        const lb=document.createElement('label');lb.textContent='السنة:';
        const sel=document.createElement('select');sel.id='mkYearSel';
        sel.style.cssText='padding:9px 10px;border:1px solid #d8e1eb;border-radius:9px;font:inherit';
        years().forEach(yy=>{const o=document.createElement('option');o.value=yy;o.textContent='سنة '+yy;sel.appendChild(o);});
        sel.value=y;sel.addEventListener('change',()=>{window.mkYear=sel.value;inject();});
        bar.append(lb,sel);
        app.insertBefore(bar,app.firstChild);
      }else{const sel=$('mkYearSel');if(sel)sel.value=y;}
      const old=$('mkYearPanel');if(old)old.remove();
      const w=document.createElement('div');w.innerHTML=html(y);
      bar.insertAdjacentElement('afterend',w.firstElementChild);
      const c=$('mkYearCsv'),p=$('mkYearPdf'),cl=$('mkYearClose'),op=$('mkYearOpen');
      if(c)c.addEventListener('click',()=>csv(y));
      if(p)p.addEventListener('click',()=>pdf(y));
      if(cl)cl.addEventListener('click',()=>closeY(y));
      if(op)op.addEventListener('click',()=>openY(y));
    }catch(e){console.warn('mk year',e);}
  }

  function csv(y){
    const s=summary(y);
    const L=[['سنة',y],['إجمالي الوارد',s.income],['إجمالي المصروف',s.expense],['الصافي',s.net],['البند','وارد','مصروف','الصافي']];
    s.by.forEach(r=>L.push([r.cat,r.in,r.out,r.in-r.out]));
    L.push(['الشهر','وارد','مصروف','الصافي']);
    s.months.forEach(m=>L.push([m.m,m.i,m.o,m.i-m.o]));
    const t='\ufeff'+L.map(r=>r.map(v=>'"'+String(v==null?'':v).replace(/"/g,'""')+'"').join(',')).join('\r\n');
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([t],{type:'text/csv;charset=utf-8'}));
    a.download='maktaby-account-'+y+'.csv';document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(a.href),4000);
  }

  function pdf(y){
    const s=summary(y);const w=window.open('','_blank');
    if(!w){alert('المتصفح منع فتح نافذة الطباعة.');return;}
    const rows=s.by.map(r=>`<tr><td>${escx(r.cat)}</td><td>${money(r.in)}</td><td>${money(r.out)}</td><td>${money(r.in-r.out)}</td></tr>`).join('');
    const mo=s.months.map(m=>`<tr><td>${escx(m.m)}</td><td>${money(m.i)}</td><td>${money(m.o)}</td><td>${money(m.i-m.o)}</td></tr>`).join('');
    w.document.write(`<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>كشف حساب ${escx(y)}</title><style>body{font-family:Tahoma,Arial,sans-serif;padding:22px;color:#14283f}h1{font-size:20px;margin:0 0 4px}h2{font-size:15px;margin:18px 0 6px}table{width:100%;border-collapse:collapse;font-size:12px}th,td{border:1px solid #cfd9e5;padding:7px;text-align:right}th{background:#f2f6fb}.tot{display:flex;gap:10px;margin:12px 0;flex-wrap:wrap}.tot div{border:1px solid #cfd9e5;border-radius:9px;padding:9px 12px;min-width:150px}.tot b{display:block;font-size:15px;margin-top:4px}</style></head><body><h1>كشف حساب سنة ${escx(y)}</h1><div>مكتبي للمحاماة — ${escx(new Date().toLocaleDateString('ar-EG'))}</div><div class="tot"><div>إجمالي الوارد<b>${money(s.income)} ج</b></div><div>إجمالي المصروف<b>${money(s.expense)} ج</b></div><div>الصافي<b>${money(s.net)} ج</b></div></div><h2>التفصيل بالبند</h2><table><thead><tr><th>البند</th><th>وارد</th><th>مصروف</th><th>الصافي</th></tr></thead><tbody>${rows||'<tr><td colspan="4">لا توجد حركات</td></tr>'}</tbody></table><h2>التفصيل بالشهر</h2><table><thead><tr><th>الشهر</th><th>وارد</th><th>مصروف</th><th>الصافي</th></tr></thead><tbody>${mo}</tbody></table></body></html>`);
    w.document.close();setTimeout(()=>{try{w.focus();w.print();}catch(e){}},400);
  }

  function closeY(y){
    if(!isAdmin()||closed(y))return;
    const s=summary(y);
    if(!confirm(`اقفل سنة ${y}؟\n\nإجمالي الوارد: ${money(s.income)} ج\nإجمالي المصروف: ${money(s.expense)} ج\nالصافي: ${money(s.net)} ج\n\nبعد القفل تتشاف وتتصدّر بس، ومينفعش يتضاف أو يتعدّل عليها قيد.`))return;
    db.closedYears=(db.closedYears||[]).filter(x=>String(x.year)!==String(y));
    db.closedYears.push({year:String(y),closedAt:new Date().toISOString(),closedBy:(currentUser&&currentUser.name)||'',summary:{income:s.income,expense:s.expense,net:s.net,count:s.count}});
    if(typeof save==='function')save();
    if(typeof render==='function')render();
    setTimeout(inject,200);
  }
  function openY(y){
    if(!isAdmin())return;
    if(!confirm(`إلغاء قفل سنة ${y} والسماح بالتعديل عليها تاني؟`))return;
    db.closedYears=(db.closedYears||[]).filter(x=>String(x.year)!==String(y));
    if(typeof save==='function')save();
    if(typeof render==='function')render();
    setTimeout(inject,200);
  }

  function sig(){
    const ys=((db.closedYears)||[]).map(x=>String(x.year));
    if(!ys.length)return '';
    const pick=a=>(a||[]).filter(x=>ys.includes(yOf(x.date))).map(x=>JSON.stringify(x)).sort().join('|');
    return pick(db.transactions)+'##'+pick(db.cloudExpenses);
  }
  let base='';
  function guard(){
    base=sig();
    if(typeof save!=='function'||save.__mkYearGuard)return;
    const orig=save;
    const w=function(){
      const now=sig();
      if(base&&now!==base){alert('سنة مقفولة: مينفعش يتضاف أو يتعدّل قيد على سنة اتقفلت. التغيير اترفض.');return;}
      base=now;return orig.apply(this,arguments);
    };
    w.__mkYearGuard=1;
    try{save=w;}catch(e){window.save=w;}
  }

  const br=typeof render==='function'?render:null;
  if(br&&!br.__mkYearWrapped){
    const w=function(){const r=br.apply(this,arguments);try{inject();guard();}catch(e){}return r;};
    w.__mkYearWrapped=1;
    try{render=w;}catch(e){window.render=w;}
  }
  setTimeout(()=>{inject();guard();},2000);
  window.MAKTABY_ACCOUNTS_YEAR={summary,years,closeY,openY,closed};
})();
