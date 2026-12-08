/* MAKTABY compute worker: isolated, pure calculations only. All DOM, auth, and writes stay on Main Thread. */
(function(){
 const pending=new Map();let worker=null,seq=0,disabled=false;
 function normalizeArabicSearch(value){return String(value??'').trim().toLocaleLowerCase('ar');}
 function fallbackFeeLedger(agreements,payments,query,today){
   const paidById=new Map();for(const p of payments){const k=p.agreementId;paidById.set(k,(paidById.get(k)||0)+(Number(p.amount)||0));}
   const amountPaid=id=>paidById.get(id)||0;
   const matched=[];agreements.forEach((a,i)=>{if(!query||[a.client,a.description,a.caseNumber].some(v=>String(v||'').toLocaleLowerCase('ar').includes(query)))matched.push(i);});
   const total=agreements.reduce((n,a)=>n+(Number(a.total)||0),0),paid=agreements.reduce((n,a)=>n+amountPaid(a.id),0);
   const due=agreements.reduce((n,a)=>n+(a.dueDate&&a.dueDate<today&&(Number(a.total)||0)-amountPaid(a.id)>0?1:0),0);
   return {matched,total,paid,remain:total-paid,due,paidEntries:Array.from(paidById.entries())};
 }
 function stopWorker(reason){if(worker){try{worker.terminate();}catch(_){}worker=null;}for(const [id,p] of pending){clearTimeout(p.timer);p.reject(new Error(reason||'Worker unavailable'));}pending.clear();disabled=true;}
 function getWorker(){if(disabled||typeof Worker==='undefined')return null;if(worker)return worker;try{worker=new Worker(new URL('js/maktaby-compute-worker.js',location.href),{name:'maktaby-compute'});worker.onmessage=e=>{const m=e.data||{},p=pending.get(m.id);if(!p)return;pending.delete(m.id);clearTimeout(p.timer);m.error?p.reject(new Error(m.error)):p.resolve(m.result);};worker.onerror=()=>stopWorker('تعذر تشغيل عامل المعالجة');return worker;}catch(e){disabled=true;return null;}}
 function run(op,payload,fallback){const w=getWorker();if(!w)return Promise.resolve().then(fallback);const id=++seq;return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{pending.delete(id);try{w.terminate();}catch(_){}worker=null;disabled=true;resolve(fallback());},2500);pending.set(id,{resolve,reject,timer});try{w.postMessage({id,op,payload});}catch(e){clearTimeout(timer);pending.delete(id);resolve(fallback());}}).catch(()=>fallback());}
 window.MAKTABY_COMPUTE={
   search:(values,query)=>run('search',{values,query:normalizeArabicSearch(query)},()=>{const q=normalizeArabicSearch(query);return values.map((v,i)=>({v,i})).filter(x=>!q||String(x.v??'').toLocaleLowerCase('ar').includes(q)).map(x=>x.i);}),
   feeLedger:(agreements,payments,query,today)=>run('feeLedger',{agreements:agreements.map(a=>({id:a.id,client:a.client,description:a.description,caseNumber:a.caseNumber,total:a.total,dueDate:a.dueDate})),payments:payments.map(p=>({agreementId:p.agreementId,amount:p.amount})),query:normalizeArabicSearch(query),today},()=>fallbackFeeLedger(agreements,payments,normalizeArabicSearch(query),today))
 };
})();

const PRELOADED_OFFICE_DATA={};
const STORAGE_KEY='hanyLawDemoPreloaded20261030';
function normalizeOfficeData(d){return {clients:(d.clients||[]).map(x=>({...x,name:x.name,fees:(typeof currentUser!=='undefined'&&currentUser&&currentUser.role==='employee')?'':(x.fees||'')})),cases:(d.cases||[]).map((x,i)=>({...x,caseId:x.caseId||x.id||('case-legacy-'+i+'-'+String(x.number||'').replace(/\W/g,'').slice(-12)),date:x.date||'',client:x.client||'',number:x.number||'',court:x.court||'',action:x.action||'',result:x.result||x.decision||'',opponent:x.opponent||'',adjournment:x.adjournment||'',previousSession:x.previousSession||'',history:Array.isArray(x.history)?x.history:[]})),announcements:(d.announcements||[]).map(x=>({client:x.client||'',number:x.number||'',court:x.court||'',bailiff:x.bailiff||'',session:x.session||'',kind:x.kind||'',delivered:!!x.delivered,deliveryDate:x.deliveryDate||x.deliveredDate||'',receivedDate:x.receivedDate||'',status:x.status||(x.delivered?'تم الاستلام':'قيد الإعلان'),archived:!!x.archived,cost:x.cost||'',notes:x.notes||''})),transactions:(d.transactions||[]).map(x=>({date:x.date||'',client:x.client||'',kind:x.kind||'',title:x.title||'',amount:x.amount||0,notes:x.notes||''})),tasks:[],payroll:d.payroll||[],attendance:d.attendance||[],fixedCommitments:d.fixedCommitments||[],otherExpenses:d.otherExpenses||[],settings:d.settings||{},meta:d.meta||{}}}
let __maktabyTaskArchiveMigrationPending=false;
let db=JSON.parse(localStorage.getItem(STORAGE_KEY)||'null');if(!db){db=normalizeOfficeData(PRELOADED_OFFICE_DATA);localStorage.setItem(STORAGE_KEY,JSON.stringify(db));}db.cases=(db.cases||[]).map((c,i)=>({...c,caseId:c.caseId||c.id||('case-local-'+i+'-'+String(c.number||'').replace(/\W/g,'').slice(-12)),result:c.result||c.decision||'',history:Array.isArray(c.history)?c.history:[]}));db.transactions=db.transactions||[];db.taskArchive=db.taskArchive||[];db.tasks=db.tasks||[];db.tasks.forEach(ensureTaskIdentityV10);db.employees=db.employees||[];db.announcementArchive=db.announcementArchive||[];db.caseArchive=db.caseArchive||[];db.clientArchive=db.clientArchive||[];db.poaArchive=db.poaArchive||[];db.enumerations=ensureEnumerationIds(db.enumerations||[]);db.fixedCommitments=db.fixedCommitments||[];
// V9.4.7: preserve all commitment rows, including inactive deletion tombstones.
// Assign stable IDs to legacy rows without collapsing legitimate identical commitments.
function ensureFixedCommitmentIds(rows){
 const counts=new Map();
 return (Array.isArray(rows)?rows:[]).map((row,index)=>{
  const title=String(row?.title??row?.item??'التزام غير مسمى').trim().replace(/\s+/g,' ').toLocaleLowerCase('ar');
  const amount=Number(row?.amount??row?.monthlyAmount)||0;
  const due=Number(row?.dueDay)||1;
  const key=JSON.stringify([title,amount,due]);
  const occurrence=counts.get(key)||0;counts.set(key,occurrence+1);
  return {...row,id:row?.id||('legacy-fixed-'+btoa(unescape(encodeURIComponent(key))).replace(/[^a-zA-Z0-9]/g,'').slice(0,24)+'-'+occurrence)};
 });
}
db.fixedCommitments=ensureFixedCommitmentIds(db.fixedCommitments);
db.walletTransactions=db.walletTransactions||[];db.clientDocuments=db.clientDocuments||[];db.cases.forEach(c=>{c.history=c.history||[];c.archived=!!c.archived});
// Public-bundle privacy hardening: no personal seed rows are embedded or auto-imported.
// Existing LocalStorage and Supabase records are left untouched.
// Normalize status without ever mistaking the Excel delivery-to-bailiff date for receipt date.
db.announcements.forEach(a=>{a.deliveryDate=a.deliveryDate||'';a.receivedDate=a.receivedDate||'';a.status=a.status||(a.receivedDate?'تم الاستلام':'قيد الإعلان');a.delivered=!!a.receivedDate||a.status==='تم الاستلام';});
localStorage.setItem(STORAGE_KEY,JSON.stringify(db));let cloudStateVersions={office_shared_state:null,employee_shared_state:null,office_financial_state:null};let page='dashboard',formType='',currentUser=null,editingCaseIndex=null,editingEnumerationIndex=null,editingTaskIndex=null,editingAnnouncementIndex=null;const isAdmin=()=>currentUser?.role==='admin';window.MAKTABY_RECOVERY_ADMIN_CHECK=isAdmin;const isOfficeManager=()=>currentUser?.role==='office_manager';const isEmployee=()=>currentUser?.role==='employee';const isLimitedStaff=()=>['mickysamer4@gmail.com','mariamharby712@gmail.com','manal.makrum@gmail.com'].includes(String(currentUser?.email||'').toLowerCase());const canRequestSessions=()=>isLimitedStaff()||isEmployee();const canManageOffice=()=>isAdmin()||isOfficeManager();const canReview=()=>canManageOffice();const canViewEnumerations=()=>canManageOffice()||isLimitedStaff();db.approvalRequests=db.approvalRequests||[];
// Restore-on-failure: keep the last cloud-confirmed snapshot so a rejected save reverts the screen.
let mkLastGoodSnapshot=null;
function mkMarkGoodSnapshot(){try{mkLastGoodSnapshot=JSON.stringify(db);}catch(_){mkLastGoodSnapshot=null;}}
async function save(){localStorage.setItem(STORAGE_KEY,JSON.stringify(db));render();if(!currentUser||!canManageOffice())return;try{await saveCloudState({persistLocal:false});mkMarkGoodSnapshot();setCloudStatus('تم الحفظ والمزامنة');}catch(e){const mkMsg=String(e&&e.message||e);
 if(mkMsg.indexOf('تعارض في تحديث البيانات')===0){
  // Another device saved newer data: the server rejected this change. Revert the screen
  // to the last cloud-confirmed snapshot, then try a guarded background refresh.
  if(mkLastGoodSnapshot){try{db=JSON.parse(mkLastGoodSnapshot);localStorage.setItem(STORAGE_KEY,mkLastGoodSnapshot);}catch(_){}}
  setCloudStatus('تمت استعادة أحدث نسخة محفوظة بعد تعارض الأجهزة');
  render();
  alert(mkMsg+' أعدنا شاشتك لآخر نسخة محفوظة؛ أعد تنفيذ تعديلك.');
  try{await loadCloudState();}catch(_){}
 }else if(mkMsg.indexOf('فشل الحفظ الذري في قاعدة البيانات')===0){
  // The server was reached and rejected the write: revert the on-screen value to the last synced state.
  if(mkLastGoodSnapshot){try{db=JSON.parse(mkLastGoodSnapshot);localStorage.setItem(STORAGE_KEY,mkLastGoodSnapshot);}catch(_){}}
  setCloudStatus('رفض الخادم الحفظ؛ تمت استعادة القيمة السابقة');
  render();
  alert('رفض الخادم حفظ هذا التعديل، فأعدنا القيمة على الشاشة كما كانت قبله. السبب: '+mkMsg);
 }else{setCloudStatus('تعذر المزامنة: '+mkMsg);console.error(e);alert('تم الحفظ محليًا، لكن تعذرت المزامنة مع الإنترنت: '+mkMsg);}}}
function setCloudStatus(t){let el=document.getElementById('cloudStatus');if(el)el.textContent=t;}
/* ---- Speed layer (v14): cheap freshness probe + financial change tracking ----
   Polling used to download the whole office state on every cycle. These helpers
   read only revision tokens and row counts, and remember them after every
   accepted load/save, so a poll costs a few KB instead of the full state. */
let __mkSyncMarkers=null,__mkMarkerSkips=0;
const __mkMarkerSignature=(m)=>m?[m.office||'',m.employee||'',m.financial||'',m.expenses??'',m.documents??'',m.approvals??''].join('|'):null;
function __mkRememberMarkers(m){if(m)__mkSyncMarkers=m;}
function __mkTouchMarkers(partial){if(!__mkSyncMarkers||!partial)return;for(const k in partial){const v=partial[k];if(v!==undefined&&v!==null)__mkSyncMarkers[k]=v;}}
async function mkFetchSyncMarkers(){
 if(!currentUser)return null;
 const staffOnly=currentUser.role==='employee';
 try{
  const requests=[];
  if(!staffOnly)requests.push(sb.from('office_shared_state').select('updated_at').eq('id','main').maybeSingle());
  requests.push(sb.from('employee_shared_state').select('updated_at').eq('id','main').maybeSingle());
  let expensesQuery=sb.from('expenses').select('id',{count:'exact',head:true});
  if(staffOnly)expensesQuery=expensesQuery.eq('employee_id',currentUser.id);
  requests.push(expensesQuery);
  requests.push(sb.from('client_documents').select('id',{count:'exact',head:true}));
  if(!staffOnly)requests.push(sb.from('approval_requests').select('id',{count:'exact',head:true}));
  if(isAdmin())requests.push(sb.from('office_financial_state').select('updated_at').eq('id','main').maybeSingle());
  const results=await Promise.all(requests);
  if(results.some(r=>r&&r.error))return null;
  const at=i=>{const r=results[i];return r&&r.data?String(r.data.updated_at||''):'';};
  const count=i=>{const r=results[i];return r?r.count:null;};
  if(staffOnly)return {office:'',employee:at(0),financial:'',expenses:count(1),documents:count(2),approvals:null};
  return {office:at(0),employee:at(1),financial:isAdmin()?at(5):'',expenses:count(2),documents:count(3),approvals:count(4)};
 }catch(_){return null;}
}
async function mkStateIsStale(){
 const fresh=await mkFetchSyncMarkers();
 if(!fresh)return true;
 if(!__mkSyncMarkers){__mkRememberMarkers(fresh);return false;}
 if(__mkMarkerSignature(fresh)!==__mkMarkerSignature(__mkSyncMarkers)){__mkMarkerSkips=0;return true;}
 __mkMarkerSkips++;
 if(__mkMarkerSkips>=20){__mkMarkerSkips=0;return true;}
 return false;
}
/* ---- Financial change tracking: the ledger is re-read and re-uploaded only
   when its own rows changed, so an ordinary save no longer pays for it. ---- */
const __mkFinancialKeys=['transactions','companyCustodies','companyCustodyTransactions','companyCustodyArchive','clientFeeAgreements','clientFeePayments','manualFeeExpenses','payrollSettings','payrollEntries','fixedCommitments'];
let __mkFinancialFingerprint=null;
function __mkFinancialSnapshot(){try{return JSON.stringify(__mkFinancialKeys.map(k=>db[k]||null));}catch(_){return null;}}
function __mkRememberFinancialFingerprint(){__mkFinancialFingerprint=__mkFinancialSnapshot();}
function __mkFinancialIsDirty(){const now=__mkFinancialSnapshot();return !__mkFinancialFingerprint||now!==__mkFinancialFingerprint;}
function sharedPayload(){return {clients:db.clients||[],cases:db.cases||[],announcements:db.announcements||[],tasks:db.tasks||[],taskArchive:db.taskArchive||[],achievements:db.achievements||[],announcementArchive:db.announcementArchive||[],caseArchive:db.caseArchive||[],clientArchive:db.clientArchive||[],poaArchive:db.poaArchive||[],enumerations:db.enumerations||[],meta:db.meta||{},powerOfAttorneys:db.powerOfAttorneys||[],appealRules:db.appealRules||[],appealCalculations:db.appealCalculations||[],legalHolidays:db.legalHolidays||[]};}
function employeePayload(){return {clients:(db.clients||[]).map(c=>({name:c.name,phone:c.phone||'',phone2:c.phone2||'',powerOfAttorneyNo:c.powerOfAttorneyNo||'',subject:c.subject||'',fees:'',notes:c.notes||''})),cases:(db.cases||[]).filter(c=>!c.archived).map(c=>({...c,caseId:c.caseId||c.id,result:c.result||c.decision||'',history:Array.isArray(c.history)?c.history:[]})),announcements:(db.announcements||[]).filter(a=>!a.archived).map(a=>({client:a.client,number:a.number,court:a.court,bailiff:a.bailiff,deliveryDate:a.deliveryDate,receivedDate:'',status:a.status||'قيد الإعلان',kind:a.kind,session:a.session})),tasks:db.tasks||[],taskArchive:db.taskArchive||[],achievements:db.achievements||[],enumerations:db.enumerations||[],meta:db.meta||{},powerOfAttorneys:db.powerOfAttorneys||[],appealRules:db.appealRules||[],appealCalculations:db.appealCalculations||[],legalHolidays:db.legalHolidays||[]};}
// V9.5.0: Preserve financial rows and honor local updates/tombstones across cloud merges.
function financialRowFingerprint(row){
 if(row&&row.id!==undefined&&row.id!==null&&String(row.id)!=='')return 'id:'+String(row.id);
 const keys=Object.keys(row||{}).sort();
 return 'row:'+JSON.stringify(keys.map(k=>[k,row[k]]));
}
function mergeFinancialRows(localRows,cloudRows){
 // Cloud-only rows are retained; local rows are authoritative for matching IDs.
 // This is essential for tombstones (active=false), edits, and documents attached
 // to an existing custody transaction. Rows without IDs are merged as a multiset.
 const cloud=Array.isArray(cloudRows)?cloudRows:[];
 const local=Array.isArray(localRows)?localRows:[];
 const keyed=new Map(), order=[];
 const noIdCloud=[], noIdLocal=[];
 const hasId=row=>row&&row.id!==undefined&&row.id!==null&&String(row.id)!=='';
 for(const row of cloud){
   if(hasId(row)){const k=String(row.id);if(!keyed.has(k))order.push(k);keyed.set(k,row);}
   else noIdCloud.push(row);
 }
 for(const row of local){
   if(hasId(row)){const k=String(row.id);if(!keyed.has(k))order.push(k);keyed.set(k,row);}
   else noIdLocal.push(row);
 }
 const out=order.map(k=>keyed.get(k));
 const counts=new Map();
 for(const row of noIdCloud){const k=financialRowFingerprint(row);counts.set(k,(counts.get(k)||0)+1);out.push(row);}
 const appended=new Map();
 for(const row of noIdLocal){
   const k=financialRowFingerprint(row),n=appended.get(k)||0;
   if(n>=(counts.get(k)||0)){out.push(row);appended.set(k,n+1);}
   else appended.set(k,n+1);
 }
 return out;
}
function normalizeCloudCommitmentIds(rows){return ensureFixedCommitmentIds(rows);}
function mergeFixedCommitmentRows(localRows,cloudRows){
 const map=new Map();
 normalizeCloudCommitmentIds(cloudRows).forEach(row=>{
   map.set(String(row.id),{...row,active:row?.active!==false});
 });
 // Local state wins for the same persistent ID. An inactive row is a tombstone.
 ensureFixedCommitmentIds(localRows).forEach(row=>{
   const key=String(row.id),prior=map.get(key);
   map.set(key,{...(prior||{}),...row,active:row?.active!==false});
 });
 return Array.from(map.values());
}
function mergeFinancialState(localState,cloudState){
 const l=localState||{}, c=cloudState||{};
 const result={};
 for(const key of ['transactions','companyCustodies','companyCustodyTransactions','companyCustodyArchive','clientFeeAgreements','clientFeePayments','manualFeeExpenses','payrollSettings','payrollEntries']){
   result[key]=mergeFinancialRows(l[key],c[key]);
 }
 result.fixedCommitments=mergeFixedCommitmentRows(l.fixedCommitments,c.fixedCommitments);
 return result;
}
// V9.4.9: Some earlier releases stored financial arrays inside office_shared_state.data.
// The dedicated office_financial_state record is authoritative when IDs collide, while
// unique legacy rows are recovered non-destructively and then persisted on the next save.
function mergeFinancialSources(legacySharedData,dedicatedFinancialData){
 const legacy=legacySharedData||{}, dedicated=dedicatedFinancialData||{}, result={};
 for(const key of ['transactions','companyCustodies','companyCustodyTransactions','companyCustodyArchive','clientFeeAgreements','clientFeePayments','manualFeeExpenses','payrollSettings','payrollEntries']){
   result[key]=mergeFinancialRows(dedicated[key],legacy[key]);
 }
 // Dedicated tombstones/status win for matching IDs; unique legacy commitments are retained.
 result.fixedCommitments=mergeFixedCommitmentRows(dedicated.fixedCommitments,legacy.fixedCommitments);
 return result;
}
// Atomic state persistence: the database function validates all expected revisions under one transaction.
function stateConflictError(){return new Error('تعارض في تحديث البيانات: جهاز آخر حفظ تغييرات أحدث. لم نستبدل بياناته. أعد تحميل البيانات ثم أعد تنفيذ تعديلك.');}
function __mkTrimState(v){
 if(Array.isArray(v))return v.map(__mkTrimState);
 if(v&&typeof v==='object'){const o={};for(const k in v){const x=__mkTrimState(v[k]);if(x===''||x==null||(Array.isArray(x)&&x.length===0))continue;o[k]=x;}return o;}
 return v;
}
function __mkPayloadStamp(o){const t=JSON.stringify(o);let h=0;for(let i=0;i<t.length;i+=97){h=(h*31+t.charCodeAt(i))|0;}return t.length+':'+h;}
let __mkLastEmployeeStamp=null;
let __mkServerSnapshot=null;
function __mkSnapshotOf(p){const o={};for(const k in p){if(p[k]===undefined||p[k]===null)continue;o[k]=JSON.stringify(p[k]);}return o;}
function __mkRememberServerState(sec,sharedVal,employeeVal){
 __mkServerSnapshot=__mkServerSnapshot||{};
 if(sharedVal!==undefined){__mkServerSnapshot.shared=__mkServerSnapshot.shared||{};__mkServerSnapshot.shared[sec]=JSON.stringify(sharedVal);}
 if(employeeVal!==undefined){__mkServerSnapshot.employee=__mkServerSnapshot.employee||{};__mkServerSnapshot.employee[sec]=JSON.stringify(employeeVal);}
}
function __mkChangedSections(prev,payload){const out=[];for(const k in payload){const t=__mkTrimState(payload[k]);if(t===undefined||t===null)continue;const j=JSON.stringify(t);if(!prev){out.push([k,t]);continue;}if(prev[k]===undefined&&(j==='[]'||j==='{}'))continue;if(prev[k]!==j)out.push([k,t]);}return out;}
async function __mkSaveDelta(shared,employee){
 const prev=__mkServerSnapshot||{};
 const sh=shared?__mkChangedSections(prev.shared,shared):[];
 const em=employee?__mkChangedSections(prev.employee,employee):[];
 if(!sh.length&&!em.length){window.__mkSelfSaveAt=Date.now();__mkTouchMarkers({office:cloudStateVersions.office_shared_state,employee:cloudStateVersions.employee_shared_state,financial:cloudStateVersions.office_financial_state});return {};}
 const secs=[...new Set([...sh.map(x=>x[0]),...em.map(x=>x[0])])];
 if(secs.length>6)return null;
 let v={};
 for(const sec of secs){
  const a=sh.find(x=>x[0]===sec), b=em.find(x=>x[0]===sec);
  const r=await sb.rpc('maktaby_save_state_delta',{p_section:sec,p_shared_section:a?a[1]:null,p_employee_section:b?b[1]:null,p_financial_section:null,p_expected_shared_updated_at:a?cloudStateVersions.office_shared_state:null,p_expected_employee_updated_at:b?cloudStateVersions.employee_shared_state:null,p_expected_financial_updated_at:null});
  if(r.error)throw r.error;
  v=Object.assign(v,r.data||{});
  if(a&&v.office_shared_state_updated_at)cloudStateVersions.office_shared_state=v.office_shared_state_updated_at;
  if(b&&v.employee_shared_state_updated_at)cloudStateVersions.employee_shared_state=v.employee_shared_state_updated_at;
  __mkRememberServerState(sec,a?a[1]:undefined,b?b[1]:undefined);
 }
 window.__mkSelfSaveAt=Date.now();__mkTouchMarkers({office:cloudStateVersions.office_shared_state,employee:cloudStateVersions.employee_shared_state,financial:cloudStateVersions.office_financial_state});
 return v;
}
async function callAtomicStateSave({shared=null,employee=null,financial=null}={}){
 if(financial!==null&&!isAdmin())throw new Error('حفظ السجل المالي متاح للمدير فقط.');
 if(financial===null&&shared!==null&&employee!==null){
  try{const dv=await __mkSaveDelta(shared,employee);if(dv)return dv;}
  catch(e){const dm=String((e&&(e.message||e.details))||e||'');if(/MAKTABY_CONFLICT|40001|revision conflict/i.test(dm))throw stateConflictError();}
 }
 if(shared!==null)shared=__mkTrimState(shared);
 if(employee!==null){employee=__mkTrimState(employee);const st=__mkPayloadStamp(employee);if(st===__mkLastEmployeeStamp)employee=null;else __mkLastEmployeeStamp=st;}
 const result=await sb.rpc('maktaby_save_state_atomic',{
   p_shared_data:shared,
   p_employee_data:employee,
   p_financial_data:financial,
   p_expected_shared_updated_at:cloudStateVersions.office_shared_state,
   p_expected_employee_updated_at:cloudStateVersions.employee_shared_state,
   p_expected_financial_updated_at:cloudStateVersions.office_financial_state
 });
 if(result.error){
   const msg=String(result.error.message||result.error.details||'');
   if(/MAKTABY_CONFLICT|40001|revision conflict/i.test(msg))throw stateConflictError();
   throw new Error('فشل الحفظ الذري في قاعدة البيانات: '+msg);
 }
 const v=result.data||{};
 if(shared!==null&&Object.prototype.hasOwnProperty.call(v,'office_shared_state_updated_at'))cloudStateVersions.office_shared_state=v.office_shared_state_updated_at;
 if(employee!==null&&Object.prototype.hasOwnProperty.call(v,'employee_shared_state_updated_at'))cloudStateVersions.employee_shared_state=v.employee_shared_state_updated_at;
 if(financial!==null&&Object.prototype.hasOwnProperty.call(v,'office_financial_state_updated_at'))cloudStateVersions.office_financial_state=v.office_financial_state_updated_at;
 if(shared!==null){__mkServerSnapshot=__mkServerSnapshot||{};__mkServerSnapshot.shared=__mkSnapshotOf(shared);}
 if(employee!==null){__mkServerSnapshot=__mkServerSnapshot||{};__mkServerSnapshot.employee=__mkSnapshotOf(employee);}
 window.__mkSelfSaveAt=Date.now();__mkTouchMarkers({office:cloudStateVersions.office_shared_state,employee:cloudStateVersions.employee_shared_state,financial:cloudStateVersions.office_financial_state});
 return v;
}
async function persistFinancialStateAtomic(localState,errorPrefix='تعذر حفظ الحسابات'){
 if(!isAdmin())throw new Error('حفظ السجل المالي متاح للمدير فقط.');
 const current=await sb.from('office_financial_state').select('data,updated_at').eq('id','main').maybeSingle();
 if(current.error)throw new Error(errorPrefix+': تعذرت قراءة النسخة الحالية: '+current.error.message);
 const actual=current.data?.updated_at??null, expected=cloudStateVersions.office_financial_state;
 if(actual!==expected)throw stateConflictError();
 const cloud=current.data?.data||{};
 const merged=mergeFinancialState(localState||db,cloud);
 const payload={...cloud,...merged};
 await callAtomicStateSave({financial:payload});
 Object.assign(db,merged);
 localStorage.setItem(STORAGE_KEY,JSON.stringify(db));
 __mkRememberFinancialFingerprint();
 return merged;
}
async function saveCloudState({persistLocal=true}={}){
 if(!canManageOffice())throw new Error('ليس لديك صلاحية تعديل بيانات المكتب');
 // Only the admin may read/merge/write the financial state. Office managers
 // save shared + employee state without sending a financial payload to the RPC.
 let merged=null, financialPayload=null;
 // Speed: the ledger is read, merged and re-uploaded only when its own rows changed.
 if(isAdmin()&&__mkFinancialIsDirty()){
   const current=await sb.from('office_financial_state').select('data,updated_at').eq('id','main').maybeSingle();
   if(current.error)throw new Error('تعذر قراءة الحسابات السحابية قبل الحفظ؛ أوقفنا الحفظ لحماية البيانات: '+current.error.message);
   if((current.data?.updated_at??null)!==cloudStateVersions.office_financial_state)throw stateConflictError();
   const cloudFinancial=current.data?.data||{};
   merged=mergeFinancialState(db,cloudFinancial);
   financialPayload={...cloudFinancial,...merged};
 }
 await callAtomicStateSave({shared:sharedPayload(),employee:employeePayload(),financial:financialPayload});
 if(merged)Object.assign(db,merged);
 __mkRememberFinancialFingerprint();
 // save() already persisted the exact local snapshot before the network request.
 // Avoid a second synchronous full-database stringify/write on the common save path.
 if(persistLocal)localStorage.setItem(STORAGE_KEY,JSON.stringify(db));
}
let __mkOpSaveRunning=null,__mkOpSaveAgain=false,__mkOpRetryTimer=null,__mkOpRetryCount=0;
function saveOperationalStateQueued(){
 if(__mkOpSaveRunning){__mkOpSaveAgain=true;return __mkOpSaveRunning;}
 __mkOpSaveRunning=(async()=>{try{do{__mkOpSaveAgain=false;await saveOperationalStateV10();}while(__mkOpSaveAgain);}finally{__mkOpSaveRunning=null;}})();
 return __mkOpSaveRunning;
}
function scheduleOperationalRetry(){
 if(__mkOpRetryTimer||__mkOpRetryCount>=5)return;
 const wait=Math.min(30000,4000*Math.pow(2,__mkOpRetryCount));__mkOpRetryCount++;
 __mkOpRetryTimer=setTimeout(()=>{__mkOpRetryTimer=null;saveOperationalStateQueued().then(()=>{__mkOpRetryCount=0;setCloudStatus('تم حفظ البيانات التشغيلية ومزامنتها');}).catch(()=>scheduleOperationalRetry());},wait);
}
async function saveOperationalStateV10(){
 if(!canManageOffice())throw new Error('مزامنة المهام والجلسات متاحة للإدارة فقط.');
 // Tasks and case/session changes do not need to read or rewrite the financial ledger.
 // Keep the same atomic RPC and revision guards, but send only operational state.
 localStorage.setItem(STORAGE_KEY,JSON.stringify(db));
 await callAtomicStateSave({shared:sharedPayload(),employee:employeePayload()});
 mkMarkGoodSnapshot();
}
function mapCloudExpense(x){return {date:x.expense_date,client:x.client_name||'',clientId:x.client_id||null,caseId:x.case_id||null,feeFileId:x.fee_file_id||null,kind:'منصرف',category:x.expense_type,title:x.description,amount:x.amount,employee:x.employee_name||'',employeeId:x.employee_id,enteredBy:x.employee_name||'',notes:x.description,approvalStatus:x.approval_status||'approved',reviewNote:x.review_note||'',cloudId:x.id};}

// V9.4.5: merge local enumeration migration rows with cloud rows.
function enumerationLegacyKey(x) {
  return ['accused','caseNumber','enrollmentNumber','court','prosecution','lastSessionDate','lastQuestionDate','victim']
    .map(k => String(x?.[k] ?? '').trim().replace(/\s+/g, ' ')).join('|');
}
function ensureEnumerationIds(rows) {
  return (Array.isArray(rows) ? rows : []).map(row => ({
    ...row,
    _maktabyId: row?._maktabyId || ('enum-' + encodeURIComponent(enumerationLegacyKey(row)).slice(0, 180))
  }));
}
function mergeEnumerationRows(cloudRows, localRows) {
  // Stable identity prevents an edited record from being re-imported as a second row.
  const rows = ensureEnumerationIds(cloudRows);
  const byId = new Map(rows.map((row, index) => [row._maktabyId, index]));
  ensureEnumerationIds(localRows).forEach(row => {
    const index = byId.get(row._maktabyId);
    if (index === undefined) { byId.set(row._maktabyId, rows.length); rows.push(row); }
    else rows[index] = row;
  });
  return rows;
}

async function loadCloudState(){
 // V9.5.1 FIX2: a session editor is an active editing surface even though it is
 // inline (not inside #modal). Gate both the start and completion of every fetch.
 const modalIsOpen=()=>!!document.querySelector('#modal.show');
 const sessionEditorIsActive=()=>{const el=document.activeElement;return !!(page==='cases'&&el&&el.matches&&el.matches('#app .session-view input, #app .session-view textarea, #app .session-view select'));};
 const editingIsActive=()=>modalIsOpen()||sessionEditorIsActive()||!!window.__maktabySessionWriteInProgress;
 if(editingIsActive()){window.__maktabyCloudRefreshPending=true;return;}
 const stateTable=currentUser.role==='employee'?'employee_shared_state':'office_shared_state';
 const stateRequest=sb.from(stateTable).select('data,updated_at').eq('id','main').maybeSingle();
 // Speed fix (V16.1): fire the state read together with every independent resource read
 // instead of waiting for the state row first. The state row is the slowest call (~600-800ms),
 // so the old order added a whole extra round-trip to every refresh.
 let financial=null, expenses=[], walletTransactions=[], clientDocuments=[], employees=null, approvalRequests=null, initializeCloudState=false;
 // Fetch independent cloud resources concurrently. The old sequence waited for
 // each Supabase round-trip before starting the next one, making every refresh
 // feel like a chain of loading pauses. No writes or merge rules are changed.
 let q=sb.from('expenses').select('id,expense_date,client_name,client_id,case_id,fee_file_id,expense_type,description,amount,employee_name,employee_id,approval_status,review_note').order('expense_date',{ascending:false});
 if(currentUser.role==='employee')q=q.eq('employee_id',currentUser.id);
 let wq=sb.from('wallet_transactions').select('employee_id,entry_type,amount').order('created_at',{ascending:false});
 if(currentUser.role==='employee')wq=wq.eq('employee_id',currentUser.id);
 const requests=[
   q,
   wq,
   sb.from('client_documents').select('id,client_name,category,file_name,storage_path,mime_type,size_bytes,is_profile_photo,uploaded_by,created_at').order('created_at',{ascending:false})
 ];
 const indexes={expenses:0,wallet:1,documents:2};
 if(canManageOffice()){
   indexes.profiles=requests.length;
   requests.push(sb.from('profiles').select('id,full_name,username,role,active').eq('active',true));
   indexes.approvals=requests.length;
   requests.push(sb.from('approval_requests').select('id,requested_by,requested_by_name,request_type,payload,status,created_at,reviewed_by,reviewed_by_name,reviewed_at,review_note').order('created_at',{ascending:false}));
   indexes.employeeVersion=requests.length;
   requests.push(sb.from('employee_shared_state').select('updated_at').eq('id','main').maybeSingle());
   if(isAdmin()){
     indexes.financial=requests.length;
     requests.push(sb.from('office_financial_state').select('data,updated_at').eq('id','main').maybeSingle());
   }
 }
 const stateResultAndResults=await Promise.all([stateRequest,Promise.all(requests)]);
 const stateResult=stateResultAndResults[0], results=stateResultAndResults[1];
 if(stateResult.error)throw stateResult.error;
 const shared=stateResult.data;
 const loadedSharedVersion=shared?.updated_at??null;
 const loadedOfficeSharedVersion=stateTable==='office_shared_state'?loadedSharedVersion:cloudStateVersions.office_shared_state;
 const loadedEmployeeSharedVersion=stateTable==='employee_shared_state'?loadedSharedVersion:cloudStateVersions.employee_shared_state;
 if(!shared){
   if(canManageOffice()){
     initializeCloudState=!modalIsOpen()&&confirm('لا توجد بيانات سابقة على السحابة. هل تريد رفع بيانات نسخة V3 الموجودة على هذا الجهاز لأول مرة؟');
   }else{throw new Error('لم يرفع المدير بيانات المكتب بعد.');}
 }
 const labels=['expenses','wallet transactions','client documents','profiles','approval requests','employee state version','financial state'];
 results.forEach((r,i)=>{if(r.error)throw new Error('تعذر تحميل '+(labels[i]||'بيانات السحابة')+': '+r.error.message);});
 expenses=results[indexes.expenses].data||[];
 walletTransactions=results[indexes.wallet].data||[];
 clientDocuments=results[indexes.documents].data||[];
 if(canManageOffice()){
   employees=(results[indexes.profiles].data||[]).map(p=>({id:p.id,username:p.username||'',name:p.full_name||'',role:p.role}));
   approvalRequests=results[indexes.approvals].data||[];
   var loadedEmployeeVersion=results[indexes.employeeVersion].data?.updated_at??null;
   if(isAdmin()){
     const financialRow=results[indexes.financial].data;
     financial=financialRow?.data&&typeof financialRow.data==='object'?financialRow.data:null;
     var loadedFinancialVersion=financialRow?.updated_at??null;
   }
 }
 // Critical second check: the form may have opened while Supabase was responding.
 // In that case discard this refresh result; never replace live form state.
 if(editingIsActive()){window.__maktabyCloudRefreshPending=true;return;}
 // Commit revision tokens only after the fetched payload is accepted. A discarded
 // refresh must never advance the token and authorize stale local data to overwrite it.
 cloudStateVersions.office_shared_state=loadedOfficeSharedVersion;
 cloudStateVersions.employee_shared_state=canManageOffice()?loadedEmployeeVersion:loadedEmployeeSharedVersion;
 if(isAdmin())cloudStateVersions.office_financial_state=loadedFinancialVersion;
 if(initializeCloudState)await saveCloudState();
 if(shared){
   const d=shared.data||{};
   if((!Array.isArray(d.taskArchive)&&(db.taskArchive||[]).length)||(!Array.isArray(d.achievements)&&(db.achievements||[]).length))__maktabyTaskArchiveMigrationPending=true;
   db.clients=d.clients||[];db.clients.forEach(c=>{c.fees=c.fees||''});if(currentUser&&currentUser.role==='employee')db.clients.forEach(c=>{c.fees=''});
   db.cases=(d.cases||[]).map((c,i)=>({...c,caseId:c.caseId||c.id||('legacy-case-'+encodeURIComponent([c.client||'',c.number||'',c.court||'',c.date||''].join('|')).slice(0,140)),result:c.result||c.decision||'',history:Array.isArray(c.history)?c.history:[]}));db.announcements=d.announcements||[];db.tasks=Array.isArray(d.tasks)?d.tasks:[];db.tasks.forEach(ensureTaskIdentityV10);
   db.taskArchive=Array.isArray(d.taskArchive)?d.taskArchive:(db.taskArchive||[]);db.achievements=Array.isArray(d.achievements)?d.achievements:(db.achievements||[]);db.announcementArchive=d.announcementArchive||[];db.caseArchive=d.caseArchive||[];db.clientArchive=d.clientArchive||[];db.poaArchive=d.poaArchive||[];db.clientTimeline=Array.isArray(d.clientTimeline)?d.clientTimeline:(db.clientTimeline||[]);
   const cloudEnumerationCount=Array.isArray(d.enumerations)?d.enumerations.length:0;
   db.appealRules=Array.isArray(d.appealRules)?d.appealRules:(db.appealRules||[]);db.appealCalculations=Array.isArray(d.appealCalculations)?d.appealCalculations:(db.appealCalculations||[]);db.legalHolidays=Array.isArray(d.legalHolidays)?d.legalHolidays:(db.legalHolidays||[]);db.enumerations=mergeEnumerationRows(d.enumerations,db.enumerations);db.powerOfAttorneys=d.powerOfAttorneys||db.powerOfAttorneys||[];
   // Publish recovered local rows without replacing other shared office data.
   if(canManageOffice() && db.enumerations.length>cloudEnumerationCount){
     try {
       const repairedData={...d,enumerations:db.enumerations};
       await callAtomicStateSave({shared:repairedData});
     } catch(repairError) { console.error('Enumeration cloud repair failed:',repairError); }
   }
 }
 if(isAdmin()){
   // Recover financial arrays written by pre-split releases from office_shared_state.data.
   // The dedicated financial record takes precedence for matching IDs; unique legacy rows survive.
   const legacyFinancial=(shared&&shared.data&&typeof shared.data==='object')?shared.data:{};
   const financialSources=mergeFinancialSources(legacyFinancial,financial||{});
   // Never let an empty/missing cloud array erase locally available financial records.
   const mergedFinancial=mergeFinancialState(db,financialSources);
   Object.assign(db,mergedFinancial);
   if(financial?.clientFees){const fm=new Map(financial.clientFees.map(x=>[x.name,x.fees]));db.clients.forEach(c=>{if(!c.fees&&fm.has(c.name))c.fees=fm.get(c.name);});}
 }else{db.transactions=[];}
 db.cloudExpenses=expenses.map(mapCloudExpense);db.walletTransactions=walletTransactions;db.clientDocuments=clientDocuments;
 if(canManageOffice()){
   db.employees=employees||[];db.approvalRequests=approvalRequests||[];
   knownPendingApprovalIds=new Set(db.approvalRequests.filter(x=>x.status==='pending').map(x=>x.id));
 }else{db.employees=db.employees||[];db.approvalRequests=[];}
 const overdueTasksChanged=syncOverdueSessionDecisionTasksV10();
 localStorage.setItem(STORAGE_KEY,JSON.stringify(db));
 mkMarkGoodSnapshot();
 if((overdueTasksChanged||__maktabyTaskArchiveMigrationPending)&&canManageOffice()){
   try{await saveOperationalStateV10();__maktabyTaskArchiveMigrationPending=false;setCloudStatus(overdueTasksChanged?'تم إنشاء مهام الجلسات المنتهية ومزامنتها':'تمت مزامنة أرشيف المهام والإنجازات');}
   catch(syncErr){setCloudStatus('بيانات المهام محفوظة محليًا — المزامنة معلقة');console.warn('[MAKTABY overdue session tasks/archive migration]',syncErr);}
 }
 // Speed layer: remember what the server holds so the next poll can be a cheap
 // revision check and the next save can send only the sections that changed.
 __mkRememberFinancialFingerprint();
 try{__mkServerSnapshot={shared:__mkSnapshotOf(sharedPayload()),employee:__mkSnapshotOf(employeePayload())};}catch(_){__mkServerSnapshot=null;}
 try{__mkRememberMarkers(await mkFetchSyncMarkers());}catch(_){}
 render();
}
// Performance hardening: collapse overlapping full refreshes into one in-flight
// Supabase read. Financial balances and approval state are never served from TTL cache.
let __maktabyCloudRefreshInFlight=null;
const __maktabyLoadCloudStateOriginal=loadCloudState;
loadCloudState=async function(){
 if(__maktabyCloudRefreshInFlight)return __maktabyCloudRefreshInFlight;
 const task=Promise.resolve().then(()=>__maktabyLoadCloudStateOriginal());
 __maktabyCloudRefreshInFlight=task;
 try{return await task;}finally{if(__maktabyCloudRefreshInFlight===task)__maktabyCloudRefreshInFlight=null;}
};

