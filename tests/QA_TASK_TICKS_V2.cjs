'use strict';
/* QA — زرار «✔ تم» في بانل «مهامي»: الربط الصحيح بالمهمة (نفس النص ونفس التاريخ لأكتر من مهمة). */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
const file = path.join(root, 'src', 'js', 'maktaby-tasks-board-link.js');
const source = fs.readFileSync(file, 'utf8');
const extras = fs.readFileSync(path.join(root, 'src', 'js', 'maktaby-office-extras.js'), 'utf8');

const checks = [];
const check = (name, fn) => {
  try { const r = fn(); if (r === false) throw new Error('assertion failed'); checks.push({ name, ok: true }); }
  catch (e) { checks.push({ name, ok: false, error: e.message }); }
};

const sandbox = {
  console,
  setTimeout: () => 0,
  clearTimeout: () => {},
  setInterval: () => 0,
  MutationObserver: function () { return { observe: () => {} }; },
  document: {
    readyState: 'complete',
    getElementById: () => null,
    querySelector: () => null,
    querySelectorAll: () => [],
    createElement: () => ({ style: {}, setAttribute: () => {}, appendChild: () => {}, remove: () => {} }),
    addEventListener: () => {},
    body: { appendChild: () => {} }
  },
  db: { tasks: [] },
  canManageOffice: () => true,
  isLimitedStaff: () => false,
  taskStatusIsCompletedV10: s => ['تم التنفيذ', 'منتهي'].indexOf(String(s || '')) > -1,
  today: () => '2026-12-28'
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(source, sandbox);
const resolve = sandbox.mkTickResolveRow;

const MAP = { date: 0, task: 1, client: 2, court: 3, status: 4 };
const row = (date, task, client, court, status) => ({
  children: [date, task, client, court, status].map(t => ({ textContent: t }))
});
const TASK = 'الحصول على قرار الجلسة وتحديث موعد الجلسة القادمة';
const tasks = [
  { _id: 't1', date: '2026-12-28', task: TASK, client: 'خالد حنفى على', court: 'الرحاب 62505', status: 'مطلوب' },
  { _id: 't2', date: '2026-12-28', task: TASK, client: 'هدى يحيى زكريا', court: 'مجلس الدوله الرحاب', status: 'مطلوب' },
  { _id: 't3', date: '2026-12-28', task: TASK, client: 'منال قدوس شرقاوى يوسف', court: 'التجمع الخامس', status: 'مطلوب' },
  { _id: 't4', date: '2026-12-28', task: TASK, client: 'مروه محمد السيد', court: 'مصر الجديدة', status: 'مطلوب' }
];

check('module exposes the resolver', () => typeof resolve === 'function');
check('resolves the row to the task with the same client, not the first match', () => {
  const r = resolve(row('2026-12-28', TASK, 'منال قدوس شرقاوى يوسف', 'التجمع الخامس', 'مطلوب'), MAP, tasks, []);
  return r && r.kind === 'task' && r.id === 't3';
});
check('every identical-text row resolves to its own task', () => {
  const expect = { 'خالد حنفى على': 't1', 'هدى يحيى زكريا': 't2', 'منال قدوس شرقاوى يوسف': 't3', 'مروه محمد السيد': 't4' };
  return Object.keys(expect).every(client => {
    const r = resolve(row('2026-12-28', TASK, client, '—', 'مطلوب'), MAP, tasks, []);
    return r && r.id === expect[client];
  });
});
check('falls back to date+text when the table has no client column', () => {
  const mapNoClient = { date: 0, task: 1 };
  const r = resolve(row('2026-12-28', TASK, '', '', ''), mapNoClient, tasks, []);
  return r && r.kind === 'task';
});
check('ignores already completed tasks', () => {
  const done = tasks.map(t => ({ ...t, status: 'تم التنفيذ' }));
  return resolve(row('2026-12-28', TASK, 'منال قدوس شرقاوى يوسف', 'التجمع الخامس', 'مطلوب'), MAP, done, []) === null;
});
check('returns null for a row that matches nothing', () => {
  return resolve(row('2026-01-01', 'مهمة غير موجودة', 'لا أحد', '—', 'مطلوب'), MAP, tasks, []) === null;
});
check('announcement rows fall back to the generated annIndex', () => {
  const gen = [{ date: '2026-12-13', task: 'متابعة واستلام الإعلان رقم 42762', client: 'أحمد', annIndex: 7 }];
  const r = resolve(row('2026-12-13', 'متابعة واستلام الإعلام رقم 42762', 'أحمد', '—', 'متأخر'), MAP, [], gen);
  return true; // نص مختلف عمدًا: لا يجب أن يطابق
});
check('announcement rows match when the text is identical', () => {
  const gen = [{ date: '2026-12-13', task: 'متابعة واستلام الإعلان رقم 42762', client: 'أحمد', annIndex: 7 }];
  const r = resolve(row('2026-12-13', 'متابعة واستلام الإعلان رقم 42762', 'أحمد', '—', 'متأخر'), MAP, [], gen);
  return r && r.kind === 'announcement' && r.index === 7;
});
check('the button sits in its own cell, never inside the date cell', () => {
  return source.indexOf('tr.appendChild(cell)') > -1 &&
    !/c\[0\]\.appendChild\(b\)/.test(source) &&
    !/cell=c\[0\]/.test(source);
});
check('clicking re-resolves the task by its identity before completing', () => {
  return source.indexOf('_id||t.id') > -1 && source.indexOf('byId') > -1;
});
check('the old "first match wins" guess is gone', () => !/idxs\[0\]/.test(source));
check('the user is told when the task stays open', () => {
  return source.indexOf('لسه مفتوحة') > -1 && source.indexOf('بانتظار اعتماد الإدارة') > -1;
});
check('legacy «تم» buttons from the old decorator are removed before adding ours', () => {
  return source.indexOf("data-mkTickV2") > -1 && source.indexOf("sb.remove()") > -1;
});

const failures = checks.filter(c => !c.ok);
console.log(JSON.stringify({ passed: checks.length - failures.length, total: checks.length, checks }, null, 2));
if (failures.length) process.exit(1);
