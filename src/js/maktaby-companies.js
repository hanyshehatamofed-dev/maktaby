/* MAKTABY PRO 10 — قسم «الشركات»: ملف ضريبي + سجل تجاري + إقرارات + أتعاب + يوزر وباسورد.
   - البيانات في جدولين على Supabase: companies (بيانات) و company_credentials (يوزر/باسورد مشفر).
   - الباسورد بيتشفر في المتصفح بـ AES-GCM، والمفتاح مش موجود في قاعدة البيانات خالص:
     بيتولّد من عبارة سرية بيدخلها المدير، وبتفضل في الذاكرة للجلسة بس.
   - الأرباح = الأتعاب المدفوعة − المدفوع للمنظومة، وبتتحسب في القاعدة (عمود generated) مش بالكتابة.
   - مفيش أي تغيير في شاشات تانية. الشاشة بتفتح من زرار في القائمة الجانبية (مدير/مديرة المكتب). */
(function () {
  'use strict';
  if (window.__mkCompaniesV1) return;
  window.__mkCompaniesV1 = true;

  var OV = 'mkCompaniesOverlay';
  /* موقع مصلحة الضرائب المصرية — ثابت هنا في الكود، ومش بيتقرأ من أي بيانات،
     عشان محدش يقدر يخلي الزرار يفتح موقع تصيّد. */
  var TAX_PORTAL_URL = 'https://portal.eta.gov.eg/ar/home';
  var SESSION_KEY = { pass: null };

  function mgr() { try { return typeof canManageOffice === 'function' && canManageOffice(); } catch (e) { return false; } }
  function admin() { try { return typeof isAdmin === 'function' && isAdmin(); } catch (e) { return false; } }
  /* مفتاح صلاحية منفصل للأتعاب والأرباح. دلوقتي أدمن بس.
     لما هاني يقرر إن مديرة المكتب تشوفها كمان: غيّر القيمة دي لـ true وبس — مفيش أي إعادة بناء. */
  var MONEY_VISIBLE_TO_MANAGER = false;
  function canSeeMoney() {
    /* نفس قاعدة التطبيق في الأتعاب: صاحب الأتعاب (canFees) لو موجود، وإلا الأدمن. */
    try { if (typeof canFees === 'function') return canFees() || (MONEY_VISIBLE_TO_MANAGER && mgr()); } catch (e) {}
    return admin() || (MONEY_VISIBLE_TO_MANAGER && mgr());
  }
  function X(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function money(v) {
    var n = Number(v || 0);
    if (!isFinite(n)) n = 0;
    return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function numOrNull(v) {
    var s = String(v == null ? '' : v).replace(/[,٬\s]/g, '');
    if (!s) return 0;
    var n = Number(s);
    return isFinite(n) ? n : null;
  }
  function dmy(v) {
    var s = String(v || '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return s || '—';
    return Number(s.slice(8, 10)) + '/' + Number(s.slice(5, 7)) + '/' + s.slice(0, 4);
  }

  /* ---------- التشفير ---------- */
  function b64(u8) { var s = ''; for (var i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]); return btoa(s); }
  function unb64(s) { var bin = atob(String(s || '')); var u8 = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); return u8; }

  function subtle() {
    var c = (typeof crypto !== 'undefined' && crypto.subtle) ? crypto : null;
    if (!c) throw new Error('المتصفح لا يدعم التشفير. استخدم Chrome أو Edge حديث.');
    return c.subtle;
  }

  function deriveKey(passphrase, salt) {
    var enc = new TextEncoder();
    return subtle().importKey('raw', enc.encode(passphrase), { name: 'PBKDF2' }, false, ['deriveKey'])
      .then(function (base) {
        return subtle().deriveKey(
          { name: 'PBKDF2', salt: salt, iterations: 200000, hash: 'SHA-256' },
          base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']
        );
      });
  }

  function encryptPass(passphrase, plain) {
    var salt = crypto.getRandomValues(new Uint8Array(16));
    var iv = crypto.getRandomValues(new Uint8Array(12));
    return deriveKey(passphrase, salt).then(function (key) {
      return subtle().encrypt({ name: 'AES-GCM', iv: iv }, key, new TextEncoder().encode(plain));
    }).then(function (ct) {
      return 'v1.' + b64(salt) + '.' + b64(iv) + '.' + b64(new Uint8Array(ct));
    });
  }

  function decryptPass(passphrase, blob) {
    var parts = String(blob || '').split('.');
    if (parts.length !== 4 || parts[0] !== 'v1') return Promise.reject(new Error('صيغة التشفير غير معروفة.'));
    var salt = unb64(parts[1]), iv = unb64(parts[2]), ct = unb64(parts[3]);
    return deriveKey(passphrase, salt).then(function (key) {
      return subtle().decrypt({ name: 'AES-GCM', iv: iv }, key, ct);
    }).then(function (buf) { return new TextDecoder().decode(buf); });
  }

  function askPassphrase(confirmIt) {
    if (SESSION_KEY.pass) return Promise.resolve(SESSION_KEY.pass);
    var p = prompt('عبارة سرية لتشفير باسوردات الشركات (بتتخزن في ذاكرتك للجلسة بس، ومش بتتحفظ في البرنامج):\nلو نسيتها الباسوردات القديمة مش هتتقدر تتقري.');
    if (p === null) return Promise.resolve(null);
    if (String(p).length < 8) { alert('العبارة السرية لازم 8 حروف على الأقل.'); return Promise.resolve(null); }
    if (confirmIt) {
      var p2 = prompt('اكتب نفس العبارة السرية تاني للتأكيد:');
      if (p2 !== p) { alert('العبارتين مش متطابقتين.'); return Promise.resolve(null); }
    }
    SESSION_KEY.pass = p;
    return Promise.resolve(p);
  }

  /* ---------- البيانات ---------- */
  var state = { rows: [], creds: {}, search: '', filter: 'all', loading: false };

  function client() {
    if (typeof sb === 'undefined' || !sb || !sb.from) throw new Error('الاتصال بقاعدة البيانات غير جاهز.');
    return sb;
  }

  function load() {
    state.loading = true;
    var q = client().from('companies').select('*').order('name', { ascending: true });
    return q.then(function (r) {
      if (r.error) throw r.error;
      state.rows = Array.isArray(r.data) ? r.data : [];
      if (!mgr()) return null;
      return client().from('company_credentials').select('company_id,username,password_enc').then(function (c) {
        state.creds = {};
        if (!c.error && Array.isArray(c.data)) c.data.forEach(function (x) { state.creds[x.company_id] = x; });
        return null;
      });
    }).then(function () { state.loading = false; }).catch(function (e) {
      state.loading = false;
      throw e;
    });
  }

  function filtered() {
    var q = String(state.search || '').trim().toLowerCase();
    return state.rows.filter(function (r) {
      if (state.filter === 'late') {
        var y = new Date().getFullYear();
        var filed = String(r.return_filed_at || '').slice(0, 4);
        if (filed === String(y)) return false;
      }
      if (state.filter === 'nouser') {
        var c = state.creds[r.id];
        if (c && c.username) return false;
      }
      if (!q) return true;
      var hay = [r.name, r.tax_file_no, r.commercial_register_no, r.notes].join(' ').toLowerCase();
      return hay.indexOf(q) > -1;
    });
  }

  /* ---------- الواجهة ---------- */
  function page() {
    var rows = filtered();
    var totalFees = 0, totalSystem = 0, totalProfit = 0;
    rows.forEach(function (r) {
      totalFees += Number(r.fees_paid || 0);
      totalSystem += Number(r.system_paid || 0);
      totalProfit += Number(r.profit || (Number(r.fees_paid || 0) - Number(r.system_paid || 0)));
    });
    var body = rows.length ? rows.map(function (r) {
      var c = state.creds[r.id] || {};
      var hasPass = !!(c.password_enc);
      return '<tr>' +
        '<td><b>' + X(r.name) + '</b>' + (r.notes ? '<div class="sub" style="font-size:11px">' + X(String(r.notes).slice(0, 60)) + '</div>' : '') + '</td>' +
        '<td>' + X(r.tax_file_no || '—') + '</td>' +
        '<td>' + X(r.commercial_register_no || '—') + '</td>' +
        '<td>' + X(dmy(r.return_filed_at)) + '</td>' +
        (canSeeMoney()
          ? '<td>' + money(r.return_prev_amount) + '</td>' +
            '<td>' + money(r.return_current_amount) + '</td>' +
            '<td>' + money(r.fees_paid) + '</td>' +
            '<td>' + money(r.system_paid) + '</td>' +
            '<td style="font-weight:800;color:' + (Number(r.profit || 0) < 0 ? '#b3261e' : '#1b6e3c') + '">' + money(r.profit) + '</td>'
          : '<td colspan="5" class="sub" style="text-align:center">الأتعاب والأرباح — صلاحية الإدارة</td>') +
        '<td>' + X(c.username || '—') + '</td>' +
        '<td>' + (hasPass ? '<button type="button" class="btn light" data-reveal="' + X(r.id) + '">إظهار</button>' : '<span class="sub">—</span>') + '</td>' +
        '<td style="white-space:nowrap">' +
        '<button type="button" class="btn light" data-portal="' + X(r.id) + '" title="افتح موقع مصلحة الضرائب في تاب جديد">موقع الضرائب ↗</button> ' +
        '<button type="button" class="btn light" data-edit="' + X(r.id) + '">تعديل</button> ' +
        '<button type="button" class="btn danger" data-del="' + X(r.id) + '">حذف</button>' +
        '</td>' +
        '</tr>';
    }).join('') : '<tr><td colspan="12" style="text-align:center;color:#778">لا توجد شركات مسجلة بعد.</td></tr>';

    return '<div class="pagehead" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">' +
      '<div style="flex:1"><h2 style="margin:0">الشركات</h2><div class="sub">ملف ضريبي وسجل تجاري وإقرارات وأتعاب ويوزر وباسورد</div></div>' +
      (admin() ? '<button type="button" class="btn light" data-log>سجل الكشف</button>' : '') +
      '<button type="button" class="btn goldbtn" data-new>+ شركة جديدة</button>' +
      '<button type="button" class="btn light" data-close>إغلاق</button>' +
      '</div>' +
      '<section class="panel" style="margin-top:12px">' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">' +
      '<input type="search" data-search placeholder="بحث بالاسم أو رقم الملف أو السجل" value="' + X(state.search) + '" style="flex:1;min-width:220px;padding:9px 10px;border:1px solid #d8e1eb;border-radius:9px">' +
      '<select data-filter style="padding:9px 10px;border:1px solid #d8e1eb;border-radius:9px">' +
      '<option value="all"' + (state.filter === 'all' ? ' selected' : '') + '>كل الشركات</option>' +
      '<option value="late"' + (state.filter === 'late' ? ' selected' : '') + '>إقرار السنة دي متأخر</option>' +
      '<option value="nouser"' + (state.filter === 'nouser' ? ' selected' : '') + '>بدون يوزر</option>' +
      '</select></div>' +
      '<div style="overflow:auto"><table class="table"><thead><tr>' +
      '<th>الشركة</th><th>الملف الضريبي</th><th>السجل</th><th>تاريخ الإقرار</th>' +
      (canSeeMoney()
        ? '<th>إقرار العام السابق</th><th>إقرار العام الحالي</th><th>الأتعاب المدفوعة</th><th>المدفوع للمنظومة</th><th>الأرباح</th>'
        : '<th colspan="5">المبالغ والأرباح</th>') +
      '<th>اليوزر</th><th>الباسورد</th><th></th>' +
      '</tr></thead><tbody>' + body + '</tbody>' +
      (canSeeMoney()
        ? '<tfoot><tr><th colspan="6" style="text-align:left">الإجمالي (' + rows.length + ' شركة)</th><th>' + money(totalFees) + '</th><th>' + money(totalSystem) + '</th><th>' + money(totalProfit) + '</th><th colspan="3"></th></tr></tfoot>'
        : '') +
      '</table></div>' +
      '<div class="sub" style="margin-top:8px">الأرباح بتتحسب تلقائيًا = الأتعاب المدفوعة − المدفوع للمنظومة. الباسورد بيتحفظ مشفر، وبيتفك بعبارة المكتب السرية — والمدير ومديرة المكتب بس اللي بيشوفوه، وكل كشف بيتسجل في سجل الكشف.</div>' +
      '</section>';
  }

  function shell(inner) {
    var ov = document.getElementById(OV);
    if (!ov) {
      ov = document.createElement('div');
      ov.id = OV;
      ov.dir = 'rtl';
      ov.style.cssText = 'position:fixed;inset:0;z-index:9000;background:#f5f6f8;overflow:auto;padding:18px';
      document.body.appendChild(ov);
    }
    ov.innerHTML = inner;
    return ov;
  }

  function render() {
    var ov = shell('<div class="sub">جارٍ التحميل…</div>');
    load().then(function () {
      ov.innerHTML = page();
      bind(ov);
    }).catch(function (e) {
      ov.innerHTML = '<div class="panel" style="padding:16px"><b>تعذر تحميل الشركات</b><div class="sub" style="margin-top:6px">' +
        X((e && (e.message || e.error_description)) || e) + '</div>' +
        '<div class="sub" style="margin-top:6px">لو دي أول مرة، شغّل سكربت <b>supabase/sql/2027-01-01-companies.sql</b> في Supabase مرة واحدة (وفيه ملف rollback جنبه).</div>' +
        '<div style="margin-top:10px"><button type="button" class="btn light" data-close>إغلاق</button> ' +
        '<button type="button" class="btn goldbtn" data-retry>إعادة المحاولة</button></div></div>';
      bind(ov);
    });
  }

  function bind(ov) {
    var close = ov.querySelector('[data-close]');
    if (close) close.onclick = closePanel;
    var retry = ov.querySelector('[data-retry]');
    if (retry) retry.onclick = render;
    var lg = ov.querySelector('[data-log]');
    if (lg) lg.onclick = showLog;
    var nw = ov.querySelector('[data-new]');
    if (nw) nw.onclick = function () { form(null); };
    var s = ov.querySelector('[data-search]');
    if (s) {
      s.oninput = function () { state.search = s.value; var pos = s.selectionStart; render(); var n = document.querySelector('#' + OV + ' [data-search]'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) {} } };
    }
    var f = ov.querySelector('[data-filter]');
    if (f) f.onchange = function () { state.filter = f.value; render(); };
    ov.querySelectorAll('[data-edit]').forEach(function (b) {
      b.onclick = function () { form(b.getAttribute('data-edit')); };
    });
    ov.querySelectorAll('[data-del]').forEach(function (b) {
      b.onclick = function () { remove(b.getAttribute('data-del')); };
    });
    ov.querySelectorAll('[data-reveal]').forEach(function (b) {
      b.onclick = function () { reveal(b.getAttribute('data-reveal')); };
    });
    ov.querySelectorAll('[data-portal]').forEach(function (b) {
      b.onclick = function () { openTaxPortal(); };
    });
  }

  /* ---------- سجل الكشف (أدمن بس) ---------- */
  function showLog() {
    if (!admin()) return;
    var ov = shell('<div class="sub">جارٍ تحميل السجل…</div>');
    client().from('company_credential_access_log')
      .select('company_id,user_name,action,ok,created_at')
      .order('created_at', { ascending: false })
      .limit(100)
      .then(function (res) {
        if (res.error) throw res.error;
        var byId = {};
        state.rows.forEach(function (r) { byId[String(r.id)] = r.name; });
        var list = res.data || [];
        var body = list.length ? list.map(function (g) {
          var d = new Date(g.created_at);
          var when = isNaN(d.getTime()) ? String(g.created_at || '') :
            (d.toLocaleDateString('ar-EG') + ' ' + d.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }));
          return '<tr><td>' + X(when) + '</td><td>' + X(g.user_name || '—') + '</td><td>' + X(byId[String(g.company_id)] || '—') + '</td>' +
            '<td>' + (!g.ok ? 'محاولة فاشلة' : (g.action === 'copy' ? 'نسخ' : 'كشف')) + '</td></tr>';
        }).join('') : '<tr><td colspan="4" style="text-align:center;color:#778">مفيش عمليات كشف لسه.</td></tr>';
        ov.innerHTML = '<div class="pagehead" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">' +
          '<div style="flex:1"><h2 style="margin:0">سجل الكشف</h2><div class="sub">مين كشف باسورد أنهي شركة وامتى — آخر 100 عملية</div></div>' +
          '<button type="button" class="btn light" data-back>رجوع</button></div>' +
          '<section class="panel" style="margin-top:12px"><div style="overflow:auto"><table class="table">' +
          '<thead><tr><th>الوقت</th><th>المستخدم</th><th>الشركة</th><th>العملية</th></tr></thead>' +
          '<tbody>' + body + '</tbody></table></div></section>';
        var back = ov.querySelector('[data-back]');
        if (back) back.onclick = render;
      })
      .catch(function (e) {
        ov.innerHTML = '<div class="panel" style="padding:16px"><b>تعذر تحميل السجل</b><div class="sub" style="margin-top:6px">' +
          X((e && (e.message || e.error_description)) || e) + '</div>' +
          '<div style="margin-top:10px"><button type="button" class="btn light" data-back>رجوع</button></div></div>';
        var back = ov.querySelector('[data-back]');
        if (back) back.onclick = render;
      });
  }

  function closePanel() {
    var ov = document.getElementById(OV);
    if (ov) ov.remove();
  }

  /* ---------- الفورم ---------- */
  function form(id) {
    var row = id ? state.rows.filter(function (r) { return String(r.id) === String(id); })[0] : null;
    var cred = row ? (state.creds[row.id] || {}) : {};
    var isNew = !row;
    var html = '<div class="panel" style="max-width:820px;margin:0 auto;padding:16px">' +
      '<h3 style="margin:0 0 12px">' + (isNew ? 'شركة جديدة' : 'تعديل: ' + X(row.name)) + '</h3>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">' +
      field('name', 'اسم الشركة', row && row.name, 'text', true) +
      field('tax_file_no', 'رقم الملف الضريبي', row && row.tax_file_no) +
      field('commercial_register_no', 'رقم السجل التجاري', row && row.commercial_register_no) +
      field('return_filed_at', 'تاريخ تقديم الإقرار الضريبي', row && String(row.return_filed_at || '').slice(0, 10), 'date') +
      (canSeeMoney()
        ? field('return_prev_amount', 'قيمة إقرار العام السابق', row && row.return_prev_amount, 'number') +
          field('return_current_amount', 'قيمة إقرار العام الحالي', row && row.return_current_amount, 'number') +
          field('fees_paid', 'الأتعاب المدفوعة (من العميل)', row && row.fees_paid, 'number') +
          field('system_paid', 'المدفوع للمنظومة (للضرائب)', row && row.system_paid, 'number')
        : '') +
      '<label style="grid-column:1/-1;display:flex;flex-direction:column;gap:5px"><span style="font-weight:700;font-size:12.5px">ملاحظات</span>' +
      '<textarea data-f="notes" rows="2" style="padding:9px 10px;border:1px solid #d8e1eb;border-radius:9px">' + X(row && row.notes || '') + '</textarea></label>' +
      field('username', 'يوزر نيم', cred.username || '') +
      '<label style="display:flex;flex-direction:column;gap:5px"><span style="font-weight:700;font-size:12.5px">باسورد</span>' +
      '<input data-f="password" type="password" autocomplete="new-password" placeholder="' + (cred.password_enc ? 'محفوظ — اكتب واحد جديد لو عايز تغيّره' : 'اكتب الباسورد') + '" style="padding:9px 10px;border:1px solid #d8e1eb;border-radius:9px"></label>' +
      '</div>' +
      (canSeeMoney() ? '<div style="margin-top:12px;padding:10px;border-radius:10px;background:#f6f8fb;font-weight:700">الأرباح: <span data-profit style="color:#1b6e3c">0.00</span></div>' : '') +
      '<div style="display:flex;gap:8px;margin-top:14px;flex-wrap:wrap">' +
      '<button type="button" class="btn goldbtn" data-save>حفظ</button>' +
      '<button type="button" class="btn light" data-cancel>إلغاء</button>' +
      '</div></div>';
    var ov = shell(html);
    var fees = ov.querySelector('[data-f="fees_paid"]');
    var sys = ov.querySelector('[data-f="system_paid"]');
    var out = ov.querySelector('[data-profit]');
    function recalc() {
      if (!fees || !sys || !out) return;
      var v = (Number(fees.value || 0) - Number(sys.value || 0)) || 0;
      out.textContent = v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      out.style.color = v < 0 ? '#b3261e' : '#1b6e3c';
    }
    if (fees && sys) { fees.oninput = recalc; sys.oninput = recalc; recalc(); }
    ov.querySelector('[data-cancel]').onclick = render;
    ov.querySelector('[data-save]').onclick = function () { save(ov, row); };
  }

  function field(key, label, value, type, required) {
    return '<label style="display:flex;flex-direction:column;gap:5px"><span style="font-weight:700;font-size:12.5px">' + X(label) + (required ? ' *' : '') + '</span>' +
      '<input data-f="' + key + '" type="' + (type || 'text') + '"' + (type === 'number' ? ' inputmode="decimal" step="0.01"' : '') +
      ' value="' + X(value == null ? '' : value) + '" style="padding:9px 10px;border:1px solid #d8e1eb;border-radius:9px"></label>';
  }

  function save(ov, row) {
    var get = function (k) { var el = ov.querySelector('[data-f="' + k + '"]'); return el ? String(el.value || '').trim() : ''; };
    var name = get('name');
    if (!name) { alert('اسم الشركة مطلوب.'); return; }
    var fees = numOrNull(get('fees_paid')), sys = numOrNull(get('system_paid'));
    var prev = numOrNull(get('return_prev_amount')), cur = numOrNull(get('return_current_amount'));
    if (canSeeMoney() && (fees === null || sys === null || prev === null || cur === null)) { alert('المبالغ لازم تكون أرقام.'); return; }
    var payload = {
      name: name,
      tax_file_no: get('tax_file_no') || null,
      commercial_register_no: get('commercial_register_no') || null,
      return_filed_at: get('return_filed_at') || null,
      notes: get('notes') || null
    };
    /* المبالغ بتتكتب بس لو الحساب ده شايفها — غير كده نسيب قيم القاعدة زي ما هي. */
    if (canSeeMoney()) {
      payload.return_prev_amount = prev;
      payload.return_current_amount = cur;
      payload.fees_paid = fees;
      payload.system_paid = sys;
    }
    var pass = get('password');
    var username = get('username');
    var btn = ov.querySelector('[data-save]');
    btn.disabled = true;
    btn.textContent = 'جارٍ الحفظ…';

    var writeCred = function (companyId) {
      if (!mgr()) return Promise.resolve();
      if (!pass && !username && !(state.creds[companyId] && (state.creds[companyId].password_enc || state.creds[companyId].username))) return Promise.resolve();
      var finish = function (enc) {
        var rowPayload = { company_id: companyId, username: username || null };
        if (enc) rowPayload.password_enc = enc;
        return client().from('company_credentials').upsert(rowPayload, { onConflict: 'company_id' }).then(function (r) {
          if (r.error) throw r.error;
        });
      };
      if (!pass) return finish(null);
      return askPassphrase(!state.creds[companyId] || !state.creds[companyId].password_enc).then(function (phrase) {
        if (!phrase) throw new Error('من غير العبارة السرية مينفعش نحفظ الباسورد.');
        return encryptPass(phrase, pass).then(finish);
      });
    };

    var writeCompany = row
      ? client().from('companies').update(payload).eq('id', row.id).then(function (r) { if (r.error) throw r.error; return row.id; })
      : client().from('companies').insert(payload).select('id').single().then(function (r) { if (r.error) throw r.error; return r.data.id; });

    writeCompany.then(function (id) { return writeCred(id); })
      .then(function () { render(); })
      .catch(function (e) {
        btn.disabled = false;
        btn.textContent = 'حفظ';
        alert('تعذر الحفظ: ' + ((e && (e.message || e.error_description)) || e));
      });
  }

  function remove(id) {
    var row = state.rows.filter(function (r) { return String(r.id) === String(id); })[0];
    if (!row) return;
    if (!confirm('حذف «' + row.name + '» نهائيًا؟ (بيتمسح معاها اليوزر والباسورد)')) return;
    client().from('companies').delete().eq('id', id).then(function (r) {
      if (r.error) throw r.error;
      render();
    }).catch(function (e) {
      alert('تعذر الحذف: ' + ((e && (e.message || e.error_description)) || e));
    });
  }

  function logAccess(companyId, ok, action) {
    try {
      client().from('company_credential_access_log').insert({
        company_id: companyId,
        user_id: (typeof currentUser !== 'undefined' && currentUser && currentUser.id) || null,
        user_name: (typeof currentUser !== 'undefined' && currentUser && (currentUser.name || currentUser.full_name || currentUser.email)) || 'غير معروف',
        action: action || 'reveal',
        ok: !!ok
      }).then(function (r) { if (r && r.error) console.warn('mk companies log', r.error.message); });
    } catch (e) { console.warn('mk companies log', e); }
  }

  function copyText(text) {
    var done = function () { return Promise.resolve(true); };
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        return navigator.clipboard.writeText(text).then(done).catch(function () { return legacyCopy(text); });
      }
    } catch (e) {}
    return Promise.resolve(legacyCopy(text));
  }
  function legacyCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', 'readonly');
      ta.style.cssText = 'position:fixed;top:-1000px;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return !!ok;
    } catch (e) { return false; }
  }
  function openTaxPortal() {
    try { window.open(TAX_PORTAL_URL, '_blank', 'noopener,noreferrer'); } catch (e) { console.warn('mk companies portal', e); }
  }

  function reveal(id) {
    if (!mgr()) return;
    var cred = state.creds[id];
    if (!cred || !cred.password_enc) { alert('مفيش باسورد محفوظ للشركة دي.'); return; }
    askPassphrase(false).then(function (phrase) {
      if (!phrase) return;
      return decryptPass(phrase, cred.password_enc).then(function (plain) {
        logAccess(id, true);
        var ov = shell('<div class="panel" style="max-width:560px;margin:40px auto;padding:18px">' +
          '<h3 style="margin:0 0 10px">بيانات الدخول</h3>' +
          '<div style="margin-bottom:8px"><b>اليوزر:</b> ' + X(cred.username || '—') + '</div>' +
          '<div style="display:flex;gap:8px;align-items:center"><b>الباسورد:</b>' +
          '<input data-plain readonly value="' + X(plain) + '" style="flex:1;padding:9px 10px;border:1px solid #d8e1eb;border-radius:9px">' +
          '</div>' +
          '<div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap">' +
          '<button type="button" class="btn light" data-copy-user>انسخ اليوزر</button>' +
          '<button type="button" class="btn light" data-copy-pass>انسخ الباسورد</button>' +
          '<button type="button" class="btn goldbtn" data-open-portal>افتح موقع الضرائب</button>' +
          '</div>' +
          '<div data-copied class="sub" style="margin-top:10px;display:none"></div>' +
          '<div class="sub" style="margin-top:8px">الشاشة دي مقفولة بعد 30 ثانية. البرنامج بينسخ بس — مفيش أي بيانات بتتكتب في موقع الضرائب تلقائيًا.</div>' +
          '<div style="margin-top:12px"><button type="button" class="btn light" data-cancel>إغلاق</button></div></div>');
        var inp = ov.querySelector('[data-plain]');
        var note = ov.querySelector('[data-copied]');
        function say(msg, ok) {
          if (!note) return;
          note.textContent = msg;
          note.style.display = 'block';
          note.style.color = ok ? '#1b6e3c' : '#b3261e';
          note.style.fontWeight = '700';
        }
        function copyField(kind, value) {
          return copyText(String(value || '')).then(function (ok) {
            logAccess(id, ok, 'copy');
            if (ok) say('✔ اتنسخ ' + (kind === 'user' ? 'اليوزر' : 'الباسورد') + ' — الصقه في موقع الضرائب (Ctrl+V أو ضغطة طويلة).', true);
            else say('تعذر النسخ — حدد النص وانسخه يدوي.', false);
          });
        }
        var cu = ov.querySelector('[data-copy-user]');
        var cp = ov.querySelector('[data-copy-pass]');
        var op = ov.querySelector('[data-open-portal]');
        if (cu) cu.onclick = function () { copyField('user', cred.username || ''); };
        if (cp) cp.onclick = function () { copyField('pass', plain); };
        if (op) op.onclick = openTaxPortal;
        if (inp) { try { inp.focus(); inp.select(); } catch (e) {} }
        ov.querySelector('[data-cancel]').onclick = render;
        setTimeout(function () { var el = document.getElementById(OV); if (el && el.querySelector('[data-plain]')) render(); }, 30000);
      });
    }).catch(function (e) {
      logAccess(id, false);
      alert('تعذر فك التشفير: ' + ((e && e.message) || e) + '\nغالبًا العبارة السرية غلط.');
    });
  }

  /* ---------- الزر في القائمة ---------- */
  function nav() {
    try {
      var n = document.getElementById('nav');
      if (!n || typeof currentUser === 'undefined' || !currentUser) return;
      var b = n.querySelector('[data-mk="companies"]');
      if (!mgr()) { if (b) b.remove(); return; }
      if (!b) {
        b = document.createElement('button');
        b.type = 'button';
        b.dataset.mk = 'companies';
        b.textContent = 'الشركات';
        b.onclick = function (ev) { ev.stopPropagation(); open(); };
        n.appendChild(b);
      }
    } catch (e) { console.warn('mk companies nav', e); }
  }

  function open() {
    if (!mgr()) { alert('قسم الشركات متاح للمدير أو مديرة المكتب.'); return; }
    render();
  }

  window.mkCompaniesOpen = open;
  window.mkCompaniesEncrypt = encryptPass;
  window.mkCompaniesDecrypt = decryptPass;
  window.mkCompaniesResetPassphrase = function () { SESSION_KEY.pass = null; };
  /* نقاط اختبار (زي باقي الموديولات) */
  window.mkCompaniesPage = page;
  window.mkCompaniesCanSeeMoney = canSeeMoney;
  window.mkCompaniesLogAccess = logAccess;
  window.mkCompaniesOpenPortal = openTaxPortal;
  window.mkCompaniesCopyText = copyText;
  window.mkCompaniesPortalUrl = function () { return TAX_PORTAL_URL; };
  window.mkCompaniesState = state;

  window.__mkAfterRenderExtras = window.__mkAfterRenderExtras || [];
  window.__mkAfterRenderExtras.push(nav);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', nav, { once: true });
  else nav();
})();
