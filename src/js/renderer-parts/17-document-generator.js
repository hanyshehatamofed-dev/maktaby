/* MAKTABY PRO 10 — Legal document generator (sale, lease, bailiff notice).
   Additive UI only: reads existing client/case records, does not alter database schema or records. */
(function(){
 'use strict';
 const escDoc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const pick=(o,keys)=>{for(const k of keys){const v=o?.[k];if(v!==undefined&&v!==null&&String(v).trim()!=='')return String(v).trim();}return '';};
 const clients=()=>Array.isArray(db.clients)?db.clients:[];
 const cases=()=>Array.isArray(db.cases)?db.cases:[];
 const getClient=id=>clients().find((c,i)=>String(c.id??i)===String(id));
 const getCase=id=>cases().find((c,i)=>String(c.id??c.caseId??i)===String(id));
 const caseClient=c=>pick(c,['client','client_name','clientName','name']);
 const caseNo=c=>pick(c,['number','caseNumber','case_number','enrollmentNumber']);
 function mountButton(){if(page!=='legaldocs')return;const root=document.getElementById('app');if(!root||root.querySelector('#v10DocGenBtn'))return;
   const toolbar=root.querySelector('.toolbar');if(toolbar){const b=document.createElement('button');b.id='v10DocGenBtn';b.className='btn goldbtn';b.type='button';b.textContent='مولّد العقود والإنذارات';b.onclick=()=>window.maktabyLegalDocTabV10();toolbar.appendChild(b);}
   const h=root.querySelector('.pagehead h1');if(h)h.textContent='العقود والإنذارات والمحررات';
   const sub=root.querySelector('.pagehead .sub');if(sub)sub.textContent='إنشاء مسودات قابلة للمراجعة والطباعة باستخدام بيانات الموكل والقضية المسجلة.';
 }
 const oldRender=render;render=function(){oldRender();setTimeout(mountButton,0);};
 window.maktabyLegalDocTabV10=function(){const root=document.getElementById('docsTab');if(!root)return;
   const cs=clients();const options=cs.map((c,i)=>`<option value="${escDoc(c.id??i)}">${escDoc(c.name||c.client_name||('موكل '+(i+1)))}</option>`).join('');
   root.innerHTML=`<section class="panel"><div class="pagehead"><div><h2>مولّد العقود والنماذج القانونية</h2><div class="sub">اختر النموذج والموكل والقضية لسحب البيانات المتاحة. بيانات الخصم تُملأ تلقائيًا إذا كانت محفوظة بملف القضية، ويمكن استكمالها يدويًا.</div></div></div>
   <div class="formgrid"><label>نوع المحرر<select id="v10DocType"><option value="sale">عقد بيع</option><option value="lease">عقد إيجار</option><option value="bailiff">إنذار على يد محضر</option><option value="reannounce">إعادة إعلان</option><option value="judgment_announcement">إعلان بالحكم</option><option value="no_appeal_certificate">طلب شهادة بعدم حدوث استئناف</option></select></label>
   <label>الموكل<select id="v10DocClient"><option value="">اختر الموكل</option>${options}</select></label>
   <label>القضية / الملف<select id="v10DocCase"><option value="">اختر القضية (اختياري)</option></select></label>
   <label>اسم الطرف الآخر / الخصم<input id="v10DocOpponent" placeholder="يُسحب من القضية إن كان مسجلًا"></label>
   <label>رقم قومي / سجل الطرف الآخر<input id="v10DocOpponentId"></label>
   <label>عنوان الطرف الآخر<input id="v10DocOpponentAddress"></label>
   <label>عنوان الموكل<input id="v10DocClientAddress"></label>
   <label>تاريخ المحرر<input id="v10DocDate" type="date" value="${new Date().toISOString().slice(0,10)}"></label>
   <label>رقم الدعوى / رقم الملف<input id="v10DocCaseNo"></label>
   <label>المحكمة / جهة الإعلان<input id="v10DocCourt"></label>
   <label>رقم الإعلان السابق<input id="v10DocPreviousAdNo" placeholder="رقم الإعلان السابق"></label>
   <label>تاريخ الإعلان السابق<input id="v10DocPreviousAdDate" type="date"></label>
   <label>سبب إعادة الإعلان<input id="v10DocReannounceReason" placeholder="مثال: بطلان الإعلان / عدم تمام الإعلان"></label>
   <label>تاريخ جلسة الحكم<input id="v10DocJudgmentDate" type="date"></label>
   <label>منطوق الحكم<input id="v10DocJudgmentText" placeholder="اكتب منطوق الحكم بدقة"></label>
   <label>موضوع العقد / العين / محل الالتزام<input id="v10DocSubject" placeholder="وصف تفصيلي"></label>
   <label>القيمة / الأجرة بالجنيه<input id="v10DocAmount" type="number" min="0" step="0.01"></label>
   <label>مدة العقد / ميعاد التنفيذ<input id="v10DocTerm" placeholder="مثال: سنة تبدأ من..."></label>
   <label>عنوان العقار / محل التنفيذ<input id="v10DocProperty"></label>
   <label>الطلب والمهلة (للإنذار)<input id="v10DocDemand" placeholder="مثال: سداد الأجرة المتأخرة خلال... أيام"></label>
   <label>تاريخ بداية العلاقة / الاستحقاق<input id="v10DocStart" type="date"></label>
   <label>تاريخ النهاية / آخر موعد<input id="v10DocEnd" type="date"></label>
   <div class="field full"><label>بنود وشروط إضافية</label><textarea id="v10DocTerms" rows="4" placeholder="أدخل الشروط المتفق عليها، وصف المبيع أو الأجرة والتزامات الطرفين..."></textarea></div>
   <div class="field full"><label>نص المحرر — قابل للتعديل قبل الطباعة</label><textarea id="v10DocBody" rows="16" style="line-height:2"></textarea></div></div>
   <div class="actions" style="margin-top:14px"><button class="btn goldbtn" id="v10DocBuild">توليد / تحديث الصيغة</button><button class="btn" id="v10DocPrint">معاينة وطباعة A4</button></div>
   <div class="notice" style="margin-top:14px">تنبيه قانوني: الناتج مسودة تحريرية وليس محررًا موثقًا أو إنذارًا تم إعلانه. راجع الصفة والأهلية والملكية والتوقيعات والبيانات الجوهرية والاختصاص والإجراءات، واستكمل متطلبات الشهر أو التسجيل أو الإعلان بحسب الحالة. لا تُرسل أو تُعلن المسودة تلقائيًا.</div></section>`;
   const fillCase=()=>{const sel=document.getElementById('v10DocCase'),cl=document.getElementById('v10DocClient');const client=getClient(cl.value);const list=cases().map((c,i)=>({c,i})).filter(({c})=>!client||!caseClient(c)||caseClient(c)===String(client.name||client.client_name||''));sel.innerHTML='<option value="">اختر القضية (اختياري)</option>'+list.map(({c,i})=>`<option value="${escDoc(c.id??c.caseId??i)}">${escDoc(caseNo(c)||c.title||('قضية '+(i+1)))}</option>`).join('');if(client)document.getElementById('v10DocClientAddress').value=pick(client,['address','client_address']);};
   document.getElementById('v10DocClient').addEventListener('change',fillCase);fillCase();
   document.getElementById('v10DocCase').addEventListener('change',()=>{const c=getCase(document.getElementById('v10DocCase').value);if(!c)return;const opponent=pick(c,['opponent','opponent_name','opponentName','adversary','adversary_name','defendant','defendant_name','other_party','otherParty',' الخصم']);const addr=pick(c,['opponent_address','adversary_address','defendant_address','other_party_address']);document.getElementById('v10DocOpponent').value=opponent;document.getElementById('v10DocOpponentAddress').value=addr;document.getElementById('v10DocOpponentId').value=pick(c,['opponent_national_id','defendant_national_id','adversary_id']);document.getElementById('v10DocCaseNo').value=caseNo(c);document.getElementById('v10DocCourt').value=pick(c,['court','court_name']);document.getElementById('v10DocSubject').value=pick(c,['subject','legal_type','case_type','description']);});
   function valDoc(id){return document.getElementById(id)?.value?.trim()||'';}
   function make(){const type=valDoc('v10DocType'),cl=getClient(valDoc('v10DocClient')),c=getCase(valDoc('v10DocCase'));const name=pick(cl,['name','client_name'])||'................';const nid=pick(cl,['nationalId','national_id','nid']);const address=valDoc('v10DocClientAddress')||pick(cl,['address']);const opp=valDoc('v10DocOpponent')||'................';const oppid=valDoc('v10DocOpponentId'),oppaddr=valDoc('v10DocOpponentAddress');const date=valDoc('v10DocDate')||'....';const no=valDoc('v10DocCaseNo')||caseNo(c)||'غير محدد';const court=valDoc('v10DocCourt')||'................';const subject=valDoc('v10DocSubject')||'................';const amount=valDoc('v10DocAmount')||'................';const term=valDoc('v10DocTerm')||'................';const property=valDoc('v10DocProperty')||subject;const demand=valDoc('v10DocDemand')||'................';const start=valDoc('v10DocStart')||'................';const end=valDoc('v10DocEnd')||'................';const terms=valDoc('v10DocTerms')||'لا توجد شروط إضافية.';const prevNo=valDoc('v10DocPreviousAdNo')||'................';const prevDate=valDoc('v10DocPreviousAdDate')||'../../....';const reReason=valDoc('v10DocReannounceReason')||'................';const judgmentDate=valDoc('v10DocJudgmentDate')||'../../....';const judgmentText=valDoc('v10DocJudgmentText')||demand;let body='';
     if(type==='sale')body=`عقد بيع ابتدائي\nإنه في يوم ${date}، تحرر هذا العقد بين كل من:\nأولًا: السيد/ ${name}، رقم قومي ${nid||'................'}، المقيم ${address||'................'}، ويشار إليه بالطرف الأول (البائع/المشتري بحسب الاتفاق).\nثانيًا: السيد/ ${opp}، رقم قومي ${oppid||'................'}، المقيم ${oppaddr||'................'}، ويشار إليه بالطرف الثاني.\n\nتمهيد: أقر الطرفان بأهليتهما للتعاقد واتفقا على ما يأتي:\nالبند الأول — محل البيع: ${property}.\nالبند الثاني — الثمن: مبلغ وقدره ${amount} جنيه، وطريقة السداد: ${term}.\nالبند الثالث — التسليم: ${subject}، وموعد التسليم/بدء التنفيذ: ${start}.\nالبند الرابع — الضمانات والمستندات: يلتزم كل طرف بتقديم المستندات الدالة على صفته وحقوقه، وتحدد ضمانات الملكية وخلو المبيع من الحقوق والقيود وفق المستندات الفعلية.\nالبند الخامس — التسجيل والمصروفات: يتفق الطرفان على استكمال إجراءات التسجيل أو الشهر وسداد الرسوم والمصروفات وفقًا للقانون والاتفاق المكتوب بينهما.\nالبند السادس — الشروط الخاصة: ${terms}.\nتحرر العقد من نسختين بيد كل طرف نسخة للعمل بموجبها.\n\nالطرف الأول: الاسم والتوقيع ................     الطرف الثاني: الاسم والتوقيع ................     الشهود: ................`;
     else if(type==='lease')body=`عقد إيجار\nإنه في يوم ${date}، تحرر هذا العقد بين كل من:\nأولًا: السيد/ ${name}، رقم قومي ${nid||'................'}، المقيم ${address||'................'}، ويشار إليه بالطرف الأول (المؤجر/المستأجر بحسب الاتفاق).\nثانيًا: السيد/ ${opp}، رقم قومي ${oppid||'................'}، المقيم ${oppaddr||'................'}، ويشار إليه بالطرف الثاني.\n\nالبند الأول — العين المؤجرة: ${property}.\nالبند الثاني — الغرض من الاستعمال: ${subject}.\nالبند الثالث — مدة الإيجار: ${term}، من ${start} حتى ${end}.\nالبند الرابع — القيمة الإيجارية: ${amount} جنيه، ودورية السداد ووسيلته: ${demand||'تحدد كتابةً بين الطرفين'}.\nالبند الخامس — التسليم والصيانة والمرافق: يثبت الطرفان حالة العين وقراءات المرافق بمحضر استلام مستقل، وتحدد مسؤولية الصيانة والاستهلاك وفق الاتفاق والقانون.\nالبند السادس — التزامات الطرفين: يلتزم كل طرف بتنفيذ التزاماته وعدم تغيير استعمال العين أو إجراء تعديلات جوهرية إلا وفق الاتفاق والقانون.\nالبند السابع — الشروط الخاصة: ${terms}.\nتحرر العقد من نسختين بيد كل طرف نسخة.\n\nالمؤجر: الاسم والتوقيع ................     المستأجر: الاسم والتوقيع ................     الشهود: ................`;
     else if(type==='reannounce')body=`إعادة إعلان\nإنه في يوم ${date}\nبناءً على طلب السيد/ ${name}، المقيم ${address||'................'}، ومحله المختار مكتب الأستاذ/ المحامي.\nأنا محضر محكمة ${court} قد انتقلت وأعلنت السيد/ ${opp}، المقيم ${oppaddr||'................'}، مخاطبًا مع/ ................\nبشأن الدعوى رقم ${no} لسنة ........ ${subject}، وذلك لإعادة إعلانه بسبب: ${reReason}، عن الإعلان السابق رقم ${prevNo} المؤرخ ${prevDate}، وبشأن الإجراء المطلوب إتمامه: ${subject}. يجب مطابقة سبب الإعادة وبيانات الإعلان السابق مع أصل الإعلان ومحضر المحضرين قبل الطباعة.\nولأجل العلم،،،\nطالب الإعلان/ ${name}                         وكيله/ ................`;
     else if(type==='judgment_announcement')body=`إعلان بالحكم\nإنه في يوم ${date}\nبناءً على طلب السيد/ ${name}، المقيم ${address||'................'}، ومحله المختار مكتب الأستاذ/ المحامي.\nأنا محضر محكمة ${court} قد انتقلت وأعلنت السيد/ ${opp}، المقيم ${oppaddr||'................'}، مخاطبًا مع/ ................\nوأعلنته بصورة من الحكم الصادر في الدعوى رقم ${no} لسنة ........ ${subject}، بجلسة ${judgmentDate}، ومنطوقه: ${judgmentText}\nوذلك للعلم بما جاء به واتخاذ ما يلزم قانونًا، مع مراعاة بيانات الحكم وصورته التنفيذية وصفة المعلن إليه ومواعيد الطعن وفقًا للقانون.\nولأجل العلم،،،\nطالب الإعلان/ ${name}                         وكيله/ ................`;
     else if(type==='no_appeal_certificate')body=`السيد الأستاذ/ رئيس قلم كتاب محكمة ${court||'................'}\nتحية طيبة وبعد،،،\nمقدمه لسيادتكم/ ${name}، بصفته/ ................، ومحله المختار مكتب الأستاذ/ المحامي.\nالموضوع: طلب استخراج شهادة بعدم حصول استئناف\nعن الحكم الصادر في الدعوى رقم ${no} لسنة ........ ${subject}، بجلسة ../../....، بين كل من ${name} و${opp}.\nألتمس التكرم بعد الرجوع إلى السجلات المختصة إفادتي عما إذا كان قد تم التقرير بالاستئناف من عدمه حتى تاريخ استخراج الشهادة، وفي حالة عدم حصول استئناف استخراج شهادة رسمية بذلك، بعد سداد الرسوم المقررة واستيفاء المستندات المطلوبة.\nوتفضلوا بقبول فائق الاحترام،،،\nمقدمه لسيادتكم/ ${name}\nالتوقيع/ ................\nالتاريخ/ ${date}\n\nتنبيه: هذه صيغة طلب فقط، ولا تمثل شهادة صادرة من المحكمة أو إثباتًا لعدم حصول استئناف.`;
     else body=`إنذار على يد محضر\nإنه في يوم ${date}\nبناءً على طلب السيد/ ${name}، المقيم ${address||'................'}، ومحله المختار مكتب الأستاذ/ المحامي.\nأنا محضر محكمة ${court} قد انتقلت وأعلنت: السيد/ ${opp}، المقيم ${oppaddr||'................'}، مخاطبًا مع/ ................\n\nالموضوع: إنذار بشأن ${subject}.\nوحيث إن الطالب يتمسك بالآتي: ${terms}\nوحيث إن المطلوب من المعلن إليه هو: ${demand}، وذلك خلال المهلة المحددة وقدرها ${term||'المهلة القانونية أو المتفق عليها بعد مراجعتها'} من تاريخ الإعلان، مع حفظ كافة الحقوق القانونية الأخرى.\n\nبناءً عليه\nأنا المحضر سالف الذكر قد انتقلت إلى محل إقامة المعلن إليه وسلمته صورة من هذا الإنذار للعلم بما جاء به ونفاذ مفعوله قانونًا، مع حفظ كافة حقوق الطالب.\n\nولأجل العلم،،،\nطالب الإعلان/ ${name}                         وكيله/ ................`;
     document.getElementById('v10DocBody').value=body;
   }
   document.getElementById('v10DocBuild').onclick=make;make();
   document.getElementById('v10DocPrint').onclick=()=>{
     const body=valDoc('v10DocBody');if(!body)return alert('ولّد الصيغة أولًا.');
     const title={sale:'عقد بيع',lease:'عقد إيجار',bailiff:'إنذار على يد محضر',reannounce:'إعادة إعلان',judgment_announcement:'إعلان بالحكم',no_appeal_certificate:'طلب شهادة بعدم حدوث استئناف'}[valDoc('v10DocType')];
     // Print through a same-page iframe: avoids popup blockers and leaves the app open.
     const previous=document.getElementById('maktabyLegalPrintFrame');if(previous)previous.remove();
     const frame=document.createElement('iframe');frame.id='maktabyLegalPrintFrame';
     frame.setAttribute('aria-hidden','true');
     frame.style.cssText='position:fixed;left:0;bottom:0;width:1px;height:1px;border:0;opacity:0;pointer-events:none';
     document.body.appendChild(frame);
     const doc=frame.contentDocument||frame.contentWindow.document;
     doc.open();doc.write(`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${title} — مكتبي للمحاماة</title><style>@page{size:A4;margin:20mm}html,body{margin:0}body{font-family:Tahoma,Arial,sans-serif;color:#17283b;line-height:2.1;white-space:pre-wrap;font-size:15px}.head{text-align:center;border-bottom:3px solid #c49a45;padding-bottom:14px;margin-bottom:24px}.head h1{margin:0;font-size:24px}.body{white-space:pre-wrap;text-align:justify}.foot{margin-top:38px;border-top:1px solid #c49a45;padding-top:10px;text-align:center;color:#68788a;font-size:11px}@media print{body{-webkit-print-color-adjust:exact;print-color-adjust:exact}}</style></head><body><header class="head"><h1>مكتبي للمحاماة</h1><div>مكتب هاني شحاتة للمحاماة والاستشارات القانونية</div></header><main class="body">${escDoc(body)}</main><footer class="foot">مسودة للمراجعة القانونية قبل التوقيع أو الإعلان</footer></body></html>`);doc.close();
     let printStarted=false;const doPrint=()=>{if(printStarted||!frame.isConnected)return;printStarted=true;try{frame.contentWindow.focus();frame.contentWindow.print();}catch(err){alert('تعذرت الطباعة من داخل الصفحة: '+(err.message||err));}};
     frame.onload=()=>setTimeout(doPrint,150);setTimeout(doPrint,700);
     frame.contentWindow?.addEventListener?.('afterprint',()=>setTimeout(()=>frame.remove(),1000),{once:true});
   };
 };
 console.info('MAKTABY PRO 10 legal document generator loaded');
})();


