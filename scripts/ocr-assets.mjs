// ينزّل ملفات القراءة (محرك + موديلات) في public/ocr وقت البناء، فتتقدم من موقعنا نفسه
// بدل CDN: مفيش CSP ولا CORS ولا اعتماد على طرف تالت، والمتصفح يقدر يخزنها.
// الملفات مش بتتحفظ في git (public/ocr في .gitignore) وبتتجاب تاني في كل بناء ناقص.
import { mkdirSync, existsSync, writeFileSync, statSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = resolve(ROOT, 'public/ocr');
const FILES = [
  ['https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js', 'tesseract.min.js'],
  ['https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/worker.min.js', 'worker.min.js'],
  ['https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.1/tesseract-core-simd-lstm.wasm.js', 'core/tesseract-core-simd-lstm.wasm.js'],
  ['https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.1/tesseract-core-lstm.wasm.js', 'core/tesseract-core-lstm.wasm.js'],
  ['https://cdn.jsdelivr.net/npm/@tesseract.js-data/ara@1.0.0/4.0.0_best_int/ara.traineddata.gz', 'lang/ara.traineddata.gz'],
  ['https://cdn.jsdelivr.net/npm/@tesseract.js-data/eng@1.0.0/4.0.0_best_int/eng.traineddata.gz', 'lang/eng.traineddata.gz']
];

let total = 0;
for (const [url, rel] of FILES) {
  const dest = resolve(OUT, rel);
  if (existsSync(dest) && statSync(dest).size > 0) {
    total += statSync(dest).size;
    console.log('ocr-assets: موجود', rel, statSync(dest).size);
    continue;
  }
  mkdirSync(dirname(dest), { recursive: true });
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const buf = Buffer.from(await res.arrayBuffer());
    if (!buf.length) throw new Error('body فاضي');
    writeFileSync(dest, buf);
    total += buf.length;
    console.log('ocr-assets: نزّل', rel, buf.length);
  } catch (e) {
    /* ما نكسرش البناء: التطبيق بيرجع للـCDN لو الملفات مش موجودة */
    console.warn('ocr-assets: تعذر تنزيل', rel, '-', e.message, '(التطبيق هيرجع للـCDN)');
  }
}
console.log('ocr-assets: إجمالي', total, 'بايت في public/ocr');
