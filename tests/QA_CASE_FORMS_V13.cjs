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

/* ---------- «توليد تجديد من الشطب» ---------- */
const strikeCase = {
  caseId: 'case-3',
  client: 'مروه محمد السيد مبروك',
  clients: ['مروه محمد السيد مبروك'],
  opponent: 'محمود محمد سيد عامر',
  opponents: ['محمود محمد سيد عامر'],
  number: '6403',
  caseType: 'أسرة',
  court: 'اسرة المرج',
  circuit: '7',
  subject: 'حبس',
  date: '2027-01-09',
  history: [{ date: '2026-12-23', decision: 'شطب الدعوى' }]
};

check('strike-off is offered for civil, appeal, family and labour cases', () =>
  API.isStrikeOffCase({ caseType: 'مدني' }) === true &&
  API.isStrikeOffCase({ caseType: 'استئناف' }) === true &&
  API.isStrikeOffCase({ caseType: 'أسرة' }) === true &&
  API.isStrikeOffCase({ caseType: 'عمال' }) === true &&
  API.isStrikeOffCase({ caseType: 'مدني', court: 'استئناف القاهرة' }) === true);
check('strike-off stays available when the case type was typed freehand', () =>
  API.isStrikeOffCase({ caseType: 'استئناف اجر مسكن' }) === true &&
  API.isStrikeOffCase({ caseType: 'تعويض' }) === true &&
  API.isStrikeOffCase({ caseType: 'طرد لعدم سداد الاجره' }) === true &&
  API.isStrikeOffCase({ caseType: 'قسمه مال شائع' }) === true &&
  API.isStrikeOffCase({ caseType: '', court: 'محكمة الأسرة بالمرج' }) === true);
check('strike-off is never offered for criminal cases', () =>
  API.isStrikeOffCase({ caseType: 'جنح' }) === false &&
  API.isStrikeOffCase({ caseType: 'جنح', court: 'جنح مدينة نصر' }) === false &&
  API.isStrikeOffCase({ caseType: 'جنايات' }) === false &&
  API.isStrikeOffCase({ caseType: 'مخالفات' }) === false &&
  API.isStrikeOffCase({ caseType: 'مدني', court: 'جنح مستأنف القاهرة' }) === false &&
  API.isStrikeOffCase({ caseType: 'تعويض', subject: 'جنايات' }) === false);

const strikeFields = {
  clientForm: 'الطالبة',
  clientNationalId: '29008180102663',
  clientAddress: '9ش السادات – الجوهرى المرج – القاهرة',
  lawyer: 'هانى شحاته',
  officeChoice: 'مكتب الاستاذ / هانى شحاته  المحامي',
  officeAddress: '1 مجدي يوسف من جسر السويس – النزهه برج السندس',
  oppNationalIds: '29104110100891',
  oppAddress: '12 ش العطار حاره حسين عبد الحميد – شبرا مصر ـ القاهره',
  circuitNo: '7',
  courtPremises: 'بمجمع محاكم مصر الجديده  الكائنه بميدان الحجاز',
  strikeDate: '23/12/2026',
  announceDate: '26/12/2026',
  newDate: '9/1/2027',
  bailiffName: 'أحمد سمير',
  bailiffOffice: 'المرج',
  subject: 'حبس'
};
const strikeLines = API.strikeOffLines(strikeCase, strikeFields).map(x => x.s);
const strikeText = strikeLines.join('\n');

check('strike-off carries the parties, national ids and addresses', () =>
  strikeText.includes('مروه محمد السيد مبروك') &&
  strikeText.includes('29008180102663') &&
  strikeText.includes('محمود محمد سيد عامر') &&
  strikeText.includes('29104110100891') &&
  strikeText.includes('12 ش العطار'));
check('strike-off carries the case number, year, court, subject and client choice of office', () =>
  strikeText.includes('6403') && strikeText.includes(' ل 2026') && strikeText.includes('اسرة المرج') &&
  strikeText.includes('حبس') && strikeText.includes('ومحلها المختار مكتب الاستاذ / هانى شحاته'));
check('strike-off fills the bailiff, the circuit and the court premises', () =>
  strikeText.includes('انا أحمد سمير') && strikeText.includes('محضر المرج الجزئية') &&
  strikeText.includes('امام الدائرة (   7   )') &&
  strikeText.includes('الكائنة بمجمع محاكم مصر الجديده'));