async function refreshCloud(){try{await loadCloudState();}catch(e){console.error('refresh',e);}}

function exportBackup(){if(!isAdmin()){alert('النسخة الاحتياطية متاحة للمدير فقط.');return;}const blob=new Blob([JSON.stringify(db,null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='MAKTABY_LAW_OFFICE_V9_BACKUP_'+today()+'.json';a.click();URL.revokeObjectURL(a.href)}
function importOfficeData(ev){
 if(!isAdmin()){alert('استيراد البيانات متاح للمدير فقط.');return;}
 const f=ev.target.files&&ev.target.files[0];if(!f)return;
 if(f.size>20*1024*1024){alert('حجم الملف أكبر من الحد المسموح (20 ميجابايت).');ev.target.value='';return;}
 if(!/\.json$/i.test(f.name)){alert('الاستيراد الحالي يقبل ملفات JSON الاحتياطية فقط، وليس ملفات Excel مباشرة.');ev.target.value='';return;}
 const rd=new FileReader();rd.onload=async()=>{
  const previous=JSON.parse(JSON.stringify(db));
  try{
   const d=JSON.parse(String(rd.result||''));
   if(!d||typeof d!=='object'||Array.isArray(d))throw new Error('بنية الملف غير صحيحة.');
   for(const k of ['clients','cases','announcements'])if(!Array.isArray(d[k]))throw new Error('الملف غير مكتمل: قائمة '+k+' غير موجودة أو ليست قائمة بيانات.');
   for(const k of ['clients','cases','announcements'])if(d[k].some(x=>!x||typeof x!=='object'||Array.isArray(x)))throw new Error('توجد سجلات غير صالحة داخل '+k+'.');
   const restored={...d,clients:d.clients,cases:d.cases,announcements:d.announcements,transactions:Array.isArray(d.transactions)?d.transactions:[],tasks:Array.isArray(d.tasks)?d.tasks:[],employees:Array.isArray(d.employees)?d.employees:[],announcementArchive:Array.isArray(d.announcementArchive)?d.announcementArchive:[],caseArchive:Array.isArray(d.caseArchive)?d.caseArchive:[],clientArchive:Array.isArray(d.clientArchive)?d.clientArchive:[],enumerations:Array.isArray(d.enumerations)?d.enumerations:[],achievements:Array.isArray(d.achievements)?d.achievements:[]};
   restored.cases.forEach(c=>{c.history=Array.isArray(c.history)?c.history:[];c.archived=!!c.archived;});
   db=restored;await saveCloudState();localStorage.setItem(STORAGE_KEY,JSON.stringify(db));
   alert('تم التحقق من الملف واستيراده ومزامنته بنجاح: '+db.clients.length+' موكل، '+db.cases.length+' قضية/جلسة، '+db.announcements.length+' إعلان.');render();
  }catch(err){db=previous;localStorage.setItem(STORAGE_KEY,JSON.stringify(db));render();alert('لم يكتمل الاستيراد، وتمت إعادة بيانات هذه الجلسة إلى حالتها السابقة. السبب: '+(err.message||err));}
  ev.target.value='';
 };rd.onerror=()=>{alert('تعذرت قراءة الملف.');ev.target.value='';};rd.readAsText(f,'utf-8');
}
function esc(s=''){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function ensureTaskIdentityV10(task){if(!task||typeof task!=='object')return '';const id=String(task._id||task.id||'').trim();if(id){task._id=id;return id;}const generated='task-'+(globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,12));task._id=generated;return generated;}
function taskStatusIsCompletedV10(status){return ['تم التنفيذ','منتهي','منفذ','completed','done'].includes(String(status||'').trim().toLocaleLowerCase('ar'));}
function isPendingDecisionSessionV10(c){return !!(c&&!c.archived&&String(c.date||'').slice(0,10)<today()&&!String(c.result||'').trim()&&!c.decisionReceivedAt);}
function syncOverdueSessionDecisionTasksV10(){
 let changed=false;if(!Array.isArray(db.tasks))db.tasks=[];if(!Array.isArray(db.taskArchive))db.taskArchive=[];
 (db.cases||[]).forEach(c=>{
  if(!isPendingDecisionSessionV10(c))return;
  const caseId=String(c.caseId||c.id||'');if(!caseId)return;
  const sourceKey='session-decision:'+caseId+':'+String(c.date||'');
  const archived=db.taskArchive.some(t=>t&&t.sourceKey===sourceKey);if(archived)return;
  let task=db.tasks.find(t=>t&&t.sourceKey===sourceKey);
  const details={_id:task?._id||('task-session-decision-'+caseId+'-'+String(c.date||'').replace(/[^0-9]/g,'')),sourceKey,source:'جلسات مطلوب قرارها',sourceCaseId:caseId,client:c.client||'',clients:Array.isArray(c.clients)&&c.clients.length?c.clients:[c.client].filter(Boolean),court:c.court||'',caseNumber:c.number||'',subject:c.subject||'',circuit:c.circuit||'',venue:c.venue||'',roll:c.roll||'',caseType:c.caseType||'',sessionDate:String(c.date||''),task:'الحصول على قرار الجلسة وتحديث موعد الجلسة القادمة',kind:'قرار',date:today(),assignee:c.assignee||'الإداري',priority:'عاجلة',status:'مطلوب'};
  if(task){const before=JSON.stringify([task.client,task.court,task.caseNumber,task.subject,task.circuit,task.venue,task.roll,task.sessionDate,task.task]);Object.assign(task,details);if(before!==JSON.stringify([task.client,task.court,task.caseNumber,task.subject,task.circuit,task.venue,task.roll,task.sessionDate,task.task]))changed=true;}
  else{db.tasks.push({...details,history:[],createdAt:new Date().toISOString()});changed=true;}
 });
 return changed;
}
function tasks(){let generated=[];db.cases.filter(c=>!c.archived).forEach(c=>{if(!c.date||!c.court)return;if(c.date===plus(1)&&(/العبور/.test(c.court)||/إنذار|انذار|إعلان|اعلان/.test(c.action||'')))generated.push({date:c.date,court:c.court,client:c.client,task:'استلام الإنذارات / الإعلانات',status:'مطلوب',source:'جلسة الغد',assignee:'الإداري'});});db.announcements.filter(a=>!a.archived&&!a.delivered&&!a.receivedDate&&a.status!=='تم الاستلام').forEach(a=>generated.push({date:a.deliveryDate||a.session||today(),court:a.court,client:a.client,task:'متابعة واستلام الإعلان رقم '+(a.number||'—'),status:(a.deliveryDate||a.session)&&((a.deliveryDate||a.session)<today())?'متأخر':'مطلوب',source:'الإعلانات',assignee:'الإداري'}));return [...db.tasks,...generated].sort((a,b)=>String(a.court||'').localeCompare(String(b.court||''),'ar')||String(a.date||'').localeCompare(String(b.date||'')))}
async function submitApprovalRequest(requestType,payload){try{const {data:{user}}=await sb.auth.getUser();if(!user?.id)throw new Error('انتهت جلسة الدخول؛ سجل الدخول مرة أخرى.');const row={requested_by:user.id,requested_by_name:currentUser.name,request_type:requestType,payload,status:'pending'};const {error}=await sb.from('approval_requests').insert(row);if(error)throw error;alert('تم إرسال الطلب للمدير/مديرة المكتب لاعتماده قبل تعديل السجل.');return true;}catch(e){alert('تعذر إرسال طلب الاعتماد: '+e.message);return false;}}
async function reviewApproval(id,approve){if(!canReview())return;const req=(db.approvalRequests||[]).find(x=>x.id===id);if(!req||req.status!=='pending')return;const note=prompt(approve?'ملاحظة الاعتماد (اختياري)':'سبب الرفض (اختياري)','');if(note===null)return;try{if(approve){const p=req.payload||{};if(req.request_type==='session_create'){const rec={...(p.record||{}),caseId:p.record?.caseId||p.record?.id||('case-'+(globalThis.crypto?.randomUUID?.()||Date.now())),history:Array.isArray(p.record?.history)?p.record.history:[],archived:false,result:p.record?.result||p.record?.decision||''};if(!rec.client||!rec.number||!rec.court||!rec.date)throw new Error('بيانات الجلسة غير مكتملة.');db.cases.push(rec);syncSessionRequiredTaskV10(rec);}else if(req.request_type==='session_record_update'){const updated=p.updated||{};let idx=-1;if(p.caseId||p.original?.caseId||p.original?.id){const key=String(p.caseId||p.original?.caseId||p.original?.id);idx=db.cases.findIndex(x=>String(x.caseId||x.id||'')===key);}if(idx<0&&p.original){idx=db.cases.findIndex(x=>String(x.number||'')===String(p.original.number||'')&&String(x.client||'')===String(p.original.client||'')&&String(x.date||'')===String(p.original.date||'')&&String(x.court||'')===String(p.original.court||''));}if(idx<0)throw new Error('لم نعثر على القضية الأصلية بصورة آمنة؛ لم يتم تطبيق التعديل.');const c=db.cases[idx];db.cases[idx]={...c,...updated,caseId:c.caseId||c.id||p.caseId||('case-'+Date.now()),result:updated.result??updated.decision??c.result??'',history:Array.isArray(c.history)?c.history:[]};syncSessionRequiredTaskV10(db.cases[idx]);}else if(req.request_type==='announcement_create'){const rec={...(p.record||{}),delivered:false,archived:false,receivedDate:'',receivedBy:'',status:'قيد الإعلان'};if(!rec.client||!rec.court)throw new Error('بيانات الإعلان غير مكتملة.');db.announcements.push(rec);}else if(req.request_type==='session_update'){let c=(p.caseId?db.cases.find(x=>String(x.caseId||x.id||'')===String(p.caseId)):null)||db.cases.find(x=>String(x.number||'')===String(p.caseNumber||'')&&String(x.client||'')===String(p.client||'')&&String(x.date||'')===String(p.currentDate||''));if(!c)throw new Error('القضية غير موجودة أو تغير تاريخها قبل الاعتماد.');c.history=Array.isArray(c.history)?c.history:[];if(isPendingDecisionSessionV10(c)&&p.decision&&!p.nextDate)throw new Error('بعد تسجيل قرار الجلسة المنتهية، حدد تاريخ الجلسة القادمة؛ وللحكم النهائي استخدم الأرشفة.');if(p.nextDate){if(p.nextDate<=c.date)throw new Error('تاريخ الجلسة الجديدة يجب أن يكون بعد الحالية.');if(isPendingDecisionSessionV10(c)&&!String(p.decision||'').trim())throw new Error('يجب تسجيل قرار الجلسة المنتهية قبل ترحيلها.');const oldDate=c.date;c.history.push({date:oldDate,roll:String(c.roll||'').trim(),subject:c.subject||'',circuit:c.circuit||'',venue:c.venue||'',decision:p.decision||c.result||'',reason:p.reason||c.adjournment||'',savedAt:today()});c.previousSession=oldDate;c.date=p.nextDate;c.roll='';c.lastDecisionDate=today();c.decisionReceivedAt=new Date().toISOString();c.lastSessionDecision=p.decision||c.result||'';c.result='';}else if(p.decision){c.result=p.decision;c.decisionReceivedAt=new Date().toISOString();}if(p.decision)completeSessionDecisionTaskV10({...c,previousSession:p.nextDate?p.currentDate:c.date},p.decision);if(p.reason)c.adjournment=p.reason;if(!p.nextDate&&p.roll!==undefined)c.roll=String(p.roll||'').trim();}else if(req.request_type==='announcement_received'){const a=db.announcements.find(x=>String(x.number||'')===String(p.number||'')&&String(x.client||'')===String(p.client||''));if(!a)throw new Error('الإعلان غير موجود.');const i=db.announcements.indexOf(a);a.receivedDate=p.receivedDate||today();a.receivedBy=p.receivedBy||req.requested_by_name||'';a.delivered=true;a.archived=true;a.status='تم الاستلام';db.announcementArchive.push({...a,archiveDate:today()});db.announcements.splice(i,1);}else if(req.request_type==='announcement_update'){const a=db.announcements.find(x=>String(x.number||'')===String(p.original?.number||'')&&String(x.client||'')===String(p.original?.client||'')&&String(x.court||'')===String(p.original?.court||''));if(!a)throw new Error('الإعلان المطلوب تعديله لم يعد موجودًا.');Object.assign(a,p.updated||{});if(a.receivedDate){const i=db.announcements.indexOf(a);a.delivered=true;a.archived=true;a.status='تم الاستلام';db.announcementArchive.push({...a,archiveDate:today()});db.announcements.splice(i,1);}}else if(req.request_type==='task_create'){const created={...(p.updated||{}),priority:p.updated?.priority||'عادية',history:Array.isArray(p.updated?.history)?p.updated.history:[]};recordTaskHistoryV106(created,'إنشاء معتمد',{task:created.task,assignee:created.assignee,date:created.date,priority:created.priority,status:created.status},req.requested_by_name||'الموظف');db.tasks.push(created);if(taskStatusIsCompletedV10(created.status)){created.status='تم التنفيذ';created.completionDate=created.completionDate||today();created.completionNote=String(created.completionNote||created.notes||'').trim();created.completedBy=created.completedBy||created.assignee||req.requested_by_name||'غير محدد';archiveCompletedTaskV109(created,db.tasks.length-1,currentUser?.name||'الإدارة');}}else if(req.request_type==='task_update'){const key=p.original?._id;const matchTask=x=>(key&&String(x?._id||'')===String(key))||(!key&&x?.task===p.original?.task&&x?.date===p.original?.date&&x?.assignee===p.original?.assignee);const idx=db.tasks.findIndex(matchTask);if(idx<0){const alreadyArchived=(db.taskArchive||[]).find(matchTask);if(!(p.completionRequest&&alreadyArchived&&taskStatusIsCompletedV10(alreadyArchived.status)))throw new Error('المهمة المطلوب تعديلها لم تعد موجودة.');}else{const before={...db.tasks[idx]};const updated={...db.tasks[idx],...(p.updated||{})};recordTaskHistoryV106(updated,p.completionRequest?'طلب إنهاء معتمد':'تعديل معتمد',taskChangeSummaryV106(before,updated),req.requested_by_name||'الموظف');
 if(p.completionRequest||taskStatusIsCompletedV10(updated.status)){updated.status='تم التنفيذ';updated.approvedCompletionAt=new Date().toISOString();updated.approvedCompletionBy=currentUser?.name||'الإدارة';archiveCompletedTaskV109(updated,idx,currentUser?.name||'الإدارة');
 }else db.tasks[idx]=updated;}}else if(req.request_type==='enumeration_create'){db.enumerations.push(p.record||{});}if(['task_create','task_update','session_create','session_record_update','session_update'].includes(req.request_type))await saveOperationalStateV10();else await saveCloudState();}const {error}=await sb.from('approval_requests').update({status:approve?'approved':'rejected',reviewed_by:currentUser.id,reviewed_by_name:currentUser.name,reviewed_at:new Date().toISOString(),review_note:note}).eq('id',id).eq('status','pending');if(error)throw error;await loadCloudState();alert(approve?'تم اعتماد الطلب وتحديث السجل.':'تم رفض الطلب.');}catch(e){alert('تعذر إتمام الاعتماد: '+e.message)}}
async function saveSessionUpdate(i){
 const c=db.cases[i];if(!c)return false;
 // Capture every value before changing focus or touching the DOM.
 const nextDate=String(document.getElementById('next_'+i)?.value||'').trim();
 const reason=String(document.getElementById('reason_'+i)?.value||'').trim();
 const decision=String(document.getElementById('decision_'+i)?.value||'').trim();
 const roll=String(document.getElementById('roll_'+i)?.value||'').trim();
 const sourceId=String(document.getElementById('voice_action_'+i)?.value||'').trim();
 if(sourceId && Array.isArray(c.history) && c.history.some(h=>String(h?.sourceId||'')===sourceId))return true;
 if(!reason&&!nextDate&&!decision&&roll===String(c.roll||'').trim()){alert('اكتب رقم الرول أو قرار الجلسة أو سبب التأجيل أو تاريخ الجلسة الجديدة على الأقل.');return false;}
 if(nextDate&&nextDate<=String(c.date||'')){alert('تاريخ الجلسة الجديدة يجب أن يكون بعد تاريخ الجلسة الحالية.');return false;}
 if(isPendingDecisionSessionV10(c)&&nextDate&&!decision){alert('الجلسة انتهى تاريخها؛ اكتب القرار أولاً ثم حدد تاريخ الجلسة الجديدة حتى لا نفقد القرار.');return false;}
 if(isPendingDecisionSessionV10(c)&&decision&&!nextDate){alert('تم تسجيل قرار الجلسة؟ حدد تاريخ الجلسة القادمة حتى تعود القضية إلى ترتيب الجلسات. إذا كان الحكم نهائيًا استخدم «ترحيل إلى الأرشيف».');return false;}
 if(window.__maktabySessionWriteInProgress)return false;
 const caseKey=String(c.caseId||c.id||'');
 window.__maktabySessionWriteInProgress=true;
 try{
   if(isEmployee()){
     await submitApprovalRequest('session_update',{caseId:caseKey,caseNumber:c.number,client:c.client,currentDate:c.date,nextDate,reason,decision,roll});
     return false;
   }
   if(!canManageOffice())return false;
   // Re-resolve by stable identity immediately before mutation; index may have shifted.
   const target=caseKey?db.cases.find(x=>String(x.caseId||x.id||'')===caseKey):c;
   if(!target)throw new Error('لم نعثر على القضية المحددة؛ لم يتم تعديل أي سجل.');
   target.history=Array.isArray(target.history)?target.history:[];
   const oldDate=String(target.date||'');
   if(nextDate){
     target.history.push({date:oldDate,roll:String(target.roll||'').trim(),subject:target.subject||'',circuit:target.circuit||'',venue:target.venue||'',decision:decision||target.result||'',reason:reason||target.adjournment||'',savedAt:today(),...(sourceId?{sourceId}: {})});
     target.previousSession=oldDate;target.date=nextDate;target.roll='';target.lastDecisionDate=today();target.decisionReceivedAt=new Date().toISOString();target.result='';
   }else if(decision){target.result=decision;target.decisionReceivedAt=new Date().toISOString();}
   if(decision&&nextDate)target.lastSessionDecision=decision;
   if(reason)target.adjournment=reason;
   if(!nextDate)target.roll=roll;
   if(decision)completeSessionDecisionTaskV10({...target,previousSession:nextDate?oldDate:target.date},decision);
   target.caseId=target.caseId||target.id||('case-'+(globalThis.crypto?.randomUUID?.()||Date.now()));
   // Do not call save(): it renders immediately and used to destroy the inline editor
   // as soon as the save button took focus. Persist first, then render once.
   localStorage.setItem(STORAGE_KEY,JSON.stringify(db));
   await saveOperationalStateV10();
   setCloudStatus('تم حفظ الجلسة ومزامنتها');
   alert(nextDate?'تم حفظ القرار وسبب التأجيل وترحيل الجلسة إلى التاريخ الجديد.':'تم حفظ القرار وسبب التأجيل بنجاح.');
   return true;
 }catch(err){
   console.error('[MAKTABY session save]',err);
   alert('تعذر تأكيد مزامنة بيانات الجلسة: '+(err?.message||err)+'\nتم الاحتفاظ بالتعديل محليًا إن أمكن. لا تكرر الإدخال قبل مراجعة حالة الاتصال.');
   return false;
 }finally{
   window.__maktabySessionWriteInProgress=false;
   window.__maktabyRenderPending=false;
   render();
   if(window.__maktabyCloudRefreshPending){window.__maktabyCloudRefreshPending=false;setTimeout(()=>{if(typeof refreshCloud==='function')refreshCloud();else loadCloudState().catch(e=>console.warn('[MAKTABY session post-save refresh]',e));},1200);}
 }
}

const fields={income:[['date','التاريخ','date',1],['category','بند الوارد','select',['أتعاب','إيراد آخر']],['client','الموكل','client'],['title','البيان','text',1],['amount','المبلغ','number',1],['notes','ملاحظات','text']],transaction:[['date','التاريخ','date',1],['kind','نوع الحركة','select',['وارد','منصرف']],['category','بند الحركة','select',['أتعاب','انتقالات','تصوير','رسوم محكمة','رسوم إعلان','خبير','تنفيذ','مصروفات أخرى','إيراد آخر']],['client','الموكل','client'],['title','البيان','text',1],['amount','المبلغ','number',1],['employee','الموظف','employee'],['notes','ملاحظات','text']],expense:[['date','التاريخ','date',1],['client','الموكل / نوع المصروف','expenseClient',1],['category','بند المصروف','select',['انتقالات','تصوير','رسوم محكمة','رسوم إعلان','خبير','تنفيذ','مصروفات أخرى']],['title','تفاصيل المصروف','text',1],['amount','المبلغ','number',1],['notes','ملاحظات','text']],client:[['name','اسم الموكل','text',1],['nationalId','الرقم القومي','text'],['phone','رقم الهاتف','text'],['phone2','رقم هاتف إضافي','text'],['powerOfAttorneyNo','رقم التوكيل','text'],['subject','موضوع الموكل / تفاصيل الموضوع','text'],['notes','ملاحظات','text']],case:[['clients','الموكلون (يمكن اختيار أكثر من موكل)','caseClients',1],['branch','الفرع','branch'],['number','رقم الدعوى','text',1],['caseType','نوع القضية','caseType',1],['subject','موضوع الدعوى','text'],['court','المحكمة','text',1],['circuit','الدائرة','text'],['venue','مكان انعقاد الجلسة','text'],['date','تاريخ الجلسة','date',1],['roll','رقم الرول','text'],['action','المطلوب','text'],['result','قرار / منطوق الجلسة','textarea'],['notes','ملاحظات الجلسة','textarea'],['adjournment','سبب التأجيل','text'],['opponents','الخصوم (يمكن إضافة أكثر من خصم)','caseOpponents'],['clientRole','صفة الموكل في القضية','select',['','مدعٍ','مدعى عليه','مستأنف','مستأنف ضده','طالب','معلن إليه','متهم','مجني عليه','شاكٍ','مستشكل','مستشكل ضده','أخرى']]],enumeration:[['accused','اسم المتهم','text',1],['caseNumber','رقم القضية','text',1],['enrollmentNumber','رقم الحصر','text',1],['court','المحكمة','text',1],['prosecution','اسم النيابة','text',1],['lastSessionDate','تاريخ آخر جلسة','date'],['lastQuestionDate','تاريخ آخر سؤال','date'],['victim','اسم المجني عليه','text',1]],announcement:[['client','اسم الموكل','client',1],['branch','الفرع','branch'],['number','رقم الإعلان','text'],['court','المحكمة','text',1],['bailiff','المحضرين','text'],['deliveryDate','تاريخ التسليم للمحضرين','date'],['receivedDate','تاريخ الاستلام الفعلي','date'],['receivedBy','من الذي استلم الإعلان','text'],['session','تاريخ الجلسة','date'],['kind','نوع الإعلان','select',['','إنذار','إعلان دعوى','إعادة إعلان','أخرى']]],task:[['client','اسم الموكل','taskClient'],['branch','الفرع','branch'],['court','المحكمة','text'],['kind','تصنيف المهمة','select',['إعلان','قرار','إنهاء','أخرى']],['task','المهمة / المطلوب','text',1],['date','تاريخ الاستحقاق','date',1],['assignee','المسؤول','text'],['status','الحالة','select',['مطلوب','جارٍ التنفيذ','تم التنفيذ','منتهي']],['priority','الأولوية','select',['عادية','متوسطة','عاجلة']],['completionDate','تاريخ الإنهاء','date'],['completionNote','ما تم إنجازه / بيان الإنهاء','text'],['notes','ملاحظات','text']]};
function inputField(f){let [k,label,type,req]=f;let el='';if(type==='caseType')el=`<select name="${k}" required><option value="">اختر نوع القضية</option>${['مدني','أسرة','جنح','عمال','قضاء إداري','تجاري'].map(v=>`<option value="${esc(v)}">${esc(v)}</option>`).join('')}</select>`;else if(type==='expenseClient'){el=`<input name="client" type="text" list="maktabyExpenseClientListV10" required maxlength="200" autocomplete="off" placeholder="اكتب اسم الموكل أو اختر من القائمة"><datalist id="maktabyExpenseClientListV10">${(db.clients||[]).filter(c=>c&&String(c.name||'').trim()).map(c=>`<option value="${esc(String(c.name).trim())}"></option>`).join('')}<option value="مصروفات عامة"></option></datalist><small class="muted">اكتب للبحث بسرعة، لكن يجب أن يطابق الاسم عميلًا مسجلًا بالضبط، أو اختر «مصروفات عامة».</small>`;}else if(type==='taskClient')el=`<input name="${k}" type="text" list="maktabyTaskClientListV1091" maxlength="200" autocomplete="off" spellcheck="true" placeholder="اكتب اسم الموكل أو اختر اسمًا مسجلًا"><datalist id="maktabyTaskClientListV1091">${(db.clients||[]).filter(c=>c&&String(c.name||'').trim()).map(c=>`<option value="${esc(String(c.name).trim())}"></option>`).join('')}</datalist><small class="muted">يمكنك كتابة أي اسم مباشرة، أو اختيار موكل من الأسماء المقترحة. لا يشترط وجود الاسم في الفهرس.</small>`;else if(type==='employee')el=`<select name="${k}"><option value="">اختر الموظف</option>${db.employees.map(c=>`<option>${esc(c.name)}</option>`).join('')}</select>`;else if(type==='branch')el=`<select name="${k}"><option value="">اختر الفرع</option>${(db.branches||[]).map(b=>`<option>${esc(b)}</option>`).join('')}</select>`;else if(type==='client')el=`<select name="${k}" ${req?'required':''}><option value="">اختر الموكل</option>${db.clients.map(c=>`<option>${esc(c.name)}</option>`).join('')}</select>`;else if(type==='caseClients')el=`<datalist id="maktabyCaseClientListV11">${(db.clients||[]).filter(c=>c&&String(c.name||'').trim()).map(c=>`<option value="${esc(String(c.name).trim())}"></option>`).join('')}</datalist><div class="case-party-list" id="caseClientRows"><div class="case-party-row"><input name="clients[]" type="text" list="maktabyCaseClientListV11" required maxlength="200" autocomplete="off" placeholder="اكتب اسم الموكل وستظهر الأسماء المطابقة"></div></div><button type="button" class="btn light" onclick="addCasePartyRowV104('client')">＋ إضافة موكل آخر</button><small class="muted">اكتب أول حرف أو جزءًا من الاسم واختر الموكل من الاقتراحات. يمكن إضافة أكثر من موكل.</small>`;else if(type==='caseOpponents')el=`<div class="case-party-list" id="caseOpponentRows"><div class="case-party-row"><input name="opponents[]" type="text" maxlength="200" placeholder="اسم الخصم الأول" autocomplete="off"></div></div><button type="button" class="btn light" onclick="addCasePartyRowV104('opponent')">＋ إضافة خصم آخر</button><small class="muted">يمكن إضافة أكثر من خصم في القضية الواحدة.</small>`;else if(type==='select')el=`<select name="${k}" ${req===1?'required':''}>${req.map(v=>`<option>${esc(v)}</option>`).join('')}</select>`;else if(type==='textarea')el=`<textarea name="${k}" rows="3" autocomplete="off" spellcheck="true" placeholder="اكتب القرار أو منطوق الجلسة هنا"></textarea>`;else el=`<input name="${k}" type="${type}" ${req===1?'required':''} autocomplete="off" spellcheck="false">`;return `<div class="field"><label>${label}</label>${el}</div>`}
function manageBranchesV67(){if(!canManageOffice()){alert('إضافة أسماء الفروع متاحة للمدير فقط.');return;}const name=prompt('اكتب اسم الفرع الجديد:');if(name===null)return;const v=name.trim();if(!v)return;db.branches=db.branches||[];if(db.branches.some(x=>x.toLocaleLowerCase('ar')===v.toLocaleLowerCase('ar'))){alert('اسم الفرع موجود بالفعل.');return;}db.branches.push(v);save().then?.(()=>{});render();alert('تمت إضافة الفرع.');}
function openForm(t){if(t==='income')window.editingIncomeIndexV951=null;const staffAllowed=isLimitedStaff()&&['case','announcement','task','enumeration'].includes(t);if(['client','case','announcement','task','enumeration'].includes(t)&&!canManageOffice()&&!staffAllowed){alert('هذه العملية غير متاحة لهذا الحساب.');return;}if(t==='income'&&!canManageOffice()){alert('تسجيل الوارد متاح للمدير فقط.');return;}formType=t;editingCaseIndex=null;editingEnumerationIndex=null;editingTaskIndex=null;editingAnnouncementIndex=null;let fs=fields[t];$('#modalTitle').textContent={client:'إضافة موكل',case:'إضافة قضية / جلسة',announcement:'تسجيل إعلان',task:'إضافة مهمة إدارية',enumeration:'إضافة رقم حصر',transaction:'إضافة حركة مالية',income:'تسجيل وارد'}[t];$('#formFields').innerHTML=fs.map(inputField).join('');$('#modal').classList.add('show')}
function addTaskForCourtV8(court){window.taskCourtPresetV8=court||'';openForm('task');const el=document.querySelector('#formFields [name="court"]');if(el)el.value=window.taskCourtPresetV8;const title=document.querySelector('#formFields [name="task"]');if(title)title.focus();}
function fillFormValues(x){
 const clients=Array.isArray(x?.clients)&&x.clients.length?x.clients:[x?.client].filter(Boolean);
 const opponents=Array.isArray(x?.opponents)&&x.opponents.length?x.opponents:[x?.opponent].filter(Boolean);
 if(formType==='case'){
  const cr=$('#caseClientRows'),or=$('#caseOpponentRows');
  if(cr){cr.innerHTML='';(clients.length?clients:['']).forEach((v,i)=>addCasePartyRowV104('client',v,i===0));}
  if(or){or.innerHTML='';(opponents.length?opponents:['']).forEach((v,i)=>addCasePartyRowV104('opponent',v,i===0));}
 }
 Object.entries(x||{}).forEach(([k,v])=>{if(['clients','opponents'].includes(k))return;const el=$(`#formFields [name="${k}"]`);if(el){if(k==='caseType'&&v&&!Array.from(el.options||[]).some(o=>o.value===String(v))){const legacy=document.createElement('option');legacy.value=String(v);legacy.textContent='قيمة قديمة: '+String(v);el.appendChild(legacy);}el.value=v??'';}});
}
window.addCasePartyRowV104=function(kind,value='',required=false){
 const isClient=kind==='client',root=document.getElementById(isClient?'caseClientRows':'caseOpponentRows');if(!root)return;
 const row=document.createElement('div');row.className='case-party-row';
 if(isClient){const input=document.createElement('input');input.name='clients[]';input.type='text';input.setAttribute('list','maktabyCaseClientListV11');input.required=!!required;input.maxLength=200;input.autocomplete='off';input.placeholder='اكتب اسم الموكل للبحث والاختيار';input.value=value||'';row.append(input);}
 else{const input=document.createElement('input');input.name='opponents[]';input.type='text';input.maxLength=200;input.autocomplete='off';input.placeholder='اسم الخصم';input.value=value||'';row.append(input);}
 const remove=document.createElement('button');remove.type='button';remove.className='btn light';remove.textContent='−';remove.title='إزالة الطرف';remove.setAttribute('aria-label','إزالة الطرف');remove.addEventListener('click',()=>{if(root.children.length>1)row.remove();else{const field=row.querySelector('select,input');if(field)field.value='';}});row.append(remove);root.append(row);
};

window.transferMisdemeanorToEnumerationV110=async function(i){
 if(!canManageOffice())return alert('ترحيل القضايا إلى أرقام الحصر متاح للإدارة فقط.');
 const c=db.cases[i];if(!c||c.archived)return;
 const clients=Array.isArray(c.clients)&&c.clients.length?c.clients:[c.client].filter(Boolean);
 const victim=clients[0]||'';const judgment=String(document.getElementById('decision_'+i)?.value||c.result||'').trim();
 if(String(c.caseType||'').trim()!=='جنح')return alert('هذا المسار مخصص لقضايا الجنح فقط.');
 if(String(c.clientRole||'').trim()!=='مجني عليه')return alert('يجب أن تكون صفة الموكل في القضية «مجني عليه».');
 if(!/حبس/.test(judgment))return alert('لا يظهر في منطوق الحكم لفظ «حبس». احفظ منطوق الحكم أولًا ثم أعد المحاولة.');
 const accused=(Array.isArray(c.opponents)&&c.opponents.length?c.opponents:[c.opponent].filter(Boolean)).join('، ');
 const enrollmentNumber=prompt('رقم الحصر المطلوب تسجيله:','');if(enrollmentNumber===null)return;if(!enrollmentNumber.trim())return alert('رقم الحصر مطلوب.');
 const prosecution=prompt('اسم النيابة:', '');if(prosecution===null)return;if(!prosecution.trim())return alert('اسم النيابة مطلوب.');
 const norm=v=>String(v||'').trim().replace(/\s+/g,'').toLocaleLowerCase('ar');
 if((db.enumerations||[]).some(x=>norm(x.enrollmentNumber)===norm(enrollmentNumber)&&norm(x.court)===norm(c.court)))return alert('رقم الحصر مسجل بالفعل للمحكمة نفسها. لم يتم الترحيل.');
 if(!confirm('تأكيد ترحيل القضية إلى أرقام الحصر؟\nسيتم إنشاء سجل حصر جديد وحذف القضية من الجلسات المفتوحة مع الاحتفاظ ببيانات الحكم والقضية داخل سجل الحصر.'))return;
 const rec={accused,caseNumber:c.number||'',enrollmentNumber:enrollmentNumber.trim(),court:c.court||'',prosecution:prosecution.trim(),lastSessionDate:c.judgmentSessionDate||c.date||today(),lastQuestionDate:'',victim,sourceCaseId:c.caseId||c.id||'',caseType:'جنح',clientRole:'مجني عليه',judgmentText:judgment,judgmentDate:today(),transferredAt:new Date().toISOString(),transferredBy:currentUser?.name||''};
 const oldIndex=db.cases.indexOf(c);db.enumerations=db.enumerations||[];db.enumerations.push(rec);db.cases.splice(oldIndex,1);
 try{localStorage.setItem(STORAGE_KEY,JSON.stringify(db));await saveCloudState({persistLocal:false});setCloudStatus('تم ترحيل القضية ومزامنتها');render();alert('تم ترحيل القضية إلى أرقام الحصر بنجاح.');}catch(e){db.enumerations=db.enumerations.filter(x=>x!==rec);db.cases.splice(oldIndex,0,c);try{localStorage.setItem(STORAGE_KEY,JSON.stringify(db));}catch(_){}alert('تعذر تأكيد حفظ الترحيل: '+(e.message||e)+'\nتمت استعادة القضية محليًا. أعد تحميل البيانات قبل إعادة المحاولة لتجنب التكرار.');}
};
function editCaseV67(i){if(!canManageOffice()&&!isLimitedStaff())return;const x=db.cases[i];if(!x)return;openForm('case');editingCaseIndex=i;fillFormValues(x);}
window.deleteEnumerationV10=async function(i){if(!canManageOffice())return;const x=db.enumerations[i];if(!x)return;if(!confirm('تأكيد حذف رقم الحصر '+(x.enrollmentNumber||'')+' للمتهم '+(x.accused||'')+'؟ لا يمكن التراجع عن الحذف.'))return;const snapshot=db.enumerations[i];db.enumerations.splice(i,1);try{await save();const {error:auditError}=await sb.from('office_audit_logs').insert({actor_id:currentUser?.id,actor_name:currentUser?.name||'مدير المكتب',action:'حذف',entity_type:'رقم حصر',entity_label:String(snapshot.enrollmentNumber||snapshot.caseNumber||snapshot.accused||'سجل رقم حصر'),details:{accused:snapshot.accused||'',caseNumber:snapshot.caseNumber||'',enrollmentNumber:snapshot.enrollmentNumber||'',court:snapshot.court||''}});if(auditError)throw new Error('تم حفظ الحذف، لكن تعذر تسجيله في سجل النشاط: '+auditError.message);alert('تم حذف سجل رقم الحصر وتسجيل العملية في سجل النشاط.');}catch(e){db.enumerations.splice(i,0,snapshot);try{await save();}catch(rollbackError){console.error('Enumeration delete rollback failed',rollbackError);}alert('لم يكتمل الحذف بأمان: '+(e.message||e));}};
function editEnumeration(i){if(!canManageOffice())return;const x=db.enumerations[i];if(!x)return;openForm('enumeration');editingEnumerationIndex=i;fillFormValues(x);}
function recordTaskHistoryV106(task,action,changes={},actor=currentUser?.name||'غير محدد'){
 if(!task)return;task.history=Array.isArray(task.history)?task.history:[];
 task.history.push({at:new Date().toISOString(),date:today(),actor,action,changes:JSON.parse(JSON.stringify(changes||{}))});
 if(task.history.length>100)task.history=task.history.slice(-100);
}
function taskChangeSummaryV106(before,after){const keys=['task','assignee','date','priority','status','completionNote','notes','client','court'];const out={};keys.forEach(k=>{if(String(before?.[k]??'')!==String(after?.[k]??''))out[k]={from:before?.[k]??'',to:after?.[k]??''};});return out;}

function archiveCompletedTaskV109(task,sourceIndex,actor=currentUser?.name||'الإدارة'){
 const api=window.MAKTABY_TASK_ARCHIVE_109;
 if(!api||typeof api.archiveCompletedTask!=='function')throw new Error('وحدة أرشفة المهام غير جاهزة.');
 return api.archiveCompletedTask(task,sourceIndex,{db,today,ensureTaskIdentity:ensureTaskIdentityV10,recordTaskHistory:recordTaskHistoryV106,isCompleted:taskStatusIsCompletedV10,actor});
}

function editTask(i){if(!canManageOffice()&&!isLimitedStaff())return;const x=db.tasks[i];if(!x)return;openForm('task');editingTaskIndex=i;fillFormValues(x);}
async function completeAdminTaskV745(i){
 if(!canManageOffice())return;
 const x=db.tasks[i];if(!x)return;
 const defaultName=currentUser?.name||'الإدارة';
 const employee=prompt('من الموظف الذي أنجز هذه المهمة؟\nاكتب الاسم كما تريد ظهوره في تقرير الإنجازات:',x.completedBy||x.assignee||defaultName);
 if(employee===null)return;
 if(!employee.trim()){alert('يجب تحديد اسم الموظف الذي أنجز المهمة.');return;}
 const note=prompt('اكتب ما تم إنجازه في هذه المهمة:',x.completionNote||x.notes||'');
 if(note===null)return;
 const before={...x};x.status='تم التنفيذ';x.completionDate=today();x.completionNote=note.trim();x.completedBy=employee.trim();
 recordTaskHistoryV106(x,'إنهاء واعتماد مباشر',taskChangeSummaryV106(before,x),defaultName);
 archiveCompletedTaskV109(x,i,defaultName);
 localStorage.setItem(STORAGE_KEY,JSON.stringify(db));render();
 try{await saveOperationalStateV10();setCloudStatus('تم إنهاء المهمة وأرشفتها ومزامنتها');alert('تم إنهاء المهمة وأرشفتها وتسجيل الإنجاز باسم '+employee.trim()+'.');}
 catch(e){setCloudStatus('تم الحفظ محليًا — المزامنة معلقة');alert('تم نقل المهمة للأرشيف محليًا، لكن لم يتأكد حفظها على السحابة: '+(e.message||e)+'\nلا تكرر إنهاء المهمة. أعد المزامنة بعد استقرار الاتصال.');}
}

function editAnnouncement(i){if(!canManageOffice()&&!isLimitedStaff())return;const x=db.announcements[i];if(!x)return;openForm('announcement');editingAnnouncementIndex=i;fillFormValues(x);}
function closeModal(){
 $('#modal').classList.remove('show');
 // Apply one deferred cloud refresh only after the form has been closed/saved.
 if(window.__maktabyCloudRefreshPending){window.__maktabyCloudRefreshPending=false;setTimeout(()=>refreshCloud(),250);}
}
function editClient(i){if(!canManageOffice()){alert('ليس لديك صلاحية تعديل بيانات الموكل.');return;}const c=db.clients[i];if(!c)return;const oldName=c.name;const name=prompt('اسم الموكل',c.name||'');if(name===null)return;const phone=prompt('رقم الهاتف',c.phone||'');if(phone===null)return;const phone2=prompt('رقم هاتف إضافي',c.phone2||'');if(phone2===null)return;c.name=name.trim();c.phone=phone.trim();c.phone2=phone2.trim();db.cases.forEach(x=>{if(x.client===oldName)x.client=c.name});db.transactions.forEach(x=>{if(x.client===oldName)x.client=c.name});save()}
function archiveAnnouncement(i){const a=db.announcements[i];if(!a)return;a.delivered=true;a.status='تم الاستلام';a.receivedDate=a.receivedDate||today();a.receivedBy=a.receivedBy||currentUser?.name||'';a.archived=true;db.announcementArchive.push({...a,archiveDate:today()});db.announcements.splice(i,1);save()}
function updateAnnouncement(i,key,value){const a=db.announcements[i];if(!a)return;a[key]=value;if(key==='receivedDate'&&value){archiveAnnouncement(i);return;}if(key==='status'&&value==='تم الاستلام'){a.receivedDate=a.receivedDate||today();archiveAnnouncement(i);return;}save()}
function markAnnouncementReceived(i){if(!confirm('تأكيد أن الإعلان تم استلامه فعليًا؟'))return;archiveAnnouncement(i)}
function requestAnnouncementReceived(i){const a=db.announcements[i];if(!a)return;if(!confirm('إرسال طلب إثبات استلام هذا الإعلان للمدير/مديرة المكتب؟'))return;submitApprovalRequest('announcement_received',{client:a.client,number:a.number,receivedDate:today(),receivedBy:currentUser?.name||''})}
window.requestTaskCompletionV104=async function(i){if(!isLimitedStaff())return alert('هذا الإجراء متاح للموظف صاحب الصلاحية.');const task=db.tasks[i];if(!task)return;const note=prompt('اكتب ما تم إنجازه لإرساله للإدارة للمراجعة:',task.completionNote||'');if(note===null)return;if(!note.trim())return alert('بيان الإنجاز مطلوب.');const original={...task,_id:ensureTaskIdentityV10(task)};const ok=await submitApprovalRequest('task_update',{original,updated:{...original,status:'تم التنفيذ',completionDate:today(),completionNote:note.trim(),completedBy:currentUser?.name||''},completionRequest:true});if(ok){setCloudStatus('تم إرسال طلب إنهاء المهمة — بانتظار اعتماد الإدارة');}};
function archiveCase(i){const c=db.cases[i];if(!c)return;const judgmentDate=prompt('اكتب تاريخ جلسة الحكم (YYYY-MM-DD):',c.judgmentSessionDate||c.date||today());if(judgmentDate===null)return;const normalizedDate=String(judgmentDate).trim();const dateParts=normalizedDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);const dateCheck=dateParts?new Date(Date.UTC(Number(dateParts[1]),Number(dateParts[2])-1,Number(dateParts[3]))):null;if(!dateParts||dateCheck.getUTCFullYear()!==Number(dateParts[1])||dateCheck.getUTCMonth()!==Number(dateParts[2])-1||dateCheck.getUTCDate()!==Number(dateParts[3])){alert('من فضلك اكتب تاريخ جلسة الحكم صحيحًا بالصيغة YYYY-MM-DD.');return;}const judgmentText=prompt('اكتب منطوق الحكم بالتفصيل:',c.judgmentText||'');if(judgmentText===null)return;if(!String(judgmentText).trim()){alert('لا يمكن إنهاء الجلسة وأرشفتها دون تسجيل منطوق الحكم.');return;}if(!confirm('تأكيد إنهاء الجلسة ونقلها إلى الأرشيف؟\nسيتم حفظ جلسة الحكم ومنطوق الحكم مع بيانات القضية، ويمكن استرجاعها لاحقًا.'))return;c.judgmentSessionDate=normalizedDate;c.judgmentText=String(judgmentText).trim();c.archived=true;c.archiveDate=today();c.archivedBy=currentUser?.name||'مدير المكتب';db.caseArchive.push({...c});db.cases.splice(i,1);save();alert('تم إنهاء الجلسة وأرشفتها مع حفظ جلسة الحكم ومنطوق الحكم.');}
function restoreItem(type,i){if(type==='task'){const x=(db.taskArchive||[]).splice(i,1)[0];if(x){delete x.archivedAt;delete x.completionDate;delete x.completionNote;delete x.completedBy;delete x.approvedCompletionAt;delete x.approvedCompletionBy;x.status='مطلوب';db.tasks.push(x);}}else if(type==='announcement'){const a=db.announcementArchive.splice(i,1)[0];if(a){a.archived=false;a.delivered=false;a.status='قيد الإعلان';a.receivedDate='';delete a.archiveDate;db.announcements.push(a)}}else{const c=db.caseArchive.splice(i,1)[0];if(c){c.archived=false;delete c.archiveDate;db.cases.push(c)}}save()}
function viewHistory(i){const c=db.cases[i];if(!c)return;alert('سجل الجلسات للقضية '+(c.number||'')+'\n'+(c.history||[]).map(h=>`${h.date||'—'} | الرول: ${h.roll||'—'} | القرار: ${h.decision||'—'} | سبب التأجيل: ${h.reason||'—'}`).join('\n')+'\nالقرار الحالي: '+(c.result||'—')+'\nالجلسة الحالية: '+c.date)}
function completeSessionDecisionTaskV10(caseRow,decision){
 const caseId=String(caseRow?.caseId||caseRow?.id||'');if(!caseId)return false;
 const oldDate=String(caseRow.previousSession||caseRow.date||'');
 const task=(db.tasks||[]).find(t=>t&&t.source==='جلسات مطلوب قرارها'&&String(t.sourceCaseId||'')===caseId&&(!oldDate||String(t.sessionDate||'')===oldDate));
 if(!task)return false;
 task.status='تم التنفيذ';task.completionDate=today();task.completionNote=String(decision||'تم تحصيل قرار الجلسة وتحديث بياناتها').trim();task.completedBy=currentUser?.name||'الإدارة';
 recordTaskHistoryV106(task,'تحصيل قرار الجلسة',{decision:task.completionNote,nextSession:caseRow.date||''},currentUser?.name||'الإدارة');
 return archiveCompletedTaskV109(task,db.tasks.indexOf(task),currentUser?.name||'الإدارة');
}
function syncSessionRequiredTaskV10(caseRow){
 if(!caseRow)return;
 const text=String(caseRow.action||'').trim();
 if(!text)return; // Clearing the field never deletes an existing task.
 const caseId=String(caseRow.caseId||caseRow.id||'');
 if(!caseId)return;
 if(!Array.isArray(db.tasks))db.tasks=[];
 const sourceKey='session-required:'+caseId;
 const existing=db.tasks.find(t=>t&&t.sourceKey===sourceKey);
 const task={...(existing||{}),_id:existing?._id||('task-session-'+caseId),sourceKey,source:'الجلسات',sourceCaseId:caseId,client:caseRow.client||'',clients:Array.isArray(caseRow.clients)&&caseRow.clients.length?caseRow.clients:[caseRow.client].filter(Boolean),court:caseRow.court||'',caseNumber:caseRow.number||'',task:text,date:caseRow.date||today(),assignee:caseRow.assignee||currentUser?.name||'',status:existing?.status||'مطلوب',createdAt:existing?.createdAt||new Date().toISOString()};
 if(existing)Object.assign(existing,task);else db.tasks.push(task);
}
$('#form').onsubmit=e=>{e.preventDefault();let obj=Object.fromEntries(new FormData(e.target).entries());if(formType==='case'){const selectedClientInputs=[...e.target.querySelectorAll('[name="clients[]"]')];const selectedClients=selectedClientInputs.map(el=>String(el.value||'').trim()).filter(Boolean);const normalizeClientPick=v=>String(v||'').normalize('NFKC').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[\s\-ـ]+/g,' ').trim().toLocaleLowerCase('ar');const unknownClient=selectedClients.find(n=>!(db.clients||[]).some(c=>normalizeClientPick(c.name)===normalizeClientPick(n)));if(unknownClient){alert('اسم الموكل «'+unknownClient+'» غير موجود في ملفات العملاء. اختر الاسم من الاقتراحات أو أضف الموكل أولاً من صفحة العملاء.');const bad=selectedClientInputs.find(el=>normalizeClientPick(el.value)===normalizeClientPick(unknownClient));bad?.focus();return;}const selectedOpponents=[...e.target.querySelectorAll('[name="opponents[]"]')].map(el=>String(el.value||'').trim()).filter(Boolean);obj.clients=[...new Set(selectedClients)];obj.client=obj.clients[0]||'';obj.opponents=[...new Set(selectedOpponents)];obj.opponent=obj.opponents[0]||'';}const limited=isLimitedStaff();if(formType==='announcement'){obj.delivered=!!obj.receivedDate;obj.archived=!!obj.receivedDate;obj.status=obj.receivedDate?'تم الاستلام':'قيد الإعلان';}if(formType==='case'){const existingCase=Number.isInteger(editingCaseIndex)?db.cases[editingCaseIndex]:null;obj.caseId=existingCase?(existingCase.caseId||existingCase.id||('case-'+(globalThis.crypto?.randomUUID?.()||Date.now()))):(obj.caseId||('case-'+(globalThis.crypto?.randomUUID?.()||Date.now())));obj.result=obj.result||'';obj.history=Array.isArray(obj.history)?obj.history:(Array.isArray(existingCase?.history)?existingCase.history:[]);if(!obj.clients?.length&&existingCase?.client)obj.clients=Array.isArray(existingCase.clients)&&existingCase.clients.length?existingCase.clients:[existingCase.client];obj.archived=false;}if(formType==='expense'){(async()=>{try{const selected=String(obj.client||'').trim();const normClientName=v=>String(v||'').trim().replace(/\s+/g,' ').toLocaleLowerCase('ar');const officeGeneral=normClientName(selected)==='مصروفات عامة';const chosenClient=!officeGeneral?(db.clients||[]).find(c=>c&&normClientName(c.name)===normClientName(selected)):null;if(!officeGeneral&&!chosenClient)throw new Error('الاسم غير مسجل في العملاء. اكتب اسمًا مطابقًا لعميل موجود أو اختر «مصروفات عامة».');const {data:{user}}=await sb.auth.getUser();if(!user?.id)throw new Error('انتهت جلسة الدخول؛ سجل الدخول مرة أخرى.');const payload={client_name:officeGeneral?'مصروفات عامة':String(chosenClient.name).trim(),expense_type:obj.category,description:obj.title+(obj.notes?' | '+obj.notes:''),amount:Number(obj.amount),expense_date:obj.date||today(),employee_id:user.id,employee_name:currentUser.name,approval_status:'pending'};if(!Number.isFinite(payload.amount)||payload.amount<=0)throw new Error('أدخل مبلغًا صحيحًا أكبر من صفر.');const {error}=await sb.from('expenses').insert(payload);if(error)throw error;closeModal();await loadCloudState();alert('تم تسجيل المصروف على السحابة بنجاح.');}catch(err){alert('تعذر تسجيل المصروف: '+err.message);}})();return;}if(formType==='income'){if(!canManageOffice()){alert('تسجيل الوارد متاح للمدير أو مديرة المكتب فقط.');return;}obj.kind='وارد';obj.enteredBy=currentUser?.name||'';const normNo=v=>String(v||'').trim().replace(/\s+/g,'').toLocaleLowerCase('ar');const n=normNo(obj.enrollmentNumber);if(n&&db.transactions.some((x,i)=>i!==window.editingIncomeIndexV951&&x.kind==='وارد'&&!x.voidedAt&&normNo(x.enrollmentNumber)===n)){alert('رقم الحصر مسجل بالفعل في الوارد. راجع السجل الموجود بدل إنشاء حركة مكررة.');return;}if(Number.isInteger(window.editingIncomeIndexV951)&&db.transactions[window.editingIncomeIndexV951]){db.transactions[window.editingIncomeIndexV951]={...db.transactions[window.editingIncomeIndexV951],...obj};window.editingIncomeIndexV951=null;}else db.transactions.push({...obj,id:obj.id||('income-'+(globalThis.crypto?.randomUUID?.()||Date.now()))});closeModal();save();return;}if(formType==='transaction'){if(!canManageOffice()){alert('إدارة الحركات المالية متاحة للمدير أو مديرة المكتب فقط.');return;}obj.enteredBy=currentUser?.name||'';}if(formType==='task'&&canManageOffice()&&taskStatusIsCompletedV10(obj.status)){obj.status='تم التنفيذ';obj.completionDate=obj.completionDate||today();obj.completionNote=obj.completionNote||obj.notes||'';obj.completedBy=obj.completedBy||obj.assignee||currentUser?.name||'غير محدد';}if(limited&&formType==='task'){const original=editingTaskIndex!==null?{...db.tasks[editingTaskIndex]}:null;obj._id=original?original._id||('task-'+editingTaskIndex+'-'+String(original.date||'')):('task-'+Date.now()+'-'+Math.random().toString(36).slice(2,7));if(original&&taskStatusIsCompletedV10(obj.status)){obj.status='تم التنفيذ';obj.completionDate=obj.completionDate||today();obj.completionNote=String(obj.completionNote||obj.notes||'').trim();obj.completedBy=currentUser?.name||'';if(!obj.completionNote){alert('اكتب بيان ما تم إنجازه قبل إرسال طلب الإنهاء.');return;}submitApprovalRequest('task_update',{original,updated:obj,completionRequest:true});closeModal();return;}if(original)obj.status=original.status||'مطلوب';submitApprovalRequest(original?'task_update':'task_create',{original,updated:obj});closeModal();return;}if(limited&&formType==='enumeration'){submitApprovalRequest('enumeration_create',{record:obj});closeModal();return;}if(limited&&formType==='announcement'){const original=editingAnnouncementIndex!==null?{...db.announcements[editingAnnouncementIndex]}:null;if(original)submitApprovalRequest('announcement_update',{original,updated:obj});else{obj.delivered=false;obj.archived=false;obj.receivedDate='';obj.receivedBy='';obj.status='بانتظار الاعتماد';submitApprovalRequest('announcement_create',{record:obj});}closeModal();return;}if(limited&&formType==='case'){if(editingCaseIndex!==null){submitApprovalRequest('session_record_update',{caseId:db.cases[editingCaseIndex].caseId||db.cases[editingCaseIndex].id||'',original:{...db.cases[editingCaseIndex]},updated:{...obj,caseId:db.cases[editingCaseIndex].caseId||db.cases[editingCaseIndex].id||('case-'+(globalThis.crypto?.randomUUID?.()||Date.now()))}});}else{obj.history=[];obj.archived=false;submitApprovalRequest('session_create',{record:obj});}closeModal();return;}if(formType==='case'&&editingCaseIndex!==null){const old=db.cases[editingCaseIndex];const history=Array.isArray(old.history)?old.history.slice():[];if(old.date&&obj.date&&old.date!==obj.date){history.push({date:old.date,roll:String(old.roll||'').trim(),subject:old.subject||'',circuit:old.circuit||'',venue:old.venue||'',decision:old.result||'تعديل بيانات الجلسة',reason:'تم تعديل تاريخ الجلسة من شاشة تعديل البيانات',savedAt:today()});if(obj.date!==old.date)obj.roll='';}db.cases[editingCaseIndex]={...old,...obj,history};editingCaseIndex=null;}else if(formType==='announcement'&&obj.receivedDate){db.announcementArchive.push({...obj,archiveDate:today()});}else if(formType==='enumeration'&&editingEnumerationIndex!==null){const oldEnumeration=db.enumerations[editingEnumerationIndex];db.enumerations[editingEnumerationIndex]={...oldEnumeration,...obj,_maktabyId:oldEnumeration._maktabyId||('enum-'+encodeURIComponent(enumerationLegacyKey(oldEnumeration)).slice(0,180)),_lastEditedAt:new Date().toISOString(),_lastEditedBy:currentUser?.name||''};editingEnumerationIndex=null;}else if(formType==='task'&&editingTaskIndex!==null){const taskIndex=editingTaskIndex,oldTask=db.tasks[taskIndex];const updatedTask={...oldTask,...obj,_id:ensureTaskIdentityV10(oldTask)};recordTaskHistoryV106(updatedTask,'تعديل',taskChangeSummaryV106(oldTask,updatedTask));if(taskStatusIsCompletedV10(updatedTask.status)){updatedTask.status='تم التنفيذ';updatedTask.completionDate=updatedTask.completionDate||today();updatedTask.completionNote=updatedTask.completionNote||updatedTask.notes||'';updatedTask.completedBy=updatedTask.completedBy||updatedTask.assignee||currentUser?.name||'غير محدد';archiveCompletedTaskV109(updatedTask,taskIndex,currentUser?.name||'الإدارة');}else db.tasks[taskIndex]=updatedTask;editingTaskIndex=null;}else if(formType==='announcement'&&editingAnnouncementIndex!==null){db.announcements[editingAnnouncementIndex]={...db.announcements[editingAnnouncementIndex],...obj};editingAnnouncementIndex=null;}else{if(formType==='task'){obj._id=ensureTaskIdentityV10(obj);obj.priority=obj.priority||'عادية';obj.history=Array.isArray(obj.history)?obj.history:[];recordTaskHistoryV106(obj,'إنشاء',{task:obj.task,assignee:obj.assignee,date:obj.date,priority:obj.priority,status:obj.status});}if(formType==='case'&&editingCaseIndex===null){const _nk=String(obj.number||'').trim().toLowerCase(),_ck=String(obj.court||'').trim().toLowerCase();if(_nk){const _dup=(db.cases||[]).find(c=>!c.archived&&String(c.number||'').trim().toLowerCase()===_nk&&String(c.court||'').trim().toLowerCase()===_ck);if(_dup){alert('القضية رقم '+String(obj.number)+' مسجلة بالفعل في '+(obj.court||'نفس المحكمة')+' — لم يتم إنشاء نسخة مكررة.');return;}}}db[{client:'clients',case:'cases',announcement:'announcements',task:'tasks',enumeration:'enumerations',transaction:'transactions'}[formType]].push(obj);if(formType==='task'&&taskStatusIsCompletedV10(obj.status)){obj.status='تم التنفيذ';obj.completionDate=obj.completionDate||today();obj.completionNote=obj.completionNote||obj.notes||'';obj.completedBy=obj.completedBy||obj.assignee||currentUser?.name||'غير محدد';archiveCompletedTaskV109(obj,db.tasks.length-1,currentUser?.name||'الإدارة');}}if(formType==='case'){const savedCase=editingCaseIndex===null?db.cases.find(c=>String(c.caseId||'')===String(obj.caseId||'')):null;syncSessionRequiredTaskV10(savedCase||db.cases.find(c=>String(c.caseId||c.id||'')===String(obj.caseId||''))||obj);}const operationalForm=['task','case'].includes(formType);closeModal();if(operationalForm){try{render()}catch(_){}saveOperationalStateQueued().then(()=>setCloudStatus('تم حفظ البيانات التشغيلية ومزامنتها')).catch(err=>{setCloudStatus('لم تُحفظ على السحابة — إعادة المحاولة تلقائيًا');alert('لم تُحفظ البيانات على السحابة: '+(err.message||err)+'\nالسجل ظاهر على شاشتك ولم يُفقد، وسيُعاد الحفظ تلقائيًا. لا تعده من جديد.');scheduleOperationalRetry();});}else save()};
window.openSessionDocumentsV104=function(i){
 const c=db.cases[i];if(!c)return;if(!canManageOffice())return alert('إنشاء وحفظ المحررات القانونية متاح للمدير أو مديرة المكتب فقط.');
 const types=['إعادة إعلان','إعلان بالحكم','طلب شهادة بعدم حدوث استئناف','إعلان دعوى','إنذار'];
 const choice=prompt('اختر نوع المحرر بكتابة الرقم:\n'+types.map((x,n)=>(n+1)+'- '+x).join('\n'),'1');if(choice===null)return;const n=Number(choice);if(!Number.isInteger(n)||n<1||n>types.length)return alert('اختيار غير صحيح.');
 const kind=types[n-1],clients=(Array.isArray(c.clients)&&c.clients.length?c.clients:[c.client]).filter(Boolean).join('، '),opponents=(Array.isArray(c.opponents)&&c.opponents.length?c.opponents:[c.opponent]).filter(Boolean).join('، ');
 let body=`إنه في يوم ........ الموافق .. / .. / ....
بناءً على طلب السيد/ ${clients||'................'}
ومحله المختار مكتب الأستاذ/ هاني شحاتة المحامي.
أنا ........ محضر محكمة ........ قد انتقلت وأعلنت: ${opponents||'................'}

وذلك بشأن الدعوى رقم ${c.number||'........'} لسنة ........ أمام ${c.court||'........'}، والمحدد لنظرها جلسة ${c.date||'........'}.

${kind==='طلب شهادة بعدم حدوث استئناف'?'لذلك نلتمس استخراج شهادة تفيد ما إذا كان قد تم استئناف الحكم من عدمه، وذلك عن الحكم الصادر في الدعوى المشار إليها.':'وأعلنته بالآتي: '+(kind==='إعلان بالحكم'?'بمنطوق الحكم الصادر في الدعوى المشار إليها، مع التنبيه بما يترتب على ذلك قانونًا.':kind==='إعادة إعلان'?'إعادة إعلانه بصحيفة الدعوى/الإجراء السابق وفقًا للقانون.':'بمضمون الإعلان الموضح أعلاه.')}

ولأجل العلم،،،`;
 const edited=prompt('راجع النص وعدّله قبل الحفظ والطباعة:',body);if(edited===null)return;if(!edited.trim())return alert('لا يمكن حفظ محرر فارغ.');
 c.sessionDocuments=Array.isArray(c.sessionDocuments)?c.sessionDocuments:[];const doc={id:'session-doc-'+(globalThis.crypto?.randomUUID?.()||Date.now()),kind,body:edited,createdAt:new Date().toISOString(),createdBy:currentUser?.name||''};c.sessionDocuments.push(doc);save();
 // Same-page hidden print frame: avoids popup blockers and keeps the case screen open.
 const previous=document.getElementById('maktabySessionDocPrintFrame');if(previous)previous.remove();
 const frame=document.createElement('iframe');frame.id='maktabySessionDocPrintFrame';frame.title='معاينة وطباعة المحرر';frame.setAttribute('aria-hidden','true');frame.style.cssText='position:fixed;left:0;bottom:0;width:1px;height:1px;border:0;opacity:0;pointer-events:none';document.body.appendChild(frame);
 const printDoc=frame.contentDocument||frame.contentWindow.document;printDoc.open();printDoc.write('<!doctype html><html lang=\"ar\" dir=\"rtl\"><head><meta charset=\"utf-8\"><title>'+esc(kind)+' — مكتبي للمحاماة</title><style>@page{size:A4;margin:18mm}body{font-family:Tahoma,Arial;line-height:2.1;margin:0;color:#111}header{text-align:center;border-bottom:2px solid #b38a43;padding:0 0 12px;margin-bottom:22px}header h2{margin:0;color:#17324f}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:16px/2 Tahoma,Arial;margin:0}</style></head><body><header><h2>مكتبي للمحاماة</h2><div>مكتب هاني شحاتة للمحاماة والاستشارات القانونية</div></header><pre>'+esc(edited)+'</pre></body></html>');printDoc.close();
 let printed=false;const printNow=()=>{if(printed||!frame.isConnected)return;printed=true;try{frame.contentWindow.focus();frame.contentWindow.print();}catch(err){alert('تم حفظ المحرر، لكن تعذرت الطباعة: '+(err.message||err));}};frame.onload=()=>setTimeout(printNow,120);setTimeout(printNow,500);frame.contentWindow?.addEventListener?.('afterprint',()=>setTimeout(()=>frame.remove(),800),{once:true});
};
function table(headers,rows){const rowHtml=typeof rows==='string'?rows:(Array.isArray(rows)?rows.join(''):'');return `<div style="overflow:auto"><table><thead><tr>${headers.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rowHtml||`<tr><td colspan="${headers.length}" class="empty">لا توجد بيانات مسجلة بعد</td></tr>`}</tbody></table></div>`}
let archiveSearchQuery='';
function archiveSearchNorm(v){return String(v??'').toLocaleLowerCase('ar').replace(/[\u064B-\u065F\u0670]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').trim();}
function archiveFilterRows(list){const q=archiveSearchNorm(archiveSearchQuery);return (list||[]).map((item,index)=>({item,index})).filter(({item})=>!q||archiveSearchNorm(Object.values(item||{}).flatMap(v=>Array.isArray(v)?v.map(z=>typeof z==='object'?JSON.stringify(z):z):[typeof v==='object'&&v!==null?JSON.stringify(v):v]).join(' ')).includes(q));}
function archiveApplySearch(){const el=document.getElementById('archiveSearchInput');archiveSearchQuery=el?el.value:'';render();}
window.selectCaseCompactV10=function(i){window.caseCompactSelectedIndex=Number(i);render();};
window.setCaseCompactTabV10=function(tab,button){const host=button?.closest('.v109-detail');if(!host)return;host.querySelectorAll('.v109-tabs button').forEach(b=>b.classList.toggle('active',b===button));};
function render(){if(document.querySelector('#modal.show'))return;let t=tasks();let pending=t.filter(x=>!taskStatusIsCompletedV10(x.status));let counts=[db.clients.length,db.cases.length,db.announcements.filter(a=>!a.delivered&&!a.archived).length,pending.length];let html='';if(page==='dashboard'){const upcoming=db.cases.filter(c=>!c.archived&&c.date>=today()).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,4);const recent=[...pending.slice().sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))).slice(0,5)];const fmt=n=>Number(n||0).toLocaleString('en-US');const day=new Date().toLocaleDateString('ar-EG',{weekday:'long',day:'numeric',month:'long',year:'numeric'});const shortcuts=[['العملاء','clients','👥'],['العملاء المحتملين','crm','🔎'],['القضايا والجلسات','cases','⚖️'],['المصروفات','accounts','🪙'],['الرواتب والبونص','employees','🎁'],['التقارير','reports','📄']].filter(x=>x[1]!=='crm'||canManageOffice());html=`<section class="welcome-hero"><div class="hero-copy"><div class="hero-kicker">MAKTABY PRO 10</div><h1>مرحباً بك في</h1><strong>مكتبي للمحاماة</strong><p>مع MAKTABY PRO 10 ... تعمل معاً لنجاح أكبر</p></div><div class="hero-emblem"><img src="assets/maktaby-approved-logo.webp" alt="شعار مكتبي للمحاماة"></div></section><div class="dashboard-date">${esc(day)} <span>·</span> إدارة ذكية لمكتب قانوني أكثر كفاءة</div><div class="stats dashboard-stats">${[['إجمالي المصروفات',fmt((db.transactions||[]).filter(x=>x.kind==='منصرف'&&!x.voidedAt).reduce((a,x)=>a+Number(x.amount||0),0)+(db.cloudExpenses||[]).filter(x=>x.approvalStatus==='approved').reduce((a,x)=>a+Number(x.amount||0),0)),'🪙','teal'],['جلسة قادمة',upcoming.length,'🗓️','orange'],['عميل موكل',db.clients.length,'👨‍👩‍👧','purple'],...(canManageOffice()?[['عميل محتمل', (typeof crmState!=='undefined'&&crmState.loaded&&Array.isArray(crmState.rows))?crmState.rows.filter(x=>!['تم التعاقد','مؤرشف'].includes(x.lead_status)).length:'—','👥','blue']]:[]),['قضايا جديدة',db.cases.filter(c=>!c.archived).length,'📈','green']].map(x=>`<div class="card dash-stat ${x[3]}"><div class="dash-stat-icon">${x[2]}</div><div class="dash-stat-value">${x[1]}</div><div class="dash-stat-label">${x[0]}</div><small>بيانات المكتب الحالية</small></div>`).join('')}</div><div class="dashboard-lower"><section class="panel dashboard-panel"><h3>⚡ أدوات سريعة</h3><div class="quick-grid">${shortcuts.map(x=>`<button class="quick-tile" onclick="page='${x[1]}';render()"><span>${x[2]}</span><b>${x[0]}</b></button>`).join('')}</div></section><section class="panel dashboard-panel"><h3>▦ المهام القادمة</h3>${upcoming.length?upcoming.map(c=>`<div class="dash-row"><span class="row-icon">⚖️</span><div><b>${esc(c.client||'جلسة قضية رقم '+(c.number||'—'))}</b><small>${esc(c.number||'')} · ${esc(c.court||'')}</small></div><time>${esc(c.date||'')}</time></div>`).join(''):'<div class="empty">لا توجد جلسات قادمة مسجلة.</div>'}</section><section class="panel dashboard-panel recent-panel"><h3>◷ آخر الأنشطة والمتابعات</h3>${recent.length?recent.map(x=>`<div class="dash-row"><span class="row-icon">${x.status==='متأخر'?'⚠️':'🟢'}</span><div><b>${esc(x.task||'مهمة مكتبية')}</b><small>${esc(x.client||'—')} · ${esc(x.court||'')}</small></div><time>${esc(x.date||'')}</time></div>`).join(''):'<div class="empty">لا توجد أنشطة مسجلة للعرض.</div>'}</section></div>`}
if(page==='clients')html=`<div class="pagehead"><div><h1>العملاء</h1><div class="sub">بيانات التواصل والملفات المرتبطة بالموكل.</div></div>${canManageOffice()?'<button class="btn goldbtn" onclick="openForm(\'client\')">+ إضافة موكل</button>':''}</div>${table(['اسم الموكل','الهاتف','هاتف إضافي','عدد القضايا','تعديل'],db.clients.map(c=>`<tr><td>${esc(c.name)}</td><td>${esc(c.phone||'—')}</td><td>${esc(c.phone2||'—')}</td><td>${db.cases.filter(x=>x.client===c.name).length}</td><td>${canManageOffice()?`<button class=\"btn light\" onclick=\"editClient(${db.clients.indexOf(c)})\">تعديل</button>`:'—'}</td></tr>`))}`;
if(page==='cases'){
 const q=(window.caseSearch||'').trim().toLocaleLowerCase('ar');
 const allCaseRows=db.cases.filter(c=>!c.archived&&(!q||[c.client,(c.clients||[]).join(' '),c.opponent,(c.opponents||[]).join(' '),c.number,c.subject,c.court,c.circuit,c.caseType].some(v=>String(v||'').toLocaleLowerCase('ar').includes(q)))).slice().sort((a,b)=>{
   const ap=isPendingDecisionSessionV10(a)?0:1,bp=isPendingDecisionSessionV10(b)?0:1;
   return ap-bp||String(a.date||'').localeCompare(String(b.date||''))||String(a.client||'').localeCompare(String(b.client||''),'ar');
 });
 const pendingDecisionRows=allCaseRows.filter(isPendingDecisionSessionV10);
 const selectedIndex=allCaseRows.length?(allCaseRows.some(c=>db.cases.indexOf(c)===Number(window.caseCompactSelectedIndex))?Number(window.caseCompactSelectedIndex):db.cases.indexOf(allCaseRows[0])):-1;
 const selectedCase=selectedIndex>=0?db.cases[selectedIndex]:null;
 window.caseCompactSelectedIndex=selectedIndex;
 const caseStatus=c=>isPendingDecisionSessionV10(c)?'<span class="v109-status late">مطلوب قرار</span>':(String(c.date||'')<today()?'<span class="v109-status late">متأخرة</span>':(String(c.date||'')===today()?'<span class="v109-status today">اليوم</span>':'<span class="v109-status upcoming">قادمة</span>'));
 const compactRows=allCaseRows.map(c=>{const i=db.cases.indexOf(c);return `<tr class="${i===selectedIndex?'v109-selected':''}" onclick="selectCaseCompactV10(${i})"><td><b>${esc((Array.isArray(c.clients)&&c.clients.length?c.clients:[c.client]).filter(Boolean).join('، ')||'—')}</b><small>${esc((Array.isArray(c.opponents)&&c.opponents.length?c.opponents:[c.opponent]).filter(Boolean).join('، ')||'')}</small></td><td>${esc(c.number||'—')}</td><td>${esc(c.subject||c.caseType||'—')}</td><td>${esc(c.court||'—')}<small>${esc(c.circuit||'')}</small></td><td><b>${esc(c.date||'—')}</b></td><td>${esc(c.roll||'—')}</td><td>${caseStatus(c)}</td><td><button class="v109-row-action" type="button" onclick="event.stopPropagation();selectCaseCompactV10(${i})">عرض</button></td></tr>`;});
 const detail=selectedCase?`<section class="v109-detail panel"><div class="v109-detail-head"><div><h3>تفاصيل القضية والجلسة</h3><div class="sub">${esc(selectedCase.client||'—')} · ${esc(selectedCase.number||'بدون رقم دعوى')} · ${esc(selectedCase.subject||selectedCase.caseType||'')}</div></div><div class="v109-detail-actions"><button class="btn light" onclick="openCaseTimeline109(${selectedIndex})">◷ الخط الزمني</button><button class="btn light" onclick="openSessionDocumentsV104(${selectedIndex})">المحررات والإعلانات (${(selectedCase.sessionDocuments||[]).length})</button><button class="btn light" onclick="sendCaseWhatsAppV10(${selectedIndex})">واتساب الموكل</button><button class="btn light" onclick="viewHistory(${selectedIndex})">سجل الجلسات</button>${canManageOffice()?`<button class="btn light" onclick="editCaseV67(${selectedIndex})">تعديل البيانات</button>`:''}</div></div><div class="v109-tabs"><button class="active" type="button" onclick="setCaseCompactTabV10('session',this)">بيانات الجلسة</button><button type="button" onclick="viewHistory(${selectedIndex})">الجلسات السابقة</button><button type="button" onclick="openCaseTimeline109(${selectedIndex})">الخط الزمني</button><button type="button" onclick="openSessionDocumentsV104(${selectedIndex})">المحررات والإعلانات</button><button type="button" onclick="sendCaseWhatsAppV10(${selectedIndex})">واتساب الموكل</button></div><div class="v109-detail-grid"><div><label>تاريخ الجلسة الحالية</label><strong>${esc(selectedCase.date||'—')}</strong><label>المحكمة والدائرة</label><strong>${esc(selectedCase.court||'—')} — ${esc(selectedCase.circuit||'—')}</strong><label>مكان الانعقاد</label><strong>${esc(selectedCase.venue||'—')}</strong><label>نوع الدعوى والخصم</label><strong>${esc(selectedCase.caseType||'—')} — ${esc((selectedCase.opponents||[selectedCase.opponent]).filter(Boolean).join('، ')||'—')}</strong></div><div class="v109-edit-fields"><label for="roll_${selectedIndex}">رول الجلسة</label><input id="roll_${selectedIndex}" type="text" maxlength="80" value="${esc(selectedCase.roll||'')}" placeholder="رقم الرول"><label for="decision_${selectedIndex}">قرار الجلسة / المنطوق</label><textarea id="decision_${selectedIndex}" rows="2" placeholder="اكتب القرار أو المنطوق">${esc(selectedCase.result||'')}</textarea><label for="reason_${selectedIndex}">سبب التأجيل</label><input id="reason_${selectedIndex}" type="text" value="${esc(selectedCase.adjournment||'')}" placeholder="سبب التأجيل"><label for="next_${selectedIndex}">تحديد الجلسة الجديدة</label><input id="next_${selectedIndex}" type="date" aria-label="تاريخ الجلسة الجديدة بعد الحالية"><div class="v109-save-row">${(canManageOffice()||isEmployee())?`<button class="btn goldbtn" onclick="saveSessionUpdate(${selectedIndex})">${isEmployee()?'إرسال للاعتماد':'حفظ القرار وترحيل الجلسة'}</button>`:''}${canManageOffice()?`<button class="btn light" onclick="archiveCase(${selectedIndex})">ترحيل إلى الأرشيف</button>`:''}</div></div></div></section>`:'<section class="panel empty">لا توجد قضايا مطابقة للبحث.</section>';
 html=`<div class="pagehead v109-pagehead"><div><h1>القضايا والجلسات</h1><div class="sub">لوحة مختصرة تعرض موقف كل جلسة، وتفتح تفاصيل القضية عند اختيارها دون ازدحام الشاشة.</div></div>${canManageOffice()||canRequestSessions()?`<button class="btn goldbtn" onclick="openForm('case')">${canManageOffice()?'+ إضافة قضية / جلسة':'طلب إضافة قضية / جلسة'}</button>`:''}</div><div class="v109-stats"><div class="v109-stat blue"><span>إجمالي القضايا</span><b>${allCaseRows.length}</b></div><div class="v109-stat red"><span>جلسات متأخرة</span><b>${allCaseRows.filter(c=>String(c.date||'')<today()).length}</b></div><div class="v109-stat green"><span>مطلوب قرارها</span><b>${pendingDecisionRows.length}</b></div><div class="v109-stat purple"><span>جلسات قادمة</span><b>${allCaseRows.filter(c=>String(c.date||'')>=today()&&!isPendingDecisionSessionV10(c)).length}</b></div></div><div class="v109-toolbar"><input class="search" type="search" placeholder="ابحث بالموكل أو رقم الدعوى أو الموضوع أو المحكمة..." value="${esc(window.caseSearch||'')}" oninput="window.caseSearch=this.value;scheduleSearchRender()"><span>الجلسات المطلوب قرارها تظهر أولاً تلقائيًا</span></div><div class="v109-case-layout"><section class="panel v109-table-panel"><div class="v109-table-title"><h3>قائمة الجلسات</h3><span>${allCaseRows.length} سجل · مرّر داخل القائمة لعرض باقي الجلسات</span></div>${table(['الموكل / الخصم','رقم الدعوى','الموضوع','المحكمة / الدائرة','تاريخ الجلسة','الرول','الحالة',''],compactRows)}</section><div class="v109-detail-slot">${detail}</div></div>`;
}
if(page==='announcements'){const q=(window.announcementSearch||'').trim().toLocaleLowerCase('ar');const rows=(db.announcements||[]).filter(a=>!a.archived&&!a.delivered&&(!q||[a.client,a.number,a.court,a.bailiff,a.kind].some(v=>String(v||'').toLocaleLowerCase('ar').includes(q)))).slice().sort((a,b)=>String(a.court||'').localeCompare(String(b.court||''),'ar')||String(a.deliveryDate||'9999-12-31').localeCompare(String(b.deliveryDate||'9999-12-31'))||String(a.client||'').localeCompare(String(b.client||''),'ar'));html=`<div class="pagehead"><div><h1>الإعلانات</h1><div class="sub">الإعلانات مرتبة حسب المحكمة ثم تاريخ التسليم للمحضرين. الإعلان لا ينتقل للأرشيف إلا بعد إثبات الاستلام الفعلي.</div></div>${canManageOffice()||isLimitedStaff()?`<button class="btn goldbtn" onclick="openForm('announcement')">${isLimitedStaff()?'طلب إضافة إعلان':'+ إضافة إعلان'}</button>`:''}</div><div class="toolbar"><input class="search" type="search" placeholder="بحث بالموكل أو رقم الإعلان أو المحكمة أو المحضر..." value="${esc(window.announcementSearch||'')}" oninput="window.announcementSearch=this.value;scheduleSearchRender()"></div>${table(['المحكمة','تاريخ التسليم للمحضرين','الموكل','رقم الإعلان','المحضرين','نوع الإعلان','تاريخ الجلسة','الحالة','الإجراء'],rows.map(a=>{const i=db.announcements.indexOf(a);return `<tr><td>${esc(a.court||'—')}</td><td>${esc(a.deliveryDate||'—')}</td><td>${esc(a.client||'—')}</td><td>${esc(a.number||'—')}</td><td>${esc(a.bailiff||'—')}</td><td>${esc(a.kind||'—')}</td><td>${esc(a.session||'—')}</td><td><span class="pill open">${esc(a.status||'قيد الإعلان')}</span></td><td>${isLimitedStaff()?`<button class="btn light" onclick="editAnnouncement(${i})">طلب تعديل</button> <button class="btn goldbtn" onclick="requestAnnouncementReceived(${i})">طلب اعتماد الاستلام</button>`:isEmployee()?`<button class="btn goldbtn" onclick="requestAnnouncementReceived(${i})">طلب اعتماد الاستلام</button>`:canManageOffice()?`<button class="btn light" onclick="markAnnouncementReceived(${i})">تأكيد الاستلام</button>`:'—'}</td></tr>`}))}`;}
if(page==='enumerations'){const q=(window.enumerationSearch||'').trim().toLocaleLowerCase('ar');const all=(db.enumerations||[]).filter(x=>!q||[x.accused,x.caseNumber,x.enrollmentNumber,x.court,x.prosecution,x.victim].some(v=>String(v||'').toLocaleLowerCase('ar').includes(q)));const groups={};all.forEach(x=>{const court=String(x.court||'').trim()||'محكمة غير محددة';(groups[court]=groups[court]||[]).push(x)});const courts=Object.keys(groups).sort((a,b)=>a.localeCompare(b,'ar'));html=`<div class="pagehead"><div><h1>سجل أرقام الحصر</h1><div class="sub">تجميع أرقام الحصر حسب المحكمة، مع الحفاظ على السجلات القديمة التي لم تُحدد محكمتها.</div></div>${canManageOffice()||isLimitedStaff()?'<button class="btn goldbtn" onclick="openForm(\'enumeration\')">+ إضافة رقم حصر</button>':''}</div><div class="toolbar"><input class="search" type="search" placeholder="ابحث بالمحكمة أو المتهم أو رقم القضية أو الحصر أو النيابة أو المجني عليه..." value="${esc(window.enumerationSearch||'')}" oninput="window.enumerationSearch=this.value;scheduleSearchRender()"><span class="sub">${all.length} سجل في ${courts.length} محكمة</span></div>${courts.map((court,n)=>`<details class="panel" style="margin-bottom:12px" ${n===0?'open':''}><summary style="cursor:pointer;font-weight:800;padding:9px">${esc(court)} <span class="pill open">${groups[court].length} رقم حصر</span></summary><div style="overflow:auto;margin-top:12px">${table(['اسم المتهم','رقم القضية','رقم الحصر','النيابة','تاريخ آخر جلسة','تاريخ آخر سؤال','اسم المجني عليه','الإجراء'],groups[court].slice().sort((a,b)=>String(a.enrollmentNumber||'').localeCompare(String(b.enrollmentNumber||''),'ar')).map(x=>`<tr><td>${esc(x.accused||'—')}</td><td>${esc(x.caseNumber||'—')}</td><td><b>${esc(x.enrollmentNumber||'—')}</b></td><td>${esc(x.prosecution||'—')}</td><td>${esc(x.lastSessionDate||'—')}</td><td>${esc(x.lastQuestionDate||'—')}</td><td>${esc(x.victim||'—')}</td><td>${canManageOffice()?`<button class=\"btn light\" onclick=\"editEnumeration(${db.enumerations.indexOf(x)})\">تعديل</button> <button class=\"btn danger\" onclick=\"deleteEnumerationV10(${db.enumerations.indexOf(x)})\">حذف</button>`:'—'}</td></tr>`))}</div></details>`).join('')}`;}
if(page==='tasks'){
 const taskQuery=(window.taskSearch||'').trim().toLocaleLowerCase('ar');
 const taskRows=t.filter(x=>!taskQuery||[x.task,x.client,x.court,x.assignee,x.status,x.priority,x.source,x.notes].some(v=>String(v||'').toLocaleLowerCase('ar').includes(taskQuery)));
 const taskTotal=taskRows.length;
 const taskDone=taskRows.filter(x=>taskStatusIsCompletedV10(x.status)).length;
 const taskOpen=taskTotal-taskDone;
 const taskOverdue=taskRows.filter(x=>!taskStatusIsCompletedV10(x.status)&&x.date&&String(x.date).slice(0,10)<today()).length;
 const taskPercent=taskTotal?Math.round(taskDone/taskTotal*100):0;
 const groups={};taskRows.forEach(x=>{const k=String(x.court||'بدون محكمة').trim()||'بدون محكمة';(groups[k]=groups[k]||[]).push(x)});
 const taskFolders=Object.keys(groups).sort((a,b)=>a.localeCompare(b,'ar'));
 html=`<section class="task-workspace" aria-label="إدارة المهام الإدارية">
 <div class="task-hero"><div class="task-hero-copy"><span class="task-eyebrow">MAKTABY WORKSPACE</span><h1>إدارة المهام</h1><p>مساحة موحدة لتنظيم أعمال المكتب ومتابعة المسؤوليات ومواعيد التنفيذ.</p></div><div class="task-hero-actions">${canManageOffice()?'<button class="btn light" onclick="manageBranchesV67()">إدارة الفروع</button>':''}${canManageOffice()||isLimitedStaff()?'<button class="btn goldbtn task-primary-action" onclick="openForm(\'task\')"><span aria-hidden="true">＋</span> إضافة مهمة جديدة</button>':''}</div></div>
 <div class="task-kpis"><article class="task-kpi task-kpi-total"><span class="task-kpi-icon">▤</span><div><small>إجمالي المهام</small><strong>${taskTotal}</strong><em>في نتائج العرض الحالية</em></div></article><article class="task-kpi task-kpi-open"><span class="task-kpi-icon">◷</span><div><small>قيد التنفيذ</small><strong>${taskOpen}</strong><em>تحتاج إلى متابعة</em></div></article><article class="task-kpi task-kpi-late"><span class="task-kpi-icon">!</span><div><small>متأخرة</small><strong>${taskOverdue}</strong><em>تجاوزت تاريخ الاستحقاق</em></div></article><article class="task-kpi task-kpi-done"><span class="task-kpi-icon">✓</span><div><small>منجزة</small><strong>${taskDone}</strong><em>مكتملة أو مؤرشفة</em></div></article></div>
 <section class="task-progress-panel"><div class="task-progress-heading"><div><b>معدل إنجاز المهام</b><small>نسبة المهام المكتملة من إجمالي النتائج</small></div><strong>${taskPercent}%</strong></div><div class="task-progress-track"><i style="width:${taskPercent}%"></i></div></section>
 <section class="task-list-panel"><div class="task-list-heading"><div><h2>المهام حسب المحكمة</h2><p>${taskFolders.length} مجلدات عمل · ${taskTotal} مهمة</p></div><label class="task-search-box"><span aria-hidden="true">⌕</span><input class="search" type="search" aria-label="البحث في المهام" placeholder="ابحث بالمهمة أو الموكل أو المحكمة أو المسؤول..." value="${esc(window.taskSearch||'')}" oninput="window.taskSearch=this.value;scheduleSearchRender()"></label></div>
 ${taskFolders.length?taskFolders.map((court,n)=>{const folderRows=groups[court].slice().sort((a,b)=>String(a.date||'9999-12-31').localeCompare(String(b.date||'9999-12-31')));const folderDone=folderRows.filter(x=>taskStatusIsCompletedV10(x.status)).length;return `<details class="task-folder" ${n===0?'open':''}><summary><span class="task-folder-mark" aria-hidden="true">▰</span><span class="task-folder-name"><b>${esc(court)}</b><small>${folderRows.length} مهمة · ${folderDone} منجزة</small></span><span class="task-folder-count">${folderRows.length}</span><span class="task-folder-chevron" aria-hidden="true">⌄</span></summary><div class="task-folder-content">${canManageOffice()||isLimitedStaff()?`<div class="task-folder-toolbar"><span>قائمة الأعمال المرتبطة بالمحكمة</span><button type="button" class="btn goldbtn" onclick="addTaskForCourtV8(decodeURIComponent('${encodeURIComponent(court)}'))">＋ إضافة مهمة لهذه المحكمة</button></div>`:''}<div class="task-table-scroll">${table(['الاستحقاق','الأولوية','الموكل','تفاصيل المهمة','المصدر','الحالة','المسؤول والإجراءات'],folderRows.map(x=>`<tr><td><span class="task-date">${esc(x.date||'—')}</span></td><td><span class="pill ${x.priority==='عاجلة'?'late':x.priority==='متوسطة'?'open':'done'}">${esc(x.priority||'عادية')}</span></td><td>${esc((Array.isArray(x.clients)&&x.clients.length?x.clients:[x.client]).filter(Boolean).join('، ')||'—')}</td><td class="tasks-task-cell"><b>${esc(x.task||'—')}</b>${x.kind?`<small class="muted">${esc(x.kind)}</small>`:''}</td><td>${esc(x.source||'يدوي')}</td><td><span class="pill ${x.status==='متأخر'?'late':(taskStatusIsCompletedV10(x.status)?'done':'open')}">${esc(x.status)}</span></td><td class="task-row-actions"><span class="task-assignee">${esc(x.assignee||'—')}</span>${db.tasks.includes(x)?`${canManageOffice()||isLimitedStaff()?`<button class="btn light" onclick="editTask(${db.tasks.indexOf(x)})">${isLimitedStaff()?'طلب تعديل':'تعديل'}</button>`:''}${!taskStatusIsCompletedV10(x.status)?(canManageOffice()?`<button class="btn goldbtn" onclick="completeAdminTaskV745(${db.tasks.indexOf(x)})">تم الانتهاء</button>`:isLimitedStaff()?`<button class="btn goldbtn" onclick="requestTaskCompletionV104(${db.tasks.indexOf(x)})">طلب إنهاء</button>`:''):''}`:''}</td></tr>${Array.isArray(x.history)&&x.history.length?`<tr class="task-history-row"><td colspan="7"><details><summary>سجل التعديلات (${x.history.length})</summary>${x.history.slice().reverse().map(h=>`<div class="muted">${esc(h.date||String(h.at||'').slice(0,10))} — ${esc(h.actor||'')} — ${esc(h.action||'')}</div>`).join('')}</details></td></tr>`:''}${x.completionDate||x.completionNote?`<tr class="task-completion-row"><td colspan="7">تاريخ الإنجاز: ${esc(x.completionDate||'—')} <span>·</span> ما تم: ${esc(x.completionNote||'—')}</td></tr>`:''}`))}</div></div></details>`}).join(''):'<div class="task-empty"><span>▤</span><b>لا توجد مهام مطابقة</b><small>جرّب تعديل كلمات البحث أو أضف مهمة جديدة.</small></div>'}
 </section></section>`;
}
if(page==='accounts'){let month=window.accountMonth||today().slice(0,7);let rows=(db.cloudExpenses||[]).filter(x=>String(x.date||'').startsWith(month)&&(currentUser?.role!=='employee'||x.employee===currentUser.name||x.enteredBy===currentUser.name));let out=rows.reduce((a,x)=>a+(+x.amount||0),0);html=`<div class="pagehead"><div><h1>مصاريف شركاء النجاح</h1><div class="sub">تفاصيل المصروفات المسجلة حسب الشهر، مع اسم شريك النجاح والموكل وبند الصرف.</div></div><div class="actions"><button class="btn goldbtn" onclick="openForm('expense')">+ تسجيل مصروف</button></div></div><div class="toolbar"><label>الشهر:</label><input type="month" value="${month}" onchange="window.accountMonth=this.value;render()"></div><div class="stats"><div class="card"><div class="statlabel">إجمالي المصروفات للشهر</div><div class="statnum">${out.toLocaleString('en-US')} ج</div></div><div class="card"><div class="statlabel">عدد المصروفات</div><div class="statnum">${rows.length}</div></div></div>${table(['التاريخ','البند','العميل','البيان','المبلغ','شريك النجاح'],rows.slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))).map(x=>`<tr><td>${esc(x.date)}</td><td>${esc(x.category||'—')}</td><td>${esc(x.client||'—')}</td><td>${esc(x.title||'—')}</td><td>${(+x.amount||0).toLocaleString('en-US')} ج</td><td>${esc(x.employee||'—')}</td></tr>`))}`}
if(page==='income'){let month=window.incomeMonth||today().slice(0,7);let rows=(db.transactions||[]).filter(x=>x.kind==='وارد'&&!x.voidedAt&&String(x.date||'').startsWith(month));let total=rows.reduce((a,x)=>a+(+x.amount||0),0);html=`<div class="pagehead"><div><h1>الوارد – خاص بالمدير</h1><div class="sub">تسجيل ومراجعة الإيرادات والوارد الشهري.</div></div><button class="btn goldbtn" onclick="openForm('income')">+ تسجيل وارد</button></div><div class="toolbar"><label>الشهر:</label><input type="month" value="${month}" onchange="window.incomeMonth=this.value;render()"></div><div class="stats"><div class="card"><div class="statlabel">إجمالي الوارد للشهر</div><div class="statnum gold">${total.toLocaleString('en-US')} ج</div></div><div class="card"><div class="statlabel">عدد حركات الوارد</div><div class="statnum">${rows.length}</div></div></div>${table(['التاريخ','البند','الموكل','رقم الحصر','البيان','المبلغ','أدخلها','الإجراءات'],rows.slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))).map(x=>`<tr><td>${esc(x.date)}</td><td>${esc(x.category||'—')}</td><td>${esc(x.client||'—')}</td><td><b>${esc(x.enrollmentNumber||'—')}</b></td><td>${esc(x.title||'—')}</td><td>${(+x.amount||0).toLocaleString('en-US')} ج</td><td>${esc(x.enteredBy||currentUser.name)}</td><td><button class="btn light" onclick="editIncomeV951(${db.transactions.indexOf(x)})">تعديل</button> ${isAdmin()?`<button class=\"btn danger\" onclick=\"voidIncomeV951(${db.transactions.indexOf(x)})\">حذف</button>`:''} <button class="btn light" onclick="createSessionFromIncomeV1(${db.transactions.indexOf(x)})">تحديد جلسة</button></td></tr>`))}`}
if(page==='approvals'&&canReview()){const rows=(db.approvalRequests||[]).filter(x=>x.status==='pending'&&x.request_type!=='bonus_request');html=`<div class="pagehead"><div><h1>طلبات الاعتماد</h1><div class="sub">طلبات الجلسات والإعلانات والمهام وأرقام الحصر. طلبات البونص تُراجع من شاشة الرواتب فقط حتى لا تُعتمد دون تحديد المبلغ والأيام المعتمدة.</div></div><div class="maktaby-approval-live" id="maktabyApprovalLive" role="status">يتم تحميل الطلبات من قاعدة بيانات المكتب مباشرة.</div></div>${table(['النوع','الموظف','التفاصيل','التاريخ','الإجراء'],rows.map(x=>{const p=x.payload||{};const desc=x.request_type==='session_record_update'?`تعديل بيانات جلسة: ${p.original?.client||''} | ${p.original?.number||''} | القرار المطلوب: ${p.updated?.result||'—'}`:x.request_type==='session_create'?`إضافة جلسة: ${p.record?.client||'—'} | ${p.record?.number||'—'} | ${p.record?.date||'—'} | ${p.record?.court||''}`:x.request_type==='announcement_create'?`إضافة إعلان: ${p.record?.client||'—'} | رقم ${p.record?.number||'—'} | ${p.record?.court||''}`:x.request_type==='session_update'?`القرار: ${p.decision||'—'} | سبب التأجيل: ${p.reason||'—'} | جلسة جديدة: ${p.nextDate||'—'} | ${p.client||''} | ${p.caseNumber||''}`:x.request_type==='announcement_received'?`إثبات استلام إعلان: ${p.client||''} | رقم ${p.number||'—'}`:x.request_type==='announcement_update'?`تعديل إعلان: ${p.original?.client||''} | رقم ${p.original?.number||'—'}`:x.request_type==='task_create'?`إضافة مهمة: ${p.updated?.task||'—'} (${p.updated?.kind||'غير مصنف'}) | ${p.updated?.date||''}`:x.request_type==='task_update'?`تعديل مهمة: ${p.updated?.task||'—'} (${p.updated?.kind||'غير مصنف'}) | ${p.updated?.date||''}`:x.request_type==='bonus_request'?`طلب بونص: مبلغ ${cashV951(p.amount)} | ${Number(p.days||0)} يوم | الشهر ${p.month||'—'} | السبب: ${p.reason||'—'}`:`إضافة رقم حصر: ${p.record?.accused||'—'} | حصر ${p.record?.enrollmentNumber||'—'}`;const typeLabel=({session_record_update:'تعديل بيانات جلسة',session_create:'إضافة جلسة جديدة',announcement_create:'إضافة إعلان جديد',session_update:'تعديل سبب التأجيل / الجلسة',announcement_received:'استلام إعلان',announcement_update:'تعديل إعلان',task_create:'إضافة مهمة',task_update:'تعديل مهمة',enumeration_create:'إضافة رقم حصر',bonus_request:'طلب بونص'})[x.request_type]||x.request_type;return `<tr><td>${typeLabel}</td><td>${esc(x.requested_by_name||'—')}</td><td>${esc(desc)}</td><td>${esc(String(x.created_at||'').slice(0,10))}</td><td><button class="btn goldbtn" type="button" class="btn goldbtn maktaby-review-action" data-review-id="${esc(x.id)}" data-review-approve="1">اعتماد</button> <button class="btn light" type="button" class="btn light maktaby-review-action" data-review-id="${esc(x.id)}" data-review-approve="0">رفض</button></td></tr>`}))}`}
if(page==='employees')html=`<div class="pagehead"><div><h1>حسابات الموظفين</h1><div class="sub">كل موظف له اسم مستخدم وكلمة مرور أولية، ويسجل مصروفات الموكلين باسمه.</div></div></div><div class="notice">حسابات الدخول الفعلية تُدار من Supabase Authentication. لا يتم عرض كلمات المرور داخل البرنامج. أضف المستخدمين من لوحة Supabase ثم اربط كل حساب بدوره.</div>${table(['شريك النجاح','اسم المستخدم','الدور','مصروفاته المسجلة'],db.employees.map(e=>`<tr><td>${esc(e.name)}</td><td>${esc(e.username)}</td><td>${esc(e.role==='admin'?'مدير':e.role==='office_manager'?'مديرة المكتب':'موظف')}</td><td>${(db.cloudExpenses||[]).filter(x=>x.employee===e.name).length}</td></tr>`))}`;
if(page==='archive')html=`<div class="pagehead"><div><h1>الأرشيف والاسترجاع</h1><div class="sub">يمكن استعادة السجلات أو حذفها نهائيًا. الحذف النهائي لا يمكن التراجع عنه.</div></div></div><section class="panel" style="margin-bottom:14px"><h3>بحث في الأرشيف</h3><div class="toolbar"><input id="archiveSearchInput" class="search" type="search" placeholder="ابحث باسم الموكل أو رقم الدعوى أو المحكمة أو منطوق الحكم أو الموظف..." value="${esc(archiveSearchQuery)}" onkeydown="if(event.key==='Enter')archiveApplySearch()"><button class="btn goldbtn" onclick="archiveApplySearch()">بحث</button><button class="btn light" onclick="archiveSearchQuery='';render()">مسح البحث</button><span class="sub">يبحث في جميع أقسام الأرشيف</span></div></section><section class="panel"><h3>الإعلانات المستلمة</h3>${table(['الموكل','رقم الإعلان','المحكمة','تاريخ الاستلام','من استلم','الإجراءات'],archiveFilterRows(db.announcementArchive).map(({item:a,index:i})=>`<tr><td>${esc(a.client)}</td><td>${esc(a.number||'—')}</td><td>${esc(a.court)}</td><td>${esc(a.receivedDate||'غير محدد')}</td><td>${esc(a.receivedBy||'—')}</td><td>${canManageOffice()?`<button class="btn light" onclick="restoreItem('announcement',${i})">استرجاع</button> <button class="btn danger" onclick="purgeArchiveItemV914('announcement',${i})">حذف نهائي</button>`:'—'}</td></tr>`))}</section><section class="panel"><h3>القضايا والجلسات المنتهية</h3>${table(['الموكل','رقم الدعوى','المحكمة','آخر جلسة','جلسة الحكم','منطوق الحكم','عدد الجلسات السابقة','الإجراءات'],archiveFilterRows(db.caseArchive).map(({item:c,index:i})=>`<tr><td>${esc(c.client)}</td><td>${esc(c.number)}</td><td>${esc(c.court)}</td><td>${esc(c.date)}</td><td>${esc(c.judgmentSessionDate||'—')}</td><td style="min-width:240px;white-space:normal">${esc(c.judgmentText||'—')}</td><td>${(c.history||[]).length}</td><td><button class="btn goldbtn" onclick="openCaseTimeline109(${i},true)">◷ الخط الزمني</button> ${canManageOffice()?`<button class="btn light" onclick="restoreItem('case',${i})">استرجاع</button> <button class="btn danger" onclick="purgeArchiveItemV914('case',${i})">حذف نهائي</button>`:'—'}</td></tr>`))}</section><section class="panel"><h3>المهام المنجزة والمؤرشفة</h3><div class="sub">تُحفظ تفاصيل المهمة وتاريخ الإنجاز واسم من أنهى المهمة.</div>${table(['الموكل','المحكمة','المهمة','تاريخ الاستحقاق','تاريخ الإنجاز','تم بواسطة','ما تم إنجازه','الإجراءات'],archiveFilterRows(db.taskArchive||[]).map(({item:x,index:i})=>`<tr><td>${esc(x.client||'—')}</td><td>${esc(x.court||'—')}</td><td>${esc(x.task||'—')}</td><td>${esc(x.date||'—')}</td><td>${esc(x.completionDate||'—')}</td><td>${esc(x.completedBy||'—')}</td><td>${esc(x.completionNote||'—')}</td><td>${canManageOffice()?`<button class="btn light" onclick="restoreItem('task',${i})">استرجاع</button> <button class="btn danger" onclick="purgeArchiveItemV914('task',${i})">حذف نهائي</button>`:'—'}</td></tr>`))}</section><section class="panel"><h3>العملاء المحذوفون — الأرشيف</h3>${table(['اسم العميل','الهاتف','الرقم القومي','الإجراء'],archiveFilterRows(db.clientArchive||[]).map(({item:c,index:i})=>`<tr><td>${esc(c.name||'—')}</td><td>${esc(c.phone||'—')}</td><td>${esc(c.nationalId||'—')}</td><td>${canManageOffice()?`<button class="btn light" onclick="restoreArchivedRecordV87('client',${i})">استعادة</button> <button class="btn danger" onclick="purgeArchivedRecordV87('client',${i})">حذف نهائي</button>`:'—'}</td></tr>`))}</section><section class="panel"><h3>التوكيلات المحذوفة — الأرشيف</h3>${table(['صاحب التوكيل','رقم التوكيل','التاريخ','الإجراء'],archiveFilterRows(db.poaArchive||[]).map(({item:x,index:i})=>`<tr><td>${esc(x.name||'—')}</td><td>${esc(x.poaNumber||'—')}</td><td>${esc(x.year||'—')}</td><td>${canManageOffice()?`<button class="btn light" onclick="restoreArchivedRecordV87('poa',${i})">استعادة</button> <button class="btn danger" onclick="purgeArchivedRecordV87('poa',${i})">حذف نهائي</button>`:'—'}</td></tr>`))}</section>`;
$('#app').innerHTML=html;const incomeNav=document.querySelector('[data-page="income"]');if(incomeNav)incomeNav.style.display=canManageOffice()?'block':'none';const enumNav=document.getElementById('enumerationsNav');if(enumNav)enumNav.style.display=canViewEnumerations()?'block':'none';const approvalsNav=document.getElementById('approvalsNav');if(approvalsNav)approvalsNav.style.display=canReview()?'block':'none';const approvalCount=document.getElementById('approvalCount');if(approvalCount){const n=(db.approvalRequests||[]).filter(x=>x.status==='pending').length;approvalCount.textContent=n;approvalCount.style.display=canReview()&&n?'inline-block':'none';}$('#topTitle').textContent={dashboard:'لوحة التحكم',clients:'العملاء',cases:'القضايا والجلسات',announcements:'الإعلانات',tasks:'المهام الإدارية',accounts:'المصروفات',income:'الوارد',employees:'شركاء النجاح',archive:'الأرشيف والاسترجاع',approvals:'طلبات الاعتماد',enumerations:'أرقام الحصر'}[page];document.querySelectorAll('.nav button').forEach(b=>b.classList.toggle('active',b.dataset.page===page));}
document.querySelectorAll('.nav button').forEach(b=>b.onclick=()=>{if(!currentUser)return;const target=b.dataset.page;if(target==='income'&&!canManageOffice()){alert('صفحة الوارد متاحة لحساب المدير فقط.');return;}if(target==='enumerations'&&!canViewEnumerations()){alert('سجل أرقام الحصر متاح للمدير ومديرة المكتب فقط.');return;}if(target==='approvals'&&!canReview()){alert('طلبات الاعتماد متاحة للمدير ومديرة المكتب فقط.');return;}if(currentUser.role==='employee'&&!['dashboard','cases','announcements','tasks','accounts',...(isLimitedStaff()?['enumerations']:[])].includes(target)){alert('هذه الصفحة متاحة للمدير أو مديرة المكتب.');return;}page=target;render()});
async function doLogin(){const email=$('#loginUser').value.trim(),password=$('#loginPass').value;$('#loginError').textContent='جارٍ التحقق من الحساب...';const {data,error}=await sb.auth.signInWithPassword({email,password});if(error){$('#loginError').textContent='تعذر الدخول: '+error.message;return;}const user=data.user;const {data:profile,error:pe}=await sb.from('profiles').select('full_name,role,active').eq('id',user.id).single();if(pe||!profile||!profile.active){await sb.auth.signOut();$('#loginError').textContent='الحساب غير مفعّل أو لم يتم إعداد ملف الموظف. راجع المدير.';return;}currentUser={id:user.id,email:user.email,name:profile.full_name||user.email,role:profile.role};if($('#topUserName'))$('#topUserName').textContent=currentUser.name;$('#loginScreen').style.display='none';$('#userBadge').innerHTML=esc(currentUser.name)+' — <a href="#" onclick="logout();return false" style="color:inherit">خروج</a>';$('#importBtn').style.display=isAdmin()?'inline-block':'none';$('#backupBtn').style.display=isAdmin()?'inline-block':'none';if($('#recoveryBackupBtn'))$('#recoveryBackupBtn').style.display=isAdmin()?'inline-block':'none';if($('#recoveryHealthBtn'))$('#recoveryHealthBtn').style.display=isAdmin()?'inline-block':'none';$('#syncBtn').style.display=canManageOffice()?'inline-block':'none';try{await loadCloudState();startRealtime();}catch(e){$('#loginScreen').style.display='flex';$('#loginError').textContent='تم تسجيل الدخول لكن تعذر تحميل بيانات المكتب: '+e.message;await sb.auth.signOut();currentUser=null;}}
async function logout(){const offline=window.MAKTABY_OFFLINE;if(!offline?.checkLogoutSafety||!offline?.clearSensitiveLocalData){alert('تعذر التحقق من سلامة التخزين المحلي. لم يتم تسجيل الخروج أو حذف أي بيانات. حدّث الصفحة وحاول مرة أخرى.');return;}const safety=await offline.checkLogoutSafety();if(!safety.ok){alert('لا يمكن تسجيل الخروج الآن لوجود عمليات لم تكتمل مزامنتها.\nمصروفات معلقة: '+safety.pendingExpenses+'\nمزامنة بيانات المكتب معلقة: '+(safety.pendingStateSync?'نعم':'لا')+'\nاتصل بالإنترنت وأكمل المزامنة قبل تسجيل الخروج؛ لم يتم حذف أي بيانات.');return;}await sb.auth.signOut();const cleanup=await offline.clearSensitiveLocalData();if(!cleanup.ok){alert('تم إنهاء الجلسة، لكن تعذر تنظيف كل البيانات المحلية: '+(cleanup.error||cleanup.reason||'سبب غير محدد')+'. أغلق التبويبات الأخرى ثم أعد فتح البرنامج.');}currentUser=null;try{if(window.__maktabyClearCrmOnLogout)window.__maktabyClearCrmOnLogout();}catch(_){}$('#importBtn').style.display='none';if($('#recoveryBackupBtn'))$('#recoveryBackupBtn').style.display='none';if($('#recoveryHealthBtn'))$('#recoveryHealthBtn').style.display='none';$('#backupBtn').style.display='none';$('#syncBtn').style.display='none';$('#loginScreen').style.display='flex';$('#loginPass').value='';} 
let realtimeChannel=null;let approvalPoller=null;let knownPendingApprovalIds=new Set();function showApprovalNotice(message){let n=document.getElementById('approvalLiveNotice');if(!n){n=document.createElement('div');n.id='approvalLiveNotice';n.style.cssText='position:fixed;top:18px;left:18px;z-index:9999;background:#17324d;color:#fff;padding:13px 18px;border-radius:10px;box-shadow:0 8px 28px #0003;font:14px Tahoma,Arial;max-width:340px';document.body.appendChild(n);}n.textContent=message;n.style.display='block';clearTimeout(window.approvalNoticeTimer);window.approvalNoticeTimer=setTimeout(()=>n.style.display='none',7000);}async function refreshApprovalRequests(showNew=false){if(!canReview())return;const {data,error}=await sb.from('approval_requests').select('id,requested_by,requested_by_name,request_type,payload,status,created_at,reviewed_by,reviewed_by_name,reviewed_at,review_note').order('created_at',{ascending:false});if(error){console.error('approval refresh',error);return;}const rows=data||[];if(showNew){const newly=rows.filter(x=>x.status==='pending'&&!knownPendingApprovalIds.has(x.id)&&x.requested_by!==currentUser.id);if(newly.length)showApprovalNotice('لديك طلب اعتماد جديد من '+(newly[0].requested_by_name||'أحد الموظفين'));}const previousApprovalRows=JSON.stringify(db.approvalRequests||[]);db.approvalRequests=rows;knownPendingApprovalIds=new Set(rows.filter(x=>x.status==='pending').map(x=>x.id));if(previousApprovalRows!==JSON.stringify(rows)&&page!=='tasks'&&!document.querySelector('#modal.show'))render();}function startRealtime(){if(realtimeChannel)sb.removeChannel(realtimeChannel);realtimeChannel=sb.channel('hany-office-live').on('postgres_changes',{event:'*',schema:'public',table:'office_shared_state'},()=>refreshCloud()).on('postgres_changes',{event:'*',schema:'public',table:'employee_shared_state'},()=>refreshCloud()).on('postgres_changes',{event:'*',schema:'public',table:'expenses'},()=>refreshCloud()).on('postgres_changes',{event:'*',schema:'public',table:'wallet_transactions'},()=>refreshCloud()).on('postgres_changes',{event:'*',schema:'public',table:'client_documents'},()=>refreshCloud()).on('postgres_changes',{event:'*',schema:'public',table:'office_financial_state'},()=>refreshCloud()).on('postgres_changes',{event:'INSERT',schema:'public',table:'approval_requests'},()=>refreshApprovalRequests(true)).on('postgres_changes',{event:'UPDATE',schema:'public',table:'approval_requests'},()=>refreshApprovalRequests(false)).subscribe();if(approvalPoller)clearInterval(approvalPoller);if(canReview())approvalPoller=setInterval(()=>refreshApprovalRequests(true),20000);} 
// Check date rollover while the app remains open; do work only when a new overdue session is found.
if(!window.__maktabyOverdueSessionTicker){window.__maktabyOverdueSessionTicker=setInterval(()=>{
 if(!currentUser||document.querySelector('#modal.show')||window.__maktabySessionWriteInProgress)return;
 const changed=syncOverdueSessionDecisionTasksV10();if(!changed)return;
 localStorage.setItem(STORAGE_KEY,JSON.stringify(db));render();
 if(canManageOffice())saveOperationalStateV10().then(()=>setCloudStatus('تم إنشاء مهمة جلسة منتهية ومزامنتها')).catch(err=>{setCloudStatus('مهمة الجلسة محفوظة محليًا — المزامنة معلقة');console.warn('[MAKTABY overdue ticker]',err);});
},60000);}
(async function boot(){const {data:{session}}=await sb.auth.getSession();if(session){const {data:profile}=await sb.from('profiles').select('full_name,role,active').eq('id',session.user.id).single();if(profile?.active){currentUser={id:session.user.id,email:session.user.email,name:profile.full_name||session.user.email,role:profile.role};if($('#topUserName'))$('#topUserName').textContent=currentUser.name;$('#loginScreen').style.display='none';$('#userBadge').innerHTML=esc(currentUser.name)+' — <a href="#" onclick="logout();return false" style="color:inherit">خروج</a>';$('#importBtn').style.display=isAdmin()?'inline-block':'none';$('#backupBtn').style.display=isAdmin()?'inline-block':'none';if($('#recoveryBackupBtn'))$('#recoveryBackupBtn').style.display=isAdmin()?'inline-block':'none';if($('#recoveryHealthBtn'))$('#recoveryHealthBtn').style.display=isAdmin()?'inline-block':'none';$('#syncBtn').style.display=canManageOffice()?'inline-block':'none';try{await loadCloudState();startRealtime();}catch(e){$('#loginScreen').style.display='flex';$('#loginError').textContent='تعذر تحميل بيانات المكتب: '+e.message;}}}render();})();

/* V7.2.1 hotfix: reliable navigation to client fees page.
   Capture the click before older sidebar handlers can overwrite/intercept it. */
document.addEventListener('click',function(e){
  const b=e.target&&e.target.closest?e.target.closest('#nav [data-page="clientfees"]'):null;
  if(!b)return;
  e.preventDefault();e.stopImmediatePropagation();
  if(!currentUser)return;
  if(!canManageOffice()){alert('صفحة أتعاب الموكلين والتحصيل متاحة للمدير ومديرة المكتب فقط.');return;}
  page='clientfees';
  try{render();}
  catch(err){console.error('فتح صفحة الأتعاب',err);
    const app=document.getElementById('app');
    if(app)app.innerHTML='<div class="notice">تعذر فتح صفحة الأتعاب: '+esc(String(err&&err.message||err))+'</div>';
  }
},true);



/* MAKTABY compute worker: isolated, pure calculations only. All DOM, auth, and writes stay on Main Thread. */
(function(){
 const pending=new Map();let worker=null,seq=0,disabled=false;
 function normalizeArabicSearch(value){return String(value??'').trim().toLocaleLowerCase('ar');}
 function fallbackFeeLedger(agreements,payments,query,today){
   const paidById=new Map();for(const p of payments){const k=p.agreementId;paidById.set(k,(paidById.get(k)||0)+(Number(p.amount)||0));}
   const amountPaid=id=>paidById.get(id)||0;
   const matched=[];agreements.forEach((a,i)=>{if(!query||[a.client,a.description,a.caseNumber].some(v=>String(v||'').toLocaleLowerCase('ar').includes(query)))matched.push(i);});
   const total=agreements.reduce((n,a)=>n+(Number(a.total)||0),0),paid=agreements.reduce((n,a)=>n+amountPaid(a.id),0);
   const due=agreements.reduce((n,a)=>n+(a.dueDate&&a.dueDate<today&&(Number(a.total)||0)-amountPaid(a.id)>0?1:0),0);
   return {matched,total,paid,remain:total-paid,due,paidEntries:Array.from(paidById.entries())};
 }
 function stopWorker(reason){if(worker){try{worker.terminate();}catch(_){}worker=null;}for(const [id,p] of pending){clearTimeout(p.timer);p.reject(new Error(reason||'Worker unavailable'));}pending.clear();disabled=true;}
 function getWorker(){if(disabled||typeof Worker==='undefined')return null;if(worker)return worker;try{worker=new Worker(new URL('js/maktaby-compute-worker.js',location.href),{name:'maktaby-compute'});worker.onmessage=e=>{const m=e.data||{},p=pending.get(m.id);if(!p)return;pending.delete(m.id);clearTimeout(p.timer);m.error?p.reject(new Error(m.error)):p.resolve(m.result);};worker.onerror=()=>stopWorker('تعذر تشغيل عامل المعالجة');return worker;}catch(e){disabled=true;return null;}}
 function run(op,payload,fallback){const w=getWorker();if(!w)return Promise.resolve().then(fallback);const id=++seq;return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{pending.delete(id);try{w.terminate();}catch(_){}worker=null;disabled=true;resolve(fallback());},2500);pending.set(id,{resolve,reject,timer});try{w.postMessage({id,op,payload});}catch(e){clearTimeout(timer);pending.delete(id);resolve(fallback());}}).catch(()=>fallback());}
 window.MAKTABY_COMPUTE={
   search:(values,query)=>run('search',{values,query:normalizeArabicSearch(query)},()=>{const q=normalizeArabicSearch(query);return values.map((v,i)=>({v,i})).filter(x=>!q||String(x.v??'').toLocaleLowerCase('ar').includes(q)).map(x=>x.i);}),
   feeLedger:(agreements,payments,query,today)=>run('feeLedger',{agreements:agreements.map(a=>({id:a.id,client:a.client,description:a.description,caseNumber:a.caseNumber,total:a.total,dueDate:a.dueDate})),payments:payments.map(p=>({agreementId:p.agreementId,amount:p.amount})),query:normalizeArabicSearch(query),today},()=>fallbackFeeLedger(agreements,payments,normalizeArabicSearch(query),today))
 };
})();

