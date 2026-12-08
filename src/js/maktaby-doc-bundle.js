/* MAKTABY PRO 12 — توليد حافظة مستندات من شاشة الجلسات.
   صفحة A4 لكل حافظة، بنفس ترتيب النموذج الرسمي. يقرأ القضية والجلسة من بيانات
   التطبيق، والمستندات تُكتب في النافذة ولا تُحفظ. صفتا الموكل والخصم تُحفظان
   مع القضية فقط (حقلان اختياريان)، ولا يتغير شكل أي شاشة أخرى.
   لا جداول جديدة، ولا تغيير في الصلاحيات: المدير ومديرة المكتب فقط. */
(function () {
  'use strict';
  if (window.__mkDocBundleV1) return;
  window.__mkDocBundleV1 = true;

  var MAX_ROWS = 8;      // أقصى عدد صفوف في الحافظة الواحدة
  var EMPTY_ROWS = 6;    // صفوف فارغة في الحافظة الفارغة
  var OVERLAY_ID = 'mkDocBundleOverlay';

  function canUse() {
    try { return typeof canManageOffice === 'function' && canManageOffice(); } catch (e) { return false; }
  }
  function escA(v) {
    if (typeof esc === 'function') return esc(String(v == null ? '' : v));
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function caseAt(i) {
    try { return db.cases[i] || null; } catch (e) { return null; }
  }
  function parties(c) {
    var clients = (Array.isArray(c.clients) && c.clients.length ? c.clients : [c.client]).filter(Boolean);
    var opponents = (Array.isArray(c.opponents) && c.opponents.length ? c.opponents : [c.opponent]).filter(Boolean);
    return { clients: clients.join('، '), opponents: opponents.join('، ') };
  }
  function dmy(v) {
    var s = String(v == null ? '' : v).trim();
    var m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return String(Number(m[3])) + '-' + String(Number(m[2])) + '-' + m[1];
    return s;
  }
  function caseYear(c) {
    var s = String(c && c.date || '').trim();
    var m = s.match(/^(\d{4})/);
    if (m) return m[1];
    var n = String(c && c.number || '').match(/(19|20)\d{2}/);
    return n ? n[0] : String(new Date().getFullYear());
  }
  var ONES = ['', 'واحدة', 'اثنتين', 'ثلاث', 'أربع', 'خمس', 'ست', 'سبع', 'ثمان', 'تسع', 'عشر'];
  var TEENS = ['إحدى عشرة', 'اثنتي عشرة', 'ثلاث عشرة', 'أربع عشرة', 'خمس عشرة', 'ست عشرة', 'سبع عشرة', 'ثمان عشرة', 'تسع عشرة'];
  var TENS = ['', '', 'عشرين', 'ثلاثين', 'أربعين', 'خمسين', 'ستين', 'سبعين', 'ثمانين', 'تسعين'];
  function words(n) {
    n = Math.max(0, Math.round(Number(n) || 0));
    if (n === 0) return 'صفر';
    if (n === 1) return 'واحدة';
    if (n === 2) return 'اثنتين';
    if (n <= 10) return ONES[n];
    if (n < 20) return TEENS[n - 11];
    if (n < 100) {
      var t = Math.floor(n / 10), o = n % 10;
      return o ? ONES[o] + ' و' + TENS[t] : TENS[t];
    }
    return String(n);
  }
  function ltr(s) {
    return '<span dir="ltr" style="unicode-bidi:isolate">' + escA(s) + '</span>';
  }

  function logoUrl() {
    try {
      var img = document.querySelector('.brand img');
      if (img && img.src) return img.src;
    } catch (e) {}
    try { return new URL('maktaby-approved-logo.e64ef0e452.webp', location.href).href; } catch (e) { return ''; }
  }

  /* ---------- بناء الصفحات ---------- */

  function rowsHtmlFor(rows) {
    if (rows.length) {
      return rows.map(function (r, i) {
        return '<tr><td class="c">' + (i + 1) + '</td><td class="c">' + (Number(r.pages) || '') + '</td><td class="d">' + ltr(dmy(r.date)) + '</td><td class="b">' + escA(r.statement || '') + '</td></tr>';
      }).join('');
    }
    var empty = '';
    for (var k = 0; k < EMPTY_ROWS; k++) empty += '<tr><td class="c">' + (k + 1) + '</td><td class="c"></td><td class="d"></td><td class="b"></td></tr>';
    return empty;
  }

  function sheetHtml(ctx, number, rows) {
    var docsCount = rows.length;
    var pagesCount = rows.reduce(function (n, r) { return n + (Number(r.pages) || 0); }, 0);
    var body = rowsHtmlFor(rows);
    var total = docsCount
      ? 'فقد عدد ' + words(docsCount) + ' مستندات مكون من ' + words(pagesCount) + ' ورقات فقط لاغير'
      : 'فقد عدد ........ مستندات مكون من ........ ورقات فقط لاغير';
    return '<section class="sheet">' +
      (ctx.logo ? '<div class="logo"><img src="' + escA(ctx.logo) + '" alt=""></div>' : '') +
      '<h2>حافظه ( ' + number + ' )</h2>' +
      '<p class="court">محكمة : <b>' + escA(ctx.caseType ? ctx.caseType + ' ' + ctx.court : ctx.court) + '</b></p>' +
      '<p class="circuit">الدائرة : <b>' + escA(ctx.circuit) + '</b></p>' +
      '<p class="party">مقدمة من السيد : <b>' + escA(ctx.clients) + '</b>' + (ctx.clientCapacity ? ' بصفته <b>' + escA(ctx.clientCapacity) + '</b>' : '') + ' <span class="tag">( مدعى )</span></p>' +
      '<p class="party vs">ضـــــــــــــد السيد : <b>' + escA(ctx.opponents) + '</b>' + (ctx.opponentCapacity ? ' بصفته <b>' + escA(ctx.opponentCapacity) + '</b>' : '') + ' <span class="tag">مدعى عليه</span></p>' +
      '<p class="party">فى القضيه رقم : <b>' + escA(ctx.number) + '</b> سنة <b>' + escA(ctx.year) + '</b> ' + escA(ctx.caseType) + ' <b>' + escA(ctx.court) + '</b></p>' +
      '<p class="party">المحدد لنظرها جلسة : <b>' + ltr(dmy(ctx.sessionDate)) + '</b></p>' +
      '<table><thead><tr><th class="c">مسلسل</th><th class="c">عــــدد</th><th class="d">تاريخ المستندات</th><th class="b">بيــــــــان المستندات</th></tr></thead><tbody>' + body + '</tbody></table>' +
      '<p class="total">' + escA(total) + '</p>' +
      '<div class="agent">وكيل المدعى<br><b>' + escA(ctx.lawyer) + '</b></div>' +
      '</section>';
  }

  var MM = 96 / 25.4;                 // px per mm at the browser's 96dpi print scale
  var PAGE_BUDGET_MM = 255;           // 297mm page - 24mm margins - 10mm sheet padding - 8mm safety

  function splitSheets(ctx, rows) {
    if (!rows.length) return [[]];
    var measured = packByMeasure(ctx, rows);
    if (measured && measured.length) return measured;
    var list = [];
    for (var i = 0; i < rows.length; i += MAX_ROWS) list.push(rows.slice(i, i + MAX_ROWS));
    return list;
  }

  // يقيس ارتفاع الصفحة الفعلي داخل iframe بنفس CSS الطباعة (بما فيه البيان الطويل)
  // ويقسّم بالارتفاع مع سقف MAX_ROWS. لو القياس غير متاح يرجع null فيُستخدم التقسيم الثابت.
  function packByMeasure(ctx, rows) {
    var frame = null;
    try {
      if (typeof document === 'undefined' || !document.body) return null;
      frame = document.createElement('iframe');
      frame.setAttribute('aria-hidden', 'true');
      frame.style.cssText = 'position:fixed;left:-10000px;top:0;width:190mm;height:210mm;border:0;visibility:hidden;pointer-events:none';
      document.body.appendChild(frame);
      var doc = frame.contentDocument || (frame.contentWindow && frame.contentWindow.document);
      if (!doc) return null;
      doc.open();
      doc.write(renderDoc(ctx, [rows], false));
      doc.close();
      var sheet = doc.querySelector('.sheet');
      var tbody = sheet && sheet.querySelector('tbody');
      if (!sheet || !tbody) return null;
      sheet.style.minHeight = '0';
      sheet.style.border = '0';
      sheet.style.padding = '0';
      Array.prototype.forEach.call(sheet.querySelectorAll('img'), function (img) {
        img.style.height = '18mm'; img.style.width = 'auto';
      });
      var maxH = PAGE_BUDGET_MM * MM;
      var fill = function (list) { tbody.innerHTML = rowsHtmlFor(list); };
      var pages = [], cur = [];
      for (var i = 0; i < rows.length; i++) {
        cur.push(rows[i]);
        fill(cur);
        if (cur.length > 1 && (sheet.scrollHeight > maxH || cur.length > MAX_ROWS)) {
          cur.pop();
          pages.push(cur.slice());
          cur = [rows[i]];
          fill(cur);
        }
      }
      if (cur.length) pages.push(cur);
      return pages.length ? pages : null;
    } catch (e) {
      return null;
    } finally {
      try { if (frame && frame.parentNode) frame.parentNode.removeChild(frame); } catch (e) {}
    }
  }

  function buildHtml(ctx, rows, forWord) {
    return renderDoc(ctx, splitSheets(ctx, rows), forWord);
  }

  function renderDoc(ctx, sheets, forWord) {
    var pages = sheets.map(function (sheet, i) { return sheetHtml(ctx, (Number(ctx.startNumber) || 1) + i, sheet); }).join('');
    var css = '@page{size:A4;margin:12mm 10mm}' +
      'body{font-family:Tahoma,"Segoe UI",Arial,sans-serif;direction:rtl;color:#111;margin:0}' +
      '.sheet{border:1.2px solid #000;min-height:250mm;padding:5mm 6mm;box-sizing:border-box;page-break-after:always;break-after:page}' +
      '.sheet:last-child{page-break-after:auto;break-after:auto}' +
      '.logo{text-align:center;margin:0 0 2mm}.logo img{max-height:18mm;max-width:55mm}' +
      'h2{text-align:center;font-size:16pt;margin:0 0 3mm;font-weight:800}' +
      '.court{text-align:center;font-size:12pt;margin:0 0 1.5mm}' +
      '.circuit{text-align:right;font-size:11.5pt;margin:0 0 2.5mm}' +
      '.party{font-size:11.5pt;line-height:1.9;margin:0 0 1mm}' +
      '.vs{text-align:left}.tag{font-weight:700}' +
      'table{width:100%;border-collapse:collapse;margin:3mm 0 2mm;table-layout:fixed}' +
      'th,td{border:1px solid #333;padding:1.6mm 1.5mm;font-size:10.5pt;vertical-align:middle;word-wrap:break-word;overflow-wrap:break-word}' +
      'thead{display:table-header-group}tr{page-break-inside:avoid;break-inside:avoid}' +
      'td.b{line-height:1.55;white-space:pre-wrap}' +
      'th{background:#fff;font-weight:800;text-align:center}' +
      'td.c,th.c{width:14mm;text-align:center}' +
      'td.d,th.d{width:27mm;text-align:center;white-space:nowrap}' +
      'td.b,th.b{text-align:right}' +
      'tbody tr td{height:9mm}' +
      '.total{text-align:center;font-size:11.5pt;font-weight:700;margin:2mm 0 4mm}' +
      '.agent{text-align:center;font-size:11.5pt;line-height:1.8;margin-top:4mm}';
    return '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">' +
      '<title>حافظة مستندات - ' + escA(ctx.number) + '</title><style>' + css + '</style></head><body>' + pages +
      (forWord ? '' : '') + '</body></html>';
  }

  /* ---------- الطباعة والتصدير ---------- */

  function printHtml(html) {
    var previous = document.getElementById('mkDocBundlePrintFrame');
    if (previous) previous.remove();
    var frame = document.createElement('iframe');
    frame.id = 'mkDocBundlePrintFrame';
    frame.title = 'معاينة وطباعة حافظة المستندات';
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
      catch (err) { alert('تعذر فتح الطباعة: ' + (err && err.message || err)); }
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
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  }

  /* ---------- النافذة ---------- */

  function state() {
    if (!window.__mkDocBundleState) window.__mkDocBundleState = { index: -1, rows: [], startNumber: 1, year: '', clientCapacity: '', opponentCapacity: '' };
    return window.__mkDocBundleState;
  }

  function rowsHtml(st) {
    if (!st.rows.length) return '<div class="mkdb-empty">لا توجد مستندات. الحافظة ستُطبع فارغة جاهزة للكتابة.</div>';
    return st.rows.map(function (r, i) {
      return '<div class="mkdb-row">' +
        '<span class="mkdb-i">' + (i + 1) + '</span>' +
        '<input class="mkdb-pages" type="number" min="1" step="1" data-mkdb-pages="' + i + '" value="' + (Number(r.pages) || 1) + '" placeholder="عدد">' +
        '<input class="mkdb-date" type="date" data-mkdb-date="' + i + '" value="' + escA(r.date || '') + '">' +
        '<input class="mkdb-st" type="text" data-mkdb-statement="' + i + '" value="' + escA(r.statement || '') + '" placeholder="البيان (اختياري)">' +
        '<button type="button" class="mkdb-del" data-mkdb-del="' + i + '" title="حذف">×</button>' +
        '</div>';
    }).join('');
  }

  function overlayHtml(c, st) {
    var p = parties(c);
    return '<div class="mkdb-card" role="dialog" aria-modal="true" aria-label="توليد حافظة مستندات">' +
      '<div class="mkdb-head"><h3>توليد حافظة مستندات</h3><button type="button" class="mkdb-x" data-mkdb-close="1" aria-label="إغلاق">×</button></div>' +
      '<div class="mkdb-sub">' + escA(p.clients || '—') + ' · ' + escA(c.number || 'بدون رقم دعوى') + ' · ' + escA(c.court || '') + '</div>' +
      '<div class="mkdb-grid">' +
        '<label>رقم أول حافظة<input type="number" min="1" step="1" data-mkdb="startNumber" value="' + (Number(st.startNumber) || 1) + '"></label>' +
        '<label>سنة القضية<input type="text" inputmode="numeric" data-mkdb="year" value="' + escA(st.year) + '"></label>' +
        '<label class="wide">صفة الموكل (بصفته)<input type="text" data-mkdb="clientCapacity" value="' + escA(st.clientCapacity) + '" placeholder="مثال: الممثل القانوني لشركة ..."></label>' +
        '<label class="wide">صفة الخصم (بصفته)<input type="text" data-mkdb="opponentCapacity" value="' + escA(st.opponentCapacity) + '" placeholder="مثال: الممثل القانوني لشركة ..."></label>' +
      '</div>' +
      '<div class="mkdb-docs"><div class="mkdb-docs-head"><b>المستندات</b><span>عدد + تاريخ، والبيان اختياري</span></div>' +
        '<div id="mkdbRows">' + rowsHtml(st) + '</div>' +
        '<button type="button" class="mkdb-add" data-mkdb-add="1">+ إضافة مستند</button>' +
      '</div>' +
      '<div class="mkdb-note">صفة الموكل والخصم تُحفظ مع القضية بعد التوليد. المستندات لا تُحفظ.</div>' +
      '<div class="mkdb-foot">' +
        '<button type="button" class="mkdb-primary" data-mkdb-print="1">طباعة / PDF</button>' +
        '<button type="button" class="mkdb-second" data-mkdb-word="1">تصدير Word</button>' +
        '<button type="button" class="mkdb-plain" data-mkdb-close="1">إلغاء</button>' +
      '</div></div>';
  }

  function styles() {
    return '<style id="mkDocBundleCss">' +
      '#' + OVERLAY_ID + '{position:fixed;inset:0;z-index:2147481000;background:rgba(7,26,49,.55);display:flex;align-items:flex-start;justify-content:center;padding:24px 12px;overflow:auto;direction:rtl}' +
      '#' + OVERLAY_ID + ' .mkdb-card{background:#fff;border-radius:16px;max-width:720px;width:100%;box-shadow:0 24px 60px rgba(7,26,49,.35);font-family:Tahoma,Arial,sans-serif;color:#14243a;overflow:hidden}' +
      '#' + OVERLAY_ID + ' .mkdb-head{display:flex;align-items:center;justify-content:space-between;padding:14px 18px;background:linear-gradient(110deg,#061a32,#0c3156);color:#fff}' +
      '#' + OVERLAY_ID + ' .mkdb-head h3{margin:0;font-size:17px}' +
      '#' + OVERLAY_ID + ' .mkdb-x{background:transparent;border:0;color:#fff;font-size:22px;cursor:pointer;line-height:1}' +
      '#' + OVERLAY_ID + ' .mkdb-sub{padding:10px 18px;background:#f6f8fb;border-bottom:1px solid #e2e8f0;font-size:12.5px;color:#50657c}' +
      '#' + OVERLAY_ID + ' .mkdb-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;padding:14px 18px 4px}' +
      '#' + OVERLAY_ID + ' .mkdb-grid label{display:flex;flex-direction:column;gap:5px;font-size:12.5px;font-weight:700;color:#3c5169}' +
      '#' + OVERLAY_ID + ' .mkdb-grid label.wide{grid-column:1/-1}' +
      '#' + OVERLAY_ID + ' input{border:1px solid #d8e1eb;border-radius:9px;padding:9px 10px;font-family:inherit;font-size:13px;width:100%;box-sizing:border-box}' +
      '#' + OVERLAY_ID + ' .mkdb-docs{padding:8px 18px 0}' +
      '#' + OVERLAY_ID + ' .mkdb-docs-head{display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin-bottom:8px}' +
      '#' + OVERLAY_ID + ' .mkdb-docs-head span{font-size:11.5px;color:#6b7f96}' +
      '#' + OVERLAY_ID + ' .mkdb-row{display:grid;grid-template-columns:24px 72px 132px minmax(120px,1fr) 32px;gap:8px;align-items:center;margin-bottom:7px}' +
      '#' + OVERLAY_ID + ' .mkdb-i{font-size:12px;color:#6b7f96;text-align:center}' +
      '#' + OVERLAY_ID + ' .mkdb-del{border:1px solid #e3b4b4;background:#fff5f5;color:#a03a3a;border-radius:8px;cursor:pointer;height:34px;font-size:16px}' +
      '#' + OVERLAY_ID + ' .mkdb-empty{font-size:12.5px;color:#6b7f96;background:#f8fafc;border:1px dashed #d8e1eb;border-radius:10px;padding:10px 12px;margin-bottom:8px}' +
      '#' + OVERLAY_ID + ' .mkdb-add{margin:2px 0 10px;border:1px dashed #c9a15a;background:#fffaf0;color:#8a6a2a;border-radius:9px;padding:8px 12px;cursor:pointer;font-family:inherit;font-weight:700}' +
      '#' + OVERLAY_ID + ' .mkdb-note{padding:0 18px 12px;font-size:11.5px;color:#6b7f96}' +
      '#' + OVERLAY_ID + ' .mkdb-foot{display:flex;gap:8px;justify-content:flex-end;padding:12px 18px 16px;border-top:1px solid #e2e8f0;background:#fbfcfe;flex-wrap:wrap}' +
      '#' + OVERLAY_ID + ' .mkdb-foot button{border-radius:10px;padding:10px 16px;font-family:inherit;font-weight:800;cursor:pointer;border:1px solid transparent}' +
      '#' + OVERLAY_ID + ' .mkdb-primary{background:#123b63;color:#fff}' +
      '#' + OVERLAY_ID + ' .mkdb-second{background:#fff;border-color:#c9a15a;color:#8a6a2a}' +
      '#' + OVERLAY_ID + ' .mkdb-plain{background:#fff;border-color:#d8e1eb;color:#3c5169}' +
      '@media(max-width:560px){#' + OVERLAY_ID + ' .mkdb-grid{grid-template-columns:1fr}' +
      '#' + OVERLAY_ID + ' .mkdb-row{grid-template-columns:22px 1fr 32px;row-gap:6px}' +
      '#' + OVERLAY_ID + ' .mkdb-i{grid-column:1;grid-row:1}' +
      '#' + OVERLAY_ID + ' .mkdb-pages{grid-column:2;grid-row:1;max-width:92px}' +
      '#' + OVERLAY_ID + ' .mkdb-date{grid-column:2;grid-row:2}' +
      '#' + OVERLAY_ID + ' .mkdb-st{grid-column:2;grid-row:3}' +
      '#' + OVERLAY_ID + ' .mkdb-del{grid-column:3;grid-row:1}}' +
      '</style>';
  }

  function close() {
    var el = document.getElementById(OVERLAY_ID);
    if (el) el.remove();
    var css = document.getElementById('mkDocBundleCss');
    if (css) css.remove();
  }

  function collect() {
    var st = state();
    var root = document.getElementById(OVERLAY_ID);
    if (!root) return;
    root.querySelectorAll('[data-mkdb]').forEach(function (inp) {
      var k = inp.getAttribute('data-mkdb');
      st[k] = k === 'startNumber' ? (Number(inp.value) || 1) : inp.value;
    });
    root.querySelectorAll('[data-mkdb-pages]').forEach(function (inp) {
      var i = Number(inp.getAttribute('data-mkdb-pages'));
      if (st.rows[i]) st.rows[i].pages = Math.max(1, Number(inp.value) || 1);
    });
    root.querySelectorAll('[data-mkdb-date]').forEach(function (inp) {
      var i = Number(inp.getAttribute('data-mkdb-date'));
      if (st.rows[i]) st.rows[i].date = inp.value;
    });
    root.querySelectorAll('[data-mkdb-statement]').forEach(function (inp) {
      var i = Number(inp.getAttribute('data-mkdb-statement'));
      if (st.rows[i]) st.rows[i].statement = inp.value;
    });
  }

  function context() {
    var st = state();
    var c = caseAt(st.index);
    if (!c) return null;
    var p = parties(c);
    var lawyer = '';
    try {
      lawyer = (c.lawyerName || c.responsibleLawyer || c.assignedLawyer || '').toString().trim();
    } catch (e) {}
    if (!lawyer) lawyer = 'هانى شحاته';
    return {
      court: c.court || '', circuit: c.circuit || '', caseType: c.caseType || '',
      number: c.number || '', year: String(st.year || caseYear(c)).trim(),
      sessionDate: c.date || '', clients: p.clients, opponents: p.opponents,
      clientCapacity: String(st.clientCapacity || '').trim(),
      opponentCapacity: String(st.opponentCapacity || '').trim(),
      startNumber: Number(st.startNumber) || 1, lawyer: lawyer, logo: logoUrl()
    };
  }

  function persistCapacities() {
    var st = state();
    var c = caseAt(st.index);
    if (!c) return;
    var changed = false;
    var cc = String(st.clientCapacity || '').trim(), oc = String(st.opponentCapacity || '').trim();
    if ((c.mkDocClientCapacity || '') !== cc) { c.mkDocClientCapacity = cc; changed = true; }
    if ((c.mkDocOpponentCapacity || '') !== oc) { c.mkDocOpponentCapacity = oc; changed = true; }
    if (changed) {
      try { if (typeof save === 'function') { var r = save(); if (r && r.catch) r.catch(function () {}); } } catch (e) {}
    }
  }

  function open(index) {
    var c = caseAt(index);
    if (!c) return;
    if (!canUse()) { alert('توليد حافظة المستندات متاح للمدير ومديرة المكتب فقط.'); return; }
    close();
    var st = state();
    st.index = Number(index);
    st.rows = [];
    st.startNumber = 1;
    st.year = caseYear(c);
    st.clientCapacity = c.mkDocClientCapacity || '';
    st.opponentCapacity = c.mkDocOpponentCapacity || '';
    document.head.insertAdjacentHTML('beforeend', styles());
    var overlay = document.createElement('div');
    overlay.id = OVERLAY_ID;
    overlay.innerHTML = overlayHtml(c, st);
    document.body.appendChild(overlay);
    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) close();
      if (e.target.closest('[data-mkdb-close]')) { close(); return; }
      if (e.target.closest('[data-mkdb-add]')) {
        collect();
        st.rows.push({ pages: 1, date: '', statement: '' });
        var box = document.getElementById('mkdbRows');
        if (box) box.innerHTML = rowsHtml(st);
        return;
      }
      var del = e.target.closest('[data-mkdb-del]');
      if (del) {
        collect();
        st.rows.splice(Number(del.getAttribute('data-mkdb-del')), 1);
        var box2 = document.getElementById('mkdbRows');
        if (box2) box2.innerHTML = rowsHtml(st);
        return;
      }
      if (e.target.closest('[data-mkdb-print]') || e.target.closest('[data-mkdb-word]')) {
        collect();
        var ctx = context();
        if (!ctx) { alert('تعذر قراءة بيانات القضية.'); return; }
        var rows = st.rows.filter(function (r) { return r; });
        if (e.target.closest('[data-mkdb-print]')) {
          printHtml(buildHtml(ctx, rows, false));
        } else {
          var name = 'حافظة مستندات - ' + (ctx.number || 'بدون رقم') + '.doc';
          downloadWord(buildHtml(ctx, rows, true), name);
        }
        persistCapacities();
      }
    });
    var first = overlay.querySelector('[data-mkdb="startNumber"]');
    if (first) first.focus();
  }

  /* ---------- زر شاشة الجلسات ---------- */

  function mount() {
    try {
      if (typeof page === 'undefined' || page !== 'cases') return;
      if (!canUse()) return;
      var actions = document.querySelector('#app .v109-detail-actions');
      if (!actions || actions.querySelector('#mkDocBundleBtn')) return;
      var idx = Number(window.caseCompactSelectedIndex);
      if (!(idx >= 0) || !caseAt(idx)) return;
      var b = document.createElement('button');
      b.type = 'button';
      b.id = 'mkDocBundleBtn';
      b.className = 'btn light';
      b.textContent = '📄 توليد حافظة مستندات';
      b.onclick = function (ev) {
        ev.preventDefault(); ev.stopPropagation();
        open(Number(window.caseCompactSelectedIndex));
      };
      actions.appendChild(b);
    } catch (e) {}
  }

  function install() {
    try {
      var priorRender = window.render;
      if (typeof priorRender === 'function' && !priorRender.__mkDocBundle) {
        var wrapped = function () {
          var out = priorRender.apply(this, arguments);
          try { mount(); } catch (e) {}
          return out;
        };
        wrapped.__mkDocBundle = true;
        window.render = wrapped;
      }
    } catch (e) {}
    try {
      var app = document.getElementById('app');
      if (app && typeof MutationObserver !== 'undefined' && !app.__mkDocBundleWatch) {
        app.__mkDocBundleWatch = true;
        var queued = false;
        new MutationObserver(function () {
          if (queued) return;
          queued = true;
          var run = function () { queued = false; mount(); };
          try { requestAnimationFrame(run); } catch (e) { setTimeout(run, 16); }
        }).observe(app, { childList: true, subtree: true });
      }
    } catch (e) {}
    try { window.MAKTABY_PRO_VERSION = '12.0.0'; } catch (e) {}
    mount();
  }

  window.mkDocBundleOpen = open;
  window.MK_DOCBUNDLE_BUILD = function (index, rows, opts) {
    var st = state();
    var saved = { index: st.index, rows: st.rows, startNumber: st.startNumber, year: st.year, clientCapacity: st.clientCapacity, opponentCapacity: st.opponentCapacity };
    try {
      st.index = Number(index);
      var c = caseAt(st.index);
      if (!c) return '';
      st.startNumber = (opts && opts.startNumber) || 1;
      st.year = (opts && opts.year) || caseYear(c);
      st.clientCapacity = (opts && opts.clientCapacity) || c.mkDocClientCapacity || '';
      st.opponentCapacity = (opts && opts.opponentCapacity) || c.mkDocOpponentCapacity || '';
      var ctx = context();
      return ctx ? buildHtml(ctx, rows || [], !!(opts && opts.word)) : '';
    } finally {
      st.index = saved.index; st.rows = saved.rows; st.startNumber = saved.startNumber; st.year = saved.year;
      st.clientCapacity = saved.clientCapacity; st.opponentCapacity = saved.opponentCapacity;
    }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install);
  else install();
})();
