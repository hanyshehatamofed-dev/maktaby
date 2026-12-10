/* ===== A client saved from the form must be visible in the list right away (added Dec 10) =====
 * The clients table draws its first 100 rows alphabetically and hides the rest behind
 * «عرض المزيد», so a newly added client was saved but invisible until the office
 * searched for it. This hook filters the list on the new name and says so plainly.
 */
(function(){
 const form=document.getElementById('form');
 if(!form)return;
 const previous=form.onsubmit;
 function noticeV11(name){
  const app=document.getElementById('app');
  if(!app||document.getElementById('mkNewClientNoteV11'))return;
  const head=app.querySelector('.pagehead');
  if(!head)return;
  const box=document.createElement('div');
  box.id='mkNewClientNoteV11';
  box.className='notice';
  box.setAttribute('role','status');
  box.style.cssText='margin:0 0 12px;background:#eef7ee;border:1px solid #cfe6cf';
  box.textContent='تمت إضافة الموكل «'+name+'» — القائمة مفلترة على اسمه الآن. ';
  const showAll=document.createElement('button');
  showAll.type='button';
  showAll.className='btn light';
  showAll.style.marginInlineStart='8px';
  showAll.textContent='إظهار كل الملفات';
  showAll.onclick=function(){window.clientSearchV54='';if(typeof render==='function')render();};
  box.appendChild(showAll);
  head.insertAdjacentElement('afterend',box);
 }
 function revealV11(name){
  const app=document.getElementById('app');
  if(!app)return;
  const walker=document.createTreeWalker(app,NodeFilter.SHOW_TEXT);
  let node,row=null;
  while((node=walker.nextNode())){
   if(node.nodeValue&&node.nodeValue.indexOf(name)>-1){
    const candidate=node.parentElement&&node.parentElement.closest&&node.parentElement.closest('tr');
    if(candidate){row=candidate;break;}
   }
  }
  if(!row)return;
  try{row.scrollIntoView({block:'center',behavior:'smooth'});}catch(_){try{row.scrollIntoView();}catch(__){}}
  row.style.transition='background-color .6s';
  row.style.backgroundColor='#fff3c4';
  setTimeout(function(){try{row.style.backgroundColor='';}catch(_){}},2600);
 }
 form.onsubmit=function(e){
  let newName='';
  try{
   if(typeof formType!=='undefined'&&formType==='client'&&(typeof editingClientIndexV54==='undefined'||editingClientIndexV54===null)){
    const fd=new FormData(e.target);
    newName=String(fd.get('name')||'').trim();
    // Show the client that is being added, not the alphabetical first 100 rows.
    if(newName)window.clientSearchV54=newName;
   }
  }catch(_){}
  const result=typeof previous==='function'?previous.call(this,e):undefined;
  if(newName)setTimeout(function(){
   try{
    // Only claim success when the client really landed in the office data; a refused
    // save rolls back and already shows its own message.
    const saved=(Array.isArray(db.clients)?db.clients:[]).some(function(c){return String(c&&c.name||'').trim()===newName;});
    if(!saved)return;
    noticeV11(newName);revealV11(newName);
   }catch(_){}
  },320);
  return result;
 };
 console.info('MAKTABY new-client reveal loaded');
})();
