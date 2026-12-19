// Run every QA suite under tests/ and report all of them, not just the first failure.
// The old chain joined the suites with &&, so a single red check hid every suite after
// it. Each suite prints its own JSON result; this runner keeps that output, adds a
// one-line summary per suite and still exits non-zero when anything failed.
import { readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const dir = path.resolve('tests');
const files = readdirSync(dir).filter(f => f.endsWith('.cjs')).sort();
const results = [];

for (const file of files) {
  const full = path.join(dir, file);
  let out = '';
  let ok = true;
  try {
    out = execFileSync(process.execPath, [full], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (e) {
    ok = false;
    out = `${e.stdout || ''}${e.stderr || ''}`;
  }
  let passed = null, total = null, failed = [];
  try {
    const parsed = JSON.parse(out.slice(out.indexOf('{')));
    passed = parsed.passed;
    total = parsed.total;
    failed = (parsed.checks || []).filter(c => !c.ok).map(c => c.name);
  } catch { /* suite prints something else: fall back to the exit code */ }
  results.push({ file, ok, passed, total, failed });
}

let red = 0;
for (const r of results) {
  const score = r.passed === null ? (r.ok ? 'ok' : 'failed') : `${r.passed}/${r.total}`;
  if (!r.ok) red++;
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${score.padEnd(7)} ${r.file}${r.failed.length ? ' — ' + r.failed.join('; ') : ''}`);
}
console.log(`\n${results.length - red}/${results.length} suites green`);
process.exit(red ? 1 : 0);
