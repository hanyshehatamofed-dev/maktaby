// Keeps src/js/renderer.js (the file the app loads and the QA tests read) in sync with the
// readable parts in src/js/renderer-parts/. The parts are the place to edit.
//   node scripts/renderer-parts.mjs assemble   -> rebuild renderer.js from the parts
//   node scripts/renderer-parts.mjs check      -> fail if renderer.js differs from the parts (used before every build)
// Parts are joined in file-name order with nothing added, so the assembled file is byte-identical to the old single file.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
const root = resolve(fileURLToPath(new URL('.', import.meta.url)), '..');
const dir = resolve(root, 'src/js/renderer-parts');
const target = resolve(root, 'src/js/renderer.js');
const parts = readdirSync(dir).filter(f => /^\d{2}-.+\.js$/.test(f)).sort();
if (!parts.length) { console.error('renderer-parts: no parts found'); process.exit(1); }
const built = parts.map(f => readFileSync(resolve(dir, f), 'utf8')).join('');
const mode = process.argv[2] || 'check';
if (mode === 'assemble') { writeFileSync(target, built); console.log(`renderer.js assembled from ${parts.length} parts (${Buffer.byteLength(built)} bytes)`); }
else {
  const current = readFileSync(target, 'utf8');
  if (current !== built) { console.error('renderer.js does not match src/js/renderer-parts/. Edit the parts, then run: node scripts/renderer-parts.mjs assemble'); process.exit(1); }
  console.log(`renderer.js matches its ${parts.length} parts`);
}
