/* MAKTABY — قراءة صورة البطاقة أو التوكيل على الجهاز نفسه (بدون إرسال الصورة أو النص لأي جهة).
   تمريرة أولى بالعربي تقرأ النص ومواضع الكلمات، ثم تمريرة أرقام (إنجليزي + أرقام فقط) على شريط
   كل رقم (القومي/المسلسل/رقم التوكيل/السنة) بعد تكبيره، والنتيجة تُكتب في الفورم لمراجعتها قبل الحفظ.
   الزرار بيتعلق على الفورم أول ما يظهر في الصفحة (فورم العميل المحتمل وفورم التوكيل في النافذة). */
(() => {
  'use strict';
  if (window.__mkOcr) return;
  window.__mkOcr = true;
  const VER = 'v14';
  /* مسار الذكاء الاصطناعي: اختياري، ومحتاج موافقة المستخدم لكل صورة على حدة.
     المفتاح في أسرار المشروع جوه دالة السيرفر (ocr-read)، وعمره ما بيبقى في الصفحة.
     الزرار ما بيظهرش غير بعد فحص حالة الدالة: لو مش منشورة أو مفتاحها مش مضبوط، مفيش أي صورة بتتحرك. */
  /* مقفول مؤقتًا لحد ما نأكد خطة مفتاح Gemini (مجاني = جوجل بتستخدم الصور في تحسين خدماتها).
     إعادة الفتح = enabled: true ومراجعة PR. */
  const AI = { enabled: false, fn: 'ocr-read', label: 'Gemini', maxSide: 1400, q: 0.82 };
  let aiState = null;
  function aiReady() { return !!(AI.enabled && AI.fn); }
  function fnClient() { return (typeof sb !== 'undefined' && sb && sb.functions) ? sb : null; }
  async function fnErr(err) {
    try { const j = await err.context.json(); return (j && (j.error || ('HTTP ' + err.context.status))) || 'net'; }
    catch (e) { return 'net'; }
  }
  const AI_MSG = {
    unauthorized: 'لازم تكون مسجل دخول بالبرنامج عشان المسار ده.',
    forbidden: 'الحساب ده مش مفعّل في البرنامج.',
    no_key: 'مفتاح الخدمة مش مضبوط على السيرفر.',
    no_server: 'إعدادات السيرفر ناقصة.',
    too_big: 'الصورة كبيرة على الخدمة.',
    bad_type: 'نوع الصورة غير مدعوم.',
    bad_image: 'الصورة مش مقروءة.',
    rate_minute: 'طلبات كتير في دقيقة — استنى شوية.',
    rate_day: 'وصلت الحد اليومي للذكاء الاصطناعي.',
    provider_busy: 'الخدمة مشغولة، جرب بعد دقيقة.',
    provider_timeout: 'الخدمة اتأخرت في الرد، جرب تاني.',
    provider: 'الخدمة رفضت الطلب.',
    bad_json: 'الرد مش مفهوم، جرب صورة أوضح.',
    not_found: 'الدالة مش منشورة على السيرفر بعد.',
    net: 'مفيش اتصال بالخدمة.'
  };
  function aiMsg(k) { return AI_MSG[String(k || '')] || ('الخدمة: ' + k); }
  async function aiStatus(force) {
    if (!aiReady()) return null;
    if (aiState && !force) return aiState;
    const c = fnClient();
    if (!c) { aiState = { ok: false, why: 'net' }; return aiState; }
    try {
      const r = await c.functions.invoke(AI.fn, { body: { action: 'status' } });
      if (r.error) { aiState = { ok: false, why: await fnErr(r.error) }; return aiState; }
      const d = r.data || {};
      aiState = d.key ? { ok: true, key: d.key, remaining: d.remaining || {}, limits: d.limits || {} } : { ok: false, why: 'no_key' };
    } catch (e) { aiState = { ok: false, why: 'net' }; }
    return aiState;
  }
  const LOCAL = '/ocr/';
  const CDN = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/';
  const AR = { '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9' };
  const N = v => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
  const digits = v => String(v || '').replace(/[٠-٩]/g, d => AR[d]).replace(/[^\d]/g, '');

  function loadScript(src) {
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = () => res();
      s.onerror = () => rej(new Error('تعذر تحميل ' + src));
      document.head.appendChild(s);
    });
  }
  let libPromise = null;
  /* ملفات القراءة بتتحمّل هنا في الصفحة (مش جوه الـworker)، وتتحفظ في كاش tesseract نفسه
     في IndexedDB، فالـworker بيلاقيها جاهزة ومش بيعمل أي طلب شبكة. */
  const IDB_NAME = 'keyval-store';
  const IDB_STORE = 'keyval';
  function idbOpen() {
    return new Promise((res, rej) => {
      const r = indexedDB.open(IDB_NAME);
      r.onupgradeneeded = () => { try { r.result.createObjectStore(IDB_STORE); } catch (e) { /* موجود */ } };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error || new Error('indexedDB'));
    });
  }
  async function idbGet(key) {
    const db = await idbOpen();
    return new Promise((res, rej) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const g = tx.objectStore(IDB_STORE).get(key);
      g.onsuccess = () => res(g.result);
      g.onerror = () => rej(g.error);
    });
  }
  async function idbPut(key, val) {
    const db = await idbOpen();
    return new Promise((res, rej) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(val, key);
      tx.oncomplete = () => res(true);
      tx.onerror = () => rej(tx.error);
    });
  }
  function fetchBytes(url) {
    const label = url.split('/').pop();
    return fetch(url, { cache: 'force-cache' })
      .then(r => { if (!r.ok) throw new Error(label + ' → HTTP ' + r.status); return r.arrayBuffer(); })
      .catch(() => new Promise((res, rej) => {
        const x = new XMLHttpRequest();
        x.open('GET', url, true);
        x.responseType = 'arraybuffer';
        x.onload = () => (x.status >= 200 && x.status < 300 ? res(x.response) : rej(new Error(label + ' → HTTP ' + x.status)));
        x.onerror = () => rej(new Error(label + ' → فشل الاتصال'));
        x.send();
      }))
      .then(buf => new Uint8Array(buf))
      .catch(e => { throw new Error('تحميل ' + label + ' فشل: ' + (e && e.message || e)); });
  }
  async function gunzipBytes(bytes) {
    if (bytes[0] !== 31 || bytes[1] !== 139) return bytes; /* مش مضغوط */
    if (typeof DecompressionStream === 'undefined') throw new Error('فك الضغط مش مدعوم في المتصفح ده');
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }
  /* ملف واحد ورا التاني (مش متوازي) + محاولة تانية لو الشبكة وقعت */
  async function loadOneLang(lang, onStep, base) {
    const key = './' + lang + '.traineddata';
    try { if (await idbGet(key)) { if (onStep) onStep('ملفات القراءة (' + lang + ') متخزنة على الجهاز', base); return true; } } catch (e) { /* الكاش مش متاح */ }
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        if (onStep) onStep('بينزّل ملفات القراءة (' + lang + ')' + (attempt > 1 ? ' — محاولة تانية' : '') + ' من الموقع', base);
        const gz = await fetchBytes(LOCAL + 'lang/' + lang + '.traineddata.gz');
        const plain = await gunzipBytes(gz);
        try { await idbPut(key, plain); } catch (e) { console.warn('[MAKTABY ocr] cache', e); }
        if (onStep) onStep('ملفات القراءة (' + lang + ') جاهزة', base);
        return true;
      } catch (e) {
        console.warn('[MAKTABY ocr] ' + lang + ' attempt ' + attempt + ': ' + (e && e.message || e));
        if (attempt === 2) return false;
        await new Promise(r => setTimeout(r, 1200));
      }
    }
    return false;
  }
  async function preloadLangs(onStep) {
    /* العربي أساسي: لو فشل مفيش قراءة أصلاً */
    const okAra = await loadOneLang('ara', onStep, 10);
    if (!okAra) throw new Error('ملفات القراءة العربية مش بتتحمّل من الموقع — جرّب زرار 🔍 فحص');
    /* الإنجليزي للأرقام بس: لو فشل نكمل ونقرأ النصوص ونقول له يكتب الأرقام بإيده */
    const okEng = await loadOneLang('eng', onStep, 45);
    window.__mkOcrHasEng = okEng;
    return okEng;
  }
  /* بنجرّب ملفات الموقع نفسه الأول (/ocr)، ولو مش موجودة نرجع للـCDN */
  function loadLib() {
    if (window.Tesseract) return Promise.resolve(window.Tesseract);
    if (libPromise) return libPromise;
    libPromise = loadScript(LOCAL + 'tesseract.min.js')
      .then(() => { window.__mkOcrLocal = true; window.__mkOcrLibError = null; })
      .catch(e => { window.__mkOcrLibError = String((e && e.message) || e); return loadScript(CDN + 'tesseract.min.js'); })
      .then(() => {
        if (!window.Tesseract) throw new Error('تعذر تحميل محرك القراءة.');
        return window.Tesseract;
      });
    return libPromise;
  }
  function collectWords(data) {
    let w = data.words || [];
    if (!w.length && data.blocks) { w = []; (data.blocks || []).forEach(b => (b.paragraphs || []).forEach(p => (p.lines || []).forEach(l => (l.words || []).forEach(x => w.push(x))))); }
    return w.filter(x => x && x.text && x.bbox).map(x => ({ t: N(x.text), b: x.bbox }));
  }

  /* ---------- استخراج الحقول (منطق نقي قابل للاختبار) ---------- */
  /* تنظيف عربي: تشكيل/تطويل/همزات/تاء مربوطة/أرقام هندية، وتوحيد المسافات */
  function normAr(s) {
    return String(s == null ? '' : s)
      .replace(/[\u0640]/g, '')
      .replace(/[\u064B-\u0652\u0670]/g, '')
      .replace(/[أإآٱ]/g, 'ا').replace(/[ىئ]/g, 'ي').replace(/ة/g, 'ه')
      .replace(/[٠-٩]/g, d => AR[d])
      .replace(/[^\w\u0621-\u064A0-9]+/g, ' ')
      .replace(/\s+/g, ' ').trim();
  }
  /* بيدور على اللابل في أي سطر، ولو مفيش قيمة في نفس السطر بياخد السطر اللي بعده */
  function valueAfterLabel(text, labels) {
    const lines = String(text || '').split('\n');
    const norm = lines.map(normAr);
    for (let i = 0; i < norm.length; i++) {
      const line = norm[i];
      if (!line) continue;
      for (const lab of labels) {
        const l = normAr(lab);
        const at = line.indexOf(l);
        if (at < 0) continue;
        let v = line.slice(at + l.length).replace(/^[:\s\-–—]+/, '').trim();
        if (!v && norm[i + 1]) v = norm[i + 1];
        if (v && v !== l) return v;
      }
    }
    return '';
  }
  /* لو مفيش لابل: أول سطر شكل اسم، أو أطول سطر، أو سطر فيه كلمات عنوان */
  function guessName(text) {
    const lines = String(text || '').split('\n').map(normAr).filter(Boolean);
    const bad = /اسم|رقم|تاريخ|عنوان|محل|ميلاد|ديانه|بطاقه|جمهوريه|مصر|مسلسل|قومي/;
    for (const l of lines) if (!bad.test(l) && looksLikeName(l)) return l;
    return '';
  }
  function guessAddress(text) {
    const lines = String(text || '').split('\n').map(normAr).filter(Boolean);
    const hit = lines.find(l => /شارع|ش\.|عماره|شقه|دور|قريه|مدينه|مركز|حي|القاهره|الجيزه|الاسكندريه|مصر/.test(l) && l.length > 8);
    if (hit) return hit;
    const longest = lines.filter(l => l.length > 12 && !/جمهوريه|بطاقه|رقم قومي/.test(l)).sort((a, b) => b.length - a.length)[0];
    return longest || '';
  }
  /* أي 14 رقم في النص كله (لو الشريط المقصوص فشل) */
  function nidFromText(text) {
    const runs = String(text || '').replace(/[٠-٩]/g, d => AR[d]).match(/\d{14}/g) || [];
    return runs.find(validNid) || '';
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
    let name = cleanName(valueAfterLabel(text, ['الاسم', 'الاسم رباعي']));
    if (!looksLikeName(name)) name = guessName(text);
    let address = valueAfterLabel(text, ['العنوان', 'محل الاقامه', 'الاقامه']);
    if (!address || address.length < 5) address = guessAddress(text);
    const serial = d.serial || digits(valueAfterLabel(text, ['المسلسل']));
    const nid = validNid(d.nid || '') ? d.nid : nidFromText(text);
    return {
      name: looksLikeName(name) ? name : '',
      address: address && address.length > 4 ? address : '',
      national_id: nid,
      birth_date: nidBirth(nid),
      serial: /^\d{6,8}$/.test(serial) ? serial : ''
    };
  }
  function extractPoa(text, d) {
    const office = cleanName(valueAfterLabel(text, ['مكتب توثيق', 'مكتب التوثيق', 'توثيق']));
    const poaLine = valueAfterLabel(text, ['توكيل رقم', 'رقم التوكيل']);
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
  /* صور الموبايل بتبقى كبيرة (١٢ ميجابكسل وأكتر) وده بياكل ذاكرة في المتصفح؛
     بنصغّرها لأطول ضلع 2400 فقط لو كانت أكبر، وبنسيب الأصل لو مش محتاجة تصغير. */
  function loadImg(url) {
    return new Promise((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = () => rej(new Error('الصورة غير مقروءة.'));
      i.src = url;
    });
  }
  function canvasToBlob(c) {
    return new Promise(res => {
      try { c.toBlob(b => res(b), 'image/jpeg', 0.92); } catch (e) { res(null); }
    });
  }
  /* بيحدد نطاق الكلام في الصورة (أعلى كثافة حبر) عشان البطاقة لو جزء من كادر كبير */
  function inkCrop(img) {
    const w0 = img.naturalWidth || img.width, h0 = img.naturalHeight || img.height;
    const maxW = 900;
    const k = Math.min(1, maxW / Math.max(w0, h0));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w0 * k));
    c.height = Math.max(1, Math.round(h0 * k));
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0, c.width, c.height);
    let d;
    try { d = ctx.getImageData(0, 0, c.width, c.height).data; } catch (e) { return null; }
    const rowInk = new Array(c.height).fill(0), colInk = new Array(c.width).fill(0);
    for (let y = 0; y < c.height; y++) {
      for (let x = 0; x < c.width; x++) {
        const i = (y * c.width + x) * 4;
        const v = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000;
        if (v < 110) { rowInk[y]++; colInk[x]++; }
      }
    }
    const rowT = Math.max(2, c.width * 0.008), colT = Math.max(2, c.height * 0.008);
    let y0 = 0, y1 = c.height - 1, x0 = 0, x1 = c.width - 1;
    while (y0 < y1 && rowInk[y0] < rowT) y0++;
    while (y1 > y0 && rowInk[y1] < rowT) y1--;
    while (x0 < x1 && colInk[x0] < colT) x0++;
    while (x1 > x0 && colInk[x1] < colT) x1--;
    const bw = x1 - x0, bh = y1 - y0;
    if (bw < c.width * 0.25 || bh < c.height * 0.2) return null;
    /* لو النطاق بيغطي الصورة كلها تقريبًا مفيش داعي للقص */
    if (bw > c.width * 0.94 && bh > c.height * 0.94) return null;
    const sx = w0 / c.width, sy = h0 / c.height;
    const mx = bw * 0.03, my = bh * 0.05;
    return {
      x0: Math.max(0, (x0 - mx) * sx), y0: Math.max(0, (y0 - my) * sy),
      x1: Math.min(w0, (x1 + mx) * sx), y1: Math.min(h0, (y1 + my) * sy)
    };
  }
  function drawRegion(img, box, maxSide) {
    const bw = box.x1 - box.x0, bh = box.y1 - box.y0;
    const k = Math.min(1, (maxSide || 2400) / Math.max(bw, bh));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(bw * k));
    c.height = Math.max(1, Math.round(bh * k));
    const ctx = c.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, box.x0, box.y0, bw, bh, 0, 0, c.width, c.height);
    return c;
  }
  async function prepare(file, forceOriginal) {
    const url = URL.createObjectURL(file);
    let img;
    try { img = await loadImg(url); } finally { setTimeout(() => URL.revokeObjectURL(url), 5000); }
    const w0 = img.naturalWidth || img.width, h0 = img.naturalHeight || img.height;
    const maxSide = Math.max(w0, h0);
    if (!forceOriginal) {
      /* نقص نطاق الكلام الأول لو البطاقة جزء من كادر أكبر */
      const crop = inkCrop(img);
      if (crop) {
        const c = drawRegion(img, crop, 2400);
        const blob = await canvasToBlob(c);
        if (blob) return { input: blob, source: c, downscaled: true, cropped: true, size: c.width + '×' + c.height };
      }
    }
    if (forceOriginal || !maxSide || maxSide <= 2400) {
      return { input: file, source: img, downscaled: false, size: w0 + '×' + h0 };
    }
    const k = 2400 / maxSide;
    const c = document.createElement('canvas');
    c.width = Math.round(w0 * k);
    c.height = Math.round(h0 * k);
    const ctx = c.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, c.width, c.height);
    const blob = await canvasToBlob(c);
    return { input: blob || file, source: c, downscaled: !!blob, size: c.width + '×' + c.height };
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
    if (onStep) onStep('بنتأكد من ملفات القراءة', 2);
    if (window.__mkOcrLocal) await preloadLangs(onStep);
    const prep = await prepare(file);
    const opts = { logger: m => { const ph = m && PHASES[m.status]; if (ph && onStep) onStep(ph[0], Math.round(ph[1] + (ph[2] - ph[1]) * (m.progress || 0))); } };
    if (window.__mkOcrLocal) {
      opts.workerPath = LOCAL + 'worker.min.js';
      opts.corePath = LOCAL + 'core';
      opts.langPath = window.__mkOcrLangPath || (LOCAL + 'lang');
      opts.workerBlobURL = false;
    }
    const worker = await T.createWorker('ara', 1, opts);
    const digitsRead = {};
    let text = '', words = [], conf = 0, source = prep.source, chars = 0;
    try {
      let { data } = await worker.recognize(prep.input, {}, { blocks: true });
      text = data.text || ''; conf = Math.round(data.confidence || 0); chars = text.length; words = collectWords(data);
      /* لو التصغير ضيّع النص، بنعيد المحاولة على الصورة الأصلية مرة واحدة */
      if (!text.trim() && prep.downscaled) {
        if (onStep) onStep('بيحاول تاني بالصورة الأصلية', 86);
        const orig = await prepare(file, true);
        source = orig.source;
        const again = await worker.recognize(orig.input, {}, { blocks: true });
        text = (again.data && again.data.text) || '';
        conf = Math.round((again.data && again.data.confidence) || 0);
        chars = text.length;
        words = collectWords(again.data || {});
      }
      const want = kind === 'poa'
        ? [['poaNumber', /رقم/, 6], ['year', /لسنة/, 4], ['serial', /المسلسل/, 8]]
        : [['nid', /القوم/, 14], ['serial', /المسلسل/, 8]];
      if (!window.__mkOcrHasEng) return { text, words, digitsRead, stats: { chars, conf, size: prep.size, cropped: !!prep.cropped, langs: 'ara' } };
      await worker.reinitialize('eng', 1);
      await worker.setParameters({ tessedit_char_whitelist: '0123456789', tessedit_pageseg_mode: '7' });
      for (let i = 0; i < want.length; i++) {
        const [key, re, count] = want[i];
        const strip = digitStrip(words, re, count);
        if (!strip) continue;
        if (onStep) onStep('بيقرأ الأرقام', 88 + Math.round(((i + 1) / want.length) * 10));
        const r = await worker.recognize(cropCanvas(source, strip, 3));
        const got = digits(r.data && r.data.text);
        if (got) digitsRead[key] = got;
      }
    } finally { try { await worker.terminate(); } catch (e) { /* ignore */ } }
    if (onStep) onStep('خلصت', 100);
    return { text, words, digitsRead, stats: { chars, conf, size: prep.size, cropped: !!prep.cropped, langs: window.__mkOcrHasEng ? 'ara+eng' : 'ara' } };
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
  const FIELD_ORDER = {
    id: [['name', 'الاسم'], ['national_id', 'الرقم القومي'], ['address', 'العنوان'], ['birth_date', 'تاريخ الميلاد'], ['serial', 'الرقم المسلسل']],
    poa: [['principal', 'الموكِّل'], ['poaNumber', 'رقم التوكيل'], ['year', 'سنة التوكيل'], ['serial', 'الرقم المسلسل'], ['office', 'مكتب التوثيق'], ['agent', 'الوكيل']]
  };
  function blobToBase64(blob) {
    return new Promise((res, rej) => {
      const fr = new FileReader();
      fr.onload = () => { const s = String(fr.result || ''); res(s.slice(s.indexOf(',') + 1)); };
      fr.onerror = () => rej(new Error('قراءة الصورة فشلت'));
      fr.readAsDataURL(blob);
    });
  }
  /* بيسأل موافقة صريحة قبل ما أي صورة تخرج من الجهاز، وبيوضح إنها لكل صورة */
  function askAiConsent(onYes) {
    const box = document.createElement('div');
    box.dir = 'rtl';
    box.style.cssText = 'position:fixed;inset:0;background:#0007;z-index:2147482600;display:flex;align-items:center;justify-content:center;padding:16px';
    const card = document.createElement('div');
    card.style.cssText = 'background:#fff;color:#243447;border-radius:14px;max-width:420px;padding:16px;box-shadow:0 10px 30px #0006;font-size:13px;line-height:1.9';
    card.innerHTML = '<b>الصورة هتخرج من الجهاز</b><br>'
      + 'لو كمّلت، صورة المستند هتتبعت لخدمة ' + AI.label + ' على الإنترنت لقراءتها، ومش هتتخزن عندهم في المسار ده.<br>'
      + 'ده بيحصل <b>لكل صورة</b> توافق عليها لوحدها، ومش تلقائي.<br><br>'
      + 'لو مش موافق، اقفل واستخدم القراءة على الجهاز.';
    const acts = document.createElement('div');
    acts.style.cssText = 'display:flex;gap:8px;justify-content:flex-end;margin-top:12px';
    const no = document.createElement('button');
    no.type = 'button'; no.className = 'btn light'; no.textContent = 'إلغاء';
    no.addEventListener('click', () => box.remove());
    const yes = document.createElement('button');
    yes.type = 'button'; yes.className = 'btn danger'; yes.textContent = 'موافق، ابعتها';
    yes.addEventListener('click', () => { box.remove(); onYes(); });
    acts.appendChild(no); acts.appendChild(yes);
    card.appendChild(acts); box.appendChild(card); document.body.appendChild(box);
  }
  /* الصورة بتتصغر قبل الإرسال (أقصى ضلع 1400) عشان تبقى خفيفة وسريعة */
  async function aiPayload(file) {
    const url = URL.createObjectURL(file);
    let img;
    try { img = await loadImg(url); } finally { setTimeout(() => URL.revokeObjectURL(url), 5000); }
    const w0 = img.naturalWidth || img.width, h0 = img.naturalHeight || img.height;
    const k = Math.min(1, AI.maxSide / Math.max(w0, h0));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w0 * k)); c.height = Math.max(1, Math.round(h0 * k));
    const ctx = c.getContext('2d'); ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise(res => { try { c.toBlob(res, 'image/jpeg', AI.q); } catch (e) { res(null); } });
    if (!blob) throw new Error('تعذر تجهيز الصورة');
    return { blob: blob, size: c.width + '×' + c.height };
  }
  async function aiRead(file, kind, onStep) {
    const c = fnClient();
    if (!c) throw new Error(aiMsg('net'));
    if (!file) throw new Error('مفيش صورة محفوظة للقراءة');
    if (onStep) onStep('بنجهّز الصورة للخدمة', 40);
    const p = await aiPayload(file);
    if (onStep) onStep('بيبعت الصورة للخدمة بموافقتك', 60);
    const b64 = await blobToBase64(p.blob);
    const r = await c.functions.invoke(AI.fn, { body: { kind: kind, mime: 'image/jpeg', image: b64 } });
    if (r.error) throw new Error(aiMsg(await fnErr(r.error)));
    const d = r.data || {};
    if (!d.fields) throw new Error(aiMsg(d.error || 'bad_json'));
    return d.fields;
  }

  /* لوحة مراجعة: الحقول قابلة للتعديل + النص الخام كامل، ومفيش كلمة «لا شيء» */
  function reviewPanel(kind, fields, rawText, stats, apply) {
    const old = document.getElementById('mkOcrReview');
    if (old) old.remove();
    const box = document.createElement('div');
    box.id = 'mkOcrReview';
    box.dir = 'rtl';
    box.style.cssText = 'position:fixed;inset:0;background:#0006;z-index:2147482500;display:flex;align-items:flex-end;justify-content:center';
    const card = document.createElement('div');
    card.style.cssText = 'background:#fff;color:#243447;border-radius:14px 14px 0 0;width:min(560px,100%);max-height:88vh;overflow:auto;padding:14px 16px 18px;box-shadow:0 -8px 30px #0005';
    box.appendChild(card);
    const h = document.createElement('div');
    h.style.cssText = 'font-weight:bold;font-size:15px;margin-bottom:4px';
    h.textContent = 'مراجعة القراءة (' + VER + ')';
    card.appendChild(h);
    const meta = document.createElement('div');
    meta.style.cssText = 'font-size:11px;margin-bottom:10px;opacity:.75';
    meta.textContent = 'حروف: ' + stats.chars + ' · ثقة: ' + stats.conf + '% · ' + stats.size + (stats.cropped ? ' (مقصوصة)' : '') + ' · ' + stats.langs;
    card.appendChild(meta);
    if (stats.conf < 60) {
      const warn = document.createElement('div');
      warn.style.cssText = 'font-size:12px;color:#b45309;background:#fef3c7;border-radius:9px;padding:8px 10px;margin-bottom:10px';
      warn.textContent = 'الصورة مش واضحة — صوّر البطاقة قريبة ومستقيمة. القيم اللي تحت تحتاج مراجعة.';
      card.appendChild(warn);
    }
    const inputs = {};
    (FIELD_ORDER[kind] || []).forEach(pair => {
      const key = pair[0], label = pair[1];
      const row = document.createElement('label');
      row.style.cssText = 'display:block;margin:0 0 8px';
      const t = document.createElement('div');
      t.style.cssText = 'font-size:12px;margin-bottom:3px;opacity:.8';
      t.textContent = label;
      const inp = document.createElement('input');
      inp.value = fields[key] || '';
      inp.style.cssText = 'width:100%;padding:9px 10px;border:1px solid #cbd5e1;border-radius:9px;font-size:14px;font-family:inherit';
      row.appendChild(t); row.appendChild(inp); card.appendChild(row);
      inputs[key] = inp;
    });
    const rawWrap = document.createElement('details');
    const sum = document.createElement('summary');
    sum.style.cssText = 'font-size:12px;cursor:pointer;margin:6px 0';
    sum.textContent = 'النص اللي رجع من الصورة (تقدر تنسخ منه)';
    const ta = document.createElement('textarea');
    ta.value = rawText || '';
    ta.dir = 'rtl';
    ta.style.cssText = 'width:100%;height:120px;font-size:12px;padding:8px;border:1px solid #cbd5e1;border-radius:9px;font-family:inherit';
    rawWrap.appendChild(sum); rawWrap.appendChild(ta); card.appendChild(rawWrap);
    const acts = document.createElement('div');
    acts.style.cssText = 'display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:12px';
    /* الزرار بيظهر بس بعد ما نتأكد إن الدالة شغالة ومفتاحها مضبوط — مفيش صورة بتتحرك قبل كده */
    if (stats.conf < 60 && aiReady()) {
      const slot = document.createElement('span');
      slot.style.cssText = 'align-self:center;font-size:11px;opacity:.7';
      slot.textContent = 'بنفحص خدمة الذكاء الاصطناعي…';
      acts.appendChild(slot);
      aiStatus().then(st => {
        slot.textContent = '';
        if (!st || !st.ok) {
          slot.textContent = 'الذكاء الاصطناعي مش متاح دلوقتي (' + aiMsg(st && st.why) + ')';
          return;
        }
        slot.style.cssText = 'align-self:center';
        const aiBtn = document.createElement('button');
        aiBtn.type = 'button'; aiBtn.className = 'btn light';
        aiBtn.textContent = '☁️ اقرأ بالذكاء الاصطناعي';
        if (st.remaining && st.remaining.day_left != null) aiBtn.title = 'المتبقي النهاردة: ' + st.remaining.day_left;
        aiBtn.style.cssText = 'font-size:12px';
        aiBtn.addEventListener('click', () => {
          askAiConsent(async () => {
            try {
              aiBtn.textContent = 'بيقرأ…'; aiBtn.disabled = true;
              const out = await aiRead(window.__mkOcrLastFile, kind, () => {});
              let n = 0;
              Object.keys(inputs).forEach(k => { if (out && out[k]) { inputs[k].value = String(out[k]); n++; } });
              if (n) { aiBtn.textContent = 'اتقرأ بالذكاء الاصطناعي ✓ (' + n + ' حقل)'; aiStatus(true); }
              else { aiBtn.textContent = 'الخدمة ما رجعتش حقول'; aiBtn.disabled = false; }
            } catch (e) {
              aiBtn.disabled = false;
              aiBtn.textContent = '☁️ اقرأ بالذكاء الاصطناعي';
              alert('الخدمة: ' + ((e && e.message) || e));
            }
          });
        });
        slot.appendChild(aiBtn);
      });
    }
    const cancel = document.createElement('button');
    cancel.type = 'button'; cancel.className = 'btn light'; cancel.textContent = 'إغلاق';
    cancel.addEventListener('click', () => box.remove());
    const ok = document.createElement('button');
    ok.type = 'button'; ok.className = 'btn goldbtn'; ok.textContent = 'اكتب في الفورم';
    ok.addEventListener('click', () => {
      const out = {};
      Object.keys(inputs).forEach(k => { out[k] = String(inputs[k].value || '').trim(); });
      box.remove();
      apply(out);
    });
    acts.appendChild(cancel); acts.appendChild(ok); card.appendChild(acts);
    document.body.appendChild(box);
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
    const tick = (label, pct) => { window.__mkOcrPhase = label + ' (' + pct + '%)'; status(label, pct, Math.round((Date.now() - t0) / 1000) + ' ثانية'
      + (pct < 88 ? ' · أول مرة بتنزّل ملفات القراءة (حوالي ٤ ميجا) وبتتخزن على الجهاز بعد كده' : '')); };
    window.__mkOcrLastFile = file;
    tick('بنجهّز القراءة', 0);
    try {
      const { text, words, digitsRead, stats } = await readImage(file, kind, tick);
      const fields = window.__mkOcrExtract(text, words, kind, digitsRead);
      const ms = Date.now() - t0;
      const got = Object.keys(fields).filter(k => fields[k]);
      const miss = Object.keys(fields).filter(k => !fields[k]);
      console.info('[MAKTABY ocr]', kind, ms + 'ms', stats, fields, (text || '').slice(0, 300));
      status('خلصت في ' + (ms / 1000).toFixed(1) + ' ثانية', 100);
      if (!got.length && !String(text || '').trim()) {
        alert('المحرك اشتغل بس ما رجعش أي نص من الصورة.\n'
          + 'الثقة: ' + stats.conf + '% · المقاس: ' + stats.size + ' · اللغات: ' + stats.langs
          + '\n\nجرّب صورة أوضح: البطاقة كلها داخل الصورة، إضاءة كويسة، ومن غير ميل.');
        return;
      }
      reviewPanel(kind, fields, text, stats, v => applyFields(kind, v));
    } catch (e) {
      status('تعذرت القراءة', 100);
      const name = (e && e.name) || 'Error';
      const msg = (e && e.message) || String(e);
      const phase = window.__mkOcrPhase || 'غير معروفة';
      console.error('[MAKTABY ocr] failed at', phase, name, msg, e && e.stack);
      alert('تعذرت قراءة الصورة في مرحلة «' + phase + '»:\n' + name + ': ' + msg);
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
  /* نفس الطلبات من جوه worker، عشان نعرف الفرق بين سياق الصفحة وسياق العامل */
  function workerProbe(urls) {
    return new Promise(resolve => {
      let done = false;
      const finish = v => { if (!done) { done = true; resolve(v); } };
      try {
        const src = 'self.onmessage = async (e) => { const out = []; for (const u of e.data) { const t0 = Date.now(); try { const r = await fetch(u); const b = await r.arrayBuffer(); out.push(u.split("/").pop() + " -> HTTP " + r.status + " | " + Math.round(b.byteLength / 1024) + " KB | " + (Date.now() - t0) + " ms"); } catch (err) { out.push(u.split("/").pop() + " -> FAIL " + (err && err.name || "Error") + ": " + (err && err.message || err)); } } self.postMessage(out); };';
        const w = new Worker(URL.createObjectURL(new Blob([src], { type: 'application/javascript' })));
        w.onmessage = e => { finish(e.data); w.terminate(); };
        w.onerror = e => { finish(['worker start failed: ' + (e && (e.message || e.type))]); };
        w.postMessage(urls);
        setTimeout(() => { try { w.terminate(); } catch (x) { /* ignore */ } finish(['no reply from the worker in 20s']); }, 20000);
      } catch (e) {
        finish(['worker start failed: ' + (e && e.message || e)]);
      }
    });
  }

  /* فحص سريع بضغطة: بيجيب كل ملفات القراءة ويوري كود الاستجابة والحجم والزمن على الشاشة */
  async function selfCheck() {
    try { await loadLib(); } catch (e) { /* الخطأ بيظهر في اللوحة */ }
    const files = ['tesseract.min.js', 'worker.min.js', 'core/tesseract-core-simd-lstm.wasm.js', 'lang/ara.traineddata.gz', 'lang/eng.traineddata.gz'];
    const rows = [];
    for (const f of files) {
      const u = LOCAL + f;
      const t0 = Date.now();
      try {
        const r = await fetch(u, { cache: 'no-store' });
        const b = await r.arrayBuffer();
        rows.push(f + ' → ' + (r.ok ? 'HTTP ' + r.status : 'فشل HTTP ' + r.status) + ' · ' + (b.byteLength / 1048576).toFixed(2) + ' ميجا · ' + (Date.now() - t0) + ' مللي');
      } catch (e) {
        rows.push(f + ' → فشل: ' + (e && e.message || e) + ' · ' + (Date.now() - t0) + ' مللي');
      }
    }
    const box = document.createElement('div');
    box.dir = 'rtl';
    box.style.cssText = 'position:fixed;inset:auto 8px 8px 8px;z-index:2147482400;background:#0f2f52;color:#fff;border-radius:12px;padding:12px 14px;font-size:12px;line-height:1.9;box-shadow:0 10px 30px #0006;max-height:70vh;overflow:auto';
    const head = document.createElement('div');
    head.style.cssText = 'font-weight:bold;margin-bottom:6px';
    head.textContent = 'فحص ملفات القراءة (' + VER + ') — ' + location.origin;
    box.appendChild(head);
    const mode = document.createElement('div');
    mode.style.cssText = 'opacity:.85;margin-bottom:6px';
    mode.textContent = 'assets: ' + (window.__mkOcrLocal ? 'local /ocr' : 'CDN (المحلي ما اتحملش)')
      + ' | service worker: ' + (navigator.serviceWorker && navigator.serviceWorker.controller ? 'active' : 'none')
      + (window.__mkOcrLibError ? ' | خطأ المحلي: ' + window.__mkOcrLibError : '');
    box.appendChild(mode);
    const sub = document.createElement('div');
    sub.style.cssText = 'opacity:.85;margin:6px 0 2px';
    sub.textContent = 'page fetch:';
    box.appendChild(sub);
    rows.forEach(r => { const d = document.createElement('div'); d.textContent = r; box.appendChild(d); });
    const sub2 = document.createElement('div');
    sub2.style.cssText = 'opacity:.85;margin:8px 0 2px';
    sub2.textContent = 'worker fetch:';
    box.appendChild(sub2);
    const wbox = document.createElement('div');
    wbox.textContent = '...';
    box.appendChild(wbox);
    const abs = u => new URL(u, location.href).href;
    workerProbe([abs(LOCAL + 'core/tesseract-core-simd-lstm.wasm.js'), abs(LOCAL + 'lang/ara.traineddata.gz')]).then(lines => {
      wbox.textContent = '';
      lines.forEach(l => { const d = document.createElement('div'); d.textContent = l; wbox.appendChild(d); });
    });
    const close = document.createElement('button');
    close.type = 'button'; close.className = 'btn light'; close.textContent = 'إغلاق'; close.style.marginTop = '8px';
    close.addEventListener('click', () => box.remove());
    box.appendChild(close);
    document.body.appendChild(box);
  }
  window.mkOcrSelfCheck = selfCheck;

  function attach(w, form) {
    if (document.querySelector('[data-mk-ocr="' + w.kind + '"]')) return;
    const bar = document.createElement('div');
    bar.setAttribute('data-mk-ocr-bar', w.kind);
    bar.dir = 'rtl';
    bar.style.cssText = 'display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:0 0 10px';
    const hint = document.createElement('small');
    hint.className = 'muted'; hint.textContent = 'القراءة على الجهاز — الصورة ما بتخرجش من المتصفح (' + VER + ')';
    bar.appendChild(mkBtn(w.kind, '📷 تصوير', true));
    bar.appendChild(mkBtn(w.kind, '🖼 من الجهاز', false));
    const chk = document.createElement('button');
    chk.type = 'button'; chk.className = 'btn light'; chk.textContent = '🔍 فحص';
    chk.style.cssText = 'font-size:11px;padding:6px 10px';
    chk.addEventListener('click', () => { selfCheck(); });
    bar.appendChild(chk);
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
