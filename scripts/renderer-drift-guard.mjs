// Guard: the built file src/js/renderer.js is generated from src/js/renderer-parts/.
// If a commit changes the built file without changing any part, someone edited the
// generated file by hand and the change would be lost on the next assemble.
//   node scripts/renderer-drift-guard.mjs   -> exit 1 on that drift, 0 otherwise
// It only looks at the last commit's changed files, so it never touches app behaviour.
import { execFileSync } from 'node:child_process';
const PARTS_DIR = 'src/js/renderer-parts/';
const BUILT_FILE = 'src/js/renderer.js';
function git(args) {
  return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
}
function skip(reason) {
  console.log(`renderer-drift-guard: ${reason} — skipping`);
  process.exit(0);
}
let base = null;
for (const ref of ['HEAD^', 'HEAD~1']) {
  try { git(['rev-parse', '--verify', ref]); base = ref; break; } catch {}
}
if (!base) skip('no parent commit available (shallow clone)');
let files = [];
try { files = git(['diff', '--name-only', base, 'HEAD']).split('\n').filter(Boolean); }
catch { skip('could not read the diff'); }
const builtChanged = files.includes(BUILT_FILE);
const partsChanged = files.some(f => f.startsWith(PARTS_DIR) && f.endsWith('.js'));
if (builtChanged && !partsChanged) {
  console.error('renderer-drift-guard: src/js/renderer.js changed but no file under ' + PARTS_DIR + ' changed in the same commit.');
  console.error('Edit the parts, then run: node scripts/renderer-parts.mjs assemble');
  process.exit(1);
}
if (partsChanged && !builtChanged) {
  console.error('renderer-drift-guard: a part changed but src/js/renderer.js was not rebuilt in the same commit.');
  console.error('Run: node scripts/renderer-parts.mjs assemble, then commit the built file with the part.');
  process.exit(1);
}
console.log(`renderer-drift-guard: ok (built=${builtChanged ? 'changed' : 'untouched'}, parts=${partsChanged ? 'changed' : 'untouched'})`);