const PRELOADED_OFFICE_DATA={};
const STORAGE_KEY='hanyLawDemoPreloaded20261030';
function normalizeOfficeData(d){return {clients:(d.clients||[]).map(x=>({...x,name:x.name,fees:(typeof currentUser!=='undefined'&&currentUser&&currentUser.role==='employee')?'':(x.fees||'')})),cases:(d.cases||[]).map((x,i)=>({...x,caseId:x.caseId||x.id||('case-legacy-'+i+'-'+String(x.number||'').replace(/\W/g,'').slice(-12)),date:x.date||'',client:x.client||'',number:x.number||'',court:x.court||'',action:x.action||'',result:x.result||x.decision||'',opponent:x.opponent||'',adjournment:x.adjournment||'',previousSession:x.previousSession||'',history:Array.isArray(x.history)?x.history:[]})),announcements:(d.announcements||[]).map(x=>({client:x.client||'',number:x.number||'',court:x.court||'',bailiff:x.bailiff||'',session:x.session||'',kind:x.kind||'',delivered:!!x.delivered,deliveryDate:x.deliveryDate||x.deliveredDate||'',receivedDate:x.receivedDate||'',status:x.status||(x.delivered?'تم الاستلام':'قيد الإعلان'),archived:!!x.archived,cost:x.cost||'',notes:x.notes||''})),transactions:(d.transactions||[]).map(x=>({date:x.date||'',client:x.client||'',kind:x.kind||'',title:x.title||'',amount:x.amount||0,notes:x.notes||''})),tasks:[],payroll:d.payroll||[],attendance:d.attendance||[],fixedCommitments:d.fixedCommitments||[],otherExpenses:d.otherExpenses||[],settings:d.settings||{},meta:d.meta||{}}}
let __maktabyTaskArchiveMigrationPending=false;
let db=JSON.parse(localStorage.getItem(STORAGE_KEY)||'null');if(!db){db=normalizeOfficeData(PRELOADED_OFFICE_DATA);localStorage.setItem(STORAGE_KEY,JSON.stringify(db));}db.cases=(db.cases||[]).map((c,i)=>({...c,caseId:c.caseId||c.id||('case-local-'+i+'-'+String(c.number||'').replace(/\W/g,'').slice(-12)),result:c.result||c.decision||'',history:Array.isArray(c.history)?c.history:[]}));db.transactions=db.transactions||[];db.taskArchive=db.taskArchive||[];db.tasks=db.tasks||[];db.tasks.forEach(ensureTaskIdentityV10);db.employees=db.employees||[];db.announcementArchive=db.announcementArchive||[];db.caseArchive=db.caseArchive||[];db.clientArchive=db.clientArchive||[];db.poaArchive=db.poaArchive||[];db.enumerations=ensureEnumerationIds(db.enumerations||[]);db.fixedCommitments=db.fixedCommitments||[];
// V9.4.7: preserve all commitment rows, including inactive deletion tombstones.
// Assign stable IDs to legacy rows without collapsing legitimate identical commitments.
function ensureFixedCommitmentIds(rows){
 const counts=new Map();
 return (Array.isArray(rows)?rows:[]).map((row,index)=>{
  const title=String(row?.title??row?.item??'التزام غير مسمى').trim().replace(/\s+/g,' ').toLocaleLowerCase('ar');
  const amount=Number(row?.amount??row?.monthlyAmount)||0;
  const due=Number(row?.dueDay)||1;
  const key=JSON.stringify([title,amount,due]);
  const occurrence=counts.get(key)||0;counts.set(key,occurrence+1);
  return {...row,id:row?.id||('legacy-fixed-'+btoa(unescape(encodeURIComponent(key))).replace(/[^a-zA-Z0-9]/g,'').slice(0,24)+'-'+occurrence)};
 });
}
db.fixedCommitments=ensureFixedCommitmentIds(db.fixedCommitments);
db.walletTransactions=db.walletTransactions||[];db.clientDocuments=db.clientDocuments||[];db.cases.forEach(c=>{c.history=c.history||[];c.archived=!!c.archived});
// Public-bundle privacy hardening: no personal seed rows are embedded or auto-imported.
// Existing LocalStorage and Supabase records are left untouched.
// Normalize status without ever mistaking the Excel delivery-to-bailiff date for receipt date.
db.announcements.forEach(a=>{a.deliveryDate=a.deliveryDate||'';a.receivedDate=a.receivedDate||'';a.status=a.status||(a.receivedDate?'تم الاستلام':'قيد الإعلان');a.delivered=!!a.receivedDate||a.status==='تم الاستلام';});
localStorage.setItem(STORAGE_KEY,JSON.stringify(db));let cloudStateVersions={office_shared_state:null,employee_shared_state:null,office_financial_state:null};let page='dashboard',formType='',currentUser=null,editingCaseIndex=null,editingEnumerationIndex=null,editingTaskIndex=null,editingAnnouncementIndex=null;const isAdmin=()=>currentUser?.role==='admin';window.MAKTABY_RECOVERY_ADMIN_CHECK=isAdmin;const isOfficeManager=()=>currentUser?.role==='office_manager';const isEmployee=()=>currentUser?.role==='employee';const isLimitedStaff=()=>['mickysamer4@gmail.com','mariamharby712@gmail.com','manal.makrum@gmail.com'].includes(String(currentUser?.email||'').toLowerCase());const canRequestSessions=()=>isLimitedStaff()||isEmployee();const canManageOffice=()=>isAdmin()||isOfficeManager();const canReview=()=>canManageOffice();const canViewEnumerations=()=>canManageOffice()||isLimitedStaff();db.approvalRequests=db.approvalRequests||[];
// Restore-on-failure: keep the last cloud-confirmed snapshot so a rejected save reverts the screen.
let mkLastGoodSnapshot=null;
function mkMarkGoodSnapshot(){try{mkLastGoodSnapshot=JSON.stringify(db);}catch(_){mkLastGoodSnapshot=null;}}
async function save(){localStorage.setItem(STORAGE_KEY,JSON.stringify(db));render();if(!currentUser||!canManageOffice())return;try{await saveCloudState({persistLocal:false});mkMarkGoodSnapshot();setCloudStatus('تم الحفظ والمزامنة');}catch(e){const mkMsg=String(e&&e.message||e);
 if(mkMsg.indexOf('تعارض في تحديث البيانات')===0){
  // Another device saved newer data: the server rejected this change. Revert the screen
  // to the last cloud-confirmed snapshot, then try a guarded background refresh.
  if(mkLastGoodSnapshot){try{db=JSON.parse(mkLastGoodSnapshot);localStorage.setItem(STORAGE_KEY,mkLastGoodSnapshot);}catch(_){}}
  setCloudStatus('تمت استعادة أحدث نسخة محفوظة بعد تعارض الأجهزة');
  render();
  alert(mkMsg+' أعدنا شاشتك لآخر نسخة محفوظة؛ أعد تنفيذ تعديلك.');
  try{await loadCloudState();}catch(_){}
 }else if(mkMsg.indexOf('فشل الحفظ الذري في قاعدة البيانات')===0){
  // The server was reached and rejected the write: revert the on-screen value to the last synced state.
  if(mkLastGoodSnapshot){try{db=JSON.parse(mkLastGoodSnapshot);localStorage.setItem(STORAGE_KEY,mkLastGoodSnapshot);}catch(_){}}
  setCloudStatus('رفض الخادم الحفظ؛ تمت استعادة القيمة السابقة');
  render();
  alert('رفض الخادم حفظ هذا التعديل، فأعدنا القيمة على الشاشة كما كانت قبله. السبب: '+mkMsg);
 }else{setCloudStatus('تعذر المزامنة: '+mkMsg);console.error(e);alert('تم الحفظ محليًا، لكن تعذرت المزامنة مع الإنترنت: '+mkMsg);}}}
