'use strict';
/* QA — قسم «الشركات»: الجدولين + الصلاحيات (أدمن + مديرة المكتب) + سجل الكشف + فلاج الأتعاب.
   بيختبر الموديول نفسه في sandbox، وبيقرا ملف الـSQL للتأكد من الـRLS والأعمدة. */
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const { webcrypto } = require('crypto');

const root = path.resolve(__dirname, '..');
const modPath = path.join(root, 'src/js/maktaby-companies.js');
const sqlPath = path.join(root, 'supabase/sql/2027-01-01-companies.sql');
const rbPath = path.join(root, 'supabase/sql/2027-01-01-companies-rollback.sql');
const indexPath = path.join(root, 'src/index.html');

const source = fs.readFileSync(modPath, 'utf8');
const sql = fs.readFileSync(sqlPath, 'utf8');
const rollback = fs.readFileSync(rbPath, 'utf8');
const indexHtml = fs.readFileSync(indexPath, 'utf8');

const checks = [];
const check = (name, fn) => {
  try { const r = fn(); if (r === false) throw new Error('assertion failed'); checks.push({ name, ok: true }); }
  catch (e) { checks.push({ name, ok: false, error: e.message }); }
};
const checkAsync = async (name, fn) => {
  try { const r = await fn(); if (r === false) throw new Error('assertion failed'); checks.push({ name, ok: true }); }
  catch (e) { checks.push({ name, ok: false, error: e.message }); }
};

/* ---------- sandbox ---------- */
function makeSandbox(opts) {
  opts = opts || {};
  const navChildren = [];
  const nav = {
    children: navChildren,
    appendChild(el) { navChildren.push(el); return el; },
    querySelector(sel) {
      const key = /\[data-mk="([^"]+)"\]/.exec(sel);
      if (!key) return null;
      return navChildren.filter(x => x.dataset && x.dataset.mk === key[1])[0] || null;
    }
  };

  const inserts = [];
  const rows = opts.rows || [];
  const creds = opts.creds || [];

  function chain(resolveWith) {
    const obj = {
      select() { return obj; },
      order() { return obj; },
      limit() { return obj; },
      insert(payload) { inserts.push(payload); return { then: (f) => Promise.resolve(f({ error: null })) }; },
      then(onOk, onErr) { return Promise.resolve(onOk ? onOk(resolveWith) : resolveWith).catch(onErr); },
      catch(onErr) { return Promise.resolve(resolveWith).catch(onErr); }
    };
    return obj;
  }

  const sb = {
    from(table) {
      if (table === 'companies') return chain({ data: rows, error: null });
      if (table === 'company_credentials') return chain({ data: creds, error: null });
      if (table === 'company_credential_access_log') return chain({ data: [], error: null });
      return chain({ data: [], error: null });
    }
  };

  const overlays = {};
  const document = {
    readyState: 'complete',
    execCommand: () => true,
    body: { appendChild(el) { overlays[el.id] = el; }, removeChild() {} },
    head: { appendChild() {} },
    createElement(tag) {
      return {
        tagName: tag, style: {}, dataset: {}, textContent: '', innerHTML: '',
        setAttribute() {}, appendChild() {}, select() {}, focus() {},
        remove() { const i = navChildren.indexOf(this); if (i > -1) navChildren.splice(i, 1); },
        querySelector: () => null, querySelectorAll: () => []
      };
    },
    getElementById(id) { if (id === 'nav') return nav; return overlays[id] || null; },
    querySelector(sel) { if (sel === '#nav') return nav; return null; },
    querySelectorAll() { return []; },
    addEventListener() {}
  };

  const sandbox = {
    console, Date, JSON, Math, String, Number, Array, Object, RegExp, Promise,
    TextEncoder, TextDecoder, Uint8Array, isFinite, setTimeout: () => 0, clearTimeout: () => {},
    alert: () => {}, confirm: () => true,
    btoa: (x) => Buffer.from(String(x), 'binary').toString('base64'),
    atob: (x) => Buffer.from(String(x), 'base64').toString('binary'),
    crypto: webcrypto,
    localStorage: { getItem: () => null, setItem: () => {} },
    document,
    sb,
    currentUser: opts.currentUser || { id: 'u-1', name: 'هاني', email: 'hanyshehatamofed@gmail.com', role: 'admin' },
    isAdmin: () => (opts.currentUser || {}).role === 'admin',
    canManageOffice: () => ['admin', 'office_manager'].includes((opts.currentUser || {}).role),
    /* نفس قاعدة التطبيق الحقيقية: isAdmin && إيميل صاحب الأتعاب */
    canFees: () => opts.canFees !== undefined ? opts.canFees :
      ((opts.currentUser || {}).role === 'admin' && String((opts.currentUser || {}).email || '').toLowerCase() === 'hanyshehatamofed@gmail.com')
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.__nav = nav;
  sandbox.__inserts = inserts;
  sandbox.__overlays = overlays;
  vm.createContext(sandbox);
  vm.runInContext(source, sandbox);
  return sandbox;
}