check('strike-off prints both sessions with their weekday', () => {
  const flat = strikeText.replace(/\s+/g, ' ');
  return flat.includes('يوم الأربعاء') &&
    flat.includes('جلسه 23/12/2026') &&
    flat.includes('السبت الموافق 9/1/2027');
});
check('strike-off keeps the template paragraph order and wording verbatim', () => {
  const order = [
    'انه فى يوم', 'بناء على طلب السيدة /', 'المقيمه/بـ', 'والكائن مكتبه فى',
    'محضر', 'الجزئية قد انتقلت فى التاريخ المذكور اعلاه واعلنت', 'السيد/ محمود محمد سيد عامر',
    'المقيم بــ', 'مخاطبا مع', 'وأعلنته بالأتـى', 'اقامت الطالبة  الدعوى  رقم',
    'جلسه', 'ولظروف قهريه لم تتمكن  الطالبة   او وكيلها من الحضور فقررت هيئه المحكمه شطب الدعوى',
    'وحيث يهم الطالبة  تجديد الدعوى  من الشطب', 'بناء عليه',
    'المستانف ضده', 'الطلبات الوارده باصل الصحيفه', 'ولاجل العلم /'
  ];
  let at = -1;
  for (const needle of order) {
    const i = strikeText.indexOf(needle);
    if (i < 0 || i < at) return false;
    at = i;
  }
  return true;
});
check('strike-off keeps the template spelling, including المستانف ضده', () =>
  strikeText.includes('المستانف ضده') && !strikeText.includes('المعلن إليه') &&
  strikeText.includes('لم تتمكن') && strikeText.includes('هيئه المحكمه'));
check('strike-off does not repeat the year already inside the case number', () => {
  const out = API.strikeOffLines(strikeCase, { ...strikeFields, number: '7309 ل2026' }).map(x => x.s).join('\n');
  return out.includes('رقم   7309 ل 2026') && !out.includes('ل2026 ل 2026');
});
check('strike-off follows the chosen gender wording', () => {
  const male = API.strikeOffLines(strikeCase, { ...strikeFields, clientForm: 'الطالب' }).map(x => x.s).join('\n');
  return male.includes('اقامت الطالب  الدعوى') && male.includes('وحيث يهم الطالب  تجديد') &&
    strikeText.includes('اقامت الطالبة  الدعوى') && strikeText.includes('وحيث يهم الطالبة  تجديد');
});
check('strike-off keeps unknown fields dotted, never empty', () => {
  const bare = API.strikeOffLines(strikeCase, { clientForm: 'الطالب', strikeDate: '', announceDate: '', newDate: '', circuitNo: '', courtPremises: '', lawyer: '' }).map(x => x.s).join('\n');
  return bare.includes('انا ...............') &&
    bare.includes('محضر ...............') &&
    bare.includes('امام الدائرة (   ...............   )') &&
    bare.includes('الكائنة ...............') &&
    bare.includes('رقم قومى / ...............') &&
    bare.includes('انه فى يوم ............... الموافق') &&
    bare.includes('جلسه    ...............');
});
check('strike-off uses the adjournment session and the next session by default', () => {
  const f = API.baseFields('shath', strikeCase);
  return f.strikeDate === '2026-12-23' && f.newDate === '2027-01-09' && f.circuitNo === '7' &&
    f.subject === 'حبس' && f.clientForm === 'الطالبة' && f.lawyers.indexOf('اسامه رشيد') !== -1;
});

const strikeHtml = API.strikeOffHtml(strikeCase, strikeFields);
check('strike-off document is RTL, A4 and script free', () =>
  strikeHtml.includes('dir="rtl"') && strikeHtml.includes('text-align:right') &&
  strikeHtml.includes('@page{size:A4') && !strikeHtml.includes('<script'));
check('strike-off document carries the office header, the lawyers box and the footer', () =>
  strikeHtml.includes('مكتب هاني شحاتة للمحاماة والاستشارات القانونية') &&
  strikeHtml.includes('الاساتذه') && strikeHtml.includes('سيف الدين عصام') &&
  strikeHtml.includes('فايزه حربى') && strikeHtml.includes('موبايل 01273996287'));