function setCloudStatus(t){let el=document.getElementById('cloudStatus');if(el)el.textContent=t;}
/* ---- Speed layer (v14): cheap freshness probe + financial change tracking ----
   Polling used to download the whole office state on every cycle. These helpers
   read only revision tokens and row counts, and remember them after every
   accepted load/save, so a poll costs a few KB instead of the full state. */
let __mkSyncMarkers=null,__mkMarkerSkips=0;
const __mkMarkerSignature=(m)=>m?[m.office||'',m.employee||'',m.financial||'',m.expenses??'',m.documents??'',m.approvals??''].join('|'):null;
function __mkRememberMarkers(m){if(m)__mkSyncMarkers=m;}
function __mkTouchMarkers(partial){if(!__mkSyncMarkers||!partial)return;for(const k in partial){const v=partial[k];if(v!==undefined&&v!==null)__mkSyncMarkers[k]=v;}}
async function mkFetchSyncMarkers(){
 if(!currentUser)return null;
 const staffOnly=currentUser.role==='employee';
 try{
  const requests=[];
  if(!staffOnly)requests.push(sb.from('office_shared_state').select('updated_at').eq('id','main').maybeSingle());
  requests.push(sb.from('employee_shared_state').select('updated_at').eq('id','main').maybeSingle());
  let expensesQuery=sb.from('expenses').select('id',{count:'exact',head:true});
  if(staffOnly)expensesQuery=expensesQuery.eq('employee_id',currentUser.id);
  requests.push(expensesQuery);
  requests.push(sb.from('client_documents').select('id',{count:'exact',head:true}));
  if(!staffOnly)requests.push(sb.from('approval_requests').select('id',{count:'exact',head:true}));
  if(isAdmin())requests.push(sb.from('office_financial_state').select('updated_at').eq('id','main').maybeSingle());
  const results=await Promise.all(requests);
  if(results.some(r=>r&&r.error))return null;
  const at=i=>{const r=results[i];return r&&r.data?String(r.data.updated_at||''):'';};
  const count=i=>{const r=results[i];return r?r.count:null;};
  if(staffOnly)return {office:'',employee:at(0),financial:'',expenses:count(1),documents:count(2),approvals:null};
  return {office:at(0),employee:at(1),financial:isAdmin()?at(5):'',expenses:count(2),documents:count(3),approvals:count(4)};
 }catch(_){return null;}
}
async function mkStateIsStale(){
 const fresh=await mkFetchSyncMarkers();
 if(!fresh)return true;
 if(!__mkSyncMarkers){__mkRememberMarkers(fresh);return false;}
 if(__mkMarkerSignature(fresh)!==__mkMarkerSignature(__mkSyncMarkers)){__mkMarkerSkips=0;return true;}
 __mkMarkerSkips++;
 if(__mkMarkerSkips>=20){__mkMarkerSkips=0;return true;}
 return false;
}
/* ---- Financial change tracking: the ledger is re-read and re-uploaded only
   when its own rows changed, so an ordinary save no longer pays for it. ---- */
