const fs=require('fs'),path=require('path'),vm=require('vm');
const root=path.join(__dirname,'..','src');
const renderer=fs.readFileSync(path.join(root,'js/renderer.js'),'utf8');
const index=fs.readFileSync(path.join(root,'index.html'),'utf8');
const sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');
const modPath=path.join(root,'js/maktaby-legal-calculator.js');
const mod=fs.readFileSync(modPath,'utf8');
const checks=[];const check=(name,ok)=>checks.push({name,ok:!!ok});
check('calculator implementation extracted from main renderer',!renderer.includes('MAKTABY PRO 10.13.0 — Egyptian Legal & Fee Calculator'));
// Re-baselined 2026-12-19: payroll + OCR moved out of the boot bundle (692,336 -> 602,307 bytes).
// Re-baselined 2027-01-01: the mobile shell (bottom bar, slim header, More sheet) has to be in the first load,
// so the core renderer grew 619,000 -> 627,000 (measured 625,543). Lazy-loading it is a separate backlog item.
// Re-baselined 2027-01-02: poller gating on Realtime state (DB load fix), 627,000 -> 629,000 (measured 627,334).
check('main renderer stays inside its re-baselined budget',fs.statSync(path.join(root,'js/renderer.js')).size<629000);
check('calculator module retains duplicate-load guard',mod.includes('__MAKTABY_EG_LEGAL_CALC_1091'));
check('calculator module retains local-only storage notice',mod.includes('لم تُرحّل إلى حسابات الموكل أو السحابة'));
check('calculator module retains render integration',mod.includes('const prior=render;render=function()'));
check('navigation entry is created after core startup',index.includes('data-page="legalCalculator"'));
check('module is requested only from calculator navigation click',index.includes("optional('js/maktaby-legal-calculator.js','legal calculator')"));
check('calculator module is not precached by service worker',!sw.includes('/js/maktaby-legal-calculator.js'));
check('service-worker shell cache revision refreshed',sw.includes('__MAKTABY_BUILD_ID__'));
for(const f of [path.join(root,'js/renderer.js'),modPath,path.join(root,'index.html'),path.join(root,'sw.js')]){
 try{if(f.endsWith('.js'))new vm.Script(fs.readFileSync(f,'utf8'),{filename:f});}catch(e){check('syntax '+path.basename(f),false);console.error(e);}
}
for(const c of checks)console.log((c.ok?'PASS ':'FAIL ')+c.name);
console.log(JSON.stringify({passed:checks.filter(x=>x.ok).length,total:checks.length},null,2));
if(checks.some(x=>!x.ok))process.exit(1);
