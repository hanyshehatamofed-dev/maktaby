// Guard: the built file src/js/renderer.js is generated from src/js/renderer-parts/.
// It compares the built file with the parts, so it catches drift in both directions:
// a hand-edited built file, and a part changed without rebuilding the file the app loads.
//   node scripts/renderer-drift-guard.mjs   -> exit 1 on drift, 0 when in sync
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
const root = resolve(fileURLToPath(new URL('.', import.meta.url)), '..');
const partsDir = resolve(root, 'src/js/renderer-parts');
const builtFile = resolve(root, 'src/js/renderer.js');
const parts = readdirSync(partsDir).filter(f => /^\d{2}-.+\.js$/.test(f)).sort();
const assembled = parts.map(f => readFileSync(resolve(partsDir, f), 'utf8')).join('');
let current = '';
try { current = readFileSync(builtFile, 'utf8'); }
catch { console.error('renderer-drift-guard: src/js/renderer.js is missing. Run: node scripts/renderer-parts.mjs assemble'); process.exit(1); }
if (current !== assembled) {
  const a = Buffer.byteLength(assembled), b = Buffer.byteLength(current);
  console.error(`renderer-drift-guard: src/js/renderer.js is out of sync with its ${parts.length} parts (parts ${a} bytes, built file ${b} bytes).`);
  console.error('Run: node scripts/renderer-parts.mjs assemble, then commit the built file together with the part change.');
  process.exit(1);
}
console.log(`renderer-drift-guard: ok (built file matches its ${parts.length} parts, ${Buffer.byteLength(assembled)} bytes)`);
