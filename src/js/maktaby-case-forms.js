/* MAKTABY PRO 13 — نماذج مستخرجة من الجلسة داخل شاشة القضايا:
   ١) «توليد إعادة إعلان»: إعلان بصحيفة دعوى لإعادة الإعلان (كل القضايا).
   ٢) «توليد تحرى»: طلب تحرى عن دخل المدعى عليه من نيابة شئون الأسرة (دعاوى الأسرة فقط).
   ٣) «توليد تجديد من الشطب»: إعلان بتجديد الدعوى من الشطب (مدني/استئناف/أسرة/عمال، وليس الجنح).

   يقرأ بيانات القضية والجلسة الموجودة أصلًا في البرنامج، والحقول غير المسجلة تظهر
   في المستند كأقواس منقّطة وليست فراغًا. خانات المحضر (اليوم/التاريخ/اسم المحضر/جهة
   المحكمة) تبقى منقّطة دائمًا لأن المحضر هو من يملأها. النص المولّد قابل للتعديل قبل
   الطباعة، والمستند بتنسيق عربي RTL ومحاذاة يمين ويدعم الطباعة وتصدير Word.

   لا جداول جديدة ولا تغيير في قاعدة البيانات: الحقول الإضافية التي يكتبها المستخدم
   تُحفظ مع القضية نفسها (كما في «حافظة المستندات»)، والترويسة الثابتة تُحفظ على الجهاز.
   الصلاحية كسابقتها: المدير ومديرة المكتب فقط. */