const __mkFinancialKeys=['transactions','companyCustodies','companyCustodyTransactions','companyCustodyArchive','clientFeeAgreements','clientFeePayments','manualFeeExpenses','payrollSettings','payrollEntries','fixedCommitments'];
let __mkFinancialFingerprint=null;
function __mkFinancialSnapshot(){try{return JSON.stringify(__mkFinancialKeys.map(k=>db[k]||null));}catch(_){return null;}}
function __mkRememberFinancialFingerprint(){__mkFinancialFingerprint=__mkFinancialSnapshot();}
function __mkFinancialIsDirty(){const now=__mkFinancialSnapshot();return !__mkFinancialFingerprint||now!==__mkFinancialFingerprint;}
function sharedPayload(){return {clients:db.clients||[],cases:db.cases||[],announcements:db.announcements||[],tasks:db.tasks||[],taskArchive:db.taskArchive||[],achievements:db.achievements||[],announcementArchive:db.announcementArchive||[],caseArchive:db.caseArchive||[],clientArchive:db.clientArchive||[],poaArchive:db.poaArchive||[],enumerations:db.enumerations||[],meta:db.meta||{},powerOfAttorneys:db.powerOfAttorneys||[],appealRules:db.appealRules||[],appealCalculations:db.appealCalculations||[],legalHolidays:db.legalHolidays||[]};}
function employeePayload(){return {clients:(db.clients||[]).map(c=>({name:c.name,phone:c.phone||'',phone2:c.phone2||'',powerOfAttorneyNo:c.powerOfAttorneyNo||'',subject:c.subject||'',fees:'',notes:c.notes||''})),cases:(db.cases||[]).filter(c=>!c.archived).map(c=>({...c,caseId:c.caseId||c.id,result:c.result||c.decision||'',history:Array.isArray(c.history)?c.history:[]})),announcements:(db.announcements||[]).filter(a=>!a.archived).map(a=>({client:a.client,number:a.number,court:a.court,bailiff:a.bailiff,deliveryDate:a.deliveryDate,receivedDate:'',status:a.status||'قيد الإعلان',kind:a.kind,session:a.session})),tasks:db.tasks||[],taskArchive:db.taskArchive||[],achievements:db.achievements||[],enumerations:db.enumerations||[],meta:db.meta||{},powerOfAttorneys:db.powerOfAttorneys||[],appealRules:db.appealRules||[],appealCalculations:db.appealCalculations||[],legalHolidays:db.legalHolidays||[]};}
// V9.5.0: Preserve financial rows and honor local updates/tombstones across cloud merges.
function financialRowFingerprint(row){
 if(row&&row.id!==undefined&&row.id!==null&&String(row.id)!=='')return 'id:'+String(row.id);
 const keys=Object.keys(row||{}).sort();
 return 'row:'+JSON.stringify(keys.map(k=>[k,row[k]]));
}
function mergeFinancialRows(localRows,cloudRows){
 // Cloud-only rows are retained; local rows are authoritative for matching IDs.
 // This is essential for tombstones (active=false), edits, and documents attached
 // to an existing custody transaction. Rows without IDs are merged as a multiset.
 const cloud=Array.isArray(cloudRows)?cloudRows:[];
 const local=Array.isArray(localRows)?localRows:[];
 const keyed=new Map(), order=[];
 const noIdCloud=[], noIdLocal=[];
 const hasId=row=>row&&row.id!==undefined&&row.id!==null&&String(row.id)!=='';
 for(const row of cloud){
   if(hasId(row)){const k=String(row.id);if(!keyed.has(k))order.push(k);keyed.set(k,row);}
   else noIdCloud.push(row);
 }
 for(const row of local){
   if(hasId(row)){const k=String(row.id);if(!keyed.has(k))order.push(k);keyed.set(k,row);}
   else noIdLocal.push(row);
 }
 const out=order.map(k=>keyed.get(k));
 const counts=new Map();
 for(const row of noIdCloud){const k=financialRowFingerprint(row);counts.set(k,(counts.get(k)||0)+1);out.push(row);}
 const appended=new Map();
 for(const row of noIdLocal){
   const k=financialRowFingerprint(row),n=appended.get(k)||0;
   if(n>=(counts.get(k)||0)){out.push(row);appended.set(k,n+1);}
   else appended.set(k,n+1);
 }
 return out;
}
function normalizeCloudCommitmentIds(rows){return ensureFixedCommitmentIds(rows);}
function mergeFixedCommitmentRows(localRows,cloudRows){
 const map=new Map();
 normalizeCloudCommitmentIds(cloudRows).forEach(row=>{
   map.set(String(row.id),{...row,active:row?.active!==false});
 });
 // Local state wins for the same persistent ID. An inactive row is a tombstone.
 ensureFixedCommitmentIds(localRows).forEach(row=>{
   const key=String(row.id),prior=map.get(key);
   map.set(key,{...(prior||{}),...row,active:row?.active!==false});
 });
 return Array.from(map.values());
}
function mergeFinancialState(localState,cloudState){
 const l=localState||{}, c=cloudState||{};
 const result={};
 for(const key of ['transactions','companyCustodies','companyCustodyTransactions','companyCustodyArchive','clientFeeAgreements','clientFeePayments','manualFeeExpenses','payrollSettings','payrollEntries']){
   result[key]=mergeFinancialRows(l[key],c[key]);
 }
 result.fixedCommitments=mergeFixedCommitmentRows(l.fixedCommitments,c.fixedCommitments);
 return result;
}
// V9.4.9: Some earlier releases stored financial arrays inside office_shared_state.data.
// The dedicated office_financial_state record is authoritative when IDs collide, while
// unique legacy rows are recovered non-destructively and then persisted on the next save.
function mergeFinancialSources(legacySharedData,dedicatedFinancialData){
 const legacy=legacySharedData||{}, dedicated=dedicatedFinancialData||{}, result={};
 for(const key of ['transactions','companyCustodies','companyCustodyTransactions','companyCustodyArchive','clientFeeAgreements','clientFeePayments','manualFeeExpenses','payrollSettings','payrollEntries']){
   result[key]=mergeFinancialRows(dedicated[key],legacy[key]);
 }
 // Dedicated tombstones/status win for matching IDs; unique legacy commitments are retained.
 result.fixedCommitments=mergeFixedCommitmentRows(dedicated.fixedCommitments,legacy.fixedCommitments);
 return result;
}
// Atomic state persistence: the database function validates all expected revisions under one transaction.
function stateConflictError(){return new Error('تعارض في تحديث البيانات: جهاز آخر حفظ تغييرات أحدث. لم نستبدل بياناته. أعد تحميل البيانات ثم أعد تنفيذ تعديلك.');}
function __mkTrimState(v){
 if(Array.isArray(v))return v.map(__mkTrimState);
 if(v&&typeof v==='object'){const o={};for(const k in v){const x=__mkTrimState(v[k]);if(x===''||x==null||(Array.isArray(x)&&x.length===0))continue;o[k]=x;}return o;}
 return v;
}
function __mkPayloadStamp(o){const t=JSON.stringify(o);let h=0;for(let i=0;i<t.length;i+=97){h=(h*31+t.charCodeAt(i))|0;}return t.length+':'+h;}
let __mkLastEmployeeStamp=null;
let __mkServerSnapshot=null;
function __mkSnapshotOf(p){const o={};for(const k in p){if(p[k]===undefined||p[k]===null)continue;o[k]=JSON.stringify(p[k]);}return o;}
function __mkRememberServerState(sec,sharedVal,employeeVal){
 __mkServerSnapshot=__mkServerSnapshot||{};
 if(sharedVal!==undefined){__mkServerSnapshot.shared=__mkServerSnapshot.shared||{};__mkServerSnapshot.shared[sec]=JSON.stringify(sharedVal);}
 if(employeeVal!==undefined){__mkServerSnapshot.employee=__mkServerSnapshot.employee||{};__mkServerSnapshot.employee[sec]=JSON.stringify(employeeVal);}
}
function __mkChangedSections(prev,payload){const out=[];for(const k in payload){const t=__mkTrimState(payload[k]);if(t===undefined||t===null)continue;const j=JSON.stringify(t);if(!prev){out.push([k,t]);continue;}if(prev[k]===undefined&&(j==='[]'||j==='{}'))continue;if(prev[k]!==j)out.push([k,t]);}return out;}
async function __mkSaveDelta(shared,employee){
 const prev=__mkServerSnapshot||{};
 const sh=shared?__mkChangedSections(prev.shared,shared):[];
 const em=employee?__mkChangedSections(prev.employee,employee):[];
 if(!sh.length&&!em.length){window.__mkSelfSaveAt=Date.now();__mkTouchMarkers({office:cloudStateVersions.office_shared_state,employee:cloudStateVersions.employee_shared_state,financial:cloudStateVersions.office_financial_state});return {};}
 const secs=[...new Set([...sh.map(x=>x[0]),...em.map(x=>x[0])])];
 if(secs.length>6)return null;
 let v={};
 for(const sec of secs){
  const a=sh.find(x=>x[0]===sec), b=em.find(x=>x[0]===sec);
  const r=await sb.rpc('maktaby_save_state_delta',{p_section:sec,p_shared_section:a?a[1]:null,p_employee_section:b?b[1]:null,p_financial_section:null,p_expected_shared_updated_at:a?cloudStateVersions.office_shared_state:null,p_expected_employee_updated_at:b?cloudStateVersions.employee_shared_state:null,p_expected_financial_updated_at:null});
  if(r.error)throw r.error;
  v=Object.assign(v,r.data||{});
  if(a&&v.office_shared_state_updated_at)cloudStateVersions.office_shared_state=v.office_shared_state_updated_at;
  if(b&&v.employee_shared_state_updated_at)cloudStateVersions.employee_shared_state=v.employee_shared_state_updated_at;
  __mkRememberServerState(sec,a?a[1]:undefined,b?b[1]:undefined);
 }
 window.__mkSelfSaveAt=Date.now();__mkTouchMarkers({office:cloudStateVersions.office_shared_state,employee:cloudStateVersions.employee_shared_state,financial:cloudStateVersions.office_financial_state});
 return v;
}
async function callAtomicStateSave({shared=null,employee=null,financial=null}={}){
 if(financial!==null&&!isAdmin())throw new Error('حفظ السجل المالي متاح للمدير فقط.');
 if(financial===null&&shared!==null&&employee!==null){
  try{const dv=await __mkSaveDelta(shared,employee);if(dv)return dv;}
  catch(e){const dm=String((e&&(e.message||e.details))||e||'');if(/MAKTABY_CONFLICT|40001|revision conflict/i.test(dm))throw stateConflictError();}
 }
 if(shared!==null)shared=__mkTrimState(shared);
 if(employee!==null){employee=__mkTrimState(employee);const st=__mkPayloadStamp(employee);if(st===__mkLastEmployeeStamp)employee=null;else __mkLastEmployeeStamp=st;}
 const result=await sb.rpc('maktaby_save_state_atomic',{
   p_shared_data:shared,
   p_employee_data:employee,
   p_financial_data:financial,
   p_expected_shared_updated_at:cloudStateVersions.office_shared_state,
   p_expected_employee_updated_at:cloudStateVersions.employee_shared_state,
   p_expected_financial_updated_at:cloudStateVersions.office_financial_state
 });
 if(result.error){
   const msg=String(result.error.message||result.error.details||'');
   if(/MAKTABY_CONFLICT|40001|revision conflict/i.test(msg))throw stateConflictError();
   throw new Error('فشل الحفظ الذري في قاعدة البيانات: '+msg);
 }
 const v=result.data||{};
 if(shared!==null&&Object.prototype.hasOwnProperty.call(v,'office_shared_state_updated_at'))cloudStateVersions.office_shared_state=v.office_shared_state_updated_at;
 if(employee!==null&&Object.prototype.hasOwnProperty.call(v,'employee_shared_state_updated_at'))cloudStateVersions.employee_shared_state=v.employee_shared_state_updated_at;
 if(financial!==null&&Object.prototype.hasOwnProperty.call(v,'office_financial_state_updated_at'))cloudStateVersions.office_financial_state=v.office_financial_state_updated_at;
 if(shared!==null){__mkServerSnapshot=__mkServerSnapshot||{};__mkServerSnapshot.shared=__mkSnapshotOf(shared);}
 if(employee!==null){__mkServerSnapshot=__mkServerSnapshot||{};__mkServerSnapshot.employee=__mkSnapshotOf(employee);}
 window.__mkSelfSaveAt=Date.now();__mkTouchMarkers({office:cloudStateVersions.office_shared_state,employee:cloudStateVersions.employee_shared_state,financial:cloudStateVersions.office_financial_state});
 return v;
}
async function persistFinancialStateAtomic(localState,errorPrefix='تعذر حفظ الحسابات'){
 if(!isAdmin())throw new Error('حفظ السجل المالي متاح للمدير فقط.');
 const current=await sb.from('office_financial_state').select('data,updated_at').eq('id','main').maybeSingle();
 if(current.error)throw new Error(errorPrefix+': تعذرت قراءة النسخة الحالية: '+current.error.message);
 const actual=current.data?.updated_at??null, expected=cloudStateVersions.office_financial_state;
 if(actual!==expected)throw stateConflictError();
 const cloud=current.data?.data||{};
 const merged=mergeFinancialState(localState||db,cloud);
 const payload={...cloud,...merged};
 await callAtomicStateSave({financial:payload});
 Object.assign(db,merged);
 localStorage.setItem(STORAGE_KEY,JSON.stringify(db));
 __mkRememberFinancialFingerprint();
 return merged;
}
async function saveCloudState({persistLocal=true}={}){
 if(!canManageOffice())throw new Error('ليس لديك صلاحية تعديل بيانات المكتب');
 // Only the admin may read/merge/write the financial state. Office managers
 // save shared + employee state without sending a financial payload to the RPC.
 let merged=null, financialPayload=null;
 // Speed: the ledger is read, merged and re-uploaded only when its own rows changed.
 if(isAdmin()&&__mkFinancialIsDirty()){
   const current=await sb.from('office_financial_state').select('data,updated_at').eq('id','main').maybeSingle();
   if(current.error)throw new Error('تعذر قراءة الحسابات السحابية قبل الحفظ؛ أوقفنا الحفظ لحماية البيانات: '+current.error.message);
   if((current.data?.updated_at??null)!==cloudStateVersions.office_financial_state)throw stateConflictError();
   const cloudFinancial=current.data?.data||{};
   merged=mergeFinancialState(db,cloudFinancial);
   financialPayload={...cloudFinancial,...merged};
 }
 await callAtomicStateSave({shared:sharedPayload(),employee:employeePayload(),financial:financialPayload});
 if(merged)Object.assign(db,merged);
 __mkRememberFinancialFingerprint();
 // save() already persisted the exact local snapshot before the network request.
 // Avoid a second synchronous full-database stringify/write on the common save path.
 if(persistLocal)localStorage.setItem(STORAGE_KEY,JSON.stringify(db));
}
let __mkOpSaveRunning=null,__mkOpSaveAgain=false,__mkOpRetryTimer=null,__mkOpRetryCount=0;
function saveOperationalStateQueued(){
 if(__mkOpSaveRunning){__mkOpSaveAgain=true;return __mkOpSaveRunning;}
 __mkOpSaveRunning=(async()=>{try{do{__mkOpSaveAgain=false;await saveOperationalStateV10();}while(__mkOpSaveAgain);}finally{__mkOpSaveRunning=null;}})();
 return __mkOpSaveRunning;
}
function scheduleOperationalRetry(){
 if(__mkOpRetryTimer||__mkOpRetryCount>=5)return;
 const wait=Math.min(30000,4000*Math.pow(2,__mkOpRetryCount));__mkOpRetryCount++;
 __mkOpRetryTimer=setTimeout(()=>{__mkOpRetryTimer=null;saveOperationalStateQueued().then(()=>{__mkOpRetryCount=0;setCloudStatus('تم حفظ البيانات التشغيلية ومزامنتها');}).catch(()=>scheduleOperationalRetry());},wait);
}
async function saveOperationalStateV10(){
 if(!canManageOffice())throw new Error('مزامنة المهام والجلسات متاحة للإدارة فقط.');
 // Tasks and case/session changes do not need to read or rewrite the financial ledger.
 // Keep the same atomic RPC and revision guards, but send only operational state.
 localStorage.setItem(STORAGE_KEY,JSON.stringify(db));
 await callAtomicStateSave({shared:sharedPayload(),employee:employeePayload()});
 mkMarkGoodSnapshot();
}
function mapCloudExpense(x){return {date:x.expense_date,client:x.client_name||'',clientId:x.client_id||null,caseId:x.case_id||null,feeFileId:x.fee_file_id||null,kind:'منصرف',category:x.expense_type,title:x.description,amount:x.amount,employee:x.employee_name||'',employeeId:x.employee_id,enteredBy:x.employee_name||'',notes:x.description,approvalStatus:x.approval_status||'approved',reviewNote:x.review_note||'',cloudId:x.id};}

// V9.4.5: merge local enumeration migration rows with cloud rows.
function enumerationLegacyKey(x) {
  return ['accused','caseNumber','enrollmentNumber','court','prosecution','lastSessionDate','lastQuestionDate','victim']
    .map(k => String(x?.[k] ?? '').trim().replace(/\s+/g, ' ')).join('|');
}
function ensureEnumerationIds(rows) {
  return (Array.isArray(rows) ? rows : []).map(row => ({
    ...row,
    _maktabyId: row?._maktabyId || ('enum-' + encodeURIComponent(enumerationLegacyKey(row)).slice(0, 180))
  }));
}
function mergeEnumerationRows(cloudRows, localRows) {
  // Stable identity prevents an edited record from being re-imported as a second row.
  const rows = ensureEnumerationIds(cloudRows);
  const byId = new Map(rows.map((row, index) => [row._maktabyId, index]));
  ensureEnumerationIds(localRows).forEach(row => {
    const index = byId.get(row._maktabyId);
    if (index === undefined) { byId.set(row._maktabyId, rows.length); rows.push(row); }
    else rows[index] = row;
  });
  return rows;
}

async function loadCloudState(){
 // V9.5.1 FIX2: a session editor is an active editing surface even though it is
 // inline (not inside #modal). Gate both the start and completion of every fetch.
 const modalIsOpen=()=>!!document.querySelector('#modal.show');
 const sessionEditorIsActive=()=>{const el=document.activeElement;return !!(page==='cases'&&el&&el.matches&&el.matches('#app .session-view input, #app .session-view textarea, #app .session-view select'));};
 const editingIsActive=()=>modalIsOpen()||sessionEditorIsActive()||!!window.__maktabySessionWriteInProgress;
 if(editingIsActive()){window.__maktabyCloudRefreshPending=true;return;}
 const stateTable=currentUser.role==='employee'?'employee_shared_state':'office_shared_state';
 const {data:shared,error}=await sb.from(stateTable).select('data,updated_at').eq('id','main').maybeSingle();
 if(error)throw error;
 const loadedSharedVersion=shared?.updated_at??null;
 const loadedOfficeSharedVersion=stateTable==='office_shared_state'?loadedSharedVersion:cloudStateVersions.office_shared_state;
 const loadedEmployeeSharedVersion=stateTable==='employee_shared_state'?loadedSharedVersion:cloudStateVersions.employee_shared_state;
 let financial=null, expenses=[], walletTransactions=[], clientDocuments=[], employees=null, approvalRequests=null, initializeCloudState=false;
 if(!shared){
   if(canManageOffice()){
     initializeCloudState=!modalIsOpen()&&confirm('لا توجد بيانات سابقة على السحابة. هل تريد رفع بيانات نسخة V3 الموجودة على هذا الجهاز لأول مرة؟');
   }else{throw new Error('لم يرفع المدير بيانات المكتب بعد.');}
 }
 // Fetch independent cloud resources concurrently. The old sequence waited for
 // each Supabase round-trip before starting the next one, making every refresh
 // feel like a chain of loading pauses. No writes or merge rules are changed.
 let q=sb.from('expenses').select('id,expense_date,client_name,client_id,case_id,fee_file_id,expense_type,description,amount,employee_name,employee_id,approval_status,review_note').order('expense_date',{ascending:false});
 if(currentUser.role==='employee')q=q.eq('employee_id',currentUser.id);
 let wq=sb.from('wallet_transactions').select('employee_id,entry_type,amount').order('created_at',{ascending:false});
 if(currentUser.role==='employee')wq=wq.eq('employee_id',currentUser.id);
 const requests=[
   q,
   wq,
   sb.from('client_documents').select('id,client_name,category,file_name,storage_path,mime_type,size_bytes,is_profile_photo,uploaded_by,created_at').order('created_at',{ascending:false})
 ];
 const indexes={expenses:0,wallet:1,documents:2};
 if(canManageOffice()){
   indexes.profiles=requests.length;
   requests.push(sb.from('profiles').select('id,full_name,username,role,active').eq('active',true));
   indexes.approvals=requests.length;
   requests.push(sb.from('approval_requests').select('id,requested_by,requested_by_name,request_type,payload,status,created_at,reviewed_by,reviewed_by_name,reviewed_at,review_note').order('created_at',{ascending:false}));
   indexes.employeeVersion=requests.length;
   requests.push(sb.from('employee_shared_state').select('updated_at').eq('id','main').maybeSingle());
   if(isAdmin()){
     indexes.financial=requests.length;
     requests.push(sb.from('office_financial_state').select('data,updated_at').eq('id','main').maybeSingle());
   }
 }
 const results=await Promise.all(requests);
 const labels=['expenses','wallet transactions','client documents','profiles','approval requests','employee state version','financial state'];
 results.forEach((r,i)=>{if(r.error)throw new Error('تعذر تحميل '+(labels[i]||'بيانات السحابة')+': '+r.error.message);});
 expenses=results[indexes.expenses].data||[];
 walletTransactions=results[indexes.wallet].data||[];
 clientDocuments=results[indexes.documents].data||[];
 if(canManageOffice()){
   employees=(results[indexes.profiles].data||[]).map(p=>({id:p.id,username:p.username||'',name:p.full_name||'',role:p.role}));
   approvalRequests=results[indexes.approvals].data||[];
   var loadedEmployeeVersion=results[indexes.employeeVersion].data?.updated_at??null;
   if(isAdmin()){
     const financialRow=results[indexes.financial].data;
     financial=financialRow?.data&&typeof financialRow.data==='object'?financialRow.data:null;
     var loadedFinancialVersion=financialRow?.updated_at??null;
   }
 }
 // Critical second check: the form may have opened while Supabase was responding.
 // In that case discard this refresh result; never replace live form state.
 if(editingIsActive()){window.__maktabyCloudRefreshPending=true;return;}
 // Commit revision tokens only after the fetched payload is accepted. A discarded
 // refresh must never advance the token and authorize stale local data to overwrite it.
 cloudStateVersions.office_shared_state=loadedOfficeSharedVersion;
 cloudStateVersions.employee_shared_state=canManageOffice()?loadedEmployeeVersion:loadedEmployeeSharedVersion;
 if(isAdmin())cloudStateVersions.office_financial_state=loadedFinancialVersion;
 if(initializeCloudState)await saveCloudState();
 if(shared){
   const d=shared.data||{};
   if((!Array.isArray(d.taskArchive)&&(db.taskArchive||[]).length)||(!Array.isArray(d.achievements)&&(db.achievements||[]).length))__maktabyTaskArchiveMigrationPending=true;
   db.clients=d.clients||[];db.clients.forEach(c=>{c.fees=c.fees||''});if(currentUser&&currentUser.role==='employee')db.clients.forEach(c=>{c.fees=''});
   db.cases=(d.cases||[]).map((c,i)=>({...c,caseId:c.caseId||c.id||('legacy-case-'+encodeURIComponent([c.client||'',c.number||'',c.court||'',c.date||''].join('|')).slice(0,140)),result:c.result||c.decision||'',history:Array.isArray(c.history)?c.history:[]}));db.announcements=d.announcements||[];db.tasks=Array.isArray(d.tasks)?d.tasks:[];db.tasks.forEach(ensureTaskIdentityV10);
   db.taskArchive=Array.isArray(d.taskArchive)?d.taskArchive:(db.taskArchive||[]);db.achievements=Array.isArray(d.achievements)?d.achievements:(db.achievements||[]);db.announcementArchive=d.announcementArchive||[];db.caseArchive=d.caseArchive||[];db.clientArchive=d.clientArchive||[];db.poaArchive=d.poaArchive||[];db.clientTimeline=Array.isArray(d.clientTimeline)?d.clientTimeline:(db.clientTimeline||[]);
   const cloudEnumerationCount=Array.isArray(d.enumerations)?d.enumerations.length:0;
   db.appealRules=Array.isArray(d.appealRules)?d.appealRules:(db.appealRules||[]);db.appealCalculations=Array.isArray(d.appealCalculations)?d.appealCalculations:(db.appealCalculations||[]);db.legalHolidays=Array.isArray(d.legalHolidays)?d.legalHolidays:(db.legalHolidays||[]);db.enumerations=mergeEnumerationRows(d.enumerations,db.enumerations);db.powerOfAttorneys=d.powerOfAttorneys||db.powerOfAttorneys||[];
   // Publish recovered local rows without replacing other shared office data.
   if(canManageOffice() && db.enumerations.length>cloudEnumerationCount){
     try {
       const repairedData={...d,enumerations:db.enumerations};
       await callAtomicStateSave({shared:repairedData});
     } catch(repairError) { console.error('Enumeration cloud repair failed:',repairError); }
   }
 }
 if(isAdmin()){
   // Recover financial arrays written by pre-split releases from office_shared_state.data.
   // The dedicated financial record takes precedence for matching IDs; unique legacy rows survive.
   const legacyFinancial=(shared&&shared.data&&typeof shared.data==='object')?shared.data:{};
   const financialSources=mergeFinancialSources(legacyFinancial,financial||{});
   // Never let an empty/missing cloud array erase locally available financial records.
   const mergedFinancial=mergeFinancialState(db,financialSources);
   Object.assign(db,mergedFinancial);
   if(financial?.clientFees){const fm=new Map(financial.clientFees.map(x=>[x.name,x.fees]));db.clients.forEach(c=>{if(!c.fees&&fm.has(c.name))c.fees=fm.get(c.name);});}
 }else{db.transactions=[];}
 db.cloudExpenses=expenses.map(mapCloudExpense);db.walletTransactions=walletTransactions;db.clientDocuments=clientDocuments;
 if(canManageOffice()){
   db.employees=employees||[];db.approvalRequests=approvalRequests||[];
   knownPendingApprovalIds=new Set(db.approvalRequests.filter(x=>x.status==='pending').map(x=>x.id));
 }else{db.employees=db.employees||[];db.approvalRequests=[];}
 const overdueTasksChanged=syncOverdueSessionDecisionTasksV10();
 localStorage.setItem(STORAGE_KEY,JSON.stringify(db));
 mkMarkGoodSnapshot();
 if((overdueTasksChanged||__maktabyTaskArchiveMigrationPending)&&canManageOffice()){
   try{await saveOperationalStateV10();__maktabyTaskArchiveMigrationPending=false;setCloudStatus(overdueTasksChanged?'تم إنشاء مهام الجلسات المنتهية ومزامنتها':'تمت مزامنة أرشيف المهام والإنجازات');}
   catch(syncErr){setCloudStatus('بيانات المهام محفوظة محليًا — المزامنة معلقة');console.warn('[MAKTABY overdue session tasks/archive migration]',syncErr);}
 }
 // Speed layer: remember what the server holds so the next poll can be a cheap
 // revision check and the next save can send only the sections that changed.
 __mkRememberFinancialFingerprint();
 try{__mkServerSnapshot={shared:__mkSnapshotOf(sharedPayload()),employee:__mkSnapshotOf(employeePayload())};}catch(_){__mkServerSnapshot=null;}
 try{__mkRememberMarkers(await mkFetchSyncMarkers());}catch(_){}
 render();
}
// Performance hardening: collapse overlapping full refreshes into one in-flight
// Supabase read. Financial balances and approval state are never served from TTL cache.
let __maktabyCloudRefreshInFlight=null;
const __maktabyLoadCloudStateOriginal=loadCloudState;
loadCloudState=async function(){
 if(__maktabyCloudRefreshInFlight)return __maktabyCloudRefreshInFlight;
 const task=Promise.resolve().then(()=>__maktabyLoadCloudStateOriginal());
 __maktabyCloudRefreshInFlight=task;
 try{return await task;}finally{if(__maktabyCloudRefreshInFlight===task)__maktabyCloudRefreshInFlight=null;}
};

