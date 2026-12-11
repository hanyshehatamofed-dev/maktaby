/* MAKTABY — قراءة صورة البطاقة أو التوكيل على الجهاز نفسه (بدون إرسال الصورة أو النص لأي جهة).
   تمريرة أولى بالعربي تقرأ النص ومواضع الكلمات، ثم تمريرة أرقام (إنجليزي + أرقام فقط) على شريط
   كل رقم (القومي/المسلسل/رقم التوكيل/السنة) بعد تكبيره، والنتيجة تُكتب في الفورم لمراجعتها قبل الحفظ.
   الزرار بيتعلق على الفورم أول ما يظهر في الصفحة (فورم العميل المحتمل وفورم التوكيل في النافذة). */
(() => {
  'use strict';
  if (window.__mkOcr) return;
  window.__mkOcr = true;
  const CDN = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/';
  const AR = { '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9' };
  const N = v => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
  const digits = v => String(v || '').replace(/[٠-٩]/g, d => AR[d]).replace(/[^\d]/g, '');

  let libPromise = null;
  function loadLib() {
    if (window.Tesseract) return Promise.resolve(window.Tesseract);
    if (libPromise) return libPromise;
    libPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = CDN + 'tesseract.min.js';
      s.onload = () => (window.Tesseract ? resolve(window.Tesseract) : reject(new Error('محرك القراءة لم يُحمَّل.')));
      s.onerror = () => reject(new Error('تعذر تحميل محرك القراءة. يلزم اتصال بالإنترنت مرة واحدة فقط لتحميله.'));
      document.head.appendChild(s);
    });
    return libPromise;
  }
  function collectWords(data) {
    let w = data.words || [];
    if (!w.length && data.blocks) { w = []; (data.blocks || []).forEach(b => (b.paragraphs || []).forEach(p => (p.lines || []).forEach(l => (l.words || []).forEach(x => w.push(x))))); }
    return w.filter(x => x && x.text && x.bbox).map(x => ({ t: N(x.text), b: x.bbox }));
  }

  /* ---------- استخراج الحقول (منطق نقي قابل للاختبار) ---------- */
  function valueAfterLabel(text, labels) {
    for (const line of String(text || '').split('\n').map(l => N(l))) {
      for (const lab of labels) {
        const i = line.indexOf(lab);
        if (i >= 0) { const v = line.slice(i + lab.length).replace(/^[:\s\-–—]+/, '').trim(); if (v) return v; }
      }
    }
    return '';
  }
  function cleanName(v) {
    let s = N(v).replace(/[|]+/g, '');
    s = s.replace(/^[^\u0621-\u064AA-Za-z]+/, '');
    s = s.replace(/^(لا|ل|ا)[\s\]\/\-:.]+/, '');
    s = s.replace(/^(السيد|السيدة)\s*[\/]?\s*/, '');
    s = s.replace(/\s*(المقيم|المقيمة)\s+في.*$/, '');
    return s.trim();
  }
  function afterSir(text, labelRe) {
    for (const line of String(text || '').split('\n').map(l => N(l))) {
      if (!labelRe.test(line)) continue;
      const i = line.indexOf('السيد');
      return cleanName(i >= 0 ? line.slice(i + 5) : line.slice(Math.max(0, line.search(labelRe)) + 1));
    }
    return '';
  }
  function looksLikeName(v) {
    const s = N(v);
    if (s.length < 6 || s.length > 60) return false;
    const letters = s.replace(/\s/g, '');
    return (s.match(/[\u0621-\u064A]/g) || []).length >= letters.length * 0.8 && s.split(/\s+/).length >= 2;
  }
  function digitStrip(words, labelRe, count) {
    const lab = words.find(w => labelRe.test(w.t));
    if (!lab) return null;
    const h = Math.max(10, lab.b.y1 - lab.b.y0);
    const x1 = lab.b.x0 - Math.max(4, Math.round(h * 0.06));
    return { x0: Math.max(0, x1 - Math.round(h * (count || 14) * 0.72)), y0: Math.max(0, lab.b.y0 - Math.round(h * 0.35)), x1, y1: lab.b.y1 + Math.round(h * 0.35) };
  }
  function validNid(n) {
    if (!/^\d{14}$/.test(n)) return false;
    const c = +n[0], mm = +n.slice(3, 5), dd = +n.slice(5, 7), gov = +n.slice(7, 9);
    if (c !== 2 && c !== 3) return false;
    if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return false;
    return (gov >= 1 && gov <= 35) || gov === 88;
  }
  function nidBirth(n) { return validNid(n) ? ((+n[0] === 2 ? 1900 : 2000) + (+n.slice(1, 3))) + '-' + n.slice(3, 5) + '-' + n.slice(5, 7) : ''; }
  function extractId(text, d) {
    const name = cleanName(valueAfterLabel(text, ['الاسم:', 'الاسم']));
    const address = valueAfterLabel(text, ['العنوان:', 'العنوان']);
    const serial = d.serial || digits(valueAfterLabel(text, ['المسلسل:', 'المسلسل']));
    return {
      name: looksLikeName(name) ? name : '',
      address: address && address.length > 4 ? address : '',
      national_id: validNid(d.nid || '') ? d.nid : '',
      birth_date: nidBirth(d.nid || ''),
      serial: /^\d{6,8}$/.test(serial) ? serial : ''
    };
  }
  function extractPoa(text, d) {
    const office = cleanName(valueAfterLabel(text, ['مكتب توثيق', 'مكتب توثيق ']));
    const poaLine = valueAfterLabel(text, ['توكيل رقم', 'توكيل رقم ']);
    const m = /(\d{1,6})\s*لسنة\s*(\d{4})/.exec(poaLine || '') || /(\d{1,6})/.exec(poaLine || '');
    const serial = d.serial || digits(valueAfterLabel(text, ['المسلسل:', 'المسلسل']));
    const principal = afterSir(text, /حضر/);
    const agent = afterSir(text, /(أناب|اناب)/);
    return {
      office: office && office.length > 1 && office.length < 40 ? office : '',
      poaNumber: d.poaNumber || (m ? m[1] : ''),
      year: d.year || (m && m[2] ? m[2] : ''),
      serial: /^\d{4,8}$/.test(serial) ? serial : '',
      principal: looksLikeName(principal) ? principal : '',
      agent: looksLikeName(agent) ? agent : ''
    };
  }
  window.__mkOcrExtract = (text, words, kind, digitsRead) => (kind === 'poa' ? extractPoa(text, digitsRead || {}) : extractId(text, digitsRead || {}));
  window.__mkOcrDigitStrip = digitStrip;
  window.__mkOcrValidNid = validNid;

  /* ---------- قراءة الصورة ---------- */
  async function toImage(file) {
    const url = URL.createObjectURL(file);
    try {
      return await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('الصورة غير مقروءة.')); i.src = url; });
    } finally { setTimeout(() => URL.revokeObjectURL(url), 4000); }
  }
  function cropCanvas(img, box, scale) {
    const s = scale || 3;
    const w = Math.max(1, Math.round((box.x1 - box.x0) * s)), h = Math.max(1, Math.round((box.y1 - box.y0) * s));
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, box.x0, box.y0, box.x1 - box.x0, box.y1 - box.y0, 0, 0, w, h);
    try {
      const id = ctx.getImageData(0, 0, w, h), d = id.data;
      let lo = 255, hi = 0;
      for (let i = 0; i < d.length; i += 4) { const v = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000; if (v < lo) lo = v; if (v > hi) hi = v; }
      const rng = Math.max(1, hi - lo);
      for (let i = 0; i < d.length; i += 4) {
        const v = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000;
        const o = Math.round(((v - lo) / rng) * 255);
        d[i] = d[i + 1] = d[i + 2] = o;
      }
      ctx.putImageData(id, 0, 0);
    } catch (e) { /* الصورة محلية: لا يوجد قيد CORS */ }
    return c;
  }
  const PHASES = {
    'loading tesseract core': ['بينزّل محرك القراءة', 3, 35],
    'initializing tesseract': ['بيجهّز المحرك', 35, 40],
    'loading language traineddata': ['بينزّل ملفات القراءة (عربي/إنجليزي)', 40, 78],
    'initializing api': ['بيجهّز القراءة', 78, 88],
    'recognizing text': ['بيقرأ الصورة', 88, 100]
  };
  async function readImage(file, kind, onStep) {
    const T = await loadLib();
    const img = await toImage(file);
    const worker = await T.createWorker('ara', 1, { logger: m => { const ph = m && PHASES[m.status]; if (ph && onStep) onStep(ph[0], Math.round(ph[1] + (ph[2] - ph[1]) * (m.progress || 0))); } });
    const digitsRead = {};
    let text = '', words = [];
    try {
      const { data } = await worker.recognize(img, {}, { blocks: true });
      text = data.text || ''; words = collectWords(data);
      const want = kind === 'poa'
        ? [['poaNumber', /رقم/, 6], ['year', /لسنة/, 4], ['serial', /المسلسل/, 8]]
        : [['nid', /القوم/, 14], ['serial', /المسلسل/, 8]];
      await worker.reinitialize('eng', 1);
      await worker.setParameters({ tessedit_char_whitelist: '0123456789', tessedit_pageseg_mode: '7' });
      for (let i = 0; i < want.length; i++) {
        const [key, re, count] = want[i];
        const strip = digitStrip(words, re, count);
        if (!strip) continue;
        if (onStep) onStep('بيقرأ الأرقام', 88 + Math.round(((i + 1) / want.length) * 10));
        const r = await worker.recognize(cropCanvas(img, strip, 3));
        const got = digits(r.data && r.data.text);
        if (got) digitsRead[key] = got;
      }
    } finally { try { await worker.terminate(); } catch (e) { /* ignore */ } }
    if (onStep) onStep(100);
    return { text, words, digitsRead };
  }

  /* ---------- الكتابة في الفورم ---------- */
  const LABELS = { name: 'الاسم', address: 'العنوان', national_id: 'الرقم القومي', birth_date: 'تاريخ الميلاد', serial: 'الرقم المسلسل', office: 'مكتب التوثيق', poaNumber: 'رقم التوكيل', year: 'سنة التوكيل', principal: 'الموكِّل', agent: 'الوكيل' };
  const el = (form, name) => (form.elements && form.elements.namedItem(name)) || form.querySelector('[name="' + name + '"]');
  function setField(form, name, v) { if (!v) return; const x = el(form, name); if (x) { x.value = v; x.dispatchEvent(new Event('input', { bubbles: true })); x.dispatchEvent(new Event('change', { bubbles: true })); } }
  function applyFields(kind, f) {
    if (kind === 'poa') {
      const form = document.getElementById('maktabyPoaFormV11');
      if (!form) return alert('افتح نافذة التوكيل الأول.');
      setField(form, 'poaNumber', f.poaNumber); setField(form, 'serial', f.serial); setField(form, 'year', f.year);
      setField(form, 'office', f.office); setField(form, 'name', f.principal);
      form.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    const form = document.getElementById('crmLeadForm');
    if (!form) return alert('افتح فورم العميل المحتمل الأول.');
    setField(form, 'client_name', f.name); setField(form, 'national_id', f.national_id); setField(form, 'address', f.address);
    form.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  function status(msg, pct, sub) {
    let b = document.getElementById('mkOcrStatus');
    if (!b) {
      b = document.createElement('div');
      b.id = 'mkOcrStatus';
      b.dir = 'rtl';
      b.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:2147482300;background:#0f2f52;color:#fff;border-radius:10px;padding:10px 14px;font-size:13px;line-height:1.7;box-shadow:0 8px 24px #0004;max-width:min(88vw,340px)';
      document.body.appendChild(b);
    }
    b.textContent = '';
    const a = document.createElement('div');
    a.textContent = msg + (typeof pct === 'number' ? ' — ' + pct + '%' : '');
    b.appendChild(a);
    if (sub) { const s = document.createElement('div'); s.style.cssText = 'font-size:11px;opacity:.85;margin-top:2px'; s.textContent = sub; b.appendChild(s); }
    if (pct === 100) setTimeout(() => { if (b && b.parentNode) b.remove(); }, 2500);
  }
  async function start(file, kind) {
    if (!file) return;
    if (!/^image\//.test(file.type || '') && !/\.(jpe?g|png|webp)$/i.test(file.name || '')) return alert('اختر صورة (JPG أو PNG).');
    const t0 = Date.now();
    const tick = (label, pct) => status(label, pct, Math.round((Date.now() - t0) / 1000) + ' ثانية'
      + (pct < 88 ? ' · أول مرة بتنزّل ملفات القراءة (حوالي ٤ ميجا) وبتتخزن على الجهاز بعد كده' : ''));
    tick('بنجهّز القراءة', 0);
    try {
      const { text, words, digitsRead } = await readImage(file, kind, tick);
      const fields = window.__mkOcrExtract(text, words, kind, digitsRead);
      const ms = Date.now() - t0;
      const got = Object.keys(fields).filter(k => fields[k]);
      const miss = Object.keys(fields).filter(k => !fields[k]);
      console.info('[MAKTABY ocr]', kind, ms + 'ms', fields);
      status('خلصت في ' + (ms / 1000).toFixed(1) + ' ثانية', 100);
      const msg = 'اتقرأ على الجهاز: ' + (got.map(k => LABELS[k]).join('، ') || 'لا شيء')
        + (miss.length ? '\n\nمحتاج تكتبه بإيدك: ' + miss.map(k => LABELS[k]).join('، ') : '')
        + '\n\nتحب أكتب اللي اتقرأ في الفورم؟';
      if (confirm(msg)) applyFields(kind, fields);
    } catch (e) {
      status('تعذرت القراءة', 100);
      alert('تعذرت قراءة الصورة: ' + (e && e.message || e));
    }
  }
   تمريرة أولى بالعربي تقرأ النص ومواضع الكلمات، ثم تمريرة أرقام (إنجليزي + أرقام فقط) على شريط
   كل رقم (القومي/المسلسل/رقم التوكيل/السنة) بعد تكبيره، والنتيجة تُكتب في الفورم لمراجعتها قبل الحفظ.
   الزرار بيتعلق على الفورم أول ما يظهر في الصفحة (فورم العميل المحتمل وفورم التوكيل في النافذة). */
(() => {
  'use strict';
  if (window.__mkOcr) return;
  window.__mkOcr = true;
  const CDN = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/';
  const AR = { '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9' };
  const N = v => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
  const digits = v => String(v || '').replace(/[٠-٩]/g, d => AR[d]).replace(/[^\d]/g, '');

  let libPromise = null;
  function loadLib() {
    if (window.Tesseract) return Promise.resolve(window.Tesseract);
    if (libPromise) return libPromise;
    libPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = CDN + 'tesseract.min.js';
      s.onload = () => (window.Tesseract ? resolve(window.Tesseract) : reject(new Error('محرك القراءة لم يُحمَّل.')));
      s.onerror = () => reject(new Error('تعذر تحميل محرك القراءة. يلزم اتصال بالإنترنت مرة واحدة فقط لتحميله.'));
      document.head.appendChild(s);
    });
    return libPromise;
  }
  function collectWords(data) {
    let w = data.words || [];
    if (!w.length && data.blocks) { w = []; (data.blocks || []).forEach(b => (b.paragraphs || []).forEach(p => (p.lines || []).forEach(l => (l.words || []).forEach(x => w.push(x))))); }
    return w.filter(x => x && x.text && x.bbox).map(x => ({ t: N(x.text), b: x.bbox }));
  }

  /* ---------- استخراج الحقول (منطق نقي قابل للاختبار) ---------- */
  function valueAfterLabel(text, labels) {
    for (const line of String(text || '').split('\n').map(l => N(l))) {
      for (const lab of labels) {
        const i = line.indexOf(lab);
        if (i >= 0) { const v = line.slice(i + lab.length).replace(/^[:\s\-–—]+/, '').trim(); if (v) return v; }
      }
    }
    return '';
  }
  function cleanName(v) {
    let s = N(v).replace(/[|]+/g, '');
    s = s.replace(/^[^\u0621-\u064AA-Za-z]+/, '');
    s = s.replace(/^(لا|ل|ا)[\s\]\/\-:.]+/, '');
    s = s.replace(/^(السيد|السيدة)\s*[\/]?\s*/, '');
    s = s.replace(/\s*(المقيم|المقيمة)\s+في.*$/, '');
    return s.trim();
  }
  function afterSir(text, labelRe) {
    for (const line of String(text || '').split('\n').map(l => N(l))) {
      if (!labelRe.test(line)) continue;
      const i = line.indexOf('السيد');
      return cleanName(i >= 0 ? line.slice(i + 5) : line.slice(Math.max(0, line.search(labelRe)) + 1));
    }
    return '';
  }
  function looksLikeName(v) {
    const s = N(v);
    if (s.length < 6 || s.length > 60) return false;
    const letters = s.replace(/\s/g, '');
    return (s.match(/[\u0621-\u064A]/g) || []).length >= letters.length * 0.8 && s.split(/\s+/).length >= 2;
  }
  function digitStrip(words, labelRe, count) {
    const lab = words.find(w => labelRe.test(w.t));
    if (!lab) return null;
    const h = Math.max(10, lab.b.y1 - lab.b.y0);
    const x1 = lab.b.x0 - Math.max(4, Math.round(h * 0.06));
    return { x0: Math.max(0, x1 - Math.round(h * (count || 14) * 0.72)), y0: Math.max(0, lab.b.y0 - Math.round(h * 0.35)), x1, y1: lab.b.y1 + Math.round(h * 0.35) };
  }
  function validNid(n) {
    if (!/^\d{14}$/.test(n)) return false;
    const c = +n[0], mm = +n.slice(3, 5), dd = +n.slice(5, 7), gov = +n.slice(7, 9);
    if (c !== 2 && c !== 3) return false;
    if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return false;
    return (gov >= 1 && gov <= 35) || gov === 88;
  }
  function nidBirth(n) { return validNid(n) ? ((+n[0] === 2 ? 1900 : 2000) + (+n.slice(1, 3))) + '-' + n.slice(3, 5) + '-' + n.slice(5, 7) : ''; }
  function extractId(text, d) {
    const name = cleanName(valueAfterLabel(text, ['الاسم:', 'الاسم']));
    const address = valueAfterLabel(text, ['العنوان:', 'العنوان']);
    const serial = d.serial || digits(valueAfterLabel(text, ['المسلسل:', 'المسلسل']));
    return {
      name: looksLikeName(name) ? name : '',
      address: address && address.length > 4 ? address : '',
      national_id: validNid(d.nid || '') ? d.nid : '',
      birth_date: nidBirth(d.nid || ''),
      serial: /^\d{6,8}$/.test(serial) ? serial : ''
    };
  }
  function extractPoa(text, d) {
    const office = cleanName(valueAfterLabel(text, ['مكتب توثيق', 'مكتب توثيق ']));
    const poaLine = valueAfterLabel(text, ['توكيل رقم', 'توكيل رقم ']);
    const m = /(\d{1,6})\s*لسنة\s*(\d{4})/.exec(poaLine || '') || /(\d{1,6})/.exec(poaLine || '');
    const serial = d.serial || digits(valueAfterLabel(text, ['المسلسل:', 'المسلسل']));
    const principal = afterSir(text, /حضر/);
    const agent = afterSir(text, /(أناب|اناب)/);
    return {
      office: office && office.length > 1 && office.length < 40 ? office : '',
      poaNumber: d.poaNumber || (m ? m[1] : ''),
      year: d.year || (m && m[2] ? m[2] : ''),
      serial: /^\d{4,8}$/.test(serial) ? serial : '',
      principal: looksLikeName(principal) ? principal : '',
      agent: looksLikeName(agent) ? agent : ''
    };
  }
  window.__mkOcrExtract = (text, words, kind, digitsRead) => (kind === 'poa' ? extractPoa(text, digitsRead || {}) : extractId(text, digitsRead || {}));
  window.__mkOcrDigitStrip = digitStrip;
  window.__mkOcrValidNid = validNid;

  /* ---------- قراءة الصورة ---------- */
  async function toImage(file) {
    const url = URL.createObjectURL(file);
    try {
      return await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('الصورة غير مقروءة.')); i.src = url; });
    } finally { setTimeout(() => URL.revokeObjectURL(url), 4000); }
  }
  function cropCanvas(img, box, scale) {
    const s = scale || 3;
    const w = Math.max(1, Math.round((box.x1 - box.x0) * s)), h = Math.max(1, Math.round((box.y1 - box.y0) * s));
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, box.x0, box.y0, box.x1 - box.x0, box.y1 - box.y0, 0, 0, w, h);
    try {
      const id = ctx.getImageData(0, 0, w, h), d = id.data;
      let lo = 255, hi = 0;
      for (let i = 0; i < d.length; i += 4) { const v = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000; if (v < lo) lo = v; if (v > hi) hi = v; }
      const rng = Math.max(1, hi - lo);
      for (let i = 0; i < d.length; i += 4) {
        const v = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000;
        const o = Math.round(((v - lo) / rng) * 255);
        d[i] = d[i + 1] = d[i + 2] = o;
      }
      ctx.putImageData(id, 0, 0);
    } catch (e) { /* الصورة محلية: لا يوجد قيد CORS */ }
    return c;
  }
  const PHASES = {
    'loading tesseract core': ['بينزّل محرك القراءة', 3, 35],
    'initializing tesseract': ['بيجهّز المحرك', 35, 40],
    'loading language traineddata': ['بينزّل ملفات القراءة (عربي/إنجليزي)', 40, 78],
    'initializing api': ['بيجهّز القراءة', 78, 88],
    'recognizing text': ['بيقرأ الصورة', 88, 100]
  };
  async function readImage(file, kind, onStep) {
    const T = await loadLib();
    const img = await toImage(file);
    const worker = await T.createWorker('ara', 1, { logger: m => { const ph = m && PHASES[m.status]; if (ph && onStep) onStep(ph[0], Math.round(ph[1] + (ph[2] - ph[1]) * (m.progress || 0))); } });
    const digitsRead = {};
    let text = '', words = [];
    try {
      const { data } = await worker.recognize(img, {}, { blocks: true });
      text = data.text || ''; words = collectWords(data);
      const want = kind === 'poa'
        ? [['poaNumber', /رقم/, 6], ['year', /لسنة/, 4], ['serial', /المسلسل/, 8]]
        : [['nid', /القوم/, 14], ['serial', /المسلسل/, 8]];
      await worker.reinitialize('eng', 1);
      await worker.setParameters({ tessedit_char_whitelist: '0123456789', tessedit_pageseg_mode: '7' });
      for (let i = 0; i < want.length; i++) {
        const [key, re, count] = want[i];
        const strip = digitStrip(words, re, count);
        if (!strip) continue;
        if (onStep) onStep('بيقرأ الأرقام', 88 + Math.round(((i + 1) / want.length) * 10));
        const r = await worker.recognize(cropCanvas(img, strip, 3));
        const got = digits(r.data && r.data.text);
        if (got) digitsRead[key] = got;
      }
    } finally { try { await worker.terminate(); } catch (e) { /* ignore */ } }
    if (onStep) onStep(100);
    return { text, words, digitsRead };
  }

  /* ---------- الكتابة في الفورم ---------- */
  const LABELS = { name: 'الاسم', address: 'العنوان', national_id: 'الرقم القومي', birth_date: 'تاريخ الميلاد', serial: 'الرقم المسلسل', office: 'مكتب التوثيق', poaNumber: 'رقم التوكيل', year: 'سنة التوكيل', principal: 'الموكِّل', agent: 'الوكيل' };
  const el = (form, name) => (form.elements && form.elements.namedItem(name)) || form.querySelector('[name="' + name + '"]');
  function setField(form, name, v) { if (!v) return; const x = el(form, name); if (x) { x.value = v; x.dispatchEvent(new Event('input', { bubbles: true })); x.dispatchEvent(new Event('change', { bubbles: true })); } }
  function applyFields(kind, f) {
    if (kind === 'poa') {
      const form = document.getElementById('maktabyPoaFormV11');
      if (!form) return alert('افتح نافذة التوكيل الأول.');
      setField(form, 'poaNumber', f.poaNumber); setField(form, 'serial', f.serial); setField(form, 'year', f.year);
      setField(form, 'office', f.office); setField(form, 'name', f.principal);
      form.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    const form = document.getElementById('crmLeadForm');
    if (!form) return alert('افتح فورم العميل المحتمل الأول.');
    setField(form, 'client_name', f.name); setField(form, 'national_id', f.national_id); setField(form, 'address', f.address);
    form.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  function status(msg, pct, sub) {
    let b = document.getElementById('mkOcrStatus');
    if (!b) {
      b = document.createElement('div');
      b.id = 'mkOcrStatus';
      b.dir = 'rtl';
      b.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:2147482300;background:#0f2f52;color:#fff;border-radius:10px;padding:10px 14px;font-size:13px;line-height:1.7;box-shadow:0 8px 24px #0004;max-width:min(88vw,340px)';
      document.body.appendChild(b);
    }
    b.textContent = '';
    const a = document.createElement('div');
    a.textContent = msg + (typeof pct === 'number' ? ' — ' + pct + '%' : '');
    b.appendChild(a);
    if (sub) { const s = document.createElement('div'); s.style.cssText = 'font-size:11px;opacity:.85;margin-top:2px'; s.textContent = sub; b.appendChild(s); }
    if (pct === 100) setTimeout(() => { if (b && b.parentNode) b.remove(); }, 2500);
  }
  async function start(file, kind) {
    if (!file) return;
    if (!/^image\//.test(file.type || '') && !/\.(jpe?g|png|webp)$/i.test(file.name || '')) return alert('اختر صورة (JPG أو PNG).');
    const t0 = Date.now();
    const tick = (label, pct) => status(label, pct, Math.round((Date.now() - t0) / 1000) + ' ثانية'
      + (pct < 88 ? ' · أول مرة بتنزّل ملفات القراءة (حوالي ٤ ميجا) وبتتخزن على الجهاز بعد كده' : ''));
    tick('بنجهّز القراءة', 0);
    try {
      const { text, words, digitsRead } = await readImage(file, kind, tick);
      const fields = window.__mkOcrExtract(text, words, kind, digitsRead);
      const ms = Date.now() - t0;
      const got = Object.keys(fields).filter(k => fields[k]);
      const miss = Object.keys(fields).filter(k => !fields[k]);
      console.info('[MAKTABY ocr]', kind, ms + 'ms', fields);
      status('خلصت في ' + (ms / 1000).toFixed(1) + ' ثانية', 100);
      const msg = 'اتقرأ على الجهاز: ' + (got.map(k => LABELS[k]).join('، ') || 'لا شيء')
        + (miss.length ? '\n\nمحتاج تكتبه بإيدك: ' + miss.map(k => LABELS[k]).join('، ') : '')
        + '\n\nتحب أكتب اللي اتقرأ في الفورم؟';
      if (confirm(msg)) applyFields(kind, fields);
    } catch (e) {
   تمريرة أولى بالعربي تقرأ النص ومواضع الكلمات، ثم تمريرة أرقام (إنجليزي + أرقام فقط) على شريط
   كل رقم (القومي/المسلسل/رقم التوكيل/السنة) بعد تكبيره، والنتيجة تُكتب في الفورم لمراجعتها قبل الحفظ.
   الزرار بيتعلق على الفورم أول ما يظهر في الصفحة (فورم العميل المحتمل وفورم التوكيل في النافذة). */
(() => {
  'use strict';
  if (window.__mkOcr) return;
  window.__mkOcr = true;
  const CDN = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/';
  const AR = { '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9' };
  const N = v => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
  const digits = v => String(v || '').replace(/[٠-٩]/g, d => AR[d]).replace(/[^\d]/g, '');

  let libPromise = null;
  function loadLib() {
    if (window.Tesseract) return Promise.resolve(window.Tesseract);
    if (libPromise) return libPromise;
    libPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = CDN + 'tesseract.min.js';
      s.onload = () => (window.Tesseract ? resolve(window.Tesseract) : reject(new Error('محرك القراءة لم يُحمَّل.')));
      s.onerror = () => reject(new Error('تعذر تحميل محرك القراءة. يلزم اتصال بالإنترنت مرة واحدة فقط لتحميله.'));
      document.head.appendChild(s);
    });
    return libPromise;
  }
  function collectWords(data) {
    let w = data.words || [];
    if (!w.length && data.blocks) { w = []; (data.blocks || []).forEach(b => (b.paragraphs || []).forEach(p => (p.lines || []).forEach(l => (l.words || []).forEach(x => w.push(x))))); }
    return w.filter(x => x && x.text && x.bbox).map(x => ({ t: N(x.text), b: x.bbox }));
  }

  /* ---------- استخراج الحقول (منطق نقي قابل للاختبار) ---------- */
  function valueAfterLabel(text, labels) {
    for (const line of String(text || '').split('\n').map(l => N(l))) {
      for (const lab of labels) {
        const i = line.indexOf(lab);
        if (i >= 0) { const v = line.slice(i + lab.length).replace(/^[:\s\-–—]+/, '').trim(); if (v) return v; }
      }
    }
    return '';
  }
  function cleanName(v) {
    let s = N(v).replace(/[|]+/g, '');
    s = s.replace(/^[^\u0621-\u064AA-Za-z]+/, '');
    s = s.replace(/^(لا|ل|ا)[\s\]\/\-:.]+/, '');
    s = s.replace(/^(السيد|السيدة)\s*[\/]?\s*/, '');
    s = s.replace(/\s*(المقيم|المقيمة)\s+في.*$/, '');
    return s.trim();
  }
  function afterSir(text, labelRe) {
    for (const line of String(text || '').split('\n').map(l => N(l))) {
      if (!labelRe.test(line)) continue;
      const i = line.indexOf('السيد');
      return cleanName(i >= 0 ? line.slice(i + 5) : line.slice(Math.max(0, line.search(labelRe)) + 1));
    }
    return '';
  }
  function looksLikeName(v) {
    const s = N(v);
    if (s.length < 6 || s.length > 60) return false;
    const letters = s.replace(/\s/g, '');
    return (s.match(/[\u0621-\u064A]/g) || []).length >= letters.length * 0.8 && s.split(/\s+/).length >= 2;
  }
  function digitStrip(words, labelRe, count) {
    const lab = words.find(w => labelRe.test(w.t));
    if (!lab) return null;
    const h = Math.max(10, lab.b.y1 - lab.b.y0);
    const x1 = lab.b.x0 - Math.max(4, Math.round(h * 0.06));
    return { x0: Math.max(0, x1 - Math.round(h * (count || 14) * 0.72)), y0: Math.max(0, lab.b.y0 - Math.round(h * 0.35)), x1, y1: lab.b.y1 + Math.round(h * 0.35) };
  }
  function validNid(n) {
    if (!/^\d{14}$/.test(n)) return false;
    const c = +n[0], mm = +n.slice(3, 5), dd = +n.slice(5, 7), gov = +n.slice(7, 9);
    if (c !== 2 && c !== 3) return false;
    if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return false;
    return (gov >= 1 && gov <= 35) || gov === 88;
  }
  function nidBirth(n) { return validNid(n) ? ((+n[0] === 2 ? 1900 : 2000) + (+n.slice(1, 3))) + '-' + n.slice(3, 5) + '-' + n.slice(5, 7) : ''; }
  function extractId(text, d) {
    const name = cleanName(valueAfterLabel(text, ['الاسم:', 'الاسم']));
    const address = valueAfterLabel(text, ['العنوان:', 'العنوان']);
    const serial = d.serial || digits(valueAfterLabel(text, ['المسلسل:', 'المسلسل']));
    return {
      name: looksLikeName(name) ? name : '',
      address: address && address.length > 4 ? address : '',
      national_id: validNid(d.nid || '') ? d.nid : '',
      birth_date: nidBirth(d.nid || ''),
      serial: /^\d{6,8}$/.test(serial) ? serial : ''
    };
  }
  function extractPoa(text, d) {
    const office = cleanName(valueAfterLabel(text, ['مكتب توثيق', 'مكتب توثيق ']));
    const poaLine = valueAfterLabel(text, ['توكيل رقم', 'توكيل رقم ']);
    const m = /(\d{1,6})\s*لسنة\s*(\d{4})/.exec(poaLine || '') || /(\d{1,6})/.exec(poaLine || '');
    const serial = d.serial || digits(valueAfterLabel(text, ['المسلسل:', 'المسلسل']));
    const principal = afterSir(text, /حضر/);
    const agent = afterSir(text, /(أناب|اناب)/);
    return {
      office: office && office.length > 1 && office.length < 40 ? office : '',
      poaNumber: d.poaNumber || (m ? m[1] : ''),
      year: d.year || (m && m[2] ? m[2] : ''),
      serial: /^\d{4,8}$/.test(serial) ? serial : '',
      principal: looksLikeName(principal) ? principal : '',
      agent: looksLikeName(agent) ? agent : ''
    };
  }
  window.__mkOcrExtract = (text, words, kind, digitsRead) => (kind === 'poa' ? extractPoa(text, digitsRead || {}) : extractId(text, digitsRead || {}));
  window.__mkOcrDigitStrip = digitStrip;
  window.__mkOcrValidNid = validNid;

  /* ---------- قراءة الصورة ---------- */
  async function toImage(file) {
    const url = URL.createObjectURL(file);
    try {
      return await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('الصورة غير مقروءة.')); i.src = url; });
    } finally { setTimeout(() => URL.revokeObjectURL(url), 4000); }
  }
  function cropCanvas(img, box, scale) {
    const s = scale || 3;
    const w = Math.max(1, Math.round((box.x1 - box.x0) * s)), h = Math.max(1, Math.round((box.y1 - box.y0) * s));
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, box.x0, box.y0, box.x1 - box.x0, box.y1 - box.y0, 0, 0, w, h);
    try {
      const id = ctx.getImageData(0, 0, w, h), d = id.data;
      let lo = 255, hi = 0;
      for (let i = 0; i < d.length; i += 4) { const v = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000; if (v < lo) lo = v; if (v > hi) hi = v; }
      const rng = Math.max(1, hi - lo);
      for (let i = 0; i < d.length; i += 4) {
        const v = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000;
        const o = Math.round(((v - lo) / rng) * 255);
        d[i] = d[i + 1] = d[i + 2] = o;
      }
      ctx.putImageData(id, 0, 0);
    } catch (e) { /* الصورة محلية: لا يوجد قيد CORS */ }
    return c;
  }
  const PHASES = {
    'loading tesseract core': ['بينزّل محرك القراءة', 3, 35],
    'initializing tesseract': ['بيجهّز المحرك', 35, 40],
    'loading language traineddata': ['بينزّل ملفات القراءة (عربي/إنجليزي)', 40, 78],
    'initializing api': ['بيجهّز القراءة', 78, 88],
    'recognizing text': ['بيقرأ الصورة', 88, 100]
  };
  async function readImage(file, kind, onStep) {
    const T = await loadLib();
    const img = await toImage(file);
    const worker = await T.createWorker('ara', 1, { logger: m => { const ph = m && PHASES[m.status]; if (ph && onStep) onStep(ph[0], Math.round(ph[1] + (ph[2] - ph[1]) * (m.progress || 0))); } });
    const digitsRead = {};
    let text = '', words = [];
    try {
      const { data } = await worker.recognize(img, {}, { blocks: true });
      text = data.text || ''; words = collectWords(data);
      const want = kind === 'poa'
        ? [['poaNumber', /رقم/, 6], ['year', /لسنة/, 4], ['serial', /المسلسل/, 8]]
        : [['nid', /القوم/, 14], ['serial', /المسلسل/, 8]];
      await worker.reinitialize('eng', 1);
      await worker.setParameters({ tessedit_char_whitelist: '0123456789', tessedit_pageseg_mode: '7' });
      for (let i = 0; i < want.length; i++) {
        const [key, re, count] = want[i];
        const strip = digitStrip(words, re, count);
        if (!strip) continue;
        if (onStep) onStep('بيقرأ الأرقام', 88 + Math.round(((i + 1) / want.length) * 10));
        const r = await worker.recognize(cropCanvas(img, strip, 3));
        const got = digits(r.data && r.data.text);
        if (got) digitsRead[key] = got;
      }
    } finally { try { await worker.terminate(); } catch (e) { /* ignore */ } }
    if (onStep) onStep(100);
    return { text, words, digitsRead };
  }

  /* ---------- الكتابة في الفورم ---------- */
  const LABELS = { name: 'الاسم', address: 'العنوان', national_id: 'الرقم القومي', birth_date: 'تاريخ الميلاد', serial: 'الرقم المسلسل', office: 'مكتب التوثيق', poaNumber: 'رقم التوكيل', year: 'سنة التوكيل', principal: 'الموكِّل', agent: 'الوكيل' };
  const el = (form, name) => (form.elements && form.elements.namedItem(name)) || form.querySelector('[name="' + name + '"]');
  function setField(form, name, v) { if (!v) return; const x = el(form, name); if (x) { x.value = v; x.dispatchEvent(new Event('input', { bubbles: true })); x.dispatchEvent(new Event('change', { bubbles: true })); } }
  function applyFields(kind, f) {
    if (kind === 'poa') {
      const form = document.getElementById('maktabyPoaFormV11');
      if (!form) return alert('افتح نافذة التوكيل الأول.');
      setField(form, 'poaNumber', f.poaNumber); setField(form, 'serial', f.serial); setField(form, 'year', f.year);
      setField(form, 'office', f.office); setField(form, 'name', f.principal);
      form.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    const form = document.getElementById('crmLeadForm');
    if (!form) return alert('افتح فورم العميل المحتمل الأول.');
    setField(form, 'client_name', f.name); setField(form, 'national_id', f.national_id); setField(form, 'address', f.address);
    form.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  function status(msg, pct, sub) {
    let b = document.getElementById('mkOcrStatus');
    if (!b) {
      b = document.createElement('div');
      b.id = 'mkOcrStatus';
      b.dir = 'rtl';
      b.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:2147482300;background:#0f2f52;color:#fff;border-radius:10px;padding:10px 14px;font-size:13px;line-height:1.7;box-shadow:0 8px 24px #0004;max-width:min(88vw,340px)';
      document.body.appendChild(b);
    }
    b.textContent = '';
    const a = document.createElement('div');
    a.textContent = msg + (typeof pct === 'number' ? ' — ' + pct + '%' : '');
    b.appendChild(a);
    if (sub) { const s = document.createElement('div'); s.style.cssText = 'font-size:11px;opacity:.85;margin-top:2px'; s.textContent = sub; b.appendChild(s); }
    if (pct === 100) setTimeout(() => { if (b && b.parentNode) b.remove(); }, 2500);
  }
  async function start(file, kind) {
    if (!file) return;
    if (!/^image\//.test(file.type || '') && !/\.(jpe?g|png|webp)$/i.test(file.name || '')) return alert('اختر صورة (JPG أو PNG).');
    const t0 = Date.now();
    const tick = (label, pct) => status(label, pct, Math.round((Date.now() - t0) / 1000) + ' ثانية'
      + (pct < 88 ? ' · أول مرة بتنزّل ملفات القراءة (حوالي ٤ ميجا) وبتتخزن على الجهاز بعد كده' : ''));
    tick('بنجهّز القراءة', 0);
    try {
      const { text, words, digitsRead } = await readImage(file, kind, tick);
      const fields = window.__mkOcrExtract(text, words, kind, digitsRead);
      const ms = Date.now() - t0;
      const got = Object.keys(fields).filter(k => fields[k]);
      const miss = Object.keys(fields).filter(k => !fields[k]);
      console.info('[MAKTABY ocr]', kind, ms + 'ms', fields);
      status('خلصت في ' + (ms / 1000).toFixed(1) + ' ثانية', 100);
      const msg = 'اتقرأ على الجهاز: ' + (got.map(k => LABELS[k]).join('، ') || 'لا شيء')
        + (miss.length ? '\n\nمحتاج تكتبه بإيدك: ' + miss.map(k => LABELS[k]).join('، ') : '')
        + '\n\nتحب أكتب اللي اتقرأ في الفورم؟';
      if (confirm(msg)) applyFields(kind, fields);
    } catch (e) {
      status('تعذرت القراءة', 100);
      alert('تعذرت قراءة الصورة: ' + (e && e.message || e));
    }
  }

  /* ---------- تعليق الزرار على الفورم ---------- */
  const WATCH = [
    { sel: 'crmLeadForm', kind: 'id', label: '📷 اقرأ صورة البطاقة', mode: 'before' },
    { sel: 'maktabyPoaFormV11', kind: 'poa', label: '📷 اقرأ صورة التوكيل', mode: 'top' }
  ];
  /* زرار = label فيه input من جواه مالي المكان. الضغطة بتحصل على الـinput نفسه:
     مفيش for (مفيش تفعيل مزدوج)، ومفيش JavaScript بيستدعي click()، ومفيش إزاحة بره الشاشة. */
  function mkBtn(kind, text, withCapture) {
    const lab = document.createElement('label');
    lab.className = 'btn light';
    lab.setAttribute('data-mk-ocr', kind);
    lab.style.cssText = 'position:relative;overflow:hidden;cursor:pointer;display:inline-flex;align-items:center;margin:0';
    const span = document.createElement('span');
    span.textContent = text;
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    if (withCapture) input.setAttribute('capture', 'environment');
    input.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer;font-size:0';
    /* بلع الضغطة هنا يمنع أي معالج عام في التطبيق يعيد رسم البانل ويقفل المنتقي */
    input.addEventListener('click', e => e.stopPropagation());
    input.addEventListener('change', () => { const f = input.files && input.files[0]; if (f) start(f, kind); });
    lab.appendChild(span);
    lab.appendChild(input);
    return lab;
  }
  function attach(w, form) {
    if (document.querySelector('[data-mk-ocr="' + w.kind + '"]')) return;
    const bar = document.createElement('div');
    bar.setAttribute('data-mk-ocr-bar', w.kind);
    bar.dir = 'rtl';
    bar.style.cssText = 'display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:0 0 10px';
    const hint = document.createElement('small');
    hint.className = 'muted'; hint.textContent = 'القراءة على الجهاز — الصورة ما بتخرجش من المتصفح';
    bar.appendChild(mkBtn(w.kind, '📷 تصوير', true));
    bar.appendChild(mkBtn(w.kind, '🖼 من الجهاز', false));
    bar.appendChild(hint);
    if (w.mode === 'before') form.parentNode.insertBefore(bar, form);
    else form.insertBefore(bar, form.firstChild);
  }
  function attachAll() {
    for (const w of WATCH) { const form = document.getElementById(w.sel); if (form && form.parentNode) attach(w, form); }
  }
  let queued = false;
  function schedule() { if (queued) return; queued = true; setTimeout(() => { queued = false; try { attachAll(); } catch (e) { console.warn('[MAKTABY ocr]', e); } }, 150); }
  try { new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true }); } catch (e) { console.warn('[MAKTABY ocr]', e); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', schedule); else schedule();
  window.mkOcrStart = start;
})();
