/* MAKTABY PRO 10.1.0 — financial merge and custody tombstone repair.
 * Modules are kept in source order for backwards compatibility with the existing global UI.
 * Node/Electron APIs are intentionally unavailable in this file.
 */

window.MAKTABY_PRO_VERSION='10.13.0';
window.MAKTABY_BUILD_ID='MAKTABY_PRO_10_WINDOWS_PARITY_20261112_R1';

/* ===== Legacy UI segment 01 (preserved order) ===== */

const SUPABASE_URL="https://mejwytxyzjaexxtaniwf.supabase.co";
const SUPABASE_PUBLISHABLE_KEY="sb_publishable_weKDTbM9ZxpZ0fSEFZbjew_m9ZrOvfL";
// MAKTABY request deduplication interceptor (safe read-only scope only).
// PostgREST does not provide a generic multi-query HTTP batch endpoint. This
// layer coalesces identical concurrent/recent GETs for 20ms; it never merges
// distinct queries and never intercepts writes, auth, storage, or functions.
(function installMaktabyReadDeduper(){
 const nativeFetch=window.fetch.bind(window);
 const recent=new Map();
 const windowMs=20;const T0=Date.now();const winNow=()=>Date.now()-T0<30000?3000:windowMs;
 const metrics=window.__MAKTABY_REQUEST_METRICS={eligible:0,dispatched:0,deduplicated:0,timeouts:0,windowMs};
 // A REST read that never returns must not leave the office staring at a spinner: abort it and say so.
 const DEFAULT_READ_TIMEOUT_MS=20000;
 const readTimeoutMs=()=>{const v=Number(window.__MAKTABY_READ_TIMEOUT_MS);return Number.isFinite(v)&&v>0?v:DEFAULT_READ_TIMEOUT_MS;};
 function withReadTimeout(init){
   if(init&&init.signal)return {init,cleanup:()=>{}};
   const controller=new AbortController();
   const timer=setTimeout(()=>{try{controller.abort();}catch(_){}} ,readTimeoutMs());
   return {init:Object.assign({},init||{},{signal:controller.signal}),cleanup:()=>clearTimeout(timer)};
 }
 function headerKey(input,init){
   const headers=new Headers(input instanceof Request?input.headers:undefined);
   new Headers(init&&init.headers||undefined).forEach((v,k)=>headers.set(k,v));
   return Array.from(headers.entries()).sort((a,b)=>a[0].localeCompare(b[0])).map(([k,v])=>k+':'+v).join('|');
 }
 function interceptedFetch(input,init){
   let url,method;
   try{url=new URL(typeof input==='string'||input instanceof URL?String(input):input.url,location.href);method=String((init&&init.method)||(input instanceof Request?input.method:'GET')).toUpperCase();}
   catch(_){return nativeFetch(input,init);}
   if(!['GET','HEAD'].includes(method)||(init&&init.signal)||url.origin!==SUPABASE_URL||!url.pathname.startsWith('/rest/v1/')){if(url.origin===SUPABASE_URL&&!['GET','HEAD'].includes(method))recent.clear();return nativeFetch(input,init);}
   metrics.eligible++;
   const key=method+' '+url.href+' '+headerKey(input,init)+' '+String((init&&init.credentials)||'same-origin')+' '+String((init&&init.cache)||'default');
   const now=Date.now();
   const prior=recent.get(key);
   if(prior&&now-prior.startedAt<=winNow()){metrics.deduplicated++;return prior.promise.then(response=>response.clone());}
   const entry={startedAt:now,promise:null};
   metrics.dispatched++;
   const timed=withReadTimeout(init);
   entry.promise=nativeFetch(input,timed.init).then(response=>{timed.cleanup();return response;}).catch(error=>{timed.cleanup();if(recent.get(key)===entry)recent.delete(key);if(timed.init&&timed.init.signal&&timed.init.signal.aborted){metrics.timeouts++;const timeoutError=new Error('انتهت مهلة تحميل البيانات من السيرفر. تحقق من الاتصال ثم أعد المحاولة.');timeoutError.name='MaktabyTimeout';throw timeoutError;}throw error;});
   recent.set(key,entry);
   entry.promise.then(()=>setTimeout(()=>{if(recent.get(key)===entry)recent.delete(key);},winNow()),()=>{});
   return entry.promise.then(response=>response.clone());
 }
 window.__maktabyFetch=interceptedFetch;
})();
window.sb=window.supabase.createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true},global:{fetch:window.__maktabyFetch}});
const $=s=>document.querySelector(s), today=()=>new Date().toISOString().slice(0,10), plus=n=>{let d=new Date();d.setDate(d.getDate()+n);return d.toISOString().slice(0,10)};
// Coalesce rapid search keystrokes into one render; keeps the active input responsive.
function scheduleSearchRender(){clearTimeout(window.__maktabySearchRenderTimer);const targetPage=page;window.__maktabySearchRenderTimer=setTimeout(()=>{if(page===targetPage)render();},180);}
