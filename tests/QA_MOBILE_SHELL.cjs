'use strict';
/* QA — شكل البرنامج على الموبايل: شريط سفلي ثابت بالأقسام الرئيسية + هيدر رفيع + كارت الحساب في «المزيد».
   بيفحص الموديول نفسه (سكربت الـBatch 3 المسؤول عن الشريط) وقواعد الـCSS، من غير أي منطق بيانات. */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const partPath = path.join(root, 'src/js/renderer-parts/20-batch3-batch4.js');
const shellPath = path.join(root, 'src/js/maktaby-mobile-shell.js');
/* شل الموبايل اتفصل من الـcore renderer (يناير ٢٠٢٧): الشريط والهيدر والشيت بقوا في موديول مستقل،
   فبنفحص الموديول الجديد + الجزء اللي فضل في 20-batch3-batch4.js مع بعض. */
const src = fs.readFileSync(shellPath, 'utf8') + '\n' + fs.readFileSync(partPath, 'utf8');

const checks = [];
const check = (name, fn) => {
  try { const r = fn(); if (r === false) throw new Error('assertion failed'); checks.push({ name, ok: true }); }
  catch (e) { checks.push({ name, ok: false, error: e.message }); }
};

/* ---------- الشريط السفلي ---------- */
check('bottom bar carries the five main sections + المزيد', () => {
  const m = /const MAIN=\[([\s\S]*?)\];/.exec(src);
  if (!m) throw new Error('MAIN not found');
  const body = m[1];
  const pages = [...body.matchAll(/\['([A-Za-z]+)'/g)].map(x => x[1]);
  return pages.length === 5 &&
    pages.join(',') === 'dashboard,clientsHub,cases,annHub,officeAccounts' &&
    /data-p='more'|dataset\.p='more'/.test(src) && /المزيد/.test(src);
});

check('bottom bar is fixed to the bottom with safe-area padding', () => {
  return /#mkBottomBar\{position:fixed;left:0;right:0;bottom:0/.test(src) &&
    /#mkBottomBar\{[^}]*env\(safe-area-inset-bottom\)/.test(src);
});

check('active tab is gold with its own icon colour', () => {
  return /#mkBottomBar button\.on\{color:#8a6a12;background:#fdf6e6\}/.test(src) &&
    /#mkBottomBar button\.on i\{color:#c9a227\}/.test(src);
});

check('active tab follows sub-pages (client file, tasks, accounts)', () => {
  return /const GROUPS=\{dashboard:\['dashboard'\],clientsHub:\['clientsHub','clients','clientProfile'\]/.test(src) &&
    /annHub:\['annHub','tasks','announcements','enumerations'/.test(src) &&
    /officeAccounts:\['officeAccounts','accounts','income'/.test(src) &&
    /GROUPS\[p\]\|\|\[p\]/.test(src);
});

/* ---------- الهيدر الرفيع ---------- */
check('slim top bar shows the current page title + logo + search', () => {
  return /function buildTopBar\(\)/.test(src) &&
    /mk-top-title/.test(src) && /mkTopSearch/.test(src) &&
    /function pageTitle\(\)/.test(src) && /function paintTopBar\(\)/.test(src);
});

check('top bar hides on scroll down and comes back on scroll up', () => {
  return /function onScroll\(\)/.test(src) &&
    /y>lastY\+6&&y>70/.test(src) && /t\.classList\.add\('hide'\)/.test(src) &&
    /y<lastY-6\|\|y<=70/.test(src) && /t\.classList\.remove\('hide'\)/.test(src) &&
    /addEventListener\('scroll',onScroll/.test(src);
});

check('old tall header pieces are hidden on the phone only', () => {
  const media = /@media\(max-width:760px\)\{([\s\S]*?)\n \}/.exec(src);
  if (!media) throw new Error('mobile media query not found');
  const b = media[1];
  return /\.side \.brand\{display:none!important\}/.test(b) &&
    /\.side #nav\{display:none!important\}/.test(b) &&
    /\.side #mkSidebarAccount\{display:none!important\}/.test(b) &&
    /header\.top\.reference-topbar\{display:none!important\}/.test(b) &&
    /#mkTopBar\{display:flex\}/.test(b);
});

check('desktop keeps the old look (no top bar above 760px)', () => {
  return /@media\(min-width:761px\)\{\s*#mkTopBar\{display:none!important\}/.test(src) &&
    /#mkTopBar\{position:fixed[^}]*display:none/.test(src);
});

/* ---------- كارت الحساب ---------- */
check('account card moves into the «المزيد» sheet on the phone and back on desktop', () => {
  return /function placeAccount\(\)/.test(src) &&
    /const card=\$id\('mkSidebarAccount'\)/.test(src) &&
    /if\(isPhone\(\)\)/.test(src) && /sheet\.appendChild\(wrap\)/.test(src) && /wrap\.appendChild\(card\)/.test(src) &&
    /side\.appendChild\(card\)/.test(src) &&
    /placeAccount\(\)/.test(src.split('function afterRender')[1] || '');
});

check('sheet account card is readable on white background', () => {
  return /#mkMoreSheet \.mk-sidebar-account\{display:block!important/.test(src) &&
    /#mkMoreSheet \.mk-sidebar-account \.mk-account-actions button\.mk-logout/.test(src);
});

/* ---------- الإجراء السريع ---------- */
check('floating quick-action sits above the bottom bar', () => {
  return /#mkHubBtn\{bottom:calc\(72px \+ env\(safe-area-inset-bottom\)\)!important\}/.test(src) &&
    /#mkHubMenu\{bottom:calc\(124px \+ env\(safe-area-inset-bottom\)\)!important\}/.test(src);
});

/* ---------- مفيش لمس لمنطق البيانات ---------- */
check('no data logic touched (no db/sb writes added)', () => {
  const stripped = src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|\n)\s*\/\/.*$/gm, '');
  /* الشريط والهيدر شغل عرض بس: مفيش أي قراءة/كتابة على قاعدة البيانات ولا على نسخة السحابة */
  return !/\bsb\.from\(/.test(stripped) && !/cloudStateVersions/.test(stripped) &&
    !/office_shared_state/.test(stripped);
});

check('sessions tools button clears the bottom bar', () => {
  return /#mkSessionsToolsBtn,html body \.mk-sessions-tools-fab\{bottom:calc\(72px \+ env\(safe-area-inset-bottom\)\)!important\}/.test(src);
});

check('account card survives sheet rebuild (kept, not wiped)', () => {
  const m = /function buildSheet\(\)\{([\s\S]*?)sheet\.innerHTML='';/.exec(src);
  if (!m) throw new Error('buildSheet head not found');
  if (!/mkSidebarAccount/.test(m[1])) throw new Error('card not captured before innerHTML reset');
  return /wrap\.id='mkSheetAcct'/.test(src) && /placeAccount\(\)/.test(src);
});

const failures = checks.filter(c => !c.ok);
console.log(JSON.stringify({ passed: checks.length - failures.length, total: checks.length, checks }, null, 2));
if (failures.length) process.exit(1);
