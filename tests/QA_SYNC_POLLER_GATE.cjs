'use strict';
/* QA — المزامنة ما تسألش القاعدة باستمرار وهي متصلة بـRealtime. */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'src/js/renderer-parts/10-cross-client-sync.js'), 'utf8');

const checks = [];
const check = (name, fn) => {
  try { const r = fn(); if (r === false) throw new Error('assertion failed'); checks.push({ name, ok: true }); }
  catch (e) { checks.push({ name, ok: false, error: e.message }); }
};

check('realtime state is tracked from the subscription callback', () => {
  return /\.subscribe\(\(state\)=>\{\s*\n\s*realtimeState=state;/.test(src);
});

check('fallback poller skips while Realtime is SUBSCRIBED', () => {
  const m = /poller=setInterval\(\(\)=>\{([\s\S]*?)\},15000\);/.exec(src);
  if (!m) throw new Error('poller interval not found');
  return /if\(document\.hidden\)return;/.test(m[1]) && /realtimeState==='SUBSCRIBED'/.test(m[1]) && /safeRefresh\('15-second-fallback'\)/.test(m[1]);
});

check('approval poller is gated the same way', () => {
  const m = /approvalPoller=setInterval\(\(\)=>\{([\s\S]*?)\},20000\);/.exec(src);
  if (!m) throw new Error('approval poller not found');
  return /if\(document\.hidden\)return;/.test(m[1]) && /realtimeState==='SUBSCRIBED'/.test(m[1]);
});

check('a slow safety net still runs while Realtime is live', () => {
  const m = /safetyPoller=setInterval\(\(\)=>\{([\s\S]*?)\},300000\);/.exec(src);
  if (!m) throw new Error('safety poller not found');
  return /realtimeState!=='SUBSCRIBED'/.test(m[1]) && /safeRefresh\('5-minute-safety-net'\)/.test(m[1]);
});

check('hidden tabs do no background polling at all', () => {
  return (src.match(/if\(document\.hidden\)return;/g) || []).length >= 3;
});

check('no data writes added', () => {
  const stripped = src.replace(/\/\*[\s\S]*?\*\//g, '');
  return !/\bsb\.from\(/.test(stripped) && !/\.insert\(|\.update\(|\.delete\(/.test(stripped);
});

check('version-stamp probe is skipped while Realtime is live', () => {
  const extras = fs.readFileSync(path.join(root, 'src/js/maktaby-office-extras.js'), 'utf8');
  const m = /function gate\(fn\)\{([\s\S]*?)return async function\(\)\{([\s\S]*?)if\(!currentUser/.exec(extras);
  if (!m) throw new Error('gate not found in office-extras');
  return /__mkRealtimeState==='SUBSCRIBED'/.test(m[2]);
});

check('realtime state is published for other modules', () => {
  return /window\.__mkRealtimeState=state;/.test(src);
});

const failures = checks.filter(c => !c.ok);
console.log(JSON.stringify({ passed: checks.length - failures.length, total: checks.length, checks }, null, 2));
if (failures.length) process.exit(1);