(function () {
  'use strict';
  if (window.__mkCaseFormsV13) return;
  window.__mkCaseFormsV13 = true;

  var VERSION = '13.0.0';
  var LS_KEY = 'mkCaseFormsDefaultsV13';
  var OVERLAY_ID = 'mkCaseFormsOverlay';
  var CSS_ID = 'mkCaseFormsCss';
  var PRINT_FRAME_ID = 'mkCaseFormsPrintFrame';
  var DOTS = '...............';
  var DOT_LINE = '................................';
  var ORD = ['أولًا', 'ثانيًا', 'ثالثًا', 'رابعًا', 'خامسًا', 'سادسًا', 'سابعًا', 'ثامنًا', 'تاسعًا', 'عاشرًا'];
  var OFFICE_CHOICE_DEFAULT = 'مكتب الأستاذ/ هاني شحاته المحامي، الكائن بجسر السويس – 1 مجدي يوسف – النزهة – القاهرة';
  // أسماء السادة المحامين كما هي في نموذج الأستاذ/ هاني (بوكس أعلى يسار النموذج).
  var STRIKE_LAWYERS_DEFAULT = 'الاساتذه\nاسامه رشيد\n**\nسيف الدين عصام\nانطونيوس امجد\nفايزه حربى';
  var STRIKE_OFFICE_CHOICE_DEFAULT = 'مكتب الاستاذ / هانى شحاته  المحامي';
  var STRIKE_OFFICE_ADDRESS_DEFAULT = '1 مجدي يوسف من جسر السويس – النزهه برج السندس';
  var STRIKE_FOOTER_DEFAULT = '1 ش مجدى يوسف – من جسر السويس برج السندس  --- موبايل 01273996287';
  var FAMILY_MARKERS = ['اسره', 'أسرة', 'الاسرة', 'الأسرة', 'شئون الاسرة', 'شئون الأسرة'];

  /* ---------- أدوات ---------- */

  function canUse() {
    try { return typeof canManageOffice === 'function' && canManageOffice(); } catch (e) { return false; }
  }
  function escA(v) {
    if (typeof esc === 'function') return esc(String(v == null ? '' : v));
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }
  function caseAt(i) {
    try { return db.cases[i] || null; } catch (e) { return null; }
  }
  function str(v) { return String(v == null ? '' : v).trim(); }
  // الحقل الفارغ يظهر في المستند كأقواس منقّطة، لا كفراغ.
  function v(val) { var s = str(val); return s || DOTS; }
  function norm(s) {
    return str(s).normalize('NFKC')
      .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
      .replace(/[\s\-ـ]+/g, ' ').trim().toLowerCase();
  }
  function listLines(raw) {
    if (Array.isArray(raw)) return raw.map(str).filter(Boolean);
    return str(raw).split(/\r?\n|،|,/).map(str).filter(Boolean);
  }
  // صيغة التاريخ في هذه النماذج يوم/شهر/سنة (مصر)، لا تعتمد على لغة المتصفح.
  function toISO(val) {
    var s = str(val).replace(/\s+/g, '');
    if (!s) return '';
    var m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    var y, mo, d;
    if (m) { y = Number(m[1]); mo = Number(m[2]); d = Number(m[3]); }
    else {
      m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/);
      if (!m) return '';
      d = Number(m[1]); mo = Number(m[2]); y = Number(m[3]);
    }
    if (!(y >= 1900 && y <= 2200) || !(mo >= 1 && mo <= 12) || !(d >= 1 && d <= 31)) return '';
    var dt = new Date(y, mo - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return '';
    return y + '-' + (mo < 10 ? '0' : '') + mo + '-' + (d < 10 ? '0' : '') + d;
  }
  function dmy(val) {
    var s = str(val);
    var m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return Number(m[3]) + '/' + Number(m[2]) + '/' + m[1];
    return s;
  }
  function weekdayAr(val) {
    var s = str(val);
    var m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return '';
    try {
      var d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
      return ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'][d.getDay()] || '';
    } catch (e) { return ''; }
  }
  // «جلسة الاثنين الموافق 14/12/2026»، ولو التاريخ غير مسجل تبقى منقّطة.
  function datePhrase(val) {
    var s = str(val);
    if (!s) return DOT_LINE;
    var iso = toISO(s);
    if (!iso) return s;                       // نص غير مفهوم: يُطبع كما كتبه المستخدم
    var wd = weekdayAr(iso);
    return (wd ? wd + ' الموافق ' : '') + dmy(iso);
  }
  function yearFrom(c) {
    var n = str(c && c.number).match(/(19|20)\d{2}/);
    if (n) return n[0];
    var d = str(c && c.date).match(/^(\d{4})/);
    if (d) return d[1];
    return '';
  }
  function numberOnly(c) {
    return str(c && c.number).replace(/ل\s*سنة\s*\d{4}/, '').replace(/\s+/g, ' ').trim();
  }
  function partyNames(c, key) {
    var arr = Array.isArray(c && c[key]) ? c[key] : [];
    var one = key === 'clients' ? (c && c.client) : (c && c.opponent);
    var out = arr.map(str).filter(Boolean);
    if (!out.length && str(one)) out = [str(one)];
    return out;
  }
  function clientsText(c) { return partyNames(c, 'clients').join('، '); }
  function opponentsText(c) { return partyNames(c, 'opponents').join('، '); }
  function lawyerName(c) {
    var l = '';
    try { l = str(c && (c.lawyerName || c.responsibleLawyer || c.assignedLawyer)); } catch (e) {}
    return l || 'هاني شحاته';
  }
  // آخر جلسة مسجلة في سجل القضية = الجلسة التي صدر فيها القرار.
  function previousSession(c) {
    if (!c) return '';
    var h = Array.isArray(c.history) ? c.history : [];
    for (var i = h.length - 1; i >= 0; i--) {
      var d = str(h[i] && h[i].date);
      if (d) return d;
    }
    return str(c.previousSession);
  }

  /* ---------- تمييز دعاوى الأسرة ---------- */

  // دعوى الأسرة = نوع القضية «أسرة»، أو محكمة/دائرة/موضوع يخص شئون الأسرة.
  function isFamilyCase(c) {
    if (!c) return false;
    var probes = [c.caseType, c.court, c.circuit, c.subject];
    for (var i = 0; i < probes.length; i++) {
      var n = norm(probes[i]);
      if (!n) continue;
      for (var k = 0; k < FAMILY_MARKERS.length; k++) {
        if (n.indexOf(norm(FAMILY_MARKERS[k])) !== -1) return true;
      }
    }
    return false;
  }

  // قرار إعادة الإعلان: في منطوق الجلسة أو سبب التأجيل أو أي جلسة في السجل.
  function hasReAnnounceDecision(c) {
    if (!c) return false;
    var probes = [c.result, c.adjournment, c.notes];
    var h = Array.isArray(c.history) ? c.history : [];
    for (var i = 0; i < h.length; i++) {
      if (!h[i]) continue;
      probes.push(h[i].decision, h[i].reason, h[i].subject);
    }
    for (var k = 0; k < probes.length; k++) {
      var n = norm(probes[k]);
      if (!n) continue;
      if (n.indexOf('اعاده الاعلان') !== -1 || n.indexOf('اعاده اعلان') !== -1) return true;
    }
    return false;
  }

  /* ---------- الترويسة المحفوظة على الجهاز ---------- */

  function readDefaults() {
    var d = {};
    try { d = JSON.parse(localStorage.getItem(LS_KEY) || '{}') || {}; } catch (e) { d = {}; }
    return {
      officeChoice: str(d.officeChoice) || OFFICE_CHOICE_DEFAULT,
      lawyers: str(d.lawyers),
      prosecution: str(d.prosecution),
      station: str(d.station),
      bailiffName: str(d.bailiffName),
      bailiffOffice: str(d.bailiffOffice),
      officeAddress: str(d.officeAddress),
      footerAddress: str(d.footerAddress)
    };
  }
  function writeDefaults(patch) {
    try {
      var d = readDefaults();
      Object.keys(patch || {}).forEach(function (k) { if (patch[k] != null) d[k] = str(patch[k]); });
      localStorage.setItem(LS_KEY, JSON.stringify(d));
    } catch (e) {}
  }

  /* ---------- حقول محفوظة مع القضية ---------- */

  function caseExtra(c) {
    var x = (c && c.mkForms && typeof c.mkForms === 'object') ? c.mkForms : {};
    return {
      clientAddress: str(x.clientAddress),
      oppAddress: str(x.oppAddress),
      mobiles: str(x.mobiles),
      courtPremises: str(x.courtPremises),
      circuitNo: str(x.circuitNo),
      clientNationalId: str(x.clientNationalId),
      oppNationalIds: str(x.oppNationalIds)
    };
  }
  function persistExtra(index, patch) {
    var c = caseAt(index);
    if (!c || !patch) return;
    var cur = caseExtra(c);
    var next = {};
    var changed = false;
    Object.keys(cur).forEach(function (k) {
      next[k] = cur[k];
      if (patch[k] != null && str(patch[k]) !== cur[k]) { next[k] = str(patch[k]); changed = true; }
    });
    if (!changed) return;
    c.mkForms = next;
    try { if (typeof save === 'function') { var r = save(); if (r && r.catch) r.catch(function () {}); } } catch (e) {}
  }

  /* ---------- نص «إعادة إعلان» ---------- */

  function reAnnounceLines(c, f) {
    var out = [];
    var ops = listLines(f.opponents);
    if (!ops.length) ops = [''];
    var number = v(f.number), year = v(f.year);
    var circuit = str(f.circuit) ? ' د/' + str(f.circuit) : '';
    var caseType = str(f.caseType), court = str(f.court);
    out.push({ r: 't', s: 'إنه في يوم ' + DOTS + ' الموافق ../../....' });
    out.push({ r: 't', s: 'بناءً على طلب السيد/ ' + v(f.client) + '، المقيم في ' + v(f.clientAddress) + '، ومحله المختار ' + v(f.officeChoice) + '.' });
    out.push({ r: 't', s: 'أنا ' + DOTS + ' محضر محكمة ' + DOTS + ' قد انتقلت وأعلنت:' });
    ops.forEach(function (o, i) {
      out.push({ r: 't', s: (ORD[i] || (i + 1) + 'ً') + ': السيد/ ' + v(o) });
    });
    out.push({ r: 't', s: 'المقيمون في ' + v(f.oppAddress) });
    out.push({ r: 't', s: 'موبايل ' + v(f.mobiles) });
    out.push({ r: 't', s: 'مخاطبًا مع/ ' + DOT_LINE });
    out.push({ r: 'c', s: 'وأعلنتهم بالآتي:' });
    out.push({
      r: 't',
      s: 'أقام الطالب الدعوى رقم ' + number + ' لسنة ' + year + circuit + ' ' + (caseType || DOTS) + ' ' + (court || DOTS) +
        ' وتحدد لنظرها جلسة ' + datePhrase(f.prevDate)
    });
    out.push({ r: 't', s: 'وبذات الجلسة حضر وكيل المدعي وقدم صحيفة معلنة ومنفذة قانونًا ولم يحضر المدعى عليهم أو من ينوب عنهم' });
    out.push({ r: 't', s: 'فقررت هيئة المحكمة التأجيل لجلسة ' + (str(f.newDate) ? dmy(f.newDate) : DOTS) + ' لإعادة الإعلان' });
    out.push({ r: 't', s: 'وحيث يهم الطالب تنفيذ قرار المحكمة' });
    out.push({ r: 'c', s: 'بناءً عليه' });
    out.push({
      r: 't',
      s: 'أنا المحضر سالف الذكر قد انتقلت في التاريخ المذكور أعلاه إلى محل إقامة المعلن إليهم، وسلمت كلًّا منهم صورة من هذه الصحيفة، وكلفتهم بالحضور أمام محكمة ' +
        (court || DOTS) + ' الكائن مقرها فى ' + v(f.courtPremises) + ' – الدائرة ( ' + v(f.circuit) + ' ) ' + (caseType || DOTS) +
        '، وذلك بجلستها التي ستنعقد علنًا يوم ' + datePhrase(f.newDate) + ' من الساعة الثامنة صباحًا وما بعدها، لسماع الحكم بالطلبات الواردة بأصل الصحيفة'
    });
    return out;
  }

  /* ---------- نص «تحرى» ---------- */

  function taharriLines(c, f) {
    var out = [];
    out.push({ r: 'rb', s: 'النيابة العامة' });
    out.push({ r: 'rb', s: 'نيابة ' + v(f.prosecution) + ' لشئون الأسرة' });
    out.push({ r: 'rb', s: 'للولاية على النفس' });
    out.push({ r: 'cb', s: 'تحرى عن دخل السيد / ' + v(f.opponents) });
    out.push({ r: 'cb', s: '( ' + v(f.subject) + ' )' });
    out.push({ r: 'rb', s: 'السيد / مأمور قسم ' + v(f.station) });
    out.push({ r: 'cb', s: 'تحية التقدير والاحترام' });
    out.push({ r: 'rb', s: 'بناءً على تصريح المحكمة فى ' + v(f.number) + ' لسنة ' + v(f.year) + ' ' + v(f.court) });
    out.push({ r: 'rb', s: 'جلسة ' + datePhrase(f.prevDate) });
    out.push({ r: 'rb', s: 'والمرفوعة من المدعية: ' + v(f.client) });
    out.push({ r: 'cb', s: 'ضد' });
    out.push({ r: 'rb', s: 'المدعى عليه: ' + v(f.opponents) });
    out.push({ r: 'rb', s: 'والمقيم في ' + v(f.oppAddress) });
    out.push({ r: 't', s: 'نرجو إفادتنا ببيان دخل المدعى والذي يتقاضاه شهريًا وذلك لزوم الدعوى عاليه مع ذكر رقم الدعوى والجلسة بالتحريات' });
    out.push({ r: 't', s: 'على أن نوافي بالمطلوب قبل جلسة ' + datePhrase(f.newDate) });
    out.push({ r: 't', s: 'ومرفق طيه (شهادة من واقع الجدول / محضر الجلسة) ثابت به قرار التحرى' });
    out.push({ r: 'cb', s: 'وصرحت المحكمة باستلام التحرى باليد' });
    out.push({ r: 'cb', s: 'وتفضلوا بقبول وافر الاحترام' });
    out.push({ r: 'sig', s: 'سكرتير الجلسة            رئيس القلم            رئيس النيابة' });
    return out;
  }

  /* ---------- تمييز الدعاوى التي يصح فيها التجديد من الشطب ---------- */

  // التجديد من الشطب لكل الدعاوى ما عدا الجنح (جنح / جنايات / مخالفات)،
  // لأن أنواع الدعاوى في المكتب تُكتب أحيانًا نصًّا حرًّا (تعويض، طرد، قسمة مال شائع…)
  // وقائمة بيضاء بالأنواع الأربعة كانت ستخفي الزرار عن نصف الدعاوى المدنية.
  var CRIMINAL_MARKERS = ['جنح', 'جناي', 'جنحة', 'مخالفات'];
  function isStrikeOffCase(c) {
    if (!c) return false;
    var probes = [c.caseType, c.court, c.subject, c.circuit];
    var hay = '';
    for (var i = 0; i < probes.length; i++) hay += ' | ' + norm(probes[i]);
    for (var k = 0; k < CRIMINAL_MARKERS.length; k++) {
      if (hay.indexOf(norm(CRIMINAL_MARKERS[k])) !== -1) return false;
    }
    return true;
  }

  // صيغة الموكل: «الطالب» أو «الطالبة» — يختارها المستخدم وقت التوليد.
  function formOf(f) { return str(f && f.clientForm) === 'الطالبة' ? 'الطالبة' : 'الطالب'; }
  function isFem(f) { return formOf(f) === 'الطالبة'; }

  /* ---------- نص «تجديد من الشطب» ---------- */

  function strikeOffLines(c, f) {
    var out = [];
    var form = formOf(f);
    var fem = isFem(f);
    var ops = listLines(f.opponents);
    if (!ops.length) ops = [''];
    var ids = listLines(f.oppNationalIds);
    var announce = str(f.announceDate);
    var wdStrike = str(f.strikeDate) ? (weekdayAr(toISO(f.strikeDate)) || DOTS) : DOTS;
    var wdNew = str(f.newDate) ? (weekdayAr(toISO(f.newDate)) || DOTS) : DOTS;
    out.push({ r: 't', s: 'انه فى يوم ' + (announce ? datePhrase(announce) : DOTS + ' الموافق        /     /') });
    out.push({ r: 't', s: 'بناء على طلب السيدة / ' + v(f.client) + ' - رقم قومى / ' + v(f.clientNationalId) });
    out.push({ r: 't', s: 'المقيمه/بـ  ' + v(f.clientAddress) + '   ومحلها المختار مكتب الاستاذ / ' + v(f.lawyer) + '  المحامي' });
    out.push({ r: 't', s: 'والكائن مكتبه فى ' + v(f.officeAddress) });
    out.push({ r: 't', s: 'انا ' + v(f.bailiffName) + '      محضر ' + v(f.bailiffOffice) + ' الجزئية قد انتقلت فى التاريخ المذكور اعلاه واعلنت :' });
    ops.forEach(function (o, i) {
      var id = ids[i] || (ids.length === 1 ? ids[0] : '');
      out.push({ r: 't', s: 'السيد/ ' + v(o) + '    رقم قومى / ' + v(id) });
    });
    out.push({ r: 't', s: 'المقيم بــ ' + v(f.oppAddress) });
    out.push({ r: 't', s: '  مخاطبا مع       ' + DOT_LINE });
    out.push({ r: 'c', s: 'وأعلنته بالأتـى' });
    out.push({ r: 't', s: 'اقامت ' + form + '  الدعوى  رقم   ' + v(str(f.number).replace(/\s*ل\s*\d{4}\s*$/, '')) + ' ل ' + v(f.year) + ' · ' + (str(f.court) || DOTS) + (str(f.subject) ? ' ' + str(f.subject) : '') + '   وتحدد لنظرها  يوم ' + wdStrike });
    out.push({ r: 't', s: 'جلسه    ' + (str(f.strikeDate) ? dmy(f.strikeDate) : DOTS) });
    out.push({ r: 't', s: 'ولظروف قهريه لم تتمكن  ' + form + '   او وكيلها من الحضور فقررت هيئه المحكمه شطب الدعوى' });
    out.push({ r: 't', s: 'وحيث يهم ' + form + '  تجديد الدعوى  من الشطب' });
    out.push({ r: 'c', s: 'بناء عليه' });
    out.push({
      r: 't',
      s: ' انا المحضر   سالف الذكر قد انتقلت فى التاريخ المذكور اعلاه الى حيث محل اقامة المستانف ضده  وسلمته صورة من اصل هذا الاعلان  وكلفته بالحضور امام محكمة ' +
        (str(f.court) || DOTS) + ' امام الدائرة (   ' + v(f.circuitNo) + '   ) الكائنة ' + v(f.courtPremises) +
        '  وذلك بجلستها العلنية التى ستنعقد فى تمام الساعة التاسعة وما بعدها من صباح يوم ' + wdNew +
        '  الموافق ' + (str(f.newDate) ? dmy(f.newDate) : '...../..../') + '      وذلك لسماعها الحكم  بالطلبات الوارده باصل الصحيفه'
    });
    out.push({ r: 't', s: 'ولاجل العلم /' });
    return out;
  }

  /* ---------- تنسيق الطباعة ---------- */

  var DOC_CSS = '@page{size:A4;margin:15mm 14mm}' +
    'body{font-family:Tahoma,"Segoe UI",Arial,sans-serif;direction:rtl;color:#111;margin:0;font-size:13pt;line-height:1.95;text-align:right}' +
    '.top{display:flex;align-items:center;gap:10px;border-bottom:1.6px solid #c49a45;padding-bottom:6px;margin-bottom:10px}' +
    '.top img{height:17mm;width:auto}' +
    '.top .tt{flex:1;text-align:center}' +
    '.top .tt b{display:block;font-size:13pt}' +
    '.top .tt small{font-size:9.5pt;color:#555}' +
    '.hd{width:100%;border-collapse:collapse;margin:0 0 8mm;table-layout:fixed}' +
    '.hd td{border:1px solid #000;padding:2.5mm 3mm;vertical-align:top;font-size:11.5pt;line-height:1.8}' +
    '.hd td.topic{width:62%;font-weight:700}' +
    '.hd td.lawyers{width:38%;font-size:11pt}' +
    '.hd .lbl{font-weight:800;text-decoration:underline}' +
    'p{margin:0 0 2.5mm}' +
    'p.c{text-align:center;font-weight:800}' +
    'p.rb{font-weight:800}' +
    'p.cb{text-align:center;font-weight:800}' +
    'p.sig{display:flex;justify-content:space-between;gap:6mm;font-weight:800;margin-top:14mm;text-align:center}' +
    'p.sig span{flex:1}' +
    '.foot{text-align:center;margin-top:10mm;font-size:11.5pt}' +
    '.foot b{display:block;font-size:12.5pt}' +
    '.pagebreak{page-break-after:always;break-after:page}';

  function headHtml(logo, title) {
    return '<div class="top">' +
      (logo ? '<img src="' + escA(logo) + '" alt="">' : '') +
      '<div class="tt"><b>مكتب هاني شحاتة للمحاماة والاستشارات القانونية</b><small>' + escA(title) + '</small></div>' +
      '</div>';
  }

  function wrapDoc(title, inner) {
    return '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>' + escA(title) + '</title>' +
      '<style>' + DOC_CSS + '</style></head><body>' + inner + '</body></html>';
  }

  function paragraphsHtml(lines, roles) {
    return lines.map(function (line, i) {
      var role = (roles && roles[i]) || 't';
      if (role === 'sig') {
        var cells = String(line).split(/\s{2,}/).filter(function (x) { return str(x); });
        return '<p class="sig">' + cells.map(function (x) { return '<span>' + escA(x) + '</span>'; }).join('') + '</p>';
      }
      return '<p class="' + escA(role) + '">' + escA(line) + '</p>';
    }).join('');
  }

  function reAnnounceHtml(c, f, opts) {
    var logo = (opts && opts.logo) || '';
    var lawyers = listLines(f.lawyers);
    var lawyersCell = lawyers.length ? lawyers.map(escA).join('<br>') : escA(DOTS);
    var topic = '<span class="lbl">الموضوع</span><br>إعادة إعلان<br>فى الدعوى رقم ' + escA(v(f.number)) + ' لسنة ' + escA(v(f.year)) +
      ' ' + escA(str(f.caseType) || DOTS) + ' ' + escA(str(f.court) || DOTS) +
      '<br>كطلب الطالب<br>وتحت مسئوليته<br>وكيل الطالب<br>المحامي';
    var generated = reAnnounceLines(c, f);
    var roles = generated.map(function (x) { return x.r; });
    var lines = (opts && opts.lines && opts.lines.length) ? opts.lines : generated.map(function (x) { return x.s; });
    var inner = headHtml(logo, 'إعلان بصحيفة دعوى — إعادة إعلان') +
      '<table class="hd"><tr><td class="topic">' + topic + '</td><td class="lawyers"><span class="lbl">الأساتذة</span><br>' + lawyersCell + '</td></tr></table>' +
      paragraphsHtml(lines, roles) +
      '<div class="foot">وكيل الطالب — المحامي<b>' + escA(str(f.lawyer) || 'هاني شحاته') + '</b></div>';
    return wrapDoc('إعادة إعلان — ' + (str(f.number) || 'بدون رقم دعوى'), inner);
  }

  function taharriHtml(c, f, opts) {
    var logo = (opts && opts.logo) || '';
    var generated = taharriLines(c, f);
    var roles = generated.map(function (x) { return x.r; });
    var lines = (opts && opts.lines && opts.lines.length) ? opts.lines : generated.map(function (x) { return x.s; });
    var inner = paragraphsHtml(lines, roles);
    return wrapDoc('تحرى — ' + (str(f.number) || 'بدون رقم دعوى'), inner);
  }

  function strikeOffHtml(c, f, opts) {
    var logo = (opts && opts.logo) || '';
    var form = formOf(f);
    var fem = isFem(f);
    var lawyersRaw = str(f.lawyers) || STRIKE_LAWYERS_DEFAULT;
    var lawyersCell = lawyersRaw.split(/\r?\n|،/).map(str).filter(Boolean).map(escA).join('<br>');
    var topic = '<span class="lbl">الموضوع</span><br>تجديد الدعوى من الشطب<br>كطلب ' + escA(form) +
      ' وتحت مسئولي' + (fem ? 'تها' : 'ته') + '<br>وكيل ' + escA(form) + '<br>' + escA(str(f.lawyer) || 'هانى شحاته');
    var generated = strikeOffLines(c, f);
    var roles = generated.map(function (x) { return x.r; });
    var lines = (opts && opts.lines && opts.lines.length) ? opts.lines : generated.map(function (x) { return x.s; });
    var inner = headHtml(logo, 'إعلان بتجديد الدعوى من الشطب') +
      '<table class="hd"><tr><td class="topic">' + topic + '</td><td class="lawyers">' + lawyersCell + '</td></tr></table>' +
      paragraphsHtml(lines, roles) +
      '<div class="foot">' + escA(str(f.footerAddress) || STRIKE_FOOTER_DEFAULT) + '</div>' +
      '<style>.top img{height:14mm}.hd{margin:0 0 5mm}.hd td{font-size:10.5pt;padding:2mm 2.5mm}' +
      'body{font-size:11.5pt;line-height:1.65}p{margin:0 0 1.6mm}.foot{margin-top:6mm;font-size:10.5pt}</style>';
    return wrapDoc('تجديد من الشطب — ' + (str(f.number) || 'بدون رقم دعوى'), inner);
  }

  /* ---------- الطباعة والتصدير ---------- */

  function printHtml(html) {
    var previous = document.getElementById(PRINT_FRAME_ID);
    if (previous) previous.remove();
    var frame = document.createElement('iframe');
    frame.id = PRINT_FRAME_ID;
    frame.title = 'معاينة وطباعة المستند';
    frame.setAttribute('aria-hidden', 'true');
    frame.style.cssText = 'position:fixed;left:0;bottom:0;width:1px;height:1px;border:0;opacity:0;pointer-events:none';
    document.body.appendChild(frame);
    var doc = frame.contentDocument || frame.contentWindow.document;
    doc.open(); doc.write(html); doc.close();
    var printed = false;
    var printNow = function () {
      if (printed || !frame.isConnected) return;
      printed = true;
      try { frame.contentWindow.focus(); frame.contentWindow.print(); }
      catch (err) { alert('تعذر فتح الطباعة: ' + ((err && err.message) || err)); }
    };
    frame.onload = function () { setTimeout(printNow, 150); };
    setTimeout(printNow, 600);
    setTimeout(function () { try { frame.remove(); } catch (e) {} }, 60000);
  }

  function downloadWord(html, name) {
    var blob = new Blob(['\ufeff', html], { type: 'application/msword' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) {} }, 1500);
  }

  function logoUrl() {
    try {
      var img = document.querySelector('.brand img');
      if (img && img.src) return img.src;
    } catch (e) {}
    try { return new URL('assets/maktaby-approved-logo.e64ef0e452.webp', location.href).href; } catch (e) { return ''; }
  }

  /* ---------- النافذة ---------- */

  var state = {
    kind: '',        // 're' | 'taharri'
    index: -1,
    fields: {},
    dirty: false,
    roles: []
  };

  function fieldDefs(kind) {
    if (kind === 're') {
      return [
        ['client', 'الطالب (المدعي)', 'text'],
        ['clientAddress', 'عنوان الطالب', 'text', 1],
        ['officeChoice', 'محل الطالب المختار', 'text', 1],
        ['opponents', 'المعلن إليهم (اسم في كل سطر)', 'area', 1],
        ['oppAddress', 'عنوان المعلن إليهم', 'text', 1],
        ['mobiles', 'أرقام الموبايل', 'text'],
        ['number', 'رقم الدعوى', 'text'],
        ['year', 'سنة القضية', 'text'],
        ['caseType', 'نوع الدعوى', 'text'],
        ['court', 'المحكمة', 'text'],
        ['circuit', 'الدائرة', 'text'],
        ['courtPremises', 'مقر المحكمة (الكائن مقرها فى)', 'text', 1],
        ['prevDate', 'تاريخ جلسة التأجيل (يوم/شهر/سنة)', 'dtext'],
        ['newDate', 'تاريخ الجلسة الجديدة (يوم/شهر/سنة)', 'dtext'],
        ['lawyer', 'اسم المحامي الموقّع', 'text'],
        ['lawyers', 'أسماء السادة المحامين (ترويسة)', 'area', 1]
      ];
    }
    if (kind === 'shath') {
      return [
        ['client', 'الطالب (الموكل)', 'text', 1],
        ['clientForm', 'صيغة الموكل في الإعلان', 'select', 0, ['الطالبة', 'الطالب']],
        ['clientNationalId', 'الرقم القومي للطالب', 'text'],
        ['clientAddress', 'عنوان الطالب (المقيمه/بـ)', 'text', 1],
        ['lawyer', 'اسم المحامي', 'text'],
        ['officeChoice', 'محل الطالب المختار (مكتب الاستاذ / …)', 'text', 1],
        ['officeAddress', 'عنوان المكتب (والكائن مكتبه فى)', 'text', 1],
        ['opponents', 'المعلن إليهم (اسم في كل سطر)', 'area', 1],
        ['oppNationalIds', 'الأرقام القومية للمعلن إليهم (رقم في كل سطر)', 'area', 1],
        ['oppAddress', 'عنوان المعلن إليهم (المقيم بــ)', 'text', 1],
        ['number', 'رقم الدعوى', 'text'],
        ['year', 'سنة الدعوى', 'text'],
        ['court', 'المحكمة', 'text'],
        ['subject', 'موضوع الدعوى (يُطبع بعد المحكمة)', 'text'],
        ['circuitNo', 'رقم الدائرة', 'text'],
        ['courtPremises', 'مقر المحكمة (الكائنة …)', 'text', 1],
        ['strikeDate', 'تاريخ الجلسة التي شُطبت فيها (يوم/شهر/سنة)', 'dtext'],
        ['announceDate', 'تاريخ الإعلان (يوم/شهر/سنة)', 'dtext'],
        ['newDate', 'تاريخ جلسة التجديد (يوم/شهر/سنة)', 'dtext'],
        ['bailiffName', 'اسم المحضر', 'text'],
        ['bailiffOffice', 'المحضرية (محضر … الجزئية)', 'text'],
        ['lawyers', 'بوكس السادة المحامين (سطر لكل اسم)', 'area', 1],
        ['footerAddress', 'عنوان المكتب أسفل المستند', 'text', 1]
      ];
    }
    return [
      ['prosecution', 'اسم النيابة فقط (تُطبع: نيابة … لشئون الأسرة)', 'text'],
      ['station', 'اسم القسم فقط (تُطبع: مأمور قسم …)', 'text'],
      ['subject', 'نوع الدعوى / موضوعها', 'text', 1],
      ['client', 'المدعية', 'text'],
      ['opponents', 'المدعى عليه', 'text'],
      ['oppAddress', 'عنوان المدعى عليه', 'text', 1],
      ['number', 'رقم الدعوى', 'text'],
      ['year', 'سنة الدعوى', 'text'],
      ['court', 'المحكمة', 'text'],
      ['prevDate', 'تاريخ جلسة التصريح بالتحرى (يوم/شهر/سنة)', 'dtext'],
      ['newDate', 'الجلسة المطلوب الرد قبلها (يوم/شهر/سنة)', 'dtext']
    ];
  }

  function fieldsHtml(kind, f) {
    return fieldDefs(kind).map(function (def) {
      var key = def[0], label = def[1], type = def[2], wide = def[3];
      var val = str(f[key]);
      var control;
      if (type === 'area') {
        control = '<textarea rows="2" data-mkf="' + key + '" placeholder="' + escA(DOTS) + '">' + escA(val) + '</textarea>';
      } else if (type === 'select') {
        control = '<select data-mkf="' + key + '">' + (def[4] || []).map(function (opt) {
          return '<option' + (str(opt) === val ? ' selected' : '') + '>' + escA(opt) + '</option>';
        }).join('') + '</select>';
      } else if (type === 'dtext') {
        control = '<input type="text" inputmode="numeric" autocomplete="off" data-mkf="' + key + '" value="' + escA(dmy(val)) +
          '" placeholder="يوم/شهر/سنة — 14/12/2026"><small class="mkcf-hint" data-mkcf-hint="' + key + '"></small>';
      } else {
        control = '<input type="text" data-mkf="' + key + '" value="' + escA(val) + '" placeholder="' + escA(DOTS) + '">';
      }
      return '<label' + (wide ? ' class="wide"' : '') + '><span>' + escA(label) + '</span>' + control + '</label>';
    }).join('');
  }

  function overlayHtml(kind, c, f) {
    var title = kind === 're' ? 'توليد إعادة إعلان' : (kind === 'shath' ? 'توليد تجديد من الشطب' : 'توليد تحرى (دعوى أسرة)');
    var sub = escA(clientsText(c) || '—') + ' · ' + escA(str(c.number) || 'بدون رقم دعوى') + ' · ' + escA(str(c.court) || '');
    return '<div class="mkcf-card" role="dialog" aria-modal="true" aria-label="' + escA(title) + '">' +
      '<div class="mkcf-head"><h3>' + escA(title) + '</h3><button type="button" class="mkcf-x" data-mkcf-close="1" aria-label="إغلاق">×</button></div>' +
      '<div class="mkcf-sub">' + sub + '</div>' +
      '<div class="mkcf-grid">' + fieldsHtml(kind, f) + '</div>' +
      '<div class="mkcf-text"><div class="mkcf-text-head"><b>نص المستند (قابل للتعديل قبل الطباعة)</b><button type="button" class="mkcf-regen" data-mkcf-regen="1">↻ توليد النص من البيانات</button></div>' +
      '<textarea id="mkcfBody" rows="16" spellcheck="true"></textarea></div>' +
      '<div class="mkcf-note">التواريخ تُكتب وتُطبع بصيغة يوم/شهر/سنة. الحقول غير المسجلة تظهر في المستند كأقواس منقّطة، وخانات المحضر تبقى فارغة دائمًا. العنوان ورقم الموبايل ومقر المحكمة تُحفظ مع القضية بعد التوليد، والترويسة تُحفظ على هذا الجهاز.</div>' +
      '<div class="mkcf-foot">' +
      '<button type="button" class="mkcf-primary" data-mkcf-print="1">طباعة / PDF</button>' +
      '<button type="button" class="mkcf-second" data-mkcf-word="1">تصدير Word</button>' +
      '<button type="button" class="mkcf-plain" data-mkcf-close="1">إلغاء</button>' +
      '</div></div>';
  }

  function styles() {
    return '<style id="' + CSS_ID + '">' +
      '#' + OVERLAY_ID + '{position:fixed;inset:0;z-index:2147481000;background:rgba(7,26,49,.55);display:flex;align-items:flex-start;justify-content:center;padding:24px 12px;overflow:auto;direction:rtl}' +
      '#' + OVERLAY_ID + ' .mkcf-card{background:#fff;border-radius:16px;max-width:860px;width:100%;box-shadow:0 24px 60px rgba(7,26,49,.35);font-family:Tahoma,Arial,sans-serif;color:#14243a;overflow:hidden}' +
      '#' + OVERLAY_ID + ' .mkcf-head{display:flex;align-items:center;justify-content:space-between;padding:14px 18px;background:linear-gradient(110deg,#061a32,#0c3156);color:#fff}' +
      '#' + OVERLAY_ID + ' .mkcf-head h3{margin:0;font-size:17px}' +
      '#' + OVERLAY_ID + ' .mkcf-x{background:transparent;border:0;color:#fff;font-size:22px;cursor:pointer;line-height:1}' +
      '#' + OVERLAY_ID + ' .mkcf-sub{padding:10px 18px;background:#f6f8fb;border-bottom:1px solid #e2e8f0;font-size:12.5px;color:#50657c}' +
      '#' + OVERLAY_ID + ' .mkcf-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;padding:14px 18px 6px}' +
      '#' + OVERLAY_ID + ' .mkcf-grid label{display:flex;flex-direction:column;gap:5px;font-size:12.5px;font-weight:700;color:#3c5169}' +
      '#' + OVERLAY_ID + ' .mkcf-grid label.wide{grid-column:1/-1}' +
      '#' + OVERLAY_ID + ' input,#' + OVERLAY_ID + ' textarea{border:1px solid #d8e1eb;border-radius:9px;padding:9px 10px;font-family:inherit;font-size:13px;width:100%;box-sizing:border-box;background:#fff}' +
      '#' + OVERLAY_ID + ' textarea{resize:vertical;line-height:1.7}' +
      '#' + OVERLAY_ID + ' .mkcf-text{padding:6px 18px 0}' +
      '#' + OVERLAY_ID + ' .mkcf-text-head{display:flex;justify-content:space-between;align-items:center;gap:8px;margin:4px 0 6px;font-size:12.5px;color:#3c5169}' +
      '#' + OVERLAY_ID + ' .mkcf-regen{border:1px dashed #c9a15a;background:#fffaf0;color:#8a6a2a;border-radius:9px;padding:6px 10px;cursor:pointer;font-family:inherit;font-weight:700;font-size:12px}' +
      '#' + OVERLAY_ID + ' #mkcfBody{direction:rtl;text-align:right;font-size:13.5px;min-height:220px}' +
      '#' + OVERLAY_ID + ' .mkcf-hint{font-size:11px;font-weight:600;color:#6b7f96}' +
      '#' + OVERLAY_ID + ' .mkcf-hint.ok{color:#1f6b45}' +
      '#' + OVERLAY_ID + ' .mkcf-hint.bad{color:#a03a3a}' +
      '#' + OVERLAY_ID + ' .mkcf-note{padding:8px 18px 12px;font-size:11.5px;color:#6b7f96}' +
      '#' + OVERLAY_ID + ' .mkcf-foot{display:flex;gap:8px;justify-content:flex-end;padding:12px 18px 16px;border-top:1px solid #e2e8f0;background:#fbfcfe;flex-wrap:wrap}' +
      '#' + OVERLAY_ID + ' .mkcf-foot button{border-radius:10px;padding:10px 16px;font-family:inherit;font-weight:800;cursor:pointer;border:1px solid transparent}' +
      '#' + OVERLAY_ID + ' .mkcf-primary{background:#123b63;color:#fff}' +
      '#' + OVERLAY_ID + ' .mkcf-second{background:#fff;border-color:#c9a15a;color:#8a6a2a}' +
      '#' + OVERLAY_ID + ' .mkcf-plain{background:#fff;border-color:#d8e1eb;color:#3c5169}' +
      '@media(max-width:640px){#' + OVERLAY_ID + ' .mkcf-grid{grid-template-columns:1fr}}' +
      '</style>';
  }

  function close() {
    var el = document.getElementById(OVERLAY_ID);
    if (el) el.remove();
    var css = document.getElementById(CSS_ID);
    if (css) css.remove();
  }

  function collect() {
    var root = document.getElementById(OVERLAY_ID);
    if (!root) return;
    root.querySelectorAll('[data-mkf]').forEach(function (inp) {
      state.fields[inp.getAttribute('data-mkf')] = inp.value;
    });
  }

  function generatedFor(kind, c, f) {
    if (kind === 're') return reAnnounceLines(c, f);
    if (kind === 'shath') return strikeOffLines(c, f);
    return taharriLines(c, f);
  }

  function refreshDateHints() {
    var root = document.getElementById(OVERLAY_ID);
    if (!root) return;
    root.querySelectorAll('[data-mkcf-hint]').forEach(function (hint) {
      var key = hint.getAttribute('data-mkcf-hint');
      var inp = root.querySelector('[data-mkf="' + key + '"]');
      var raw = inp ? str(inp.value) : '';
      if (!raw) { hint.textContent = 'غير مسجل — سيُطبع كأقواس منقّطة'; hint.className = 'mkcf-hint'; return; }
      var iso = toISO(raw);
      if (!iso) {
        hint.textContent = '⚠ الصيغة غير مفهومة: اكتب يوم/شهر/سنة مثل 14/12/2026';
        hint.className = 'mkcf-hint bad';
        return;
      }
      hint.textContent = 'يُطبع: ' + (weekdayAr(iso) ? weekdayAr(iso) + ' ' : '') + dmy(iso);
      hint.className = 'mkcf-hint ok';
    });
  }

  function refreshBody(force) {
    var box = document.getElementById('mkcfBody');
    if (!box) return;
    if (state.dirty && !force) return;
    var c = caseAt(state.index);
    if (!c) return;
    var gen = generatedFor(state.kind, c, state.fields);
    state.roles = gen.map(function (x) { return x.r; });
    box.value = gen.map(function (x) { return x.s; }).join('\n');
    state.dirty = false;
    refreshDateHints();
  }

  function bodyLines() {
    var box = document.getElementById('mkcfBody');
    var raw = box ? String(box.value || '') : '';
    return raw.split(/\r?\n/).filter(function (l, i, arr) { return !(l.trim() === '' && i === arr.length - 1); });
  }

  function baseFields(kind, c) {
    var d = readDefaults();
    var extra = caseExtra(c);
    var f = {
      number: numberOnly(c),
      year: yearFrom(c),
      caseType: str(c.caseType),
      court: str(c.court),
      circuit: str(c.circuit),
      client: clientsText(c),
      opponents: kind === 're' ? partyNames(c, 'opponents').join('\n') : opponentsText(c),
      prevDate: previousSession(c),
      newDate: str(c.date),
      lawyer: lawyerName(c)
    };
    if (kind === 're') {
      f.clientAddress = extra.clientAddress;
      f.oppAddress = extra.oppAddress;
      f.mobiles = extra.mobiles;
      f.courtPremises = extra.courtPremises;
      f.officeChoice = d.officeChoice;
      f.lawyers = d.lawyers;
    } else if (kind === 'shath') {
      var clientRec = null;
      try {
        var cname = norm(clientsText(c));
        clientRec = (db.clients || []).filter(function (x) { return x && norm(x.name) === cname; })[0] || null;
      } catch (e) {}
      f.year = yearFrom({ number: c.number, date: previousSession(c) || str(c.date) });
      f.clientForm = 'الطالبة';
      f.clientNationalId = extra.clientNationalId || str(clientRec && clientRec.nationalId);
      f.clientAddress = extra.clientAddress;
      f.officeChoice = str(d.officeChoice) || STRIKE_OFFICE_CHOICE_DEFAULT;
      f.officeAddress = str(d.officeAddress) || STRIKE_OFFICE_ADDRESS_DEFAULT;
      f.subject = str(c.subject);
      f.oppNationalIds = extra.oppNationalIds;
      f.oppAddress = extra.oppAddress;
      f.circuitNo = extra.circuitNo || str(c.circuit);
      f.courtPremises = extra.courtPremises;
      f.strikeDate = previousSession(c);
      f.announceDate = (typeof today === 'function') ? today() : '';
      f.bailiffName = d.bailiffName;
      f.bailiffOffice = d.bailiffOffice;
      f.lawyers = str(d.lawyers) || STRIKE_LAWYERS_DEFAULT;
      f.footerAddress = str(d.footerAddress) || STRIKE_FOOTER_DEFAULT;
    } else {
      f.prosecution = d.prosecution;
      f.station = d.station;
      f.subject = str(c.subject) || str(c.caseType);
      f.oppAddress = extra.oppAddress;
    }
    return f;
  }

  function open(kind, index) {
    var c = caseAt(index);
    if (!c) return;
    if (!canUse()) { alert('توليد النماذج من الجلسة متاح للمدير ومديرة المكتب فقط.'); return; }
    if (kind === 'taharri' && !isFamilyCase(c)) { alert('طلب التحرى متاح في دعاوى الأسرة فقط.'); return; }
    if (kind === 'shath' && !isStrikeOffCase(c)) { alert('تجديد الدعوى من الشطب غير متاح في دعاوى الجنح.'); return; }
    close();
    state.kind = kind;
    state.index = Number(index);
    state.fields = baseFields(kind, c);
    state.dirty = false;
    state.roles = [];
    document.head.insertAdjacentHTML('beforeend', styles());
    var overlay = document.createElement('div');
    overlay.id = OVERLAY_ID;
    overlay.innerHTML = overlayHtml(kind, c, state.fields);
    document.body.appendChild(overlay);
    refreshBody(true);

    overlay.addEventListener('input', function (e) {
      var f = e.target.closest('[data-mkf]');
      if (f) { collect(); refreshDateHints(); refreshBody(false); return; }
      if (e.target.id === 'mkcfBody') { state.dirty = true; }
    });
    overlay.addEventListener('click', function (e) {
      if (e.target === overlay || e.target.closest('[data-mkcf-close]')) { close(); return; }
      if (e.target.closest('[data-mkcf-regen]')) { collect(); refreshBody(true); return; }
      var printing = e.target.closest('[data-mkcf-print]');
      var wording = e.target.closest('[data-mkcf-word]');
      if (!printing && !wording) return;
      collect();
      var cc = caseAt(state.index);
      if (!cc) { alert('تعذر قراءة بيانات القضية.'); return; }
      var lines = bodyLines();
      var opts = { logo: logoUrl(), lines: lines };
      var html = state.kind === 're' ? reAnnounceHtml(cc, state.fields, opts)
        : (state.kind === 'shath' ? strikeOffHtml(cc, state.fields, opts) : taharriHtml(cc, state.fields, opts));
      if (printing) printHtml(html);
      else downloadWord(html, (state.kind === 're' ? 'إعادة إعلان - ' : (state.kind === 'shath' ? 'تجديد من الشطب - ' : 'تحرى - ')) + (str(state.fields.number) || 'بدون رقم') + '.doc');
      if (state.kind === 're') {
        persistExtra(state.index, {
          clientAddress: state.fields.clientAddress,
          oppAddress: state.fields.oppAddress,
          mobiles: state.fields.mobiles,
          courtPremises: state.fields.courtPremises
        });
        writeDefaults({ officeChoice: state.fields.officeChoice, lawyers: state.fields.lawyers });
      } else if (state.kind === 'shath') {
        persistExtra(state.index, {
          clientAddress: state.fields.clientAddress,
          clientNationalId: state.fields.clientNationalId,
          oppAddress: state.fields.oppAddress,
          oppNationalIds: state.fields.oppNationalIds,
          circuitNo: state.fields.circuitNo,
          courtPremises: state.fields.courtPremises
        });
        writeDefaults({ officeChoice: state.fields.officeChoice, lawyers: state.fields.lawyers, bailiffName: state.fields.bailiffName, bailiffOffice: state.fields.bailiffOffice, officeAddress: state.fields.officeAddress, footerAddress: state.fields.footerAddress });
      } else {
        persistExtra(state.index, { oppAddress: state.fields.oppAddress });
        writeDefaults({ prosecution: state.fields.prosecution, station: state.fields.station });
      }
    });
    var first = overlay.querySelector('[data-mkf="client"], [data-mkf="prosecution"]');
    if (first) { try { first.focus(); } catch (e) {} }
  }

  /* ---------- أزرار شاشة الجلسات ---------- */

  function makeButton(id, label, kind) {
    var b = document.createElement('button');
    b.type = 'button';
    b.id = id;
    b.className = 'btn light';
    b.textContent = label;
    b.onclick = function (ev) {
      ev.preventDefault(); ev.stopPropagation();
      open(kind, Number(window.caseCompactSelectedIndex));
    };
    return b;
  }

  function mount() {
    try {
      if (typeof page === 'undefined' || page !== 'cases') return;
      if (!canUse()) return;
      var actions = document.querySelector('#app .v109-detail-actions');
      if (!actions) return;
      var idx = Number(window.caseCompactSelectedIndex);
      if (!(idx >= 0)) return;
      var c = caseAt(idx);
      if (!c) return;
      var reBtn = actions.querySelector('#mkReAnnounceBtn');
      var emph = hasReAnnounceDecision(c);
      if (!reBtn) {
        reBtn = makeButton('mkReAnnounceBtn', 'توليد إعادة إعلان', 're');
        actions.appendChild(reBtn);
      }
      reBtn.className = emph ? 'btn goldbtn' : 'btn light';
      reBtn.title = emph
        ? 'قرار الجلسة/السجل يتضمن إعادة إعلان — اضغط لتوليد الإعلان ببيانات هذه الجلسة'
        : 'توليد إعلان بصحيفة دعوى لإعادة الإعلان من بيانات هذه الجلسة';
      var strikeBtn = actions.querySelector('#mkStrikeOffBtn');
      if (isStrikeOffCase(c)) {
        if (!strikeBtn) {
          strikeBtn = makeButton('mkStrikeOffBtn', 'توليد تجديد من الشطب', 'shath');
          strikeBtn.title = 'إعلان بتجديد الدعوى من الشطب ببيانات هذه القضية والجلسة';
          actions.appendChild(strikeBtn);
        }
      } else if (strikeBtn) {
        strikeBtn.remove();
      }
      var tah = actions.querySelector('#mkTaharriBtn');
      if (isFamilyCase(c)) {
        if (!tah) actions.appendChild(makeButton('mkTaharriBtn', 'توليد تحرى', 'taharri'));
      } else if (tah) {
        tah.remove();
      }
    } catch (e) {}
  }

  function install() {
    try {
      var priorRender = window.render;
      if (typeof priorRender === 'function' && !priorRender.__mkCaseForms) {
        var wrapped = function () {
          var out = priorRender.apply(this, arguments);
          try { mount(); } catch (e) {}
          return out;
        };
        wrapped.__mkCaseForms = true;
        window.render = wrapped;
      }
    } catch (e) {}
    try {
      var app = document.getElementById('app');
      if (app && typeof MutationObserver !== 'undefined' && !app.__mkCaseFormsWatch) {
        app.__mkCaseFormsWatch = true;
        var queued = false;
        new MutationObserver(function () {
          if (queued) return;
          queued = true;
          var run = function () { queued = false; mount(); };
          try { requestAnimationFrame(run); } catch (e) { setTimeout(run, 16); }
        }).observe(app, { childList: true, subtree: true });
      }
    } catch (e) {}
    try { window.MAKTABY_PRO_VERSION = VERSION; } catch (e) {}
    mount();
  }

  window.mkCaseFormsOpenReAnnounce = function (index) { open('re', index); };
  window.mkCaseFormsOpenTaharri = function (index) { open('taharri', index); };
  window.mkCaseFormsOpenStrikeOff = function (index) { open('shath', index); };

  // واجهة للاختبارات والفحص السريع.
  window.MK_CASE_FORMS_V13 = {
    version: VERSION,
    isFamilyCase: isFamilyCase,
    hasReAnnounceDecision: hasReAnnounceDecision,
    previousSession: previousSession,
    numberOnly: numberOnly,
    yearFrom: yearFrom,
    weekdayAr: weekdayAr,
    toISO: toISO,
    datePhrase: datePhrase,
    dmy: dmy,
    reAnnounceLines: function (c, overrides) {
      var f = baseFields('re', c);
      Object.keys(overrides || {}).forEach(function (k) { f[k] = overrides[k]; });
      return reAnnounceLines(c, f);
    },
    taharriLines: function (c, overrides) {
      var f = baseFields('taharri', c);
      Object.keys(overrides || {}).forEach(function (k) { f[k] = overrides[k]; });
      return taharriLines(c, f);
    },
    reAnnounceHtml: function (c, overrides) {
      var f = baseFields('re', c);
      Object.keys(overrides || {}).forEach(function (k) { f[k] = overrides[k]; });
      return reAnnounceHtml(c, f, { logo: '' });
    },
    taharriHtml: function (c, overrides) {
      var f = baseFields('taharri', c);
      Object.keys(overrides || {}).forEach(function (k) { f[k] = overrides[k]; });
      return taharriHtml(c, f, { logo: '' });
    },
    isStrikeOffCase: isStrikeOffCase,
    strikeOffLines: function (c, overrides) {
      var f = baseFields('shath', c);
      Object.keys(overrides || {}).forEach(function (k) { f[k] = overrides[k]; });
      return strikeOffLines(c, f);
    },
    strikeOffHtml: function (c, overrides) {
      var f = baseFields('shath', c);
      Object.keys(overrides || {}).forEach(function (k) { f[k] = overrides[k]; });
      return strikeOffHtml(c, f, { logo: '' });
    },
    baseFields: baseFields
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install);
  else install();
})();
