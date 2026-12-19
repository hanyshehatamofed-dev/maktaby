'use strict';
/* QA — MAKTABY 13.0.0: «توليد إعادة إعلان» و«توليد تحرى» من شاشة الجلسات.
   يفحص: الربط في سلسلة التشغيل، رقم النسخة، تمييز دعاوى الأسرة، النص المولّد،
   بقاء خانات المحضر منقّطة، الحقول غير المسجلة كأقواس، وعدم وجود تغيير في قاعدة البيانات. */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
const srcDir = path.join(root, 'src');
const html = fs.readFileSync(path.join(srcDir, 'index.html'), 'utf8');
const modulePath = path.join(srcDir, 'js', 'maktaby-case-forms.js');
const source = fs.readFileSync(modulePath, 'utf8');

const checks = [];
const check = (name, fn) => {
  try { if (!fn()) throw new Error('assertion failed'); checks.push({ name, ok: true }); }
  catch (e) { checks.push({ name, ok: false, error: e.message }); }
};

check('module file exists', () => fs.existsSync(modulePath));
check('version 13.0.0 in page meta', () => html.includes('<meta name="maktaby-version" content="13.0.0"/>'));
check('module sets MAKTABY_PRO_VERSION to 13.0.0', () => source.includes("var VERSION = '13.0.0'") && source.includes("window.MAKTABY_PRO_VERSION = VERSION"));
// The case forms bundle is no longer its own loadScript line: it sits in deferredChain, which
// runs only after the app is interactive (loginVisible() false). The invariant that matters is
// that the forms bundle can never be fetched before the renderer it extends.
check('case forms load after the renderer, through the post-login deferred chain', () => {
  const iRenderer = html.indexOf("loadScript('js/renderer.js')");
  const iFormsEntry = html.indexOf("['js/maktaby-case-forms.js'");
  const iDeferredRunsAfterLogin = html.indexOf('if(loginVisible()){setTimeout(start,1500);return;}runDeferred();');
  return iRenderer > -1 && iFormsEntry > iRenderer && iDeferredRunsAfterLogin > iFormsEntry;
});
check('buttons mount in the same case-detail actions area as the document bundle', () => source.includes("document.querySelector('#app .v109-detail-actions')"));
check('no database writes (no supabase table calls)', () => !/\.from\s*\(\s*['"]/.test(source) && !source.includes('sb.from'));
check('no popup windows used for printing', () => !source.includes('window.open('));

/* تشغيل الوحدة في بيئة معزولة لفحص النصوص المولّدة. */
const store = {};
const sandbox = {
  console,
  Date,
  JSON,
  Math,
  String,
  Number,
  Array,
  Object,
  RegExp,
  URL,
  Blob: function () {},
  setTimeout: () => 0,
  requestAnimationFrame: () => 0,
  alert: () => {},
  localStorage: {
    getItem: k => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); }
  },
  document: {
    readyState: 'complete',
    head: { insertAdjacentHTML: () => {} },
    body: { appendChild: () => {}, removeChild: () => {} },
    getElementById: () => null,
    querySelector: () => null,
    querySelectorAll: () => [],
    createElement: () => ({ style: {}, setAttribute: () => {}, appendChild: () => {}, remove: () => {} }),
    addEventListener: () => {}
  }
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
sandbox.db = { cases: [] };
sandbox.canManageOffice = () => true;
sandbox.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
vm.createContext(sandbox);
vm.runInContext(source, sandbox);
const API = sandbox.MK_CASE_FORMS_V13;

check('public test API is exposed', () => !!(API && API.reAnnounceLines && API.taharriLines && API.isFamilyCase));

const civilCase = {
  caseId: 'case-1',
  client: 'رضا فريد بسالى جرجس',
  clients: ['رضا فريد بسالى جرجس'],
  opponent: 'عزة فريد بسالى جرجس',
  opponents: ['عزة فريد بسالى جرجس', 'ناهد فريد بسالى جرجس'],
  number: '6531',
  caseType: 'مدني',
  court: 'شمال القاهرة',
  circuit: '5',
  date: '2026-12-14',
  history: [
    { date: '2026-10-12', decision: 'للتأجيل' },
    { date: '2026-11-30', decision: 'لإعادة الإعلان' }
  ]
};
const familyCase = {
  caseId: 'case-2',
  client: 'زينب على حسين الفيومى',
  clients: ['زينب على حسين الفيومى'],
  opponent: 'محمد زهدى محمد رفاعى',
  opponents: ['محمد زهدى محمد رفاعى'],
  number: '2885',
  caseType: 'أسرة',
  court: 'أسرة المطرية',
  circuit: '',
  subject: 'دعوى أجر مسكن وبدل فرش وغطا',
  date: '2026-07-05',
  history: [{ date: '2026-06-07', decision: 'التصريح بالتحرى' }]
};

check('family detection by case type', () => API.isFamilyCase(familyCase) === true);
check('family detection by court name', () => API.isFamilyCase({ caseType: 'مدني', court: 'محكمة شئون الأسرة بالمنصورة' }) === true);
check('civil and criminal cases are not family', () => API.isFamilyCase(civilCase) === false && API.isFamilyCase({ caseType: 'جنح', court: 'جنح مدينة نصر' }) === false);

check('re-announce emphasis follows the session decision', () =>
  API.hasReAnnounceDecision(civilCase) === true &&
  API.hasReAnnounceDecision({ ...civilCase, history: [], result: 'تأجيل للإطلاع وتقديم مستندات', adjournment: 'للإطلاع' }) === false &&
  API.hasReAnnounceDecision({ ...civilCase, history: [], result: '', adjournment: '', notes: 'قررت المحكمة إعادة الاعلان' }) === true);

check('dates are read day-first (dd/mm/yyyy) and printed the same way', () =>
  API.toISO('14/12/2026') === '2026-12-14' &&
  API.toISO('7/6/2026') === '2026-06-07' &&
  API.toISO('2026-12-14') === '2026-12-14' &&
  API.toISO('31/02/2026') === '' &&
  API.datePhrase('14/12/2026') === 'الاثنين الموافق 14/12/2026' &&
  API.datePhrase('2026-12-14') === 'الاثنين الموافق 14/12/2026');

const typedLines = API.reAnnounceLines(civilCase, { prevDate: '30/11/2026', newDate: '14/12/2026' }).map(x => x.s).join('\n');
check('typed dd/mm/yyyy dates print as dd/mm/yyyy, never swapped', () =>
  typedLines.includes('30/11/2026') && typedLines.includes('14/12/2026') &&
  !typedLines.includes('11/30/2026') && !typedLines.includes('12/14/2026'));

check('taharri keeps court, prosecution and police station separate', () => {
  const t = API.taharriLines(familyCase, { prosecution: 'المطرية', station: 'التجمع الأول' }).map(x => x.s).join('\n');
  return t.includes('نيابة المطرية لشئون الأسرة') &&
    t.includes('مأمور قسم التجمع الأول') &&
    t.includes('بناءً على تصريح المحكمة فى 2885 لسنة 2026 أسرة المطرية');
});

const reLines = API.reAnnounceLines(civilCase).map(x => x.s);
const reText = reLines.join('\n');
check('re-announce carries plaintiff and both opponents', () => reText.includes('رضا فريد بسالى جرجس') && reText.includes('عزة فريد بسالى جرجس') && reText.includes('ناهد فريد بسالى جرجس'));
check('re-announce numbers opponents in order', () => reText.includes('أولًا:') && reText.includes('ثانيًا:'));
check('re-announce uses the adjournment session and the new session', () => reText.includes('30/11/2026') && reText.includes('14/12/2026'));
check('re-announce prints the weekday of both sessions', () => reText.includes('الاثنين الموافق 30/11/2026') && reText.includes('الاثنين الموافق 14/12/2026'));
check('re-announce keeps the bailiff blanks empty (day, date, bailiff name, court officer)', () => reText.includes('إنه في يوم ............... الموافق ../../....') && reText.includes('أنا ............... محضر محكمة ...............'));
check('missing fields print as dotted brackets, never empty', () => {
  if (!reText.includes('المقيم في ...............')) return false;            // عنوان الطالب غير مسجل
  if (!reText.includes('المقيمون في ...............')) return false;          // عنوان الخصوم غير مسجل
  if (!reText.includes('موبايل ...............')) return false;
  if (!reText.includes('الكائن مقرها فى ...............')) return false;      // مقر المحكمة غير مسجل
  return true;
});
check('re-announce keeps the template paragraph order', () => {
  const order = ['إنه في يوم', 'بناءً على طلب السيد/', 'قد انتقلت وأعلنت', 'وأعلنتهم بالآتي', 'أقام الطالب الدعوى', 'وبذات الجلسة', 'فقررت هيئة المحكمة التأجيل', 'وحيث يهم الطالب', 'بناءً عليه', 'أنا المحضر سالف الذكر'];
  let at = -1;
  for (const needle of order) {
    const i = reText.indexOf(needle);
    if (i < 0 || i < at) return false;
    at = i;
  }
  return true;
});
check('re-announce corrects the template typos (التأجيل / لإعادة الإعلان)', () => reText.includes('التأجيل لجلسة') && reText.includes('لإعادة الإعلان') && !reText.includes('التاجيل'));

const tahLines = API.taharriLines(familyCase).map(x => x.s);
const tahText = tahLines.join('\n');
check('taharri carries prosecution, station, parties and case data', () => tahText.includes('النيابة العامة') && tahText.includes('لشئون الأسرة') && tahText.includes('مأمور قسم') && tahText.includes('2885') && tahText.includes('زينب على حسين الفيومى') && tahText.includes('محمد زهدى محمد رفاعى'));
check('taharri keeps the reference wording and the deadline line', () => tahText.includes('نرجو إفادتنا ببيان دخل المدعى') && tahText.includes('على أن نوافي بالمطلوب قبل جلسة') && tahText.includes('شهادة من واقع الجدول') && tahText.includes('صرحت المحكمة باستلام التحرى باليد'));
check('taharri dates: authorisation session and reply deadline', () => tahText.includes('7/6/2026') && tahText.includes('5/7/2026'));
check('taharri unknown prosecution/station/address stay dotted', () => tahText.includes('نيابة ............... لشئون الأسرة') && tahText.includes('مأمور قسم ...............') && tahText.includes('والمقيم في ...............'));

const reHtml = API.reAnnounceHtml(civilCase);
const tahHtml = API.taharriHtml(familyCase);
check('generated documents are RTL and right aligned', () => reHtml.includes('dir="rtl"') && reHtml.includes('text-align:right') && tahHtml.includes('dir="rtl"'));
check('generated documents are A4 print ready', () => reHtml.includes('@page{size:A4') && tahHtml.includes('@page{size:A4'));
check('generated documents carry no scripts', () => !reHtml.includes('<script') && !tahHtml.includes('<script'));
check('generated documents escape html in case data', () => {
  const nasty = { ...civilCase, client: '<img src=x onerror=alert(1)>', clients: ['<img src=x onerror=alert(1)>'] };
  const out = API.reAnnounceHtml(nasty);
  return out.includes('&lt;img') && !out.includes('<img src=x');
});

const failures = checks.filter(c => !c.ok);
console.log(JSON.stringify({ passed: checks.length - failures.length, total: checks.length, checks }, null, 2));
if (failures.length) process.exit(1);
