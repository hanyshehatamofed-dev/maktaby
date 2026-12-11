/* MAKTABY — قراءة صورة البطاقة أو التوكيل على الجهاز نفسه (بدون إرسال الصورة أو النص لأي جهة).
   تمريرة أولى بالعربي تقرأ النص ومواضع الكلمات، ثم تمريرة أرقام (إنجليزي + أرقام فقط) على شريط
   كل رقم (القومي/المسلسل/رقم التوكيل/السنة) بعد تكبيره، والنتيجة تُكتب في الفورم لمراجعتها قبل الحفظ. */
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
  function sameLine(words, w, tol) { const mid = (w.b.y0 + w.b.y1) / 2; return words.filter(x => Math.abs((x.b.y0 + x.b.y1) / 2 - mid) < (tol || 26)); }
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
  async function readImage(file, kind, onStep) {
    const T = await loadLib();
    const img = await toImage(file);
    const worker = await T.createWorker('ara', 1, { logger: m => { if (onStep && m && m.status === 'recognizing text') onStep(Math.round((m.progress || 0) * 55)); } });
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
        if (onStep) onStep(55 + Math.round(((i + 1) / want.length) * 40));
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
  function setField(form, name, v) { if (!v) return; const el = form.elements && form.elements.namedItem(name); if (el) el.value = v; }
  function applyFields(kind, f) {
    if (kind === 'poa') {
      const form = document.querySelector('#poaForm, form[data-poa-form]') || [...document.querySelectorAll('form')].find(x => x.elements && x.elements.namedItem('poaNumber'));
      if (!form) return alert('افتح فورم التوكيل الأول.');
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
  function status(msg, pct) {
    let b = document.getElementById('mkOcrStatus');
    if (!b) { b = document.createElement('div'); b.id = 'mkOcrStatus'; b.dir = 'rtl'; b.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:2147482300;background:#0f2f52;color:#fff;border-radius:10px;padding:9px 14px;font-size:13px;box-shadow:0 8px 24px #0004'; document.body.appendChild(b); }
    b.textContent = msg + (typeof pct === 'number' ? ' — ' + pct + '%' : '');
    if (pct === 100) setTimeout(() => { if (b && b.parentNode) b.remove(); }, 1800);
  }
  async function start(file, kind) {
    if (!file) return;
    if (!/^image\//.test(file.type || '') && !/\.(jpe?g|png|webp)$/i.test(file.name || '')) return alert('اختر صورة (JPG أو PNG).');
    status('جاري القراءة على الجهاز…', 0);
    try {
      const t0 = Date.now();
      const { text, words, digitsRead } = await readImage(file, kind, p => status('جاري القراءة على الجهاز…', p));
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

  function attach(host, kind, label) {
    if (!host || host.querySelector('[data-mk-ocr="' + kind + '"]')) return;
    const input = document.createElement('input');
    input.type = 'file'; input.accept = 'image/*'; input.setAttribute('capture', 'environment'); input.style.display = 'none';
    input.addEventListener('change', () => { const f = input.files && input.files[0]; input.value = ''; if (f) start(f, kind); });
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'btn light'; btn.setAttribute('data-mk-ocr', kind); btn.textContent = label;
    btn.addEventListener('click', () => input.click());
    host.appendChild(btn); host.appendChild(input);
  }
  function wire() {
    try {
      if (typeof page === 'undefined') return;
      if (page === 'crm') {
        const f = document.getElementById('crmLeadForm');
        if (f) attach(f.querySelector('.actions, .form-actions') || f.querySelector('button[type=submit]')?.parentElement || f, 'id', '📷 صورة البطاقة');
      }
      const pf = document.querySelector('#poaForm, form[data-poa-form]') || [...document.querySelectorAll('form')].find(x => x.elements && x.elements.namedItem('poaNumber'));
      if (pf) attach(pf.querySelector('.actions, .form-actions') || pf.querySelector('button[type=submit]')?.parentElement || pf, 'poa', '📷 صورة التوكيل');
    } catch (e) { console.warn('[MAKTABY ocr wire]', e); }
  }
  const origRender = render;
  render = function () { const r = origRender.apply(this, arguments); try { wire(); } catch (e) { console.warn(e); } return r; };
  try { wire(); } catch (e) { console.warn(e); }
  window.mkOcrStart = start;
})();
