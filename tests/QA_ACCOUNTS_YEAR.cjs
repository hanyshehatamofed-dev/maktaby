'use strict';
/* QA — الحسابات سنة بسنة + ربط بنود المرتبات بصفحة الرواتب.
   فحص ثابت على الكود: مفيش أي كتابة على قاعدة البيانات من موديول السنة. */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const year = fs.readFileSync(path.join(root, 'src/js/maktaby-accounts-year.js'), 'utf8');
const part = fs.readFileSync(path.join(root, 'src/js/renderer-parts/03-segment-02.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'src/index.html'), 'utf8');

const checks = [];
const check = (name, fn) => {
  try { const r = fn(); if (r === false) throw new Error('assertion failed'); checks.push({ name, ok: true }); }
  catch (e) { checks.push({ name, ok: false, error: e.message }); }
};

check('year module is lazy-loaded, not in the core renderer', () => {
  const parts = fs.readdirSync(path.join(root, 'src/js/renderer-parts'));
  return !parts.some(f => /accounts-year/.test(f)) && /maktaby-accounts-year\.js/.test(html);
});

check('annual summary sums income, expenses and net', () => {
  return /function summary\(y\)/.test(year) && /net:income-\(manual\+empT\)/.test(year);
});

check('closed years are stored and read from the office state', () => {
  return /db\.closedYears/.test(year) && /const closed=y=>/.test(year) && /closedAt/.test(year);
});

check('closing a year needs an explicit confirm and admin rights', () => {
  return /function closeY\(y\)\{[\s\S]*?if\(!isAdmin\(\)\|\|closed\(y\)\)return;[\s\S]*?confirm\(/.test(year);
});

check('a guard blocks saving changes to closed-year entries', () => {
  return /function sig\(\)/.test(year) && /save=w/.test(year) && /سنة مقفولة/.test(year);
});

check('CSV and PDF export exist for the year statement', () => {
  return /function csv\(y\)/.test(year) && /function pdf\(y\)/.test(year) && /maktaby-account-/.test(year);
});

check('salary commitments read the amount from payrollSettings', () => {
  return /payrollSettings/.test(part) && /salaryLinked/.test(part) && /monthlySalary/.test(part);
});

check('salary matching normalises Arabic letters and honorifics', () => {
  return /\[إأآٱ\]/.test(part) && /replace\(\/ى\/g,'ي'\)/.test(part) && /replace\(\/ة\/g,'ه'\)/.test(part);
});

check('year module never writes to the database directly', () => {
  const stripped = year.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\n)\s*\/\/.*$/gm, '');
  return !/sb\.from\(/.test(stripped) && !/\.insert\(|\.update\(|\.delete\(/.test(stripped);
});

const failures = checks.filter(c => !c.ok);
console.log(JSON.stringify({ passed: checks.length - failures.length, total: checks.length, checks }, null, 2));
if (failures.length) process.exit(1);
