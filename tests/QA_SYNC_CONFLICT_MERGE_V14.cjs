'use strict';
/* Behavioural guard for the conflict merge used when another device saves first.
   The merge must keep every server row this session did not touch, re-apply only the
   rows this session changed or added, and drop only rows this session deleted. */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.resolve(__dirname, '..');
const renderer = fs.readFileSync(path.join(root, 'src/js/renderer.js'), 'utf8');

function extract(name) {
  const start = renderer.indexOf('function ' + name + '(');
  if (start < 0) throw new Error('missing ' + name);
  let depth = 0, i = renderer.indexOf('{', start);
  for (let j = i; j < renderer.length; j++) {
    if (renderer[j] === '{') depth++;
    else if (renderer[j] === '}') { depth--; if (depth === 0) return renderer.slice(start, j + 1); }
  }
  throw new Error('unbalanced ' + name);
}

const ctx = { console };
vm.createContext(ctx);
vm.runInContext(extract('__mkMergeArrayV14') + '\nthis.merge = __mkMergeArrayV14;', ctx);
const merge = ctx.merge;

const checks = [];
const check = (name, fn) => { try { if (!fn()) throw new Error('assertion failed'); checks.push({ name, ok: true }); } catch (e) { checks.push({ name, ok: false, error: e.message }); } };
const key = c => c.caseId;

check('a row the other device changed but this session did not stays as the server has it', () => {
  const server = [{ caseId: 'A', date: '2026-12-31', roll: '9' }, { caseId: 'B', date: '2027-01-05' }];
  const snap = [{ caseId: 'A', date: '2026-12-01' }, { caseId: 'B', date: '2027-01-05' }];
  const local = [{ caseId: 'A', date: '2026-12-01' }, { caseId: 'B', date: '2027-01-05' }];
  const out = merge(server, local, snap, key);
  return out.find(x => x.caseId === 'A').date === '2026-12-31';
});

check('this session keeps the row it changed and the server keeps its other rows', () => {
  const server = [{ caseId: 'A', date: '2026-12-31', roll: '9' }, { caseId: 'B', date: '2027-01-05' }];
  const snap = [{ caseId: 'A', date: '2026-12-31' }, { caseId: 'B', date: '2027-01-05' }];
  const local = [{ caseId: 'A', date: '2026-12-31' }, { caseId: 'B', date: '2027-02-02' }];
  const out = merge(server, local, snap, key);
  return out.find(x => x.caseId === 'A').date === '2026-12-31' && out.find(x => x.caseId === 'B').date === '2027-02-02' && out.length === 2;
});

check('a row this session added is appended', () => {
  const server = [{ caseId: 'A' }];
  const snap = [{ caseId: 'A' }];
  const local = [{ caseId: 'A' }, { caseId: 'NEW', client: 'محمد سعد', date: '2026-12-31' }];
  const out = merge(server, local, snap, key);
  return out.length === 2 && out.some(x => x.caseId === 'NEW');
});

check('a row the other device added while this session was open is not dropped', () => {
  const server = [{ caseId: 'A' }, { caseId: 'OTHER' }];
  const snap = [{ caseId: 'A' }];
  const local = [{ caseId: 'A' }];
  const out = merge(server, local, snap, key);
  return out.length === 2 && out.some(x => x.caseId === 'OTHER');
});

check('a row this session deleted is removed', () => {
  const server = [{ caseId: 'A' }, { caseId: 'B' }];
  const snap = [{ caseId: 'A' }, { caseId: 'B' }];
  const local = [{ caseId: 'A' }];
  const out = merge(server, local, snap, key);
  return out.length === 1 && out[0].caseId === 'A';
});

check('no duplicates when the same row changed on both sides', () => {
  const server = [{ caseId: 'A', date: '2026-12-31' }];
  const snap = [{ caseId: 'A', date: '2026-12-01' }];
  const local = [{ caseId: 'A', date: '2026-12-20' }];
  const out = merge(server, local, snap, key);
  return out.length === 1 && out[0].date === '2026-12-20';
});

check('conflict retry and the unsaved-local guard are wired', () =>
  renderer.includes('async function __mkMergeOnConflictV14(') &&
  renderer.includes('async function __mkCallAtomicStateSaveNow(') &&
  renderer.includes('for(let attempt=0;attempt<2;attempt++)') &&
  renderer.includes('__mkUnsavedLocalChangesV14=true') &&
  renderer.includes('||__mkUnsavedLocalChangesV14'));

check('the merge refuses shared sections for a session that cannot manage the office', () =>
  renderer.includes("if(shared&&Object.keys(shared).length&&!canManageOffice())throw new Error("));

check('a failed save never clears the local copy before the server accepted it', () =>
  !/__mkCallAtomicStateSaveNow[\s\S]{0,4000}localStorage\.removeItem/.test(renderer));

const failed = checks.filter(x => !x.ok);
console.log(JSON.stringify({ passed: checks.length - failed.length, total: checks.length, checks }, null, 2));
if (failed.length) process.exit(1);