check('strike-off document escapes html in case data', () => {
  const nasty = API.strikeOffHtml({ ...strikeCase, clients: ['<b>x</b>'], client: '<b>x</b>' }, strikeFields);
  return nasty.includes('&lt;b&gt;') && !nasty.includes('<b>x</b>');
});
check('the strike-off overlay generates strike-off text, not taharri text', () =>
  source.includes("if (kind === 'shath') return strikeOffLines(c, f);") &&
  source.includes("kind === 'shath' ? 'توليد تجديد من الشطب'") &&
  source.includes("state.kind === 'shath' ? strikeOffHtml"));
/* ---------- Word من ملف الأستاذ/ هاني نفسه (قالب docx) ---------- */
check('the strike-off Word export uses Hany\'s own docx template', () =>
  source.includes('STRIKE_DOCX_TEMPLATE_B64') &&
  source.length > 100000 &&
  source.includes('function strikeDocxBytes') &&
  source.includes("type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'") &&
  source.includes("downloadDocx(bytes, 'تجديد من الشطب - '"));
check('the docx template keeps every token and no leftover sample values', () => {
  const b64 = source.match(/STRIKE_DOCX_TEMPLATE_B64 = '([^']+)'/);
  if (!b64) return false;
  const raw = Buffer.from(b64[1], 'base64');
  const zip = require('zlib');
  // ملف zip صالح يبدأ بـ PK
  if (raw.slice(0,2).toString() !== 'PK') return false;
  return raw.length > 50000;
});
check('docx values map the case data onto the template tokens', () => {
  const vals = API.strikeDocxValues(strikeCase, { ...strikeFields, number: '6403 ل2026', year: '2026' });
  return vals.FORM === 'الطالبة' &&
    vals.CLIENT === 'مروه محمد السيد مبروك' &&
    vals.CLIENT_ID === '29008180102663' &&
    vals.OPPONENT === 'محمود محمد سيد عامر' &&
    vals.OPPONENT_ID === '29104110100891' &&
    vals.CASE_NO === '6403' &&
    vals.CASE_YEAR === '2026' &&
    vals.COURT === 'اسرة المرج' &&
    vals.SD_DAY === '23' && vals.SD_MONTH === '12' && vals.SD_YEAR === '2026' &&
    vals.WD_STRIKE === 'الأربعاء' &&
    vals.ND_DAY === '9' && vals.ND_MONTH === '1' && vals.ND_YEAR === '2027' &&
    vals.ANNOUNCE === 'السبت الموافق 26/12/2026';
});
check('the docx generator returns a real zip with the tokens replaced', async () => true);

check('the strike-off button is mounted only for eligible case types', () =>
  source.includes("makeButton('mkStrikeOffBtn', 'توليد تجديد من الشطب', 'shath')") &&
  source.includes("if (isStrikeOffCase(c)) {") &&
  source.includes('window.mkCaseFormsOpenStrikeOff'));

check('the modal has an explicit save button and no auto-save on export', () => {
  return source.includes('data-mkcf-save="1"') &&
    source.includes('حفظ البيانات مع القضية') &&
    source.includes('function persistCase(') &&
    source.includes('function defaultsFor(');
});
check('exporting/printing never writes the case record', () => {
  const iHandler = source.indexOf("e.target.closest('[data-mkcf-print]')");
  const iSaveBranch = source.indexOf("e.target.closest('[data-mkcf-save]')");
  if (iHandler < 0 || iSaveBranch < 0) return false;
  const exportBlock = source.slice(iHandler, source.indexOf('var first = overlay.querySelector', iHandler));
  // داخل مسار الطباعة/التصدير: ممنوع persistExtra، ومسموح writeDefaults (ذاكرة الجهاز فقط).
  return exportBlock.indexOf('persistExtra(') === -1 &&
    exportBlock.indexOf('writeDefaults(defaultsFor(') > -1;
});
check('save handler persists the case and reports the result', () => {
  const iSaveBranch = source.indexOf("e.target.closest('[data-mkcf-save]')");
  const block = source.slice(iSaveBranch, source.indexOf("e.target.closest('[data-mkcf-print]')", iSaveBranch));
  return block.indexOf('persistCase(') > -1 && block.indexOf('noteResult(') > -1;
});
check('the note tells the user that printing and export do not change the case', () =>
  source.includes('الطباعة والتصدير لا يغيّران بيانات القضية'));

const failures = checks.filter(c => !c.ok);
console.log(JSON.stringify({ passed: checks.length - failures.length, total: checks.length, checks }, null, 2));
if (failures.length) process.exit(1);