async function refreshCloud(){try{await loadCloudState();}catch(e){console.error('refresh',e);}}

function exportBackup(){if(!isAdmin()){alert('النسخة الاحتياطية متاحة للمدير فقط.');return;}const blob=new Blob([JSON.stringify(db,null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='MAKTABY_LAW_OFFICE_V9_BACKUP_'+today()+'.json';a.click();URL.revokeObjectURL(a.href)}
function importOfficeData(ev){
 if(!isAdmin()){alert('استيراد البيانات متاح للمدير فقط.');return;}
 const f=ev.target.files&&ev.target.files[0];if(!f)return;
 if(f.size>20*1024*1024){alert('حجم الملف أكبر من الحد المسموح (20 ميجابايت).');ev.target.value='';return;}
 if(!/\.json$/i.test(f.name)){alert('الاستيراد الحالي يقبل ملفات JSON الاحتياطية فقط، وليس ملفات Excel مباشرة.');ev.target.value='';return;}
 const rd=new FileReader();rd.onload=async()=>{
  const previous=JSON.parse(JSON.stringify(db));
  try{
   const d=JSON.parse(String(rd.result||''));
   if(!d||typeof d!=='object'||Array.isArray(d))throw new Error('بنية الملف غير صحيحة.');
   for(const k of ['clients','cases','announcements'])if(!Array.isArray(d[k]))throw new Error('الملف غير مكتمل: قائمة '+k+' غير موجودة أو ليست قائمة بيانات.');
   for(const k of ['clients','cases','announcements'])if(d[k].some(x=>!x||typeof x!=='object'||Array.isArray(x)))throw new Error('توجد سجلات غير صالحة داخل '+k+'.');
   const restored={...d,clients:d.clients,cases:d.cases,announcements:d.announcements,transactions:Array.isArray(d.transactions)?d.transactions:[],tasks:Array.isArray(d.tasks)?d.tasks:[],employees:Array.isArray(d.employees)?d.employees:[],announcementArchive:Array.isArray(d.announcementArchive)?d.announcementArchive:[],caseArchive:Array.isArray(d.caseArchive)?d.caseArchive:[],clientArchive:Array.isArray(d.clientArchive)?d.clientArchive:[],enumerations:Array.isArray(d.enumerations)?d.enumerations:[],achievements:Array.isArray(d.achievements)?d.achievements:[]};
   restored.cases.forEach(c=>{c.history=Array.isArray(c.history)?c.history:[];c.archived=!!c.archived;});
   db=restored;await saveCloudState();localStorage.setItem(STORAGE_KEY,JSON.stringify(db));
   alert('تم التحقق من الملف واستيراده ومزامنته بنجاح: '+db.clients.length+' موكل، '+db.cases.length+' قضية/جلسة، '+db.announcements.length+' إعلان.');render();
  }catch(err){db=previous;localStorage.setItem(STORAGE_KEY,JSON.stringify(db));render();alert('لم يكتمل الاستيراد، وتمت إعادة بيانات هذه الجلسة إلى حالتها السابقة. السبب: '+(err.message||err));}
  ev.target.value='';
 };rd.onerror=()=>{alert('تعذرت قراءة الملف.');ev.target.value='';};rd.readAsText(f,'utf-8');
}
function esc(s=''){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function ensureTaskIdentityV10(task){if(!task||typeof task!=='object')return '';const id=String(task._id||task.id||'').trim();if(id){task._id=id;return id;}const generated='task-'+(globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,12));task._id=generated;return generated;}
function taskStatusIsCompletedV10(status){return ['تم التنفيذ','منتهي','منفذ','completed','done'].includes(String(status||'').trim().toLocaleLowerCase('ar'));}
function isPendingDecisionSessionV10(c){return !!(c&&!c.archived&&String(c.date||'').slice(0,10)<today()&&!String(c.result||'').trim()&&!c.decisionReceivedAt);}
function syncOverdueSessionDecisionTasksV10(){
 let changed=false;if(!Array.isArray(db.tasks))db.tasks=[];if(!Array.isArray(db.taskArchive))db.taskArchive=[];
 (db.cases||[]).forEach(c=>{
  if(!isPendingDecisionSessionV10(c))return;
  const caseId=String(c.caseId||c.id||'');if(!caseId)return;
  const sourceKey='session-decision:'+caseId+':'+String(c.date||'');
  const archived=db.taskArchive.some(t=>t&&t.sourceKey===sourceKey);if(archived)return;
  let task=db.tasks.find(t=>t&&t.sourceKey===sourceKey);
  const details={_id:task?._id||('task-session-decision-'+caseId+'-'+String(c.date||'').replace(/[^0-9]/g,'')),sourceKey,source:'جلسات مطلوب قرارها',sourceCaseId:caseId,client:c.client||'',clients:Array.isArray(c.clients)&&c.clients.length?c.clients:[c.client].filter(Boolean),court:c.court||'',caseNumber:c.number||'',subject:c.subject||'',circuit:c.circuit||'',venue:c.venue||'',roll:c.roll||'',caseType:c.caseType||'',sessionDate:String(c.date||''),task:'الحصول على قرار الجلسة وتحديث موعد الجلسة القادمة',kind:'قرار',date:today(),assignee:c.assignee||'الإداري',priority:'عاجلة',status:'مطلوب'};
  if(task){const before=JSON.stringify([task.client,task.court,task.caseNumber,task.subject,task.circuit,task.venue,task.roll,task.sessionDate,task.task]);Object.assign(task,details);if(before!==JSON.stringify([task.client,task.court,task.caseNumber,task.subject,task.circuit,task.venue,task.roll,task.sessionDate,task.task]))changed=true;}
  else{db.tasks.push({...details,history:[],createdAt:new Date().toISOString()});changed=true;}
 });
 return changed;
}
function tasks(){let generated=[];db.cases.filter(c=>!c.archived).forEach(c=>{if(!c.date||!c.court)return;if(c.date===plus(1)&&(/العبور/.test(c.court)||/إنذار|انذار|إعلان|اعلان/.test(c.action||'')))generated.push({date:c.date,court:c.court,client:c.client,task:'استلام الإنذارات / الإعلانات',status:'مطلوب',source:'جلسة الغد',assignee:'الإداري'});});db.announcements.filter(a=>!a.archived&&!a.delivered&&!a.receivedDate&&a.status!=='تم الاستلام').forEach(a=>generated.push({date:a.deliveryDate||a.session||today(),court:a.court,client:a.client,task:'متابعة واستلام الإعلان رقم '+(a.number||'—'),status:(a.deliveryDate||a.session)&&((a.deliveryDate||a.session)<today())?'متأخر':'مطلوب',source:'الإعلانات',assignee:'الإداري'}));return [...db.tasks,...generated].sort((a,b)=>String(a.court||'').localeCompare(String(b.court||''),'ar')||String(a.date||'').localeCompare(String(b.date||'')))}
async function submitApprovalRequest(requestType,payload){try{const {data:{user}}=await sb.auth.getUser();if(!user?.id)throw new Error('انتهت جلسة الدخول؛ سجل الدخول مرة أخرى.');const row={requested_by:user.id,requested_by_name:currentUser.name,request_type:requestType,payload,status:'pending'};const {error}=await sb.from('approval_requests').insert(row);if(error)throw error;alert('تم إرسال الطلب للمدير/مديرة المكتب لاعتماده قبل تعديل السجل.');return true;}catch(e){alert('تعذر إرسال طلب الاعتماد: '+e.message);return false;}}
async function reviewApproval(id,approve){if(!canReview())return;const req=(db.approvalRequests||[]).find(x=>x.id===id);if(!req||req.status!=='pending')return;const note=prompt(approve?'ملاحظة الاعتماد (اختياري)':'سبب الرفض (اختياري)','');if(note===null)return;try{if(approve){const p=req.payload||{};if(req.request_type==='session_create'){const rec={...(p.record||{}),caseId:p.record?.caseId||p.record?.id||('case-'+(globalThis.crypto?.randomUUID?.()||Date.now())),history:Array.isArray(p.record?.history)?p.record.history:[],archived:false,result:p.record?.result||p.record?.decision||''};if(!rec.client||!rec.number||!rec.court||!rec.date)throw new Error('بيانات الجلسة غير مكتملة.');db.cases.push(rec);syncSessionRequiredTaskV10(rec);}else if(req.request_type==='session_record_update'){const updated=p.updated||{};let idx=-1;if(p.caseId||p.original?.caseId||p.original?.id){const key=String(p.caseId||p.original?.caseId||p.original?.id);idx=db.cases.findIndex(x=>String(x.caseId||x.id||'')===key);}if(idx<0&&p.original){idx=db.cases.findIndex(x=>String(x.number||'')===String(p.original.number||'')&&String(x.client||'')===String(p.original.client||'')&&String(x.date||'')===String(p.original.date||'')&&String(x.court||'')===String(p.original.court||''));}if(idx<0)throw new Error('لم نعثر على القضية الأصلية بصورة آمنة؛ لم يتم تطبيق التعديل.');const c=db.cases[idx];db.cases[idx]={...c,...updated,caseId:c.caseId||c.id||p.caseId||('case-'+Date.now()),result:updated.result??updated.decision??c.result??'',history:Array.isArray(c.history)?c.history:[]};syncSessionRequiredTaskV10(db.cases[idx]);}else if(req.request_type==='announcement_create'){const rec={...(p.record||{}),delivered:false,archived:false,receivedDate:'',receivedBy:'',status:'قيد الإعلان'};if(!rec.client||!rec.court)throw new Error('بيانات الإعلان غير مكتملة.');db.announcements.push(rec);}else if(req.request_type==='session_update'){let c=(p.caseId?db.cases.find(x=>String(x.caseId||x.id||'')===String(p.caseId)):null)||db.cases.find(x=>String(x.number||'')===String(p.caseNumber||'')&&String(x.client||'')===String(p.client||'')&&String(x.date||'')===String(p.currentDate||''));if(!c)throw new Error('القضية غير موجودة أو تغير تاريخها قبل الاعتماد.');c.history=Array.isArray(c.history)?c.history:[];if(isPendingDecisionSessionV10(c)&&p.decision&&!p.nextDate)throw new Error('بعد تسجيل قرار الجلسة المنتهية، حدد تاريخ الجلسة القادمة؛ وللحكم النهائي استخدم الأرشفة.');if(p.nextDate){if(p.nextDate<=c.date)throw new Error('تاريخ الجلسة الجديدة يجب أن يكون بعد الحالية.');if(isPendingDecisionSessionV10(c)&&!String(p.decision||'').trim())throw new Error('يجب تسجيل قرار الجلسة المنتهية قبل ترحيلها.');const oldDate=c.date;c.history.push({date:oldDate,roll:String(c.roll||'').trim(),subject:c.subject||'',circuit:c.circuit||'',venue:c.venue||'',decision:p.decision||c.result||'',reason:p.reason||c.adjournment||'',savedAt:today()});c.previousSession=oldDate;c.date=p.nextDate;c.roll='';c.lastDecisionDate=today();c.decisionReceivedAt=new Date().toISOString();c.lastSessionDecision=p.decision||c.result||'';c.result='';}else if(p.decision){c.result=p.decision;c.decisionReceivedAt=new Date().toISOString();}if(p.decision)completeSessionDecisionTaskV10({...c,previousSession:p.nextDate?p.currentDate:c.date},p.decision);if(p.reason)c.adjournment=p.reason;if(!p.nextDate&&p.roll!==undefined)c.roll=String(p.roll||'').trim();}else if(req.request_type==='announcement_received'){const a=db.announcements.find(x=>String(x.number||'')===String(p.number||'')&&String(x.client||'')===String(p.client||''));if(!a)throw new Error('الإعلان غير موجود.');const i=db.announcements.indexOf(a);a.receivedDate=p.receivedDate||today();a.receivedBy=p.receivedBy||req.requested_by_name||'';a.delivered=true;a.archived=true;a.status='تم الاستلام';db.announcementArchive.push({...a,archiveDate:today()});db.announcements.splice(i,1);}else if(req.request_type==='announcement_update'){const a=db.announcements.find(x=>String(x.number||'')===String(p.original?.number||'')&&String(x.client||'')===String(p.original?.client||'')&&String(x.court||'')===String(p.original?.court||''));if(!a)throw new Error('الإعلان المطلوب تعديله لم يعد موجودًا.');Object.assign(a,p.updated||{});if(a.receivedDate){const i=db.announcements.indexOf(a);a.delivered=true;a.archived=true;a.status='تم الاستلام';db.announcementArchive.push({...a,archiveDate:today()});db.announcements.splice(i,1);}}else if(req.request_type==='task_create'){const created={...(p.updated||{}),priority:p.updated?.priority||'عادية',history:Array.isArray(p.updated?.history)?p.updated.history:[]};recordTaskHistoryV106(created,'إنشاء معتمد',{task:created.task,assignee:created.assignee,date:created.date,priority:created.priority,status:created.status},req.requested_by_name||'الموظف');db.tasks.push(created);if(taskStatusIsCompletedV10(created.status)){created.status='تم التنفيذ';created.completionDate=created.completionDate||today();created.completionNote=String(created.completionNote||created.notes||'').trim();created.completedBy=created.completedBy||created.assignee||req.requested_by_name||'غير محدد';archiveCompletedTaskV109(created,db.tasks.length-1,currentUser?.name||'الإدارة');}}else if(req.request_type==='task_update'){const key=p.original?._id;const matchTask=x=>(key&&String(x?._id||'')===String(key))||(!key&&x?.task===p.original?.task&&x?.date===p.original?.date&&x?.assignee===p.original?.assignee);const idx=db.tasks.findIndex(matchTask);if(idx<0){const alreadyArchived=(db.taskArchive||[]).find(matchTask);if(!(p.completionRequest&&alreadyArchived&&taskStatusIsCompletedV10(alreadyArchived.status)))throw new Error('المهمة المطلوب تعديلها لم تعد موجودة.');}else{const before={...db.tasks[idx]};const updated={...db.tasks[idx],...(p.updated||{})};recordTaskHistoryV106(updated,p.completionRequest?'طلب إنهاء معتمد':'تعديل معتمد',taskChangeSummaryV106(before,updated),req.requested_by_name||'الموظف');
 if(p.completionRequest||taskStatusIsCompletedV10(updated.status)){updated.status='تم التنفيذ';updated.approvedCompletionAt=new Date().toISOString();updated.approvedCompletionBy=currentUser?.name||'الإدارة';archiveCompletedTaskV109(updated,idx,currentUser?.name||'الإدارة');
 }else db.tasks[idx]=updated;}}else if(req.request_type==='enumeration_create'){db.enumerations.push(p.record||{});}if(['task_create','task_update','session_create','session_record_update','session_update'].includes(req.request_type))await saveOperationalStateV10();else await saveCloudState();}const {error}=await sb.from('approval_requests').update({status:approve?'approved':'rejected',reviewed_by:currentUser.id,reviewed_by_name:currentUser.name,reviewed_at:new Date().toISOString(),review_note:note}).eq('id',id).eq('status','pending');if(error)throw error;await loadCloudState();alert(approve?'تم اعتماد الطلب وتحديث السجل.':'تم رفض الطلب.');}catch(e){alert('تعذر إتمام الاعتماد: '+e.message)}}
async function saveSessionUpdate(i){
 const c=db.cases[i];if(!c)return false;
 // Capture every value before changing focus or touching the DOM.
 const nextDate=String(document.getElementById('next_'+i)?.value||'').trim();
 const reason=String(document.getElementById('reason_'+i)?.value||'').trim();
 const decision=String(document.getElementById('decision_'+i)?.value||'').trim();
 const roll=String(document.getElementById('roll_'+i)?.value||'').trim();
 const sourceId=String(document.getElementById('voice_action_'+i)?.value||'').trim();
 if(sourceId && Array.isArray(c.history) && c.history.some(h=>String(h?.sourceId||'')===sourceId))return true;
 if(!reason&&!nextDate&&!decision&&roll===String(c.roll||'').trim()){alert('اكتب رقم الرول أو قرار الجلسة أو سبب التأجيل أو تاريخ الجلسة الجديدة على الأقل.');return false;}
 if(nextDate&&nextDate<=String(c.date||'')){alert('تاريخ الجلسة الجديدة يجب أن يكون بعد تاريخ الجلسة الحالية.');return false;}
 if(isPendingDecisionSessionV10(c)&&nextDate&&!decision){alert('الجلسة انتهى تاريخها؛ اكتب القرار أولاً ثم حدد تاريخ الجلسة الجديدة حتى لا نفقد القرار.');return false;}
 if(isPendingDecisionSessionV10(c)&&decision&&!nextDate){alert('تم تسجيل قرار الجلسة؟ حدد تاريخ الجلسة القادمة حتى تعود القضية إلى ترتيب الجلسات. إذا كان الحكم نهائيًا استخدم «ترحيل إلى الأرشيف».');return false;}
 if(window.__maktabySessionWriteInProgress)return false;
 const caseKey=String(c.caseId||c.id||'');
 window.__maktabySessionWriteInProgress=true;
 try{
   if(isEmployee()){
     await submitApprovalRequest('session_update',{caseId:caseKey,caseNumber:c.number,client:c.client,currentDate:c.date,nextDate,reason,decision,roll});
     return false;
   }
   if(!canManageOffice())return false;
   // Re-resolve by stable identity immediately before mutation; index may have shifted.
   const target=caseKey?db.cases.find(x=>String(x.caseId||x.id||'')===caseKey):c;
   if(!target)throw new Error('لم نعثر على القضية المحددة؛ لم يتم تعديل أي سجل.');
   target.history=Array.isArray(target.history)?target.history:[];
   const oldDate=String(target.date||'');
   if(nextDate){
     target.history.push({date:oldDate,roll:String(target.roll||'').trim(),subject:target.subject||'',circuit:target.circuit||'',venue:target.venue||'',decision:decision||target.result||'',reason:reason||target.adjournment||'',savedAt:today(),...(sourceId?{sourceId}: {})});
     target.previousSession=oldDate;target.date=nextDate;target.roll='';target.lastDecisionDate=today();target.decisionReceivedAt=new Date().toISOString();target.result='';
   }else if(decision){target.result=decision;target.decisionReceivedAt=new Date().toISOString();}
   if(decision&&nextDate)target.lastSessionDecision=decision;
   if(reason)target.adjournment=reason;
   if(!nextDate)target.roll=roll;
   if(decision)completeSessionDecisionTaskV10({...target,previousSession:nextDate?oldDate:target.date},decision);
   target.caseId=target.caseId||target.id||('case-'+(globalThis.crypto?.randomUUID?.()||Date.now()));
   // Do not call save(): it renders immediately and used to destroy the inline editor
   // as soon as the save button took focus. Persist first, then render once.
   localStorage.setItem(STORAGE_KEY,JSON.stringify(db));
   await saveOperationalStateV10();
   setCloudStatus('تم حفظ الجلسة ومزامنتها');
   alert(nextDate?'تم حفظ القرار وسبب التأجيل وترحيل الجلسة إلى التاريخ الجديد.':'تم حفظ القرار وسبب التأجيل بنجاح.');
   return true;
 }catch(err){
   console.error('[MAKTABY session save]',err);
   alert('تعذر تأكيد مزامنة بيانات الجلسة: '+(err?.message||err)+'\nتم الاحتفاظ بالتعديل محليًا إن أمكن. لا تكرر الإدخال قبل مراجعة حالة الاتصال.');
   return false;
 }finally{
   window.__maktabySessionWriteInProgress=false;
   window.__maktabyRenderPending=false;
   render();
   if(window.__maktabyCloudRefreshPending){window.__maktabyCloudRefreshPending=false;setTimeout(()=>{if(typeof refreshCloud==='function')refreshCloud();else loadCloudState().catch(e=>console.warn('[MAKTABY session post-save refresh]',e));},1200);}
 }
}

const fields={income:[['date','التاريخ','date',1],['category','بند الوارد','select',['أتعاب','إيراد آخر']],['client','الموكل','client'],['title','البيان','text',1],['amount','المبلغ','number',1],['notes','ملاحظات','text']],transaction:[['date','التاريخ','date',1],['kind','نوع الحركة','select',['وارد','منصرف']],['category','بند الحركة','select',['أتعاب','انتقالات','تصوير','رسوم محكمة','رسوم إعلان','خبير','تنفيذ','مصروفات أخرى','إيراد آخر']],['client','الموكل','client'],['title','البيان','text',1],['amount','المبلغ','number',1],['employee','الموظف','employee'],['notes','ملاحظات','text']],expense:[['date','التاريخ','date',1],['client','الموكل / نوع المصروف','expenseClient',1],['category','بند المصروف','select',['انتقالات','تصوير','رسوم محكمة','رسوم إعلان','خبير','تنفيذ','مصروفات أخرى']],['title','تفاصيل المصروف','text',1],['amount','المبلغ','number',1],['notes','ملاحظات','text']],client:[['name','اسم الموكل','text',1],['nationalId','الرقم القومي','text'],['phone','رقم الهاتف','text'],['phone2','رقم هاتف إضافي','text'],['powerOfAttorneyNo','رقم التوكيل','text'],['subject','موضوع الموكل / تفاصيل الموضوع','text'],['notes','ملاحظات','text']],case:[['clients','الموكلون (يمكن اختيار أكثر من موكل)','caseClients',1],['branch','الفرع','branch'],['number','رقم الدعوى','text',1],['caseType','نوع القضية','caseType',1],['subject','موضوع الدعوى','text'],['court','المحكمة','text',1],['circuit','الدائرة','text'],['venue','مكان انعقاد الجلسة','text'],['date','تاريخ الجلسة','date',1],['roll','رقم الرول','text'],['action','المطلوب','text'],['result','قرار / منطوق الجلسة','textarea'],['notes','ملاحظات الجلسة','textarea'],['adjournment','سبب التأجيل','text'],['opponents','الخصوم (يمكن إضافة أكثر من خصم)','caseOpponents'],['clientRole','صفة الموكل في القضية','select',['','مدعٍ','مدعى عليه','مستأنف','مستأنف ضده','طالب','معلن إليه','متهم','مجني عليه','شاكٍ','مستشكل','مستشكل ضده','أخرى']]],enumeration:[['accused','اسم المتهم','text',1],['caseNumber','رقم القضية','text',1],['enrollmentNumber','رقم الحصر','text',1],['court','المحكمة','text',1],['prosecution','اسم النيابة','text',1],['lastSessionDate','تاريخ آخر جلسة','date'],['lastQuestionDate','تاريخ آخر سؤال','date'],['victim','اسم المجني عليه','text',1]],announcement:[['client','اسم الموكل','client',1],['branch','الفرع','branch'],['number','رقم الإعلان','text'],['court','المحكمة','text',1],['bailiff','المحضرين','text'],['deliveryDate','تاريخ التسليم للمحضرين','date'],['receivedDate','تاريخ الاستلام الفعلي','date'],['receivedBy','من الذي استلم الإعلان','text'],['session','تاريخ الجلسة','date'],['kind','نوع الإعلان','select',['','إنذار','إعلان دعوى','إعادة إعلان','أخرى']]],task:[['client','اسم الموكل','taskClient'],['branch','الفرع','branch'],['court','المحكمة','text'],['kind','تصنيف المهمة','select',['إعلان','قرار','إنهاء','أخرى']],['task','المهمة / المطلوب','text',1],['date','تاريخ الاستحقاق','date',1],['assignee','المسؤول','text'],['status','الحالة','select',['مطلوب','جارٍ التنفيذ','تم التنفيذ','منتهي']],['priority','الأولوية','select',['عادية','متوسطة','عاجلة']],['completionDate','تاريخ الإنهاء','date'],['completionNote','ما تم إنجازه / بيان الإنهاء','text'],['notes','ملاحظات','text']]};
function inputField(f){let [k,label,type,req]=f;let el='';if(type==='caseType')el=`<select name="${k}" required><option value="">اختر نوع القضية</option>${['مدني','أسرة','جنح','عمال','قضاء إداري','تجاري'].map(v=>`<option value="${esc(v)}">${esc(v)}</option>`).join('')}</select>`;else if(type==='expenseClient'){el=`<input name="client" type="text" list="maktabyExpenseClientListV10" required maxlength="200" autocomplete="off" placeholder="اكتب اسم الموكل أو اختر من القائمة"><datalist id="maktabyExpenseClientListV10">${(db.clients||[]).filter(c=>c&&String(c.name||'').trim()).map(c=>`<option value="${esc(String(c.name).trim())}"></option>`).join('')}<option value="مصروفات عامة"></option></datalist><small class="muted">اكتب للبحث بسرعة، لكن يجب أن يطابق الاسم عميلًا مسجلًا بالضبط، أو اختر «مصروفات عامة».</small>`;}else if(type==='taskClient')el=`<input name="${k}" type="text" list="maktabyTaskClientListV1091" maxlength="200" autocomplete="off" spellcheck="true" placeholder="اكتب اسم الموكل أو اختر اسمًا مسجلًا"><datalist id="maktabyTaskClientListV1091">${(db.clients||[]).filter(c=>c&&String(c.name||'').trim()).map(c=>`<option value="${esc(String(c.name).trim())}"></option>`).join('')}</datalist><small class="muted">يمكنك كتابة أي اسم مباشرة، أو اختيار موكل من الأسماء المقترحة. لا يشترط وجود الاسم في الفهرس.</small>`;else if(type==='employee')el=`<select name="${k}"><option value="">اختر الموظف</option>${db.employees.map(c=>`<option>${esc(c.name)}</option>`).join('')}</select>`;else if(type==='branch')el=`<select name="${k}"><option value="">اختر الفرع</option>${(db.branches||[]).map(b=>`<option>${esc(b)}</option>`).join('')}</select>`;else if(type==='client')el=`<select name="${k}" ${req?'required':''}><option value="">اختر الموكل</option>${db.clients.map(c=>`<option>${esc(c.name)}</option>`).join('')}</select>`;else if(type==='caseClients')el=`<datalist id="maktabyCaseClientListV11">${(db.clients||[]).filter(c=>c&&String(c.name||'').trim()).map(c=>`<option value="${esc(String(c.name).trim())}"></option>`).join('')}</datalist><div class="case-party-list" id="caseClientRows"><div class="case-party-row"><input name="clients[]" type="text" list="maktabyCaseClientListV11" required maxlength="200" autocomplete="off" placeholder="اكتب اسم الموكل وستظهر الأسماء المطابقة"></div></div><button type="button" class="btn light" onclick="addCasePartyRowV104('client')">＋ إضافة موكل آخر</button><small class="muted">اكتب أول حرف أو جزءًا من الاسم واختر الموكل من الاقتراحات. يمكن إضافة أكثر من موكل.</small>`;else if(type==='caseOpponents')el=`<div class="case-party-list" id="caseOpponentRows"><div class="case-party-row"><input name="opponents[]" type="text" maxlength="200" placeholder="اسم الخصم الأول" autocomplete="off"></div></div><button type="button" class="btn light" onclick="addCasePartyRowV104('opponent')">＋ إضافة خصم آخر</button><small class="muted">يمكن إضافة أكثر من خصم في القضية الواحدة.</small>`;else if(type==='select')el=`<select name="${k}" ${req===1?'required':''}>${req.map(v=>`<option>${esc(v)}</option>`).join('')}</select>`;else if(type==='textarea')el=`<textarea name="${k}" rows="3" autocomplete="off" spellcheck="true" placeholder="اكتب القرار أو منطوق الجلسة هنا"></textarea>`;else el=`<input name="${k}" type="${type}" ${req===1?'required':''} autocomplete="off" spellcheck="false">`;return `<div class="field"><label>${label}</label>${el}</div>`}
function manageBranchesV67(){if(!canManageOffice()){alert('إضافة أسماء الفروع متاحة للمدير فقط.');return;}const name=prompt('اكتب اسم الفرع الجديد:');if(name===null)return;const v=name.trim();if(!v)return;db.branches=db.branches||[];if(db.branches.some(x=>x.toLocaleLowerCase('ar')===v.toLocaleLowerCase('ar'))){alert('اسم الفرع موجود بالفعل.');return;}db.branches.push(v);save().then?.(()=>{});render();alert('تمت إضافة الفرع.');}
function openForm(t){if(t==='income')window.editingIncomeIndexV951=null;const staffAllowed=isLimitedStaff()&&['case','announcement','task','enumeration'].includes(t);if(['client','case','announcement','task','enumeration'].includes(t)&&!canManageOffice()&&!staffAllowed){alert('هذه العملية غير متاحة لهذا الحساب.');return;}if(t==='income'&&!canManageOffice()){alert('تسجيل الوارد متاح للمدير فقط.');return;}formType=t;editingCaseIndex=null;editingEnumerationIndex=null;editingTaskIndex=null;editingAnnouncementIndex=null;let fs=fields[t];$('#modalTitle').textContent={client:'إضافة موكل',case:'إضافة قضية / جلسة',announcement:'تسجيل إعلان',task:'إضافة مهمة إدارية',enumeration:'إضافة رقم حصر',transaction:'إضافة حركة مالية',income:'تسجيل وارد'}[t];$('#formFields').innerHTML=fs.map(inputField).join('');$('#modal').classList.add('show')}
function addTaskForCourtV8(court){window.taskCourtPresetV8=court||'';openForm('task');const el=document.querySelector('#formFields [name="court"]');if(el)el.value=window.taskCourtPresetV8;const title=document.querySelector('#formFields [name="task"]');if(title)title.focus();}
function fillFormValues(x){
 const clients=Array.isArray(x?.clients)&&x.clients.length?x.clients:[x?.client].filter(Boolean);
 const opponents=Array.isArray(x?.opponents)&&x.opponents.length?x.opponents:[x?.opponent].filter(Boolean);
 if(formType==='case'){
  const cr=$('#caseClientRows'),or=$('#caseOpponentRows');
  if(cr){cr.innerHTML='';(clients.length?clients:['']).forEach((v,i)=>addCasePartyRowV104('client',v,i===0));}
  if(or){or.innerHTML='';(opponents.length?opponents:['']).forEach((v,i)=>addCasePartyRowV104('opponent',v,i===0));}
 }
 Object.entries(x||{}).forEach(([k,v])=>{if(['clients','opponents'].includes(k))return;const el=$(`#formFields [name="${k}"]`);if(el){if(k==='caseType'&&v&&!Array.from(el.options||[]).some(o=>o.value===String(v))){const legacy=document.createElement('option');legacy.value=String(v);legacy.textContent='قيمة قديمة: '+String(v);el.appendChild(legacy);}el.value=v??'';}});
}
window.addCasePartyRowV104=function(kind,value='',required=false){
 const isClient=kind==='client',root=document.getElementById(isClient?'caseClientRows':'caseOpponentRows');if(!root)return;
 const row=document.createElement('div');row.className='case-party-row';
 if(isClient){const input=document.createElement('input');input.name='clients[]';input.type='text';input.setAttribute('list','maktabyCaseClientListV11');input.required=!!required;input.maxLength=200;input.autocomplete='off';input.placeholder='اكتب اسم الموكل للبحث والاختيار';input.value=value||'';row.append(input);}
 else{const input=document.createElement('input');input.name='opponents[]';input.type='text';input.maxLength=200;input.autocomplete='off';input.placeholder='اسم الخصم';input.value=value||'';row.append(input);}
 const remove=document.createElement('button');remove.type='button';remove.className='btn light';remove.textContent='−';remove.title='إزالة الطرف';remove.setAttribute('aria-label','إزالة الطرف');remove.addEventListener('click',()=>{if(root.children.length>1)row.remove();else{const field=row.querySelector('select,input');if(field)field.value='';}});row.append(remove);root.append(row);
};

window.transferMisdemeanorToEnumerationV110=async function(i){
 if(!canManageOffice())return alert('ترحيل القضايا إلى أرقام الحصر متاح للإدارة فقط.');
 const c=db.cases[i];if(!c||c.archived)return;
 const clients=Array.isArray(c.clients)&&c.clients.length?c.clients:[c.client].filter(Boolean);
 const victim=clients[0]||'';const judgment=String(document.getElementById('decision_'+i)?.value||c.result||'').trim();
 if(String(c.caseType||'').trim()!=='جنح')return alert('هذا المسار مخصص لقضايا الجنح فقط.');
 if(String(c.clientRole||'').trim()!=='مجني عليه')return alert('يجب أن تكون صفة الموكل في القضية «مجني عليه».');
 if(!/حبس/.test(judgment))return alert('لا يظهر في منطوق الحكم لفظ «حبس». احفظ منطوق الحكم أولًا ثم أعد المحاولة.');
 const accused=(Array.isArray(c.opponents)&&c.opponents.length?c.opponents:[c.opponent].filter(Boolean)).join('، ');
 const enrollmentNumber=prompt('رقم الحصر المطلوب تسجيله:','');if(enrollmentNumber===null)return;if(!enrollmentNumber.trim())return alert('رقم الحصر مطلوب.');
 const prosecution=prompt('اسم النيابة:', '');if(prosecution===null)return;if(!prosecution.trim())return alert('اسم النيابة مطلوب.');
 const norm=v=>String(v||'').trim().replace(/\s+/g,'').toLocaleLowerCase('ar');
 if((db.enumerations||[]).some(x=>norm(x.enrollmentNumber)===norm(enrollmentNumber)&&norm(x.court)===norm(c.court)))return alert('رقم الحصر مسجل بالفعل للمحكمة نفسها. لم يتم الترحيل.');
 if(!confirm('تأكيد ترحيل القضية إلى أرقام الحصر؟\nسيتم إنشاء سجل حصر جديد وحذف القضية من الجلسات المفتوحة مع الاحتفاظ ببيانات الحكم والقضية داخل سجل الحصر.'))return;
 const rec={accused,caseNumber:c.number||'',enrollmentNumber:enrollmentNumber.trim(),court:c.court||'',prosecution:prosecution.trim(),lastSessionDate:c.judgmentSessionDate||c.date||today(),lastQuestionDate:'',victim,sourceCaseId:c.caseId||c.id||'',caseType:'جنح',clientRole:'مجني عليه',judgmentText:judgment,judgmentDate:today(),transferredAt:new Date().toISOString(),transferredBy:currentUser?.name||''};
 const oldIndex=db.cases.indexOf(c);db.enumerations=db.enumerations||[];db.enumerations.push(rec);db.cases.splice(oldIndex,1);
 try{localStorage.setItem(STORAGE_KEY,JSON.stringify(db));await saveCloudState({persistLocal:false});setCloudStatus('تم ترحيل القضية ومزامنتها');render();alert('تم ترحيل القضية إلى أرقام الحصر بنجاح.');}catch(e){db.enumerations=db.enumerations.filter(x=>x!==rec);db.cases.splice(oldIndex,0,c);try{localStorage.setItem(STORAGE_KEY,JSON.stringify(db));}catch(_){}alert('تعذر تأكيد حفظ الترحيل: '+(e.message||e)+'\nتمت استعادة القضية محليًا. أعد تحميل البيانات قبل إعادة المحاولة لتجنب التكرار.');}
};
function editCaseV67(i){if(!canManageOffice()&&!isLimitedStaff())return;const x=db.cases[i];if(!x)return;openForm('case');editingCaseIndex=i;fillFormValues(x);}
window.deleteEnumerationV10=async function(i){if(!canManageOffice())return;const x=db.enumerations[i];if(!x)return;if(!confirm('تأكيد حذف رقم الحصر '+(x.enrollmentNumber||'')+' للمتهم '+(x.accused||'')+'؟ لا يمكن التراجع عن الحذف.'))return;const snapshot=db.enumerations[i];db.enumerations.splice(i,1);try{await save();const {error:auditError}=await sb.from('office_audit_logs').insert({actor_id:currentUser?.id,actor_name:currentUser?.name||'مدير المكتب',action:'حذف',entity_type:'رقم حصر',entity_label:String(snapshot.enrollmentNumber||snapshot.caseNumber||snapshot.accused||'سجل رقم حصر'),details:{accused:snapshot.accused||'',caseNumber:snapshot.caseNumber||'',enrollmentNumber:snapshot.enrollmentNumber||'',court:snapshot.court||''}});if(auditError)throw new Error('تم حفظ الحذف، لكن تعذر تسجيله في سجل النشاط: '+auditError.message);alert('تم حذف سجل رقم الحصر وتسجيل العملية في سجل النشاط.');}catch(e){db.enumerations.splice(i,0,snapshot);try{await save();}catch(rollbackError){console.error('Enumeration delete rollback failed',rollbackError);}alert('لم يكتمل الحذف بأمان: '+(e.message||e));}};
function editEnumeration(i){if(!canManageOffice())return;const x=db.enumerations[i];if(!x)return;openForm('enumeration');editingEnumerationIndex=i;fillFormValues(x);}
function recordTaskHistoryV106(task,action,changes={},actor=currentUser?.name||'غير محدد'){
 if(!task)return;task.history=Array.isArray(task.history)?task.history:[];
 task.history.push({at:new Date().toISOString(),date:today(),actor,action,changes:JSON.parse(JSON.stringify(changes||{}))});
 if(task.history.length>100)task.history=task.history.slice(-100);
}
function taskChangeSummaryV106(before,after){const keys=['task','assignee','date','priority','status','completionNote','notes','client','court'];const out={};keys.forEach(k=>{if(String(before?.[k]??'')!==String(after?.[k]??''))out[k]={from:before?.[k]??'',to:after?.[k]??''};});return out;}

function archiveCompletedTaskV109(task,sourceIndex,actor=currentUser?.name||'الإدارة'){
 const api=window.MAKTABY_TASK_ARCHIVE_109;
 if(!api||typeof api.archiveCompletedTask!=='function')throw new Error('وحدة أرشفة المهام غير جاهزة.');
 return api.archiveCompletedTask(task,sourceIndex,{db,today,ensureTaskIdentity:ensureTaskIdentityV10,recordTaskHistory:recordTaskHistoryV106,isCompleted:taskStatusIsCompletedV10,actor});
}

function editTask(i){if(!canManageOffice()&&!isLimitedStaff())return;const x=db.tasks[i];if(!x)return;openForm('task');editingTaskIndex=i;fillFormValues(x);}
async function completeAdminTaskV745(i){
 if(!canManageOffice())return;
 const x=db.tasks[i];if(!x)return;
 const defaultName=currentUser?.name||'الإدارة';
 const employee=prompt('من الموظف الذي أنجز هذه المهمة؟\nاكتب الاسم كما تريد ظهوره في تقرير الإنجازات:',x.completedBy||x.assignee||defaultName);
 if(employee===null)return;
 if(!employee.trim()){alert('يجب تحديد اسم الموظف الذي أنجز المهمة.');return;}
 const note=prompt('اكتب ما تم إنجازه في هذه المهمة:',x.completionNote||x.notes||'');
 if(note===null)return;
 const before={...x};x.status='تم التنفيذ';x.completionDate=today();x.completionNote=note.trim();x.completedBy=employee.trim();
 recordTaskHistoryV106(x,'إنهاء واعتماد مباشر',taskChangeSummaryV106(before,x),defaultName);
 archiveCompletedTaskV109(x,i,defaultName);
 localStorage.setItem(STORAGE_KEY,JSON.stringify(db));render();
 try{await saveOperationalStateV10();setCloudStatus('تم إنهاء المهمة وأرشفتها ومزامنتها');alert('تم إنهاء المهمة وأرشفتها وتسجيل الإنجاز باسم '+employee.trim()+'.');}
 catch(e){setCloudStatus('تم الحفظ محليًا — المزامنة معلقة');alert('تم نقل المهمة للأرشيف محليًا، لكن لم يتأكد حفظها على السحابة: '+(e.message||e)+'\nلا تكرر إنهاء المهمة. أعد المزامنة بعد استقرار الاتصال.');}
}

function editAnnouncement(i){if(!canManageOffice()&&!isLimitedStaff())return;const x=db.announcements[i];if(!x)return;openForm('announcement');editingAnnouncementIndex=i;fillFormValues(x);}
function closeModal(){
 $('#modal').classList.remove('show');
 // Apply one deferred cloud refresh only after the form has been closed/saved.
 if(window.__maktabyCloudRefreshPending){window.__maktabyCloudRefreshPending=false;setTimeout(()=>refreshCloud(),250);}
}
function editClient(i){if(!canManageOffice()){alert('ليس لديك صلاحية تعديل بيانات الموكل.');return;}const c=db.clients[i];if(!c)return;const oldName=c.name;const name=prompt('اسم الموكل',c.name||'');if(name===null)return;const phone=prompt('رقم الهاتف',c.phone||'');if(phone===null)return;const phone2=prompt('رقم هاتف إضافي',c.phone2||'');if(phone2===null)return;c.name=name.trim();c.phone=phone.trim();c.phone2=phone2.trim();db.cases.forEach(x=>{if(x.client===oldName)x.client=c.name});db.transactions.forEach(x=>{if(x.client===oldName)x.client=c.name});save()}
function archiveAnnouncement(i){const a=db.announcements[i];if(!a)return;a.delivered=true;a.status='تم الاستلام';a.receivedDate=a.receivedDate||today();a.receivedBy=a.receivedBy||currentUser?.name||'';a.archived=true;db.announcementArchive.push({...a,archiveDate:today()});db.announcements.splice(i,1);save()}
function updateAnnouncement(i,key,value){const a=db.announcements[i];if(!a)return;a[key]=value;if(key==='receivedDate'&&value){archiveAnnouncement(i);return;}if(key==='status'&&value==='تم الاستلام'){a.receivedDate=a.receivedDate||today();archiveAnnouncement(i);return;}save()}
function markAnnouncementReceived(i){if(!confirm('تأكيد أن الإعلان تم استلامه فعليًا؟'))return;archiveAnnouncement(i)}
function requestAnnouncementReceived(i){const a=db.announcements[i];if(!a)return;if(!confirm('إرسال طلب إثبات استلام هذا الإعلان للمدير/مديرة المكتب؟'))return;submitApprovalRequest('announcement_received',{client:a.client,number:a.number,receivedDate:today(),receivedBy:currentUser?.name||''})}
window.requestTaskCompletionV104=async function(i){if(!isLimitedStaff())return alert('هذا الإجراء متاح للموظف صاحب الصلاحية.');const task=db.tasks[i];if(!task)return;const note=prompt('اكتب ما تم إنجازه لإرساله للإدارة للمراجعة:',task.completionNote||'');if(note===null)return;if(!note.trim())return alert('بيان الإنجاز مطلوب.');const original={...task,_id:ensureTaskIdentityV10(task)};const ok=await submitApprovalRequest('task_update',{original,updated:{...original,status:'تم التنفيذ',completionDate:today(),completionNote:note.trim(),completedBy:currentUser?.name||''},completionRequest:true});if(ok){setCloudStatus('تم إرسال طلب إنهاء المهمة — بانتظار اعتماد الإدارة');}};
function archiveCase(i){const c=db.cases[i];if(!c)return;const judgmentDate=prompt('اكتب تاريخ جلسة الحكم (YYYY-MM-DD):',c.judgmentSessionDate||c.date||today());if(judgmentDate===null)return;const normalizedDate=String(judgmentDate).trim();const dateParts=normalizedDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);const dateCheck=dateParts?new Date(Date.UTC(Number(dateParts[1]),Number(dateParts[2])-1,Number(dateParts[3]))):null;if(!dateParts||dateCheck.getUTCFullYear()!==Number(dateParts[1])||dateCheck.getUTCMonth()!==Number(dateParts[2])-1||dateCheck.getUTCDate()!==Number(dateParts[3])){alert('من فضلك اكتب تاريخ جلسة الحكم صحيحًا بالصيغة YYYY-MM-DD.');return;}const judgmentText=prompt('اكتب منطوق الحكم بالتفصيل:',c.judgmentText||'');if(judgmentText===null)return;if(!String(judgmentText).trim()){alert('لا يمكن إنهاء الجلسة وأرشفتها دون تسجيل منطوق الحكم.');return;}if(!confirm('تأكيد إنهاء الجلسة ونقلها إلى الأرشيف؟\nسيتم حفظ جلسة الحكم ومنطوق الحكم مع بيانات القضية، ويمكن استرجاعها لاحقًا.'))return;c.judgmentSessionDate=normalizedDate;c.judgmentText=String(judgmentText).trim();c.archived=true;c.archiveDate=today();c.archivedBy=currentUser?.name||'مدير المكتب';db.caseArchive.push({...c});db.cases.splice(i,1);save();alert('تم إنهاء الجلسة وأرشفتها مع حفظ جلسة الحكم ومنطوق الحكم.');}
function restoreItem(type,i){if(type==='task'){const x=(db.taskArchive||[]).splice(i,1)[0];if(x){delete x.archivedAt;delete x.completionDate;delete x.completionNote;delete x.completedBy;delete x.approvedCompletionAt;delete x.approvedCompletionBy;x.status='مطلوب';db.tasks.push(x);}}else if(type==='announcement'){const a=db.announcementArchive.splice(i,1)[0];if(a){a.archived=false;a.delivered=false;a.status='قيد الإعلان';a.receivedDate='';delete a.archiveDate;db.announcements.push(a)}}else{const c=db.caseArchive.splice(i,1)[0];if(c){c.archived=false;delete c.archiveDate;db.cases.push(c)}}save()}
function viewHistory(i){const c=db.cases[i];if(!c)return;alert('سجل الجلسات للقضية '+(c.number||'')+'\n'+(c.history||[]).map(h=>`${h.date||'—'} | الرول: ${h.roll||'—'} | القرار: ${h.decision||'—'} | سبب التأجيل: ${h.reason||'—'}`).join('\n')+'\nالقرار الحالي: '+(c.result||'—')+'\nالجلسة الحالية: '+c.date)}
function completeSessionDecisionTaskV10(caseRow,decision){
 const caseId=String(caseRow?.caseId||caseRow?.id||'');if(!caseId)return false;
 const oldDate=String(caseRow.previousSession||caseRow.date||'');
 const task=(db.tasks||[]).find(t=>t&&t.source==='جلسات مطلوب قرارها'&&String(t.sourceCaseId||'')===caseId&&(!oldDate||String(t.sessionDate||'')===oldDate));
 if(!task)return false;
 task.status='تم التنفيذ';task.completionDate=today();task.completionNote=String(decision||'تم تحصيل قرار الجلسة وتحديث بياناتها').trim();task.completedBy=currentUser?.name||'الإدارة';
 recordTaskHistoryV106(task,'تحصيل قرار الجلسة',{decision:task.completionNote,nextSession:caseRow.date||''},currentUser?.name||'الإدارة');
 return archiveCompletedTaskV109(task,db.tasks.indexOf(task),currentUser?.name||'الإدارة');
}
function syncSessionRequiredTaskV10(caseRow){
 if(!caseRow)return;
 const text=String(caseRow.action||'').trim();
 if(!text)return; // Clearing the field never deletes an existing task.
 const caseId=String(caseRow.caseId||caseRow.id||'');
 if(!caseId)return;
 if(!Array.isArray(db.tasks))db.tasks=[];
 const sourceKey='session-required:'+caseId;
 const existing=db.tasks.find(t=>t&&t.sourceKey===sourceKey);
 const task={...(existing||{}),_id:existing?._id||('task-session-'+caseId),sourceKey,source:'الجلسات',sourceCaseId:caseId,client:caseRow.client||'',clients:Array.isArray(caseRow.clients)&&caseRow.clients.length?caseRow.clients:[caseRow.client].filter(Boolean),court:caseRow.court||'',caseNumber:caseRow.number||'',task:text,date:caseRow.date||today(),assignee:caseRow.assignee||currentUser?.name||'',status:existing?.status||'مطلوب',createdAt:existing?.createdAt||new Date().toISOString()};
 if(existing)Object.assign(existing,task);else db.tasks.push(task);
}
$('#form').onsubmit=e=>{e.preventDefault();let obj=Object.fromEntries(new FormData(e.target).entries());if(formType==='case'){const selectedClientInputs=[...e.target.querySelectorAll('[name="clients[]"]')];const selectedClients=selectedClientInputs.map(el=>String(el.value||'').trim()).filter(Boolean);const normalizeClientPick=v=>String(v||'').normalize('NFKC').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[\s\-ـ]+/g,' ').trim().toLocaleLowerCase('ar');const unknownClient=selectedClients.find(n=>!(db.clients||[]).some(c=>normalizeClientPick(c.name)===normalizeClientPick(n)));if(unknownClient){alert('اسم الموكل «'+unknownClient+'» غير موجود في ملفات العملاء. اختر الاسم من الاقتراحات أو أضف الموكل أولاً من صفحة العملاء.');const bad=selectedClientInputs.find(el=>normalizeClientPick(el.value)===normalizeClientPick(unknownClient));bad?.focus();return;}const selectedOpponents=[...e.target.querySelectorAll('[name="opponents[]"]')].map(el=>String(el.value||'').trim()).filter(Boolean);obj.clients=[...new Set(selectedClients)];obj.client=obj.clients[0]||'';obj.opponents=[...new Set(selectedOpponents)];obj.opponent=obj.opponents[0]||'';}const limited=isLimitedStaff();if(formType==='announcement'){obj.delivered=!!obj.receivedDate;obj.archived=!!obj.receivedDate;obj.status=obj.receivedDate?'تم الاستلام':'قيد الإعلان';}if(formType==='case'){const existingCase=Number.isInteger(editingCaseIndex)?db.cases[editingCaseIndex]:null;obj.caseId=existingCase?(existingCase.caseId||existingCase.id||('case-'+(globalThis.crypto?.randomUUID?.()||Date.now()))):(obj.caseId||('case-'+(globalThis.crypto?.randomUUID?.()||Date.now())));obj.result=obj.result||'';obj.history=Array.isArray(obj.history)?obj.history:(Array.isArray(existingCase?.history)?existingCase.history:[]);if(!obj.clients?.length&&existingCase?.client)obj.clients=Array.isArray(existingCase.clients)&&existingCase.clients.length?existingCase.clients:[existingCase.client];obj.archived=false;}if(formType==='expense'){(async()=>{try{const selected=String(obj.client||'').trim();const normClientName=v=>String(v||'').trim().replace(/\s+/g,' ').toLocaleLowerCase('ar');const officeGeneral=normClientName(selected)==='مصروفات عامة';const chosenClient=!officeGeneral?(db.clients||[]).find(c=>c&&normClientName(c.name)===normClientName(selected)):null;if(!officeGeneral&&!chosenClient)throw new Error('الاسم غير مسجل في العملاء. اكتب اسمًا مطابقًا لعميل موجود أو اختر «مصروفات عامة».');const {data:{user}}=await sb.auth.getUser();if(!user?.id)throw new Error('انتهت جلسة الدخول؛ سجل الدخول مرة أخرى.');const payload={client_name:officeGeneral?'مصروفات عامة':String(chosenClient.name).trim(),expense_type:obj.category,description:obj.title+(obj.notes?' | '+obj.notes:''),amount:Number(obj.amount),expense_date:obj.date||today(),employee_id:user.id,employee_name:currentUser.name,approval_status:'pending'};if(!Number.isFinite(payload.amount)||payload.amount<=0)throw new Error('أدخل مبلغًا صحيحًا أكبر من صفر.');const {error}=await sb.from('expenses').insert(payload);if(error)throw error;closeModal();await loadCloudState();alert('تم تسجيل المصروف على السحابة بنجاح.');}catch(err){alert('تعذر تسجيل المصروف: '+err.message);}})();return;}if(formType==='income'){if(!canManageOffice()){alert('تسجيل الوارد متاح للمدير أو مديرة المكتب فقط.');return;}obj.kind='وارد';obj.enteredBy=currentUser?.name||'';const normNo=v=>String(v||'').trim().replace(/\s+/g,'').toLocaleLowerCase('ar');const n=normNo(obj.enrollmentNumber);if(n&&db.transactions.some((x,i)=>i!==window.editingIncomeIndexV951&&x.kind==='وارد'&&!x.voidedAt&&normNo(x.enrollmentNumber)===n)){alert('رقم الحصر مسجل بالفعل في الوارد. راجع السجل الموجود بدل إنشاء حركة مكررة.');return;}if(Number.isInteger(window.editingIncomeIndexV951)&&db.transactions[window.editingIncomeIndexV951]){db.transactions[window.editingIncomeIndexV951]={...db.transactions[window.editingIncomeIndexV951],...obj};window.editingIncomeIndexV951=null;}else db.transactions.push({...obj,id:obj.id||('income-'+(globalThis.crypto?.randomUUID?.()||Date.now()))});closeModal();save();return;}if(formType==='transaction'){if(!canManageOffice()){alert('إدارة الحركات المالية متاحة للمدير أو مديرة المكتب فقط.');return;}obj.enteredBy=currentUser?.name||'';}if(formType==='task'&&canManageOffice()&&taskStatusIsCompletedV10(obj.status)){obj.status='تم التنفيذ';obj.completionDate=obj.completionDate||today();obj.completionNote=obj.completionNote||obj.notes||'';obj.completedBy=obj.completedBy||obj.assignee||currentUser?.name||'غير محدد';}if(limited&&formType==='task'){const original=editingTaskIndex!==null?{...db.tasks[editingTaskIndex]}:null;obj._id=original?original._id||('task-'+editingTaskIndex+'-'+String(original.date||'')):('task-'+Date.now()+'-'+Math.random().toString(36).slice(2,7));if(original&&taskStatusIsCompletedV10(obj.status)){obj.status='تم التنفيذ';obj.completionDate=obj.completionDate||today();obj.completionNote=String(obj.completionNote||obj.notes||'').trim();obj.completedBy=currentUser?.name||'';if(!obj.completionNote){alert('اكتب بيان ما تم إنجازه قبل إرسال طلب الإنهاء.');return;}submitApprovalRequest('task_update',{original,updated:obj,completionRequest:true});closeModal();return;}if(original)obj.status=original.status||'مطلوب';submitApprovalRequest(original?'task_update':'task_create',{original,updated:obj});closeModal();return;}if(limited&&formType==='enumeration'){submitApprovalRequest('enumeration_create',{record:obj});closeModal();return;}if(limited&&formType==='announcement'){const original=editingAnnouncementIndex!==null?{...db.announcements[editingAnnouncementIndex]}:null;if(original)submitApprovalRequest('announcement_update',{original,updated:obj});else{obj.delivered=false;obj.archived=false;obj.receivedDate='';obj.receivedBy='';obj.status='بانتظار الاعتماد';submitApprovalRequest('announcement_create',{record:obj});}closeModal();return;}if(limited&&formType==='case'){if(editingCaseIndex!==null){submitApprovalRequest('session_record_update',{caseId:db.cases[editingCaseIndex].caseId||db.cases[editingCaseIndex].id||'',original:{...db.cases[editingCaseIndex]},updated:{...obj,caseId:db.cases[editingCaseIndex].caseId||db.cases[editingCaseIndex].id||('case-'+(globalThis.crypto?.randomUUID?.()||Date.now()))}});}else{obj.history=[];obj.archived=false;submitApprovalRequest('session_create',{record:obj});}closeModal();return;}if(formType==='case'&&editingCaseIndex!==null){const old=db.cases[editingCaseIndex];const history=Array.isArray(old.history)?old.history.slice():[];if(old.date&&obj.date&&old.date!==obj.date){history.push({date:old.date,roll:String(old.roll||'').trim(),subject:old.subject||'',circuit:old.circuit||'',venue:old.venue||'',decision:old.result||'تعديل بيانات الجلسة',reason:'تم تعديل تاريخ الجلسة من شاشة تعديل البيانات',savedAt:today()});if(obj.date!==old.date)obj.roll='';}db.cases[editingCaseIndex]={...old,...obj,history};editingCaseIndex=null;}else if(formType==='announcement'&&obj.receivedDate){db.announcementArchive.push({...obj,archiveDate:today()});}else if(formType==='enumeration'&&editingEnumerationIndex!==null){const oldEnumeration=db.enumerations[editingEnumerationIndex];db.enumerations[editingEnumerationIndex]={...oldEnumeration,...obj,_maktabyId:oldEnumeration._maktabyId||('enum-'+encodeURIComponent(enumerationLegacyKey(oldEnumeration)).slice(0,180)),_lastEditedAt:new Date().toISOString(),_lastEditedBy:currentUser?.name||''};editingEnumerationIndex=null;}else if(formType==='task'&&editingTaskIndex!==null){const taskIndex=editingTaskIndex,oldTask=db.tasks[taskIndex];const updatedTask={...oldTask,...obj,_id:ensureTaskIdentityV10(oldTask)};recordTaskHistoryV106(updatedTask,'تعديل',taskChangeSummaryV106(oldTask,updatedTask));if(taskStatusIsCompletedV10(updatedTask.status)){updatedTask.status='تم التنفيذ';updatedTask.completionDate=updatedTask.completionDate||today();updatedTask.completionNote=updatedTask.completionNote||updatedTask.notes||'';updatedTask.completedBy=updatedTask.completedBy||updatedTask.assignee||currentUser?.name||'غير محدد';archiveCompletedTaskV109(updatedTask,taskIndex,currentUser?.name||'الإدارة');}else db.tasks[taskIndex]=updatedTask;editingTaskIndex=null;}else if(formType==='announcement'&&editingAnnouncementIndex!==null){db.announcements[editingAnnouncementIndex]={...db.announcements[editingAnnouncementIndex],...obj};editingAnnouncementIndex=null;}else{if(formType==='task'){obj._id=ensureTaskIdentityV10(obj);obj.priority=obj.priority||'عادية';obj.history=Array.isArray(obj.history)?obj.history:[];recordTaskHistoryV106(obj,'إنشاء',{task:obj.task,assignee:obj.assignee,date:obj.date,priority:obj.priority,status:obj.status});}if(formType==='case'&&editingCaseIndex===null){const _nk=String(obj.number||'').trim().toLowerCase(),_ck=String(obj.court||'').trim().toLowerCase();if(_nk){const _dup=(db.cases||[]).find(c=>!c.archived&&String(c.number||'').trim().toLowerCase()===_nk&&String(c.court||'').trim().toLowerCase()===_ck);if(_dup){alert('القضية رقم '+String(obj.number)+' مسجلة بالفعل في '+(obj.court||'نفس المحكمة')+' — لم يتم إنشاء نسخة مكررة.');return;}}}db[{client:'clients',case:'cases',announcement:'announcements',task:'tasks',enumeration:'enumerations',transaction:'transactions'}[formType]].push(obj);if(formType==='task'&&taskStatusIsCompletedV10(obj.status)){obj.status='تم التنفيذ';obj.completionDate=obj.completionDate||today();obj.completionNote=obj.completionNote||obj.notes||'';obj.completedBy=obj.completedBy||obj.assignee||currentUser?.name||'غير محدد';archiveCompletedTaskV109(obj,db.tasks.length-1,currentUser?.name||'الإدارة');}}if(formType==='case'){const savedCase=editingCaseIndex===null?db.cases.find(c=>String(c.caseId||'')===String(obj.caseId||'')):null;syncSessionRequiredTaskV10(savedCase||db.cases.find(c=>String(c.caseId||c.id||'')===String(obj.caseId||''))||obj);}const operationalForm=['task','case'].includes(formType);closeModal();if(operationalForm){try{render()}catch(_){}saveOperationalStateQueued().then(()=>setCloudStatus('تم حفظ البيانات التشغيلية ومزامنتها')).catch(err=>{setCloudStatus('لم تُحفظ على السحابة — إعادة المحاولة تلقائيًا');alert('لم تُحفظ البيانات على السحابة: '+(err.message||err)+'\nالسجل ظاهر على شاشتك ولم يُفقد، وسيُعاد الحفظ تلقائيًا. لا تعده من جديد.');scheduleOperationalRetry();});}else save()};
window.openSessionDocumentsV104=function(i){
 const c=db.cases[i];if(!c)return;if(!canManageOffice())return alert('إنشاء وحفظ المحررات القانونية متاح للمدير أو مديرة المكتب فقط.');
 const types=['إعادة إعلان','إعلان بالحكم','طلب شهادة بعدم حدوث استئناف','إعلان دعوى','إنذار'];
 const choice=prompt('اختر نوع المحرر بكتابة الرقم:\n'+types.map((x,n)=>(n+1)+'- '+x).join('\n'),'1');if(choice===null)return;const n=Number(choice);if(!Number.isInteger(n)||n<1||n>types.length)return alert('اختيار غير صحيح.');
 const kind=types[n-1],clients=(Array.isArray(c.clients)&&c.clients.length?c.clients:[c.client]).filter(Boolean).join('، '),opponents=(Array.isArray(c.opponents)&&c.opponents.length?c.opponents:[c.opponent]).filter(Boolean).join('، ');
 let body=`إنه في يوم ........ الموافق .. / .. / ....
بناءً على طلب السيد/ ${clients||'................'}
ومحله المختار مكتب الأستاذ/ هاني شحاتة المحامي.
أنا ........ محضر محكمة ........ قد انتقلت وأعلنت: ${opponents||'................'}

وذلك بشأن الدعوى رقم ${c.number||'........'} لسنة ........ أمام ${c.court||'........'}، والمحدد لنظرها جلسة ${c.date||'........'}.

${kind==='طلب شهادة بعدم حدوث استئناف'?'لذلك نلتمس استخراج شهادة تفيد ما إذا كان قد تم استئناف الحكم من عدمه، وذلك عن الحكم الصادر في الدعوى المشار إليها.':'وأعلنته بالآتي: '+(kind==='إعلان بالحكم'?'بمنطوق الحكم الصادر في الدعوى المشار إليها، مع التنبيه بما يترتب على ذلك قانونًا.':kind==='إعادة إعلان'?'إعادة إعلانه بصحيفة الدعوى/الإجراء السابق وفقًا للقانون.':'بمضمون الإعلان الموضح أعلاه.')}

ولأجل العلم،،،`;
 const edited=prompt('راجع النص وعدّله قبل الحفظ والطباعة:',body);if(edited===null)return;if(!edited.trim())return alert('لا يمكن حفظ محرر فارغ.');
 c.sessionDocuments=Array.isArray(c.sessionDocuments)?c.sessionDocuments:[];const doc={id:'session-doc-'+(globalThis.crypto?.randomUUID?.()||Date.now()),kind,body:edited,createdAt:new Date().toISOString(),createdBy:currentUser?.name||''};c.sessionDocuments.push(doc);save();
 // Same-page hidden print frame: avoids popup blockers and keeps the case screen open.
 const previous=document.getElementById('maktabySessionDocPrintFrame');if(previous)previous.remove();
 const frame=document.createElement('iframe');frame.id='maktabySessionDocPrintFrame';frame.title='معاينة وطباعة المحرر';frame.setAttribute('aria-hidden','true');frame.style.cssText='position:fixed;left:0;bottom:0;width:1px;height:1px;border:0;opacity:0;pointer-events:none';document.body.appendChild(frame);
 const printDoc=frame.contentDocument||frame.contentWindow.document;printDoc.open();printDoc.write('<!doctype html><html lang=\"ar\" dir=\"rtl\"><head><meta charset=\"utf-8\"><title>'+esc(kind)+' — مكتبي للمحاماة</title><style>@page{size:A4;margin:18mm}body{font-family:Tahoma,Arial;line-height:2.1;margin:0;color:#111}header{text-align:center;border-bottom:2px solid #b38a43;padding:0 0 12px;margin-bottom:22px}header h2{margin:0;color:#17324f}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:16px/2 Tahoma,Arial;margin:0}</style></head><body><header><h2>مكتبي للمحاماة</h2><div>مكتب هاني شحاتة للمحاماة والاستشارات القانونية</div></header><pre>'+esc(edited)+'</pre></body></html>');printDoc.close();
 let printed=false;const printNow=()=>{if(printed||!frame.isConnected)return;printed=true;try{frame.contentWindow.focus();frame.contentWindow.print();}catch(err){alert('تم حفظ المحرر، لكن تعذرت الطباعة: '+(err.message||err));}};frame.onload=()=>setTimeout(printNow,120);setTimeout(printNow,500);frame.contentWindow?.addEventListener?.('afterprint',()=>setTimeout(()=>frame.remove(),800),{once:true});
};
function table(headers,rows){const rowHtml=typeof rows==='string'?rows:(Array.isArray(rows)?rows.join(''):'');return `<div style="overflow:auto"><table><thead><tr>${headers.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rowHtml||`<tr><td colspan="${headers.length}" class="empty">لا توجد بيانات مسجلة بعد</td></tr>`}</tbody></table></div>`}
let archiveSearchQuery='';
function archiveSearchNorm(v){return String(v??'').toLocaleLowerCase('ar').replace(/[\u064B-\u065F\u0670]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').trim();}
function archiveFilterRows(list){const q=archiveSearchNorm(archiveSearchQuery);return (list||[]).map((item,index)=>({item,index})).filter(({item})=>!q||archiveSearchNorm(Object.values(item||{}).flatMap(v=>Array.isArray(v)?v.map(z=>typeof z==='object'?JSON.stringify(z):z):[typeof v==='object'&&v!==null?JSON.stringify(v):v]).join(' ')).includes(q));}
function archiveApplySearch(){const el=document.getElementById('archiveSearchInput');archiveSearchQuery=el?el.value:'';render();}
window.selectCaseCompactV10=function(i){window.caseCompactSelectedIndex=Number(i);render();};
window.setCaseCompactTabV10=function(tab,button){const host=button?.closest('.v109-detail');if(!host)return;host.querySelectorAll('.v109-tabs button').forEach(b=>b.classList.toggle('active',b===button));};
function render(){if(document.querySelector('#modal.show'))return;let t=tasks();let pending=t.filter(x=>!taskStatusIsCompletedV10(x.status));let counts=[db.clients.length,db.cases.length,db.announcements.filter(a=>!a.delivered&&!a.archived).length,pending.length];let html='';if(page==='dashboard'){const upcoming=db.cases.filter(c=>!c.archived&&c.date>=today()).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,4);const recent=[...pending.slice().sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))).slice(0,5)];const fmt=n=>Number(n||0).toLocaleString('en-US');const day=new Date().toLocaleDateString('ar-EG',{weekday:'long',day:'numeric',month:'long',year:'numeric'});const shortcuts=[['العملاء','clients','👥'],['العملاء المحتملين','crm','🔎'],['القضايا والجلسات','cases','⚖️'],['المصروفات','accounts','🪙'],['الرواتب والبونص','employees','🎁'],['التقارير','reports','📄']].filter(x=>x[1]!=='crm'||canManageOffice());html=`<section class="welcome-hero"><div class="hero-copy"><div class="hero-kicker">MAKTABY PRO 10</div><h1>مرحباً بك في</h1><strong>مكتبي للمحاماة</strong><p>مع MAKTABY PRO 10 ... تعمل معاً لنجاح أكبر</p></div><div class="hero-emblem"><img src="assets/maktaby-approved-logo.webp" alt="شعار مكتبي للمحاماة"></div></section><div class="dashboard-date">${esc(day)} <span>·</span> إدارة ذكية لمكتب قانوني أكثر كفاءة</div><div class="stats dashboard-stats">${[['إجمالي المصروفات',fmt((db.transactions||[]).filter(x=>x.kind==='منصرف'&&!x.voidedAt).reduce((a,x)=>a+Number(x.amount||0),0)+(db.cloudExpenses||[]).filter(x=>x.approvalStatus==='approved').reduce((a,x)=>a+Number(x.amount||0),0)),'🪙','teal'],['جلسة قادمة',upcoming.length,'🗓️','orange'],['عميل موكل',db.clients.length,'👨‍👩‍👧','purple'],...(canManageOffice()?[['عميل محتمل', (typeof crmState!=='undefined'&&crmState.loaded&&Array.isArray(crmState.rows))?crmState.rows.filter(x=>!['تم التعاقد','مؤرشف'].includes(x.lead_status)).length:'—','👥','blue']]:[]),['قضايا جديدة',db.cases.filter(c=>!c.archived).length,'📈','green']].map(x=>`<div class="card dash-stat ${x[3]}"><div class="dash-stat-icon">${x[2]}</div><div class="dash-stat-value">${x[1]}</div><div class="dash-stat-label">${x[0]}</div><small>بيانات المكتب الحالية</small></div>`).join('')}</div><div class="dashboard-lower"><section class="panel dashboard-panel"><h3>⚡ أدوات سريعة</h3><div class="quick-grid">${shortcuts.map(x=>`<button class="quick-tile" onclick="page='${x[1]}';render()"><span>${x[2]}</span><b>${x[0]}</b></button>`).join('')}</div></section><section class="panel dashboard-panel"><h3>▦ المهام القادمة</h3>${upcoming.length?upcoming.map(c=>`<div class="dash-row"><span class="row-icon">⚖️</span><div><b>${esc(c.client||'جلسة قضية رقم '+(c.number||'—'))}</b><small>${esc(c.number||'')} · ${esc(c.court||'')}</small></div><time>${esc(c.date||'')}</time></div>`).join(''):'<div class="empty">لا توجد جلسات قادمة مسجلة.</div>'}</section><section class="panel dashboard-panel recent-panel"><h3>◷ آخر الأنشطة والمتابعات</h3>${recent.length?recent.map(x=>`<div class="dash-row"><span class="row-icon">${x.status==='متأخر'?'⚠️':'🟢'}</span><div><b>${esc(x.task||'مهمة مكتبية')}</b><small>${esc(x.client||'—')} · ${esc(x.court||'')}</small></div><time>${esc(x.date||'')}</time></div>`).join(''):'<div class="empty">لا توجد أنشطة مسجلة للعرض.</div>'}</section></div>`}
if(page==='clients')html=`<div class="pagehead"><div><h1>العملاء</h1><div class="sub">بيانات التواصل والملفات المرتبطة بالموكل.</div></div>${canManageOffice()?'<button class="btn goldbtn" onclick="openForm(\'client\')">+ إضافة موكل</button>':''}</div>${table(['اسم الموكل','الهاتف','هاتف إضافي','عدد القضايا','تعديل'],db.clients.map(c=>`<tr><td>${esc(c.name)}</td><td>${esc(c.phone||'—')}</td><td>${esc(c.phone2||'—')}</td><td>${db.cases.filter(x=>x.client===c.name).length}</td><td>${canManageOffice()?`<button class=\"btn light\" onclick=\"editClient(${db.clients.indexOf(c)})\">تعديل</button>`:'—'}</td></tr>`))}`;
if(page==='cases'){
 const q=(window.caseSearch||'').trim().toLocaleLowerCase('ar');
 const allCaseRows=db.cases.filter(c=>!c.archived&&(!q||[c.client,(c.clients||[]).join(' '),c.opponent,(c.opponents||[]).join(' '),c.number,c.subject,c.court,c.circuit,c.caseType].some(v=>String(v||'').toLocaleLowerCase('ar').includes(q)))).slice().sort((a,b)=>{
   const ap=isPendingDecisionSessionV10(a)?0:1,bp=isPendingDecisionSessionV10(b)?0:1;
   return ap-bp||String(a.date||'').localeCompare(String(b.date||''))||String(a.client||'').localeCompare(String(b.client||''),'ar');
 });
 const pendingDecisionRows=allCaseRows.filter(isPendingDecisionSessionV10);
 const selectedIndex=allCaseRows.length?(allCaseRows.some(c=>db.cases.indexOf(c)===Number(window.caseCompactSelectedIndex))?Number(window.caseCompactSelectedIndex):db.cases.indexOf(allCaseRows[0])):-1;
 const selectedCase=selectedIndex>=0?db.cases[selectedIndex]:null;
 window.caseCompactSelectedIndex=selectedIndex;
 const caseStatus=c=>isPendingDecisionSessionV10(c)?'<span class="v109-status late">مطلوب قرار</span>':(String(c.date||'')<today()?'<span class="v109-status late">متأخرة</span>':(String(c.date||'')===today()?'<span class="v109-status today">اليوم</span>':'<span class="v109-status upcoming">قادمة</span>'));
 const compactRows=allCaseRows.map(c=>{const i=db.cases.indexOf(c);return `<tr class="${i===selectedIndex?'v109-selected':''}" onclick="selectCaseCompactV10(${i})"><td><b>${esc((Array.isArray(c.clients)&&c.clients.length?c.clients:[c.client]).filter(Boolean).join('، ')||'—')}</b><small>${esc((Array.isArray(c.opponents)&&c.opponents.length?c.opponents:[c.opponent]).filter(Boolean).join('، ')||'')}</small></td><td>${esc(c.number||'—')}</td><td>${esc(c.subject||c.caseType||'—')}</td><td>${esc(c.court||'—')}<small>${esc(c.circuit||'')}</small></td><td><b>${esc(c.date||'—')}</b></td><td>${esc(c.roll||'—')}</td><td>${caseStatus(c)}</td><td><button class="v109-row-action" type="button" onclick="event.stopPropagation();selectCaseCompactV10(${i})">عرض</button></td></tr>`;});
 const detail=selectedCase?`<section class="v109-detail panel"><div class="v109-detail-head"><div><h3>تفاصيل القضية والجلسة</h3><div class="sub">${esc(selectedCase.client||'—')} · ${esc(selectedCase.number||'بدون رقم دعوى')} · ${esc(selectedCase.subject||selectedCase.caseType||'')}</div></div><div class="v109-detail-actions"><button class="btn light" onclick="openCaseTimeline109(${selectedIndex})">◷ الخط الزمني</button><button class="btn light" onclick="openSessionDocumentsV104(${selectedIndex})">المحررات والإعلانات (${(selectedCase.sessionDocuments||[]).length})</button><button class="btn light" onclick="sendCaseWhatsAppV10(${selectedIndex})">واتساب الموكل</button><button class="btn light" onclick="viewHistory(${selectedIndex})">سجل الجلسات</button>${canManageOffice()?`<button class="btn light" onclick="editCaseV67(${selectedIndex})">تعديل البيانات</button>`:''}</div></div><div class="v109-tabs"><button class="active" type="button" onclick="setCaseCompactTabV10('session',this)">بيانات الجلسة</button><button type="button" onclick="viewHistory(${selectedIndex})">الجلسات السابقة</button><button type="button" onclick="openCaseTimeline109(${selectedIndex})">الخط الزمني</button><button type="button" onclick="openSessionDocumentsV104(${selectedIndex})">المحررات والإعلانات</button><button type="button" onclick="sendCaseWhatsAppV10(${selectedIndex})">واتساب الموكل</button></div><div class="v109-detail-grid"><div><label>تاريخ الجلسة الحالية</label><strong>${esc(selectedCase.date||'—')}</strong><label>المحكمة والدائرة</label><strong>${esc(selectedCase.court||'—')} — ${esc(selectedCase.circuit||'—')}</strong><label>مكان الانعقاد</label><strong>${esc(selectedCase.venue||'—')}</strong><label>نوع الدعوى والخصم</label><strong>${esc(selectedCase.caseType||'—')} — ${esc((selectedCase.opponents||[selectedCase.opponent]).filter(Boolean).join('، ')||'—')}</strong></div><div class="v109-edit-fields"><label for="roll_${selectedIndex}">رول الجلسة</label><input id="roll_${selectedIndex}" type="text" maxlength="80" value="${esc(selectedCase.roll||'')}" placeholder="رقم الرول"><label for="decision_${selectedIndex}">قرار الجلسة / المنطوق</label><textarea id="decision_${selectedIndex}" rows="2" placeholder="اكتب القرار أو المنطوق">${esc(selectedCase.result||'')}</textarea><label for="reason_${selectedIndex}">سبب التأجيل</label><input id="reason_${selectedIndex}" type="text" value="${esc(selectedCase.adjournment||'')}" placeholder="سبب التأجيل"><label for="next_${selectedIndex}">تحديد الجلسة الجديدة</label><input id="next_${selectedIndex}" type="date" aria-label="تاريخ الجلسة الجديدة بعد الحالية"><div class="v109-save-row">${(canManageOffice()||isEmployee())?`<button class="btn goldbtn" onclick="saveSessionUpdate(${selectedIndex})">${isEmployee()?'إرسال للاعتماد':'حفظ القرار وترحيل الجلسة'}</button>`:''}${canManageOffice()?`<button class="btn light" onclick="archiveCase(${selectedIndex})">ترحيل إلى الأرشيف</button>`:''}</div></div></div></section>`:'<section class="panel empty">لا توجد قضايا مطابقة للبحث.</section>';
 html=`<div class="pagehead v109-pagehead"><div><h1>القضايا والجلسات</h1><div class="sub">لوحة مختصرة تعرض موقف كل جلسة، وتفتح تفاصيل القضية عند اختيارها دون ازدحام الشاشة.</div></div>${canManageOffice()||canRequestSessions()?`<button class="btn goldbtn" onclick="openForm('case')">${canManageOffice()?'+ إضافة قضية / جلسة':'طلب إضافة قضية / جلسة'}</button>`:''}</div><div class="v109-stats"><div class="v109-stat blue"><span>إجمالي القضايا</span><b>${allCaseRows.length}</b></div><div class="v109-stat red"><span>جلسات متأخرة</span><b>${allCaseRows.filter(c=>String(c.date||'')<today()).length}</b></div><div class="v109-stat green"><span>مطلوب قرارها</span><b>${pendingDecisionRows.length}</b></div><div class="v109-stat purple"><span>جلسات قادمة</span><b>${allCaseRows.filter(c=>String(c.date||'')>=today()&&!isPendingDecisionSessionV10(c)).length}</b></div></div><div class="v109-toolbar"><input class="search" type="search" placeholder="ابحث بالموكل أو رقم الدعوى أو الموضوع أو المحكمة..." value="${esc(window.caseSearch||'')}" oninput="window.caseSearch=this.value;scheduleSearchRender()"><span>الجلسات المطلوب قرارها تظهر أولاً تلقائيًا</span></div><div class="v109-case-layout"><section class="panel v109-table-panel"><div class="v109-table-title"><h3>قائمة الجلسات</h3><span>${allCaseRows.length} سجل · مرّر داخل القائمة لعرض باقي الجلسات</span></div>${table(['الموكل / الخصم','رقم الدعوى','الموضوع','المحكمة / الدائرة','تاريخ الجلسة','الرول','الحالة',''],compactRows)}</section><div class="v109-detail-slot">${detail}</div></div>`;
}
if(page==='announcements'){const q=(window.announcementSearch||'').trim().toLocaleLowerCase('ar');const rows=(db.announcements||[]).filter(a=>!a.archived&&!a.delivered&&(!q||[a.client,a.number,a.court,a.bailiff,a.kind].some(v=>String(v||'').toLocaleLowerCase('ar').includes(q)))).slice().sort((a,b)=>String(a.court||'').localeCompare(String(b.court||''),'ar')||String(a.deliveryDate||'9999-12-31').localeCompare(String(b.deliveryDate||'9999-12-31'))||String(a.client||'').localeCompare(String(b.client||''),'ar'));html=`<div class="pagehead"><div><h1>الإعلانات</h1><div class="sub">الإعلانات مرتبة حسب المحكمة ثم تاريخ التسليم للمحضرين. الإعلان لا ينتقل للأرشيف إلا بعد إثبات الاستلام الفعلي.</div></div>${canManageOffice()||isLimitedStaff()?`<button class="btn goldbtn" onclick="openForm('announcement')">${isLimitedStaff()?'طلب إضافة إعلان':'+ إضافة إعلان'}</button>`:''}</div><div class="toolbar"><input class="search" type="search" placeholder="بحث بالموكل أو رقم الإعلان أو المحكمة أو المحضر..." value="${esc(window.announcementSearch||'')}" oninput="window.announcementSearch=this.value;scheduleSearchRender()"></div>${table(['المحكمة','تاريخ التسليم للمحضرين','الموكل','رقم الإعلان','المحضرين','نوع الإعلان','تاريخ الجلسة','الحالة','الإجراء'],rows.map(a=>{const i=db.announcements.indexOf(a);return `<tr><td>${esc(a.court||'—')}</td><td>${esc(a.deliveryDate||'—')}</td><td>${esc(a.client||'—')}</td><td>${esc(a.number||'—')}</td><td>${esc(a.bailiff||'—')}</td><td>${esc(a.kind||'—')}</td><td>${esc(a.session||'—')}</td><td><span class="pill open">${esc(a.status||'قيد الإعلان')}</span></td><td>${isLimitedStaff()?`<button class="btn light" onclick="editAnnouncement(${i})">طلب تعديل</button> <button class="btn goldbtn" onclick="requestAnnouncementReceived(${i})">طلب اعتماد الاستلام</button>`:isEmployee()?`<button class="btn goldbtn" onclick="requestAnnouncementReceived(${i})">طلب اعتماد الاستلام</button>`:canManageOffice()?`<button class="btn light" onclick="markAnnouncementReceived(${i})">تأكيد الاستلام</button>`:'—'}</td></tr>`}))}`;}
if(page==='enumerations'){const q=(window.enumerationSearch||'').trim().toLocaleLowerCase('ar');const all=(db.enumerations||[]).filter(x=>!q||[x.accused,x.caseNumber,x.enrollmentNumber,x.court,x.prosecution,x.victim].some(v=>String(v||'').toLocaleLowerCase('ar').includes(q)));const groups={};all.forEach(x=>{const court=String(x.court||'').trim()||'محكمة غير محددة';(groups[court]=groups[court]||[]).push(x)});const courts=Object.keys(groups).sort((a,b)=>a.localeCompare(b,'ar'));html=`<div class="pagehead"><div><h1>سجل أرقام الحصر</h1><div class="sub">تجميع أرقام الحصر حسب المحكمة، مع الحفاظ على السجلات القديمة التي لم تُحدد محكمتها.</div></div>${canManageOffice()||isLimitedStaff()?'<button class="btn goldbtn" onclick="openForm(\'enumeration\')">+ إضافة رقم حصر</button>':''}</div><div class="toolbar"><input class="search" type="search" placeholder="ابحث بالمحكمة أو المتهم أو رقم القضية أو الحصر أو النيابة أو المجني عليه..." value="${esc(window.enumerationSearch||'')}" oninput="window.enumerationSearch=this.value;scheduleSearchRender()"><span class="sub">${all.length} سجل في ${courts.length} محكمة</span></div>${courts.map((court,n)=>`<details class="panel" style="margin-bottom:12px" ${n===0?'open':''}><summary style="cursor:pointer;font-weight:800;padding:9px">${esc(court)} <span class="pill open">${groups[court].length} رقم حصر</span></summary><div style="overflow:auto;margin-top:12px">${table(['اسم المتهم','رقم القضية','رقم الحصر','النيابة','تاريخ آخر جلسة','تاريخ آخر سؤال','اسم المجني عليه','الإجراء'],groups[court].slice().sort((a,b)=>String(a.enrollmentNumber||'').localeCompare(String(b.enrollmentNumber||''),'ar')).map(x=>`<tr><td>${esc(x.accused||'—')}</td><td>${esc(x.caseNumber||'—')}</td><td><b>${esc(x.enrollmentNumber||'—')}</b></td><td>${esc(x.prosecution||'—')}</td><td>${esc(x.lastSessionDate||'—')}</td><td>${esc(x.lastQuestionDate||'—')}</td><td>${esc(x.victim||'—')}</td><td>${canManageOffice()?`<button class=\"btn light\" onclick=\"editEnumeration(${db.enumerations.indexOf(x)})\">تعديل</button> <button class=\"btn danger\" onclick=\"deleteEnumerationV10(${db.enumerations.indexOf(x)})\">حذف</button>`:'—'}</td></tr>`))}</div></details>`).join('')}`;}
if(page==='tasks'){
 const taskQuery=(window.taskSearch||'').trim().toLocaleLowerCase('ar');
 const taskRows=t.filter(x=>!taskQuery||[x.task,x.client,x.court,x.assignee,x.status,x.priority,x.source,x.notes].some(v=>String(v||'').toLocaleLowerCase('ar').includes(taskQuery)));
 const taskTotal=taskRows.length;
 const taskDone=taskRows.filter(x=>taskStatusIsCompletedV10(x.status)).length;
 const taskOpen=taskTotal-taskDone;
 const taskOverdue=taskRows.filter(x=>!taskStatusIsCompletedV10(x.status)&&x.date&&String(x.date).slice(0,10)<today()).length;
 const taskPercent=taskTotal?Math.round(taskDone/taskTotal*100):0;
 const groups={};taskRows.forEach(x=>{const k=String(x.court||'بدون محكمة').trim()||'بدون محكمة';(groups[k]=groups[k]||[]).push(x)});
 const taskFolders=Object.keys(groups).sort((a,b)=>a.localeCompare(b,'ar'));
 html=`<section class="task-workspace" aria-label="إدارة المهام الإدارية">
 <div class="task-hero"><div class="task-hero-copy"><span class="task-eyebrow">MAKTABY WORKSPACE</span><h1>إدارة المهام</h1><p>مساحة موحدة لتنظيم أعمال المكتب ومتابعة المسؤوليات ومواعيد التنفيذ.</p></div><div class="task-hero-actions">${canManageOffice()?'<button class="btn light" onclick="manageBranchesV67()">إدارة الفروع</button>':''}${canManageOffice()||isLimitedStaff()?'<button class="btn goldbtn task-primary-action" onclick="openForm(\'task\')"><span aria-hidden="true">＋</span> إضافة مهمة جديدة</button>':''}</div></div>
 <div class="task-kpis"><article class="task-kpi task-kpi-total"><span class="task-kpi-icon">▤</span><div><small>إجمالي المهام</small><strong>${taskTotal}</strong><em>في نتائج العرض الحالية</em></div></article><article class="task-kpi task-kpi-open"><span class="task-kpi-icon">◷</span><div><small>قيد التنفيذ</small><strong>${taskOpen}</strong><em>تحتاج إلى متابعة</em></div></article><article class="task-kpi task-kpi-late"><span class="task-kpi-icon">!</span><div><small>متأخرة</small><strong>${taskOverdue}</strong><em>تجاوزت تاريخ الاستحقاق</em></div></article><article class="task-kpi task-kpi-done"><span class="task-kpi-icon">✓</span><div><small>منجزة</small><strong>${taskDone}</strong><em>مكتملة أو مؤرشفة</em></div></article></div>
 <section class="task-progress-panel"><div class="task-progress-heading"><div><b>معدل إنجاز المهام</b><small>نسبة المهام المكتملة من إجمالي النتائج</small></div><strong>${taskPercent}%</strong></div><div class="task-progress-track"><i style="width:${taskPercent}%"></i></div></section>
 <section class="task-list-panel"><div class="task-list-heading"><div><h2>المهام حسب المحكمة</h2><p>${taskFolders.length} مجلدات عمل · ${taskTotal} مهمة</p></div><label class="task-search-box"><span aria-hidden="true">⌕</span><input class="search" type="search" aria-label="البحث في المهام" placeholder="ابحث بالمهمة أو الموكل أو المحكمة أو المسؤول..." value="${esc(window.taskSearch||'')}" oninput="window.taskSearch=this.value;scheduleSearchRender()"></label></div>
 ${taskFolders.length?taskFolders.map((court,n)=>{const folderRows=groups[court].slice().sort((a,b)=>String(a.date||'9999-12-31').localeCompare(String(b.date||'9999-12-31')));const folderDone=folderRows.filter(x=>taskStatusIsCompletedV10(x.status)).length;return `<details class="task-folder" ${n===0?'open':''}><summary><span class="task-folder-mark" aria-hidden="true">▰</span><span class="task-folder-name"><b>${esc(court)}</b><small>${folderRows.length} مهمة · ${folderDone} منجزة</small></span><span class="task-folder-count">${folderRows.length}</span><span class="task-folder-chevron" aria-hidden="true">⌄</span></summary><div class="task-folder-content">${canManageOffice()||isLimitedStaff()?`<div class="task-folder-toolbar"><span>قائمة الأعمال المرتبطة بالمحكمة</span><button type="button" class="btn goldbtn" onclick="addTaskForCourtV8(decodeURIComponent('${encodeURIComponent(court)}'))">＋ إضافة مهمة لهذه المحكمة</button></div>`:''}<div class="task-table-scroll">${table(['الاستحقاق','الأولوية','الموكل','تفاصيل المهمة','المصدر','الحالة','المسؤول والإجراءات'],folderRows.map(x=>`<tr><td><span class="task-date">${esc(x.date||'—')}</span></td><td><span class="pill ${x.priority==='عاجلة'?'late':x.priority==='متوسطة'?'open':'done'}">${esc(x.priority||'عادية')}</span></td><td>${esc((Array.isArray(x.clients)&&x.clients.length?x.clients:[x.client]).filter(Boolean).join('، ')||'—')}</td><td class="tasks-task-cell"><b>${esc(x.task||'—')}</b>${x.kind?`<small class="muted">${esc(x.kind)}</small>`:''}</td><td>${esc(x.source||'يدوي')}</td><td><span class="pill ${x.status==='متأخر'?'late':(taskStatusIsCompletedV10(x.status)?'done':'open')}">${esc(x.status)}</span></td><td class="task-row-actions"><span class="task-assignee">${esc(x.assignee||'—')}</span>${db.tasks.includes(x)?`${canManageOffice()||isLimitedStaff()?`<button class="btn light" onclick="editTask(${db.tasks.indexOf(x)})">${isLimitedStaff()?'طلب تعديل':'تعديل'}</button>`:''}${!taskStatusIsCompletedV10(x.status)?(canManageOffice()?`<button class="btn goldbtn" onclick="completeAdminTaskV745(${db.tasks.indexOf(x)})">تم الانتهاء</button>`:isLimitedStaff()?`<button class="btn goldbtn" onclick="requestTaskCompletionV104(${db.tasks.indexOf(x)})">طلب إنهاء</button>`:''):''}`:''}</td></tr>${Array.isArray(x.history)&&x.history.length?`<tr class="task-history-row"><td colspan="7"><details><summary>سجل التعديلات (${x.history.length})</summary>${x.history.slice().reverse().map(h=>`<div class="muted">${esc(h.date||String(h.at||'').slice(0,10))} — ${esc(h.actor||'')} — ${esc(h.action||'')}</div>`).join('')}</details></td></tr>`:''}${x.completionDate||x.completionNote?`<tr class="task-completion-row"><td colspan="7">تاريخ الإنجاز: ${esc(x.completionDate||'—')} <span>·</span> ما تم: ${esc(x.completionNote||'—')}</td></tr>`:''}`))}</div></div></details>`}).join(''):'<div class="task-empty"><span>▤</span><b>لا توجد مهام مطابقة</b><small>جرّب تعديل كلمات البحث أو أضف مهمة جديدة.</small></div>'}
 </section></section>`;
}
if(page==='accounts'){let month=window.accountMonth||today().slice(0,7);let rows=(db.cloudExpenses||[]).filter(x=>String(x.date||'').startsWith(month)&&(currentUser?.role!=='employee'||x.employee===currentUser.name||x.enteredBy===currentUser.name));let out=rows.reduce((a,x)=>a+(+x.amount||0),0);html=`<div class="pagehead"><div><h1>مصاريف شركاء النجاح</h1><div class="sub">تفاصيل المصروفات المسجلة حسب الشهر، مع اسم شريك النجاح والموكل وبند الصرف.</div></div><div class="actions"><button class="btn goldbtn" onclick="openForm('expense')">+ تسجيل مصروف</button></div></div><div class="toolbar"><label>الشهر:</label><input type="month" value="${month}" onchange="window.accountMonth=this.value;render()"></div><div class="stats"><div class="card"><div class="statlabel">إجمالي المصروفات للشهر</div><div class="statnum">${out.toLocaleString('en-US')} ج</div></div><div class="card"><div class="statlabel">عدد المصروفات</div><div class="statnum">${rows.length}</div></div></div>${table(['التاريخ','البند','العميل','البيان','المبلغ','شريك النجاح'],rows.slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))).map(x=>`<tr><td>${esc(x.date)}</td><td>${esc(x.category||'—')}</td><td>${esc(x.client||'—')}</td><td>${esc(x.title||'—')}</td><td>${(+x.amount||0).toLocaleString('en-US')} ج</td><td>${esc(x.employee||'—')}</td></tr>`))}`}
if(page==='income'){let month=window.incomeMonth||today().slice(0,7);let rows=(db.transactions||[]).filter(x=>x.kind==='وارد'&&!x.voidedAt&&String(x.date||'').startsWith(month));let total=rows.reduce((a,x)=>a+(+x.amount||0),0);html=`<div class="pagehead"><div><h1>الوارد – خاص بالمدير</h1><div class="sub">تسجيل ومراجعة الإيرادات والوارد الشهري.</div></div><button class="btn goldbtn" onclick="openForm('income')">+ تسجيل وارد</button></div><div class="toolbar"><label>الشهر:</label><input type="month" value="${month}" onchange="window.incomeMonth=this.value;render()"></div><div class="stats"><div class="card"><div class="statlabel">إجمالي الوارد للشهر</div><div class="statnum gold">${total.toLocaleString('en-US')} ج</div></div><div class="card"><div class="statlabel">عدد حركات الوارد</div><div class="statnum">${rows.length}</div></div></div>${table(['التاريخ','البند','الموكل','رقم الحصر','البيان','المبلغ','أدخلها','الإجراءات'],rows.slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))).map(x=>`<tr><td>${esc(x.date)}</td><td>${esc(x.category||'—')}</td><td>${esc(x.client||'—')}</td><td><b>${esc(x.enrollmentNumber||'—')}</b></td><td>${esc(x.title||'—')}</td><td>${(+x.amount||0).toLocaleString('en-US')} ج</td><td>${esc(x.enteredBy||currentUser.name)}</td><td><button class="btn light" onclick="editIncomeV951(${db.transactions.indexOf(x)})">تعديل</button> ${isAdmin()?`<button class=\"btn danger\" onclick=\"voidIncomeV951(${db.transactions.indexOf(x)})\">حذف</button>`:''} <button class="btn light" onclick="createSessionFromIncomeV1(${db.transactions.indexOf(x)})">تحديد جلسة</button></td></tr>`))}`}
if(page==='approvals'&&canReview()){const rows=(db.approvalRequests||[]).filter(x=>x.status==='pending'&&x.request_type!=='bonus_request');html=`<div class="pagehead"><div><h1>طلبات الاعتماد</h1><div class="sub">طلبات الجلسات والإعلانات والمهام وأرقام الحصر. طلبات البونص تُراجع من شاشة الرواتب فقط حتى لا تُعتمد دون تحديد المبلغ والأيام المعتمدة.</div></div><div class="maktaby-approval-live" id="maktabyApprovalLive" role="status">يتم تحميل الطلبات من قاعدة بيانات المكتب مباشرة.</div></div>${table(['النوع','الموظف','التفاصيل','التاريخ','الإجراء'],rows.map(x=>{const p=x.payload||{};const desc=x.request_type==='session_record_update'?`تعديل بيانات جلسة: ${p.original?.client||''} | ${p.original?.number||''} | القرار المطلوب: ${p.updated?.result||'—'}`:x.request_type==='session_create'?`إضافة جلسة: ${p.record?.client||'—'} | ${p.record?.number||'—'} | ${p.record?.date||'—'} | ${p.record?.court||''}`:x.request_type==='announcement_create'?`إضافة إعلان: ${p.record?.client||'—'} | رقم ${p.record?.number||'—'} | ${p.record?.court||''}`:x.request_type==='session_update'?`القرار: ${p.decision||'—'} | سبب التأجيل: ${p.reason||'—'} | جلسة جديدة: ${p.nextDate||'—'} | ${p.client||''} | ${p.caseNumber||''}`:x.request_type==='announcement_received'?`إثبات استلام إعلان: ${p.client||''} | رقم ${p.number||'—'}`:x.request_type==='announcement_update'?`تعديل إعلان: ${p.original?.client||''} | رقم ${p.original?.number||'—'}`:x.request_type==='task_create'?`إضافة مهمة: ${p.updated?.task||'—'} (${p.updated?.kind||'غير مصنف'}) | ${p.updated?.date||''}`:x.request_type==='task_update'?`تعديل مهمة: ${p.updated?.task||'—'} (${p.updated?.kind||'غير مصنف'}) | ${p.updated?.date||''}`:x.request_type==='bonus_request'?`طلب بونص: مبلغ ${cashV951(p.amount)} | ${Number(p.days||0)} يوم | الشهر ${p.month||'—'} | السبب: ${p.reason||'—'}`:`إضافة رقم حصر: ${p.record?.accused||'—'} | حصر ${p.record?.enrollmentNumber||'—'}`;const typeLabel=({session_record_update:'تعديل بيانات جلسة',session_create:'إضافة جلسة جديدة',announcement_create:'إضافة إعلان جديد',session_update:'تعديل سبب التأجيل / الجلسة',announcement_received:'استلام إعلان',announcement_update:'تعديل إعلان',task_create:'إضافة مهمة',task_update:'تعديل مهمة',enumeration_create:'إضافة رقم حصر',bonus_request:'طلب بونص'})[x.request_type]||x.request_type;return `<tr><td>${typeLabel}</td><td>${esc(x.requested_by_name||'—')}</td><td>${esc(desc)}</td><td>${esc(String(x.created_at||'').slice(0,10))}</td><td><button class="btn goldbtn" type="button" class="btn goldbtn maktaby-review-action" data-review-id="${esc(x.id)}" data-review-approve="1">اعتماد</button> <button class="btn light" type="button" class="btn light maktaby-review-action" data-review-id="${esc(x.id)}" data-review-approve="0">رفض</button></td></tr>`}))}`}
if(page==='employees')html=`<div class="pagehead"><div><h1>حسابات الموظفين</h1><div class="sub">كل موظف له اسم مستخدم وكلمة مرور أولية، ويسجل مصروفات الموكلين باسمه.</div></div></div><div class="notice">حسابات الدخول الفعلية تُدار من Supabase Authentication. لا يتم عرض كلمات المرور داخل البرنامج. أضف المستخدمين من لوحة Supabase ثم اربط كل حساب بدوره.</div>${table(['شريك النجاح','اسم المستخدم','الدور','مصروفاته المسجلة'],db.employees.map(e=>`<tr><td>${esc(e.name)}</td><td>${esc(e.username)}</td><td>${esc(e.role==='admin'?'مدير':e.role==='office_manager'?'مديرة المكتب':'موظف')}</td><td>${(db.cloudExpenses||[]).filter(x=>x.employee===e.name).length}</td></tr>`))}`;
if(page==='archive')html=`<div class="pagehead"><div><h1>الأرشيف والاسترجاع</h1><div class="sub">يمكن استعادة السجلات أو حذفها نهائيًا. الحذف النهائي لا يمكن التراجع عنه.</div></div></div><section class="panel" style="margin-bottom:14px"><h3>بحث في الأرشيف</h3><div class="toolbar"><input id="archiveSearchInput" class="search" type="search" placeholder="ابحث باسم الموكل أو رقم الدعوى أو المحكمة أو منطوق الحكم أو الموظف..." value="${esc(archiveSearchQuery)}" onkeydown="if(event.key==='Enter')archiveApplySearch()"><button class="btn goldbtn" onclick="archiveApplySearch()">بحث</button><button class="btn light" onclick="archiveSearchQuery='';render()">مسح البحث</button><span class="sub">يبحث في جميع أقسام الأرشيف</span></div></section><section class="panel"><h3>الإعلانات المستلمة</h3>${table(['الموكل','رقم الإعلان','المحكمة','تاريخ الاستلام','من استلم','الإجراءات'],archiveFilterRows(db.announcementArchive).map(({item:a,index:i})=>`<tr><td>${esc(a.client)}</td><td>${esc(a.number||'—')}</td><td>${esc(a.court)}</td><td>${esc(a.receivedDate||'غير محدد')}</td><td>${esc(a.receivedBy||'—')}</td><td>${canManageOffice()?`<button class="btn light" onclick="restoreItem('announcement',${i})">استرجاع</button> <button class="btn danger" onclick="purgeArchiveItemV914('announcement',${i})">حذف نهائي</button>`:'—'}</td></tr>`))}</section><section class="panel"><h3>القضايا والجلسات المنتهية</h3>${table(['الموكل','رقم الدعوى','المحكمة','آخر جلسة','جلسة الحكم','منطوق الحكم','عدد الجلسات السابقة','الإجراءات'],archiveFilterRows(db.caseArchive).map(({item:c,index:i})=>`<tr><td>${esc(c.client)}</td><td>${esc(c.number)}</td><td>${esc(c.court)}</td><td>${esc(c.date)}</td><td>${esc(c.judgmentSessionDate||'—')}</td><td style="min-width:240px;white-space:normal">${esc(c.judgmentText||'—')}</td><td>${(c.history||[]).length}</td><td><button class="btn goldbtn" onclick="openCaseTimeline109(${i},true)">◷ الخط الزمني</button> ${canManageOffice()?`<button class="btn light" onclick="restoreItem('case',${i})">استرجاع</button> <button class="btn danger" onclick="purgeArchiveItemV914('case',${i})">حذف نهائي</button>`:'—'}</td></tr>`))}</section><section class="panel"><h3>المهام المنجزة والمؤرشفة</h3><div class="sub">تُحفظ تفاصيل المهمة وتاريخ الإنجاز واسم من أنهى المهمة.</div>${table(['الموكل','المحكمة','المهمة','تاريخ الاستحقاق','تاريخ الإنجاز','تم بواسطة','ما تم إنجازه','الإجراءات'],archiveFilterRows(db.taskArchive||[]).map(({item:x,index:i})=>`<tr><td>${esc(x.client||'—')}</td><td>${esc(x.court||'—')}</td><td>${esc(x.task||'—')}</td><td>${esc(x.date||'—')}</td><td>${esc(x.completionDate||'—')}</td><td>${esc(x.completedBy||'—')}</td><td>${esc(x.completionNote||'—')}</td><td>${canManageOffice()?`<button class="btn light" onclick="restoreItem('task',${i})">استرجاع</button> <button class="btn danger" onclick="purgeArchiveItemV914('task',${i})">حذف نهائي</button>`:'—'}</td></tr>`))}</section><section class="panel"><h3>العملاء المحذوفون — الأرشيف</h3>${table(['اسم العميل','الهاتف','الرقم القومي','الإجراء'],archiveFilterRows(db.clientArchive||[]).map(({item:c,index:i})=>`<tr><td>${esc(c.name||'—')}</td><td>${esc(c.phone||'—')}</td><td>${esc(c.nationalId||'—')}</td><td>${canManageOffice()?`<button class="btn light" onclick="restoreArchivedRecordV87('client',${i})">استعادة</button> <button class="btn danger" onclick="purgeArchivedRecordV87('client',${i})">حذف نهائي</button>`:'—'}</td></tr>`))}</section><section class="panel"><h3>التوكيلات المحذوفة — الأرشيف</h3>${table(['صاحب التوكيل','رقم التوكيل','التاريخ','الإجراء'],archiveFilterRows(db.poaArchive||[]).map(({item:x,index:i})=>`<tr><td>${esc(x.name||'—')}</td><td>${esc(x.poaNumber||'—')}</td><td>${esc(x.year||'—')}</td><td>${canManageOffice()?`<button class="btn light" onclick="restoreArchivedRecordV87('poa',${i})">استعادة</button> <button class="btn danger" onclick="purgeArchivedRecordV87('poa',${i})">حذف نهائي</button>`:'—'}</td></tr>`))}</section>`;
$('#app').innerHTML=html;const incomeNav=document.querySelector('[data-page="income"]');if(incomeNav)incomeNav.style.display=canManageOffice()?'block':'none';const enumNav=document.getElementById('enumerationsNav');if(enumNav)enumNav.style.display=canViewEnumerations()?'block':'none';const approvalsNav=document.getElementById('approvalsNav');if(approvalsNav)approvalsNav.style.display=canReview()?'block':'none';const approvalCount=document.getElementById('approvalCount');if(approvalCount){const n=(db.approvalRequests||[]).filter(x=>x.status==='pending').length;approvalCount.textContent=n;approvalCount.style.display=canReview()&&n?'inline-block':'none';}$('#topTitle').textContent={dashboard:'لوحة التحكم',clients:'العملاء',cases:'القضايا والجلسات',announcements:'الإعلانات',tasks:'المهام الإدارية',accounts:'المصروفات',income:'الوارد',employees:'شركاء النجاح',archive:'الأرشيف والاسترجاع',approvals:'طلبات الاعتماد',enumerations:'أرقام الحصر'}[page];document.querySelectorAll('.nav button').forEach(b=>b.classList.toggle('active',b.dataset.page===page));}
document.querySelectorAll('.nav button').forEach(b=>b.onclick=()=>{if(!currentUser)return;const target=b.dataset.page;if(target==='income'&&!canManageOffice()){alert('صفحة الوارد متاحة لحساب المدير فقط.');return;}if(target==='enumerations'&&!canViewEnumerations()){alert('سجل أرقام الحصر متاح للمدير ومديرة المكتب فقط.');return;}if(target==='approvals'&&!canReview()){alert('طلبات الاعتماد متاحة للمدير ومديرة المكتب فقط.');return;}if(currentUser.role==='employee'&&!['dashboard','cases','announcements','tasks','accounts',...(isLimitedStaff()?['enumerations']:[])].includes(target)){alert('هذه الصفحة متاحة للمدير أو مديرة المكتب.');return;}page=target;render()});
async function doLogin(){const email=$('#loginUser').value.trim(),password=$('#loginPass').value;$('#loginError').textContent='جارٍ التحقق من الحساب...';const {data,error}=await sb.auth.signInWithPassword({email,password});if(error){$('#loginError').textContent='تعذر الدخول: '+error.message;return;}const user=data.user;const {data:profile,error:pe}=await sb.from('profiles').select('full_name,role,active').eq('id',user.id).single();if(pe||!profile||!profile.active){await sb.auth.signOut();$('#loginError').textContent='الحساب غير مفعّل أو لم يتم إعداد ملف الموظف. راجع المدير.';return;}currentUser={id:user.id,email:user.email,name:profile.full_name||user.email,role:profile.role};if($('#topUserName'))$('#topUserName').textContent=currentUser.name;$('#loginScreen').style.display='none';$('#userBadge').innerHTML=esc(currentUser.name)+' — <a href="#" onclick="logout();return false" style="color:inherit">خروج</a>';$('#importBtn').style.display=isAdmin()?'inline-block':'none';$('#backupBtn').style.display=isAdmin()?'inline-block':'none';if($('#recoveryBackupBtn'))$('#recoveryBackupBtn').style.display=isAdmin()?'inline-block':'none';if($('#recoveryHealthBtn'))$('#recoveryHealthBtn').style.display=isAdmin()?'inline-block':'none';$('#syncBtn').style.display=canManageOffice()?'inline-block':'none';try{await loadCloudState();startRealtime();}catch(e){$('#loginScreen').style.display='flex';$('#loginError').textContent='تم تسجيل الدخول لكن تعذر تحميل بيانات المكتب: '+e.message;await sb.auth.signOut();currentUser=null;}}
async function logout(){const offline=window.MAKTABY_OFFLINE;if(!offline?.checkLogoutSafety||!offline?.clearSensitiveLocalData){alert('تعذر التحقق من سلامة التخزين المحلي. لم يتم تسجيل الخروج أو حذف أي بيانات. حدّث الصفحة وحاول مرة أخرى.');return;}const safety=await offline.checkLogoutSafety();if(!safety.ok){alert('لا يمكن تسجيل الخروج الآن لوجود عمليات لم تكتمل مزامنتها.\nمصروفات معلقة: '+safety.pendingExpenses+'\nمزامنة بيانات المكتب معلقة: '+(safety.pendingStateSync?'نعم':'لا')+'\nاتصل بالإنترنت وأكمل المزامنة قبل تسجيل الخروج؛ لم يتم حذف أي بيانات.');return;}await sb.auth.signOut();const cleanup=await offline.clearSensitiveLocalData();if(!cleanup.ok){alert('تم إنهاء الجلسة، لكن تعذر تنظيف كل البيانات المحلية: '+(cleanup.error||cleanup.reason||'سبب غير محدد')+'. أغلق التبويبات الأخرى ثم أعد فتح البرنامج.');}currentUser=null;try{if(window.__maktabyClearCrmOnLogout)window.__maktabyClearCrmOnLogout();}catch(_){}$('#importBtn').style.display='none';if($('#recoveryBackupBtn'))$('#recoveryBackupBtn').style.display='none';if($('#recoveryHealthBtn'))$('#recoveryHealthBtn').style.display='none';$('#backupBtn').style.display='none';$('#syncBtn').style.display='none';$('#loginScreen').style.display='flex';$('#loginPass').value='';} 
let realtimeChannel=null;let approvalPoller=null;let knownPendingApprovalIds=new Set();function showApprovalNotice(message){let n=document.getElementById('approvalLiveNotice');if(!n){n=document.createElement('div');n.id='approvalLiveNotice';n.style.cssText='position:fixed;top:18px;left:18px;z-index:9999;background:#17324d;color:#fff;padding:13px 18px;border-radius:10px;box-shadow:0 8px 28px #0003;font:14px Tahoma,Arial;max-width:340px';document.body.appendChild(n);}n.textContent=message;n.style.display='block';clearTimeout(window.approvalNoticeTimer);window.approvalNoticeTimer=setTimeout(()=>n.style.display='none',7000);}async function refreshApprovalRequests(showNew=false){if(!canReview())return;const {data,error}=await sb.from('approval_requests').select('id,requested_by,requested_by_name,request_type,payload,status,created_at,reviewed_by,reviewed_by_name,reviewed_at,review_note').order('created_at',{ascending:false});if(error){console.error('approval refresh',error);return;}const rows=data||[];if(showNew){const newly=rows.filter(x=>x.status==='pending'&&!knownPendingApprovalIds.has(x.id)&&x.requested_by!==currentUser.id);if(newly.length)showApprovalNotice('لديك طلب اعتماد جديد من '+(newly[0].requested_by_name||'أحد الموظفين'));}const previousApprovalRows=JSON.stringify(db.approvalRequests||[]);db.approvalRequests=rows;knownPendingApprovalIds=new Set(rows.filter(x=>x.status==='pending').map(x=>x.id));if(previousApprovalRows!==JSON.stringify(rows)&&page!=='tasks'&&!document.querySelector('#modal.show'))render();}function startRealtime(){if(realtimeChannel)sb.removeChannel(realtimeChannel);realtimeChannel=sb.channel('hany-office-live').on('postgres_changes',{event:'*',schema:'public',table:'office_shared_state'},()=>refreshCloud()).on('postgres_changes',{event:'*',schema:'public',table:'employee_shared_state'},()=>refreshCloud()).on('postgres_changes',{event:'*',schema:'public',table:'expenses'},()=>refreshCloud()).on('postgres_changes',{event:'*',schema:'public',table:'wallet_transactions'},()=>refreshCloud()).on('postgres_changes',{event:'*',schema:'public',table:'client_documents'},()=>refreshCloud()).on('postgres_changes',{event:'*',schema:'public',table:'office_financial_state'},()=>refreshCloud()).on('postgres_changes',{event:'INSERT',schema:'public',table:'approval_requests'},()=>refreshApprovalRequests(true)).on('postgres_changes',{event:'UPDATE',schema:'public',table:'approval_requests'},()=>refreshApprovalRequests(false)).subscribe();if(approvalPoller)clearInterval(approvalPoller);if(canReview())approvalPoller=setInterval(()=>refreshApprovalRequests(true),20000);} 
// Check date rollover while the app remains open; do work only when a new overdue session is found.
if(!window.__maktabyOverdueSessionTicker){window.__maktabyOverdueSessionTicker=setInterval(()=>{
 if(!currentUser||document.querySelector('#modal.show')||window.__maktabySessionWriteInProgress)return;
 const changed=syncOverdueSessionDecisionTasksV10();if(!changed)return;
 localStorage.setItem(STORAGE_KEY,JSON.stringify(db));render();
 if(canManageOffice())saveOperationalStateV10().then(()=>setCloudStatus('تم إنشاء مهمة جلسة منتهية ومزامنتها')).catch(err=>{setCloudStatus('مهمة الجلسة محفوظة محليًا — المزامنة معلقة');console.warn('[MAKTABY overdue ticker]',err);});
},60000);}
(async function boot(){const {data:{session}}=await sb.auth.getSession();if(session){const {data:profile}=await sb.from('profiles').select('full_name,role,active').eq('id',session.user.id).single();if(profile?.active){currentUser={id:session.user.id,email:session.user.email,name:profile.full_name||session.user.email,role:profile.role};if($('#topUserName'))$('#topUserName').textContent=currentUser.name;$('#loginScreen').style.display='none';$('#userBadge').innerHTML=esc(currentUser.name)+' — <a href="#" onclick="logout();return false" style="color:inherit">خروج</a>';$('#importBtn').style.display=isAdmin()?'inline-block':'none';$('#backupBtn').style.display=isAdmin()?'inline-block':'none';if($('#recoveryBackupBtn'))$('#recoveryBackupBtn').style.display=isAdmin()?'inline-block':'none';if($('#recoveryHealthBtn'))$('#recoveryHealthBtn').style.display=isAdmin()?'inline-block':'none';$('#syncBtn').style.display=canManageOffice()?'inline-block':'none';try{await loadCloudState();startRealtime();}catch(e){$('#loginScreen').style.display='flex';$('#loginError').textContent='تعذر تحميل بيانات المكتب: '+e.message;}}}render();})();

/* V7.2.1 hotfix: reliable navigation to client fees page.
   Capture the click before older sidebar handlers can overwrite/intercept it. */
document.addEventListener('click',function(e){
  const b=e.target&&e.target.closest?e.target.closest('#nav [data-page="clientfees"]'):null;
  if(!b)return;
  e.preventDefault();e.stopImmediatePropagation();
  if(!currentUser)return;
  if(!canManageOffice()){alert('صفحة أتعاب الموكلين والتحصيل متاحة للمدير ومديرة المكتب فقط.');return;}
  page='clientfees';
  try{render();}
  catch(err){console.error('فتح صفحة الأتعاب',err);
    const app=document.getElementById('app');
    if(app)app.innerHTML='<div class="notice">تعذر فتح صفحة الأتعاب: '+esc(String(err&&err.message||err))+'</div>';
  }
},true);