const ADMIN = { id: 'u-1', name: 'هاني', email: 'hanyshehatamofed@gmail.com', role: 'admin' };
const MANAGER = { id: 'u-2', name: 'أماني', email: 'amani@maktaby.test', role: 'office_manager' };
const EMPLOYEE = { id: 'u-3', name: 'موظف', email: 'emp@maktaby.test', role: 'employee' };

const SAMPLE = [
  { id: 'c1', name: 'شركة النور', tax_file_no: '111', commercial_register_no: '222', return_filed_at: '2026-03-01', return_prev_amount: 1000, return_current_amount: 1500, fees_paid: 5000, system_paid: 1200, profit: 3800 },
  { id: 'c2', name: 'شركة الأمل', tax_file_no: '333', commercial_register_no: '444', return_filed_at: null, return_prev_amount: 0, return_current_amount: 900, fees_paid: 2000, system_paid: 2400, profit: -400 }
];

(async () => {
  /* ---------- الموديول ---------- */
  check('module initializes', () => makeSandbox({ rows: SAMPLE }).__mkCompaniesV1 === true);

  check('nav button shows for admin', () => {
    const sbx = makeSandbox({ rows: SAMPLE, currentUser: ADMIN });
    sbx.mkCompaniesPage();
    const btn = sbx.__nav.querySelector('[data-mk="companies"]');
    return !!btn && btn.textContent === 'الشركات';
  });

  check('nav button shows for office manager (أماني)', () => {
    const sbx = makeSandbox({ rows: SAMPLE, currentUser: MANAGER });
    const btn = sbx.__nav.querySelector('[data-mk="companies"]');
    return !!btn && btn.textContent === 'الشركات';
  });

  check('nav button hidden for employee', () => {
    const sbx = makeSandbox({ rows: SAMPLE, currentUser: EMPLOYEE });
    return sbx.__nav.querySelector('[data-mk="companies"]') === null;
  });

  check('admin sees fees + profit columns and totals', () => {
    const sbx = makeSandbox({ rows: SAMPLE, currentUser: ADMIN, canFees: true });
    sbx.mkCompaniesState.rows = SAMPLE;
    const html = sbx.mkCompaniesPage();
    return html.includes('الأرباح') && html.includes('الأتعاب المدفوعة') &&
      html.includes('3,800.00') && html.includes('الإجمالي') && html.includes('3,400.00');
  });

  check('office manager does not see fees or profit (admin-only flag)', () => {
    const sbx = makeSandbox({ rows: SAMPLE, currentUser: MANAGER });
    sbx.mkCompaniesState.rows = SAMPLE;
    const html = sbx.mkCompaniesPage();
    const leaks = ['3,800.00', '5,000.00', '2,000.00', '1,200.00', '2,400.00', '3,400.00'];
    return html.includes('صلاحية الإدارة') && !leaks.some(v => html.includes(v));
  });

  check('money flag is a single switch, manager off by default', () => {
    const sbx = makeSandbox({ rows: SAMPLE, currentUser: MANAGER });
    return sbx.mkCompaniesCanSeeMoney() === false &&
      /MONEY_VISIBLE_TO_MANAGER = false;/.test(source);
  });

  check('manager still sees the non-money columns (tax file, register, username)', () => {
    const sbx = makeSandbox({ rows: SAMPLE, currentUser: MANAGER });
    sbx.mkCompaniesState.rows = SAMPLE;
    const html = sbx.mkCompaniesPage();
    return html.includes('شركة النور') && html.includes('111') && html.includes('222') && html.includes('الملف الضريبي');
  });

  await checkAsync('password encrypt/decrypt round trip (AES-GCM)', async () => {
    const sbx = makeSandbox({ rows: SAMPLE });
    const enc = await sbx.mkCompaniesEncrypt('office-phrase', 'P@ssw0rd-2027');
    if (!/^v1\./.test(enc)) throw new Error('bad envelope: ' + enc);
    const dec = await sbx.mkCompaniesDecrypt('office-phrase', enc);
    if (dec !== 'P@ssw0rd-2027') throw new Error('round trip mismatch');
    let failed = false;
    try { await sbx.mkCompaniesDecrypt('wrong-phrase', enc); } catch (e) { failed = true; }
    return failed;
  });

  await checkAsync('reveal is logged with user + company + result', async () => {
    const sbx = makeSandbox({ rows: SAMPLE, currentUser: MANAGER });
    sbx.mkCompaniesLogAccess('c1', true);
    await new Promise(r => setTimeout(r, 0));
    const row = sbx.__inserts[0];
    return !!row && row.company_id === 'c1' && row.user_id === 'u-2' &&
      row.user_name === 'أماني' && row.ok === true && row.action === 'reveal';
  });

  check('reveal button is shown to the manager (not admin-only)', () => {
    const sbx = makeSandbox({
      rows: SAMPLE, currentUser: MANAGER,
      creds: [{ company_id: 'c1', username: 'taxuser', password_enc: 'v1.a.b.c' }]
    });
    sbx.mkCompaniesState.rows = SAMPLE;
    sbx.mkCompaniesState.creds = { c1: { company_id: 'c1', username: 'taxuser', password_enc: 'v1.a.b.c' } };
    const html = sbx.mkCompaniesPage();
    return html.includes('data-reveal="c1"') && html.includes('taxuser');
  });

  check('audit log entry point is admin-only', () => {
    const aSbx = makeSandbox({ rows: SAMPLE, currentUser: ADMIN }); aSbx.mkCompaniesState.rows = SAMPLE;
    const mSbx = makeSandbox({ rows: SAMPLE, currentUser: MANAGER }); mSbx.mkCompaniesState.rows = SAMPLE;
    const adminHtml = aSbx.mkCompaniesPage();
    const mgrHtml = mSbx.mkCompaniesPage();
    return adminHtml.includes('data-log') && !mgrHtml.includes('data-log');
  });

  /* ---------- موقع الضرائب (زرار + نسخ) ---------- */
  check('tax portal URL is hardcoded and is the ETA portal', () => {
    const sbx = makeSandbox({ rows: SAMPLE });
    return sbx.mkCompaniesPortalUrl() === 'https://portal.eta.gov.eg/ar/home' &&
      /var TAX_PORTAL_URL = 'https:\/\/portal\.eta\.gov\.eg\/ar\/home';/.test(source);
  });

  check('portal URL never comes from row data', () => {
    const fn = /function openTaxPortal\(\) \{([\s\S]*?)\n  \}/.exec(source);
    if (!fn) throw new Error('openTaxPortal not found');
    const body = fn[1];
    return body.includes('window.open(TAX_PORTAL_URL') && !/\brow\b|\.url\b|link|href/.test(body);
  });

  check('portal opens in a new tab with noopener', () => {
    let opened = null;
    const sbx = makeSandbox({ rows: SAMPLE, currentUser: MANAGER });
    sbx.window.open = (u, t, f) => { opened = { u, t, f }; return null; };
    sbx.mkCompaniesOpenPortal();
    return opened && opened.u === 'https://portal.eta.gov.eg/ar/home' && opened.t === '_blank' &&
      /noopener/.test(String(opened.f)) && /noreferrer/.test(String(opened.f));
  });

  check('each row has the open-portal button for admin and manager', () => {
    const a = makeSandbox({ rows: SAMPLE, currentUser: ADMIN }); a.mkCompaniesState.rows = SAMPLE;
    const m = makeSandbox({ rows: SAMPLE, currentUser: MANAGER }); m.mkCompaniesState.rows = SAMPLE;
    const ah = a.mkCompaniesPage(), mh = m.mkCompaniesPage();
    return ah.includes('data-portal="c1"') && mh.includes('data-portal="c1"') &&
      ah.includes('موقع الضرائب ↗') && /title="افتح موقع مصلحة الضرائب/.test(ah);
  });

  await checkAsync('copy is logged as action=copy (not reveal)', async () => {
    const sbx = makeSandbox({ rows: SAMPLE, currentUser: MANAGER });
    sbx.mkCompaniesLogAccess('c1', true, 'copy');
    await new Promise(r => setTimeout(r, 0));
    const row = sbx.__inserts[0];
    return !!row && row.action === 'copy' && row.company_id === 'c1' && row.ok === true;
  });

  await checkAsync('copyText copies without the clipboard API (fallback path)', async () => {
    const sbx = makeSandbox({ rows: SAMPLE });
    const ok = await sbx.mkCompaniesCopyText('P@ssw0rd-2027');
    return ok === true;
  });

  check('audit log labels a copy as نسخ and a reveal as كشف', () => {
    return /g\.action === 'copy' \? 'نسخ' : 'كشف'/.test(source);
  });

  check('reveal dialog offers copy-user, copy-pass and open-portal', () => {
    const src = source;
    return /data-copy-user/.test(src) && /data-copy-pass/.test(src) && /data-open-portal/.test(src) &&
      /البرنامج بينسخ بس/.test(src);
  });

  check('no autofill: module never touches another origin', () => {
    // لا fetch ولا postMessage ولا حقن في تاب تاني — النسخ يدوي بيد المستخدم
    return !/postMessage\(/.test(source) && !/document\.cookie/.test(source) &&
      !/fetch\(TAX_PORTAL_URL/.test(source);
  });

  /* ---------- الـSQL ---------- */
  check('sql: companies table with generated profit column', () =>
    /create table if not exists public\.companies/i.test(sql) &&
    /profit[\s\S]{0,80}generated always as/i.test(sql));

  check('sql: office manager + admin can read companies', () =>
    /create policy companies_read[\s\S]{0,200}maktaby_is_office_manager\(\)/i.test(sql));

  check('sql: credentials readable by office manager (not admin only)', () =>
    /create policy credentials_admin[\s\S]{0,300}maktaby_is_office_manager\(\)/i.test(sql) &&
    !/create policy credentials_admin[\s\S]{0,200}using \(public\.maktaby_is_admin\(\)\)/i.test(sql));

  check('sql: access log table exists with admin-only select', () =>
    /create table if not exists public\.company_credential_access_log/i.test(sql) &&
    /create policy cc_log_read[\s\S]{0,160}maktaby_is_admin\(\)/i.test(sql) &&
    /create policy cc_log_insert[\s\S]{0,160}maktaby_is_office_manager\(\)/i.test(sql));

  check('sql: helper functions for admin and office manager', () =>
    /function public\.maktaby_is_admin/i.test(sql) &&
    /function public\.maktaby_is_office_manager/i.test(sql));

  check('rollback drops log + credentials + companies in order', () => {
    const order = ['company_credential_access_log', 'company_credentials', 'companies'].map(t => rollback.indexOf('drop table if exists public.' + t));
    return order[0] > -1 && order[0] < order[1] && order[1] < order[2];
  });

  /* ---------- الشحن ---------- */
  check('index.html defers the companies module', () =>
    /js\/maktaby-companies\.js',\s*'companies section'/.test(indexHtml));

  const failures = checks.filter(c => !c.ok);
  console.log(JSON.stringify({ passed: checks.length - failures.length, total: checks.length, checks }, null, 2));
  if (failures.length) process.exit(1);
})();
