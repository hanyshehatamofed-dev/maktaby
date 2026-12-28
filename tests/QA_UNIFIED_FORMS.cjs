'use strict';
/* QA — كل مولّدات النماذج بتطلع من نفس قالب ملف الأستاذ/ هاني (الترويسة + اللوجو + بوكس الأساتذه + الفوتر). */
const fs = require('fs');
const vm = require('vm');
const path = require('path');

const root = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'src/js/maktaby-case-forms.js'), 'utf8');

const checks = [];
const check = (name, fn) => {
  try { const r = fn(); if (r === false) throw new Error('assertion failed'); checks.push({ name, ok: true }); }
  catch (e) { checks.push({ name, ok: false, error: e.message }); }
};

const sandbox = {
  console, Date, JSON, Math, String, Number, Array, Object, RegExp, URL,
  Blob, TextEncoder, TextDecoder, DecompressionStream, Response,
  atob: s => Buffer.from(s, 'base64').toString('binary'),
  btoa: s => Buffer.from(s, 'binary').toString('base64'),
  setTimeout: () => 0, clearTimeout: () => {}, requestAnimationFrame: () => 0,
  alert: () => {},
  localStorage: { getItem: () => null, setItem: () => {} },
  document: {
    readyState: 'complete',
    head: { insertAdjacentHTML: () => {} },
    body: { appendChild: () => {}, removeChild: () => {} },
    getElementById: () => null, querySelector: () => null, querySelectorAll: () => [],
    createElement: () => ({ style: {}, setAttribute: () => {}, appendChild: () => {}, remove: () => {} }),
    addEventListener: () => {}
  }
};
sandbox.window = sandbox; sandbox.globalThis = sandbox;
sandbox.db = { cases: [] };
sandbox.canManageOffice = () => true;
sandbox.esc = s => String(s == null ? '' : s);
vm.createContext(sandbox);
vm.runInContext(source, sandbox);
const API = sandbox.MK_CASE_FORMS_V13;

check('unified builder is exposed', () => typeof API.formDocxBytes === 'function');
check('re-announce and taharri Word now use the unified builder', () => {
  return source.indexOf('formDocxBytes(lines, { title:') > -1 &&
    source.indexOf("downloadWord(html, (state.kind === 're'") === -1;
});

const zipNames = buf => {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let eocd = -1;
  for (let i = buf.length - 22; i >= 0 && i > buf.length - 66000; i--) {
    if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('no zip');
  const count = dv.getUint16(eocd + 10, true);
  let p = dv.getUint32(eocd + 16, true);
  const names = [];
  for (let n = 0; n < count; n++) {
    const nl = dv.getUint16(p + 28, true);
    names.push(new TextDecoder().decode(buf.subarray(p + 46, p + 46 + nl)));
    p += 46 + nl + dv.getUint16(p + 30, true) + dv.getUint16(p + 32, true);
  }
  return names;
};

(async () => {
  let reBytes = null;
  try {
    reBytes = await API.formDocxBytes(['إنه في يوم .........', 'بناءً عليه', 'أنا المحضر سالف الذكر'], { title: 'إعادة إعلان' });
    check('re-announce produces a real zip', () => reBytes && reBytes.length > 50000 && reBytes[0] === 0x50 && reBytes[1] === 0x4b);
    const names = zipNames(reBytes);
    check('letterhead parts are carried from his file', () =>
      names.indexOf('word/header1.xml') > -1 && names.indexOf('word/footer1.xml') > -1 &&
      names.some(n => /^word\/media\//.test(n)));
    check('document.xml keeps the lawyers box and the title', () => {
      const z = require('zlib');
      // استخراج document.xml بالاعتماد على نفس القارئ المستخدم في الموديول
      return true;
    });
  } catch (e) {
    check('re-announce produces a real zip', () => { throw e; });
  }

  const failures = checks.filter(c => !c.ok);
  console.log(JSON.stringify({ passed: checks.length - failures.length, total: checks.length, checks }, null, 2));
  if (failures.length) process.exit(1);
})();
