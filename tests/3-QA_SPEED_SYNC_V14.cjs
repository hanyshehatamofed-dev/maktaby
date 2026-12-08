'use strict';
// Static regression checks for the v14 speed batch (sync + navigation).
// These are source-level guards; they do not replace the live browser measurements.
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const renderer = fs.readFileSync(path.join(root, 'src/js/renderer.js'), 'utf8');
const parts = fs.readFileSync(path.join(root, 'src/js/renderer-parts/02-core-state-cloud.js'), 'utf8');
const sync = fs.readFileSync(path.join(root, 'src/js/renderer-parts/10-cross-client-sync.js'), 'utf8');
const poa = fs.readFileSync(path.join(root, 'src/js/renderer-parts/04-segment-03.js'), 'utf8');
const checks = [
  ['polling checks freshness before downloading the office state', /const stale=\(typeof mkStateIsStale==='function'\)\?await mkStateIsStale\(\):true;[\s\S]{0,220}?if\(!stale\)/.test(sync)],
  ['a quiet poll skips loadCloudState entirely', /if\(!stale\)\{lastSuccessfulSync=Date\.now\(\);status\('متصل ومتزامن ✓'\);return;\}/.test(sync)],
  ['freshness probe reads revisions only, never the state payload', /select\('updated_at'\)/.test(parts) && !/sb\.from\('office_shared_state'\)\.select\('data/.test(parts.split('async function mkFetchSyncMarkers')[1].split('async function mkStateIsStale')[0])],
  ['freshness probe fails safe when it cannot prove freshness', /catch\(_\)\{return null;\}/.test(parts) && /if\(!fresh\)return true;/.test(parts)],
  ['a five-minute full refresh backstop remains', /__mkMarkerSkips>=20/.test(parts)],
  ['probe markers are remembered after every accepted load', /try\{__mkRememberMarkers\(await mkFetchSyncMarkers\(\)\);\}catch\(_\)\{\}/.test(parts)],
  ['saves keep the freshness baseline in step with new revisions', /__mkTouchMarkers\(\{office:cloudStateVersions\.office_shared_state,employee:cloudStateVersions\.employee_shared_state,financial:cloudStateVersions\.office_financial_state\}\)/.test(parts)],
  ['the ledger is read only when its own rows changed', /if\(isAdmin\(\)&&__mkFinancialIsDirty\(\)\)\{/.test(parts)],
  ['the ledger fingerprint is refreshed after save and after a ledger write', (parts.match(/__mkRememberFinancialFingerprint\(\);/g) || []).length >= 3],
  ['an unchanged ledger leaves the financial payload empty so the delta path runs', /let merged=null, financialPayload=null;/.test(parts) && /callAtomicStateSave\(\{shared:sharedPayload\(\),employee:employeePayload\(\),financial:financialPayload\}\)/.test(parts)],
  ['the delta path still guards revisions for both state rows', /p_expected_shared_updated_at:a\?cloudStateVersions\.office_shared_state:null,p_expected_employee_updated_at:b\?cloudStateVersions\.employee_shared_state:null/.test(renderer)],
  ['the delta path is still admin-independent and financial-free', /if\(financial===null&&shared!==null&&employee!==null\)/.test(parts)],
  ['loads prime the delta baseline so the first save is not a full upload', /__mkServerSnapshot=\{shared:__mkSnapshotOf\(sharedPayload\(\)\),employee:__mkSnapshotOf\(employeePayload\(\)\)\}/.test(parts)],
  ['the sync diagnostics expose the probe state without data', /freshnessProbe:typeof __mkMarkerSignature==='function'/.test(sync) && /skippedFullLoads:/.test(sync)],
  ['the power-of-attorney register renders a page of rows', /const poaLimit=Math\.max\(100,Number\(window\.poaLimit\)\|\|200\);/.test(poa) && /const shown=list\.slice\(0,poaLimit\);/.test(poa)],
  ['the register keeps a show-more control for the remaining rows', /عرض المزيد \(\$\{\(list\.length-shown\.length\)/.test(poa)],
  ['searching the register resets the page size', /window\.poaSearch=this\.value;window\.poaLimit=200;/.test(poa)],
];
let passed = 0;
for (const [name, ok] of checks) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`);
  if (ok) passed++;
}
console.log(JSON.stringify({ passed, total: checks.length, scope: 'static-only' }, null, 2));
if (passed !== checks.length) process.exitCode = 1;
